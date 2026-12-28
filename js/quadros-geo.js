(function () {
  'use strict';

  const NORMAL = { cima: [0, -1], direita: [1, 0], baixo: [0, 1], esquerda: [-1, 0] };
  const PONTA = 11, MEIA_PONTA = 5.5, FOLGA = 3;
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
    const bx = p.x + p.nx * PONTA, by = p.y + p.ny * PONTA, tx = p.ny * MEIA_PONTA, ty = p.nx * MEIA_PONTA;
    return `M${n1(p.x)} ${n1(p.y)}L${n1(bx + tx)} ${n1(by + ty)}L${n1(bx - tx)} ${n1(by - ty)}Z`;
  }
  function curva(p, q, pontas) {
    const recuo = (r, tem) => (tem ? { x: r.x + r.nx * (PONTA - 2), y: r.y + r.ny * (PONTA - 2) } : r);
    const a = recuo(p, pontas === 'ambas'), b = recuo(q, pontas !== 'nenhuma');
    const k = limitar(Math.hypot(b.x - a.x, b.y - a.y) * .4, 24, 160);
    const c1 = { x: a.x + p.nx * k, y: a.y + p.ny * k }, c2 = { x: b.x + q.nx * k, y: b.y + q.ny * k };
    const xs = [p.x, q.x, c1.x, c2.x], ys = [p.y, q.y, c1.y, c2.y];
    return {
      d: `M${n1(a.x)} ${n1(a.y)}C${n1(c1.x)} ${n1(c1.y)} ${n1(c2.x)} ${n1(c2.y)} ${n1(b.x)} ${n1(b.y)}`,
      cabecas: (pontas !== 'nenhuma' ? cabeca(q) : '') + (pontas === 'ambas' ? cabeca(p) : ''),
      meio: { x: (a.x + 3 * c1.x + 3 * c2.x + b.x) / 8, y: (a.y + 3 * c1.y + 3 * c2.y + b.y) / 8 },
      caixa: { x: Math.min(...xs), y: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
    };
  }
  function seta(s, a, b, desvio) {
    const auto = ladosEntre(a, b);
    return curva(ponto(a, s.ladoDe || auto[0], desvio), ponto(b, s.ladoPara || auto[1], desvio), s.pontas);
  }
  function setaSolta(a, lado, fim) {
    const alvo = { x: fim.x, y: fim.y, w: 0, h: 0 }, auto = ladosEntre(a, alvo), [nx, ny] = NORMAL[auto[1]];
    return curva(ponto(a, lado || auto[0]), { ...fim, nx, ny }, 'fim');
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

  App.quadrosGeo = { limitar, ladosEntre, seta, setaSolta, caixa, enquadrar, contem, MINI, vistaDaMiniatura, miniatura };
})();
