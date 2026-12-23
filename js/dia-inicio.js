(function () {
  'use strict';
  const { esc, hoje, iso, parse, pl, T, pesoPrioridade: peso } = App.u;

  const EN = {
    'Seu dia': 'Your day',
    'Semana anterior': 'Previous week', 'Próxima semana': 'Next week', 'Ir para hoje': 'Go to today',
    'Agora': 'Now', 'Primeiro do dia': 'First of the day', 'Ficou pendente': 'Left pending', 'Depois': 'Later',
    'Nada pendente': 'Nothing pending', 'Aproveite o dia.': 'Enjoy your day.', 'Atrasada · {data}': 'Overdue · {data}',
    'Linha do tempo': 'Timeline', 'Nada com horário.': 'Nothing with a set time.', 'Dia todo': 'All day',
    'Sem horário': 'No time set', 'Gastos do dia': 'Spent this day', 'Ver gastos': 'See expenses',
    'O gasto entra em hoje, a não ser que você escreva outra data.': 'The expense is added to today unless you type another date.',
    'Pôr em foco: {titulo}': 'Focus on: {titulo}', 'Tarefa concluída': 'Task completed', 'Desfazer': 'Undo',
    'Concluir': 'Done', 'Abrir': 'Open', 'Compromisso': 'Appointment', 'tarefa': 'task', 'tarefas': 'tasks', 'compromisso': 'appointment', 'compromissos': 'appointments'
  };
  for (const [k, v] of Object.entries(EN)) if (!Object.hasOwn(App.I18N.en, k)) App.I18N.en[k] = v;

  const INI_H = 8, FIM_H = 19;
  const sv = p => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const VISTO = sv('<path d="M5.5 10.5l3 3L14.5 7"/>');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const fmt = (dia, opc) => parse(dia).toLocaleDateString(App.u.locale, opc);
  const nomeDia = dia => cap(fmt(dia, { weekday: 'long' }).replace(/-feira$/, ''));
  const diaLongo = dia => `${dia === hoje() ? App.t('Hoje') : nomeDia(dia)}, ${fmt(dia, { day: 'numeric', month: 'long' })}`;

  let atual = null, sel = '', semana = 0, foco = null, pulo = 0, vistoHoje = '';

  function dias() {
    const t = parse(hoje());
    const ini = App.idioma() === 'pt' ? 1 : 0;
    const seg = (t.getDay() - ini + 7) % 7;
    return Array.from({ length: 7 }, (_, i) => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - seg + semana * 7 + i)));
  }

  function ordenar(a, b) {
    if ((a.data || '9') !== (b.data || '9')) return (a.data || '9') < (b.data || '9') ? -1 : 1;
    if ((a.hora || '') !== (b.hora || '')) return !a.hora ? 1 : !b.hora ? -1 : a.hora < b.hora ? -1 : 1;
    if (peso(a.prioridade) !== peso(b.prioridade)) return peso(a.prioridade) - peso(b.prioridade);
    return a.titulo.localeCompare(b.titulo, App.u.locale);
  }

  function gastoDoDia(dia) {
    let total = 0;
    for (const i of App.ativos(App.estado.itens)) {
      if (i.data !== dia || !(App.u.ehGasto(i) || i.pago)) continue;
      total += i.valorPago ?? i.valorMax ?? i.valorMin ?? 0;
    }
    return total;
  }

  function dados() {
    const h = hoje();
    const doDia = App.calendario.doDia(sel);
    const tarefas = doDia.filter(App.u.ehTarefa);
    const comps = doDia.filter(App.u.ehCompromisso);
    const atrasadas = sel === h ? App.itens.tarefas().filter(i => !i.feito && i.data && i.data < h) : [];
    const pendentes = atrasadas.concat(tarefas.filter(i => !i.feito)).sort(ordenar);
    const i = pendentes.length ? pulo % pendentes.length : 0;
    const emFoco = pendentes.find(x => x.id === foco) || pendentes[i] || null;
    const semHora = atrasadas.concat(tarefas.filter(x => !x.hora && !x.feito)).filter(x => x !== emFoco).sort(ordenar);
    const horaDe = c => c.hora && (!c.dataFim || App.recorrencia.trecho(c, sel)?.n === 1) ? c.hora : '';
    const linha = tarefas.filter(x => x.hora).map(x => ({ it: x, hora: x.hora, comp: false }))
      .concat(comps.map(x => ({ it: x, hora: horaDe(x), comp: true })))
      .sort((a, b) => a.hora.localeCompare(b.hora) || a.it.titulo.localeCompare(b.it.titulo, App.u.locale));
    return { h, pendentes, emFoco, i, semHora, linha };
  }

  function semanaHtml() {
    const h = hoje();
    return dias().map(dia => {
      const lista = App.calendario.doDia(dia);
      const t = lista.filter(x => App.u.ehTarefa(x) && !x.feito).length;
      const c = lista.filter(App.u.ehCompromisso).length;
      const pontos = '<i class="t"></i>'.repeat(Math.min(t, 3)) + '<i class="c"></i>'.repeat(Math.min(c, 3));
      const rot = [`${nomeDia(dia)}, ${fmt(dia, { day: 'numeric', month: 'long' })}`, t && pl(t, 'tarefa', 'tarefas'), c && pl(c, 'compromisso', 'compromissos')].filter(Boolean).join(', ');
      return `<button type="button" class="hj-d${dia === sel ? ' on' : ''}${dia === h ? ' hoje' : ''}" data-dia="${dia}" data-foco="dia:${dia}" aria-pressed="${dia === sel}" aria-label="${esc(rot)}">
        <span aria-hidden="true">${esc(cap(fmt(dia, { weekday: 'short' }).replace(/\.$/, '')))}</span><strong aria-hidden="true">${parse(dia).getDate()}</strong><span class="hj-pontos" aria-hidden="true">${pontos}</span></button>`;
    }).join('');
  }

  const quandoTarefa = (i, h) => [i.data && i.data < h ? App.t('Atrasada · {data}', { data: App.u.fmtData(i.data) }) : i.hora ? App.u.fmtHora(i.hora) : '', i.categoria].filter(Boolean).join(' · ');

  function focoHtml(d) {
    const x = d.emFoco;
    if (!x) return `<span class="hj-rot">${T(sel === d.h ? 'Agora' : 'Primeiro do dia')}</span><h2 class="hj-foco-t">${T('Nada pendente')}</h2><p class="hj-sub">${T('Aproveite o dia.')}</p>`;
    const sub = quandoTarefa(x, d.h);
    return `<span class="hj-rot">${T(sel === d.h ? 'Agora' : sel < d.h ? 'Ficou pendente' : 'Primeiro do dia')}</span>
      <h2 class="hj-foco-t"><button type="button" data-abrir="${esc(x.id)}" data-foco="dia:abrir" aria-label="${T('Abrir')}: ${esc(x.titulo)}">${esc(x.titulo)}</button></h2>
      ${sub ? `<p class="hj-sub">${esc(sub)}</p>` : ''}
      <div class="hj-acoes"><button type="button" class="botao primario hj-concluir" data-concluir="${esc(x.id)}" data-foco="dia:concluir">${T('Concluir')}</button>
      ${d.pendentes.length > 1 ? `<button type="button" class="botao hj-depois" data-depois="${d.i}" data-foco="dia:depois">${T('Depois')}</button>` : ''}</div>`;
  }

  function blocoHtml(b, d) {
    const x = b.it;
    const quando = b.comp ? App.calendario.quandoNoDia(x, sel) : App.u.fmtHora(x.hora);
    const hora = b.hora ? App.u.fmtHora(b.hora) : App.t('Dia todo');
    const rotulo = b.comp ? [App.t('Compromisso') + ': ' + x.titulo, quando].filter(Boolean).join(', ')
      : x.feito ? `${App.t('Abrir')}: ${x.titulo}` : App.t('Pôr em foco: {titulo}', { titulo: x.titulo });
    return `<button type="button" class="hj-bloco ${b.comp ? 'comp' : 'tar'}${x.feito ? ' feito' : ''}${d.emFoco === x ? ' foco' : ''}" data-${b.comp || x.feito ? 'abrir' : 'focar'}="${esc(x.id)}" data-foco="dia:b:${esc(x.id)}" aria-label="${esc(rotulo)}">
      <b>${esc(hora)}</b><span>${esc(x.titulo)}</span></button>`;
  }

  function linhaHtml(d) {
    const horas = d.linha.filter(b => b.hora).map(b => Number(b.hora.slice(0, 2)));
    const soltos = d.linha.filter(b => !b.hora);
    let corpo = soltos.length ? `<div class="hj-h"><span class="hj-hl"></span><div class="hj-hc">${soltos.map(b => blocoHtml(b, d)).join('')}</div></div>` : '';
    if (horas.length) {
      for (let h = Math.min(INI_H, ...horas); h <= Math.max(FIM_H, ...horas); h++) {
        const da = d.linha.filter(b => b.hora && Number(b.hora.slice(0, 2)) === h);
        corpo += `<div class="hj-h${da.length ? '' : ' vaga'}"><span class="hj-hl" aria-hidden="true">${esc(App.u.fmtHora(String(h).padStart(2, '0') + ':00'))}</span><div class="hj-hc">${da.map(b => blocoHtml(b, d)).join('')}</div></div>`;
      }
    }
    return `<h2 class="hj-tit" id="hj-linha">${esc(diaLongo(sel))}</h2><div class="hj-horas">${corpo || `<p class="hj-vazio">${T('Nada com horário.')}</p>`}</div>`;
  }

  function filaHtml(d) {
    if (!d.semHora.length) return '';
    return `<h2 class="hj-tit">${T('Sem horário')}<span>${d.semHora.length}</span></h2><ul>${d.semHora.map(x => {
      const sub = quandoTarefa(x, d.h);
      return `<li><button type="button" class="hj-check" data-concluir="${esc(x.id)}" data-foco="dia:c:${esc(x.id)}" aria-label="${T('Concluir')}: ${esc(x.titulo)}"><span>${VISTO}</span></button>
        <button type="button" class="hj-item" data-abrir="${esc(x.id)}" data-foco="dia:i:${esc(x.id)}" aria-label="${T('Abrir')}: ${esc(x.titulo)}"><span>${esc(x.titulo)}</span>${sub ? `<small${x.data < d.h ? ' class="atrasada"' : ''}>${esc(sub)}</small>` : ''}</button></li>`;
    }).join('')}</ul>`;
  }

  function desenhar(anima) {
    if (!atual || !atual.raiz.isConnected) return;
    const r = atual.raiz, chave = App.u.chaveFoco(r), d = dados(), s = atual.slots;
    s.semana.innerHTML = semanaHtml();
    s.hoje.hidden = semana === 0 && sel === d.h;
    s.foco.innerHTML = focoHtml(d);
    s.agenda.innerHTML = linhaHtml(d);
    s.fila.innerHTML = filaHtml(d);
    s.fila.hidden = !d.semHora.length;
    s.total.textContent = App.gastoRapido.lerValor ? 'R$ ' + gastoDoDia(sel).toLocaleString(App.u.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
    s.nota.hidden = sel === d.h;
    const anim = anima && !App.u.reduzMovimento();
    for (const el of [s.foco, s.agenda, s.fila]) {
      el.classList.remove('entra');
      if (anim) { void el.offsetWidth; el.classList.add('entra'); }
    }
    if (chave) App.u.focarChave(r, chave, { preventScroll: true });
  }

  function escolher(dia) { sel = dia; foco = null; pulo = 0; desenhar(true); }

  function clicar(ev) {
    const el = ev.target.closest('button');
    if (!el || !atual.raiz.contains(el)) return;
    const d = el.dataset;
    if (d.dia) return escolher(d.dia);
    if (d.sem !== undefined) {
      const passo = Number(d.sem);
      semana = passo ? semana + passo : 0;
      return escolher(passo ? iso(new Date(parse(sel).getFullYear(), parse(sel).getMonth(), parse(sel).getDate() + passo * 7)) : hoje());
    }
    if (d.depois !== undefined) { foco = null; pulo = Number(d.depois) + 1; return desenhar(true); }
    if (d.focar) { foco = d.focar; desenhar(true); const c = atual.raiz.querySelector('.hj-concluir'); if (c && App.u.movel()) c.scrollIntoView({ block: 'center', behavior: App.u.reduzMovimento() ? 'auto' : 'smooth' }); return; }
    if (d.concluir) {
      const id = d.concluir;
      foco = null;
      App.itens.concluir(id, true);
      desenhar(true);
      App.toast(App.t('Tarefa concluída'), { acao: { rotulo: App.t('Desfazer'), fn: () => { App.itens.concluir(id, false); foco = id; desenhar(true); } } });
      return;
    }
    if (d.abrir) { const item = App.estado.itens.find(x => x.id === d.abrir); if (item) App.abrirItem(item); }
  }

  function montar(el) {
    el.textContent = '';
    const raiz = document.createElement('div');
    raiz.className = 'visao-inicio hj-vista';
    raiz.innerHTML = `<header class="hj-topo"><h1>${T('Seu dia')}</h1><div class="hj-nav">
        <button type="button" class="botao hj-hoje" data-sem="0" data-foco="dia:hoje" aria-label="${T('Ir para hoje')}">${T('Hoje')}</button>
        <button type="button" class="botao-icone" data-sem="-1" data-foco="dia:ant" aria-label="${T('Semana anterior')}">${sv('<path d="m12 5-5 5 5 5"/>')}</button>
        <button type="button" class="botao-icone" data-sem="1" data-foco="dia:prox" aria-label="${T('Próxima semana')}">${sv('<path d="m8 5 5 5-5 5"/>')}</button></div></header>
      <div class="hj-semana" data-s="semana"></div>
      <div class="hj-grade">
        <section class="hj-cartao hj-foco" data-s="foco" aria-live="polite"></section>
        <section class="hj-cartao hj-agenda" data-s="agenda" aria-labelledby="hj-linha"></section>
        <section class="hj-fila" data-s="fila"></section>
        <section class="hj-cartao hj-gastos"><h2 class="hj-tit"><i aria-hidden="true"></i>${T('Gastos do dia')}<span data-s="total"></span></h2><div data-s="campo"></div>
          <p class="hj-vazio" data-s="nota" hidden>${T('O gasto entra em hoje, a não ser que você escreva outra data.')}</p>
          <a class="hj-link" href="#/gastos">${T('Ver gastos')}</a></section>
      </div>`;
    el.append(raiz);
    const slots = {};
    raiz.querySelectorAll('[data-s]').forEach(n => { slots[n.dataset.s] = n; });
    slots.hoje = raiz.querySelector('.hj-hoje');
    atual = { raiz, slots };
    semana = 0; sel = vistoHoje = hoje(); foco = null; pulo = 0;
    raiz.addEventListener('click', clicar);
    App.gastoRapido.montar(slots.campo);
    desenhar(true);
  }

  App.on('mudou', () => desenhar(false));
  App.on('dia', () => {
    const h = hoje();
    if (sel === vistoHoje) { sel = h; semana = 0; foco = null; pulo = 0; }
    vistoHoje = h;
    desenhar(false);
  });

  App.registrarVisao('inicio', { titulo: 'Início', render: montar });
  let diaVisto = hoje();
  const verificarDia = () => {
    const h = hoje();
    if (h === diaVisto) return;
    diaVisto = h;
    App.emit('dia', { dia: h });
  };
  setInterval(verificarDia, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificarDia(); });
})();
