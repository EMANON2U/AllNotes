(function () {
  'use strict';
  const K = App.quadroNucleo, A = App.quadros, G = App.quadrosGeo, C = App.quadrosCards;

  Object.assign(App.I18N.en, {
    'Gerando a imagem…': 'Creating the image…', 'Imagem exportada': 'Image exported', 'Imagem exportada em {n}% do tamanho, para caber.': 'Image exported at {n}% of its size so it fits.',
    'O quadro está vazio. Não há o que exportar.': 'The board is empty. There is nothing to export.', 'Não deu para gerar a imagem. Exporte uma seleção menor.': 'The image could not be created. Export a smaller selection.'
  });

  const MARGEM = 48, AREA_MAX = 16000000, LADO_MAX = 8000, ESCALA_MAX = 2, POR_VEZ = 12;
  const px = v => parseFloat(v) || 0;
  const visivel = c => !!c && c !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c);

  function retangulo(ctx, r, raio) {
    const k = Math.min(raio, r.width / 2, r.height / 2);
    ctx.beginPath();
    ctx.moveTo(r.x + k, r.y);
    ctx.arcTo(r.x + r.width, r.y, r.x + r.width, r.y + r.height, k);
    ctx.arcTo(r.x + r.width, r.y + r.height, r.x, r.y + r.height, k);
    ctx.arcTo(r.x, r.y + r.height, r.x, r.y, k);
    ctx.arcTo(r.x, r.y, r.x + r.width, r.y, k);
    ctx.closePath();
  }
  const raioDe = (cs, r) => (cs.borderTopLeftRadius.endsWith('%') ? px(cs.borderTopLeftRadius) / 100 * r.width : px(cs.borderTopLeftRadius));
  function caixa(ctx, cs, r) {
    const raio = raioDe(cs, r);
    if (visivel(cs.backgroundColor)) { retangulo(ctx, r, raio); ctx.fillStyle = cs.backgroundColor; ctx.fill(); }
    const lados = ['Top', 'Right', 'Bottom', 'Left'].map(l => (cs[`border${l}Style`] === 'none' ? 0 : px(cs[`border${l}Width`])));
    if (lados.every(l => l > 0)) {
      const l = lados[0];
      if (!visivel(cs.borderTopColor)) return;
      retangulo(ctx, { x: r.x + l / 2, y: r.y + l / 2, width: r.width - l, height: r.height - l }, Math.max(0, raio - l / 2));
      ctx.lineWidth = l;
      ctx.strokeStyle = cs.borderTopColor;
      ctx.setLineDash(cs.borderTopStyle === 'dashed' ? [4, 3] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      if (lados[3]) { ctx.fillStyle = cs.borderLeftColor; ctx.fillRect(r.x, r.y, lados[3], r.height); }
      if (lados[0]) { ctx.fillStyle = cs.borderTopColor; ctx.fillRect(r.x, r.y, r.width, lados[0]); }
    }
  }
  function escrever(ctx, no, cs) {
    const faixa = document.createRange(), pedacos = [];
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = cs.color;
    ctx.textBaseline = 'alphabetic';
    const medida = ctx.measureText('x'), sobe = medida.fontBoundingBoxAscent || px(cs.fontSize) * .92, desce = medida.fontBoundingBoxDescent || px(cs.fontSize) * .22;
    const por = (ini, fim) => {
      faixa.setStart(no, ini);
      faixa.setEnd(no, fim);
      const rs = faixa.getClientRects();
      if (!rs.length) return;
      if (rs.length > 1 && fim - ini > 1) { const meio = ini + Math.ceil((fim - ini) / 2); por(ini, meio); por(meio, fim); return; }
      const r = rs[rs.length - 1], ult = pedacos[pedacos.length - 1], txt = no.data.slice(ini, fim).replace(/\s/g, ' ');
      if (ult && Math.abs(ult.y - r.y) < 2 && Math.abs(ult.x + ult.w - r.x) < 1.5) { ult.txt += txt; ult.w = r.right - ult.x; } else pedacos.push({ txt, x: r.x, y: r.y, w: r.width, h: r.height });
    };
    for (const m of no.data.matchAll(/\S+\s*|\s+/gu)) por(m.index, m.index + m[0].length);
    for (const p of pedacos) {
      const base = p.y + (p.h - sobe - desce) / 2 + sobe;
      ctx.fillText(p.txt, p.x, base);
      const w = Math.min(p.w, ctx.measureText(p.txt.trimEnd()).width);
      if (cs.riscado) ctx.fillRect(p.x, base - sobe * .3, w, 1);
      if (cs.sublinhado) ctx.fillRect(p.x, base + 2, w, 1);
    }
  }
  function desenho(ctx, svg) {
    for (const f of svg.querySelectorAll('path, rect, circle, ellipse')) {
      const cs = getComputedStyle(f), m = f.getScreenCTM(), a = k => px(f.getAttribute(k));
      if (!m) continue;
      const p = f.tagName === 'path' ? new Path2D(f.getAttribute('d')) : new Path2D();
      if (f.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, Math.PI * 2);
      if (f.tagName === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2);
      if (f.tagName === 'rect') { const k = a('rx'), x = a('x'), y = a('y'), w = a('width'), h = a('height'); p.moveTo(x + k, y); p.arcTo(x + w, y, x + w, y + h, k); p.arcTo(x + w, y + h, x, y + h, k); p.arcTo(x, y + h, x, y, k); p.arcTo(x, y, x + w, y, k); p.closePath(); }
      ctx.save();
      ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      if (cs.fill !== 'none') { ctx.fillStyle = cs.fill; ctx.fill(p); }
      if (cs.stroke !== 'none') { ctx.strokeStyle = cs.stroke; ctx.lineWidth = px(cs.strokeWidth); ctx.lineCap = cs.strokeLinecap; ctx.lineJoin = cs.strokeLinejoin; ctx.stroke(p); }
      ctx.restore();
    }
  }
  function marcador(ctx, li, cs, r) {
    const lista = li.parentElement, linha = px(cs.lineHeight) || px(cs.fontSize) * 1.4;
    if (cs.listStyleType === 'none' || cs.display !== 'list-item') return;
    ctx.fillStyle = cs.color;
    if (lista.tagName === 'OL') {
      const n = (lista.start || 1) + [...lista.children].indexOf(li);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${li.value || n}.`, r.x - 5, r.y + linha * .72);
      ctx.textAlign = 'left';
    } else { ctx.beginPath(); ctx.arc(r.x - 11, r.y + linha / 2, 2.2, 0, Math.PI * 2); ctx.fill(); }
  }
  function pintarNo(ctx, el, herdado = {}) {
    const vivo = getComputedStyle(el), r = el.getBoundingClientRect();
    if (vivo.display === 'none' || !r.width) return;
    const cs = { sublinhado: herdado.sublinhado || vivo.textDecorationLine.includes('underline'), riscado: herdado.riscado || vivo.textDecorationLine.includes('line-through') };
    for (const k of ['fontStyle', 'fontWeight', 'fontSize', 'fontFamily', 'color', 'lineHeight', 'listStyleType', 'display']) cs[k] = vivo[k];
    if (el.tagName === 'svg') { desenho(ctx, el); return; }
    const embutido = vivo.display === 'inline';
    if (embutido) { if (visivel(vivo.backgroundColor)) for (const q of el.getClientRects()) { retangulo(ctx, q, raioDe(vivo, q)); ctx.fillStyle = vivo.backgroundColor; ctx.fill(); } } else caixa(ctx, vivo, r);
    if (el.tagName === 'INPUT') {
      if (!el.checked) return;
      ctx.beginPath();
      ctx.moveTo(r.x + 4, r.y + 8.4);
      ctx.lineTo(r.x + 7, r.y + 11.2);
      ctx.lineTo(r.x + 12, r.y + 5);
      ctx.strokeStyle = vivo.getPropertyValue('--sobre-acento');
      ctx.lineWidth = 1.6;
      ctx.stroke();
      return;
    }
    if (el.tagName === 'LI') marcador(ctx, el, cs, r);
    const corta = !embutido && vivo.overflowY !== 'visible';
    if (corta) { ctx.save(); retangulo(ctx, r, raioDe(vivo, r)); ctx.clip(); }
    for (const f of el.childNodes) { if (f.nodeType === 3) { if (f.data.trim()) escrever(ctx, f, cs); } else if (f.nodeType === 1) pintarNo(ctx, f, cs); }
    if (corta) ctx.restore();
  }

  async function gerar(id, so) {
    const todos = A.cards(id), quer = so ? new Set(so) : null, cards = quer ? todos.filter(c => quer.has(c.id)) : todos, tem = new Map(cards.map(c => [c.id, c])), setas = A.setas(id).filter(s => tem.has(s.de) && tem.has(s.para));
    if (!cards.length) return null;
    await document.fonts.ready;
    const q = A.achar(id), pares = new Set(setas.map(s => `${s.de}>${s.para}`)), curvas = setas.map(s => G.seta(s, tem.get(s.de), tem.get(s.para), pares.has(`${s.para}>${s.de}`) ? (s.de < s.para ? 9 : -9) : 0, q.seta));
    const t = G.caixa([...cards, ...curvas.map(c => ({ x: c.caixa.x, y: c.caixa.y, w: c.caixa.x2 - c.caixa.x, h: c.caixa.y2 - c.caixa.y }))]), L = t.w + 2 * MARGEM, H = t.h + 2 * MARGEM;
    const escala = Math.min(ESCALA_MAX, LADO_MAX / L, LADO_MAX / H, Math.sqrt(AREA_MAX / (L * H))), tela = document.createElement('canvas'), ctx = tela.getContext('2d');
    tela.width = Math.max(1, Math.floor(L * escala));
    tela.height = Math.max(1, Math.floor(H * escala));
    if (!ctx) return { blob: null, escala };
    const molde = document.createElement('div'), sonda = document.createElement('i'), idx = C.indice(cards), noMundo = () => ctx.setTransform(escala, 0, 0, escala, (MARGEM - t.x) * escala, (MARGEM - t.y) * escala);
    molde.className = 'qd-estudio';
    if (q.tom) molde.style.setProperty('--qd-tom', App.u.pastel(q.tom));
    molde.setAttribute('aria-hidden', 'true');
    molde.inert = true;
    molde.append(sonda);
    document.body.append(molde);
    const cor = v => { sonda.style.color = v; return getComputedStyle(sonda).color; };
    const pintarCard = c => {
      const a = C.alvo(c, idx), el = document.createElement('div');
      el.className = `qd-card qd-${c.t}${a && a.situacao !== 'vivo' ? ' qd-ausente' : ''}${c.cor ? ' qd-com-cor' : ''}`;
      el.style.width = c.w + 'px';
      el.style.height = c.h + 'px';
      if (c.cor) { el.style.setProperty('--c', App.u.cv(c.cor)); el.style.setProperty('--p', App.u.pastel(c.cor)); }
      el.innerHTML = C.html(c, a, true);
      molde.append(el);
      const r = el.getBoundingClientRect();
      ctx.save();
      noMundo();
      ctx.translate(c.x - r.x, c.y - r.y);
      pintarNo(ctx, el);
      ctx.restore();
      el.remove();
    };
    try {
      ctx.fillStyle = cor(q.tom ? App.u.pastel(q.tom) : 'var(--bg)');
      ctx.fillRect(0, 0, tela.width, tela.height);
      cards.filter(c => c.t === 'grupo').sort((p, q) => q.w * q.h - p.w * p.h).forEach(pintarCard);
      noMundo();
      setas.forEach((s, i) => {
        const k = curvas[i], tinta = cor(s.cor ? App.u.cv(s.cor) : 'var(--fg3)');
        ctx.strokeStyle = ctx.fillStyle = tinta;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.setLineDash(s.traco === 'tracejado' ? [7, 6] : []);
        ctx.stroke(new Path2D(k.d));
        ctx.setLineDash([]);
        if (k.cabecas) ctx.fill(new Path2D(k.cabecas));
      });
      setas.forEach((s, i) => {
        if (!s.rotulo) return;
        const el = document.createElement('div');
        el.className = 'qd-rot';
        el.textContent = s.rotulo;
        if (s.cor) el.style.setProperty('--c', App.u.cv(s.cor));
        molde.append(el);
        const r = el.getBoundingClientRect(), { meio } = curvas[i];
        ctx.save();
        noMundo();
        ctx.translate(meio.x - r.width / 2 - r.x, meio.y - r.height / 2 - r.y);
        pintarNo(ctx, el);
        ctx.restore();
        el.remove();
      });
      const normais = cards.filter(c => c.t !== 'grupo');
      for (let i = 0; i < normais.length; i += POR_VEZ) {
        normais.slice(i, i + POR_VEZ).forEach(pintarCard);
        await new Promise(ok => setTimeout(ok, 0));
      }
    } finally { molde.remove(); }
    return { escala, blob: await new Promise(ok => tela.toBlob(ok, 'image/png')) };
  }

  let ocupado = false;
  K.exportarPng = async ids => {
    if (ocupado) return;
    K.guardarPassos();
    const { id } = K.b, nome = K.quadro().nome, so = ids && K.comConteudo(ids.filter(k => K.b.porId.has(k)));
    ocupado = true;
    App.toast(App.t('Gerando a imagem…'), { ms: 1500 });
    let r = null;
    try { r = await gerar(id, so); } catch (err) { console.error(err); r = { blob: null }; } finally { ocupado = false; }
    if (!r) { App.toast(App.t('O quadro está vazio. Não há o que exportar.')); return; }
    if (!r.blob) { App.toast(App.t('Não deu para gerar a imagem. Exporte uma seleção menor.')); return; }
    App.u.baixar(K.nomeDeArquivo(nome, 'png'), r.blob);
    App.toast(App.t(r.escala < 1 ? 'Imagem exportada em {n}% do tamanho, para caber.' : 'Imagem exportada', { n: Math.max(1, Math.round(r.escala * 100)) }));
  };
  App.quadrosFoto = { gerar };
})();
