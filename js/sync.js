/* Sincronização por usuário com o Supabase. Só carrega com js/config.js preenchido (ver js/conta.js).
   Primeiro local: o app lê e grava em localStorage; a nuvem acompanha em segundo plano.
   Puxar: linhas com recebido_em (relógio do servidor) a partir do cursor; por registro, o atualizado_em mais novo vence.
   Enviar: fila de chaves 'tipo:id' e lápides que sobrevive a recarregar; o gatilho do banco recusa versão mais velha e corrige data no futuro. */
(function () {
  'use strict';
  const DEBOUNCE = 2000, INTERVALO = 3 * 60 * 1000, ESPERA_BASE = 2000, ESPERA_MAX = 5 * 60 * 1000;
  const PAGINA = 500, LOTE = 200, LOTE_BYTES = 1500000, LIMITE_REGISTRO = 230000; // o banco mede dados::text, um pouco maior que o JSON
  const FOLGA_CURSOR = 2 * 60 * 1000; // relê um pouco para trás: transação de outro aparelho pode terminar depois de começar
  const CHAVE_PERGUNTA = 'organizador-v3-migracao', CHAVE_ANON_BACKUP = 'organizador-v3-anonimo-backup';

  let cliente = null, uid = null, ativo = false, preparado = false;
  let situacao = 'sincronizando', emCurso = null, querPuxar = false, querEnviar = false, falhas = 0, algoRecusado = false;
  let timerEnvio = null, timerRetry = null, timerPull = null, redesenhoPendente = false, ponteiroAtivo = false, metaMem = null;

  // ---------- Metadados locais (por usuário) ----------
  const chaveMeta = () => `${App.registros.chave()}:sync`;
  const metaVazia = () => ({ pendentes: [], lapides: {}, rejeitados: {}, cursor: null, completo: false });
  function lerMeta() {
    let m = null;
    try { m = JSON.parse(localStorage.getItem(chaveMeta())); } catch (err) { /* cai na memória */ }
    if (!m || typeof m !== 'object') m = metaMem;
    return { ...metaVazia(), ...(m || {}) };
  }
  function gravarMeta(m) {
    metaMem = m;
    try { localStorage.setItem(chaveMeta(), JSON.stringify(m)); } catch (err) { /* fica na memória até dar */ }
  }
  const partir = k => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1)]; };
  const ms = s => { const n = Date.parse(s); return isNaN(n) ? 0 : n; };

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
    const mapa = App.registros.mapa(), m = lerMeta(), pend = new Set(m.pendentes), aplicar = [];
    for (const l of linhas) {
      const k = `${l.tipo}:${l.id}`;
      if (!App.registros.TIPOS.includes(l.tipo) || !App.registros.idValido(l.tipo, l.id) || !ms(l.atualizado_em)) { console.warn('Registro inválido ignorado', l.tipo); continue; }
      const t = new Date(ms(l.atualizado_em)).toISOString();
      const dados = l.apagado ? null : App.registros.validar(l.tipo, l.dados);
      if (!l.apagado && !dados) { console.warn('Registro inválido ignorado', k); continue; }
      if (vistos) vistos.add(k);
      const loc = mapa.get(k), lap = m.lapides[k];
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
    if (!aplicar.length) return false;
    aplicar.sort((a, b) => App.registros.TIPOS.indexOf(a.tipo) - App.registros.TIPOS.indexOf(b.tipo));
    App.registros.aplicar(aplicar);
    return true;
  }

  async function puxar() {
    const inicio = lerMeta();
    const completo = !inicio.completo;
    let desde = !completo && inicio.cursor ? new Date(ms(inicio.cursor) - FOLGA_CURSOR).toISOString() : null;
    let cursor = inicio.cursor, alterou = false;
    const vistos = completo ? new Set() : null;
    for (;;) {
      let q = cliente.from('registros').select('tipo,id,dados,atualizado_em,apagado,recebido_em').eq('user_id', uid)
        .order('recebido_em').order('tipo').order('id').limit(PAGINA);
      if (desde) q = q.gte('recebido_em', desde);
      const { data, error, status } = await q;
      if (error) throw falha(error, status);
      if (data.length) {
        if (mesclar(data, vistos)) alterou = true;
        cursor = data[data.length - 1].recebido_em;
      }
      if (data.length < PAGINA || cursor === desde) break; // cursor parado: mais de uma página no mesmo instante, o próximo ciclo avança
      desde = cursor;
    }
    const m = lerMeta();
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

  // Marca o que subiu. Linha que voltou com data menor: o banco corrigiu relógio adiantado. Linha que não voltou: o banco tem versão mais nova, ela chega no próximo pull.
  function confirmar(lote, voltaram) {
    const m = lerMeta(), pend = new Set(m.pendentes), mapa = App.registros.mapa();
    const volta = new Map(voltaram.map(l => [`${l.tipo}:${l.id}`, l]));
    for (const l of lote) {
      const atual = mapa.get(l.k), v = volta.get(l.k);
      if (!v) querPuxar = true;
      if (l.apagado) {
        if (m.lapides[l.k] === l.atualizado_em) delete m.lapides[l.k];
        pend.delete(l.k);
        continue;
      }
      if (!atual || atual.t !== l.atualizado_em) continue; // mudou enquanto subia: continua na fila
      pend.delete(l.k);
      delete m.rejeitados[l.k];
      if (v && ms(v.atualizado_em) !== ms(l.atualizado_em)) App.registros.carimbar(l.k, new Date(ms(v.atualizado_em)).toISOString());
    }
    m.pendentes = [...pend];
    gravarMeta(m);
  }

  async function enviarLote(lote) {
    const corpo = lote.map(({ k, tam, ...l }) => ({ ...l, user_id: uid }));
    const { data, error, status } = await cliente.from('registros').upsert(corpo, { onConflict: 'user_id,tipo,id' }).select('tipo,id,atualizado_em');
    if (!error) return confirmar(lote, data || []);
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
    gravarMeta(m);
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
  }

  // ---------- Ciclo ----------
  async function rodar() {
    clearTimeout(timerRetry);
    if (navigator.onLine === false) { definir('offline'); return false; }
    definir('sincronizando');
    try {
      while (querPuxar || querEnviar) {
        const puxa = querPuxar;
        querPuxar = false;
        querEnviar = false;
        if (puxa) await puxar();
        await enviar();
      }
      falhas = 0;
      definir(algoRecusado ? 'erro' : 'sincronizado');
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
    window.addEventListener('focus', () => pedir(true));
    window.addEventListener('online', () => pedir(true));
    window.addEventListener('offline', () => definir('offline'));
    document.addEventListener('visibilitychange', () => { if (document.hidden && temPendencias()) pedir(false); else if (!document.hidden) pedir(true); });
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
    jaSincronizou: () => lerMeta().completo,
    enviarAgora: () => pedir(false),
    temPendencias,
    situacao: () => situacao,
    definir,
    anonimoPendente,
    responderAnonimo
  };
})();
