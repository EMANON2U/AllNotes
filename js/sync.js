/* Sincronização por usuário com o Supabase. Só carrega com js/config.js preenchido (ver js/conta.js).
   Primeiro local: o app lê e grava em localStorage; a nuvem acompanha em segundo plano.
   Puxar: linhas com recebido_em (relógio do servidor) a partir do cursor; por registro, o atualizado_em mais novo vence.
   Enviar: fila de chaves 'tipo:id' e lápides que sobrevive a recarregar; o gatilho do banco recusa versão mais velha e corrige data no futuro. */
(function () {
  'use strict';
  const DEBOUNCE = 2000, INTERVALO = 3 * 60 * 1000, ESPERA_BASE = 2000, ESPERA_MAX = 5 * 60 * 1000;
  const PAGINA = 500, LOTE = 200, LOTE_BYTES = 1500000, LIMITE_REGISTRO = 230000, TROCADOS_MAX = 50; // o banco mede dados::text, um pouco maior que o JSON
  const FOLGA_CURSOR = 2 * 60 * 1000; // relê um pouco para trás: transação de outro aparelho pode terminar depois de começar
  const CHAVE_PERGUNTA = 'organizador-v3-migracao', CHAVE_ANON_BACKUP = 'organizador-v3-anonimo-backup';

  let cliente = null, uid = null, ativo = false, preparado = false;
  let situacao = 'sincronizando', emCurso = null, querPuxar = false, querEnviar = false, falhas = 0, algoRecusado = false;
  let timerEnvio = null, timerRetry = null, timerPull = null, redesenhoPendente = false, ponteiroAtivo = false, metaMem = null;
  let metaSujo = false, cotaExcedida = false, conflito = false; // metaSujo: a última gravação da meta falhou e o disco guarda uma versão velha
  const tentativas = new Map(); // chave -> quantas vezes esta rodada tentou reconciliar uma linha que o banco não devolveu
  const MAX_TENTATIVAS = 3;

  // ---------- Metadados locais (por usuário) ----------
  const chaveMeta = () => `${App.registros.chave()}:sync`;
  const metaVazia = () => ({ pendentes: [], lapides: {}, rejeitados: {}, cursor: null, completo: false });
  function lerMeta() {
    let m = null;
    // Depois de uma gravação que falhou o disco tem uma fila velha: vale a memória até uma gravação dar certo.
    if (!(metaSujo && metaMem)) { try { m = JSON.parse(localStorage.getItem(chaveMeta())); } catch (err) { /* cai na memória */ } }
    if (!m || typeof m !== 'object') m = metaMem;
    return { ...metaVazia(), ...(m || {}) };
  }
  function gravarMeta(m, silencioso) {
    metaMem = m;
    try {
      localStorage.setItem(chaveMeta(), JSON.stringify(m));
      metaSujo = false;
    } catch (err) { // a fila fica só na memória: avisa, e o status deixa de dizer "Sincronizado"
      metaSujo = true;
      if (!silencioso) App.avisarArmazenamento();
    }
  }
  // O estado não coube em disco, mas a meta (menor) pode ter avançado: ao recarregar viria o estado velho com o cursor novo, e o que falta nunca mais seria puxado.
  function recuarCursor() {
    const m = lerMeta();
    if (!m.completo && !m.cursor) return;
    m.completo = false;
    m.cursor = null;
    gravarMeta(m, true);
  }
  // ---------- Marca de versão do Vault (contra servidor que devolve uma versão velha de nota) ----------
  // Por conta, neste navegador: a maior atualizado_em que o SERVIDOR já mostrou para cada nota ({ id: ms }). Só valores vindos dele (puxar e
  // resposta do envio), nunca a data do relógio local, para um relógio adiantado não criar marca que o servidor depois "volta atrás" ao corrigir.
  const chaveVisto = () => `${App.registros.chave()}:vault-visto`;
  function lerVisto() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(chaveVisto())); } catch (err) { /* sem marca */ }
    const r = Object.create(null);
    if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) if (Number.isFinite(v)) r[k] = v;
    return r;
  }
  function gravarVisto(o) { try { localStorage.setItem(chaveVisto(), JSON.stringify(o)); } catch (err) { /* sem espaço: a marca fica para a próxima */ } }
  const vistoDe = (o, id) => (Object.hasOwn(o, id) ? o[id] : 0);
  const subirVisto = (o, id, t) => { const n = App.u.ms(t); if (n > vistoDe(o, id)) { o[id] = n; return true; } return false; };
  const chaveMetaVista = () => `${App.registros.chave()}:vault-meta-visto`;
  function lerMetaVista() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(chaveMetaVista())); } catch (err) { o = null; }
    const ok = !!o && typeof o === 'object' && !Array.isArray(o);
    return {
      t: ok && Number.isFinite(o.t) ? o.t : 0,
      salt: ok && typeof o.salt === 'string' ? o.salt : null,
      trocados: ok && Array.isArray(o.trocados) ? o.trocados.filter(x => typeof x === 'string').slice(-TROCADOS_MAX) : []
    };
  }
  function gravarMetaVista(o) { try { localStorage.setItem(chaveMetaVista(), JSON.stringify(o)); } catch (err) { return false; } return true; }
  function verMeta(mv, t, salt) {
    mv.t = Math.max(mv.t, ms(t));
    if (mv.salt && mv.salt !== salt && !mv.trocados.includes(mv.salt)) mv.trocados.push(mv.salt);
    mv.trocados = mv.trocados.filter(x => x !== salt).slice(-TROCADOS_MAX);
    mv.salt = salt;
  }
  const metaRecusada = (mv, t, salt) => ms(t) < mv.t ? 'velha' : salt && salt !== mv.salt && mv.trocados.includes(salt) ? 'trocada' : null;
  let avisouMeta = false;
  function avisarMeta() {
    if (avisouMeta) return;
    avisouMeta = true;
    App.toast(App.t('O servidor devolveu uma versão antiga do Vault, com uma senha já trocada ou mais velha que a vista aqui. Ela foi ignorada neste aparelho.'), { ms: 12000 });
  }
  let avisouVolta = false;
  function avisarVolta() {
    if (avisouVolta) return;
    avisouVolta = true;
    App.toast(App.t('O servidor devolveu uma versão mais antiga de uma nota do Vault. Ela foi ignorada e a sua versão será reenviada.'), { ms: 12000 });
  }
  const partir = k => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1)]; };
  const ms = s => App.u.ms(s); // App.u vem de core.js, que carrega depois deste arquivo: só dentro de função

  // ---------- Situação ----------
  function definir(s) {
    if (s === situacao) return;
    situacao = s;
    App.emit('sync:situacao', s);
  }
  const falha = (error, status) => Object.assign(new Error(error.message || 'erro'), { code: error.code, status });
  const ehRede = e => navigator.onLine === false || e.status === 0 || e.name === 'TypeError' || /failed to fetch|networkerror|load failed|network request failed/i.test(e.message || '');
  const ehSessao = e => e.status === 401 || e.status === 403 || e.code === 'PGRST301' || e.code === 'PGRST303' || e.code === '42501' || e.code === '23503';
  const ehDado = e => /^2[23]/.test(String(e.code || '')) && e.code !== '23503'; // 22xxx e 23xxx: o problema é a linha, não a conexão
  const ehCota = e => e.code === '23514' && /cota_excedida/i.test(e.message || ''); // gatilho registros_cota em supabase/schema.sql
  const ehTipoRecusado = e => e.code === '23514' && /registros_tipo_valido/i.test(e.message || ''); // banco ainda sem os tipos do Vault: falta rodar schema.sql de novo
  function marcarCota(v) {
    if (v === cotaExcedida) return;
    cotaExcedida = v;
    App.emit('sync:cota', v);
  }

  // ---------- Redesenho sem atrapalhar ----------
  const digitando = () => {
    const a = document.activeElement;
    return !!a && a.id !== 'busca' && a.matches('input, textarea, select, [contenteditable="true"]');
  };
  function redesenhar() {
    if (digitando() || ponteiroAtivo) { redesenhoPendente = true; return; }
    redesenhoPendente = false;
    App.redesenhar();
  }
  const talvezRedesenhar = () => { if (redesenhoPendente) setTimeout(() => { if (redesenhoPendente) redesenhar(); }, 50); };

  // ---------- Puxar ----------
  function mesclar(linhas, vistos) {
    App.salvarAgora(); // o rastreio anota pendências na meta: precisa vir antes de lerMeta
    const mapa = App.registros.mapa(), m = lerMeta(), pend = new Set(m.pendentes), aplicar = [];
    const visto = lerVisto(), mv = lerMetaVista();
    let vistoMudou = false, voltou = false, mvMudou = false, metaVoltou = false;
    for (const l of linhas) {
      const k = `${l.tipo}:${l.id}`;
      if (!App.registros.TIPOS.includes(l.tipo) || !App.registros.idValido(l.tipo, l.id) || !ms(l.atualizado_em)) { console.warn('Registro inválido ignorado', l.tipo); continue; }
      const t = new Date(ms(l.atualizado_em)).toISOString();
      const dados = l.apagado ? null : App.registros.validar(l.tipo, l.dados);
      if (!l.apagado && !dados) { console.warn('Registro inválido ignorado', k); continue; }
      if (vistos) vistos.add(k);
      const loc = mapa.get(k), lap = m.lapides[k];
      if (l.tipo === 'vault') {
        if (ms(t) < vistoDe(visto, l.id)) { // versão mais velha que a já vista: não vale; a daqui (se houver) sobe de novo
          voltou = true;
          if (loc) pend.add(k);
          continue;
        }
        if (subirVisto(visto, l.id, t)) vistoMudou = true;
      }
      if (l.tipo === 'vaultmeta') {
        const salt = dados ? dados.salt : null, recusa = metaRecusada(mv, t, salt);
        if (recusa) {
          metaVoltou = true;
          if (recusa === 'velha' && loc) pend.add(k);
          continue;
        }
        verMeta(mv, t, salt);
        mvMudou = true;
      }
      const local = loc ? ms(loc.t) : lap ? ms(lap) : -1;
      if (ms(t) > local) {
        if (loc || dados) aplicar.push({ tipo: l.tipo, id: l.id, t, dados });
        delete m.lapides[k];
        delete m.rejeitados[k];
        pend.delete(k);
      } else if (ms(t) < local) {
        pend.add(k); // o daqui é mais novo: sobe
      } else if (lap && l.apagado) {
        delete m.lapides[k];
      }
    }
    m.pendentes = [...pend];
    gravarMeta(m);
    if (vistoMudou) gravarVisto(visto);
    if (mvMudou) gravarMetaVista(mv);
    if (voltou) avisarVolta();
    if (metaVoltou) avisarMeta();
    if (!aplicar.length) return false;
    aplicar.sort((a, b) => App.registros.TIPOS.indexOf(a.tipo) - App.registros.TIPOS.indexOf(b.tipo));
    App.registros.aplicar(aplicar);
    return true;
  }

  async function puxar() {
    App.salvarAgora();
    const inicio = lerMeta();
    const completo = !inicio.completo;
    let desde = !completo && inicio.cursor ? new Date(ms(inicio.cursor) - FOLGA_CURSOR).toISOString() : null;
    let cursor = inicio.cursor;
    const vistos = completo ? new Set() : null;
    // Todas as páginas antes de aplicar: janelas e categorias só vêm antes dos itens dentro de uma página.
    // Aplicar página a página levaria um item para Tarefas se a janela dele chegasse numa página mais adiante, e a troca seria gravada.
    const acumulado = new Map();
    for (;;) {
      let q = cliente.from('registros').select('tipo,id,dados,atualizado_em,apagado,recebido_em').eq('user_id', uid)
        .order('recebido_em').order('tipo').order('id').limit(PAGINA);
      if (desde) q = q.gte('recebido_em', desde);
      const { data, error, status } = await q;
      if (error) throw falha(error, status);
      if (data.length) {
        data.forEach(l => acumulado.set(`${l.tipo}:${l.id}`, l)); // a linha repetida pela releitura do cursor vale uma vez, a mais nova
        cursor = data[data.length - 1].recebido_em;
      }
      if (data.length < PAGINA || cursor === desde) break; // cursor parado: mais de uma página no mesmo instante, o próximo ciclo avança
      desde = cursor;
    }
    const alterou = acumulado.size ? mesclar([...acumulado.values()], vistos) : false;
    const m = lerMeta();
    if (App.registros.gravacaoFalhou()) { // o que foi puxado não coube em disco: avançar o cursor faria o que falta nunca mais ser puxado
      m.completo = false;
      m.cursor = null;
      gravarMeta(m, true);
      if (alterou) redesenhar();
      return;
    }
    if (completo) { // primeira vez neste navegador: o que só existe aqui também sobe
      const pend = new Set(m.pendentes);
      for (const [k, r] of App.registros.mapa()) if (!vistos.has(k) && r.t !== App.registros.NUNCA) pend.add(k);
      m.pendentes = [...pend];
      m.completo = true;
    }
    m.cursor = cursor;
    gravarMeta(m);
    if (alterou) redesenhar();
  }

  // ---------- Enviar ----------
  function montarLinhas() {
    App.salvarAgora();
    const m = lerMeta(), mapa = App.registros.mapa(), linhas = [], pend = new Set(m.pendentes);
    const bytes = new TextEncoder();
    for (const k of new Set([...m.pendentes, ...Object.keys(m.lapides)])) {
      const r = mapa.get(k), lap = m.lapides[k];
      if (r) {
        if (r.t === App.registros.NUNCA) { pend.delete(k); continue; }
        if (m.rejeitados[k] === r.t) continue;
        const dados = App.registros.paraEnvio(r.tipo, r.dados);
        const tam = bytes.encode(JSON.stringify(dados)).length;
        if (tam > LIMITE_REGISTRO) { m.rejeitados[k] = r.t; continue; }
        linhas.push({ k, tam, tipo: r.tipo, id: r.id, dados, atualizado_em: r.t, apagado: false });
      } else if (lap) {
        const [tipo, id] = partir(k);
        linhas.push({ k, tam: 8, tipo, id, dados: {}, atualizado_em: lap, apagado: true });
      } else pend.delete(k);
    }
    m.pendentes = [...pend];
    gravarMeta(m);
    const ordem = App.registros.TIPOS;
    return linhas.sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo));
  }

  // Marca o que subiu. Linha que voltou com data menor: o banco corrigiu relógio adiantado.
  // Lápide que não voltou: o banco tem versão mais nova, ela chega no pull. Registro que não voltou: devolve a chave para resolverFaltantes, e ele continua na fila até lá.
  function confirmar(lote, voltaram) {
    App.salvarAgora();
    const m = lerMeta(), pend = new Set(m.pendentes), mapa = App.registros.mapa(), faltam = [], carimbos = [];
    const volta = new Map(voltaram.map(l => [`${l.tipo}:${l.id}`, l]));
    const visto = lerVisto(), mv = lerMetaVista();
    let vistoMudou = false, mvMudou = false;
    for (const l of lote) {
      const atual = mapa.get(l.k), v = volta.get(l.k);
      if (v && l.tipo === 'vault' && subirVisto(visto, l.id, v.atualizado_em)) vistoMudou = true;
      if (v && l.tipo === 'vaultmeta') { verMeta(mv, v.atualizado_em, l.apagado ? null : l.dados.salt); mvMudou = true; }
      if (l.apagado) {
        if (!v) querPuxar = true;
        if (m.lapides[l.k] === l.atualizado_em) delete m.lapides[l.k];
        pend.delete(l.k);
        continue;
      }
      if (!atual || atual.t !== l.atualizado_em) continue; // mudou enquanto subia: continua na fila
      if (!v) { faltam.push(l.k); continue; }
      pend.delete(l.k);
      delete m.rejeitados[l.k];
      if (ms(v.atualizado_em) !== ms(l.atualizado_em)) carimbos.push([l.k, new Date(ms(v.atualizado_em)).toISOString()]);
    }
    App.registros.carimbar(carimbos);
    m.pendentes = [...pend];
    gravarMeta(m);
    if (vistoMudou) gravarVisto(visto);
    if (mvMudou) gravarMetaVista(mv);
    return faltam;
  }

  // Comparação de conteúdo sem depender da ordem das chaves (o banco guarda jsonb, que reordena) nem da data de edição.
  const canon = v => (Array.isArray(v) ? `[${v.map(canon).join(',')}]`
    : v && typeof v === 'object' ? `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
      : JSON.stringify(v));
  const conteudo = (tipo, dados) => { const { atualizadoEm, ...resto } = App.registros.paraEnvio(tipo, dados); return canon(resto); };
  const iguais = (r, s) => { const dados = App.registros.validar(s.tipo, s.dados); return !!dados && conteudo(r.tipo, r.dados) === conteudo(s.tipo, dados); };

  // O banco não devolveu a linha: ele já tinha uma versão com data maior (outro aparelho, ou relógio daqui atrasado) e ignorou a nossa.
  // O cursor não garante trazê-la, então lê por id. Mesmo conteúdo, ou apagada lá: vale a do banco. Conteúdo diferente: a edição digitada aqui
  // ganha uma data acima da do banco e sobe de novo, para o texto digitado não se perder. Limite de tentativas por rodada evita laço com outro aparelho editando junto.
  async function resolverFaltantes(chaves) {
    const porTipo = new Map();
    for (const k of chaves) {
      const [tipo, id] = partir(k);
      if (!porTipo.has(tipo)) porTipo.set(tipo, []);
      porTipo.get(tipo).push(id);
    }
    const achadas = new Map();
    for (const [tipo, ids] of porTipo) {
      for (let i = 0; i < ids.length; i += 20) {
        const { data, error, status } = await cliente.from('registros').select('tipo,id,dados,atualizado_em,apagado,recebido_em')
          .eq('user_id', uid).eq('tipo', tipo).in('id', ids.slice(i, i + 20));
        if (error) throw falha(error, status);
        (data || []).forEach(l => achadas.set(`${l.tipo}:${l.id}`, l));
      }
    }
    const mapa = App.registros.mapa(), doBanco = [];
    let reenviar = false;
    const carimbos = [];
    for (const k of chaves) {
      const s = achadas.get(k), r = mapa.get(k);
      if (!s || !r) continue; // sem linha no banco, ou apagado aqui no meio do caminho: segue na fila / a lápide cuida
      if (s.apagado || iguais(r, s)) { doBanco.push(s); continue; }
      const n = (tentativas.get(k) || 0) + 1;
      tentativas.set(k, n);
      if (n > MAX_TENTATIVAS) { conflito = true; continue; }
      carimbos.push([k, new Date(Math.max(Date.now(), ms(s.atualizado_em) + 1)).toISOString()]);
      reenviar = true;
    }
    App.registros.carimbar(carimbos);
    if (doBanco.length && mesclar(doBanco)) redesenhar();
    if (reenviar) querEnviar = true;
  }

  async function enviarLote(lote) {
    const corpo = lote.map(({ k, tam, ...l }) => ({ ...l, user_id: uid }));
    const { data, error, status } = await cliente.from('registros').upsert(corpo, { onConflict: 'user_id,tipo,id' }).select('tipo,id,atualizado_em');
    if (!error) {
      const faltam = confirmar(lote, data || []);
      if (faltam.length) await resolverFaltantes(faltam);
      return undefined;
    }
    const e = falha(error, status);
    if (!ehDado(e)) throw e;
    if (lote.length > 1) { // uma linha ruim não pode travar a fila: separa até achar qual
      const meio = Math.ceil(lote.length / 2);
      await enviarLote(lote.slice(0, meio));
      await enviarLote(lote.slice(meio));
      return undefined;
    }
    const m = lerMeta();
    m.rejeitados[lote[0].k] = lote[0].atualizado_em;
    if (ehCota(e)) { m.cota = true; m.cotaEm = Date.now(); } // o dado continua aqui; só não sobe até haver espaço
    if (ehTipoRecusado(e)) m.tipoRecusado = true; // idem: tenta de novo ao abrir o app (ver iniciar)
    gravarMeta(m);
    if (m.cota) marcarCota(true);
    if (m.tipoRecusado) App.emit('sync:vaultRecusado');
    console.warn('Registro recusado pelo banco', lote[0].k, e.code);
    return undefined;
  }

  async function enviar() {
    const linhas = montarLinhas();
    let lote = [], tam = 0;
    for (const l of linhas) {
      if (lote.length && (lote.length >= LOTE || tam + l.tam > LOTE_BYTES)) { await enviarLote(lote); lote = []; tam = 0; }
      lote.push(l);
      tam += l.tam;
    }
    if (lote.length) await enviarLote(lote);
    const m = lerMeta();
    algoRecusado = Object.keys(m.rejeitados).length > 0;
    if (m.cota && !algoRecusado) { delete m.cota; delete m.cotaEm; gravarMeta(m); } // coube tudo de novo
    marcarCota(!!m.cota);
  }

  // ---------- Ciclo ----------
  async function rodar() {
    clearTimeout(timerRetry);
    if (navigator.onLine === false) { definir('offline'); return false; }
    definir('sincronizando');
    conflito = false;
    tentativas.clear();
    try {
      while (querPuxar || querEnviar) {
        const puxa = querPuxar;
        querPuxar = false;
        querEnviar = false;
        if (puxa) await puxar();
        await enviar();
      }
      falhas = 0;
      definir(algoRecusado || conflito || metaSujo || App.registros.gravacaoFalhou() ? 'erro' : 'sincronizado'); // nada de "Sincronizado" com a fila ou o estado fora do disco
      return true;
    } catch (err) {
      if (!ativo) return false;
      falhas++;
      querPuxar = true;
      querEnviar = true;
      definir(ehRede(err) ? 'offline' : 'erro');
      if (!ehRede(err)) console.warn('Falha ao sincronizar', err.code || err.status || err.message);
      if (ehSessao(err) && App.conta) App.conta.verificarSessao();
      const espera = Math.min(ESPERA_MAX, ESPERA_BASE * 2 ** falhas) * (0.75 + Math.random() / 2);
      timerRetry = setTimeout(() => pedir(true), espera);
      return false;
    }
  }
  function pedir(puxarTambem) {
    if (puxarTambem) querPuxar = true;
    querEnviar = true;
    if (!ativo) return Promise.resolve(false);
    if (!emCurso) emCurso = rodar().finally(() => { emCurso = null; });
    return emCurso;
  }
  function agendarEnvio() {
    clearTimeout(timerEnvio);
    timerEnvio = setTimeout(() => pedir(false), DEBOUNCE);
  }

  // ---------- Ligações (uma vez por página) ----------
  function preparar() {
    if (preparado) return;
    preparado = true;
    App.on('registros:mudaram', ({ mudados, apagados }) => {
      const m = lerMeta(), pend = new Set(m.pendentes);
      mudados.forEach(k => { pend.add(k); delete m.lapides[k]; delete m.rejeitados[k]; });
      apagados.forEach(({ k, t }) => { m.lapides[k] = t; pend.delete(k); delete m.rejeitados[k]; });
      // Limite da conta atingido e a pessoa apagou algo: tenta de novo o que foi recusado (no máximo uma vez por minuto).
      if (m.cota && apagados.length && Date.now() - (m.cotaEm || 0) > 60000) m.rejeitados = {};
      m.pendentes = [...pend];
      gravarMeta(m);
      agendarEnvio();
    });
    // Outra aba gravou: este estado ficou velho. Relê antes de qualquer gravação nova, para uma aba não pisar na outra.
    window.addEventListener('storage', ev => {
      const chave = App.registros.chave();
      if (!chave || ev.storageArea !== localStorage) return;
      if (ev.key === null || (ev.key === chave && ev.newValue === null)) { location.reload(); return; } // Sair em outra aba
      if (ev.key === chave && App.registros.recarregar()) redesenhar();
    });
    // Aba que ficou parada ou oculta pode ter perdido eventos 'storage': ao voltar, relê o estado se o disco mudou.
    // focus e visibilitychange chegam juntos: os dois no mesmo segundo viram um pull só.
    let ultimaVolta = 0;
    const aoVoltar = () => {
      if (App.registros.recarregar()) redesenhar();
      if (Date.now() - ultimaVolta < 1000) return;
      ultimaVolta = Date.now();
      pedir(true);
    };
    window.addEventListener('focus', aoVoltar);
    window.addEventListener('online', () => pedir(true));
    window.addEventListener('offline', () => definir('offline'));
    document.addEventListener('visibilitychange', () => { if (document.hidden && temPendencias()) pedir(false); else if (!document.hidden) aoVoltar(); });
    App.on('armazenamento:falhou', recuarCursor);
    if (App.registros.gravacaoFalhou()) recuarCursor(); // falhou antes de este ouvinte existir (abrir() grava ao entrar)
    document.addEventListener('focusout', talvezRedesenhar);
    window.addEventListener('pointerdown', () => { ponteiroAtivo = true; }, true);
    const solto = () => { ponteiroAtivo = false; talvezRedesenhar(); };
    window.addEventListener('pointerup', solto, true);
    window.addEventListener('pointercancel', solto, true);
  }

  function temPendencias() {
    const m = lerMeta();
    return m.pendentes.length > 0 || Object.keys(m.lapides).length > 0;
  }

  // ---------- Dados de antes do login ----------
  // Uma vez por navegador. Sim: uma cópia fica guardada e a chave anônima sai, para outra pessoa neste navegador não levar os mesmos dados. Não: fica tudo como está.
  function anonimoPendente() {
    try { if (localStorage.getItem(CHAVE_PERGUNTA)) return null; } catch (err) { return null; }
    return App.registros.anonimo();
  }
  function responderAnonimo(anon, sim) {
    try {
      localStorage.setItem(CHAVE_PERGUNTA, sim ? 'sim' : 'nao');
      if (sim) {
        localStorage.setItem(CHAVE_ANON_BACKUP, JSON.stringify(anon.bruto));
        localStorage.removeItem('organizador-v3');
      }
    } catch (err) { /* sem armazenamento: a chave anônima fica; nada se perde */ }
    if (sim) App.registros.trazer(anon);
  }

  App.sync = {
    preparar,
    // Só depois que o servidor confirmou a sessão. Devolve quando o primeiro ciclo terminar (com sucesso ou não).
    iniciar(sb, id) {
      preparar();
      cliente = sb;
      uid = id;
      ativo = true;
      marcarCota(!!lerMeta().cota); // recusa por limite de antes de recarregar: avisa de novo
      const meta = lerMeta();
      if (meta.tipoRecusado) { // o dono pode ter rodado schema.sql de novo: o que foi recusado por tipo tenta subir outra vez
        for (const k of Object.keys(meta.rejeitados)) if (k.startsWith('vault')) delete meta.rejeitados[k];
        delete meta.tipoRecusado;
        gravarMeta(meta);
      }
      clearInterval(timerPull);
      timerPull = setInterval(() => { if (!document.hidden) pedir(true); }, INTERVALO);
      return pedir(true);
    },
    parar() {
      ativo = false;
      clearTimeout(timerEnvio);
      clearTimeout(timerRetry);
      clearInterval(timerPull);
    },
    ativo: () => ativo,
    cotaExcedida: () => cotaExcedida,
    vaultRecusado: () => !!lerMeta().tipoRecusado,
    jaSincronizou: () => lerMeta().completo,
    enviarAgora: () => pedir(false),
    puxarAgora: () => pedir(true), // true quando o ciclo terminou bem
    temPendencias,
    situacao: () => situacao,
    definir,
    anonimoPendente,
    responderAnonimo
  };
})();
