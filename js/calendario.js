/* Visão Calendário (#/calendario): grade do mês com as tarefas ativas que têm data, de todas as janelas. */
(function () {
  'use strict';
  const { esc, iso, hoje, icone, T, movel } = App.u;
  Object.assign(App.I18N.en, { 'Ver mais {n}': '{n} more', 'feita': 'done', 'Nenhuma tarefa com data neste mês.': 'No dated tasks this month.' });
  const MAX_CHIPS = 3; // tarefas visíveis por dia no desktop; o resto vira "+N"

  let mes = null;   // 1º dia do mês mostrado
  let foco = null;  // dia (YYYY-MM-DD) que recebe o teclado
  let sel = null;   // dia aberto na lista abaixo da grade
  let atual = null; // { raiz }
  let chipTab = null;

  const primeiroDoMes = d => new Date(d.getFullYear(), d.getMonth(), 1);
  const comecoSemana = () => (App.idioma() === 'pt' ? 1 : 0); // segunda no português, domingo no inglês
  const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
  const chevron = dir => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${dir < 0 ? 'M12 5l-5 5 5 5' : 'M8 5l5 5-5 5'}"/></svg>`;

  let porDia = new Map(); // data -> tarefas ordenadas, montado uma vez por desenho
  function agruparPorDia() {
    const m = new Map();
    for (const it of App.ativos(App.estado.itens)) {
      if (!it.data) continue;
      if (!m.has(it.data)) m.set(it.data, []);
      m.get(it.data).push(it);
    }
    for (const lista of m.values()) lista.sort((a, b) => (a.hora || '').localeCompare(b.hora || '') || (a.ordem || 0) - (b.ordem || 0));
    return m;
  }
  const tarefasDoDia = dia => porDia.get(dia) || [];
  function corDe(it) {
    const c = it.categoria && App.u.tem(App.estado.categorias, it.categoria) ? App.estado.categorias[it.categoria].cor : null;
    return App.u.cv(c);
  }
  function chip(it, tab, prefixo) {
    const hora = `<span class="cal-hora">${it.hora ? esc(App.u.fmtHora(it.hora)) : ''}</span>`;
    const feito = it.feito ? `<span class="visually-hidden"> (${T('feita')})</span>` : '';
    return `<button type="button" class="cal-tar${it.feito ? ' feito' : ''}" data-id="${esc(it.id)}" data-foco="${prefixo}:${esc(it.id)}" style="--c:${esc(corDe(it))}" tabindex="${tab ? 0 : -1}">
      <span class="cal-ponto" aria-hidden="true"></span>${hora}<span class="cal-tit">${esc(it.titulo)}</span>${feito}</button>`;
  }
  function celula(d, dia, fora) {
    const ts = tarefasDoDia(dia);
    const resto = ts.length - MAX_CHIPS;
    const vis = ts.slice(0, MAX_CHIPS);
    const comTab = dia === foco ? (vis.find(x => x.id === chipTab) || vis[0]) : null;
    const rotulo = `${App.u.fmtData(dia)}${ts.length ? ', ' + App.u.pl(ts.length, 'tarefa', 'tarefas') : ''}`;
    return `<div class="cal-dia${fora ? ' fora' : ''}${dia === hoje() ? ' hoje' : ''}${dia === sel ? ' aberto' : ''}" data-dia="${dia}" data-foco="d:${dia}" role="group" tabindex="${dia === foco ? 0 : -1}" aria-label="${esc(rotulo)}"${dia === hoje() ? ' aria-current="date"' : ''}>
      <button type="button" class="cal-num" data-cal-abrir="${dia}" tabindex="-1" aria-label="${esc(App.t('Abrir {dia}', { dia: App.u.fmtData(dia) }))}">${d.getDate()}</button>
      <div class="cal-tars">${vis.map(it => chip(it, it === comTab, 'g')).join('')}${resto > 0 ? `<button type="button" class="cal-mais" data-cal-mais="${dia}" data-foco="m:${dia}" tabindex="-1" aria-label="${esc(App.t('Ver mais {n}', { n: resto }))}">+${resto}</button>` : ''}</div>
      ${ts.length ? `<span class="cal-pontos" aria-hidden="true">${ts.slice(0, 3).map(it => `<i style="--c:${esc(corDe(it))}"></i>`).join('')}</span>` : ''}
    </div>`;
  }
  function listaDoDia() {
    if (!sel) return '';
    const ts = tarefasDoDia(sel);
    return `<section class="cal-lista" aria-label="${esc(App.u.fmtData(sel))}">
      <div class="cal-lista-cab"><h2>${esc(App.u.rotuloData(sel))}</h2>
        <button type="button" class="cal-bt cal-novo" data-cal="novo" data-foco="novo">${icone('plus')}<span>${T('Nova tarefa')}</span></button></div>
      ${ts.length ? `<div class="cal-lista-itens">${ts.map(it => chip(it, true, 'c')).join('')}</div>` : `<p class="cal-vazio">${T('Nenhuma tarefa neste dia.')}</p>`}
    </section>`;
  }

  function desenhar() {
    const raiz = atual.raiz;
    porDia = agruparPorDia();
    const ativo = document.activeElement;
    const tinhaFoco = raiz.contains(ativo);
    const focoAnterior = tinhaFoco && ativo.dataset ? ativo.dataset.foco : null;
    const ini = comecoSemana();
    const fmt = new Intl.DateTimeFormat(App.u.locale, { weekday: 'short' });
    const nomes = Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 7 + (ini + i) % 7)).replace(/\.$/, ''));
    const ano = mes.getFullYear(), m = mes.getMonth();
    const desloc = (mes.getDay() - ini + 7) % 7;
    const dias = Math.ceil((desloc + new Date(ano, m + 1, 0).getDate()) / 7) * 7;
    if (!foco || foco.slice(0, 7) !== iso(mes).slice(0, 7)) foco = iso(new Date(ano, m, hoje().slice(0, 7) === iso(mes).slice(0, 7) ? Number(hoje().slice(8)) : 1));
    const cel = Array.from({ length: dias }, (_, i) => { const d = new Date(ano, m, 1 - desloc + i); return celula(d, iso(d), d.getMonth() !== m); }).join('');
    const nomeMes = maiuscula(new Intl.DateTimeFormat(App.u.locale, { month: 'long' }).format(mes));
    const titulo = `${nomeMes} ${ano}`;
    const doMes = [...porDia].some(([dia, ts]) => ts.length && dia.slice(0, 7) === iso(mes).slice(0, 7));
    raiz.innerHTML = `
      <div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina" aria-label="${esc(titulo)}">${esc(nomeMes)} <span class="cal-ano">${ano}</span></h1></div>
        <div class="cal-nav">
          <button type="button" class="cal-bt cal-ic" data-cal="ant" aria-label="${T('Mês anterior')}" title="${T('Mês anterior')}">${chevron(-1)}</button>
          <button type="button" class="cal-bt" data-cal="hoje">${T('Hoje')}</button>
          <button type="button" class="cal-bt cal-ic" data-cal="prox" aria-label="${T('Próximo mês')}" title="${T('Próximo mês')}">${chevron(1)}</button>
        </div></div>
      <div class="cal-semana" aria-hidden="true">${nomes.map(n => `<span>${esc(n)}</span>`).join('')}</div>
      <div class="cal-grade" role="group" aria-label="${esc(titulo)}">${cel}</div>
      ${doMes ? '' : `<p class="cal-vazio cal-vazio-mes">${T('Nenhuma tarefa com data neste mês.')}</p>`}
      ${listaDoDia()}`;
    if (tinhaFoco) {
      const alvo = (focoAnterior && raiz.querySelector(`[data-foco="${CSS.escape(focoAnterior)}"]`)) || raiz.querySelector(`.cal-dia[data-dia="${foco}"]`);
      if (alvo) alvo.focus({ preventScroll: true });
    }
  }

  // Celular: a agenda do dia está sempre aberta; num mês novo abre no hoje (se estiver nele) ou no dia 1.
  function diaInicial() {
    const h = hoje();
    return h.slice(0, 7) === iso(mes).slice(0, 7) ? h : iso(mes);
  }
  function irParaMes(d, dia) {
    mes = primeiroDoMes(d);
    foco = dia || null;
    sel = movel() ? (dia || diaInicial()) : null;
    desenhar();
  }
  function abrirDia(dia) {
    foco = dia;
    if (movel()) { sel = dia; desenhar(); return; }
    App.abrirItem(null, { janelaId: 'tarefas', data: dia });
  }
  function moverFoco(dias) {
    const d = App.u.parse(foco);
    d.setDate(d.getDate() + dias);
    foco = iso(d);
    if (d.getMonth() !== mes.getMonth() || d.getFullYear() !== mes.getFullYear()) mes = primeiroDoMes(d);
    desenhar();
    const c = atual.raiz.querySelector(`.cal-dia[data-dia="${foco}"]`);
    if (c) c.focus();
  }

  // Celular: deslizar na grade para os lados troca o mês (esquerda = próximo).
  function ligarDeslize(raiz) {
    let ini = null;
    raiz.addEventListener('touchstart', ev => {
      ini = ev.touches.length === 1 && ev.target.closest('.cal-grade') ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null;
    }, { passive: true });
    raiz.addEventListener('touchend', ev => {
      if (!ini || !movel()) { ini = null; return; }
      const t = ev.changedTouches[0], dx = t.clientX - ini.x, dy = t.clientY - ini.y;
      ini = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      irParaMes(new Date(mes.getFullYear(), mes.getMonth() + (dx < 0 ? 1 : -1), 1));
    }, { passive: true });
    raiz.addEventListener('touchcancel', () => { ini = null; }, { passive: true });
  }

  function clicar(ev) {
    const bt = ev.target.closest('[data-cal]');
    if (bt) {
      const a = bt.dataset.cal;
      if (a === 'ant') irParaMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1));
      else if (a === 'prox') irParaMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1));
      else if (a === 'hoje') irParaMes(App.u.parse(hoje()), hoje());
      else if (a === 'novo' && sel) App.abrirItem(null, { janelaId: 'tarefas', data: sel });
      return;
    }
    const abrir = ev.target.closest('[data-cal-abrir]');
    if (abrir) { abrirDia(abrir.dataset.calAbrir); return; }
    const mais = ev.target.closest('[data-cal-mais]');
    if (mais) { sel = mais.dataset.calMais; foco = sel; desenhar(); return; }
    const tar = ev.target.closest('.cal-tar');
    if (tar) {
      const it = App.estado.itens.find(x => x.id === tar.dataset.id);
      if (it) App.abrirItem(it);
      return;
    }
    const dia = ev.target.closest('.cal-dia');
    if (dia) abrirDia(dia.dataset.dia);
  }
  function teclarNaCelula(ev, dia, alvo) {
    if (!alvo.matches('.cal-tars > button')) return;
    const botoes = [...dia.querySelectorAll('.cal-tars > button')];
    const i = botoes.indexOf(alvo);
    const irPara = n => {
      const novo = botoes[n];
      if (!novo) return;
      ev.preventDefault();
      botoes.forEach(b => { b.tabIndex = b === novo ? 0 : -1; });
      if (novo.classList.contains('cal-tar')) chipTab = novo.dataset.id;
      novo.focus();
    };
    if (ev.key === 'ArrowDown') irPara(Math.min(i + 1, botoes.length - 1));
    else if (ev.key === 'ArrowUp') irPara(Math.max(i - 1, 0));
    else if (ev.key === 'Home') irPara(0);
    else if (ev.key === 'End') irPara(botoes.length - 1);
    else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); foco = dia.dataset.dia; moverFoco(ev.key === 'ArrowLeft' ? -1 : 1); }
    else if (ev.key === 'Escape') { ev.preventDefault(); dia.focus(); }
  }
  function teclar(ev) {
    const dia = ev.target.closest && ev.target.closest('.cal-dia');
    if (!dia) return;
    if (ev.target !== dia) return teclarNaCelula(ev, dia, ev.target);
    const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key];
    if (passo) { ev.preventDefault(); foco = dia.dataset.dia; moverFoco(passo); }
    else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirDia(dia.dataset.dia); }
  }

  App.registrarVisao('calendario', {
    titulo: 'Calendário',
    render(el) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-calendario';
      el.append(raiz);
      atual = { raiz };
      chipTab = null;
      mes = primeiroDoMes(new Date());
      foco = hoje();
      sel = movel() ? hoje() : null;
      raiz.addEventListener('click', clicar);
      ligarDeslize(raiz);
      raiz.addEventListener('keydown', teclar);
      desenhar();
    }
  });
  // Esc fecha o que estiver aberto: só a lista do dia, se nada mais (menu, folha) está por cima. Um só ouvinte para todas as renderizações.
  document.addEventListener('keydown', ev => {
    if (!atual || !atual.raiz.isConnected) return;
    if (ev.key !== 'Escape' || !sel || ev.defaultPrevented || document.querySelector('dialog[open], .menu-app')) return;
    sel = null; desenhar();
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
  App.on('dia', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
