(function () {
  'use strict';
  const DISPARO = 96, INICIO = 14, TETO = 150;
  const calmo = () => App.u.reduzMovimento();
  const token = (nome, padrao) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || padrao;
  const ms = v => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000);

  const tempo = nome => ms(token(nome, '200ms'));
  const px = nome => parseFloat(token(nome, '12px'));
  const mover = (el, quadros, dur = '--dur') => el.animate(quadros, { duration: tempo(dur), easing: token('--ease', 'ease-out') });

  const ID = 'assenta';
  const fotos = new WeakMap(), limpezas = new WeakMap(), valores = new WeakMap();
  const chaveDe = el => el.dataset.mov || el.dataset.id || el;
  const aVista = r => r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  function fotografar(raiz, seletor) {
    const foto = new Map();
    raiz.querySelectorAll(seletor).forEach((el, i) => foto.set(chaveDe(el), { i, r: el.getBoundingClientRect() }));
    fotos.set(raiz, foto);
    requestAnimationFrame(() => fotos.delete(raiz));
    return foto;
  }
  function emOrdem(lista) {
    const melhor = lista.map(() => 1), antes = lista.map(() => -1);
    let fim = lista.length ? 0 : -1;
    lista.forEach((x, i) => {
      for (let k = 0; k < i; k++) if (lista[k].de.i < x.de.i && melhor[k] + 1 > melhor[i]) { melhor[i] = melhor[k] + 1; antes[i] = k; }
      if (melhor[i] > melhor[fim]) fim = i;
    });
    const dentro = new Set();
    for (; fim >= 0; fim = antes[fim]) dentro.add(lista[fim]);
    return dentro;
  }
  function assentar(raiz, seletor, redesenhar, vale = true) {
    if (!vale || calmo() || document.hidden || !raiz.isConnected || raiz.querySelectorAll(seletor).length > TETO) return redesenhar();
    const foto = fotos.get(raiz) || fotografar(raiz, seletor);
    redesenhar();
    if (!foto.size || !raiz.isConnected) return undefined;
    raiz.classList.add('assenta');
    clearTimeout(limpezas.get(raiz));
    limpezas.set(raiz, setTimeout(() => raiz.classList.remove('assenta'), tempo('--dur')));
    const els = [...raiz.querySelectorAll(seletor)];
    els.forEach(el => el.getAnimations().forEach(a => { if (a.id === ID) a.cancel(); }));
    const lidos = els.map(el => ({ el, r: el.getBoundingClientRect(), de: foto.get(chaveDe(el)) })).filter(x => aVista(x.r) || (x.de && aVista(x.de.r)));
    const fixos = emOrdem(lidos.filter(x => x.de)), porEl = new Map(lidos.map(x => [x.el, x]));
    for (const x of lidos) {
      const pai = porEl.get(x.el.parentElement && x.el.parentElement.closest(seletor));
      x.x = x.y = 0;
      if (!x.de && pai && pai.surge) continue;
      if (fixos.has(x)) { x.x = x.de.r.left - x.r.left; x.y = x.de.r.top - x.r.top; }
      x.surge = !fixos.has(x) || Math.abs(x.y) > innerHeight / 2;
      if (x.surge) x.x = x.y = 0;
      const dx = x.surge ? 0 : x.x - (pai ? pai.x : 0), dy = x.surge ? 0 : x.y - (pai ? pai.y : 0);
      if (x.surge ? x.el.getAnimations().length : Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      mover(x.el, x.surge ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }]).id = ID;
    }
    return undefined;
  }

  function valorAntes(dono, nome, valor) {
    if (!valores.has(dono)) valores.set(dono, new Map());
    const mapa = valores.get(dono), s = mapa.get(nome);
    if (!s) { mapa.set(nome, { v: valor, base: valor, aberto: false }); return valor; }
    if (!s.aberto) { s.base = s.v; s.aberto = true; requestAnimationFrame(() => { s.aberto = false; }); }
    s.v = valor;
    return s.base;
  }
  const deslizar = (el, x, y = 0) => { if (el && (x || y) && !calmo()) mover(el, [{ opacity: 0, transform: `translate(${Math.sign(x) * px('--esp-3')}px, ${Math.sign(y) * px('--esp-2')}px)` }, { opacity: 1, transform: 'none' }]); };
  const crescer = (el, razao) => { if (el && !calmo()) mover(el, [{ transform: `scaleX(${razao})` }, { transform: 'none' }], '--dur-folha').id = 'cresce'; };
  const tremer = el => {
    if (!el || calmo()) return;
    const d = px('--esp-1');
    mover(el, [0, -d, d, -d / 2, 0].map(v => ({ transform: `translateX(${v}px)` })), '--dur-folha').id = 'treme';
  };
  App.mov = { assentar, valorAntes, deslizar, crescer, tremer, tempo };

  let gesto = null, engolir = 0;
  const soltar = () => {
    if (!gesto) return;
    const g = gesto;
    gesto = null;
    if (!g.arrastando) return;
    engolir = Date.now();
    const concluir = g.dx > DISPARO && g.el.isConnected;
    g.el.classList.remove('arrasta', 'arrasta-ok');
    const volta = calmo() ? null : g.el.animate([{ transform: `translateX(${g.dx}px)` }, { transform: 'none' }], { duration: 260, easing: token('--mola', 'ease-out') });
    if (volta) volta.finished.then(() => g.visto.remove(), () => g.visto.remove()); else g.visto.remove();
    g.el.style.transform = '';
    if (concluir) g.el.querySelector('.check').click();
  };
  document.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'touch') return;
    const el = ev.target.closest('#view li.tarefa:not(.feita)');
    if (!el || ev.target.closest('.alca, .detalhes, input, textarea')) return;
    gesto = { el, x: ev.clientX, y: ev.clientY, id: ev.pointerId, dx: 0, arrastando: false };
  }, { passive: true });
  document.addEventListener('pointermove', ev => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const dx = ev.clientX - gesto.x, dy = ev.clientY - gesto.y;
    if (!gesto.arrastando) {
      if (Math.abs(dy) > INICIO) { gesto = null; return; }
      if (dx < INICIO || dx < Math.abs(dy) * 1.5) return;
      gesto.arrastando = true;
      gesto.el.querySelectorAll('.arrasta-visto').forEach(x => x.remove());
      gesto.el.classList.add('arrasta');
      gesto.visto = document.createElement('span');
      gesto.visto.className = 'arrasta-visto';
      gesto.visto.setAttribute('aria-hidden', 'true');
      gesto.visto.innerHTML = App.u.CHECK;
      gesto.el.append(gesto.visto);
    }
    gesto.dx = Math.max(0, dx < DISPARO ? dx : DISPARO + (dx - DISPARO) * .35);
    gesto.el.style.transform = `translateX(${gesto.dx}px)`;
    const passou = gesto.dx > DISPARO;
    if (passou && !gesto.passou && navigator.vibrate) navigator.vibrate(8);
    gesto.passou = passou;
    gesto.el.classList.toggle('arrasta-ok', passou);
  }, { passive: true });
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', () => { if (gesto) gesto.dx = 0; soltar(); });
  document.addEventListener('click', ev => {
    if (ev.isTrusted && Date.now() - engolir < 400 && ev.target.closest('li.tarefa')) { ev.preventDefault(); ev.stopPropagation(); }
  }, true);
})();
