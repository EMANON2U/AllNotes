(function () {
  'use strict';
  const { esc, iso, hoje, parse, icone, T, movel, pad } = App.u;
  Object.assign(App.I18N.en, {
    'Dia anterior': 'Previous day', 'Próximo dia': 'Next day', 'Linha do tempo': 'Timeline', 'Sem hora': 'No time', 'Agora, {hora}': 'Now, {hora}',
    'Continua de ontem': 'Continues from yesterday', 'até {hora}': 'until {hora}', '{faixa} do dia seguinte': '{faixa} the next day',
    'Voltar para {mes}': 'Back to {mes}', 'Mais {n} neste horário': '{n} more at this time', 'Mostrar menos': 'Show less',
    'Clique num horário para marcar algo nele.': 'Click a time to add something there.', 'Toque num horário para marcar algo nele.': 'Tap a time to add something there.'
  });

  const DIA_MIN = 1440, PADRAO_MIN = 30, COMPROMISSO_MIN = 60, ALTO_MIN = 45, PASSO_MIN = 30, MAX_SEM_HORA = 3;
  const VISTO = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5.5 10.5l3 3L14.5 7"/></svg>';
  let atual = null, timer = 0, focoAoAbrir = null, recemId = null, maisSemHora = false;

  const { ehCompromisso, viraNoite } = App.u;
  const minutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const horaDe = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
  const rota = dia => '#/calendario/' + dia;
  const minimoVisual = () => (movel() ? 40 : 30);
  const maxColunas = () => (movel() ? 3 : 5);
  const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  function titulo(dia) {
    const d = parse(dia), f = o => new Intl.DateTimeFormat(App.u.locale, o).format(d);
    return `${maiuscula(f({ weekday: 'long' }).replace(/-feira$/, ''))}, ${f({ day: 'numeric', month: 'long' })}`;
  }
  const nomeMes = dia => maiuscula(new Intl.DateTimeFormat(App.u.locale, { month: 'long' }).format(parse(dia))) + ' ' + dia.slice(0, 4);
  function rotuloHora(h) {
    const cheia = App.u.fmtHora(`${pad(h)}:00`);
    return /m/i.test(cheia) ? new Intl.DateTimeFormat(App.u.locale, { hour: 'numeric', hourCycle: 'h12' }).format(new Date(2000, 0, 1, h)) : cheia;
  }

  function horario(it, dia) {
    if (!it.hora) return null;
    const de = minutos(it.hora);
    if (!ehCompromisso(it)) return { it, de, ate: de + PADRAO_MIN };
    const { n, total } = App.recorrencia.trecho(it, dia);
    if (total === 1) return { it, de, ate: !it.horaFim ? de + COMPROMISSO_MIN : it.dataFim || viraNoite(it) ? DIA_MIN : minutos(it.horaFim) };
    if (n === 1) return { it, de, ate: DIA_MIN };
    return n === total && it.horaFim && it.horaFim !== '00:00' ? { it, vem: true, de: 0, ate: minutos(it.horaFim) } : null;
  }
  function dispor(lista) {
    const min = minimoVisual(), lim = maxColunas(), saida = [];
    const blocos = lista.map(({ it, vem, de, ate: fim }) => {
      const ini = Math.min(de, DIA_MIN - min);
      return { it, vem, ini, fim: Math.min(DIA_MIN, Math.max(fim, ini + min)) };
    }).sort((a, b) => a.ini - b.ini || b.fim - a.fim);
    const fechar = grupo => {
      const cols = Math.max(...grupo.map(b => b.col)) + 1;
      const vis = cols > lim ? grupo.filter(b => b.col < lim - 1) : grupo;
      const resto = cols > lim ? grupo.filter(b => b.col >= lim - 1) : [];
      const total = Math.min(cols, lim);
      if (resto.length) saida.push({ resto: resto.map(b => b.it), ini: Math.min(...resto.map(b => b.ini)), fim: Math.max(...resto.map(b => b.fim)), col: lim - 1, larg: 1, total });
      for (const b of vis) {
        let larg = 1;
        const livre = c => c < (resto.length ? lim - 1 : total) && !vis.some(o => o.col === c && o.ini < b.fim && o.fim > b.ini);
        while (livre(b.col + larg)) larg++;
        saida.push({ ...b, larg, total });
      }
    };
    let grupo = [], fimGrupo = -1, colunas = [];
    for (const b of blocos) {
      if (grupo.length && b.ini >= fimGrupo) { fechar(grupo); grupo = []; colunas = []; fimGrupo = -1; }
      let c = colunas.findIndex(f => f <= b.ini);
      if (c < 0) c = colunas.length;
      colunas[c] = b.fim;
      b.col = c;
      grupo.push(b);
      fimGrupo = Math.max(fimGrupo, b.fim);
    }
    if (grupo.length) fechar(grupo);
    return saida.sort((a, b) => a.ini - b.ini || a.col - b.col);
  }

  const posicao = b => `--ini:${b.ini};--dur:${b.fim - b.ini};--col:${b.col};--larg:${b.larg};--total:${b.total}`;
  function compromisso(it, b) {
    const faixa = App.u.faixaHora(it);
    const quando = App.recorrencia.longo(it) ? App.calendario.quandoNoDia(it, atual.dia) : !b || !it.hora ? '' : b.vem ? `${App.t('Continua de ontem')}, ${App.t('até {hora}', { hora: App.u.fmtHora(it.horaFim) })}` : viraNoite(it) ? App.t('{faixa} do dia seguinte', { faixa }) : faixa;
    const meta = [quando, it.local].filter(Boolean);
    return `<li class="dia-item comp${b && b.fim - b.ini >= ALTO_MIN ? ' alto' : ''}" data-id="${esc(it.id)}" style="--f:${esc(App.calendario.fundoDe(it))};${b ? posicao(b) : ''}">
      <button type="button" class="dia-abre" data-dia-item="${esc(it.id)}" data-foco="r:${esc(it.id)}" aria-label="${esc([App.t('Compromisso') + ': ' + it.titulo, ...meta].join(', '))}">
        <span class="dia-tit">${esc(it.titulo)}</span>${meta.length ? `<span class="dia-meta">${esc(meta.join(' · '))}</span>` : ''}</button></li>`;
  }
  function item(it, b) {
    if (ehCompromisso(it)) return compromisso(it, b);
    const hora = it.hora ? App.u.fmtHora(it.hora) : '';
    const abrir = `<button type="button" class="dia-abre" data-dia-item="${esc(it.id)}" data-foco="r:${esc(it.id)}" aria-label="${esc([hora, it.titulo].filter(Boolean).join(', '))}">
      <span class="dia-tit">${esc(it.titulo)}</span><span class="dia-meta"><span class="cal-ponto" aria-hidden="true"></span>${hora ? `<span class="dia-h">${esc(hora)}</span>` : ''}</span></button>`;
    return `<li class="dia-item tarefa-dia${it.feito ? ' feito' : ''}${it.feito && it.id === recemId ? ' recem' : ''}" data-id="${esc(it.id)}" style="--c:${esc(App.calendario.corDe(it))};${b ? posicao(b) : ''}">
      <button type="button" class="dia-check" data-dia-check="${esc(it.id)}" data-foco="c:${esc(it.id)}" aria-label="${T(it.feito ? 'Desmarcar' : 'Concluir')}: ${esc(it.titulo)}">${VISTO}</button>${abrir}</li>`;
  }
  const bloco = b => b.resto
    ? `<li class="dia-item dia-resto" style="${posicao(b)}"><button type="button" class="dia-abre" data-dia-resto="${b.resto.map(x => esc(x.id)).join(' ')}" data-foco="m:${b.ini}" aria-haspopup="menu" aria-label="${T('Mais {n} neste horário', { n: b.resto.length })}">+${b.resto.length}</button></li>`
    : item(b.it, b);

  function semHora(lista) {
    if (!lista.length) return '';
    const vis = maisSemHora || lista.length <= MAX_SEM_HORA + 1 ? lista : lista.slice(0, MAX_SEM_HORA);
    const resto = lista.length - vis.length;
    return `<section class="dia-topo" aria-label="${T('Sem hora')}"><h2 class="dia-calha">${T('Sem hora')}</h2>
      <ul class="dia-topo-itens">${vis.map(it => item(it)).join('')}${lista.length > MAX_SEM_HORA + 1 ? `<li class="dia-topo-mais"><button type="button" class="cal-mais" data-dia-mais data-foco="mais" aria-expanded="${maisSemHora}">${maisSemHora ? T('Mostrar menos') : T('Ver mais {n}', { n: resto })}</button></li>` : ''}</ul></section>`;
  }

  function linhaAgora() {
    const m = agoraMin(), txt = App.u.fmtHora(horaDe(m));
    return `<div class="dia-agora" style="--ini:${m}"><span class="dia-agora-h" aria-hidden="true">${esc(txt)}</span><span class="visually-hidden">${T('Agora, {hora}', { hora: txt })}</span></div>`;
  }
  function moverAgora() {
    if (!atual || !atual.raiz.isConnected) return;
    const grade = atual.raiz.querySelector('.dia-grade');
    const linha = grade && grade.querySelector('.dia-agora');
    if (linha) linha.remove();
    grade.querySelectorAll('.dia-linha.perto').forEach(l => l.classList.remove('perto'));
    if (atual.dia !== hoje()) return;
    grade.insertAdjacentHTML('beforeend', linhaAgora());
    const m = agoraMin(), h = Math.round(m / 60);
    if (Math.abs(m - h * 60) < 15 && h < 24) grade.children[h].classList.add('perto');
  }

  function desenhar(inicial) {
    const { raiz, dia } = atual;
    const chave = App.u.chaveFoco(raiz);
    const roloAntes = raiz.querySelector('.dia-rolo');
    const topo = roloAntes ? roloAntes.scrollTop : 0;
    const lista = App.calendario.doDia(dia);
    const ontem = parse(dia);
    ontem.setDate(ontem.getDate() - 1);
    const vindos = App.calendario.doDia(iso(ontem)).filter(x => viraNoite(x) && x.horaFim !== '00:00').map(it => ({ it, vem: true, de: 0, ate: minutos(it.horaFim) }));
    const horarios = lista.map(it => horario(it, dia)), comHora = [...vindos, ...horarios.filter(Boolean)], sem = lista.filter((x, i) => !horarios[i]);
    const ehHoje = dia === hoje();
    raiz.innerHTML = `
      <div class="dia-cab">
        <a class="dia-volta" href="#/calendario" data-foco="volta" aria-label="${T('Voltar para {mes}', { mes: nomeMes(dia) })}">${App.calendario.seta(-1)}<span>${esc(nomeMes(dia))}</span></a>
        <h1 class="titulo-pagina">${esc(titulo(dia))}</h1>
        <div class="cal-nav">
          <button type="button" class="cal-bt cal-ic" data-dia-nav="ant" data-foco="ant" aria-label="${T('Dia anterior')}" title="${T('Dia anterior')}">${App.calendario.seta(-1)}</button>
          <button type="button" class="cal-bt" data-dia-nav="hoje" data-foco="hoje"${ehHoje ? ' aria-current="date"' : ''}>${T('Hoje')}</button>
          <button type="button" class="cal-bt cal-ic" data-dia-nav="prox" data-foco="prox" aria-label="${T('Próximo dia')}" title="${T('Próximo dia')}">${App.calendario.seta(1)}</button>
        </div>
      </div>
      ${semHora(sem)}
      ${lista.length || vindos.length ? '' : `<p class="dia-vazio">${T('Nada marcado para este dia.')} ${T(matchMedia('(hover: hover)').matches ? 'Clique num horário para marcar algo nele.' : 'Toque num horário para marcar algo nele.')}</p>`}
      <div class="dia-rolo" tabindex="0" role="region" aria-label="${T('Linha do tempo')}" data-foco="rolo">
        <div class="dia-grade">${Array.from({ length: 24 }, (_, h) => `<div class="dia-linha" style="--ini:${h * 60}" aria-hidden="true"><span>${h ? esc(rotuloHora(h)) : ''}</span></div>`).join('')}
          <ul class="dia-blocos">${dispor(comHora).map(bloco).join('')}</ul></div>
      </div>`;
    moverAgora();
    const rolo = raiz.querySelector('.dia-rolo');
    rolo.scrollTop = inicial ? rolagemInicial(rolo, comHora, ehHoje) : topo;
    App.u.focarChave(raiz, chave, { preventScroll: true });
  }
  function rolagemInicial(rolo, comHora, ehHoje) {
    const porMin = rolo.querySelector('.dia-grade').offsetHeight / DIA_MIN;
    const primeiro = Math.min(8 * 60, ...comHora.filter(x => !x.vem).map(x => x.de));
    return ehHoje ? agoraMin() * porMin - rolo.clientHeight / 3 : (primeiro - 30) * porMin;
  }

  function irPara(dia, foco) {
    focoAoAbrir = foco || null;
    location.replace(rota(dia));
  }
  function navegar(passo, foco) {
    if (passo === 0) {
      if (atual.dia === hoje()) desenhar(true); else irPara(hoje(), foco);
      return;
    }
    const d = parse(atual.dia);
    d.setDate(d.getDate() + passo);
    irPara(iso(d), foco);
  }
  const achar = id => App.estado.itens.find(x => x.id === id);
  function concluir(id) {
    const it = achar(id);
    if (!it) return;
    const feito = !it.feito;
    recemId = feito ? id : null;
    App.itens.concluir(id, feito);
    if (feito) App.toast(App.t('Concluída'), { acao: { rotulo: App.t('Desfazer'), fn: () => App.itens.concluir(id, false) } });
  }
  function clicar(ev) {
    const nav = ev.target.closest('[data-dia-nav]');
    if (nav) return navegar({ ant: -1, hoje: 0, prox: 1 }[nav.dataset.diaNav], nav.dataset.foco);
    if (ev.target.closest('[data-dia-mais]')) { maisSemHora = !maisSemHora; return desenhar(); }
    const ck = ev.target.closest('[data-dia-check]');
    if (ck) return concluir(ck.dataset.diaCheck);
    const resto = ev.target.closest('[data-dia-resto]');
    if (resto) {
      const r = resto.getBoundingClientRect();
      App.menu.abrir(r.left, r.bottom, resto.dataset.diaResto.split(' ').map(achar).filter(Boolean).map(it => ({ rotulo: it.titulo, desc: ehCompromisso(it) ? App.calendario.quandoNoDia(it, atual.dia) : App.u.fmtHora(it.hora), fn: () => App.abrirItem(it) })), resto);
      return;
    }
    const li = ev.target.closest('.dia-item[data-id]');
    if (li) { const it = achar(li.dataset.id); if (it) App.abrirItem(it); return; }
    const grade = ev.target.closest('.dia-grade');
    if (!grade) return;
    const r = grade.getBoundingClientRect();
    const m = Math.floor((ev.clientY - r.top) / r.height * DIA_MIN / PASSO_MIN) * PASSO_MIN;
    App.abrirItem(null, { janelaId: 'tarefas', data: atual.dia, hora: horaDe(Math.max(0, Math.min(DIA_MIN - PASSO_MIN, m))) });
  }

  function ligarDeslize(raiz) {
    let ini = null;
    raiz.addEventListener('touchstart', ev => { ini = ev.touches.length === 1 ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }, { passive: true });
    raiz.addEventListener('touchend', ev => {
      if (!ini || !movel()) { ini = null; return; }
      const t = ev.changedTouches[0], dx = t.clientX - ini.x, dy = t.clientY - ini.y;
      ini = null;
      if (Math.abs(dx) >= 50 && Math.abs(dx) >= Math.abs(dy) * 1.5) navegar(dx < 0 ? 1 : -1);
    }, { passive: true });
    raiz.addEventListener('touchcancel', () => { ini = null; }, { passive: true });
  }

  App.registrarVisao('dia', {
    titulo: 'Calendário',
    render(el, { dia }) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-dia';
      el.append(raiz);
      atual = { raiz, dia };
      App.calendario.diaVisto = dia;
      recemId = null;
      maisSemHora = false;
      raiz.addEventListener('click', clicar);
      ligarDeslize(raiz);
      desenhar(true);
      if (focoAoAbrir) App.u.focarChave(raiz, focoAoAbrir, { preventScroll: true });
      focoAoAbrir = null;
      clearInterval(timer);
      timer = setInterval(() => { if (raiz.isConnected) moverAgora(); else clearInterval(timer); }, 20000);
    }
  });
  const viva = () => !!atual && atual.raiz.isConnected;
  document.addEventListener('keydown', ev => {
    if (!viva() || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    if (document.querySelector('dialog[open], .menu-app') || (ev.target instanceof Element && ev.target.closest('input, select, textarea, [contenteditable]'))) return;
    ev.preventDefault();
    navegar(ev.key === 'ArrowLeft' ? -1 : 1, atual.raiz.contains(document.activeElement) ? 'rolo' : null);
  });
  App.on('mudou', () => { if (viva()) desenhar(); });
  App.on('dia', () => { if (viva()) desenhar(); });
  App.on('rota', ({ rota: r }) => { if (r.visao !== 'dia') App.calendario.diaVisto = null; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && viva()) moverAgora(); });
})();
