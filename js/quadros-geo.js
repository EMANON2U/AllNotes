(function () {
  'use strict';

  const NORMAL = { cima: [0, -1], direita: [1, 0], baixo: [0, 1], esquerda: [-1, 0] };
  const PONTA = 11, MEIA_PONTA = 5.5, FOLGA = 3, TOCO = 24;
  const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

  function ladosEntre(a, b) {
    const dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2;
    const vaoX = Math.abs(dx) - (a.w + b.w) / 2, vaoY = Math.abs(dy) - (a.h + b.h) / 2;
    if (vaoX >= vaoY) return dx >= 0 ? ['direita', 'esquerda'] : ['esquerda', 'direita'];
    return dy >= 0 ? ['baixo', 'cima'] : ['cima', 'baixo'];
  }
  function ponto(r, lado, desvio = 0) {
    const [nx, ny] = NORMAL[lado];
    return { x: r.x + r.w / 2 + nx * (r.w / 2 + FOLGA) + Math.abs(ny) * desvio, y: r.y + r.h / 2 + ny * (r.h / 2 + FOLGA) + Math.abs(nx) * desvio, nx, ny };
  }
  const n1 = v => Math.round(v * 10) / 10;
  function cabeca(p) {
    const bx = p.x + p.nx * PONTA, by = p.y + p.ny * PONTA, tx = -p.ny * MEIA_PONTA, ty = p.nx * MEIA_PONTA;
    return `M${n1(p.x)} ${n1(p.y)}L${n1(bx + tx)} ${n1(by + ty)}L${n1(bx - tx)} ${n1(by - ty)}Z`;
  }
  const recuo = (r, tem) => (tem ? { x: r.x + r.nx * (PONTA - 2), y: r.y + r.ny * (PONTA - 2) } : r);
  const cabecasDe = (p, q, pontas) => (pontas !== 'nenhuma' ? cabeca(q) : '') + (pontas === 'ambas' ? cabeca(p) : '');
  const limites = pts => { const xs = pts.map(k => k.x), ys = pts.map(k => k.y); return { x: Math.min(...xs), y: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }; };
  function curva(p, q, pontas) {
    const a = recuo(p, pontas === 'ambas'), b = recuo(q, pontas !== 'nenhuma');
    const k = limitar(Math.hypot(b.x - a.x, b.y - a.y) * .4, 24, 160);
    const c1 = { x: a.x + p.nx * k, y: a.y + p.ny * k }, c2 = { x: b.x + q.nx * k, y: b.y + q.ny * k };
    return {
      d: `M${n1(a.x)} ${n1(a.y)}C${n1(c1.x)} ${n1(c1.y)} ${n1(c2.x)} ${n1(c2.y)} ${n1(b.x)} ${n1(b.y)}`,
      cabecas: cabecasDe(p, q, pontas),
      meio: { x: (a.x + 3 * c1.x + 3 * c2.x + b.x) / 8, y: (a.y + 3 * c1.y + 3 * c2.y + b.y) / 8 },
      caixa: limites([p, q, c1, c2])
    };
  }
  function reta(p, q, pontas) {
    const d = Math.hypot(q.x - p.x, q.y - p.y), ux = d ? (q.x - p.x) / d : p.nx, uy = d ? (q.y - p.y) / d : p.ny;
    const ini = { ...p, nx: ux, ny: uy }, fim = { ...q, nx: -ux, ny: -uy }, a = recuo(ini, pontas === 'ambas'), b = recuo(fim, pontas !== 'nenhuma');
    return { d: `M${n1(a.x)} ${n1(a.y)}L${n1(b.x)} ${n1(b.y)}`, cabecas: cabecasDe(ini, fim, pontas), meio: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, caixa: limites([p, q]) };
  }
  function cantos(p, q, desvio) {
    const s1 = { x: p.x + p.nx * TOCO, y: p.y + p.ny * TOCO }, s2 = { x: q.x + q.nx * TOCO, y: q.y + q.ny * TOCO };
    if (p.nx && q.nx) {
      const mesmo = p.nx === q.nx;
      if (mesmo || (q.x - p.x) * p.nx >= 2 * TOCO) {
        const x = (mesmo ? (p.nx > 0 ? Math.max(s1.x, s2.x) : Math.min(s1.x, s2.x)) : (p.x + q.x) / 2) + desvio;
        return [{ x, y: p.y }, { x, y: q.y }];
      }
      const y = (p.y + q.y) / 2 + desvio;
      return [s1, { x: s1.x, y }, { x: s2.x, y }, s2];
    }
    if (p.ny && q.ny) {
      const mesmo = p.ny === q.ny;
      if (mesmo || (q.y - p.y) * p.ny >= 2 * TOCO) {
        const y = (mesmo ? (p.ny > 0 ? Math.max(s1.y, s2.y) : Math.min(s1.y, s2.y)) : (p.y + q.y) / 2) + desvio;
        return [{ x: p.x, y }, { x: q.x, y }];
      }
      const x = (p.x + q.x) / 2 + desvio;
      return [s1, { x, y: s1.y }, { x, y: s2.y }, s2];
    }
    if (p.nx) return (q.x - p.x) * p.nx >= TOCO && (p.y - q.y) * q.ny >= TOCO ? [{ x: q.x, y: p.y }] : [s1, { x: s1.x, y: s2.y }, s2];
    return (q.y - p.y) * p.ny >= TOCO && (p.x - q.x) * q.nx >= TOCO ? [{ x: p.x, y: q.y }] : [s1, { x: s2.x, y: s1.y }, s2];
  }
  function angulo(p, q, pontas, desvio) {
    const a = recuo(p, pontas === 'ambas'), b = recuo(q, pontas !== 'nenhuma'), pts = [a, ...cantos(p, q, desvio), b];
    const partes = pts.slice(1).map((k, i) => Math.hypot(k.x - pts[i].x, k.y - pts[i].y));
    let resta = partes.reduce((s, v) => s + v, 0) / 2, i = 0;
    while (i < partes.length - 1 && resta > partes[i]) resta -= partes[i++];
    const t = partes[i] ? resta / partes[i] : 0;
    return {
      d: 'M' + pts.map(k => `${n1(k.x)} ${n1(k.y)}`).join('L'),
      cabecas: cabecasDe(p, q, pontas),
      meio: { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t },
      caixa: limites([p, q, ...pts])
    };
  }
  const tracar = (p, q, pontas, forma, desvio = 0) => (forma === 'reta' ? reta(p, q, pontas) : forma === 'angulo' ? angulo(p, q, pontas, desvio) : curva(p, q, pontas));
  function seta(s, a, b, desvio, forma) {
    const auto = ladosEntre(a, b);
    return tracar(ponto(a, s.ladoDe || auto[0], desvio), ponto(b, s.ladoPara || auto[1], desvio), s.pontas, forma, desvio);
  }
  function setaSolta(a, lado, fim, forma) {
    const alvo = { x: fim.x, y: fim.y, w: 0, h: 0 }, auto = ladosEntre(a, alvo), [nx, ny] = NORMAL[auto[1]];
    return tracar(ponto(a, lado || auto[0]), { ...fim, nx, ny }, 'fim', forma);
  }
  function redimensionar(r0, dx, dy, { proporcao, centro, grade, minW, minH, max }) {
    if (grade) {
      dx = Math.round((r0.x + r0.w + dx) / grade) * grade - r0.x - r0.w;
      dy = Math.round((r0.y + r0.h + dy) / grade) * grade - r0.y - r0.h;
    }
    const f = centro ? 2 : 1;
    let w = r0.w + f * dx, h = r0.h + f * dy;
    if (proporcao) {
      const kx = w / r0.w, ky = h / r0.h, k = limitar(Math.abs(kx - 1) >= Math.abs(ky - 1) ? kx : ky, Math.max(minW / r0.w, minH / r0.h), Math.min(max / r0.w, max / r0.h));
      w = r0.w * k;
      h = r0.h * k;
    }
    w = Math.round(limitar(w, minW, max));
    h = Math.round(limitar(h, minH, max));
    return { x: centro ? Math.round(r0.x + (r0.w - w) / 2) : r0.x, y: centro ? Math.round(r0.y + (r0.h - h) / 2) : r0.y, w, h };
  }
  function caixa(lista) {
    if (!lista.length) return null;
    let x = Infinity, y = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const r of lista) { x = Math.min(x, r.x); y = Math.min(y, r.y); x2 = Math.max(x2, r.x + r.w); y2 = Math.max(y2, r.y + r.h); }
    return { x, y, w: x2 - x, h: y2 - y };
  }
  function enquadrar(r, largura, altura, margem, max, min) {
    const z = limitar(Math.min((largura - margem * 2) / r.w, (altura - margem * 2) / r.h), min, max);
    return { z, x: (largura - r.w * z) / 2 - r.x * z, y: (altura - r.h * z) / 2 - r.y * z };
  }
  const contem = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  const MINI = { L: 240, A: 120 };
  const vistaDaMiniatura = cards => enquadrar(caixa(cards), MINI.L, MINI.A, 14, .5, .0001);
  function miniatura(cards, setas) {
    const c = caixa(cards);
    if (!c) return '';
    const { L, A } = MINI, v = vistaDaMiniatura(cards), por = new Map(cards.map(x => [x.id, x]));
    const px = (x, y) => `${n1(x * v.z + v.x)} ${n1(y * v.z + v.y)}`, meio = r => px(r.x + r.w / 2, r.y + r.h / 2);
    const linhas = setas.map(s => `M${meio(por.get(s.de))}L${meio(por.get(s.para))}`).join('');
    const caixas = cards.map(r => `<rect x="${n1(r.x * v.z + v.x)}" y="${n1(r.y * v.z + v.y)}" width="${n1(Math.max(3, r.w * v.z))}" height="${n1(Math.max(2, r.h * v.z))}" rx="2"${r.t === 'grupo' ? ' class="qd-mapa-grupo"' : ''}${r.cor ? ` style="--c:${App.u.cv(r.cor)}"` : ''}/>`).join('');
    return `<svg viewBox="0 0 ${L} ${A}" aria-hidden="true"><path d="${linhas}"/>${caixas}</svg>`;
  }

  App.quadrosGeo = { limitar, ladosEntre, seta, setaSolta, redimensionar, caixa, enquadrar, contem, MINI, vistaDaMiniatura, miniatura };
})();
