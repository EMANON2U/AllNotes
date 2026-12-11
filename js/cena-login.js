(function () {
  'use strict';
  window.App = window.App || {};

  const CIFRA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const QUADRO = 1000 / 60;
  const MOLA = .032, ATRITO = .8;
  const acaso = (a, b) => a + Math.random() * (b - a);
  const glifo = () => Math.floor(Math.random() * CIFRA.length);
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };

  function rgb(txt) {
    const h = /^#([0-9a-f]{6})$/i.exec(txt);
    if (h) { const n = parseInt(h[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    const f = /rgba?\(([^)]+)\)/i.exec(txt);
    return f ? f[1].split(',').slice(0, 3).map(v => parseFloat(v) || 0) : [0, 0, 0];
  }

  function geometria(compacto) {
    const g = compacto
      ? { R: 56, e: 14, cartaoY: 88, tit: 19, item: 15.5, titY: 44, itemY: 86, passo: 34, ergue: 8, sobe: 30 }
      : { R: 76, e: 18, cartaoY: 132, tit: 22, item: 16.5, titY: 54, itemY: 106, passo: 40, ergue: 12, sobe: 42 };
    g.L = 360; g.pad = 28; g.raio = 22;
    g.cartaoH = g.itemY + g.passo * 2 + (compacto ? 34 : 42);
    g.H = g.cartaoY + g.cartaoH;
    g.cx = g.L / 2; g.cy = g.cartaoY - g.sobe; g.topo = g.cy - g.R;
    return g;
  }

  function amostrar(segs, n) {
    const total = segs.reduce((s, x) => s + x.len, 0), pts = [];
    let i = 0, base = 0;
    for (const sg of segs) {
      while (i < n && (i * total) / n < base + sg.len) { pts.push(sg.at(((i * total) / n - base) / sg.len)); i++; }
      base += sg.len;
    }
    return pts;
  }
  const reta = (x0, y0, x1, y1) => ({ len: Math.hypot(x1 - x0, y1 - y0), at: u => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u] });
  const arco = (cx, cy, r, a0) => ({ len: (Math.PI * r) / 2, at: u => [cx + r * Math.cos(a0 + (u * Math.PI) / 2), cy + r * Math.sin(a0 + (u * Math.PI) / 2)] });

  function pontosContorno(g, passo) {
    const { L: w, cartaoY: y, cartaoH: h, raio: r } = g, x = 0;
    const segs = [reta(x + r, y, x + w - r, y), arco(x + w - r, y + r, r, -Math.PI / 2), reta(x + w, y + r, x + w, y + h - r), arco(x + w - r, y + h - r, r, 0),
      reta(x + w - r, y + h, x + r, y + h), arco(x + r, y + h - r, r, Math.PI / 2), reta(x, y + h - r, x, y + r), arco(x + r, y + r, r, Math.PI)];
    return amostrar(segs, Math.round(segs.reduce((s, sg) => s + sg.len, 0) / passo));
  }

  function pontosArco(g, passo) {
    const pts = [], rin = g.R - g.e, perna = g.R - g.e / 2;
    for (let y = g.topo; y <= g.cartaoY + 4; y += passo) {
      for (let x = g.cx - g.R; x <= g.cx + g.R + .01; x += passo) {
        const dx = x - g.cx, dy = y - g.cy, d = Math.hypot(dx, dy);
        if (y <= g.cy ? d <= g.R && d >= rin : Math.abs(Math.abs(dx) - perna) <= g.e / 2) pts.push([x, y]);
      }
    }
    return pts;
  }

  function pontosPapel(g, passo) {
    const pts = [];
    for (let j = 0, y = g.cartaoY + passo; y < g.cartaoY + g.cartaoH - passo / 2; y += passo, j++) {
      for (let i = 0, x = passo; x < g.L - passo / 2; x += passo, i++) {
        const d = .34 * Math.pow(limitar((x / g.L) * .6 + ((y - g.cartaoY) / g.cartaoH) * .4, 0, 1), 2);
        if (BAYER[(j % 4) * 4 + (i % 4)] / 16 < d) pts.push([x, y]);
      }
    }
    return pts;
  }

  function pontosBalas(g) {
    const pts = [];
    for (let k = 0; k < 3; k++) {
      const cx = g.pad + 6, cy = g.cartaoY + g.itemY + g.passo * k - g.item * .34;
      for (let i = 0; i < 10; i++) pts.push([cx + Math.cos((i / 10) * Math.PI * 2) * 5.5, cy + Math.sin((i / 10) * Math.PI * 2) * 5.5]);
    }
    return pts;
  }

  function pontosEnvelope(g, n) {
    const y0 = g.cartaoY + 10, meio = g.cartaoY + g.cartaoH * .54;
    return amostrar([reta(10, y0, g.cx, meio), reta(g.cx, meio, g.L - 10, y0)], n);
  }

  function abrirPonto(g) {
    const px = g.cx - (g.R - g.e / 2), py = g.cartaoY + 4, t = -.4, c = Math.cos(t), s = Math.sin(t);
    return ([x, y]) => [px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c - g.ergue];
  }

  function criar(opc) {
    const { palco, foco, lado, ponteiro, textos } = opc;
    const evitar = opc.evitar || [];
    const reduz = !!opc.reduz;
    const luz = palco.querySelector('.ct-luz'), arte = palco.querySelector('.ct-arte');
    const ctx = arte && arte.getContext('2d'), ctxLuz = luz && luz.getContext('2d');
    if (!ctx || !ctxLuz) return null;

    const estilo = getComputedStyle(palco);
    const css = n => estilo.getPropertyValue(n).trim();
    const familia = estilo.fontFamily;
    const cores = {
      fg: css('--cip-fg'), fg2: css('--cip-fg2'), fg3: css('--cip-fg3'), traco: css('--cip-traco'), acento: css('--cip-acento'), cartao: css('--cip-cartao'),
      luz: ['--cip-fundo', '--cip-luz-1', '--cip-luz-2', '--cip-luz-3', '--cip-luz-4'].map(n => rgb(css(n)))
    };
    const GRUPOS = [{ cor: cores.traco, a: 1 }, { cor: cores.traco, a: .3 }, { cor: cores.fg3, a: .55 }, { cor: cores.traco, a: .75 }];

    const G = { compacto: geometria(true), largo: geometria(false) };
    const BASE = {};
    for (const k of Object.keys(G)) {
      const g = G[k];
      BASE[k] = { contorno: pontosContorno(g, 4.2), arco: pontosArco(g, 5), papel: pontosPapel(g, 5), balas: pontosBalas(g) };
    }
    const maior = papel => Math.max(BASE.compacto[papel].length, BASE.largo[papel].length);

    const linhas = [textos.titulo, ...textos.itens];
    const charsClaro = Array.from(new Set(linhas.join(''))).filter(c => c !== ' ').join('');

    let W = 0, H = 0, dpr = 1, g = G.largo, s = 1, ox = 0, oy = 0, compacto = false, atlas = null, classes = null, fontesAtlas = '';
    let centro = { x: 0, y: 0 }, raioNuvem = { x: 1, y: 1 }, exclui = [];
    let atual = 'disperso', raf = 0, ultimo = 0, vivoAte = 0, parado = false, qualidade = 1, amostras = 0, somaDt = 0;
    let cartaoA = 0, cartaoTA = 0;
    const par = { x: 0, y: 0, tx: 0, ty: 0 }, pont = { x: 0, y: 0, ativo: false };
    const particulas = [], slots = [];
    let listas = null;

    const nova = (papel, tipo, grupo, z) => {
      const p = { papel, tipo, grupo, z, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, hx: 0, hy: 0, fx: acaso(0, 6.3), fy: acaso(0, 6.3), a: 0, ta: 0, tam: 2, g: glifo(), cls: 'amb', pronto: 0, off: false, i: 0 };
      particulas.push(p);
      return p;
    };
    ['contorno', 'arco', 'papel', 'balas'].forEach(papel => {
      const n = maior(papel);
      for (let i = 0; i < n; i++) { const p = nova(papel, 0, papel === 'papel' ? 1 : 0, .35); p.i = i; p.n = n; }
    });
    linhas.forEach((txt, l) => Array.from(txt).forEach((ch, c, todos) => {
      const p = nova('slot', 2, -1, .35);
      Object.assign(p, { l, c, ch, len: todos.length, claro: false, alvoClaro: false, troca: 0, lx: 0, ly: 0, lw: 0, cifraX: 0, mexe: 0 });
      slots.push(p);
    }));

    function quantasNuvem() {
      const area = W * H;
      return Math.round(limitar(area / (compacto ? 700 : 1300), 220, 950));
    }
    let nuvemCriada = false;
    function criarNuvem() {
      const n = quantasNuvem();
      for (let i = 0; i < n; i++) {
        const r = Math.random();
        if (r < .34) { const p = nova('amb', 1, -1, acaso(.4, .9)); p.cls = 'amb'; }
        else if (r < .44) { const p = nova('amb', 1, -1, acaso(1.1, 1.6)); p.cls = 'amb2'; }
        else { const p = nova('amb', 0, Math.random() < .55 ? 2 : 3, acaso(.3, 1.6)); p.tam = acaso(1, 2.4); }
      }
      nuvemCriada = true;
    }

    function montarListas() {
      const ativos = particulas.filter(p => !p.off);
      listas = {
        pix: GRUPOS.map((_, gi) => ativos.filter(p => p.tipo === 0 && p.grupo === gi)),
        amb: ativos.filter(p => p.tipo === 1),
        slots: ativos.filter(p => p.tipo === 2),
        ativos
      };
      palco.dataset.particulas = String(ativos.length);
    }

    const fonte = (peso, px) => `${peso} ${px}px ${familia}`;
    function montarAtlas(titPx, itemPx) {
      const chave = [titPx, itemPx, dpr].join('|');
      if (atlas && chave === fontesAtlas) return;
      fontesAtlas = chave;
      classes = {
        titC: { peso: 500, px: titPx, cor: cores.fg, chars: charsClaro },
        titX: { peso: 500, px: Math.round(titPx * 1.7) / 2, cor: cores.acento, chars: CIFRA },
        itC: { peso: 400, px: itemPx, cor: cores.fg2, chars: charsClaro },
        itX: { peso: 400, px: Math.round(itemPx * 1.76) / 2, cor: cores.acento, chars: CIFRA },
        amb: { peso: 400, px: 11, cor: cores.fg3, chars: CIFRA },
        amb2: { peso: 400, px: 14, cor: cores.acento, chars: CIFRA }
      };
      const m = document.createElement('canvas').getContext('2d'), LARG = 1024, pos = [];
      let x = 0, y = 0, alto = 0;
      for (const id of Object.keys(classes)) {
        const c = classes[id], px = c.px * dpr;
        m.font = fonte(c.peso, px);
        const h = Math.ceil(px * 1.6) + 2, base = Math.ceil(px * 1.22) + 1;
        c.mapa = {};
        for (const ch of c.chars) {
          const adv = m.measureText(ch).width, w = Math.ceil(adv) + 4;
          if (x + w > LARG) { x = 0; y += alto; alto = 0; }
          c.mapa[ch] = { sx: x, sy: y, w, h, base, adv: adv / dpr };
          pos.push([c, ch, x, y]);
          x += w; alto = Math.max(alto, h);
        }
      }
      atlas = document.createElement('canvas');
      atlas.width = LARG; atlas.height = Math.max(1, y + alto);
      const a = atlas.getContext('2d');
      a.textBaseline = 'alphabetic';
      let atualC = null;
      for (const [c, ch, x0, y0] of pos) {
        if (c !== atualC) { a.font = fonte(c.peso, c.px * dpr); a.fillStyle = c.cor; atualC = c; }
        a.fillText(ch, x0 + 2, y0 + c.mapa[ch].base);
      }
    }

    const X = u => ox + u * s, Y = v => oy + v * s;
    const dentro = (x, y, r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

    function casa() {
      for (let k = 0; k < 24; k++) {
        const ang = Math.random() * Math.PI * 2, r = .5 + Math.abs(gauss()) * .62;
        const x = centro.x + Math.cos(ang) * r * raioNuvem.x, y = centro.y + Math.sin(ang) * r * raioNuvem.y;
        if (x < 6 || y < 6 || x > W - 6 || y > H - 6) continue;
        if (exclui.some(e => dentro(x, y, e))) continue;
        return [x, y];
      }
      return [acaso(6, Math.max(7, W - 6)), acaso(6, Math.max(7, H - 6))];
    }

    function medir() {
      const rp = palco.getBoundingClientRect();
      W = Math.max(1, rp.width); H = Math.max(1, rp.height);
      dpr = Math.min(window.devicePixelRatio || 1, qualidade < 1 ? 1 : 2);
      if (W * H * dpr * dpr > 3200000) dpr = Math.max(1, Math.sqrt(3200000 / (W * H)));
      arte.width = Math.round(W * dpr); arte.height = Math.round(H * dpr);
      const rf = foco ? foco.getBoundingClientRect() : rp;
      const fx = rf.left - rp.left, fy = rf.top - rp.top, fw = Math.max(1, rf.width), fh = Math.max(1, rf.height);
      compacto = fw < 560 || fh < 460;
      g = compacto ? G.compacto : G.largo;
      const alto = g.H - g.topo;
      s = Math.min((fw * .86) / g.L, (fh * .86) / alto, 1.6);
      ox = fx + (fw - g.L * s) / 2;
      oy = fy + (fh - alto * s) / 2 - g.topo * s;
      centro = { x: X(g.cx), y: Y(g.cartaoY + g.cartaoH * .2) };
      raioNuvem = { x: Math.max(g.L * s * .75, fw * .5), y: Math.max(alto * s * .7, fh * .5) };
      exclui = [{ x: X(-10), y: Y(g.cartaoY - 10), w: (g.L + 20) * s, h: (g.cartaoH + 20) * s }, { x: X(g.cx - g.R - 6), y: Y(g.topo - 6), w: (g.R * 2 + 12) * s, h: (g.R + 12) * s }];
      for (const [el, m] of [[lado, 40], ...evitar.map(el => [el, 12])]) {
        if (!el) continue;
        const rl = el.getBoundingClientRect();
        const r = { x: rl.left - rp.left - m, y: rl.top - rp.top - m, w: rl.width + m * 2, h: rl.height + m * 2 };
        if (r.x < W && r.y < H && r.x + r.w > 0 && r.y + r.h > 0) exclui.push(r);
      }
      if (!nuvemCriada) { criarNuvem(); montarListas(); }
      const titMax = (g.L - g.pad * 2) * s, itemMax = (g.L - g.pad * 2 - 22) * s;
      const m = document.createElement('canvas').getContext('2d');
      let titPx = g.tit * s, itemPx = g.item * s;
      m.font = fonte(500, titPx);
      titPx = Math.max(9, titPx * Math.min(1, titMax / Math.max(1, m.measureText(linhas[0]).width)));
      m.font = fonte(400, itemPx);
      const largItem = Math.max(...linhas.slice(1).map(t => m.measureText(t).width));
      itemPx = Math.max(8, itemPx * Math.min(1, itemMax / Math.max(1, largItem)));
      titPx = Math.round(titPx * 2) / 2; itemPx = Math.round(itemPx * 2) / 2;
      montarAtlas(titPx, itemPx);
      for (const p of slots) {
        const titulo = p.l === 0, px = titulo ? titPx : itemPx;
        m.font = fonte(titulo ? 500 : 400, px);
        const txt = linhas[p.l], x0 = X(titulo ? g.pad : g.pad + 22);
        p.lx = x0 + m.measureText(txt.slice(0, p.c)).width;
        p.lw = m.measureText(p.ch).width;
        const passoCifra = m.measureText(txt).width / Math.max(1, p.len);
        p.cifraX = x0 + passoCifra * (p.c + .5) - p.lx;
        p.ly = Y(g.cartaoY + (titulo ? g.titY : g.itemY + g.passo * (p.l - 1)));
        p.cls = titulo ? 'tit' : 'it';
      }
      for (const p of particulas) { const [hx, hy] = casa(); p.hx = hx; p.hy = hy; }
      pintarLuz();
    }

    function pintarLuz() {
      const c = 3, cols = Math.max(1, Math.ceil(W / c)), rows = Math.max(1, Math.ceil(H / c));
      luz.width = cols; luz.height = rows;
      const img = ctxLuz.createImageData(cols, rows), d = img.data, nv = cores.luz, top = nv.length - 1;
      const lx = centro.x / c, ly = Y(g.cartaoY - g.sobe * .2) / c, raio = (Math.max(g.L, g.H - g.topo) * s * 1.05) / c;
      for (let j = 0, k = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++, k += 4) {
          const dist = Math.hypot(i - lx, (j - ly) * 1.1) / raio;
          const v = Math.pow(limitar(1 - dist, 0, 1), 1.6) * top, b = Math.floor(v);
          const nivel = Math.min(top, b + ((v - b) > (BAYER[(j & 3) * 4 + (i & 3)] + .5) / 16 ? 1 : 0));
          const cor = nv[nivel];
          d[k] = cor[0]; d[k + 1] = cor[1]; d[k + 2] = cor[2]; d[k + 3] = 255;
        }
      }
      ctxLuz.putImageData(img, 0, 0);
    }

    function alvos(agora) {
      const base = BASE[compacto ? 'compacto' : 'largo'];
      const abre = abrirPonto(g);
      const env = pontosEnvelope(g, maior('arco'));
      const forma = atual !== 'disperso';
      cartaoTA = forma ? 1 : 0;
      for (const p of particulas) {
        if (p.tipo === 1 || p.papel === 'amb') { p.tx = p.hx; p.ty = p.hy; p.ta = 1; continue; }
        let pt = null, ta = 1;
        if (!forma) { pt = [p.hx, p.hy]; ta = p.tipo === 2 ? .45 : .5; }
        else if (p.papel === 'slot') {
          if (atual === 'enviado') { pt = [p.hx, p.hy]; ta = .4; } else pt = [p.lx, p.ly];
        } else if (p.papel === 'balas' && atual === 'enviado') { pt = [p.hx, p.hy]; ta = .5; }
        else {
          const lista = p.papel === 'arco' && atual === 'enviado' ? env : base[p.papel];
          let u = lista[Math.floor((p.i * lista.length) / p.n)];
          if (p.papel === 'arco' && atual === 'aberto') u = abre(u);
          pt = [X(u[0]), Y(u[1])];
          if (p.papel === 'papel' && atual === 'enviado') ta = .6;
        }
        p.tx = pt[0]; p.ty = pt[1]; p.ta = ta;
        if (p.tipo === 2) {
          const claro = forma && atual === 'aberto';
          if (claro !== p.alvoClaro || p.claro !== claro) {
            p.alvoClaro = claro;
            p.troca = agora + (claro ? 260 + (p.c / Math.max(1, p.len)) * 720 + acaso(0, 220) : acaso(0, 260));
          }
        }
      }
    }

    function escalonar(agora, de) {
      for (const p of particulas) {
        if (p.tipo === 1 || p.papel === 'amb') continue;
        if (de === 'disperso') {
          const ordem = { contorno: 0, papel: 160, arco: 260, balas: 420, slot: 480 }[p.papel] || 0;
          p.pronto = agora + ordem + (p.papel === 'contorno' ? (p.i / p.n) * 520 : p.papel === 'slot' ? p.c * 14 + acaso(0, 160) : acaso(0, 560));
        } else p.pronto = agora + (p.papel === 'arco' ? acaso(0, 140) : acaso(0, 220));
      }
    }

    function estado(nome) {
      if (parado) return;
      if (nome === 'entrada') nome = 'trancado';
      const de = atual, agora = performance.now();
      atual = nome;
      palco.dataset.cena = nome;
      alvos(agora);
      if (reduz) { estatico(); return; }
      escalonar(agora, de);
      if (nome === 'aberto' && de !== 'aberto') {
        for (const p of listas.ativos) {
          if (p.papel !== 'amb') continue;
          const dx = p.x - centro.x, dy = p.y - centro.y, d = Math.hypot(dx, dy) || 1;
          p.vx += (dx / d) * 2.4; p.vy += (dy / d) * 2.4;
        }
      }
      acordar(5000);
    }

    function estatico() {
      for (const p of particulas) {
        p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; p.a = p.ta;
        if (p.tipo === 2) p.claro = p.alvoClaro;
      }
      cartaoA = cartaoTA; par.x = par.y = 0;
      desenhar();
    }

    function passo(agora, f) {
      const vivo = agora < vivoAte, tv = Math.min(agora, vivoAte);
      const amort = Math.pow(ATRITO, f);
      let mexe = false;
      par.x += (par.tx - par.x) * Math.min(1, .08 * f);
      par.y += (par.ty - par.y) * Math.min(1, .08 * f);
      if (Math.abs(par.tx - par.x) + Math.abs(par.ty - par.y) > .05) mexe = true;
      cartaoA += (cartaoTA - cartaoA) * Math.min(1, .05 * f);
      if (Math.abs(cartaoTA - cartaoA) > .01) mexe = true;
      const R = compacto ? 56 : 84, R2 = R * R;
      for (const p of listas.ativos) {
        let tx, ty;
        if (agora >= p.pronto) { tx = p.tx; ty = p.ty; } else { tx = p.hx; ty = p.hy; }
        if (p.papel === 'amb' || (agora < p.pronto) || (p.tipo === 2 && atual === 'enviado') || (p.papel === 'balas' && atual === 'enviado') || atual === 'disperso') {
          tx += Math.sin(tv * .0006 + p.fx) * 6 * p.z;
          ty += Math.cos(tv * .0005 + p.fy) * 5 * p.z;
        }
        p.vx = (p.vx + (tx - p.x) * MOLA * f) * amort;
        p.vy = (p.vy + (ty - p.y) * MOLA * f) * amort;
        if (pont.ativo) {
          const dx = p.x - pont.x, dy = p.y - pont.y, d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > .01) {
            const d = Math.sqrt(d2), forca = (1 - d / R) * (p.papel === 'amb' ? 1.7 : .55) * f;
            p.vx += (dx / d) * forca; p.vy += (dy / d) * forca;
          }
        }
        p.x += p.vx * f; p.y += p.vy * f;
        p.a += (p.ta - p.a) * Math.min(1, .06 * f);
        if (!mexe && (Math.abs(p.vx) + Math.abs(p.vy) > .03 || Math.abs(tx - p.x) + Math.abs(ty - p.y) > .25 || Math.abs(p.ta - p.a) > .01)) mexe = true;
        if (p.tipo === 2) {
          if (p.claro !== p.alvoClaro) {
            mexe = true;
            if (agora >= p.troca) p.claro = p.alvoClaro;
            else if (Math.random() < .3 * f) p.g = glifo();
          } else if (!p.claro && vivo && Math.random() < .004 * f) p.g = glifo();
          if (p.claro && pont.ativo && atual === 'aberto') {
            const dx = p.lx + p.lw / 2 - pont.x, dy = p.ly - pont.y;
            if (dx * dx + dy * dy < (R * .7) * (R * .7)) { p.mexe = agora + 260; if (Math.random() < .5 * f) p.g = glifo(); }
          }
          if (p.mexe > agora) mexe = true;
        } else if (p.tipo === 1 && vivo && Math.random() < .0015 * f) p.g = glifo();
      }
      return mexe;
    }

    function desenharGlifo(cel, x, y) {
      ctx.drawImage(atlas, cel.sx, cel.sy, cel.w, cel.h, x - 2 / dpr, y - cel.base / dpr, cel.w / dpr, cel.h / dpr);
    }
    const snap = v => Math.round(v * dpr) / dpr;

    function desenhar() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const agora = performance.now();
      if (cartaoA > .01) {
        const z = .35, x = X(0) + par.x * z, y = Y(g.cartaoY) + par.y * z, w = g.L * s, h = g.cartaoH * s;
        ctx.globalAlpha = cartaoA;
        ctx.fillStyle = cores.cartao;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, g.raio * s); else ctx.rect(x, y, w, h);
        ctx.fill();
      }
      const aresta = compacto ? s * 2.6 : s * 2.2;
      for (let gi = 0; gi < GRUPOS.length; gi++) {
        const lista = listas.pix[gi], gr = GRUPOS[gi];
        ctx.fillStyle = gr.cor;
        let alfa = -1;
        for (const p of lista) {
          const a = gr.a * p.a;
          if (a < .02) continue;
          if (a !== alfa) { ctx.globalAlpha = a; alfa = a; }
          const t = p.papel === 'amb' ? p.tam : p.papel === 'papel' ? aresta * .6 : aresta;
          ctx.fillRect(snap(p.x + par.x * p.z - t / 2), snap(p.y + par.y * p.z - t / 2), t, t);
        }
      }
      for (const p of listas.amb) {
        const a = (p.cls === 'amb2' ? .5 : .6) * p.a;
        if (a < .02) continue;
        ctx.globalAlpha = a;
        const cel = classes[p.cls].mapa[CIFRA[p.g]];
        desenharGlifo(cel, snap(p.x + par.x * p.z - cel.adv / 2), snap(p.y + par.y * p.z));
      }
      for (const p of listas.slots) {
        if (p.a < .02) continue;
        ctx.globalAlpha = p.a;
        const claro = p.claro && !(p.mexe > agora);
        const x = p.x + par.x * p.z, y = snap(p.y + par.y * p.z);
        if (claro) {
          if (p.ch === ' ') continue;
          const cel = classes[p.cls + 'C'].mapa[p.ch];
          if (cel) desenharGlifo(cel, snap(x), y);
        } else {
          const cel = classes[p.cls + 'X'].mapa[CIFRA[p.g]];
          desenharGlifo(cel, snap(x + p.cifraX - cel.adv / 2), y);
        }
      }
      ctx.globalAlpha = 1;
    }

    function avaliar(dt) {
      if (qualidade < 1 || amostras >= 90 || dt <= 0 || dt > 120) return;
      amostras++; somaDt += dt;
      if (amostras === 90 && somaDt / amostras > 22) {
        qualidade = .5;
        let k = 0;
        for (const p of particulas) if ((p.papel === 'amb' || p.papel === 'papel') && k++ % 2) p.off = true;
        montarListas();
        palco.dataset.qualidade = 'reduzida';
        medir(); alvos(performance.now());
      }
    }

    function quadro(agora) {
      raf = 0;
      if (parado) return;
      const dt = limitar(agora - ultimo, 0, 64);
      ultimo = agora;
      avaliar(dt);
      const mexe = passo(agora, dt / QUADRO);
      desenhar();
      if (mexe || agora < vivoAte) raf = requestAnimationFrame(quadro);
    }

    function acordar(ms) {
      if (reduz || parado) return;
      vivoAte = Math.max(vivoAte, performance.now() + ms);
      if (!raf && !document.hidden) { ultimo = performance.now(); raf = requestAnimationFrame(quadro); }
    }

    function aoMover(ev) {
      const r = palco.getBoundingClientRect();
      pont.x = ev.clientX - r.left; pont.y = ev.clientY - r.top;
      pont.ativo = pont.x >= 0 && pont.y >= 0 && pont.x <= W && pont.y <= H;
      par.tx = limitar((pont.x - W / 2) / (W / 2), -1, 1) * -10;
      par.ty = limitar((pont.y - H / 2) / (H / 2), -1, 1) * -7;
      acordar(2500);
    }
    function aoSair(ev) {
      if (ev.type === 'pointerup' && ev.pointerType === 'mouse') return;
      pont.ativo = false; par.tx = par.ty = 0;
      acordar(600);
    }
    function aoVisivel() {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else acordar(0);
    }
    let espera = 0;
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
      cancelAnimationFrame(espera);
      espera = requestAnimationFrame(() => { if (parado) return; medir(); alvos(performance.now()); if (reduz) estatico(); else acordar(1500); });
    }) : null;

    medir();
    if (ro) { ro.observe(palco); if (foco) ro.observe(foco); }
    if (document.fonts && document.fonts.load) document.fonts.load(fonte(500, 16)).then(() => { if (!parado) { atlas = null; medir(); alvos(performance.now()); if (reduz) estatico(); else acordar(800); } }).catch(() => {});
    document.addEventListener('visibilitychange', aoVisivel);
    if (!reduz && ponteiro) {
      ponteiro.addEventListener('pointermove', aoMover, { passive: true });
      ponteiro.addEventListener('pointerdown', aoMover, { passive: true });
      for (const t of ['pointerleave', 'pointercancel', 'pointerup']) ponteiro.addEventListener(t, aoSair, { passive: true });
    }

    const inicial = opc.estado || 'entrada';
    palco.dataset.qualidade = 'cheia';
    if (reduz) {
      atual = 'disperso';
      estado(inicial);
    } else {
      for (const p of particulas) {
        p.x = centro.x + gauss() * raioNuvem.x * .28; p.y = centro.y + gauss() * raioNuvem.y * .28;
        const dx = p.x - centro.x, dy = p.y - centro.y;
        p.vx = -dy * .035; p.vy = dx * .035;
      }
      atual = 'disperso';
      palco.dataset.cena = 'disperso';
      alvos(performance.now());
      acordar(5000);
      setTimeout(() => { if (!parado && atual === 'disperso') estado(inicial); }, 450);
    }

    function parar() {
      parado = true;
      cancelAnimationFrame(raf); raf = 0;
      if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', aoVisivel);
      if (ponteiro) {
        ponteiro.removeEventListener('pointermove', aoMover);
        ponteiro.removeEventListener('pointerdown', aoMover);
        for (const t of ['pointerleave', 'pointercancel', 'pointerup']) ponteiro.removeEventListener(t, aoSair);
      }
    }

    return {
      estado,
      abrir: () => { if (atual === 'trancado' || atual === 'disperso') estado('aberto'); },
      atual: () => atual,
      parar
    };
  }

  App.cenaLogin = { criar };
})();
