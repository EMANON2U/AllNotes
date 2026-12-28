(function () {
  'use strict';
  const DEBOUNCE = 2000, INTERVALO = 3 * 60 * 1000, ESPERA_BASE = 2000, ESPERA_MAX = 5 * 60 * 1000;
  const RECUSA_ANTIGA = ['vaultmeta', 'vault'];
  const PAGINA = 500, LOTE = 200, LOTE_BYTES = 1500000, LIMITE_ENVIO = 230000, TROCADOS_MAX = 50;
  const FOLGA_CURSOR = 2 * 60 * 1000;
  const CHAVE_PERGUNTA = 'organizador-v3-migracao', CHAVE_ANON_BACKUP = 'organizador-v3-anonimo-backup';

  let cliente = null, uid = null, ativo = false, preparado = false;
  let situacao = 'sincronizando', emCurso = null, querPuxar = false, querEnviar = false, falhas = 0, algoRecusado = false;
  let timerEnvio = null, timerRetry = null, timerPull = null, redesenhoPendente = false, ponteiroAtivo = false, metaMem = null;
  let metaSujo = false, cotaExcedida = false, conflito = false;
  const tentativas = new Map(), recusadosAgora = new Set(), enviados = new Map(), versoes = new Map();
  const MAX_TENTATIVAS = 3;

  const chaveMeta = () => `${App.registros.chave()}:sync`;
  const metaVazia = () => ({ pendentes: [], lapides: {}, rejeitados: {}, cursor: null, completo: false });
  const FIO = { quadro: 'painel' };
  const noFio = tipo => (Object.hasOwn(FIO, tipo) ? FIO[tipo] : tipo);
  const doFio = l => (l.tipo === 'painel' && String(l.id).startsWith('q') ? { ...l, tipo: 'quadro' } : l);
  const ehDeQuadro = k => k.startsWith('quadro:');
  const parte = (o, fica) => Object.fromEntries(Object.entries(o).filter(([k]) => fica(k)));
  function separarMeta(m) {
    const fora = k => !ehDeQuadro(k), antes = m.quadros || {};
    return { ...m, pendentes: m.pendentes.filter(fora), lapides: parte(m.lapides, fora), rejeitados: parte(m.rejeitados, fora),
      quadros: { pendentes: m.pendentes.filter(ehDeQuadro), lapides: parte(m.lapides, ehDeQuadro), rejeitados: parte(m.rejeitados, ehDeQuadro), cursor: m.cursor, selo: Math.max(antes.selo || 0, App.registros.selo()) } };
  }
  function juntarMeta(m) {
    const q = m.quadros && typeof m.quadros === 'object' ? m.quadros : {};
    return { ...m, pendentes: [...new Set([...m.pendentes, ...(q.pendentes || [])])], lapides: { ...m.lapides, ...q.lapides }, rejeitados: { ...m.rejeitados, ...q.rejeitados },
      cursor: m.cursor && q.cursor ? (ms(q.cursor) < ms(m.cursor) ? q.cursor : m.cursor) : null };
  }
  function lerMeta() {
    let m = null;
    if (!(metaSujo && metaMem)) { try { m = JSON.parse(localStorage.getItem(chaveMeta())); } catch (err) {} }
    if (!m || typeof m !== 'object') m = metaMem;
    return juntarMeta({ ...metaVazia(), ...(m || {}) });
  }
  function gravarMeta(junta, silencioso) {
    const m = metaMem = separarMeta(junta);
    if (App.registros.apagadaFora()) return;
    try {
      localStorage.setItem(chaveMeta(), JSON.stringify(m));
      metaSujo = false;
    } catch (err) {
      metaSujo = true;
      if (!silencioso) App.avisarArmazenamento();
    }
  }
  function recuarCursor() {
    const m = lerMeta();
    if (!m.completo && !m.cursor) return;
    m.completo = false;
    m.cursor = null;
    gravarMeta(m, true);
  }
  const chaveVisto = () => `${App.registros.chave()}:vault-visto`;
  function lerVisto() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(chaveVisto())); } catch (err) {}
    const r = Object.create(null);
    if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) if (Number.isFinite(v)) r[k] = v;
    return r;
  }
  function gravarVisto(o) { try { localStorage.setItem(chaveVisto(), JSON.stringify(o)); } catch (err) {} }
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
  const ms = s => App.u.ms(s);

  function definir(s) {
    if (s === situacao) return;
    situacao = s;
    App.emit('sync:situacao', s);
  }
  const falha = (error, status) => Object.assign(new Error(error.message || 'erro'), { code: error.code, status });
  const ehRede = e => e.name === 'TypeError' || App.u.erroDeRede(e);
  const ehSessao = e => e.status === 401 || e.status === 403 || e.code === 'PGRST301' || e.code === 'PGRST303' || e.code === '42501' || e.code === '23503';
  const ehDado = e => /^2[23]/.test(String(e.code || '')) && e.code !== '23503';
  const ehCota = e => e.code === '23514' && /cota_excedida/i.test(e.message || '');
  const ehTipoRecusado = e => e.code === '23514' && /registros_tipo_valido/i.test(e.message || '');
  function marcarCota(v) {
    if (v === cotaExcedida) return;
    cotaExcedida = v;
    App.emit('sync:cota', v);
  }

  const digitando = () => {
    const a = document.activeElement;
    return !!a && a.id !== 'busca' && !a.matches('.gr-campo') && a.matches('input, textarea, select, [contenteditable="true"]');
  };
  function redesenhar() {
    if (digitando() || ponteiroAtivo) { redesenhoPendente = true; return; }
    redesenhoPendente = false;
    App.redesenhar();
  }
  const talvezRedesenhar = () => { if (redesenhoPendente) setTimeout(() => { if (redesenhoPendente) redesenhar(); }, 50); };

  function juntarUnico(l, t, dados, loc) {
    if (!dados) return ms(t) < ms(loc.t) ? null : { dados: loc.dados, t: new Date(Math.max(Date.now(), ms(t) + 1)).toISOString(), base: null, falta: true };
    const k = `${l.tipo}:${l.id}`, nosso = enviados.has(k) && enviados.get(k).has(ms(t));
    const r = App.registros.juntar(l.tipo, dados, t, nosso ? dados : null);
    if (r.igualAoDeles) return { dados, t, base: null, falta: false };
    const mesmo = r.igualAoMeu && ms(loc.t) > ms(t);
    return { dados: r.dados, t: new Date(Math.max(Date.now(), ms(loc.t) + 1, ms(t) + 1)).toISOString(), base: App.registros.paraEnvio(l.tipo, dados), falta: true, mesmo };
  }
  function mesclar(linhas, vistos) {
    App.salvarAgora();
    const mapa = App.registros.mapa(), m = lerMeta(), pend = new Set(m.pendentes), aplicar = [], bases = [];
    const visto = lerVisto(), mv = lerMetaVista();
    let vistoMudou = false, voltou = false, mvMudou = false, metaVoltou = false;
    for (const l of linhas) {
      const k = `${l.tipo}:${l.id}`;
      if (!App.registros.TIPOS.includes(l.tipo) || !App.registros.idValido(l.tipo, l.id) || !ms(l.atualizado_em)) { console.warn('Registro inválido ignorado', l.tipo); continue; }
      const t = new Date(ms(l.atualizado_em)).toISOString();
      const dados = l.apagado ? null : App.registros.validar(l.tipo, l.dados);
      if (!l.apagado && (!dados || (l.tipo === 'quadro' && dados.id !== l.id))) { console.warn('Registro inválido ignorado', k); continue; }
      if (vistos) vistos.add(k);
      const loc = mapa.get(k), lap = m.lapides[k];
      if (l.tipo === 'vault') {
        if (ms(t) < vistoDe(visto, l.id)) {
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
      if (loc && pend.has(k) && App.registros.unico(l.tipo)) {
        const r = juntarUnico(l, t, dados, loc);
        if (!r) continue;
        if (r.mesmo) bases.push([l.tipo, r.base]);
        else aplicar.push({ tipo: l.tipo, id: l.id, t: r.t, dados: r.dados, base: r.base });
        delete m.rejeitados[k];
        if (!r.falta) pend.delete(k);
        continue;
      }
      const local = loc ? ms(loc.t) : lap ? ms(lap) : -1;
      if (ms(t) > local) {
        if (loc || dados) aplicar.push({ tipo: l.tipo, id: l.id, t, dados });
        delete m.lapides[k];
        delete m.rejeitados[k];
        pend.delete(k);
      } else if (ms(t) < local) {
        pend.add(k);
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
    if (bases.length) App.registros.basear(bases);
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
    const acumulado = new Map();
    for (;;) {
      let q = cliente.from('registros').select('tipo,id,dados,atualizado_em,apagado,recebido_em').eq('user_id', uid)
        .order('recebido_em').order('tipo').order('id').limit(PAGINA);
      if (desde) q = q.gte('recebido_em', desde);
      const { data, error, status } = await q;
      if (error) throw falha(error, status);
      if (data.length) {
        data.map(doFio).forEach(l => acumulado.set(`${l.tipo}:${l.id}`, l));
        cursor = data[data.length - 1].recebido_em;
      }
      if (data.length < PAGINA || cursor === desde) break;
      desde = cursor;
    }
    const alterou = acumulado.size ? mesclar([...acumulado.values()], vistos) : false;
    const m = lerMeta();
    if (App.registros.gravacaoFalhou()) {
      m.completo = false;
      m.cursor = null;
      gravarMeta(m, true);
      if (alterou) redesenhar();
      return;
    }
    if (completo) {
      const pend = new Set(m.pendentes);
      for (const [k, r] of App.registros.mapa()) if (!vistos.has(k) && r.t !== App.registros.NUNCA) pend.add(k);
      m.pendentes = [...pend];
      m.completo = true;
    }
    m.cursor = cursor;
    gravarMeta(m);
    if (alterou) redesenhar();
  }

  const recarregar = () => App.registros.recarregar(new Set(lerMeta().pendentes));
  function apagarDeNovo() {
    const mapa = App.registros.mapa(), saem = Object.entries(lerMeta().lapides).filter(([k, t]) => ehDeQuadro(k) && mapa.has(k) && ms(t) > ms(mapa.get(k).t));
    if (!saem.length) return;
    App.registros.aplicar(saem.map(([k, t]) => ({ tipo: 'quadro', id: partir(k)[1], t, dados: null })));
    redesenhar();
  }
  function montarLinhas() {
    App.salvarAgora();
    apagarDeNovo();
    const m = lerMeta(), mapa = App.registros.mapa(), linhas = [], pend = new Set(m.pendentes);
    const bytes = new TextEncoder();
    for (const k of new Set([...m.pendentes, ...Object.keys(m.lapides)])) {
      const r = mapa.get(k), lap = m.lapides[k];
      if (r) {
        if (r.t === App.registros.NUNCA) { pend.delete(k); continue; }
        if (m.rejeitados[k] === r.t) continue;
        const dados = App.registros.paraEnvio(r.tipo, r.dados);
        const tam = bytes.encode(JSON.stringify(dados)).length;
        if (tam > LIMITE_ENVIO) { m.rejeitados[k] = r.t; continue; }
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

  function confirmar(lote, voltaram) {
    App.salvarAgora();
    const m = lerMeta(), pend = new Set(m.pendentes), mapa = App.registros.mapa(), faltam = [], carimbos = [], bases = [];
    const volta = new Map(voltaram.map(doFio).map(l => [`${l.tipo}:${l.id}`, l]));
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
      if (v && App.registros.unico(l.tipo)) {
        enviados.delete(l.k);
        bases.push([l.tipo, atual && atual.t !== l.atualizado_em ? l.dados : null]);
      }
      if (!atual || atual.t !== l.atualizado_em) continue;
      if (!v) { faltam.push(l.k); continue; }
      pend.delete(l.k);
      delete m.rejeitados[l.k];
      if (ms(v.atualizado_em) !== ms(l.atualizado_em)) carimbos.push([l.k, new Date(ms(v.atualizado_em)).toISOString()]);
    }
    App.registros.carimbar(carimbos);
    App.registros.basear(bases);
    m.pendentes = [...pend];
    gravarMeta(m);
    if (vistoMudou) gravarVisto(visto);
    if (mvMudou) gravarMetaVista(mv);
    return faltam;
  }

  const canon = v => App.u.canon(v);
  const conteudo = (tipo, dados) => { const { atualizadoEm, ...resto } = App.registros.paraEnvio(tipo, dados); return canon(resto); };
  const iguais = (r, s) => { const dados = App.registros.validar(s.tipo, s.dados); return !!dados && conteudo(r.tipo, r.dados) === conteudo(s.tipo, dados); };

  async function conferirUnicos() {
    const { data, error, status } = await cliente.from('registros').select('tipo,id,dados,atualizado_em,apagado,recebido_em').eq('user_id', uid).eq('id', 'geral');
    if (error) throw falha(error, status);
    const linhas = (data || []).filter(l => App.registros.unico(l.tipo));
    versoes.clear();
    linhas.forEach(l => versoes.set(`${l.tipo}:geral`, l.recebido_em));
    if (linhas.length && mesclar(linhas)) redesenhar();
  }
  async function resolverFaltantes(faltam) {
    const chaves = [];
    for (const k of faltam) {
      if (!App.registros.unico(tipoDe(k))) { chaves.push(k); continue; }
      const n = (tentativas.get(k) || 0) + 1;
      tentativas.set(k, n);
      if (n > MAX_TENTATIVAS) conflito = true; else querEnviar = true;
    }
    if (!chaves.length) return;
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
          .eq('user_id', uid).eq('tipo', noFio(tipo)).in('id', ids.slice(i, i + 20));
        if (error) throw falha(error, status);
        (data || []).map(doFio).forEach(l => achadas.set(`${l.tipo}:${l.id}`, l));
      }
    }
    const mapa = App.registros.mapa(), doBanco = [];
    let reenviar = false;
    const carimbos = [];
    for (const k of chaves) {
      const s = achadas.get(k), r = mapa.get(k);
      if (!s || !r) continue;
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

  const tipoDe = k => partir(k)[0];
  function recusarTipo(lote) {
    const m = lerMeta();
    for (const l of lote) { m.rejeitados[l.k] = l.atualizado_em; recusadosAgora.add(l.tipo); }
    m.tipoRecusado = true;
    m.tiposRecusados = [...new Set([...(m.tiposRecusados || []), ...lote.map(l => l.tipo)])];
    gravarMeta(m);
  }
  function aceitarTipos(tipos) {
    const m = lerMeta();
    const voltaram = (m.tiposRecusados || []).filter(t => tipos.has(t));
    if (!voltaram.length) return;
    m.tiposRecusados = m.tiposRecusados.filter(t => !tipos.has(t));
    if (!m.tiposRecusados.length) { delete m.tiposRecusados; delete m.tipoRecusado; }
    for (const k of Object.keys(m.rejeitados)) if (voltaram.includes(tipoDe(k))) delete m.rejeitados[k];
    gravarMeta(m);
    voltaram.forEach(t => recusadosAgora.delete(t));
    querEnviar = true;
    App.emit('sync:tipoRecusado');
  }

  function gravarUnico(l, linha) {
    enviados.set(l.k, (enviados.get(l.k) || new Set()).add(ms(l.atualizado_em)));
    const vista = versoes.get(l.k), { dados, atualizado_em, apagado } = linha;
    if (!vista) return cliente.from('registros').upsert([linha], { onConflict: 'user_id,tipo,id', ignoreDuplicates: true });
    return cliente.from('registros').update({ dados, atualizado_em, apagado }).eq('user_id', uid).eq('tipo', l.tipo).eq('id', l.id).eq('recebido_em', vista);
  }
  async function enviarLote(todas) {
    const fora = todas.filter(l => recusadosAgora.has(l.tipo)), lote = todas.filter(l => !recusadosAgora.has(l.tipo));
    if (fora.length) recusarTipo(fora);
    if (!lote.length) return undefined;
    const corpo = lote.map(({ k, tam, ...l }) => ({ ...l, tipo: noFio(l.tipo), user_id: uid }));
    const { data, error, status } = await (App.registros.unico(lote[0].tipo) ? gravarUnico(lote[0], corpo[0]) : cliente.from('registros').upsert(corpo, { onConflict: 'user_id,tipo,id' })).select('tipo,id,atualizado_em');
    if (!error) {
      const faltam = confirmar(lote, data || []);
      aceitarTipos(new Set(lote.map(l => l.tipo)));
      if (faltam.length) await resolverFaltantes(faltam);
      return undefined;
    }
    const e = falha(error, status);
    if (!ehDado(e)) throw e;
    if (lote.length > 1) {
      const meio = Math.ceil(lote.length / 2);
      await enviarLote(lote.slice(0, meio));
      await enviarLote(lote.slice(meio));
      return undefined;
    }
    if (ehTipoRecusado(e)) {
      recusarTipo(lote);
      App.emit('sync:tipoRecusado');
      if (/^vault/.test(lote[0].tipo)) App.emit('sync:vaultRecusado');
    } else {
      const m = lerMeta();
      m.rejeitados[lote[0].k] = lote[0].atualizado_em;
      if (ehCota(e)) { m.cota = true; m.cotaEm = Date.now(); }
      gravarMeta(m);
      if (m.cota) marcarCota(true);
    }
    console.warn('Registro recusado pelo banco', lote[0].k, e.code);
    return undefined;
  }

  async function enviar() {
    const linhas = montarLinhas();
    let lote = [], tam = 0;
    for (const l of linhas) {
      if (App.registros.unico(l.tipo)) {
        if (lote.length) await enviarLote(lote);
        lote = [];
        tam = 0;
        await enviarLote([l]);
        continue;
      }
      if (lote.length && (lote.length >= LOTE || tam + l.tam > LOTE_BYTES)) { await enviarLote(lote); lote = []; tam = 0; }
      lote.push(l);
      tam += l.tam;
    }
    if (lote.length) await enviarLote(lote);
    const m = lerMeta();
    algoRecusado = Object.keys(m.rejeitados).length > 0;
    if (m.cota && !algoRecusado) { delete m.cota; delete m.cotaEm; gravarMeta(m); }
    marcarCota(!!m.cota);
  }

  const unicoPendente = () => { const m = lerMeta(); return m.pendentes.some(k => App.registros.unico(tipoDe(k)) && !m.rejeitados[k]); };
  async function rodar() {
    clearTimeout(timerRetry);
    if (navigator.onLine === false) { definir('offline'); return false; }
    definir('sincronizando');
    conflito = false;
    tentativas.clear();
    recusadosAgora.clear();
    try {
      while (querPuxar || querEnviar) {
        const puxa = querPuxar;
        querPuxar = false;
        querEnviar = false;
        if (puxa) await puxar();
        if (unicoPendente()) await conferirUnicos();
        await enviar();
      }
      falhas = 0;
      definir(algoRecusado || conflito || metaSujo || App.registros.gravacaoFalhou() ? 'erro' : 'sincronizado');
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

  function conferirSelo() {
    const m = lerMeta();
    if (App.registros.semCopia() && (m.completo || m.cursor)) {
      m.completo = false;
      m.cursor = null;
      gravarMeta(m);
    }
    if (App.registros.seloLido() >= ((m.quadros || {}).selo || 0)) return;
    m.cursor = null;
    m.quadros.selo = 0;
    gravarMeta(m);
  }
  function conferirBases() {
    const pend = new Set(lerMeta().pendentes);
    App.registros.basear(App.registros.comBase().filter(t => !pend.has(`${t}:geral`)).map(t => [t, null]));
  }
  function preparar() {
    conferirSelo();
    conferirBases();
    if (preparado) return;
    preparado = true;
    App.on('registros:mudaram', ({ mudados, apagados, anteriores }) => {
      const m = lerMeta(), pend = new Set(m.pendentes);
      for (const [tipo, dados] of Object.entries(anteriores)) if (!pend.has(`${tipo}:geral`)) App.registros.definirBase(tipo, dados);
      mudados.forEach(k => { pend.add(k); delete m.lapides[k]; delete m.rejeitados[k]; });
      apagados.forEach(({ k, t }) => { m.lapides[k] = t; pend.delete(k); delete m.rejeitados[k]; });
      if (m.cota && apagados.length && Date.now() - (m.cotaEm || 0) > 60000) m.rejeitados = {};
      m.pendentes = [...pend];
      gravarMeta(m);
      agendarEnvio();
    });
    window.addEventListener('storage', ev => {
      const chave = App.registros.chave();
      if (!chave || ev.storageArea !== localStorage) return;
      if (ev.key === null || (ev.key === chave && ev.newValue === null)) { App.vault.travar(); location.reload(); return; }
      if (ev.key === chave && recarregar()) redesenhar();
    });
    let ultimaVolta = 0;
    const aoVoltar = () => {
      if (recarregar()) redesenhar();
      if (Date.now() - ultimaVolta < 1000) return;
      ultimaVolta = Date.now();
      pedir(true);
    };
    window.addEventListener('focus', aoVoltar);
    window.addEventListener('online', () => pedir(true));
    window.addEventListener('offline', () => definir('offline'));
    document.addEventListener('visibilitychange', () => { if (document.hidden && temPendencias()) pedir(false); else if (!document.hidden) aoVoltar(); });
    App.on('armazenamento:falhou', recuarCursor);
    if (App.registros.gravacaoFalhou()) recuarCursor();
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

  function anonimoPendente() {
    try { if (localStorage.getItem(CHAVE_PERGUNTA)) return null; } catch (err) { return null; }
    return App.registros.anonimo();
  }
  function responderAnonimo(anon, sim) {
    try {
      localStorage.setItem(CHAVE_PERGUNTA, sim ? 'sim:' + uid : 'nao');
      if (sim) {
        localStorage.setItem(CHAVE_ANON_BACKUP, JSON.stringify(anon.bruto));
        localStorage.removeItem(App.registros.CHAVE_ANONIMA);
      }
    } catch (err) {}
    if (sim) App.registros.trazer(anon);
  }

  function temCopiaAnonima(id) {
    try { return localStorage.getItem(CHAVE_ANON_BACKUP) !== null && ['sim', 'sim:' + id].includes(localStorage.getItem(CHAVE_PERGUNTA)); } catch (err) { return false; }
  }
  function apagarCopiaAnonima(id) {
    if (temCopiaAnonima(id)) localStorage.removeItem(CHAVE_ANON_BACKUP);
  }

  App.sync = {
    preparar,
    iniciar(sb, id) {
      preparar();
      cliente = sb;
      uid = id;
      ativo = true;
      marcarCota(!!lerMeta().cota);
      const meta = lerMeta(), conhecidos = App.registros.TIPOS.join();
      if (meta.tipoRecusado) {
        const tipos = new Set(meta.tiposRecusados || RECUSA_ANTIGA);
        for (const k of Object.keys(meta.rejeitados)) if (tipos.has(tipoDe(k))) delete meta.rejeitados[k];
        delete meta.tipoRecusado;
        delete meta.tiposRecusados;
        gravarMeta(meta);
      }
      for (const k of Object.keys(meta.rejeitados)) if (ehDeQuadro(k)) delete meta.rejeitados[k];
      if (meta.tipos !== conhecidos) {
        meta.tipos = conhecidos;
        meta.cursor = null;
      }
      gravarMeta(meta);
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
    tiposRecusados: () => { const m = lerMeta(); return m.tipoRecusado ? m.tiposRecusados || RECUSA_ANTIGA : []; },
    vaultRecusado: () => App.sync.tiposRecusados().some(t => /^vault/.test(t)),
    jaSincronizou: () => lerMeta().completo,
    enviarAgora: () => pedir(false),
    puxarAgora: () => pedir(true),
    temPendencias,
    situacao: () => situacao,
    definir,
    anonimoPendente,
    responderAnonimo,
    temCopiaAnonima,
    apagarCopiaAnonima
  };
})();
