/* Google Calendar (opcional, desligado por padrão): tarefa com data vira evento no calendário principal.
   Token só na memória deste módulo; prefs.gcal guarda apenas { ativo, calendario }. Falha nunca trava o app: a operação fica na fila em memória. */
(function () {
  'use strict';
  const GSI = 'https://accounts.google.com/gsi/client';
  const ESCOPO = 'https://www.googleapis.com/auth/calendar.app.created'; // só agendas criadas pelo app: não vê os eventos pessoais
  const BASE = 'https://www.googleapis.com/calendar/v3/calendars';
  const agenda = () => (App.estado.prefs.gcal && App.estado.prefs.gcal.calendario) || '';
  const apiEventos = () => `${BASE}/${encodeURIComponent(agenda())}/events`;
  const ID_OK = /^[A-Za-z0-9_-]{1,1024}$/;
  const { esc } = App.u;
  const T = (texto, vars) => esc(App.t(texto, vars));

  let token = null, expira = 0, cliente = null, esperando = null;
  let fila = [];            // [{ tipo: 'criar'|'atualizar'|'apagar', id, evento }] só na memória; recarregar a página perde o que não subiu
  let rodando = false, avisouErro = false, avisouReconectar = false;
  const vistos = new Map(); // id do item -> { q: tem direito a evento, k: título/notas/data/hora, g: gcalId }
  let ajustesEl = null;

  const clientId = () => (App.CONFIG && typeof App.CONFIG.googleClientId === 'string' ? App.CONFIG.googleClientId.trim() : '');
  const ativo = () => !!(App.estado.prefs.gcal && App.estado.prefs.gcal.ativo === true);
  const tokenValido = () => !!token && Date.now() < expira;
  const pad = n => String(n).padStart(2, '0');

  // ---------- Biblioteca do Google, só sob demanda ----------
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
  // Pede o token. `prompt` '' = silencioso (renovação); 'consent' só vem de clique do usuário.
  async function pedirToken(prompt) {
    if (!clientId()) return false;
    try { await carregarGsi(); } catch (err) { return false; }
    return new Promise(res => {
      const t = setTimeout(() => { if (esperando === fim) { esperando = null; res(false); } }, 120000);
      const fim = ok => { clearTimeout(t); res(ok); };
      esperando = fim;
      try { criarCliente().requestAccessToken({ prompt }); } catch (err) { esperando = null; fim(false); }
    });
  }

  // ---------- Corpo do evento ----------
  function corpo(it, patch) {
    const b = { summary: it.titulo || App.t('Sem título'), description: String(it.notas || '').slice(0, 8000) };
    const [y, m, d] = it.data.split('-').map(Number);
    if (App.u.horaOk(it.hora)) {
      const [h, mi] = it.hora.split(':').map(Number);
      const fim = new Date(y, m - 1, d, h, mi + 30);
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const local = dt => `${App.u.iso(dt)}T${pad(dt.getHours())}:${pad(dt.getMinutes())}:00`;
      b.start = { dateTime: local(new Date(y, m - 1, d, h, mi)), timeZone: tz };
      b.end = { dateTime: local(fim), timeZone: tz };
      if (patch) { b.start.date = null; b.end.date = null; }
    } else {
      b.start = { date: it.data };
      b.end = { date: App.u.iso(new Date(y, m - 1, d + 1)) };
      if (patch) { b.start.dateTime = null; b.end.dateTime = null; }
    }
    return b;
  }

  // ---------- Fila ----------
  function enfileirar(tipo, id, evento) {
    if (tipo !== 'apagar' && fila.some(o => o.tipo === tipo && o.id === id)) return; // vale o estado da tarefa na hora de enviar
    if (tipo === 'apagar' && fila.some(o => o.tipo === 'apagar' && o.evento === evento)) return;
    fila.push({ tipo, id, evento });
    esvaziar();
    pintarAjustes();
  }
  const item = id => App.estado.itens.find(x => x.id === id) || null;
  const quer = it => !it.excluidoEm && !!it.data;

  // Devolve 'ok', 'auth' (token recusado) ou 'erro'.
  async function executar(op) {
    let url = apiEventos(), metodo = 'POST', body = null;
    if (op.tipo === 'criar') {
      const it = item(op.id);
      if (!it || !quer(it) || it.gcalId) return 'ok';
      body = corpo(it, false);
    } else if (op.tipo === 'atualizar') {
      const it = item(op.id);
      if (!it || !quer(it) || !it.gcalId) return 'ok';
      url = `${apiEventos()}/${encodeURIComponent(it.gcalId)}`; metodo = 'PATCH'; body = corpo(it, true);
    } else {
      url = `${apiEventos()}/${encodeURIComponent(op.evento)}`; metodo = 'DELETE';
    }
    let r;
    try {
      r = await window.fetch(url, { method: metodo, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch (err) { return avisarErro(App.t('sem conexão')); }
    if (r.status === 401) { token = null; return 'auth'; }
    if (r.status === 404 && metodo === 'POST') { App.estado.prefs.gcal.calendario = ''; App.salvar(); return 'recriar'; } // a agenda AllNotes foi apagada no Google
    if ((r.status === 404 || r.status === 410) && metodo !== 'POST') { // o evento não existe mais no Google
      if (metodo === 'PATCH') { const it = item(op.id); if (it && it.gcalId) { delete it.gcalId; App.salvar(); } }
      return 'ok';
    }
    if (!r.ok) return avisarErro(`HTTP ${r.status}`);
    avisouErro = false;
    if (op.tipo === 'criar') {
      let dados = null;
      try { dados = await r.json(); } catch (err) { /* resposta sem corpo */ }
      const it = item(op.id);
      if (dados && typeof dados.id === 'string' && ID_OK.test(dados.id)) {
        if (it && !it.gcalId) { it.gcalId = dados.id; App.salvar(); }
        else if (!it || quer(it) === false) { fila.push({ tipo: 'apagar', id: op.id, evento: dados.id }); } // virou lixo durante o envio: não deixa evento solto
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
  // Cria a agenda "AllNotes" no Google, para os eventos não se misturarem com os pessoais. Devolve 'ok', 'auth' ou 'erro'.
  async function criarAgenda() {
    let r;
    try {
      r = await window.fetch(BASE, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: 'AllNotes', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
    } catch (err) { return avisarErro(App.t('sem conexão')); }
    if (r.status === 401) { token = null; return 'auth'; }
    if (!r.ok) return avisarErro(`HTTP ${r.status}`);
    let dados = null;
    try { dados = await r.json(); } catch (err) { /* sem corpo */ }
    const id = dados && typeof dados.id === 'string' && dados.id !== 'primary' && /^[A-Za-z0-9._@-]{1,256}$/.test(dados.id) ? dados.id : '';
    if (!id) return avisarErro(App.t('resposta inválida'));
    App.estado.prefs.gcal = { ativo: ativo(), calendario: id };
    App.salvar();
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
          const a = await criarAgenda();
          if (a === 'auth' && ++recusas < 2) continue;
          if (a !== 'ok') break;
        }
        const r = await executar(fila[0]);
        if (r === 'ok') fila.shift();
        else if (r === 'recriar' && ++recriou < 2) continue;
        else if (r === 'auth' && ++recusas < 2) continue; // token vencido no servidor: renova uma vez
        else break; // 'erro' espera a próxima ação
      }
    } finally { rodando = false; pintarAjustes(); }
  }

  // ---------- Observa mudanças das tarefas ----------
  function varrer(agir) {
    const vivos = new Set();
    let gravar = false;
    for (const it of App.estado.itens) {
      vivos.add(it.id);
      const v = vistos.get(it.id), q = quer(it), k = JSON.stringify([it.titulo, it.notas, it.data, it.hora]);
      vistos.set(it.id, { q, k, g: it.gcalId || null });
      if (!agir) continue;
      if (!v) { // tarefa nova aqui; as que chegam da nuvem (criadas há tempo) não geram evento
        const recente = Date.now() - Date.parse(it.criadoEm) < 120000;
        if (it.gcalId && [...vistos].some(([id, x]) => id !== it.id && x.g === it.gcalId)) { delete it.gcalId; gravar = true; } // cópia herdou o id de outro evento
        if (q && !it.gcalId && recente) enfileirar('criar', it.id);
        continue;
      }
      if (it.gcalId) {
        if (!q) { const ev = it.gcalId; delete it.gcalId; gravar = true; enfileirar('apagar', it.id, ev); }
        else if (v.k !== k) enfileirar('atualizar', it.id);
      } else if (q && !v.q) enfileirar('criar', it.id);
    }
    for (const [id, v] of [...vistos]) {
      if (vivos.has(id)) continue;
      vistos.delete(id);
      if (agir && v.g) enfileirar('apagar', id, v.g);
    }
    if (gravar) { App.salvar(); vistos.forEach((v, id) => { const it = item(id); if (it) v.g = it.gcalId || null; }); }
  }
  App.on('mudou', () => {
    try { varrer(ativo()); } catch (err) { console.error(err); }
    if (fila.length && ativo() && !rodando) esvaziar(); // reenvia o que ficou pendente depois de uma falha
  });
  varrer(false);

  // ---------- Conectar e desconectar ----------
  async function conectar() {
    if (!clientId()) return false;
    if (!(await pedirToken(tokenValido() ? '' : 'consent'))) { App.toast(App.t('Não foi possível conectar ao Google Calendar')); return false; }
    varrer(false); // o que já existe não é enviado: sem exportação em massa
    App.estado.prefs.gcal = { ativo: true, calendario: agenda() };
    App.salvar();
    if (!agenda()) await criarAgenda(); // a agenda aparece no Google já ao conectar
    esvaziar();
    pintarAjustes();
    return true;
  }
  // Token que veio do "Entrar com Google" (provider_token do Supabase): liga a integração sem outro pop-up.
  function usarToken(t, segundos) {
    if (typeof t !== 'string' || !t || t.length > 4096) return false;
    token = t; expira = Date.now() + Math.max(60, Number(segundos) || 3600) * 1000 - 60000;
    if (!ativo()) {
      varrer(false); // o que já existe não é enviado: sem exportação em massa
      App.estado.prefs.gcal = { ativo: true, calendario: agenda() };
      App.salvar();
    }
    (agenda() ? Promise.resolve() : criarAgenda()).then(esvaziar);
    pintarAjustes();
    return true;
  }
  function desconectar() {
    const t = token;
    token = null; expira = 0; fila = []; avisouReconectar = false;
    try { if (t && window.google && window.google.accounts && window.google.accounts.oauth2) window.google.accounts.oauth2.revoke(t, () => {}); } catch (err) { /* revogar é de melhor esforço */ }
    App.estado.prefs.gcal = { ativo: false, calendario: agenda() }; // reconectar volta para a mesma agenda
    App.salvar();
    pintarAjustes();
  }

  // ---------- Ajustes ----------
  function pintarAjustes() {
    if (ajustesEl && ajustesEl.isConnected) desenhar(ajustesEl);
  }
  function desenhar(el) {
    let corpoHtml;
    if (!clientId()) corpoHtml = `<p class="subtitulo">${T('A integração precisa de um Client ID do Google em js/config.js (googleClientId).')}</p>`;
    else if (ativo()) {
      corpoHtml = `<p class="subtitulo" data-gcal-status>${T('Conectado. Tarefas com data criadas daqui em diante viram eventos na agenda AllNotes do seu Google Calendar.')}</p>
        ${fila.length ? `<p class="aviso" role="status">${T('{n} envios pendentes', { n: fila.length })}</p>` : ''}
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-gcal="desconectar">${T('Desconectar')}</button></div>
        <p class="subtitulo">${T('Eventos que já estão no Google continuam lá. Notas do Vault nunca são enviadas.')}</p>`;
    } else {
      corpoHtml = `<p class="subtitulo">${T('Opcional. Tarefas com data viram eventos numa agenda própria, AllNotes, separada dos seus eventos pessoais; só as criadas depois de conectar.')}</p>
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

  App.gcal = { ativo, configurado: () => !!clientId(), conectar, desconectar, usarToken, pendentes: () => fila.length, montarAjustes };
})();
