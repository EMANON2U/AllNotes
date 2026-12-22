(function () {
  'use strict';
  const { parse, iso, hoje } = App.u;
  const EN = App.I18N.en;
  EN['Próxima em {data}'] = 'Next on {data}';
  EN['Lembrete: {titulo}'] = 'Reminder: {titulo}';
  EN['Lembrete perdido: {titulo}'] = 'Missed reminder: {titulo}';
  EN['Abrir'] = 'Open';
  EN['Não foi possível calcular a próxima ocorrência.'] = 'Could not work out the next occurrence.';
  EN['Fechar'] = 'Close';
  EN['Ativar avisos'] = 'Enable alerts';
  EN['Ative os avisos para receber lembretes fora do site'] = 'Enable alerts to get reminders outside the site';

  const processando = new Set();

  const ultimoDia = (ano, mes) => new Date(ano, mes + 1, 0).getDate();

  function diaBase(item) {
    const d = parse(item.data || hoje()), dia = item.recorrenciaDia;
    const coerente = Number.isInteger(dia) && dia >= 1 && dia <= 31 && d.getDate() === Math.min(dia, ultimoDia(d.getFullYear(), d.getMonth()));
    return coerente ? dia : d.getDate();
  }

  const INTERVALO_MAX = 999;
  const intervaloDe = rec => Math.min(INTERVALO_MAX, Math.max(1, parseInt(rec.intervalo, 10) || 1));
  const dataValida = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(parse(s)) === s;

  function somar(data, freq, n, dia) {
    const d = parse(data || hoje());
    let r;
    if (freq === 'diaria') r = iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
    else if (freq === 'semanal') r = iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * n));
    else {
      const meses = freq === 'anual' ? 12 * n : n;
      const alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1);
      r = iso(new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(dia || d.getDate(), ultimoDia(alvo.getFullYear(), alvo.getMonth()))));
    }
    return dataValida(r) ? r : null;
  }

  function ocorrencias(item, de, ate) {
    const rec = App.u.ehCompromisso(item) ? item.recorrencia : null;
    if (!item.data || !dataValida(de) || !dataValida(ate)) return [];
    if (!rec) return item.data >= de && item.data <= ate ? [item.data] : [];
    const base = parse(item.data), inicio = parse(de), passo = rec.freq === 'anual' ? 12 : 1;
    const meses = (inicio.getFullYear() - base.getFullYear()) * 12 + inicio.getMonth() - base.getMonth();
    const lista = [];
    for (let n = Math.max(0, Math.floor(meses / passo)); ; n++) {
      const dia = somar(item.data, rec.freq, n, base.getDate());
      if (!dia || dia > ate) return lista;
      if (dia >= de) lista.push(dia);
    }
  }
  function ultimaOcorrencia(item, ate) {
    if (!item.recorrencia || !App.u.ehCompromisso(item) || item.data >= ate) return item.data;
    const d = parse(ate);
    const lista = ocorrencias(item, iso(new Date(d.getFullYear() - 1, d.getMonth(), 1)), ate);
    return lista.length ? lista[lista.length - 1] : item.data;
  }
  const andar = (data, n) => { const d = parse(data); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
  const { noites } = App.u;
  const diasAMais = item => (App.u.ehCompromisso(item) && item.dataFim ? noites(item.data, item.dataFim) - (item.horaFim === '00:00' ? 1 : 0) : 0);
  const recuar = (item, de, n) => (de <= item.data ? de : n >= noites(item.data, de) ? item.data : andar(de, -n));
  function dias(item, de, ate) {
    const mais = diasAMais(item), lista = new Set();
    for (const ini of ocorrencias(item, recuar(item, de, mais), ate)) {
      for (let k = Math.max(0, noites(ini, de)), fim = Math.min(mais, noites(ini, ate)); k <= fim; k++) lista.add(andar(ini, k));
    }
    return [...lista];
  }
  function trecho(item, dia) {
    const mais = diasAMais(item), inicio = ocorrencias(item, recuar(item, dia, mais), dia).pop();
    return inicio ? { inicio, n: noites(inicio, dia) + 1, total: mais + 1 } : null;
  }
  function daVez(item) {
    if (!item.recorrencia || item.data >= hoje()) return item.data;
    return ocorrencias(item, recuar(item, hoje(), diasAMais(item)), andar(hoje(), 366))[0] || item.data;
  }
  function quandoCai(item, inicio) {
    const dia = App.u.rotuloData(inicio);
    if (!item.dataFim) return [dia, App.u.faixaHora(item)].filter(Boolean);
    const fim = App.u.fmtData(andar(inicio, noites(item.data, item.dataFim)));
    return [[[dia, item.hora], [fim, item.horaFim]].map(([d, h]) => (h ? `${d}, ${App.u.fmtHora(h)}` : d)).join(' – ')];
  }
  App.recorrencia = { ocorrencias, ultima: ultimaOcorrencia, dias, trecho, daVez, quando: quandoCai, longo: item => diasAMais(item) > 0, fim: (item, inicio) => andar(inicio, diasAMais(item)) };

  function prazoDaProxima(item, dataNova) {
    if (!item.prazo) return null;
    if (!dataNova) return null;
    if (!item.data) return item.prazo;
    const folga = Math.round((parse(item.prazo) - parse(item.data)) / 864e5);
    const base = parse(dataNova);
    const r = iso(new Date(base.getFullYear(), base.getMonth(), base.getDate() + folga));
    return dataValida(r) ? r : null;
  }

  function proxima(item) {
    const rec = item.recorrencia;
    if (!rec || !App.u.ehTarefa(item) || processando.has(item.id)) return;
    if (!['diaria', 'semanal', 'mensal', 'anual'].includes(rec.freq)) return;
    processando.add(item.id);
    try {
      const intervalo = intervaloDe(rec);
      const dia = diaBase(item);
      const dataNova = somar(item.data, rec.freq, intervalo, dia);
      if (!dataNova) {
        App.toast(App.t('Não foi possível calcular a próxima ocorrência.'));
        return;
      }
      const dados = JSON.parse(JSON.stringify(item));
      for (const k of ['id', 'ordem', 'ordemLista', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'recorrenciaProx', 'recorrenciaOrig', 'lembreteDisparadoEm', 'lembreteAdiadoAte', 'gcalId']) delete dados[k];
      Object.assign(dados, {
        data: dataNova,
        prazo: prazoDaProxima(item, dataNova),
        recorrenciaDia: dia,
        feito: false, coluna: null, valorPago: null, pago: false,
        subtarefas: (item.subtarefas || []).map(s => ({ ...s, feito: false })),
        recorrencia: { ...rec }
      });
      const nova = App.itens.criar(dados);
      nova.atualizadoEm = nova.criadoEm;
      App.itens.atualizar(item.id, { recorrencia: null, recorrenciaProx: nova.id, recorrenciaOrig: { ...rec } });
      App.emit('recorrencia:criada', { item, prox: nova });
      App.toast(App.t('Próxima em {data}', { data: App.u.rotuloData(nova.data) }));
    } finally {
      processando.delete(item.id);
    }
  }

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
    if (rec) {
      const dataEsperada = somar(item.data, rec.freq, intervaloDe(rec), prox.recorrenciaDia);
      if (prox.data !== dataEsperada) return true;
      if ((prox.prazo || null) !== prazoDaProxima(item, dataEsperada)) return true;
    }
    const j = App.janela(prox.janelaId);
    const aberta = j && (j.colunas.find(c => !c.concluida) || j.colunas[0]);
    return !!(prox.coluna && aberta && prox.coluna !== aberta.id);
  }

  function desfazer(item) {
    if (!item.recorrenciaProx || processando.has(item.id)) return;
    processando.add(item.id);
    try {
      const proxId = item.recorrenciaProx, prox = App.estado.itens.find(x => x.id === proxId);
      if (prox && !prox.excluidoEm && emUso(prox, item)) return;
      if (prox && !prox.excluidoEm) App.itens.apagar(prox.id);
      App.itens.atualizar(item.id, { recorrencia: item.recorrenciaOrig || null, recorrenciaProx: null, recorrenciaOrig: null });
      App.emit('recorrencia:desfeita', { item, proxId });
    } finally {
      processando.delete(item.id);
    }
  }

  App.on('item:concluido', ({ item }) => proxima(item));
  App.on('item:reaberto', ({ item }) => desfazer(item));

  const DIA = 864e5, ADIAR_MS = 10 * 60000;
  const disparados = new Set();
  const emEspera = new Map();
  const filaToast = [];
  let timerToast = 0;
  const temNotificacao = () => typeof Notification !== 'undefined';
  const diaDe = it => ultimaOcorrencia(it, hoje());
  const chave = it => `${diaDe(it)} ${it.lembrete}`;
  const modoDe = it => it.lembreteModo || App.estado.prefs.lembreteModo || 'popup';

  const textoQuando = (it, sep) => (App.u.ehCompromisso(it) ? [...quandoCai(it, diaDe(it)), it.local] : [App.u.rotuloData(it.data), App.u.fmtHora(it.lembrete)]).filter(Boolean).join(sep);
  function quando(it) {
    const [y, m, d] = diaDe(it).slice(0, 10).split('-').map(Number);
    const [h, mi] = it.lembrete.split(':').map(Number);
    return new Date(y, m - 1, d, h || 0, mi || 0).getTime();
  }

  const fila = [];
  let dlg = null, atual = null, foco = null;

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
    dlg.innerHTML = `<div class="lembrete-card">
      <button type="button" class="link lembrete-fechar" data-l="fechar"></button>
      <p class="lembrete-etq" data-l-etq></p>
      <h2 class="lembrete-titulo" id="lembrete-titulo"></h2>
      <p class="lembrete-quando" id="lembrete-quando"></p>
      <p class="lembrete-mais" data-l-mais hidden></p>
      <div class="lembrete-acoes">
        <button type="button" class="botao lembrete-primario" data-l="concluir"></button>
        <button type="button" class="botao" data-l="adiar"></button>
        <button type="button" class="botao" data-l="abrir" autofocus></button>
        <button type="button" class="botao" data-l="dispensar"></button>
      </div></div>`;
    dlg.addEventListener('click', ev => { const b = ev.target.closest('[data-l]'); if (b) agir(b.dataset.l === 'fechar' ? 'dispensar' : b.dataset.l); });
    dlg.addEventListener('cancel', ev => { ev.preventDefault(); agir('dispensar'); });
    return dlg;
  }

  function atualizarMais() {
    if (!dlg) return;
    const m = dlg.querySelector('[data-l-mais]');
    m.hidden = !fila.length;
    m.textContent = App.t('mais {n}', { n: fila.length });
  }

  function marcar(it) {
    it.lembreteDisparadoEm = chave(it);
    if (it.lembreteAdiadoAte) delete it.lembreteAdiadoAte;
    App.salvar();
  }

  const aindaVale = (it, k) => !!it && !it.excluidoEm && !it.feito && !!it.lembrete && !!it.data && chave(it) === k;

  function mostrar(it) {
    montar();
    if (!dlg.isConnected) document.body.append(dlg);
    if (!foco) foco = document.activeElement;
    atual = it;
    const q = s => dlg.querySelector(s);
    q('[data-l-etq]').textContent = App.t('Lembrete');
    q('.lembrete-titulo').textContent = it.titulo;
    const compromisso = App.u.ehCompromisso(it);
    q('.lembrete-quando').textContent = textoQuando(it, ' · ');
    q('[data-l="concluir"]').hidden = compromisso;
    dlg.classList.toggle('sem-concluir', compromisso);
    q('[data-l="fechar"]').textContent = App.t('Fechar');
    q('[data-l="concluir"]').textContent = App.t('Concluir');
    q('[data-l="adiar"]').textContent = App.t('Adiar 10 min');
    q('[data-l="abrir"]').textContent = App.t('Abrir');
    q('[data-l="dispensar"]').textContent = App.t('Dispensar');
    atualizarMais();
    emEspera.delete(it.id);
    marcar(it);
    dlg.showModal();
    q('[data-l="abrir"]').focus();
  }

  function tentar() {
    if (dlg && dlg.open) return false;
    if (!fila.length || bloqueado()) return false;
    while (fila.length) {
      const id = fila.shift();
      const k = emEspera.get(id);
      const it = App.estado.itens.find(x => x.id === id);
      if (!aindaVale(it, k)) { emEspera.delete(id); disparados.delete(id + '|' + k); continue; }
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
      else if (acao === 'abrir') App.abrirItem(it);
    }
    if (tentar() || (dlg && dlg.open)) return;
    const f = foco;
    foco = null;
    if (acao !== 'abrir' && f && f.isConnected && typeof f.focus === 'function') { try { f.focus(); } catch (e) {} }
  }

  function adiar(it) {
    it.lembreteDisparadoEm = chave(it);
    it.lembreteAdiadoAte = new Date(Date.now() + ADIAR_MS).toISOString();
    App.salvar();
    App.toast(App.t('Adiado por 10 min'));
  }

  function notificar(it) {
    if (!temNotificacao() || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(it.titulo, { body: textoQuando(it, ' '), tag: it.id });
      n.onclick = () => { try { window.focus(); } catch (e) {} App.abrirItem(it); n.close(); };
    } catch (e) {}
  }

  function bombearToast() {
    clearTimeout(timerToast);
    timerToast = 0;
    if (!filaToast.length || document.hidden) return;
    const el = document.getElementById('toast');
    if (el && el.classList.contains('on')) { timerToast = setTimeout(bombearToast, 600); return; }
    const { id, k, perdido } = filaToast.shift();
    const it = App.estado.itens.find(x => x.id === id);
    emEspera.delete(id);
    if (aindaVale(it, k)) {
      marcar(it);
      App.toast(App.t(perdido ? 'Lembrete perdido: {titulo}' : 'Lembrete: {titulo}', { titulo: it.titulo }), { acao: { rotulo: App.t('Abrir'), fn: () => App.abrirItem(it) } });
    } else disparados.delete(id + '|' + k);
    if (filaToast.length) timerToast = setTimeout(bombearToast, 600);
  }

  function enfileirarToast(it, perdido) {
    filaToast.push({ id: it.id, k: chave(it), perdido });
    bombearToast();
  }

  function avisar(it) {
    if (modoDe(it) === 'sutil') {
      enfileirarToast(it, false);
      notificar(it);
      return;
    }
    enfileirar(it);
    if (document.hidden) notificar(it);
  }

  function disparar(it, t, agora) {
    emEspera.set(it.id, chave(it));
    if (agora - t <= DIA) avisar(it);
    else enfileirarToast(it, true);
  }

  function verificar() {
    if (!App.estado) return;
    const agora = Date.now();
    let pendente = false;
    for (const it of [...App.itens.tarefas(), ...App.itens.compromissos()]) {
      if (!it.lembrete || !it.data || it.feito) continue;
      const k = chave(it);
      if (emEspera.get(it.id) === k) continue;
      const adiado = it.lembreteAdiadoAte && it.lembreteDisparadoEm === k ? Date.parse(it.lembreteAdiadoAte) : NaN;
      if (!isNaN(adiado)) {
        if (adiado > agora) { pendente = true; continue; }
        disparados.add(it.id + '|' + k);
        disparar(it, adiado, agora);
        continue;
      }
      if (it.lembreteDisparadoEm === k || disparados.has(it.id + '|' + k)) continue;
      const t = quando(it);
      if (isNaN(t)) continue;
      if (t > agora) { pendente = true; continue; }
      if (App.u.ehCompromisso(it) && t < App.u.ms(it.atualizadoEm)) continue;
      disparados.add(it.id + '|' + k);
      disparar(it, t, agora);
    }
    if (pendente) pedirPermissao();
  }

  function pedirPermissao() {
    if (!temNotificacao() || Notification.permission !== 'default') return;
    const prefs = App.estado.prefs;
    if (prefs.avisosPerguntado) return;
    prefs.avisosPerguntado = true;
    App.salvar();
    App.toast(App.t('Ative os avisos para receber lembretes fora do site'), {
      acao: { rotulo: App.t('Ativar avisos'), fn: () => { try { Notification.requestPermission(); } catch (e) {} } }
    });
  }

  setInterval(verificar, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { verificar(); bombearToast(); } });
  document.addEventListener('close', () => setTimeout(tentar, 50), true);
  document.addEventListener('focusout', () => setTimeout(tentar, 250));
  setTimeout(verificar, 1500);
})();
