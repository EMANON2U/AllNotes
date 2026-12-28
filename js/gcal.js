(function () {
  'use strict';
  const GSI = 'https://accounts.google.com/gsi/client';
  const ESCOPO = 'https://www.googleapis.com/auth/calendar.app.created';
  const BASE = 'https://www.googleapis.com/calendar/v3/calendars';
  const agenda = () => (App.estado.prefs.gcal && App.estado.prefs.gcal.calendario) || '';
  const apiEventos = () => `${BASE}/${encodeURIComponent(agenda())}/events`;
  const { T, pad } = App.u;

  let token = null, expira = 0, cliente = null, esperando = null;
  let fila = [];
  let rodando = false, avisouErro = false, avisouReconectar = false;
  const vistos = new Map();
  let ajustesEl = null;

  const clientId = () => (App.CONFIG && typeof App.CONFIG.googleClientId === 'string' ? App.CONFIG.googleClientId.trim() : '');
  const ativo = () => !!(App.modulos.ligado('calendario') && App.estado.prefs.gcal && App.estado.prefs.gcal.ativo === true);
  const tokenValido = () => !!token && Date.now() < expira;

  let carregando = null;
  function carregarGsi() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    if (carregando) return carregando;
    carregando = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = GSI; s.async = true;
      s.onload = () => res();
      s.onerror = () => { carregando = null; s.remove(); rej(new Error('gsi')); };
      document.head.append(s);
    });
    return carregando;
  }
  function criarCliente() {
    if (cliente) return cliente;
    cliente = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId(), scope: ESCOPO,
      callback: r => {
        if (r && r.access_token && !r.error) {
          token = r.access_token; expira = Date.now() + Math.max(60, Number(r.expires_in) || 3600) * 1000 - 60000;
          avisouReconectar = false;
          const e = esperando; esperando = null; if (e) e(true);
          esvaziar();
        } else { const e = esperando; esperando = null; if (e) e(false); }
      },
      error_callback: () => { const e = esperando; esperando = null; if (e) e(false); }
    });
    return cliente;
  }
  async function pedirToken(prompt) {
    if (!clientId()) return false;
    try { await carregarGsi(); } catch (err) { return false; }
    return new Promise(res => {
      if (esperando) esperando(false);
      const t = setTimeout(() => { if (esperando === fim) esperando = null; res(false); }, 120000);
      const fim = ok => { clearTimeout(t); res(ok); };
      esperando = fim;
      try { criarCliente().requestAccessToken({ prompt }); } catch (err) { esperando = null; fim(false); }
    });
  }

  function regra(it) {
    if (!it.recorrencia) return null;
    const [, m, d] = it.data.split('-').map(Number);
    const ultimos = d > 28 ? `;BYMONTHDAY=${[28, 29, 30, 31].filter(x => x <= d).join(',')};BYSETPOS=-1` : '';
    const { freq, intervalo } = it.recorrencia, cada = intervalo > 1 ? `;INTERVAL=${intervalo}` : '';
    if (freq === 'diaria') return [`RRULE:FREQ=DAILY${cada}`];
    if (freq === 'semanal') return [`RRULE:FREQ=WEEKLY${cada}`];
    if (freq === 'mensal') return [`RRULE:FREQ=MONTHLY${cada}${ultimos}`];
    return [`RRULE:FREQ=YEARLY${cada}${m === 2 && d === 29 ? ';BYMONTH=2' + ultimos : ''}`];
  }
  function corpo(it, patch, eraCompromisso) {
    const b = { summary: it.titulo || App.t('Sem título'), description: String(it.notas || '').slice(0, 8000) };
    const compromisso = App.u.ehCompromisso(it);
    if (compromisso && (patch || it.local)) b.location = it.local || null;
    if (compromisso && (patch || it.recorrencia)) b.recurrence = regra(it);
    if (!compromisso && eraCompromisso) b.location = b.recurrence = null;
    const [y, m, d] = it.data.split('-').map(Number), noites = compromisso && it.dataFim ? App.u.noites(it.data, it.dataFim) : 0;
    if (App.u.horaOk(it.hora)) {
      const [h, mi] = it.hora.split(':').map(Number);
      const [fh, fm] = (it.horaFim || '').split(':').map(Number);
      const fim = !compromisso ? new Date(y, m - 1, d, h, mi + 30) : it.horaFim ? new Date(y, m - 1, d + (App.u.viraNoite(it) ? 1 : noites), fh, fm) : noites ? new Date(y, m - 1, d + noites + 1) : new Date(y, m - 1, d, h, mi + 60);
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const local = dt => `${App.u.iso(dt)}T${pad(dt.getHours())}:${pad(dt.getMinutes())}:00`;
      b.start = { dateTime: local(new Date(y, m - 1, d, h, mi)), timeZone: tz };
      b.end = { dateTime: local(fim), timeZone: tz };
      if (patch) { b.start.date = null; b.end.date = null; }
    } else {
      b.start = { date: it.data };
      b.end = { date: App.u.iso(new Date(y, m - 1, d + noites + 1)) };
      if (patch) { b.start.dateTime = null; b.end.dateTime = null; }
    }
    return b;
  }

  function enfileirar(tipo, id, evento, eraCompromisso) {
    const igual = tipo !== 'apagar' && fila.find(o => o.tipo === tipo && o.id === id);
    if (igual) { igual.eraCompromisso = igual.eraCompromisso || !!eraCompromisso; return; }
    if (tipo === 'apagar' && fila.some(o => o.tipo === 'apagar' && o.evento === evento)) return;
    fila.push({ tipo, id, evento, eraCompromisso: !!eraCompromisso });
    esvaziar();
    pintarAjustes();
  }
  const quer = it => !it.excluidoEm && !!it.data && !App.u.ehGasto(it);

  async function executar(op) {
    let url = apiEventos(), metodo = 'POST', body = null;
    if (op.tipo === 'criar') {
      const it = App.itens.achar(op.id);
      if (!it || !quer(it) || it.gcalId) return 'ok';
      body = corpo(it, false);
    } else if (op.tipo === 'atualizar') {
      const it = App.itens.achar(op.id);
      if (!it || !quer(it) || !it.gcalId) return 'ok';
      url = `${apiEventos()}/${encodeURIComponent(it.gcalId)}`; metodo = 'PATCH'; body = corpo(it, true, op.eraCompromisso);
    } else {
      url = `${apiEventos()}/${encodeURIComponent(op.evento)}`; metodo = 'DELETE';
    }
    let r;
    try {
      r = await window.fetch(url, { method: metodo, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch (err) { return avisarErro(App.t('sem conexão')); }
    if (r.status === 401) { token = null; return 'auth'; }
    if (r.status === 404 && metodo === 'POST') {
      if ((await agendaExiste()) !== false) return avisarErro('HTTP 404');
      App.estado.prefs.gcal = { ativo: ativo(), calendario: '' };
      App.salvar();
      return 'recriar';
    }
    if ((r.status === 404 || r.status === 410) && metodo !== 'POST') {
      if (metodo === 'PATCH') { const it = App.itens.achar(op.id); if (it && it.gcalId) { delete it.gcalId; App.salvar(); } }
      return 'ok';
    }
    if (!r.ok) return avisarErro(`HTTP ${r.status}`);
    avisouErro = false;
    if (op.tipo === 'criar') {
      let dados = null;
      try { dados = await r.json(); } catch (err) {}
      const it = App.itens.achar(op.id);
      if (dados && App.u.gcalIdOk(dados.id)) {
        if (it && !it.gcalId) { it.gcalId = dados.id; App.salvar(); }
        else if (!it || quer(it) === false) { fila.push({ tipo: 'apagar', id: op.id, evento: dados.id }); }
      }
    }
    return 'ok';
  }
  function avisarErro(msg) {
    if (!avisouErro) { avisouErro = true; App.toast(App.t('Google Calendar: {erro}', { erro: msg })); }
    return 'erro';
  }
  function avisarReconectar() {
    if (avisouReconectar) return;
    avisouReconectar = true;
    App.toast(App.t('Reconectar Google Calendar'), { acao: { rotulo: App.t('Reconectar'), fn: () => conectar() } });
  }
  async function agendaExiste() {
    if (!agenda()) return false;
    try {
      const r = await window.fetch(`${BASE}/${encodeURIComponent(agenda())}`, { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) return true;
      if (r.status === 404 || r.status === 410) return false;
    } catch (err) {}
    return null;
  }
  async function aguardarNuvem() {
    if (!App.contaAtiva) return true;
    for (let i = 0; i < 60 && !(App.sync && App.sync.ativo()); i++) await new Promise(r => setTimeout(r, 500));
    if (!(App.sync && App.sync.ativo())) return false;
    try { return (await App.sync.puxarAgora()) === true; } catch (err) { return false; }
  }
  let criando = null;
  function garantirAgenda() {
    if (agenda()) return Promise.resolve('ok');
    if (!criando) {
      criando = (async () => {
        try {
          if (!(await aguardarNuvem())) return avisarErro(App.t('aguardando a sincronização'));
          if (agenda()) return 'ok';
          return await criarAgenda();
        } finally { criando = null; }
      })();
    }
    return criando;
  }
  async function criarAgenda() {
    let r;
    try {
      r = await window.fetch(BASE, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: 'AllNotes', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
    } catch (err) { return avisarErro(App.t('sem conexão')); }
    if (r.status === 401) { token = null; return 'auth'; }
    if (!r.ok) return avisarErro(`HTTP ${r.status}`);
    let dados = null;
    try { dados = await r.json(); } catch (err) {}
    const id = App.u.agendaOk(dados && dados.id);
    if (!id) return avisarErro(App.t('resposta inválida'));
    App.estado.prefs.gcal = { ativo: ativo(), calendario: id };
    App.salvar();
    App.salvarAgora();
    if (App.sync && App.sync.ativo()) App.sync.enviarAgora();
    return 'ok';
  }
  async function esvaziar() {
    if (rodando || !ativo()) return;
    rodando = true;
    let recusas = 0, recriou = 0;
    try {
      while (fila.length) {
        if (!tokenValido() && !(await pedirToken(''))) { avisarReconectar(); break; }
        if (!agenda()) {
          const a = await garantirAgenda();
          if (a === 'auth' && ++recusas < 2) continue;
          if (a !== 'ok') break;
        }
        const r = await executar(fila[0]);
        if (r === 'ok') fila.shift();
        else if (r === 'recriar' && ++recriou < 2) continue;
        else if (r === 'auth' && ++recusas < 2) continue;
        else break;
      }
    } finally { rodando = false; pintarAjustes(); }
  }

  function varrer(agir) {
    const vivos = new Set();
    let gravar = false;
    const donos = new Map();
    if (agir) for (const [id, x] of vistos) if (x.g) donos.set(x.g, (donos.get(x.g) || new Set()).add(id));
    for (const it of App.estado.itens) {
      vivos.add(it.id);
      const v = vistos.get(it.id), q = quer(it), c = App.u.ehCompromisso(it), k = JSON.stringify([it.titulo, it.notas, it.data, it.hora, c && [it.dataFim, it.horaFim, it.local, it.recorrencia]]);
      vistos.set(it.id, { q, k, c, g: it.gcalId || null });
      if (!agir) continue;
      if (v && v.g !== (it.gcalId || null) && v.g) donos.get(v.g).delete(it.id);
      if (it.gcalId) donos.set(it.gcalId, (donos.get(it.gcalId) || new Set()).add(it.id));
      if (!v) {
        const recente = Date.now() - Date.parse(it.criadoEm) < 120000;
        if (it.gcalId && donos.get(it.gcalId).size > 1) { donos.get(it.gcalId).delete(it.id); delete it.gcalId; gravar = true; }
        if (q && !it.gcalId && recente) enfileirar('criar', it.id);
        continue;
      }
      if (it.gcalId) {
        if (!q) { const ev = it.gcalId; delete it.gcalId; gravar = true; enfileirar('apagar', it.id, ev); }
        else if (v.k !== k) enfileirar('atualizar', it.id, null, v.c);
      } else if (q && !v.q) enfileirar('criar', it.id);
    }
    for (const [id, v] of [...vistos]) {
      if (vivos.has(id)) continue;
      vistos.delete(id);
      if (agir && v.g) enfileirar('apagar', id, v.g);
    }
    if (gravar) { App.salvar(); vistos.forEach((v, id) => { const it = App.itens.achar(id); if (it) v.g = it.gcalId || null; }); }
  }
  varrer(false);
  let vigiando = ativo();
  App.on('mudou', () => {
    const on = ativo();
    if (on) { try { varrer(vigiando); } catch (err) { console.error(err); } }
    vigiando = on;
    if (fila.length && on && !rodando) esvaziar();
  });

  async function conectar() {
    if (!clientId()) return false;
    if (!(await pedirToken(tokenValido() ? '' : 'consent'))) { App.toast(App.t('Não foi possível conectar ao Google Calendar')); return false; }
    varrer(false);
    App.estado.prefs.gcal = { ativo: true, calendario: agenda() };
    App.salvar();
    await garantirAgenda();
    esvaziar();
    pintarAjustes();
    return true;
  }
  function revogar() {
    const t = token;
    token = null; expira = 0; fila = []; avisouReconectar = false;
    try { if (t && window.google && window.google.accounts && window.google.accounts.oauth2) window.google.accounts.oauth2.revoke(t, () => {}); } catch (err) {}
  }
  function desconectar() {
    revogar();
    App.estado.prefs.gcal = { ativo: false, calendario: agenda() };
    App.salvar();
    pintarAjustes();
  }

  function pintarAjustes() {
    if (ajustesEl && ajustesEl.isConnected) desenhar(ajustesEl);
  }
  function desenhar(el) {
    let corpoHtml;
    if (!clientId()) corpoHtml = `<p class="subtitulo">${T('A integração precisa de um Client ID do Google em js/config.js (googleClientId).')}</p>`;
    else if (ativo()) {
      corpoHtml = `<p class="subtitulo">${T('Conectado. Tarefas com data e compromissos criados daqui em diante viram eventos na agenda AllNotes do seu Google Calendar.')}</p>
        ${fila.length ? `<p class="aviso" role="status">${T('{n} envios pendentes', { n: fila.length })}</p>` : ''}
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-gcal="desconectar">${T('Desconectar')}</button></div>
        <p class="subtitulo">${T('Eventos que já estão no Google continuam lá. Notas do Vault nunca são enviadas.')}</p>`;
    } else {
      corpoHtml = `<p class="subtitulo">${T('Opcional. Tarefas com data e compromissos viram eventos numa agenda própria, AllNotes, separada dos seus eventos pessoais; só os criados depois de conectar.')}</p>
        <div class="ajustes-acoes"><button type="button" class="botao" data-gcal="conectar">${T('Conectar Google Calendar')}</button></div>`;
    }
    el.innerHTML = `<h2>${T('Google Calendar')}</h2>${corpoHtml}`;
  }
  function montarAjustes(el) {
    ajustesEl = el;
    desenhar(el);
    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-gcal]');
      if (!b) return;
      if (b.dataset.gcal === 'conectar') conectar(); else desconectar();
    });
  }

  App.gcal = { montarAjustes, revogar, corpo, regra };
})();
