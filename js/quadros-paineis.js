(function () {
  'use strict';
  const { icone, T, norm } = App.u;
  const K = App.quadroNucleo, A = App.quadros, G = App.quadrosGeo, traco = K.traco;

  Object.assign(App.I18N.en, {
    'Buscar nos cards': 'Search the cards', 'Resultado anterior': 'Previous result', 'Próximo resultado': 'Next result', 'Fechar busca': 'Close search', '{i} de {n}': '{i} of {n}', 'Nada encontrado': 'Nothing found',
    'Mapa do quadro. Toque num ponto para ir até lá, ou use as teclas de seta.': 'Board map. Tap a spot to go there, or use the arrow keys.',
    'Controles da apresentação': 'Presentation controls', 'Card anterior': 'Previous card', 'Próximo card': 'Next card', 'Encerrar': 'End', 'Encerrar apresentação': 'End presentation', 'Não há card para apresentar.': 'There is no card to present.', '{i} de {n}: {nome}': '{i} of {n}: {nome}'
  });

  const SETA_ANTES = traco('<path d="M12.5 4.5 7 10l5.5 5.5"/>'), SETA_DEPOIS = traco('<path d="M7.5 4.5 13 10l-5.5 5.5"/>');
  const botao = (chave, rotulo, ico) => `<button type="button" class="botao-icone" data-qp="${chave}" aria-label="${T(rotulo)}" title="${T(rotulo)}">${ico}</button>`;
  const criar = (classe, html, attrs = {}) => {
    const el = document.createElement('div');
    el.className = classe;
    el.innerHTML = html;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.hidden = true;
    K.b.area.append(el);
    return el;
  };

  let mapa = null, busca = null, palestra = null;

  K.mapaLigado = () => K.quadro().mapa ?? K.tela.mapa ?? !App.u.movel();
  K.alternarMapa = () => { A.atualizar(K.b.id, { mapa: !K.mapaLigado() }); App.salvarAgora(); desenharMapa(); };
  function desenharMapa() {
    if (!mapa || !K.b) return;
    clearTimeout(mapa.timer);
    mapa.timer = 0;
    mapa.el.hidden = !K.mapaLigado() || !K.b.cards.length;
    if (mapa.el.hidden) return;
    const mover = K.b.cards.map(c => [c.x, c.y, c.w, c.h, c.cor].join()).join(';') + '|' + K.b.setas.length;
    if (mover !== mapa.sig) {
      mapa.sig = mover;
      mapa.area = G.caixa(K.b.cards);
      mapa.v = G.vistaDaMiniatura(K.b.cards);
      mapa.desenho.innerHTML = G.miniatura(K.b.cards, K.b.setas);
    }
    const W = mapa.el.clientWidth, H = mapa.el.clientHeight, k = Math.min(W / G.MINI.L, H / G.MINI.A);
    Object.assign(mapa, { k, W, H, ox: (W - G.MINI.L * k) / 2, oy: (H - G.MINI.A * k) / 2 });
    lugarNoMapa();
  }
  function lugarNoMapa() {
    if (!mapa || mapa.el.hidden || !mapa.v) return;
    const { vista, rect } = K.b, { v, k, ox, oy, W, H, janela } = mapa;
    const vis = { x: -vista.x / vista.z, y: -vista.y / vista.z, w: rect.width / vista.z, h: rect.height / vista.z };
    const m = mapa.fixa || G.enquadrar(G.caixa([mapa.area, vis]), G.MINI.L, G.MINI.A, 8, .5, .00001), s = m.z / v.z;
    mapa.m = m;
    mapa.desenho.style.transform = `translate(${ox * (1 - s) + k * (m.x - v.x * s)}px, ${oy * (1 - s) + k * (m.y - v.y * s)}px) scale(${s})`;
    const eixo = (ini, tam, desl, borda, total) => { const a = (ini * m.z + desl) * k + borda, z = G.limitar(a + tam * m.z * k, 4, total); const c = G.limitar(a, 0, z - 4); return [c, z - c]; };
    const [x, w] = eixo(vis.x, vis.w, m.x, ox, W), [y, h] = eixo(vis.y, vis.h, m.y, oy, H);
    janela.style.transform = `translate(${x}px, ${y}px)`;
    janela.style.width = w + 'px';
    janela.style.height = h + 'px';
  }
  function irPeloMapa(ev) {
    const r = mapa.el.getBoundingClientRect(), { m, k, ox, oy, el } = mapa, { rect, vista } = K.b;
    const x = ((ev.clientX - r.left - el.clientLeft - ox) / k - m.x) / m.z, y = ((ev.clientY - r.top - el.clientTop - oy) / k - m.y) / m.z;
    K.irPara({ z: vista.z, x: rect.width / 2 - x * vista.z, y: rect.height / 2 - y * vista.z }, true);
  }
  function montarMapa() {
    const el = criar('qd-mapinha qd-mapa', '<div></div><span class="qd-mapinha-vista"></span>', { tabindex: '0', role: 'group', 'aria-label': App.t('Mapa do quadro. Toque num ponto para ir até lá, ou use as teclas de seta.') });
    mapa = { el, desenho: el.firstChild, janela: el.lastChild, sig: '', v: null, m: null, fixa: null, area: null, k: 1, ox: 0, oy: 0, W: 0, H: 0, timer: 0 };
    let ativo = null;
    el.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); ativo = ev.pointerId; try { el.setPointerCapture(ativo); } catch (err) {} mapa.fixa = mapa.m; irPeloMapa(ev); });
    el.addEventListener('pointermove', ev => { if (ev.pointerId === ativo) irPeloMapa(ev); });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { ativo = null; if (mapa) { mapa.fixa = null; lugarNoMapa(); } });
    el.addEventListener('keydown', ev => {
      const p = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key], { vista, rect } = K.b;
      if (!p) return;
      ev.preventDefault();
      K.irPara({ ...vista, x: vista.x + p[0] * rect.width / 4, y: vista.y + p[1] * rect.height / 4 }, true);
    });
  }

  function textoDe(id) {
    const { b } = K, s = b.setaPorId.get(id);
    if (s) return s.rotulo;
    const c = b.porId.get(id), a = K.alvoDe(c);
    if (!a) return c.texto + '\n' + c.url;
    return a.situacao === 'vivo' ? [a.nome, a.x.texto, a.x.notas, a.x.descricao].filter(x => typeof x === 'string').join('\n') : K.nomeDe(id);
  }
  function procurar(ir) {
    const { b } = K, q = norm(busca.campo.value.trim()), atual = busca.lista[busca.i];
    busca.lista = q ? K.ordem().filter(id => norm(textoDe(id)).includes(q)) : [];
    b.achados = q ? new Set(busca.lista) : null;
    const i = busca.lista.indexOf(atual);
    busca.i = i < 0 ? 0 : i;
    for (const [id, no] of b.nosC) K.marcarCard(id, no.el);
    contar();
    if (ir && busca.lista.length) irAoAchado(busca.i);
  }
  function contar() {
    const n = busca.lista.length;
    busca.conta.textContent = !busca.campo.value.trim() ? '' : n ? App.t('{i} de {n}', { i: busca.i + 1, n }) : App.t('Nada encontrado');
    busca.el.querySelectorAll('[data-qp=antes], [data-qp=depois]').forEach(x => { x.disabled = n < 2; });
  }
  function irAoAchado(i) {
    const { b } = K, n = busca.lista.length;
    if (!n) return;
    busca.i = (i + n) % n;
    const id = busca.lista[busca.i], z = Math.max(b.vista.z, .9);
    K.selecionar([id]);
    const m = b.porId.has(id) ? null : K.curvaDe(b.setaPorId.get(id)).meio, r = m ? { x: m.x, y: m.y, w: 0, h: 0 } : K.geo(id), alto = b.toque ? .3 : .45;
    K.irPara({ z, x: b.rect.width / 2 - (r.x + r.w / 2) * z, y: Math.max(84, b.rect.height * alto - r.h * z / 2) - r.y * z });
    contar();
  }
  K.abrirBusca = () => {
    if (!busca || K.b.apresenta) return;
    K.guardarPassos();
    K.terminarEdicao();
    if (K.b.ligando) K.pararLigar();
    K.modoSelecao(false);
    busca.el.hidden = false;
    K.b.raiz.classList.add('qd-buscando');
    busca.campo.focus({ preventScroll: true });
    busca.campo.select();
    procurar(false);
  };
  function fecharBusca() {
    if (busca.el.hidden) return;
    const id = busca.lista[busca.i];
    busca.el.hidden = true;
    busca.lista = [];
    K.b.achados = null;
    K.b.raiz.classList.remove('qd-buscando');
    for (const [k, no] of K.b.nosC) K.marcarCard(k, no.el);
    if (id && K.b.sel.has(id)) K.selecionar([id], true); else K.b.palco.focus({ preventScroll: true });
  }
  function montarBusca() {
    const el = criar('qd-busca', `<span class="qd-busca-ic" aria-hidden="true">${icone('search')}</span><input type="text" enterkeyhint="search" autocomplete="off" maxlength="200" placeholder="${T('Buscar nos cards')}" aria-label="${T('Buscar nos cards')}"><span class="qd-busca-conta" role="status"></span>${botao('antes', 'Resultado anterior', SETA_ANTES)}${botao('depois', 'Próximo resultado', SETA_DEPOIS)}${botao('fechar', 'Fechar busca', icone('x'))}`, { role: 'search' });
    busca = { el, campo: el.querySelector('input'), conta: el.querySelector('[role=status]'), lista: [], i: 0, timer: 0 };
    busca.campo.addEventListener('input', () => { clearTimeout(busca.timer); busca.timer = setTimeout(() => { if (K.b && !busca.el.hidden) { busca.lista = []; procurar(true); } }, 150); });
    el.addEventListener('keydown', ev => {
      if (ev.isComposing) return;
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fecharBusca(); }
      else if (ev.key === 'Enter' && ev.target === busca.campo) { ev.preventDefault(); irAoAchado(busca.i + (ev.shiftKey ? -1 : 1)); }
    });
    el.addEventListener('click', ev => {
      const x = ev.target.closest('[data-qp]');
      if (x) ({ antes: () => irAoAchado(busca.i - 1), depois: () => irAoAchado(busca.i + 1), fechar: fecharBusca })[x.dataset.qp]();
    });
  }

  K.sequencia = () => {
    const { b } = K, soltos = b.cards.filter(c => c.t !== 'grupo'), base = (soltos.length ? soltos : b.cards).slice().sort((p, q) => p.y - q.y || p.x - q.x), pos = new Map(base.map((c, i) => [c.id, i]));
    const sai = new Map(), chega = new Set(), vistos = new Set(), saida = [];
    for (const s of b.setas) if (pos.has(s.de) && pos.has(s.para)) { chega.add(s.para); if (!sai.has(s.de)) sai.set(s.de, []); sai.get(s.de).push(s.para); }
    const visitar = raiz => {
      const pilha = [raiz];
      while (pilha.length) {
        const id = pilha.pop();
        if (vistos.has(id)) continue;
        vistos.add(id);
        saida.push(id);
        pilha.push(...(sai.get(id) || []).slice().sort((p, q) => pos.get(q) - pos.get(p)));
      }
    };
    base.filter(c => !chega.has(c.id)).forEach(c => visitar(c.id));
    base.forEach(c => visitar(c.id));
    return saida;
  };
  function mostrarSlide(i, seco) {
    const { b } = K, p = b.apresenta, n = p.lista.length;
    p.i = Math.min(n - 1, Math.max(0, i));
    p.id = p.lista[p.i];
    b.parada = p.id;
    for (const [id, no] of b.nosC) K.marcarCard(id, no.el);
    K.irPara(G.enquadrar(K.geo(p.id), b.rect.width, b.rect.height - palestra.el.offsetHeight, App.u.movel() ? 20 : 96, 2, .2), seco);
    palestra.conta.textContent = App.t('{i} de {n}', { i: p.i + 1, n });
    palestra.antes.setAttribute('aria-disabled', String(!p.i));
    palestra.depois.setAttribute('aria-disabled', String(p.i === n - 1));
    if (!seco) K.anunciar('{i} de {n}: {nome}', { i: p.i + 1, n, nome: K.nomeDe(p.id) });
  }
  const medirPalco = () => { K.b.rect = K.b.palco.getBoundingClientRect(); };
  K.apresentar = () => {
    const { b } = K, lista = K.sequencia();
    if (b.apresenta) return;
    if (!lista.length) { App.toast(App.t('Não há card para apresentar.')); return; }
    const escolhido = K.cardsSel()[0];
    K.guardarPassos();
    K.terminarEdicao();
    fecharBusca();
    if (b.ligando) K.pararLigar();
    K.modoSelecao(false);
    K.selecionar([]);
    b.apresenta = { lista, i: 0, id: null, antes: { ...b.vista } };
    b.raiz.classList.add('qd-apresenta');
    palestra.el.hidden = false;
    medirPalco();
    mostrarSlide(Math.max(0, lista.indexOf(escolhido)));
    palestra.depois.focus({ preventScroll: true });
    if (!App.u.movel() && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => { if (!K.b || !K.b.apresenta) return document.exitFullscreen(); }).catch(() => {});
  };
  K.apresentarCard = id => { const i = K.b.apresenta.lista.indexOf(id); if (i >= 0) mostrarSlide(i); };
  function pararApresentacao(semVolta) {
    const { b } = K, p = b && b.apresenta;
    if (!p) return;
    b.apresenta = null;
    palestra.el.hidden = true;
    b.raiz.classList.remove('qd-apresenta');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (semVolta) return;
    medirPalco();
    for (const [id, no] of b.nosC) K.marcarCard(id, no.el);
    K.irPara(p.antes, true);
    if (p.id && b.porId.has(p.id)) K.irParaNo(p.id); else b.palco.focus({ preventScroll: true });
  }
  K.teclarApresentacao = (ev, feito) => {
    const { i, lista } = K.b.apresenta, noBotao = document.activeElement.closest('button') && [' ', 'Enter'].includes(ev.key);
    if (ev.key === 'Tab' || ev.ctrlKey || ev.metaKey || ev.altKey || noBotao) return;
    if (ev.key.length > 1 && !/^(Arrow|Page|Home|End|Esc|Enter)/.test(ev.key)) return;
    feito();
    if (ev.key === 'Escape') pararApresentacao();
    else if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(ev.key)) mostrarSlide(i + 1);
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(ev.key)) mostrarSlide(i - 1);
    else if (ev.key === 'Home') mostrarSlide(0);
    else if (ev.key === 'End') mostrarSlide(lista.length - 1);
  };
  function montarPalestra() {
    const el = criar('qd-palestra', `${botao('antes', 'Card anterior', SETA_ANTES)}<span class="qd-palestra-conta"></span>${botao('depois', 'Próximo card', SETA_DEPOIS)}<button type="button" class="link forte" data-qp="sair" aria-label="${T('Encerrar apresentação')}">${T('Encerrar')}</button>`, { role: 'group', 'aria-label': App.t('Controles da apresentação') });
    const s = x => el.querySelector(`[data-qp=${x}]`);
    palestra = { el, antes: s('antes'), depois: s('depois'), conta: el.querySelector('.qd-palestra-conta') };
    el.addEventListener('click', ev => {
      const x = ev.target.closest('[data-qp]');
      if (!x || !K.b.apresenta) return;
      if (x.dataset.qp === 'sair') pararApresentacao(); else mostrarSlide(K.b.apresenta.i + (x.dataset.qp === 'antes' ? -1 : 1));
    });
    let cheia = false;
    K.b.ouvir(document, 'fullscreenchange', () => { const era = cheia; cheia = !!document.fullscreenElement; if (era && !cheia) pararApresentacao(); });
  }

  K.ganchos.montou.push(() => { montarMapa(); montarBusca(); montarPalestra(); });
  K.ganchos.pintou.push(() => {
    const { b } = K;
    if (mapa.sig) { if (!mapa.timer) mapa.timer = setTimeout(desenharMapa, 180); } else desenharMapa();
    if (!busca.el.hidden) procurar(false);
    if (!b.apresenta) return;
    const lista = K.sequencia(), i = lista.indexOf(b.apresenta.id);
    if (!lista.length) { b.apresenta.id = null; pararApresentacao(); return; }
    b.apresenta.lista = lista;
    if (i < 0) mostrarSlide(b.apresenta.i); else if (i !== b.apresenta.i) mostrarSlide(i, true);
  });
  K.ganchos.vista.push(lugarNoMapa);
  K.ganchos.mediu.push(() => { desenharMapa(); if (K.b.apresenta) mostrarSlide(K.b.apresenta.i, true); });
  K.ganchos.sair.push(() => { pararApresentacao(true); clearTimeout(mapa.timer); clearTimeout(busca.timer); mapa = busca = palestra = null; });
})();
