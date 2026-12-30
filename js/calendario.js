(function () {
  'use strict';
  const { esc, iso, hoje, icone, T, movel, maiuscula } = App.u;
  Object.assign(App.I18N.en, {
    'Escolher mês: {mes}': 'Choose month: {mes}', 'Escolher ano: {ano}': 'Choose year: {ano}', 'Meses': 'Months', 'Anos': 'Years',
    'Ver mais {n}': '{n} more', 'feita': 'done', 'Nada marcado neste mês.': 'Nothing planned this month.',
    'Dia {n} de {total}': 'Day {n} of {total}', 'Início {hora}': 'Starts {hora}', 'Fim {hora}': 'Ends {hora}'
  });
  const MAX_CHIPS = 3;

  let mes = null;
  let foco = null;
  let sel = null;
  let atual = null;
  let chipTab = null;
  const painel = { mes: false, ano: false };

  const primeiroDoMes = d => new Date(d.getFullYear(), d.getMonth(), 1);
  const chevron = dir => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${dir < 0 ? 'M12 5l-5 5 5 5' : 'M8 5l5 5-5 5'}"/></svg>`;

  const ARQUIVO = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 16V4M4 7l3-3 3 3M13 4v12M10 13l3 3 3-3"/></svg>';
  let porDia = new Map();
  const { ehCompromisso } = App.u;
  function agruparPorDia(de, ate) {
    const m = new Map();
    const por = (dia, it) => { if (!m.has(dia)) m.set(dia, []); m.get(dia).push(it); };
    for (const it of App.itens.tarefas()) if (it.data && it.data >= de && it.data <= ate) por(it.data, it);
    for (const it of App.itens.compromissos()) for (const dia of App.recorrencia.dias(it, de, ate)) por(dia, it);
    const { longo } = App.recorrencia;
    for (const lista of m.values()) lista.sort((a, b) => longo(b) - longo(a) || (longo(a) ? a.data.localeCompare(b.data) || a.id.localeCompare(b.id) : 0) || (a.hora || '').localeCompare(b.hora || '') || ehCompromisso(b) - ehCompromisso(a) || (a.ordem || 0) - (b.ordem || 0));
    return m;
  }
  const tarefasDoDia = dia => porDia.get(dia) || [];
  function quandoNoDia(it, dia) {
    const t = App.recorrencia.trecho(it, dia);
    if (!t || t.total === 1) return App.u.faixaHora(it);
    return [App.t('Dia {n} de {total}', t), t.n === 1 && it.hora && App.t('Início {hora}', { hora: App.u.fmtHora(it.hora) }),
      t.n === t.total && it.horaFim && App.t('Fim {hora}', { hora: App.u.fmtHora(it.horaFim) })].filter(Boolean).join(' · ');
  }
  App.calendario = { doDia: dia => (agruparPorDia(dia, dia).get(dia) || []).filter(x => !App.u.oculto(x)), quandoNoDia, corDe, fundoDe, seta: chevron, diaVisto: null };
  const corCategoria = it => (it.categoria && App.u.tem(App.estado.categorias, it.categoria) ? App.estado.categorias[it.categoria].cor : null);
  function corDe(it) { return App.u.cv(corCategoria(it)); }
  function fundoDe(it) { return App.u.pastel(corCategoria(it)); }
  function contagem(ts) {
    const c = ts.filter(ehCompromisso).length, n = ts.length - c;
    return [n && App.u.pl(n, 'tarefa', 'tarefas'), c && App.u.pl(c, 'compromisso', 'compromissos')].filter(Boolean).join(', ');
  }
  function chip(it, tab, prefixo, dia) {
    const trecho = ehCompromisso(it) && App.recorrencia.longo(it) ? App.recorrencia.trecho(it, dia) : null;
    const parte = trecho ? App.t('Dia {n} de {total}', trecho) : '';
    const hora = `<span class="cal-hora">${esc(trecho && prefixo === 'c' ? parte : it.hora && (!trecho || trecho.n === 1) ? App.u.fmtHora(it.hora) : '')}</span>`;
    const feito = it.feito ? `<span class="visually-hidden"> (${T('feita')})</span>` : '';
    if (ehCompromisso(it)) return `<button type="button" class="cal-tar cal-comp${trecho && trecho.n > 1 ? ' vem' : ''}${trecho && trecho.n < trecho.total ? ' vai' : ''}" data-id="${esc(it.id)}" data-foco="${prefixo}:${dia}:${esc(it.id)}" style="--f:${esc(fundoDe(it))}" tabindex="${tab ? 0 : -1}">
      <span class="visually-hidden">${T('Compromisso')}: </span>${hora}<span class="cal-tit">${esc(it.titulo)}</span>${trecho && prefixo !== 'c' ? `<span class="visually-hidden">, ${esc(parte)}</span>` : ''}</button>`;
    return `<button type="button" class="cal-tar${it.feito ? ' feito' : ''}" data-id="${esc(it.id)}" data-foco="${prefixo}:${dia}:${esc(it.id)}" style="--c:${esc(corDe(it))}" tabindex="${tab ? 0 : -1}">
      <span class="cal-ponto" aria-hidden="true"></span>${hora}<span class="cal-tit">${esc(it.titulo)}</span>${feito}</button>`;
  }
  function celula(d, dia, fora) {
    const ts = tarefasDoDia(dia);
    const resto = ts.length - MAX_CHIPS;
    const vis = ts.slice(0, MAX_CHIPS);
    const comTab = dia === foco ? (vis.find(x => x.id === chipTab) || vis[0]) : null;
    const rotulo = `${App.u.fmtData(dia)}${ts.length ? ', ' + contagem(ts) : ''}`;
    return `<div class="cal-dia${fora ? ' fora' : ''}${dia === hoje() ? ' hoje' : ''}${dia === sel ? ' aberto' : ''}" data-dia="${dia}" data-foco="d:${dia}" role="group" tabindex="${dia === foco ? 0 : -1}" aria-label="${esc(rotulo)}"${dia === hoje() ? ' aria-current="date"' : ''}>
      <button type="button" class="cal-num" data-cal-abrir="${dia}" tabindex="-1" aria-label="${esc(App.t('Abrir {dia}', { dia: App.u.fmtData(dia) }))}">${d.getDate()}</button>
      <div class="cal-tars">${vis.map(it => chip(it, it === comTab, 'g', dia)).join('')}${resto > 0 ? `<button type="button" class="cal-mais" data-cal-mais="${dia}" data-foco="m:${dia}" tabindex="-1" aria-label="${esc(App.t('Ver mais {n}', { n: resto }))}">+${resto}</button>` : ''}</div>
      ${ts.length ? `<span class="cal-pontos" aria-hidden="true">${ts.slice(0, 3).map(it => `<i${ehCompromisso(it) ? ' class="comp"' : it.feito ? ' class="feito"' : ''} style="--c:${esc(corDe(it))}"></i>`).join('')}</span>` : ''}
    </div>`;
  }
  function listaDoDia() {
    if (!sel) return '';
    const ts = tarefasDoDia(sel);
    return `<section class="cal-lista" aria-label="${esc(App.u.fmtData(sel))}">
      <div class="cal-lista-cab"><h2>${esc(App.u.rotuloData(sel))}</h2>
        <button type="button" class="cal-bt cal-novo" data-cal="novo" data-foco="novo">${icone('plus')}<span>${T('Nova tarefa')}</span></button></div>
      ${ts.length ? `<div class="cal-lista-itens">${ts.map(it => chip(it, true, 'c', sel)).join('')}</div>` : `<p class="cal-vazio">${T('Nada marcado para este dia.')}</p>`}
    </section>`;
  }

  const SETA_BAIXO = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg>';
  function seletores(nomeMes, ano, m) {
    const curto = new Intl.DateTimeFormat(App.u.locale, { month: 'short' });
    const gatilho = (tipo, texto, rotulo) => `<button type="button" class="cal-sel cal-sel-${tipo}" data-cal="sel-${tipo}" data-foco="sel-${tipo}" aria-expanded="${painel[tipo]}" aria-controls="cal-painel-${tipo}" aria-label="${esc(rotulo)}">${esc(texto)}${SETA_BAIXO}</button>`;
    const opcao = (tipo, valor, texto, on) => `<button type="button" data-cal="${tipo}" data-v="${valor}" data-foco="${tipo}:${valor}" aria-pressed="${on}">${esc(texto)}</button>`;
    return `<h1 class="titulo-pagina" aria-label="${esc(nomeMes + ' ' + ano)}">${gatilho('mes', nomeMes, App.t('Escolher mês: {mes}', { mes: nomeMes }))} ${gatilho('ano', String(ano), App.t('Escolher ano: {ano}', { ano }))}</h1>
      <div class="cal-paineis">
        <div class="cal-painel cal-painel-mes" id="cal-painel-mes" role="group" aria-label="${T('Meses')}"${painel.mes ? '' : ' hidden'}>${Array.from({ length: 12 }, (_, i) => opcao('mes', i, maiuscula(curto.format(new Date(2024, i, 1)).replace(/\.$/, '')), i === m)).join('')}</div>
        <div class="cal-painel cal-painel-ano" id="cal-painel-ano" role="group" aria-label="${T('Anos')}"${painel.ano ? '' : ' hidden'}>${Array.from({ length: 6 }, (_, i) => opcao('ano', ano - 2 + i, String(ano - 2 + i), i === 2)).join('')}</div>
      </div>`;
  }
  function assentarPaineis() {
    const caixa = atual.raiz.querySelector('.cal-paineis');
    const gatilho = atual.raiz.querySelector('.cal-sel-ano');
    caixa.style.left = !painel.mes && painel.ano ? gatilho.offsetLeft + 'px' : '';
  }
  function fecharPaineis() {
    if (!painel.mes && !painel.ano) return false;
    const dentro = document.activeElement && document.activeElement.closest('.cal-painel');
    const tipo = painel.ano ? 'ano' : 'mes';
    painel.mes = painel.ano = false;
    desenhar();
    if (dentro) atual.raiz.querySelector(`[data-foco="sel-${tipo}"]`).focus({ preventScroll: true });
    return true;
  }

  function desenhar() {
    const raiz = atual.raiz;
    const ativo = document.activeElement;
    const tinhaFoco = raiz.contains(ativo);
    const focoAnterior = App.u.chaveFoco(raiz);
    const ini = App.u.inicioSemana();
    const fmt = new Intl.DateTimeFormat(App.u.locale, { weekday: 'short' });
    const nomes = Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 7 + (ini + i) % 7)).replace(/\.$/, ''));
    const ano = mes.getFullYear(), m = mes.getMonth();
    const desloc = (mes.getDay() - ini + 7) % 7;
    const dias = Math.ceil((desloc + new Date(ano, m + 1, 0).getDate()) / 7) * 7;
    if (!foco || foco.slice(0, 7) !== iso(mes).slice(0, 7)) foco = iso(new Date(ano, m, hoje().slice(0, 7) === iso(mes).slice(0, 7) ? Number(hoje().slice(8)) : 1));
    porDia = agruparPorDia(iso(new Date(ano, m, 1 - desloc)), iso(new Date(ano, m, dias - desloc)));
    if (sel && !porDia.has(sel)) porDia.set(sel, App.calendario.doDia(sel));
    const cel = Array.from({ length: dias }, (_, i) => { const d = new Date(ano, m, 1 - desloc + i); return celula(d, iso(d), d.getMonth() !== m); }).join('');
    const nomeMes = maiuscula(new Intl.DateTimeFormat(App.u.locale, { month: 'long' }).format(mes));
    const titulo = `${nomeMes} ${ano}`;
    const doMes = [...porDia].some(([dia, ts]) => ts.length && dia.slice(0, 7) === iso(mes).slice(0, 7));
    raiz.innerHTML = `
      <div class="cabeca"><div class="cabeca-txt cal-titulo">${seletores(nomeMes, ano, m)}</div>
        <div class="cal-nav">
          <button type="button" class="cal-bt cal-ic cal-arq" data-cal="arquivo" data-foco="arq" aria-haspopup="menu" aria-label="${T('Importar ou exportar')}" title="${T('Importar ou exportar')}">${ARQUIVO}</button>
          <button type="button" class="cal-bt cal-ic" data-cal="ant" aria-label="${T('Mês anterior')}" title="${T('Mês anterior')}">${chevron(-1)}</button>
          <button type="button" class="cal-bt cal-bt-hoje" data-cal="hoje" data-foco="cal-hoje">${T('Hoje')}</button>
          <button type="button" class="cal-bt cal-ic" data-cal="prox" aria-label="${T('Próximo mês')}" title="${T('Próximo mês')}">${chevron(1)}</button>
        </div></div>
      <div class="cal-semana" aria-hidden="true">${nomes.map(n => `<span>${esc(n)}</span>`).join('')}</div>
      <div class="cal-grade" role="group" aria-label="${esc(titulo)}">${cel}</div>
      ${doMes ? '' : `<div class="vazio-mini cal-vazio-mes"><p>${T('Nada marcado neste mês.')}</p><button type="button" class="link forte" data-cal="novo-mes">${T('Nova tarefa')}</button></div>`}
      ${listaDoDia()}
      <button type="button" class="cal-bt cal-arq cal-arq-pe" data-cal="arquivo" data-foco="arq-pe" aria-haspopup="menu">${ARQUIVO}<span>${T('Importar ou exportar')}</span></button>`;
    assentarPaineis();
    if (tinhaFoco) {
      const alvo = (focoAnterior && raiz.querySelector(`[data-foco="${CSS.escape(focoAnterior)}"]`)) || raiz.querySelector(`.cal-dia[data-dia="${foco}"]`);
      if (alvo) alvo.focus({ preventScroll: true });
    }
  }

  function diaInicial() {
    const h = hoje();
    return h.slice(0, 7) === iso(mes).slice(0, 7) ? h : iso(mes);
  }
  function irParaMes(d, dia) {
    const sentido = Math.sign(primeiroDoMes(d) - mes);
    mes = primeiroDoMes(d);
    foco = dia || null;
    sel = movel() ? (dia || diaInicial()) : null;
    desenhar();
    App.mov.deslizar(atual.raiz.querySelector('.cal-grade'), sentido);
  }
  function abrirDia(dia) {
    foco = dia;
    App.ir('#/calendario/' + dia);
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

  const ligarDeslize = raiz => App.u.deslize(raiz, ev => ev.target.closest('.cal-grade'), s => irParaMes(new Date(mes.getFullYear(), mes.getMonth() + s, 1)));

  function clicar(ev) {
    if (ev.target.closest('.cal-titulo')) ev.calTitulo = true;
    const bt = ev.target.closest('[data-cal]');
    if (bt) {
      const a = bt.dataset.cal;
      if (a === 'sel-mes' || a === 'sel-ano') {
        const tipo = a.slice(4);
        painel[tipo] = !painel[tipo];
        desenhar();
        atual.raiz.querySelector(`[data-foco="${a}"]`).focus({ preventScroll: true });
      } else if (a === 'mes' || a === 'ano') {
        const v = Number(bt.dataset.v);
        painel[a] = false;
        irParaMes(a === 'mes' ? new Date(mes.getFullYear(), v, 1) : new Date(v, mes.getMonth(), 1));
        atual.raiz.querySelector(`[data-foco="sel-${a}"]`).focus({ preventScroll: true });
      }
      else if (a === 'ant') irParaMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1));
      else if (a === 'prox') irParaMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1));
      else if (a === 'hoje') irParaMes(App.u.parse(hoje()), hoje());
      else if (a === 'novo' && sel) App.abrirItem(null, { janelaId: 'tarefas', data: sel });
      else if (a === 'novo-mes') App.abrirItem(null, { janelaId: 'tarefas', data: foco });
      else if (a === 'arquivo') App.agendaIcs.menu(bt);
      return;
    }
    const abrir = ev.target.closest('[data-cal-abrir]');
    if (abrir) { abrirDia(abrir.dataset.calAbrir); return; }
    const mais = ev.target.closest('[data-cal-mais]');
    if (mais) { abrirDia(mais.dataset.calMais); return; }
    const tar = ev.target.closest('.cal-tar');
    if (tar) {
      const it = App.itens.achar(tar.dataset.id);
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
      painel.mes = painel.ano = false;
      const volta = App.calendario.diaVisto || hoje();
      mes = primeiroDoMes(App.u.parse(volta));
      foco = volta;
      sel = movel() ? volta : null;
      raiz.addEventListener('click', clicar);
      ligarDeslize(raiz);
      raiz.addEventListener('keydown', teclar);
      desenhar();
    }
  });
  document.addEventListener('keydown', ev => {
    if (!atual || !atual.raiz.isConnected) return;
    if (ev.key !== 'Escape' || ev.defaultPrevented || document.querySelector('dialog[open], .menu-app')) return;
    if (fecharPaineis()) return ev.preventDefault();
    if (!sel) return;
    sel = null; desenhar();
  });
  document.addEventListener('click', ev => { if (!ev.calTitulo && atual && atual.raiz.isConnected) fecharPaineis(); });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
  App.on('dia', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
