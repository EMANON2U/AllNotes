(function () {
  'use strict';
  const cv = document.querySelector('canvas'), num = document.querySelector('.nf-num'), c = cv.getContext('2d');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const p = { x: -999, y: -999 };
  let w = 0, h = 0, pts = [], quadroAtual = 0, acento = '', ocre = '';

  function cores() {
    const s = getComputedStyle(document.documentElement);
    acento = s.getPropertyValue('--acento').trim();
    ocre = s.getPropertyValue('--a-gasto').trim();
  }

  function montar() {
    const d = Math.min(devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
    const area = num.getBoundingClientRect();
    const molde = document.createElement('canvas');
    molde.width = Math.ceil(w); molde.height = Math.ceil(h);
    const x = molde.getContext('2d'), estreito = w < 500;
    const letra = Math.min(w * (estreito ? .5 : .47), area.height * 1.25);
    x.font = `600 ${letra}px Geist, system-ui, sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const medida = x.measureText('404');
    x.fillText('404', w / 2, area.top + scrollY + area.height / 2 + medida.actualBoundingBoxAscent / 2);
    const pixels = x.getImageData(0, 0, molde.width, molde.height).data, g = estreito ? 7 : 11;
    pts = [];
    for (let j = 0; j < molde.height; j += g) for (let i = 0; i < molde.width; i += g) {
      if (pixels[(j * molde.width + i) * 4 + 3] > 128) pts.push({ hx: i, hy: j, x: calmo.matches ? i : Math.random() * w, y: calmo.matches ? j : Math.random() * h, vx: 0, vy: 0, r: g * (estreito ? .36 : .3), f: Math.random() * 6.3 });
    }
  }

  function desenhar(t) {
    c.clearRect(0, 0, w, h);
    for (const q of pts) {
      if (!calmo.matches) {
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d < 120) { const f = (1 - d / 120) * 3.4; q.vx += dx / d * f; q.vy += dy / d * f; }
        q.vx = (q.vx + (q.hx + Math.sin(t * .0012 + q.f) * 1.6 - q.x) * .03) * .84;
        q.vy = (q.vy + (q.hy + Math.cos(t * .001 + q.f) * 1.6 - q.y) * .03) * .84;
        q.x += q.vx; q.y += q.vy;
      }
      c.fillStyle = Math.abs(q.x - q.hx) + Math.abs(q.y - q.hy) > 14 ? ocre : acento;
      c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.3); c.fill();
    }
    quadroAtual = calmo.matches ? 0 : requestAnimationFrame(desenhar);
  }

  function reiniciar() {
    cancelAnimationFrame(quadroAtual);
    cores();
    montar();
    quadroAtual = requestAnimationFrame(desenhar);
  }

  const apontar = ev => { p.x = ev.clientX; p.y = ev.clientY; };
  const soltar = () => { p.x = p.y = -999; };
  addEventListener('pointermove', apontar);
  addEventListener('pointerdown', apontar);
  addEventListener('pointerup', ev => { if (ev.pointerType !== 'mouse') soltar(); });
  addEventListener('pointercancel', soltar);
  document.documentElement.addEventListener('pointerleave', soltar);
  new ResizeObserver(reiniciar).observe(document.body);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (window.aplicarTema) window.aplicarTema(); reiniciar(); });
  document.fonts.load('600 100px Geist').then(reiniciar, reiniciar);
})();
