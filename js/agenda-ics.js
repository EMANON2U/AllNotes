(function () {
  'use strict';
  const { esc, T, icone, pad } = App.u;

  Object.assign(App.I18N.en, {
    'Importar ou exportar': 'Import or export', 'Importar arquivo .ics': 'Import .ics file', 'Exportar em .ics': 'Export as .ics',
    'Não há nada com data para exportar.': 'There is nothing with a date to export.', 'Este arquivo passa de 5 MB.': 'This file is over 5 MB.',
    'Este arquivo não é um calendário .ics.': 'This file is not an .ics calendar.', 'Calendário importado': 'Calendar imported', 'Nada novo para importar': 'Nothing new to import',
    'Entraram: {n}': 'Added: {n}', 'Já estavam aqui: {n}': 'Already here: {n}', 'Cancelados: {n}': 'Cancelled: {n}', 'Sem data: {n}': 'No date: {n}',
    'Acima do limite de {max}: {n}': 'Over the limit of {max}: {n}', 'Grandes demais: {n}': 'Too large: {n}',
    'Com repetição que o app não faz, só a primeira data entrou: {n}': 'With a repeat the app does not support, only the first date was added: {n}',
    'Itens importados do calendário: {n}': 'Items imported from the calendar: {n}'
  });

  const MAX_EVENTOS = 2000, MAX_LINHA = 100000, LOCAL_MAX = 200, NOTAS_MAX = 8000;
  const SEM_FUSO = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

  const fugir = v => String(v || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n').replace(SEM_FUSO, '');
  const soltar = v => String(v || '').replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));

  function dobrar(linha) {
    const enc = new TextEncoder();
    let saida = '', parte = '', bytes = 0;
    for (const c of linha) {
      const n = enc.encode(c).length;
      if (bytes + n > 74) { saida += parte + '\r\n '; parte = ''; bytes = 1; }
      parte += c;
      bytes += n;
    }
    return saida + parte;
  }

  const compacta = v => v.replace(/[-:]/g, '');
  const campoData = (nome, v) => (v.date ? `${nome};VALUE=DATE:${compacta(v.date)}` : `${nome}:${compacta(v.dateTime)}`);
  const carimbo = v => compacta(new Date(v || Date.now()).toISOString()).replace(/\.\d+/, '');

  function escrever(itens) {
    const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AllNotes//AllNotes//PT', 'CALSCALE:GREGORIAN'];
    for (const it of itens) {
      const b = App.gcal.corpo(it, false);
      if (!App.u.ehCompromisso(it) && it.recorrencia && !it.feito) b.recurrence = App.gcal.regra(it);
      linhas.push('BEGIN:VEVENT', `UID:${it.id}@allnotes`, `DTSTAMP:${carimbo(it.atualizadoEm)}`, campoData('DTSTART', b.start), campoData('DTEND', b.end), `SUMMARY:${fugir(b.summary)}`);
      if (it.notas) linhas.push(`DESCRIPTION:${fugir(it.notas)}`);
      if (b.location) linhas.push(`LOCATION:${fugir(b.location)}`);
      if (b.recurrence) linhas.push(...b.recurrence);
      if (!App.u.ehCompromisso(it)) linhas.push('X-ALLNOTES-TIPO:tarefa', ...(it.feito ? ['X-ALLNOTES-FEITO:1'] : []));
      linhas.push('END:VEVENT');
    }
    linhas.push('END:VCALENDAR');
    return linhas.map(dobrar).join('\r\n') + '\r\n';
  }

  const comData = () => [...App.itens.tarefas().filter(i => i.data), ...App.itens.compromissos()].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));

  function exportar() {
    const itens = comData();
    if (!itens.length) { App.toast(App.t('Não há nada com data para exportar.')); return; }
    App.u.baixar(`allnotes-calendario-${App.u.hoje()}.ics`, new Blob([escrever(itens)], { type: 'text/calendar;charset=utf-8' }));
    App.toast(App.t('Arquivo exportado'));
  }

  function partes(texto) {
    const eventos = [], pilha = [];
    let atual = null, sobra = 0;
    for (const linha of texto.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')) {
      if (linha.length > MAX_LINHA) continue;
      const m = /^([A-Za-z0-9-]+)((?:;(?:"[^"]*"|[^:;"])*)*):(.*)$/.exec(linha);
      if (!m) continue;
      const nome = m[1].toUpperCase(), valor = m[3];
      if (nome === 'BEGIN') {
        const tipo = valor.trim().toUpperCase();
        pilha.push(tipo);
        if (!atual && (tipo === 'VEVENT' || tipo === 'VTODO')) atual = { tipo, nivel: pilha.length, campos: new Map() };
      } else if (nome === 'END') {
        if (atual && pilha.length === atual.nivel) {
          if (eventos.length < MAX_EVENTOS) eventos.push(atual); else sobra++;
          atual = null;
        }
        pilha.pop();
      } else if (atual && pilha.length === atual.nivel && !atual.campos.has(nome)) atual.campos.set(nome, { valor, params: m[2] });
    }
    return { eventos, sobra };
  }

  function noFuso(y, mes, d, h, min, fuso) {
    try {
      const fmt = new Intl.DateTimeFormat('en-US', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
      const alvo = Date.UTC(y, mes - 1, d, h, min);
      const parede = t => { const p = Object.fromEntries(fmt.formatToParts(t).map(x => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
      let t = alvo - (parede(alvo) - alvo);
      t += alvo - parede(t);
      return new Date(t);
    } catch (err) { return null; }
  }

  function quando(campo) {
    if (!campo) return null;
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(?:\d{2})?(Z)?)?$/i.exec(campo.valor.trim());
    if (!m) return null;
    const dia = App.importador.base.lerData(`${m[1]}-${m[2]}-${m[3]}`);
    if (!dia) return null;
    if (m[4] === undefined) return { data: dia, hora: null };
    const hora = `${m[4]}:${m[5]}`;
    if (!App.u.horaOk(hora)) return null;
    const fuso = /;TZID=(?:"([^"]*)"|([^;]*))/i.exec(campo.params);
    const n = m.slice(1, 6).map(Number);
    const d = m[6] ? new Date(Date.UTC(n[0], n[1] - 1, n[2], n[3], n[4])) : fuso ? noFuso(...n, fuso[1] || fuso[2]) : null;
    return d ? { data: App.u.iso(d), hora: `${pad(d.getHours())}:${pad(d.getMinutes())}` } : { data: dia, hora };
  }

  function porDuracao(inicio, campo) {
    const m = campo && /^\+?P(?:(\d{1,3})W)?(?:(\d{1,4})D)?(?:T(?:(\d{1,4})H)?(?:(\d{1,4})M)?(?:\d+S)?)?$/i.exec(campo.valor.trim());
    if (!m) return null;
    const d = App.u.parse(inicio.data), [h, min] = (inicio.hora || '00:00').split(':').map(Number);
    d.setDate(d.getDate() + (Number(m[1]) || 0) * 7 + (Number(m[2]) || 0));
    d.setHours(h + (Number(m[3]) || 0), min + (Number(m[4]) || 0));
    return { data: App.u.iso(d), hora: inicio.hora ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : null };
  }

  function repeticao(regra, data, tarefa) {
    const p = Object.fromEntries(regra.toUpperCase().split(';').map(x => x.split('=')));
    const freq = { MONTHLY: 'mensal', YEARLY: 'anual', ...(tarefa ? { DAILY: 'diaria', WEEKLY: 'semanal' } : {}) }[p.FREQ];
    const intervalo = /^\d+$/.test(p.INTERVAL ?? '1') ? Number(p.INTERVAL ?? 1) : 0;
    const [, mes, dia] = data.split('-').map(Number);
    const extra = Object.keys(p).some(k => !['', 'FREQ', 'INTERVAL', 'WKST', 'BYMONTH', 'BYMONTHDAY', 'BYSETPOS'].includes(k));
    if (!freq || extra || intervalo < 1 || intervalo > (tarefa ? 999 : 1)) return null;
    if ((freq === 'diaria' || freq === 'semanal') && (p.BYMONTHDAY || p.BYSETPOS)) return null;
    if (p.BYMONTH && (freq !== 'anual' || Number(p.BYMONTH) !== mes)) return null;
    const dias = p.BYMONTHDAY ? p.BYMONTHDAY.split(',').map(Number) : null;
    if (dias && !dias.includes(dia)) return null;
    if (p.BYSETPOS ? p.BYSETPOS !== '-1' || !dias : dias && dias.length > 1) return null;
    return { freq, intervalo };
  }

  function espalhar(s) {
    let a = 0x811c9dc5, b = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x5bd1e995);
    }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }

  function ler(texto) {
    const { eventos, sobra } = partes(texto);
    const conta = { repetidos: 0, cancelados: 0, semData: 0, grandes: 0, umaVez: 0, sobra }, itens = [];
    const ids = new Set(App.estado.itens.map(i => i.id)), doGoogle = new Set(App.estado.itens.map(i => i.gcalId).filter(Boolean));
    const { limpaTitulo } = App.importador.base;
    for (const { tipo, campos } of eventos) {
      const v = nome => (campos.get(nome) || { valor: '' }).valor;
      if (v('STATUS').trim().toUpperCase() === 'CANCELLED') { conta.cancelados++; continue; }
      const inicio = quando(campos.get('DTSTART') || (tipo === 'VTODO' ? campos.get('DUE') : null));
      if (!inicio) { conta.semData++; continue; }
      const titulo = limpaTitulo(soltar(v('SUMMARY'))) || App.t('Sem título');
      const uid = v('UID').trim();
      const nosso = /^([\w-]{1,100})@allnotes$/.exec(uid);
      const id = nosso ? nosso[1] : 'ics-' + espalhar(uid ? `${uid}|${v('RECURRENCE-ID')}` : [titulo, v('DTSTART'), v('DTEND'), v('LOCATION')].join('|'));
      if (ids.has(id) || (uid.endsWith('@google.com') && doGoogle.has(uid.slice(0, -11)))) { conta.repetidos++; continue; }
      ids.add(id);
      const item = { id, titulo, notas: soltar(v('DESCRIPTION')).replace(SEM_FUSO, '').trim().slice(0, NOTAS_MAX), data: inicio.data, hora: inicio.hora };
      if (tipo === 'VTODO' || v('X-ALLNOTES-TIPO') === 'tarefa') {
        Object.assign(item, { tipo: 'tarefa', janelaId: 'tarefas', noLista: true, noKanban: false, feito: v('X-ALLNOTES-FEITO') === '1' || v('STATUS').trim().toUpperCase() === 'COMPLETED' });
        if (v('RRULE') && !item.feito) {
          item.recorrencia = repeticao(v('RRULE'), inicio.data, true);
          if (!item.recorrencia) conta.umaVez++;
        }
      } else {
        const fim = quando(campos.get('DTEND')) || porDuracao(inicio, campos.get('DURATION'));
        let dataFim = null, horaFim = null;
        if (fim && !inicio.hora) dataFim = App.u.somarDias(fim.data, -1);
        else if (fim && fim.hora && (fim.data > inicio.data || (fim.data === inicio.data && fim.hora > inicio.hora))) {
          horaFim = fim.hora;
          if (fim.data > inicio.data && !(fim.hora < inicio.hora && App.u.noites(inicio.data, fim.data) === 1)) dataFim = fim.data;
        }
        if (!(dataFim > inicio.data)) dataFim = null;
        let recorrencia = null;
        if (v('RRULE')) {
          const dura = dataFim ? App.u.noites(inicio.data, dataFim) : 0;
          recorrencia = repeticao(v('RRULE'), inicio.data);
          if (recorrencia && dura >= (recorrencia.freq === 'mensal' ? 28 : 365)) recorrencia = null;
          if (!recorrencia) conta.umaVez++;
        }
        Object.assign(item, { tipo: 'compromisso', local: limpaTitulo(soltar(v('LOCATION'))).slice(0, LOCAL_MAX), dataFim, horaFim, recorrencia });
      }
      const limpo = App.registros.validar('item', item);
      if (limpo) itens.push(limpo); else conta.grandes++;
    }
    return { itens, conta };
  }

  const retrato = i => JSON.stringify([i.titulo, i.notas, i.data, i.hora, i.dataFim || null, i.horaFim || null, i.local || '', !!i.feito, i.categoria || '', !!i.excluidoEm]);

  function desfazer(criados) {
    const sai = new Set(App.estado.itens.filter(i => criados.get(i.id) === retrato(i)).map(i => i.id));
    App.estado.itens = App.estado.itens.filter(i => !sai.has(i.id));
    App.salvar();
    const mantidos = criados.size - sai.size;
    App.toast(App.t(mantidos ? 'Importação desfeita. {n} registros alterados depois continuam aqui.' : 'Importação desfeita', { n: mantidos }));
  }

  function resumo(criados, conta) {
    const n = criados.size;
    const linhas = [['Já estavam aqui: {n}', conta.repetidos], ['Cancelados: {n}', conta.cancelados], ['Sem data: {n}', conta.semData], ['Grandes demais: {n}', conta.grandes],
      ['Acima do limite de {max}: {n}', conta.sobra], ['Com repetição que o app não faz, só a primeira data entrou: {n}', conta.umaVez]]
      .filter(([, q]) => q).map(([chave, q]) => `<p class="imp-dica">${T(chave, { n: q, max: MAX_EVENTOS })}</p>`).join('');
    let desfeito = false;
    App.folha({
      titulo: App.t(n ? 'Calendário importado' : 'Nada novo para importar'), salvar: null, classe: 'folha-importar folha-ics',
      html: `<div class="imp-fim">${n ? icone('check') : ''}<p class="imp-fim-tit">${T('Entraram: {n}', { n })}</p>${linhas}</div>
        ${n ? `<div class="imp-acoes"><button type="button" class="botao" data-ics-desfazer>${T('Desfazer importação')}</button></div>` : ''}`,
      aoMontar(dlg) {
        dlg.querySelector('.folha-pe .forte').focus();
        const b = dlg.querySelector('[data-ics-desfazer]');
        if (b) b.addEventListener('click', () => { desfeito = true; dlg.close(); desfazer(criados); });
      },
      aoFechar() {
        if (n) setTimeout(() => { if (!desfeito) App.toastDesfazer(App.t('Itens importados do calendário: {n}', { n }), () => desfazer(criados)); }, 0);
      }
    });
  }

  async function receber(arquivo) {
    if (arquivo.size > App.importador.base.MAX_BYTES) { App.toast(App.t('Este arquivo passa de 5 MB.')); return; }
    let texto;
    try { texto = await arquivo.text(); } catch (err) { App.toast(App.t('Não deu para ler este arquivo.')); return; }
    if (!/BEGIN:VCALENDAR/i.test(texto)) { App.toast(App.t('Este arquivo não é um calendário .ics.')); return; }
    const { itens, conta } = ler(texto);
    const novos = new Set(itens.map(i => i.id));
    if (itens.length) {
      App.lote.criar({ itens });
      App.salvarAgora();
      if (App.registros.gravacaoFalhou()) {
        App.estado.itens = App.estado.itens.filter(i => !novos.has(i.id));
        App.salvarAgora();
        App.toast(App.t('Sem espaço no navegador: as últimas alterações podem não ficar salvas aqui. Exporte seus dados e libere espaço.'), { ms: 12000 });
        return;
      }
    }
    resumo(new Map(App.estado.itens.filter(i => novos.has(i.id)).map(i => [i.id, retrato(i)])), conta);
  }

  function escolher() {
    const campo = Object.assign(document.createElement('input'), { type: 'file', accept: '.ics,text/calendar', hidden: true, className: 'ics-arquivo' });
    document.querySelectorAll('.ics-arquivo').forEach(x => x.remove());
    campo.addEventListener('change', () => { const f = campo.files[0]; campo.remove(); if (f) receber(f); });
    document.body.append(campo);
    campo.click();
  }

  function menu(botao) {
    const r = botao.getBoundingClientRect();
    App.menu.abrir(r.left, r.bottom + 4, [{ rotulo: App.t('Importar arquivo .ics'), fn: escolher }, { rotulo: App.t('Exportar em .ics'), fn: exportar }], botao);
  }

  App.agendaIcs = { menu, escrever, ler };
})();
