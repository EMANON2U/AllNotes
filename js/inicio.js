/* Visão Início: dashboard personalizável (data e hora, semana, estatísticas, projetos em andamento). */
(function () {
  'use strict';
  const { esc, icone, hoje, iso, parse, cv, pastel, norm, pl } = App.u;

  const TIPOS = {
    relogio: { nome: 'Data e hora', desc: 'Relógio e data de hoje', icone: 'clock', padrao: 'P' },
    semana: { nome: 'Semana', desc: 'Tarefas dos 7 dias', icone: 'cal', padrao: 'M' },
    estatisticas: { nome: 'Estatísticas', desc: 'Concluídas, atrasadas e para hoje', icone: 'tarefas', padrao: 'P' },
    projetos: { nome: 'Projetos em andamento', desc: 'Cartões com progresso', icone: 'projetos', padrao: 'M' }
  };
  const TAMANHOS = { P: { span: 4, nome: 'pequeno' }, M: { span: 8, nome: 'médio' }, G: { span: 12, nome: 'grande' } };
  const PESO = { alta: 0, media: 1, baixa: 2 };

  const sv = (p, w = 2) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const SETA_E = sv('<path d="m12 5-5 5 5 5"/>');
  const SETA_D = sv('<path d="m8 5 5 5-5 5"/>');
  const ALCA = sv('<path d="M7.5 5h.01M12.5 5h.01M7.5 10h.01M12.5 10h.01M7.5 15h.01M12.5 15h.01" stroke-width="3"/>', 3);

  // ---------- Estado da visão (só memória; o layout fica em App.estado.painel) ----------
  let atual = null, relogio = null;
  let editando = false, menuAberto = false, subTipos = false, focoMenu = false;
  let semanaOff = 0, diaSel = null;
  let novoId = null, arrastando = null, aviso = '', focoPend = null, diaRender = '';

  const reduzido = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const fmt = (dia, opc) => parse(dia).toLocaleDateString('pt-BR', opc);
  const horaTxt = d => d.toLocaleTimeString('pt-BR');
  const fmtData = v => App.u.fmtData ? App.u.fmtData(v) : String(v).slice(0, 10).split('-').reverse().join('/');
  const diaTxt = dia => `${cap(fmt(dia, { weekday: 'long' }))}, ${fmtData(dia)}`;
  const dataTxt = d => diaTxt(iso(d));
  const nomeDono = () => String((App.estado.perfil && App.estado.perfil.nome) || '').trim();
  const saudacao = d => {
    const s = d.getHours() < 12 ? 'Bom dia' : d.getHours() < 18 ? 'Boa tarde' : 'Boa noite';
    const n = nomeDono();
    return n ? `${s}, ${n}` : s;
  };

  // ---------- Layout persistido ----------
  const padrao = () => Object.keys(TIPOS).map(t => ({ id: t, tipo: t, tamanho: TIPOS[t].padrao }));

  function painel() {
    const e = App.estado;
    if (!e.painel || !Array.isArray(e.painel.widgets)) e.painel = { widgets: padrao() };
    const p = e.painel;
    const vistos = new Set();
    p.widgets = p.widgets.filter(w => w && TIPOS[w.tipo]);
    p.widgets.forEach(w => {
      if (!w.id || vistos.has(w.id)) w.id = App.u.id('w');
      vistos.add(w.id);
      if (!TAMANHOS[w.tamanho]) w.tamanho = TIPOS[w.tipo].padrao;
    });
    return p;
  }

  // ---------- Dados ----------
  function dados() {
    const h = hoje();
    const itens = App.ativos(App.estado.itens);
    const pend = itens.filter(i => !i.feito);
    return {
      h, itens, total: itens.length, feitas: itens.length - pend.length,
      atrasadas: pend.filter(i => i.data && i.data < h),
      hojeP: pend.filter(i => i.data === h)
    };
  }

  function ordenar(a, b) {
    if (a.feito !== b.feito) return a.feito ? 1 : -1;
    if ((a.data || '9') !== (b.data || '9')) return (a.data || '9') < (b.data || '9') ? -1 : 1;
    if (PESO[a.prioridade] !== PESO[b.prioridade]) return PESO[a.prioridade] - PESO[b.prioridade];
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  }

  function semanaDias(off) {
    const t = parse(hoje());
    const seg = (t.getDay() + 6) % 7; // semana começa na segunda
    return Array.from({ length: 7 }, (_, i) => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - seg + off * 7 + i)));
  }

  // ---------- Widgets ----------
  function wRelogio() {
    const agora = new Date();
    return {
      acoes: '',
      corpo: `<div class="ini-relogio"><div class="ini-hora" data-relogio="hora">${horaTxt(agora)}</div><div class="ini-data" data-relogio="data">${esc(dataTxt(agora))}</div></div>`
    };
  }

  function linhaItem(i, h) {
    const cat = i.categoria ? App.estado.categorias[i.categoria] : null;
    const atras = !i.feito && i.data && i.data < h;
    const quando = atras ? `<span class="q atrasada">Atrasada · ${esc(fmtData(i.data))}</span>`
      : i.lembrete && !i.feito ? `<span class="q">${esc(i.lembrete)}</span>` : '';
    return `<li class="ini-row ${i.feito ? 'feita' : ''}" data-id="${i.id}" style="--c:${cv(cat && cat.cor)}">
      <button type="button" class="ini-check" data-acao="toggle" data-foco="c:${i.id}" aria-label="${i.feito ? 'Desmarcar' : 'Concluir'}: ${esc(i.titulo)}">${icone('check')}</button>
      <button type="button" class="ini-row-t" data-acao="abrir" data-foco="r:${i.id}" aria-label="Abrir: ${esc(i.titulo)}">
        <span class="t">${i.prioridade === 'alta' && !i.feito ? '<span class="bang" aria-hidden="true">!!! </span>' : ''}${esc(i.titulo)}</span>${quando}
      </button></li>`;
  }

  function wSemana(d) {
    const dias7 = semanaDias(semanaOff);
    const sel = dias7.includes(diaSel) ? diaSel : dias7.includes(d.h) ? d.h : dias7[0];
    const doDia = dia => {
      const l = d.itens.filter(i => i.data === dia);
      if (dia === d.h) l.push(...d.atrasadas);
      return l;
    };
    const tira = dias7.map(dia => {
      const n = doDia(dia).filter(i => !i.feito).length;
      const on = dia === sel;
      return `<button type="button" class="ini-dia ${on ? 'on' : ''} ${dia === d.h ? 'hoje' : ''}" data-acao="dia" data-dia="${dia}" data-foco="d:${dia}" aria-pressed="${on}"
        aria-label="${esc(diaTxt(dia))}:${pl(n, 'tarefa pendente', 'tarefas pendentes')}">
        <span class="s">${esc(fmt(dia, { weekday: 'short' }).replace('.', ''))}</span><span class="n">${parse(dia).getDate()}</span><span class="c ${n ? 'tem' : ''}">${n || ''}</span></button>`;
    }).join('');
    const lista = doDia(sel).sort(ordenar);
    const titulo = (sel === d.h ? 'Hoje · ' : '') + diaTxt(sel);
    const faixa = `${fmtData(dias7[0])} – ${fmtData(dias7[6])}`;
    return {
      acoes: `<span class="ini-faixa">${esc(faixa)}</span>
        ${semanaOff ? '<button type="button" class="link forte" data-acao="semana-hoje" data-foco="sh">Hoje</button>' : ''}
        <button type="button" class="botao-icone" data-acao="semana" data-d="-1" data-foco="sa" aria-label="Semana anterior">${SETA_E}</button>
        <button type="button" class="botao-icone" data-acao="semana" data-d="1" data-foco="sp" aria-label="Próxima semana">${SETA_D}</button>`,
      corpo: `<div class="ini-tira" role="group" aria-label="Dias da semana">${tira}</div>
        <h3 class="ini-dia-tit">${esc(titulo)}<span class="c">${pl(lista.length, 'tarefa', 'tarefas')}</span></h3>
        ${lista.length ? `<ul class="ini-lista">${lista.map(i => linhaItem(i, d.h)).join('')}</ul>` : '<p class="ini-vazio">Nada para este dia.</p>'}`
    };
  }

  function wEstatisticas(d) {
    const pct = d.total ? Math.round(d.feitas / d.total * 100) : 0;
    return {
      acoes: '',
      corpo: `<div class="ini-est">
        <div class="ini-grande" role="img" aria-label="${d.feitas} de ${d.total} concluídas"><strong>${d.feitas}</strong><span>/${d.total}</span></div>
        <p class="ini-rot">tarefas concluídas</p>
        <span class="barra" style="--c:var(--acento)" aria-hidden="true"><b style="width:${pct}%"></b></span>
        <div class="ini-tiles">
          <div class="ini-tile atr"><strong>${d.atrasadas.length}</strong><span>Atrasadas</span></div>
          <div class="ini-tile hj"><strong>${d.hojeP.length}</strong><span>Para hoje</span></div>
        </div></div>`
    };
  }

  function progressoProjeto(p) {
    if (App.projetos.progresso) return App.projetos.progresso(p);
    const l = p.etapas || [];
    const feitas = l.filter(x => x.feito).length;
    return { feitas, total: l.length, pct: l.length ? Math.round(feitas / l.length * 100) : 0 };
  }

  function projetosAndamento() {
    const j = App.janela('projetos');
    let cols = j ? j.colunas.filter(c => c.id === 'andamento' || norm(c.nome).includes('andamento')) : [];
    if (!cols.length && j) cols = j.colunas.filter(c => !c.concluida);
    const ids = new Set(cols.map(c => c.id));
    return App.ativos(App.estado.projetos).filter(p => ids.has(p.coluna)).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  }

  function wProjetos() {
    const ps = projetosAndamento();
    const cards = ps.map(p => {
      const pr = progressoProjeto(p);
      return `<button type="button" class="ini-proj" data-acao="projeto" data-id="${p.id}" data-foco="p:${p.id}" aria-label="Abrir projeto ${esc(p.nome)}, ${pr.total ? pr.pct + '% concluído' : 'sem etapas'}">
        <span class="miniatura" style="background:${pastel(p.cor)}"><span class="etiqueta">${pr.total ? pr.pct + '%' : 'Sem etapas'}</span><span class="chip">${icone('projetos')}</span></span>
        <span class="info"><span class="nome">${esc(p.nome)}</span>
          <span class="progresso"><span class="barra"><b style="width:${pr.pct}%"></b></span><span>${pr.total ? pr.feitas + '/' + pr.total : '—'}</span></span></span>
      </button>`;
    }).join('');
    return {
      acoes: '<a class="link forte" href="#/janela/projetos" data-foco="vp">Ver todos</a>',
      corpo: ps.length ? `<div class="ini-projs">${cards}</div>` : '<p class="ini-vazio">Nenhum projeto em andamento.</p>'
    };
  }

  const RENDER = { relogio: wRelogio, semana: wSemana, estatisticas: wEstatisticas, projetos: wProjetos };

  function widget(w, i, n, d) {
    const t = TIPOS[w.tipo];
    const r = RENDER[w.tipo](d);
    const nome = esc(t.nome);
    const ctl = `<div class="ini-ctl">
      <button type="button" class="ini-alca" data-acao="mover" data-foco="h:${w.id}" aria-label="Mover widget ${nome}, posição ${i + 1} de ${n}. Arraste ou use as setas do teclado" title="Arraste ou use as setas">${ALCA}</button>
      <div class="ini-tams" role="group" aria-label="Tamanho do widget ${nome}">${Object.keys(TAMANHOS).map(k =>
        `<button type="button" data-acao="tam" data-t="${k}" data-foco="t:${w.id}:${k}" aria-pressed="${w.tamanho === k}" aria-label="Tamanho ${TAMANHOS[k].nome}">${k}</button>`).join('')}</div>
      <button type="button" class="ini-rm" data-acao="remover" data-foco="x:${w.id}" aria-label="Remover widget ${nome}" title="Remover">${icone('x')}</button>
    </div>`;
    return `<section class="ini-w t-${w.tipo} ${w.id === novoId ? 'entra' : ''}" data-id="${esc(w.id)}" data-tam="${w.tamanho}" style="--span:${TAMANHOS[w.tamanho].span}" aria-labelledby="ini-t-${esc(w.id)}">
      ${ctl}
      <header class="ini-w-cab"><h2 id="ini-t-${esc(w.id)}">${nome}</h2><div class="ini-w-acoes">${r.acoes}</div></header>
      <div class="ini-w-corpo">${r.corpo}</div>
    </section>`;
  }

  // ---------- Página ----------
  function hero(d) {
    const n = d.hojeP.length, a = d.atrasadas.length;
    let txt = n ? `Você tem <strong>${pl(n, 'tarefa', 'tarefas')}</strong> para hoje` : 'Nenhuma tarefa para hoje';
    if (a) txt += ` e <strong>${a} ${a === 1 ? 'atrasada' : 'atrasadas'}</strong>`;
    const itemMenu = (acao, ic, nome, desc, extra = '') =>
      `<button type="button" role="menuitem" class="ini-menu-i" data-acao="${acao}"${extra}><span class="chip">${icone(ic)}</span><span><b>${esc(nome)}</b><small>${esc(desc)}</small></span></button>`;
    let menu = '';
    if (menuAberto) {
      menu = subTipos
        ? `<div class="ini-menu" id="ini-menu" role="menu" aria-label="Tipos de widget">${Object.keys(TIPOS).map(k => itemMenu('add', TIPOS[k].icone, TIPOS[k].nome, TIPOS[k].desc, ` data-tipo="${k}"`)).join('')}</div>`
        : `<div class="ini-menu" id="ini-menu" role="menu" aria-label="Opções do painel">${itemMenu('editar', 'ajustes', editando ? 'Concluir' : 'Personalizar', editando ? 'Terminar a edição do painel' : 'Mover, redimensionar e remover widgets')}${itemMenu('menu-add', 'plus', 'Adicionar widget', 'Escolher um novo widget')}</div>`;
    }
    return `<section class="ini-hero ${menuAberto ? 'menu-aberto' : ''}" aria-labelledby="ini-saud">
      <span class="ini-deco" aria-hidden="true"></span>
      <div class="ini-hero-txt">
        <p class="eyebrow">Início</p>
        <h1 class="ini-saud" id="ini-saud"><span data-saudacao>${esc(saudacao(new Date()))}</span>!</h1>
        <p class="ini-resumo">${txt}.</p>
      </div>
      <div class="ini-add">
        <button type="button" class="botao-icone ini-mais ${editando ? 'on' : ''}" data-acao="menu" data-foco="mais" aria-haspopup="menu" aria-expanded="${menuAberto}"${menuAberto ? ' aria-controls="ini-menu"' : ''} aria-label="Opções do painel" title="Opções do painel">${sv('<path d="M4.5 10h.01M10 10h.01M15.5 10h.01" stroke-width="3"/>', 3)}</button>
        ${menu}
      </div>
    </section>`;
  }

  function desenhar() {
    if (!atual || arrastando) return;
    const { raiz, conteudo, status } = atual;
    const ativo = document.activeElement;
    const foco = focoPend || (ativo && conteudo.contains(ativo) ? ativo.dataset.foco : null);
    focoPend = null;
    const antes = new Map();
    conteudo.querySelectorAll('.ini-w').forEach(w => antes.set(w.dataset.id, w.getBoundingClientRect()));

    const p = painel(), d = dados();
    diaRender = d.h;
    const n = p.widgets.length;
    raiz.classList.toggle('editando', editando);
    conteudo.innerHTML = `${hero(d)}
      <div class="ini-grade" aria-label="Widgets do painel">${n ? p.widgets.map((w, i) => widget(w, i, n, d)).join('')
        : '<p class="ini-vazio-geral cartao">Nenhum widget no painel. Use “Adicionar widget” para começar.</p>'}</div>`;

    if (foco) { const alvo = conteudo.querySelector(`[data-foco="${CSS.escape(foco)}"]`); if (alvo) alvo.focus({ preventScroll: true }); }
    if (menuAberto && focoMenu) { const i = conteudo.querySelector('.ini-menu-i'); if (i) i.focus(); }
    focoMenu = false;

    const novo = novoId && conteudo.querySelector('.ini-w.entra');
    novoId = null;
    if (novo) novo.scrollIntoView({ block: 'nearest', behavior: reduzido() ? 'auto' : 'smooth' });
    if (!reduzido()) conteudo.querySelectorAll('.ini-w').forEach(w => {
      const r0 = antes.get(w.dataset.id);
      if (!r0) return;
      const r1 = w.getBoundingClientRect();
      deslizar(w, r0.left - r1.left, r0.top - r1.top);
    });
    if (aviso) { const m = aviso; aviso = ''; status.textContent = ''; setTimeout(() => { status.textContent = m; }, 50); }
  }

  // Anima um elemento de (dx, dy) de volta à posição natural.
  function deslizar(el, dx, dy) {
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    void el.offsetWidth;
    el.style.transition = 'transform .24s cubic-bezier(.2, .8, .2, 1)';
    el.style.transform = '';
    el.addEventListener('transitionend', () => { el.style.transition = ''; }, { once: true });
  }

  // ---------- Ações de layout ----------
  const salvar = () => App.salvar();
  const idx = (p, id) => p.widgets.findIndex(w => w.id === id);

  function adicionar(tipo) {
    if (!TIPOS[tipo]) return;
    const p = painel();
    const w = { id: App.u.id('w'), tipo, tamanho: TIPOS[tipo].padrao };
    p.widgets.push(w);
    novoId = w.id;
    menuAberto = false; subTipos = false;
    focoPend = 'mais';
    aviso = `Widget ${TIPOS[tipo].nome} adicionado`;
    salvar();
  }

  function remover(id) {
    const el = atual.conteudo.querySelector(`.ini-w[data-id="${CSS.escape(id)}"]`);
    if (el && el.classList.contains('saindo')) return;
    const fim = () => {
      const p = painel();
      const w = p.widgets.find(x => x.id === id);
      if (!w) return;
      p.widgets = p.widgets.filter(x => x.id !== id);
      aviso = `Widget ${TIPOS[w.tipo].nome} removido`;
      focoPend = 'mais';
      salvar();
    };
    if (!el || reduzido()) return fim();
    el.classList.add('saindo');
    setTimeout(fim, 220);
  }

  function tamanho(id, t) {
    const w = painel().widgets.find(x => x.id === id);
    if (!w || !TAMANHOS[t] || w.tamanho === t) return;
    w.tamanho = t;
    aviso = `Widget ${TIPOS[w.tipo].nome}: tamanho ${TAMANHOS[t].nome}`;
    focoPend = `t:${id}:${t}`;
    salvar();
  }

  function moverPara(id, alvo) {
    const p = painel();
    const i = idx(p, id);
    const j = Math.max(0, Math.min(p.widgets.length - 1, alvo));
    if (i < 0 || i === j) return;
    const [w] = p.widgets.splice(i, 1);
    p.widgets.splice(j, 0, w);
    aviso = `Widget ${TIPOS[w.tipo].nome} movido para a posição ${j + 1} de ${p.widgets.length}`;
    focoPend = `h:${id}`;
    salvar();
  }

  // ---------- Arrastar (mouse e toque) ----------
  const dentro = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  const filhos = a => [...a.grade.children].filter(c => c.classList.contains('ini-w'));

  function posicionar(a) {
    a.el.style.transform = 'none';
    const r = a.el.getBoundingClientRect();
    a.el.style.transform = `translate(${a.x - a.gx - r.left}px, ${a.y - a.gy - r.top}px)`;
  }

  function verificarTroca(a) {
    const outros = filhos(a).filter(c => c !== a.el);
    if (a.bloqueio && !dentro(a.bloqueio.getBoundingClientRect(), a.x, a.y)) a.bloqueio = null;
    const alvo = outros.find(c => c !== a.bloqueio && dentro(c.getBoundingClientRect(), a.x, a.y));
    if (!alvo) return;
    const antes = new Map(outros.map(c => [c, c.getBoundingClientRect()]));
    const todos = filhos(a);
    // move o alvo (nunca o arrastado, para não perder o ponteiro)
    if (todos.indexOf(alvo) < todos.indexOf(a.el)) a.el.after(alvo); else a.el.before(alvo);
    a.bloqueio = alvo;
    posicionar(a);
    if (!reduzido()) antes.forEach((r0, c) => { const r1 = c.getBoundingClientRect(); deslizar(c, r0.left - r1.left, r0.top - r1.top); });
  }

  function rolar() {
    const a = arrastando;
    if (!a) return;
    const dy = a.y < 70 ? -14 : a.y > window.innerHeight - 70 ? 14 : 0;
    if (dy) { const y0 = window.scrollY; window.scrollBy(0, dy); if (window.scrollY !== y0) { posicionar(a); verificarTroca(a); } }
    a.raf = requestAnimationFrame(rolar);
  }

  function iniciarArraste(ev, alca) {
    if (arrastando || ev.button > 0) return;
    const el = alca.closest('.ini-w');
    if (!el) return;
    ev.preventDefault();
    const r = el.getBoundingClientRect();
    const a = arrastando = { el, alca, grade: el.parentElement, id: el.dataset.id, gx: ev.clientX - r.left, gy: ev.clientY - r.top, x: ev.clientX, y: ev.clientY, bloqueio: null, raf: 0 };
    try { alca.setPointerCapture(ev.pointerId); } catch (err) { /* sem captura */ }
    el.classList.add('arrastando');
    atual.raiz.classList.add('arrastando-ativo');
    const mover = e => { a.x = e.clientX; a.y = e.clientY; posicionar(a); verificarTroca(a); };
    const encerrar = cancelar => {
      cancelAnimationFrame(a.raf);
      alca.removeEventListener('pointermove', mover);
      alca.removeEventListener('pointerup', soltar);
      alca.removeEventListener('pointercancel', cancelado);
      atual.raiz.classList.remove('arrastando-ativo');
      const ids = filhos(a).map(c => c.dataset.id);
      arrastando = null;
      const p = painel();
      const por = new Map(p.widgets.map(w => [w.id, w]));
      const nova = ids.map(id => por.get(id)).filter(Boolean);
      if (!cancelar && nova.length === p.widgets.length && nova.some((w, i) => w !== p.widgets[i])) {
        p.widgets = nova;
        aviso = `Widget ${TIPOS[por.get(a.id).tipo].nome} movido para a posição ${ids.indexOf(a.id) + 1} de ${ids.length}`;
        focoPend = `h:${a.id}`;
        salvar();
      } else {
        focoPend = `h:${a.id}`;
        desenhar();
      }
    };
    const soltar = () => encerrar(false);
    const cancelado = () => encerrar(true);
    alca.addEventListener('pointermove', mover);
    alca.addEventListener('pointerup', soltar);
    alca.addEventListener('pointercancel', cancelado);
    posicionar(a);
    a.raf = requestAnimationFrame(rolar);
  }

  // ---------- Eventos ----------
  function clicar(ev) {
    const el = ev.target.closest('[data-acao]');
    if (!el || !atual.raiz.contains(el)) return;
    const acao = el.dataset.acao;
    const w = el.closest('.ini-w');
    const li = el.closest('.ini-row');
    const item = li && App.estado.itens.find(x => x.id === li.dataset.id);
    switch (acao) {
      case 'editar': editando = !editando; menuAberto = false; subTipos = false; focoPend = 'mais'; return desenhar();
      case 'menu': menuAberto = !menuAberto; subTipos = false; focoMenu = menuAberto; focoPend = menuAberto ? null : 'mais'; return desenhar();
      case 'menu-add': subTipos = true; focoMenu = true; return desenhar();
      case 'add': return adicionar(el.dataset.tipo);
      case 'semana': semanaOff += Number(el.dataset.d); diaSel = null; return desenhar();
      case 'semana-hoje': semanaOff = 0; diaSel = null; return desenhar();
      case 'dia': diaSel = el.dataset.dia; return desenhar();
      case 'toggle': return item && App.itens.concluir(item.id, !item.feito);
      case 'abrir': return item && App.abrirItem(item);
      case 'projeto': { const pr = App.estado.projetos.find(x => x.id === el.dataset.id); return pr && App.abrirProjeto(pr); }
      case 'tam': return w && tamanho(w.dataset.id, el.dataset.t);
      case 'remover': return w && remover(w.dataset.id);
      default:
    }
  }

  function teclar(ev) {
    const alca = ev.target.closest('.ini-alca');
    if (alca) {
      const id = alca.closest('.ini-w').dataset.id;
      const p = painel(), i = idx(p, id);
      const alvo = { ArrowLeft: i - 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowDown: i + 1, Home: 0, End: p.widgets.length - 1 }[ev.key];
      if (alvo !== undefined) { ev.preventDefault(); moverPara(id, alvo); }
      return;
    }
    if (ev.target.closest('.ini-menu')) {
      const itens = [...atual.conteudo.querySelectorAll('.ini-menu-i')];
      const i = itens.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown') { ev.preventDefault(); itens[(i + 1) % itens.length].focus(); return; }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); itens[(i - 1 + itens.length) % itens.length].focus(); return; }
    }
    if (ev.key === 'Escape' && menuAberto) {
      if (subTipos) { subTipos = false; focoMenu = true; } else { menuAberto = false; focoPend = 'mais'; }
      desenhar();
    }
  }

  function tick() {
    if (!atual || !atual.raiz.isConnected) { clearInterval(relogio); relogio = null; return; }
    if (hoje() !== diaRender) return desenhar();
    const agora = new Date();
    atual.conteudo.querySelectorAll('[data-relogio="hora"]').forEach(e => { e.textContent = horaTxt(agora); });
    atual.conteudo.querySelectorAll('[data-relogio="data"]').forEach(e => { e.textContent = dataTxt(agora); });
    atual.conteudo.querySelectorAll('[data-saudacao]').forEach(e => { e.textContent = saudacao(agora); });
  }

  document.addEventListener('click', ev => {
    if (!menuAberto || !atual || !atual.raiz.isConnected) return;
    if (ev.composedPath().some(n => n.classList && n.classList.contains('ini-add'))) return;
    menuAberto = false; subTipos = false;
    desenhar();
  });

  App.registrarVisao('inicio', {
    titulo: 'Início',
    render(el) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-inicio';
      raiz.innerHTML = '<div class="visually-hidden" role="status" aria-live="polite"></div><div data-conteudo></div>';
      el.append(raiz);
      atual = { raiz, conteudo: raiz.querySelector('[data-conteudo]'), status: raiz.querySelector('[role="status"]') };
      editando = false; menuAberto = false; subTipos = false; focoMenu = false; semanaOff = 0; diaSel = null; novoId = null; arrastando = null; aviso = ''; focoPend = null;
      raiz.addEventListener('click', clicar);
      raiz.addEventListener('keydown', teclar);
      raiz.addEventListener('pointerdown', ev => { const alca = ev.target.closest('.ini-alca'); if (alca) iniciarArraste(ev, alca); });
      desenhar();
      clearInterval(relogio);
      relogio = setInterval(tick, 1000);
    }
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
