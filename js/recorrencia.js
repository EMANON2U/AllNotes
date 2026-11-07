/* Fase 1 (D): repetição de itens e lembretes. */
(function () {
  'use strict';
  const { parse, iso, hoje } = App.u;
  const EN = App.I18N.en;
  EN['Próxima em {data}'] = 'Next on {data}';
  EN['Lembrete: {titulo}'] = 'Reminder: {titulo}';
  EN['Lembrete perdido: {titulo}'] = 'Missed reminder: {titulo}';
  EN['Abrir'] = 'Open';
  EN['Fechar'] = 'Close';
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
      for (const k of ['id', 'ordem', 'ordemLista', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'recorrenciaProx', 'recorrenciaOrig', 'lembreteDisparadoEm', 'lembreteAdiadoAte', 'gcalId']) delete dados[k];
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
  const IGNORA_USO = new Set(['id', 'ordem', 'ordemLista', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'recorrenciaProx', 'recorrenciaOrig', 'lembreteDisparadoEm', 'lembreteAdiadoAte',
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
  const DIA = 864e5, ADIAR_MS = 10 * 60000;
  const disparados = new Set(); // guarda em memória caso a gravação falhe
  const temNotificacao = () => typeof Notification !== 'undefined';
  const chave = it => `${it.data} ${it.lembrete}`;
  const modoDe = it => it.lembreteModo || App.estado.prefs.lembreteModo || 'popup';

  function quando(it) {
    const [y, m, d] = it.data.slice(0, 10).split('-').map(Number);
    const [h, mi] = it.lembrete.split(':').map(Number);
    return new Date(y, m - 1, d, h || 0, mi || 0).getTime();
  }

  // ----- Pop-up: um <dialog> modal, um lembrete por vez, os outros esperam na fila -----
  const fila = []; // ids à espera
  let dlg = null, atual = null, foco = null;

  // Não interrompe quem edita: folha aberta ou foco num campo de texto seguram o pop-up até soltar (nenhum texto se perde).
  function bloqueado() {
    if (document.querySelector('dialog[open]:not(.lembrete)')) return true;
    const a = document.activeElement;
    if (!a || a === document.body) return false;
    if (a.isContentEditable || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') return true;
    return a.tagName === 'INPUT' && !/^(?:button|checkbox|radio|submit|reset|range|color|file|image)$/i.test(a.type);
  }

  function montar() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'lembrete';
    dlg.setAttribute('role', 'alertdialog');
    dlg.setAttribute('aria-labelledby', 'lembrete-titulo');
    dlg.setAttribute('aria-describedby', 'lembrete-quando');
    // Fechar explícito: o lembrete nunca fecha ao tocar fora (some só por uma das ações ou por Fechar, que vale como Dispensar)
    dlg.innerHTML = `<div class="lembrete-card">
      <button type="button" class="link lembrete-fechar" data-l="fechar"></button>
      <p class="lembrete-etq" data-l-etq></p>
      <h2 class="lembrete-titulo" id="lembrete-titulo"></h2>
      <p class="lembrete-quando" id="lembrete-quando"></p>
      <p class="lembrete-mais" data-l-mais hidden></p>
      <div class="lembrete-acoes">
        <button type="button" class="botao lembrete-primario" data-l="concluir" autofocus></button>
        <button type="button" class="botao" data-l="adiar"></button>
        <button type="button" class="botao" data-l="abrir"></button>
        <button type="button" class="botao" data-l="dispensar"></button>
      </div></div>`;
    dlg.addEventListener('click', ev => { const b = ev.target.closest('[data-l]'); if (b) agir(b.dataset.l === 'fechar' ? 'dispensar' : b.dataset.l); });
    dlg.addEventListener('cancel', ev => { ev.preventDefault(); agir('dispensar'); }); // Esc = Dispensar
    return dlg;
  }

  function atualizarMais() {
    if (!dlg) return;
    const m = dlg.querySelector('[data-l-mais]');
    m.hidden = !fila.length;
    m.textContent = App.t('mais {n}', { n: fila.length });
  }

  function mostrar(it) {
    montar();
    if (!dlg.isConnected) document.body.append(dlg);
    if (!foco) foco = document.activeElement;
    atual = it;
    const q = s => dlg.querySelector(s);
    q('[data-l-etq]').textContent = App.t('Lembrete');
    q('.lembrete-titulo').textContent = it.titulo;
    q('.lembrete-quando').textContent = `${App.u.rotuloData(it.data)} · ${App.u.fmtHora(it.lembrete)}`;
    q('[data-l="fechar"]').textContent = App.t('Fechar');
    q('[data-l="concluir"]').textContent = App.t('Concluir');
    q('[data-l="adiar"]').textContent = App.t('Adiar 10 min');
    q('[data-l="abrir"]').textContent = App.t('Abrir');
    q('[data-l="dispensar"]').textContent = App.t('Dispensar');
    atualizarMais();
    dlg.showModal();
    q('[data-l="concluir"]').focus();
  }

  // Mostra o próximo da fila se nada segura. Devolve true se abriu um.
  function tentar() {
    if (dlg && dlg.open) return false;
    if (!fila.length || bloqueado()) return false;
    while (fila.length) {
      const id = fila.shift();
      const it = App.estado.itens.find(x => x.id === id);
      // Sumiu, foi concluído/excluído ou mudou de hora enquanto esperava: não avisa.
      if (!it || it.excluidoEm || it.feito || !it.lembrete || !it.data || !disparados.has(it.id + '|' + chave(it))) continue;
      mostrar(it);
      return true;
    }
    return false;
  }

  function enfileirar(it) {
    if ((atual && atual.id === it.id) || fila.includes(it.id)) return;
    fila.push(it.id);
    atualizarMais();
    tentar();
  }

  function agir(acao) {
    if (!atual) return;
    const id = atual.id;
    atual = null;
    dlg.close();
    const it = App.estado.itens.find(x => x.id === id);
    if (it) {
      if (acao === 'concluir') App.itens.concluir(id, true);
      else if (acao === 'adiar') adiar(it);
      else if (acao === 'abrir') App.abrirItem(it); // a folha aberta segura o resto da fila
    }
    if (tentar() || (dlg && dlg.open)) return;
    const f = foco;
    foco = null;
    if (acao !== 'abrir' && f && f.isConnected && typeof f.focus === 'function') { try { f.focus(); } catch (e) { /* ok */ } }
  }

  // Adiar não mexe nos dados da tarefa: o campo é só deste aparelho (SO_APARELHO em core.js), gravado direto como lembreteDisparadoEm.
  function adiar(it) {
    it.lembreteDisparadoEm = chave(it);
    it.lembreteAdiadoAte = new Date(Date.now() + ADIAR_MS).toISOString();
    App.salvar();
    App.toast(App.t('Adiado por 10 min'));
  }

  function notificar(it) {
    if (!temNotificacao() || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(it.titulo, { body: `${App.u.rotuloData(it.data)} ${App.u.fmtHora(it.lembrete)}`, tag: it.id });
      n.onclick = () => { try { window.focus(); } catch (e) { /* ok */ } App.abrirItem(it); n.close(); };
    } catch (e) { /* sem notificação de sistema */ }
  }

  function avisar(it) {
    if (modoDe(it) === 'sutil') {
      App.toast(App.t('Lembrete: {titulo}', { titulo: it.titulo }), { acao: { rotulo: App.t('Abrir'), fn: () => App.abrirItem(it) } });
      notificar(it);
      return;
    }
    enfileirar(it);
    if (document.hidden) notificar(it); // aba escondida: o pop-up espera a volta, o sistema avisa agora
  }

  // `t` = hora marcada (ou a do adiamento): mais de um dia de atraso vira "perdido", sem pop-up.
  function disparar(it, t, agora) {
    if (agora - t <= DIA) avisar(it);
    else App.toast(App.t('Lembrete perdido: {titulo}', { titulo: it.titulo }), { acao: { rotulo: App.t('Abrir'), fn: () => App.abrirItem(it) } }); // só uma vez: `disparados` e lembreteDisparadoEm impedem repetir
  }

  function verificar() {
    if (!App.estado) return;
    const agora = Date.now();
    let pendente = false, marcou = false;
    for (const it of App.ativos(App.estado.itens).slice()) {
      if (!it.lembrete || !it.data || it.feito) continue;
      const k = chave(it);
      // Adiado: só vale enquanto a data/hora é a que já tinha disparado; a hora absoluta atravessa a meia-noite sem conta de dia.
      const adiado = it.lembreteAdiadoAte && it.lembreteDisparadoEm === k ? Date.parse(it.lembreteAdiadoAte) : NaN;
      if (!isNaN(adiado)) {
        if (adiado > agora) { pendente = true; continue; }
        disparados.add(it.id + '|' + k);
        delete it.lembreteAdiadoAte;
        marcou = true;
        disparar(it, adiado, agora);
        continue;
      }
      if (it.lembreteDisparadoEm === k || disparados.has(it.id + '|' + k)) continue;
      const t = quando(it);
      if (isNaN(t)) continue;
      if (t > agora) { pendente = true; continue; }
      disparados.add(it.id + '|' + k);
      if (it.lembreteAdiadoAte) delete it.lembreteAdiadoAte;
      disparar(it, t, agora);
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
  // Pop-up em espera: tenta de novo quando a folha fecha (close não borbulha: captura) ou o foco sai do campo.
  document.addEventListener('close', () => setTimeout(tentar, 50), true);
  document.addEventListener('focusout', () => setTimeout(tentar, 250));
  setTimeout(verificar, 1500);
})();
