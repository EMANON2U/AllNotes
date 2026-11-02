/* Fase 1 (D): repetição de itens e lembretes. */
(function () {
  'use strict';
  const { parse, iso, hoje } = App.u;
  const EN = App.I18N.en;
  EN['Próxima em {data}'] = 'Next on {data}';
  EN['Lembrete: {titulo}'] = 'Reminder: {titulo}';
  EN['Lembrete perdido: {titulo}'] = 'Missed reminder: {titulo}';
  EN['Abrir'] = 'Open';
  EN['Ativar avisos'] = 'Enable alerts';
  EN['Ative os avisos para receber lembretes fora do site'] = 'Enable alerts to get reminders outside the site';

  // ---------- Repetição ----------
  const processando = new Set();

  const ultimoDia = (ano, mes) => new Date(ano, mes + 1, 0).getDate();

  // Dia do mês de onde a repetição mensal/anual parte: o `recorrenciaDia` guardado (dia 31 que caiu no 28 em fevereiro volta ao 31 em março).
  // Só vale enquanto a data ainda é a que ele produz; se a pessoa mudou a data do item, vale o dia dela.
  function diaBase(item) {
    const d = parse(item.data || hoje()), dia = item.recorrenciaDia;
    const coerente = Number.isInteger(dia) && dia >= 1 && dia <= 31 && d.getDate() === Math.min(dia, ultimoDia(d.getFullYear(), d.getMonth()));
    return coerente ? dia : d.getDate();
  }

  function somar(data, freq, n, dia) {
    const d = parse(data || hoje());
    if (freq === 'diaria') return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
    if (freq === 'semanal') return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * n));
    const meses = freq === 'anual' ? 12 * n : n;
    const alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1);
    return iso(new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(dia || d.getDate(), ultimoDia(alvo.getFullYear(), alvo.getMonth()))));
  }

  function proxima(item) {
    const rec = item.recorrencia;
    if (!rec || processando.has(item.id)) return;
    if (!['diaria', 'semanal', 'mensal', 'anual'].includes(rec.freq)) return;
    processando.add(item.id);
    try {
      const intervalo = Math.max(1, parseInt(rec.intervalo, 10) || 1);
      const dados = JSON.parse(JSON.stringify(item));
      for (const k of ['id', 'ordem', 'ordemLista', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'recorrenciaProx', 'recorrenciaOrig', 'lembreteDisparadoEm']) delete dados[k];
      const dia = diaBase(item);
      // hora, lembrete, noLista e noKanban já vêm na cópia; o prazo anda o mesmo intervalo da data.
      Object.assign(dados, {
        data: somar(item.data, rec.freq, intervalo, dia),
        prazo: item.prazo ? somar(item.prazo, rec.freq, intervalo) : null,
        recorrenciaDia: dia,
        feito: false, coluna: null, valorPago: null, pago: false,
        subtarefas: (item.subtarefas || []).map(s => ({ ...s, feito: false })),
        recorrencia: { ...rec }
      });
      const nova = App.itens.criar(dados);
      nova.atualizadoEm = nova.criadoEm; // marca "sem edição" para o desfazer; persiste no salvar abaixo
      App.itens.atualizar(item.id, { recorrencia: null, recorrenciaProx: nova.id, recorrenciaOrig: { ...rec } });
      App.toast(App.t('Próxima em {data}', { data: App.u.rotuloData(nova.data) }));
    } finally {
      processando.delete(item.id);
    }
  }

  // A próxima está "em uso" se a pessoa mexeu no conteúdo dela. Reordenar no kanban/lista (ordem, ordemLista) carimba atualizadoEm, mas não conta.
  const IGNORA_USO = new Set(['id', 'ordem', 'ordemLista', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'recorrenciaProx', 'recorrenciaOrig', 'lembreteDisparadoEm',
    'data', 'prazo', 'recorrenciaDia', 'feito', 'coluna', 'valorPago', 'pago', 'subtarefas', 'recorrencia']);
  function emUso(prox, item) {
    if (prox.feito || prox.pago || prox.valorPago != null) return true;
    if (JSON.stringify(prox.recorrencia) !== JSON.stringify(item.recorrenciaOrig)) return true;
    const sub = s => JSON.stringify((s || []).map(x => ({ ...x, feito: false })));
    if (sub(prox.subtarefas) !== sub(item.subtarefas) || (prox.subtarefas || []).some(s => s.feito)) return true;
    for (const k of new Set([...Object.keys(prox), ...Object.keys(item)])) {
      if (!IGNORA_USO.has(k) && JSON.stringify(prox[k]) !== JSON.stringify(item[k])) return true;
    }
    const rec = item.recorrenciaOrig;
    if (rec && prox.data !== somar(item.data, rec.freq, Math.max(1, parseInt(rec.intervalo, 10) || 1), prox.recorrenciaDia)) return true;
    if (rec && (prox.prazo || null) !== (item.prazo ? somar(item.prazo, rec.freq, Math.max(1, parseInt(rec.intervalo, 10) || 1)) : null)) return true;
    const j = App.janela(prox.janelaId);
    const aberta = j && (j.colunas.find(c => !c.concluida) || j.colunas[0]);
    return !!(prox.coluna && aberta && prox.coluna !== aberta.id);
  }

  function desfazer(item) {
    if (!item.recorrenciaProx || processando.has(item.id)) return;
    processando.add(item.id);
    try {
      const prox = App.estado.itens.find(x => x.id === item.recorrenciaProx);
      if (prox && !prox.excluidoEm && emUso(prox, item)) return; // próxima já em uso: mantém a cadeia
      if (prox && !prox.excluidoEm) App.itens.apagar(prox.id);
      App.itens.atualizar(item.id, { recorrencia: item.recorrenciaOrig || null, recorrenciaProx: null, recorrenciaOrig: null });
    } finally {
      processando.delete(item.id);
    }
  }

  App.on('item:concluido', ({ item }) => proxima(item));
  App.on('item:reaberto', ({ item }) => desfazer(item));

  // ---------- Lembretes ----------
  const DIA = 864e5;
  const disparados = new Set(); // guarda em memória caso a gravação falhe
  const temNotificacao = () => typeof Notification !== 'undefined';
  const chave = it => `${it.data} ${it.lembrete}`;

  function quando(it) {
    const [y, m, d] = it.data.slice(0, 10).split('-').map(Number);
    const [h, mi] = it.lembrete.split(':').map(Number);
    return new Date(y, m - 1, d, h || 0, mi || 0).getTime();
  }

  function avisar(it) {
    App.toast(App.t('Lembrete: {titulo}', { titulo: it.titulo }), { acao: { rotulo: App.t('Abrir'), fn: () => App.abrirItem(it) } });
    if (!temNotificacao() || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(it.titulo, { body: `${App.u.rotuloData(it.data)} ${App.u.fmtHora(it.lembrete)}`, tag: it.id });
      n.onclick = () => { try { window.focus(); } catch (e) { /* ok */ } App.abrirItem(it); n.close(); };
    } catch (e) { /* sem notificação de sistema */ }
  }

  function verificar() {
    if (!App.estado) return;
    const agora = Date.now();
    let pendente = false, marcou = false;
    for (const it of App.ativos(App.estado.itens).slice()) {
      if (!it.lembrete || !it.data || it.feito) continue;
      const k = chave(it);
      if (it.lembreteDisparadoEm === k || disparados.has(it.id + '|' + k)) continue;
      const t = quando(it);
      if (isNaN(t)) continue;
      if (t > agora) { pendente = true; continue; }
      disparados.add(it.id + '|' + k);
      if (agora - t <= DIA) avisar(it);
      else App.toast(App.t('Lembrete perdido: {titulo}', { titulo: it.titulo }), { acao: { rotulo: App.t('Abrir'), fn: () => App.abrirItem(it) } }); // só uma vez: `disparados` e lembreteDisparadoEm impedem repetir
      // Grava o campo direto, sem App.itens.atualizar: ele carimbaria a cópia com a hora de agora e, com a cópia velha,
      // subiria por cima de uma edição ou exclusão feita em outro aparelho. O campo é só deste aparelho (SO_APARELHO em core.js).
      it.lembreteDisparadoEm = k;
      marcou = true;
    }
    if (marcou) App.salvar();
    if (pendente) pedirPermissao();
  }

  function pedirPermissao() {
    if (!temNotificacao() || Notification.permission !== 'default') return;
    const prefs = App.estado.prefs;
    if (prefs.avisosPerguntado) return;
    prefs.avisosPerguntado = true;
    App.salvar();
    App.toast(App.t('Ative os avisos para receber lembretes fora do site'), {
      acao: { rotulo: App.t('Ativar avisos'), fn: () => { try { Notification.requestPermission(); } catch (e) { /* ok */ } } }
    });
  }

  setInterval(verificar, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificar(); });
  setTimeout(verificar, 1500);
})();
