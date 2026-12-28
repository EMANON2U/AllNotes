(function () {
  'use strict';
  const { esc, icone, T, cv, pastel } = App.u;
  const A = App.quadros, G = App.quadrosGeo, C = App.quadrosCards, H = App.quadrosHistorico, L = App.quadrosLista, Q = App.u.QUADRO;

  Object.assign(App.I18N.en, {
    'Novo texto': 'New text', 'Voltar para Quadros': 'Back to Boards', 'Refazer': 'Redo', 'Travar quadro': 'Lock board', 'Destravar quadro': 'Unlock board', 'Mais opções': 'More options', 'Quadro travado': 'Board locked',
    'Quadro destravado': 'Board unlocked', 'Quadro travado. Dá para ver e abrir os cards.': 'Board locked. You can look around and open cards.', 'Adicionar ao quadro': 'Add to the board', 'Zoom': 'Zoom',
    'Aproximar': 'Zoom in', 'Afastar': 'Zoom out', 'Ver tudo': 'See all', 'Voltar a 100%': 'Back to 100%', 'Ver de perto': 'Zoom to card', 'Quadro vazio': 'Empty board',
    'Toque duas vezes no espaço livre para escrever, ou escolha abaixo o que colocar.': 'Double-tap the free space to write, or choose below what to add.', 'Este quadro está vazio e travado.': 'This board is empty and locked.',
    'Ações do card': 'Card actions', 'Ações da seta': 'Arrow actions', 'Editar texto': 'Edit text', 'Sem cor': 'No color', 'Voltar às ações': 'Back to actions', 'Texto da seta': 'Arrow text',
    'Tracejada': 'Dashed', 'Pontas': 'Arrowheads', 'Ponta no fim': 'Head at the end', 'Ponta nos dois lados': 'Heads at both ends', 'Sem ponta': 'No head',
    'Toque no card de destino, ou num espaço livre para criar outro.': 'Tap the target card, or a free space to create one.', 'Escolha o card de destino': 'Choose the target card',
    'Esses cards já estão ligados.': 'These cards are already linked.', 'Ligado a {nome}': 'Linked to {nome}', 'Seta de {de} para {para}': 'Arrow from {de} to {para}', 'Card criado': 'Card created', 'Card excluído': 'Card deleted',
    'Seta excluída': 'Arrow deleted', 'Card duplicado': 'Card duplicated', 'Card movido': 'Card moved', 'Desfeito': 'Undone', 'Refeito': 'Redone', 'Texto do card': 'Card text',
    'Tab passa pelos cards e setas. Setas do teclado movem o card, com Shift mais rápido e com Ctrl mudam o tamanho. Enter abre, L liga a outro card, Delete exclui, Esc cancela.': 'Tab goes through cards and arrows. Arrow keys move the card, faster with Shift, and resize it with Ctrl. Enter opens, L links to another card, Delete removes, Esc cancels.'
  });

  const ZOOM_MIN = .04, LONGE = .25, ZOOM_MAX = 4, SEGURAR = 260, FOLGA_TOQUE = 8, FOLGA_MOUSE = 4, DUPLO = 350, MARGEM = 320, BORDA = 44, PASSO = 10, NOVOS_CARDS = 40, NOVAS_SETAS = 90, TEXTO_MIN = 56;
  const traco = p => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICO = {
    volta: traco('<path d="M12.5 4.5 7 10l5.5 5.5"/>'), desfazer: traco('<path d="M7 4 3.5 7.5 7 11M3.5 7.5h8a4.5 4.5 0 0 1 0 9H8"/>'), refazer: traco('<path d="m13 4 3.5 3.5L13 11M16.5 7.5h-8a4.5 4.5 0 0 0 0 9H12"/>'),
    aberto: traco('<rect x="4.5" y="9" width="11" height="8" rx="2"/><path d="M7 9V6.5a3 3 0 0 1 5.8-1"/>'), menos: traco('<path d="M4.5 10h11"/>'), tudo: traco('<path d="M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4"/>'),
    perto: traco('<circle cx="8.8" cy="8.8" r="5.3"/><path d="m16.5 16.5-3.9-3.9M8.8 6.6V11M6.6 8.8H11"/>'), ligar: traco('<rect x="2.5" y="3" width="6" height="5" rx="1.5"/><path d="M5.5 8v3.5a3 3 0 0 0 3 3h7.5M13 11.5l3 3-3 3"/>'),
    abrir: traco('<path d="M2.5 10S5.3 5 10 5s7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>'),
    rotulo: traco('<path d="M4 5.5h12M10 5.5v10M7.5 15.5h5"/>'), tracejada: traco('<path d="M2.5 10H6M8.3 10h3.4M14 10h3.5"/>'),
    fim: traco('<path d="M3 10h13M12.5 6.5 16 10l-3.5 3.5"/>'), ambas: traco('<path d="M4 10h12M12.5 6.5 16 10l-3.5 3.5M7.5 6.5 4 10l3.5 3.5"/>'), nenhuma: traco('<path d="M3 10h14"/>')
  };
  const EXTRA = { baixo: [0, 1], direita: [1, 0], cima: [0, -1], esquerda: [-1, 0] };
  const tempo = nome => { const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim(); return parseFloat(v) * (v.endsWith('ms') ? 1 : 1000) || 0; };

  const vistas = new Map();
  let b = null;

  const quadro = () => A.achar(b.id);
  const travado = () => !!quadro().travado;
  const pode = () => !travado();
  const mundo = p => ({ x: (p.x - b.vista.x) / b.vista.z, y: (p.y - b.vista.y) / b.vista.z });
  const local = ev => ({ x: ev.clientX - b.rect.left, y: ev.clientY - b.rect.top });
  const geo = id => b.solta.get(id) || b.porId.get(id);
  const anunciar = (texto, vars) => App.u.anunciar(b.voz, App.t(texto, vars));
  const elDe = id => (b.nosC.get(id) || b.nosS.get(id) || {}).el;
  const unico = () => (b.sel.size === 1 ? [...b.sel][0] : null);
  const ehSeta = id => b.setaPorId.has(id);

  function ler() {
    b.cards = A.cards(b.id);
    b.setas = A.setas(b.id);
    b.porId = new Map(b.cards.map(c => [c.id, c]));
    b.setaPorId = new Map(b.setas.map(s => [s.id, s]));
    b.pares = new Set(b.setas.map(s => `${s.de}>${s.para}`));
    b.ligadas = new Map();
    for (const s of b.setas) for (const k of [s.de, s.para]) { if (!b.ligadas.has(k)) b.ligadas.set(k, []); b.ligadas.get(k).push(s); }
    b.curvas = new Map();
    b.idx = C.indice(b.cards);
  }
  const alvoDe = c => C.alvo(c, b.idx);
  const nomeDe = id => { const c = b.porId.get(id); return c ? C.nome(c, alvoDe(c)) : ''; };

  const acao = fn => b.hist.acao(fn);
  function desfazer(op) {
    guardarPassos();
    if (travado()) anunciar('Quadro travado');
    else if (b.hist.desfazer(op)) anunciar('Desfeito');
  }
  function refazer() {
    guardarPassos();
    if (travado()) anunciar('Quadro travado');
    else if (b.hist.refazer()) anunciar('Refeito');
  }

  const visivel = (r, v) => r.x2 >= v.x && r.x <= v.x2 && r.y2 >= v.y && r.y <= v.y2;
  function janelaDoMundo(margem) {
    const a = mundo({ x: -margem, y: -margem }), z = mundo({ x: b.rect.width + margem, y: b.rect.height + margem });
    return { x: a.x, y: a.y, x2: z.x, y2: z.y };
  }
  function lugarCard(el, r) {
    el.style.left = r.x + 'px';
    el.style.top = r.y + 'px';
    el.style.width = r.w + 'px';
    el.style.height = r.h + 'px';
  }
  function desenharCard(c) {
    let no = b.nosC.get(c.id);
    if (!no) {
      const el = document.createElement('div');
      el.dataset.id = c.id;
      el.dataset.foco = 'qc:' + c.id;
      el.setAttribute('role', 'group');
      el.tabIndex = -1;
      no = { el, sig: '' };
      b.nosC.set(c.id, no);
      b.camadaCards.append(el);
    }
    const a = alvoDe(c), rotulo = C.rotulo(c, a), miolo = C.html(c, a, b.travado), sig = [c.t, c.cor, c.z, rotulo, miolo].join('\u0001');
    if (sig !== no.sig) {
      no.sig = sig;
      no.el.className = `qd-card qd-${c.t}${a && a.situacao !== 'vivo' ? ' qd-ausente' : ''}${c.cor ? ' qd-com-cor' : ''}`;
      no.el.style.setProperty('--c', c.cor ? cv(c.cor) : '');
      no.el.style.setProperty('--p', c.cor ? pastel(c.cor) : '');
      no.el.style.zIndex = c.z;
      no.el.setAttribute('aria-label', rotulo);
      no.el.innerHTML = miolo;
    }
    lugarCard(no.el, geo(c.id));
    marcarCard(c.id, no.el);
  }
  function marcarCard(id, el) {
    el.classList.toggle('qd-sel', b.sel.has(id));
    el.classList.toggle('qd-origem', !!b.ligando && b.ligando.de === id);
    el.tabIndex = id === b.parada ? 0 : -1;
  }
  const SVG = 'http://www.w3.org/2000/svg';
  const calcular = s => G.seta(s, geo(s.de), geo(s.para), b.pares.has(`${s.para}>${s.de}`) ? (s.de < s.para ? 9 : -9) : 0);
  function curvaDe(s) {
    if (b.solta.has(s.de) || b.solta.has(s.para)) return calcular(s);
    let c = b.curvas.get(s.id);
    if (!c) b.curvas.set(s.id, c = calcular(s));
    return c;
  }
  function tracarSeta(s, no, curva = curvaDe(s)) {
    no.linha.setAttribute('d', curva.d);
    no.alvo.setAttribute('d', curva.d);
    no.cabecas.setAttribute('d', curva.cabecas);
    if (no.rot) no.rot.style.transform = `translate(${curva.meio.x}px, ${curva.meio.y}px) translate(-50%, -50%)`;
    no.meio = curva.meio;
  }
  function desenharSeta(s, curva) {
    let no = b.nosS.get(s.id);
    if (!no) {
      const el = document.createElementNS(SVG, 'g');
      el.dataset.id = s.id;
      el.dataset.foco = 'qs:' + s.id;
      el.setAttribute('role', 'button');
      const parte = classe => { const p = document.createElementNS(SVG, 'path'); p.setAttribute('class', classe); el.append(p); return p; };
      no = { el, sig: '', rot: null, alvo: parte('qd-seta-alvo'), linha: parte('qd-seta-linha'), cabecas: parte('qd-seta-ponta') };
      b.nosS.set(s.id, no);
      b.svg.append(el);
    }
    const nome = App.t('Seta de {de} para {para}', { de: nomeDe(s.de), para: nomeDe(s.para) }) + (s.rotulo ? ': ' + s.rotulo : ''), sig = [s.cor, s.traco, s.rotulo, nome].join('\u0001');
    if (sig !== no.sig) {
      no.sig = sig;
      no.el.setAttribute('class', `qd-seta${s.traco === 'tracejado' ? ' qd-tracejada' : ''}`);
      no.el.style.setProperty('--c', s.cor ? cv(s.cor) : '');
      no.el.setAttribute('aria-label', nome);
      if (s.rotulo && !no.rot) { no.rot = document.createElement('div'); no.rot.className = 'qd-rot'; no.rot.dataset.seta = s.id; no.rot.setAttribute('aria-hidden', 'true'); b.camadaRot.append(no.rot); }
      if (!s.rotulo && no.rot) { no.rot.remove(); no.rot = null; }
      if (no.rot) { no.rot.textContent = s.rotulo; no.rot.style.setProperty('--c', s.cor ? cv(s.cor) : ''); }
    }
    tracarSeta(s, no, curva);
    marcarSeta(s.id, no);
  }
  function marcarSeta(id, no) {
    no.el.classList.toggle('qd-sel', b.sel.has(id));
    if (no.rot) no.rot.classList.toggle('qd-sel', b.sel.has(id));
    no.el.setAttribute('tabindex', id === b.parada ? '0' : '-1');
  }
  function tirarNo(mapa, id) {
    const no = mapa.get(id);
    if (!no) return;
    no.el.remove();
    if (no.rot) no.rot.remove();
    mapa.delete(id);
  }
  function pintarVisiveis(tudoDeNovo, limpar = tudoDeNovo) {
    const v = janelaDoMundo(MARGEM), presos = new Set([...b.sel, b.parada, b.ligando && b.ligando.de, b.editando && b.editando.id, ...b.solta.keys()]);
    b.pintadoEm = { ...b.vista };
    let cards = 0, setas = 0, falta = false;
    for (const c of b.cards) {
      const r = geo(c.id), tem = b.nosC.has(c.id);
      if (!presos.has(c.id) && !visivel({ x: r.x, y: r.y, x2: r.x + r.w, y2: r.y + r.h }, v)) { if (tem && limpar) tirarNo(b.nosC, c.id); continue; }
      if (tem ? tudoDeNovo && !(b.editando && b.editando.id === c.id) : ++cards <= NOVOS_CARDS) desenharCard(c);
      else if (!tem) falta = true;
    }
    for (const s of b.setas) {
      const tem = b.nosS.has(s.id);
      const curva = curvaDe(s);
      if (!presos.has(s.id) && !visivel(curva.caixa, v)) { if (tem && limpar) tirarNo(b.nosS, s.id); continue; }
      if (tem ? tudoDeNovo : ++setas <= NOVAS_SETAS) desenharSeta(s, curva);
      else if (!tem) falta = true;
    }
    b.incompleto = falta;
    if (falta) agendar();
  }
  function pintar() {
    const q = quadro();
    b.travado = q.travado;
    b.raiz.classList.toggle('qd-travado', q.travado);
    ler();
    for (const id of [...b.nosC.keys()]) if (!b.porId.has(id) && id !== 'rascunho') tirarNo(b.nosC, id);
    for (const id of [...b.nosS.keys()]) if (!b.setaPorId.has(id)) tirarNo(b.nosS, id);
    if (b.gesto && b.gesto.ids && b.gesto.ids.some(id => !b.porId.has(id))) cancelarGesto();
    for (const id of [...b.solta.keys()]) if (!b.porId.has(id)) b.solta.delete(id);
    for (const id of [...b.sel]) if (!b.porId.has(id) && !ehSeta(id)) b.sel.delete(id);
    if (b.ligando && (!b.porId.has(b.ligando.de) || q.travado)) b.ligando = null;
    if (b.editando && b.editando.id !== 'rascunho' && !b.porId.has(b.editando.id)) b.editando = null;
    if (b.hover && !b.porId.has(b.hover)) b.hover = null;
    if (!b.porId.has(b.parada) && !ehSeta(b.parada)) b.parada = (ordem()[0] || null);
    pintarVisiveis(true);
    pintarTopo();
    pintarAcoes();
    b.vazio.hidden = !!b.cards.length || !!b.editando;
    b.vazio.querySelector('.vazio-txt').textContent = App.t(q.travado ? 'Este quadro está vazio e travado.' : 'Toque duas vezes no espaço livre para escrever, ou escolha abaixo o que colocar.');
    marcas();
  }

  function pintarTopo() {
    const q = quadro(), { topo } = b, nome = q.nome || App.t('Sem nome');
    topo.nome.textContent = nome;
    b.palco.setAttribute('aria-label', nome);
    topo.desfazer.disabled = q.travado || !b.hist.temDesfazer();
    topo.refazer.disabled = q.travado || !b.hist.temRefazer();
    topo.trava.innerHTML = q.travado ? icone('cadeado') : ICO.aberto;
    topo.trava.setAttribute('aria-pressed', String(q.travado));
    b.faixa.hidden = !q.travado && !b.ligando;
    b.barra.hidden = q.travado || !!b.ligando;
    const texto = b.ligando ? 'Toque no card de destino, ou num espaço livre para criar outro.' : 'Quadro travado. Dá para ver e abrir os cards.', botao = b.ligando ? 'Cancelar' : 'Destravar';
    b.faixa.querySelector('span').textContent = App.t(texto);
    b.faixa.querySelector('button').textContent = App.t(botao);
  }

  function marca(el, id) {
    const r = id && (geo(id) || null);
    if (el.hidden === !!r) el.hidden = !r;
    if (!r) return;
    const { x, y, z } = b.vista;
    el.style.transform = `translate(${r.x * z + x}px, ${r.y * z + y}px)`;
    el.classList.toggle('qd-marca-curta', r.w * z < 72 || r.h * z < 36);
    el.style.width = r.w * z + 'px';
    el.style.height = r.h * z + 'px';
  }
  function marcas() {
    const u = unico(), card = u && b.porId.has(u) && !b.editando ? u : null;
    marca(b.marcaSel, card);
    marca(b.marcaHover, b.hover !== card && !b.gesto && !b.editando && !b.ligando && pode() ? b.hover : null);
    lugarAcoes();
  }
  function lugarAcoes() {
    const u = unico();
    if (!u || b.acoes.hidden) return;
    if (App.u.movel()) { b.acoes.style.transform = ''; return; }
    const { x, y, z } = b.vista, W = b.rect.width, H = b.rect.height, w = b.acoesW, h = b.acoesH;
    let cx, cima, baixo;
    if (b.porId.has(u)) { const r = geo(u); cx = (r.x + r.w / 2) * z + x; cima = r.y * z + y; baixo = (r.y + r.h) * z + y; }
    else { const no = b.nosS.get(u); if (!no) return; cx = no.meio.x * z + x; cima = baixo = no.meio.y * z + y; }
    const acima = cima - h - 24 >= 8;
    b.acoes.style.transform = `translate(${G.limitar(cx - w / 2, 8, Math.max(8, W - w - 8))}px, ${G.limitar(acima ? cima - h - 24 : baixo + 24, 8, Math.max(8, H - h - 8))}px)`;
  }

  function fundo() {
    const { x, y, z } = b.vista;
    let passo = 24 * z;
    while (passo < 16) passo *= 2;
    while (passo > 48) passo /= 2;
    if (passo !== b.passoFundo) { b.passoFundo = passo; b.fundo.style.backgroundSize = `${passo}px ${passo}px`; }
    b.fundo.style.transform = `translate(${((x % passo) + passo) % passo}px, ${((y % passo) + passo) % passo}px)`;
  }
  function mostrarVista() {
    const { x, y, z } = b.vista, p = b.pintadoEm;
    b.mundo.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    fundo();
    if (b.zoomVisto !== z) { b.zoomVisto = z; if (z < LONGE) b.raiz.classList.add('qd-longe'); b.pct.textContent = Math.round(z * 100) + '%'; }
    if (!p || p.z !== z || Math.abs(p.x - x) > MARGEM / 2 || Math.abs(p.y - y) > MARGEM / 2 || b.incompleto) pintarVisiveis(false);
    marcas();
    b.raiz.classList.add('qd-em-voo');
    clearTimeout(b.pouso);
    b.pouso = setTimeout(pousar, 140);
    vistas.set(b.id, { ...b.vista });
  }
  function pousar() {
    if (!b) return;
    if (b.dedos.size) { b.pouso = setTimeout(pousar, 140); return; }
    b.raiz.classList.remove('qd-em-voo');
    b.raiz.classList.toggle('qd-longe', b.vista.z < LONGE);
    pintarVisiveis(false, true);
    if (b.zoomPousado === b.vista.z) return;
    b.zoomPousado = b.vista.z;
    b.svg.style.setProperty('--alvo', `${Math.max(16, (b.toque ? 40 : 18) / b.vista.z)}px`);
    b.svg.style.setProperty('--fio', `${Math.max(2, 1.25 / b.vista.z)}px`);
  }
  function agendar() {
    if (b && !b.quadroRaf) b.quadroRaf = requestAnimationFrame(() => { if (!b) return; b.quadroRaf = 0; if (b.gesto) passoDoGesto(); mostrarVista(); });
  }
  function irPara(v, seco) {
    cancelAnimationFrame(b.voo);
    b.voo = 0;
    if (seco || App.u.reduzMovimento()) { b.vista = v; mostrarVista(); return; }
    b.destino = v;
    const de = { ...b.vista }, dur = tempo('--dur'), t0 = performance.now(), dono = b;
    const passo = t => {
      if (b !== dono) return;
      const k = Math.min(1, Math.max(0, (t - t0) / dur)), e = 1 - (1 - k) ** 3, z = de.z * (v.z / de.z) ** e, m = v.z === de.z ? e : (z - de.z) / (v.z - de.z);
      b.vista = { z, x: de.x + (v.x - de.x) * m, y: de.y + (v.y - de.y) * m };
      mostrarVista();
      b.voo = k < 1 ? requestAnimationFrame(passo) : 0;
    };
    b.voo = requestAnimationFrame(passo);
  }
  function zoomEm(p, z, seco) {
    const novo = G.limitar(z, ZOOM_MIN, ZOOM_MAX), m = mundo(p);
    irPara({ z: novo, x: p.x - m.x * novo, y: p.y - m.y * novo }, seco);
  }
  const meioDaTela = () => ({ x: b.rect.width / 2, y: b.rect.height / 2 });
  const margemDaTela = () => (App.u.movel() ? 24 : 72);
  const alturaLivre = () => Math.max(120, b.rect.height - (b.barra.hidden ? b.faixa : b.barra).offsetHeight - 24);
  function verTudo(seco) {
    const r = G.caixa(b.cards);
    irPara(r ? G.enquadrar(r, b.rect.width, alturaLivre(), margemDaTela(), 1, ZOOM_MIN) : { x: b.rect.width / 2, y: b.rect.height / 2, z: 1 }, seco);
  }
  const zoomPor = f => zoomEm(meioDaTela(), (b.voo ? b.destino.z : b.vista.z) * f);
  const verCard = id => irPara(G.enquadrar(geo(id), b.rect.width, alturaLivre(), margemDaTela(), 1.75, ZOOM_MIN));
  function trazerParaVista(r) {
    const { x, y, z } = b.vista, M = 72, W = b.rect.width, H = b.rect.height;
    const eixo = (ini, tam, total, v) => { const a = ini * z + v, f = a + tam * z; return tam * z > total - 2 * M ? v + (total - tam * z) / 2 - a : a < M ? v + M - a : f > total - M ? v + total - M - f : v; };
    const nx = eixo(r.x, r.w, W, x), ny = eixo(r.y, r.h, H, y);
    if (nx !== x || ny !== y) irPara({ z, x: nx, y: ny });
  }

  function ordem() {
    const lista = b.cards.slice().sort((p, q) => p.y - q.y || p.x - q.x), sai = new Map();
    for (const s of b.setas) { if (!sai.has(s.de)) sai.set(s.de, []); sai.get(s.de).push(s.id); }
    return lista.flatMap(c => [c.id, ...(sai.get(c.id) || [])]);
  }
  function selecionar(ids, focar) {
    const antes = [...b.sel];
    b.sel = new Set(ids);
    if (ids.length) b.parada = ids[0];
    b.painel = '';
    if (ids.length && !elDe(ids[0])) pintarVisiveis(false);
    for (const [id, no] of b.nosC) marcarCard(id, no.el);
    for (const id of new Set([...antes, ...ids, ...b.nosS.keys()])) { const no = b.nosS.get(id); if (no) marcarSeta(id, no); }
    pintarAcoes();
    marcas();
    if (focar && ids.length) { const el = elDe(ids[0]); if (el) el.focus({ preventScroll: true }); }
  }
  function irParaNo(id) {
    selecionar([id], true);
    if (b.porId.has(id)) trazerParaVista(geo(id));
    else { const m = curvaDe(b.setaPorId.get(id)).meio; trazerParaVista({ x: m.x - 20, y: m.y - 20, w: 40, h: 40 }); }
  }

  function guardarPassos() {
    if (!b || !b.passos) return;
    clearTimeout(b.passos);
    b.passos = 0;
    soltarNoLugar();
  }
  function soltarNoLugar(sobe) {
    const lote = [...b.solta].map(([id, r]) => ({ id, patch: { x: r.x, y: r.y, w: r.w, h: r.h } }));
    b.solta.clear();
    if (!lote.length) return;
    const topo = b.cards.reduce((m, c) => Math.max(m, c.z), 0);
    if (sobe) for (const l of lote) { const c = b.porId.get(l.id); if (c && c.t !== 'grupo' && c.z < topo) l.patch.z = topo + 1; }
    acao(() => A.atualizarLote(lote));
    App.salvarAgora();
  }
  function moverNaTela(id, r) {
    b.solta.set(id, r);
    const no = b.nosC.get(id);
    if (no) lugarCard(no.el, r);
    for (const s of b.ligadas.get(id) || []) { const n = b.nosS.get(s.id); if (n) tracarSeta(s, n); }
  }
  function empurrar(id, dx, dy, tamanho) {
    const r = { ...geo(id) };
    moverNaTela(id, tamanho ? { ...soRet(r), w: G.limitar(r.w + dx, Q.LADO_MIN * 2, Q.LADO_MAX), h: G.limitar(r.h + dy, Q.LADO_MIN, Q.LADO_MAX) } : { ...soRet(r), x: r.x + dx, y: r.y + dy });
    trazerParaVista(geo(id));
    marcas();
    clearTimeout(b.passos);
    b.passos = setTimeout(() => { guardarPassos(); anunciar('Card movido'); }, 450);
  }
  const soRet = r => ({ x: r.x, y: r.y, w: r.w, h: r.h });

  function lugarLivre(w, h, centro) {
    const p = centro || mundo({ x: b.rect.width / 2, y: alturaLivre() / 2 }), r = { x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2), w, h };
    if (!centro) for (let i = 0; i < 81; i++) {
      const anel = Math.ceil((Math.sqrt(i + 1) - 1) / 2), passo = i - (2 * anel - 1) ** 2, lado = 2 * anel, f = anel ? Math.floor(passo / lado) : 0, k = anel ? passo % lado : 0;
      const [cx, cy] = [[anel, k - anel], [anel - k, anel], [-anel, anel - k], [k - anel, -anel]][f];
      const x = r.x + cx * (w + 24), y = r.y + cy * (h + 24);
      if (!b.cards.some(c => c.t !== 'grupo' && c.x < x + w + 12 && c.x + c.w > x - 12 && c.y < y + h + 12 && c.y + c.h > y - 12)) return { ...r, x, y };
    }
    while (b.cards.some(c => Math.abs(c.x - r.x) < 16 && Math.abs(c.y - r.y) < 16)) { r.x += 28; r.y += 28; }
    return r;
  }
  function criarCard(dados, centro, ligar) {
    if (!pode()) return null;
    const { w, h } = C.TIPOS[dados.t], { saida } = acao(() => {
      const c = A.criarCard(b.id, { ...lugarLivre(w, h, centro), ...dados });
      if (c && ligar) A.criarSeta(b.id, { de: ligar.de, para: c.id, ladoDe: ligar.lado });
      return c;
    });
    if (!saida) return null;
    App.salvarAgora();
    irParaNo(saida.id);
    anunciar('Card criado');
    return saida;
  }
  function adicionar(t, centro) {
    guardarPassos();
    if (!pode()) return anunciar('Quadro travado');
    const dono = b.id, vale = () => b && b.id === dono;
    if (t === 'texto') return novoTexto(centro);
    if (t === 'link') return C.pedirLink(null, dados => { if (vale()) criarCard({ t, ...dados }, centro); });
    return C.escolher(t, new Set(b.cards.filter(c => c.t === t).map(c => c.ref)), ref => { if (vale()) criarCard({ t, ref }, centro); });
  }
  function criarLigacao(de, para, lado) {
    if (b.pares.has(`${de}>${para}`)) { selecionar([b.setas.find(s => s.de === de && s.para === para).id], true); App.toast(App.t('Esses cards já estão ligados.')); return; }
    const { saida } = acao(() => A.criarSeta(b.id, { de, para, ladoDe: lado || null }));
    if (!saida) return;
    App.salvarAgora();
    anunciar('Ligado a {nome}', { nome: nomeDe(para) });
  }
  function proximo(de, lado, p) {
    const { w, h } = C.TIPOS.texto, r = geo(de), l = G.ladosEntre(r, { x: p.x, y: p.y, w: 0, h: 0 })[1], [nx, ny] = EXTRA[l];
    novoTexto({ x: p.x - nx * w / 2, y: p.y - ny * h / 2 }, { de, lado });
  }

  function editor(no, valor, aoFim) {
    const ta = document.createElement('textarea');
    ta.className = 'qd-edit';
    ta.maxLength = Q.TEXTO_MAX;
    ta.value = valor;
    ta.setAttribute('aria-label', App.t('Texto do card'));
    no.el.replaceChildren(ta);
    no.sig = '';
    no.el.classList.add('qd-editando');
    const ajustar = () => { ta.style.height = '0'; const h = Math.max(b.editando.r.h, ta.scrollHeight + 2); ta.style.height = ''; no.el.style.height = h + 'px'; };
    ta.addEventListener('input', ajustar);
    ta.addEventListener('blur', () => { if (b && b.editando && b.editando.ta === ta && document.hasFocus()) terminarEdicao(); });
    b.editando = { ...b.editando, ta, no, aoFim };
    ajustar();
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(valor.length, valor.length);
    selecionar([]);
    b.vazio.hidden = true;
    focarVista(b.editando.r);
  }
  function focarVista(r) {
    if (b.toque || b.vista.z < .6) {
      const z = Math.max(1, b.vista.z), alto = Math.min(b.rect.height, window.visualViewport ? visualViewport.height : b.rect.height);
      irPara({ z, x: b.rect.width / 2 - (r.x + r.w / 2) * z, y: Math.max(24, alto * (b.toque ? .12 : .35)) - r.y * z });
    } else trazerParaVista(r);
  }
  function editarTexto(id) {
    if (!pode()) return;
    guardarPassos();
    const c = b.porId.get(id);
    if (!elDe(id)) { selecionar([id]); }
    b.editando = { id, r: soRet(c) };
    editor(b.nosC.get(id), c.texto, texto => {
      if (texto.trim() === c.texto.trim()) return id;
      if (!texto.trim()) { excluir([id]); return null; }
      acao(() => { A.atualizar(id, { texto }); crescer(id, texto); });
      return id;
    });
  }
  function novoTexto(p, ligar) {
    const r = lugarLivre(C.TIPOS.texto.w, C.TIPOS.texto.h, p), el = document.createElement('div'), no = { el, sig: '' };
    el.className = 'qd-card qd-texto';
    el.style.zIndex = Q.NIVEL_MAX;
    lugarCard(el, r);
    b.nosC.set('rascunho', no);
    b.camadaCards.append(el);
    b.editando = { id: 'rascunho', r };
    editor(no, '', texto => {
      tirarNo(b.nosC, 'rascunho');
      if (!texto.trim()) return null;
      const { saida } = acao(() => {
        const c = A.criarCard(b.id, { ...r, t: 'texto', texto, h: medir(texto, r.w) });
        if (c && ligar) A.criarSeta(b.id, { de: ligar.de, para: c.id, ladoDe: ligar.lado || null });
        return c;
      });
      if (saida) anunciar('Card criado');
      return saida && saida.id;
    });
  }
  function medir(texto, w) {
    const el = document.createElement('div');
    el.className = 'qd-card qd-texto qd-molde';
    el.style.width = w + 'px';
    el.innerHTML = C.html({ t: 'texto', texto });
    b.camadaCards.append(el);
    const h = Math.ceil(el.offsetHeight);
    el.remove();
    return G.limitar(h, TEXTO_MIN, Q.LADO_MAX);
  }
  function crescer(id, texto) {
    const c = b.porId.get(id), h = medir(texto, c.w);
    if (h > c.h) A.atualizar(id, { h });
  }
  function terminarEdicao(focar) {
    if (!b || !b.editando) return;
    const e = b.editando;
    b.editando = null;
    const id = e.aoFim(e.ta.value);
    e.no.el.classList.remove('qd-editando');
    App.salvarAgora();
    if (!e.no.sig) pintar();
    if (id && b.porId.has(id)) selecionar([id], focar); else if (focar) b.palco.focus({ preventScroll: true });
  }

  function excluir(ids) {
    guardarPassos();
    if (!pode() || !ids.length) return;
    const card = ids.some(id => b.porId.has(id)), lista = ordem(), i = lista.indexOf(ids[0]), noPalco = b.palco.contains(document.activeElement);
    const { op } = acao(() => A.remover(ids));
    App.salvarAgora();
    const texto = card ? 'Card excluído' : 'Seta excluída', dono = b.id;
    App.toast(App.t(texto), { acao: { rotulo: App.t('Desfazer'), semTecla: true, fn: () => { if (b && b.id === dono) desfazer(op); } } });
    selecionar([]);
    if (!noPalco) return;
    const prox = [...lista.slice(i + 1), ...lista.slice(0, i).reverse()].find(id => b.porId.has(id) || ehSeta(id));
    if (prox && viaTeclado) irParaNo(prox); else b.palco.focus({ preventScroll: true });
  }
  function duplicar(ids) {
    guardarPassos();
    if (!pode()) return;
    const { saida } = acao(() => A.criarCards(b.id, ids.map(id => b.porId.get(id)).filter(Boolean).map(({ t, ref, texto, url, x, y, w, h, cor }) => ({ t, ref, texto, url, x: x + 28, y: y + 28, w, h, cor }))));
    if (!saida.length) return;
    App.salvarAgora();
    irParaNo(saida[0].id);
    anunciar('Card duplicado');
  }
  function mudar(ids, patch) {
    guardarPassos();
    if (!pode()) return;
    acao(() => A.atualizarLote(ids.map(id => ({ id, patch }))));
    App.salvarAgora();
  }
  function comecarLigar(de) {
    guardarPassos();
    if (!pode()) return;
    b.ligando = { de, lado: null };
    b.hover = null;
    selecionar([]);
    b.parada = de;
    pintarTopo();
    const el = elDe(de);
    if (el) { marcarCard(de, el); el.focus({ preventScroll: true }); }
    anunciar('Escolha o card de destino');
  }
  function pararLigar() {
    const { de } = b.ligando;
    b.ligando = null;
    pintarTopo();
    if (elDe(de)) marcarCard(de, elDe(de));
    marcas();
    return de;
  }
  function abrirCard(id) {
    guardarPassos();
    const c = b.porId.get(id);
    if (c.t === 'texto') { if (pode()) editarTexto(id); else anunciar('Quadro travado'); return; }
    C.abrir(c);
  }
  function rotular(id) {
    if (!pode()) return;
    C.pedirTexto({ titulo: App.t('Texto da seta'), rotulo: App.t('Texto'), valor: b.setaPorId.get(id).rotulo, max: Q.ROTULO_MAX, pronto: rotulo => { if (b && ehSeta(id)) mudar([id], { rotulo }); } });
  }
  function travar(on) {
    guardarPassos();
    terminarEdicao();
    A.atualizar(b.id, { travado: on });
    App.salvarAgora();
    selecionar([...b.sel]);
    anunciar(on ? 'Quadro travado' : 'Quadro destravado');
  }

  function acoesDe(id) {
    const edita = pode();
    if (ehSeta(id)) {
      const s = b.setaPorId.get(id);
      return !edita ? [] : [
        { id: 'rotulo', rotulo: App.t('Texto da seta'), ico: ICO.rotulo, fn: () => rotular(id) },
        { id: 'cor', rotulo: App.t('Cor'), ico: icone('paleta'), painel: 'cor' },
        { id: 'traco', rotulo: App.t('Tracejada'), ico: ICO.tracejada, ligado: s.traco === 'tracejado', fn: () => mudar([id], { traco: s.traco === 'tracejado' ? 'cheio' : 'tracejado' }) },
        { id: 'pontas', rotulo: App.t('Pontas'), ico: ICO[s.pontas], painel: 'pontas' },
        { id: 'excluir', rotulo: App.t('Excluir'), ico: icone('lixeira'), perigo: true, fn: () => excluir([id]) }];
    }
    const c = b.porId.get(id);
    if (!c) return [];
    const a = alvoDe(c), abre = c.t === 'link' ? !!c.url : !!a && a.situacao === 'vivo';
    return [
      c.t === 'texto' ? edita && { id: 'editar', rotulo: App.t('Editar texto'), ico: icone('lapis'), fn: () => editarTexto(id) } : abre && { id: 'abrir', rotulo: App.t(c.t === 'link' ? 'Abrir link' : 'Abrir'), ico: c.t === 'link' ? icone('ext') : ICO.abrir, fn: () => abrirCard(id) },
      edita && c.t === 'link' && { id: 'link', rotulo: App.t('Editar link'), ico: icone('lapis'), fn: () => C.pedirLink(c, dados => { if (b && b.porId.has(id)) mudar([id], dados); }) },
      edita && { id: 'ligar', rotulo: App.t('Ligar'), ico: ICO.ligar, fn: () => comecarLigar(id) },
      edita && { id: 'cor', rotulo: App.t('Cor'), ico: icone('paleta'), painel: 'cor' },
      edita && { id: 'duplicar', rotulo: App.t('Duplicar'), ico: icone('copy'), fn: () => duplicar([id]) },
      { id: 'perto', rotulo: App.t('Ver de perto'), ico: ICO.perto, fn: () => verCard(id) },
      edita && { id: 'excluir', rotulo: App.t('Excluir'), ico: icone('lixeira'), perigo: true, fn: () => excluir([id]) }
    ].filter(Boolean);
  }
  const PONTAS = [['fim', 'Ponta no fim'], ['ambas', 'Ponta nos dois lados'], ['nenhuma', 'Sem ponta']];
  function pintarAcoes() {
    const id = b.editando || b.ligando ? null : unico(), r = id && (b.porId.get(id) || b.setaPorId.get(id)), lista = r ? acoesDe(id) : [];
    const foco = App.u.chaveFoco(b.acoes);
    b.acoes.hidden = !lista.length;
    b.raiz.classList.toggle('qd-tem-sel', !!lista.length);
    b.raiz.classList.toggle('qd-painel', !!lista.length && !!b.painel);
    if (!lista.length) { b.acoes.innerHTML = ''; b.acoesSig = ''; return; }
    b.acoes.setAttribute('aria-label', App.t(ehSeta(id) ? 'Ações da seta' : 'Ações do card'));
    const botao = (chave, rotulo, ico, extra = '') => `<button type="button" class="qd-bt" data-qa="${chave}" data-foco="qa:${chave}" aria-label="${esc(rotulo)}" title="${esc(rotulo)}"${extra}>${ico}</button>`;
    const voltar = botao('voltar', App.t('Voltar às ações'), ICO.volta);
    const html = b.painel === 'cor' ? `${voltar}<div class="qd-cores">${['', ...App.CORES].map(k => botao('cor:' + k, k ? App.corCampo.nome(k) : App.t('Sem cor'), `<i style="--c:${k ? cv(k) : 'transparent'}"></i>`, ` aria-pressed="${r.cor === k}"`)).join('')}</div>`
      : b.painel === 'pontas' ? voltar + PONTAS.map(([k, n]) => botao('ponta:' + k, App.t(n), ICO[k], ` aria-pressed="${r.pontas === k}"`)).join('')
        : lista.map(x => botao(x.id, x.rotulo, x.ico, `${'ligado' in x ? ` aria-pressed="${x.ligado}"` : ''}${x.painel ? ' aria-haspopup="true"' : ''}${x.perigo ? ' data-perigo' : ''}`)).join('');
    if (html === b.acoesSig) return;
    b.acoesSig = html;
    b.acoes.innerHTML = html;
    b.acoesW = b.acoes.offsetWidth;
    b.acoesH = b.acoes.offsetHeight;
    if (foco) App.u.focarChave(b.acoes, foco, { preventScroll: true });
    lugarAcoes();
  }
  function clicarAcao(chave) {
    const id = unico();
    if (!id) return;
    const abrirPainel = (nome, foco) => { b.painel = nome; pintarAcoes(); App.u.focarChave(b.acoes, foco, { preventScroll: true }); };
    if (chave === 'voltar') return abrirPainel('', 'qa:' + b.painel);
    if (chave.startsWith('cor:')) return mudar([id], { cor: chave.slice(4) });
    if (chave.startsWith('ponta:')) return mudar([id], { pontas: chave.slice(6) });
    const x = acoesDe(id).find(k => k.id === chave);
    if (!x) return undefined;
    return x.painel ? abrirPainel(x.painel, 'qa:voltar') : x.fn();
  }

  function cardEm(p, menos) {
    for (let i = b.cards.length - 1; i >= 0; i--) if (b.cards[i].id !== menos && b.cards[i].t !== 'grupo' && G.contem(geo(b.cards[i].id), p)) return b.cards[i].id;
    return null;
  }
  function apontar(id) {
    if (b.apontado === id) return;
    for (const k of [b.apontado, id]) { const el = k && elDe(k); if (el) el.classList.toggle('qd-destino', k === id); }
    b.apontado = id;
  }
  function capturar(id) { try { b.palco.setPointerCapture(id); } catch (err) {} }
  function comecarArraste(g) {
    guardarPassos();
    g.tipo = 'arrastar';
    if (!b.sel.has(g.card)) selecionar([g.card]);
    g.ids = [...b.sel].filter(id => b.porId.has(id));
    g.base = new Map(g.ids.map(id => [id, soRet(geo(id))]));
    g.m0 = mundo(g.p0);
    b.raiz.classList.add('qd-arrastando');
    for (const id of g.ids) elDe(id).classList.add('qd-erguido');
  }
  function beirada(p) {
    const f = (v, total) => (v < BORDA ? (BORDA - v) / 4 : v > total - BORDA ? -(v - total + BORDA) / 4 : 0), dx = G.limitar(f(p.x, b.rect.width), -14, 14), dy = G.limitar(f(p.y, b.rect.height), -14, 14);
    if (!dx && !dy) return;
    b.vista = { ...b.vista, x: b.vista.x + dx, y: b.vista.y + dy };
    agendar();
  }
  function passoDoGesto() {
    const g = b.gesto;
    if (g.tipo === 'vista') { b.vista = { ...b.vista, x: g.v0.x + g.p.x - g.p0.x, y: g.v0.y + g.p.y - g.p0.y }; return; }
    if (g.tipo === 'pinca') {
      const [p, q] = [...b.dedos.values()], c = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, z = G.limitar(g.z0 * Math.hypot(p.x - q.x, p.y - q.y) / g.d0, ZOOM_MIN, ZOOM_MAX);
      b.vista = { z, x: c.x - g.m0.x * z, y: c.y - g.m0.y * z };
      return;
    }
    if (g.tipo === 'espera' || g.tipo === 'erguido') return;
    if (g.moveu) beirada(g.p);
    const m = mundo(g.p), dx = m.x - g.m0.x, dy = m.y - g.m0.y;
    if (g.tipo === 'arrastar') for (const [id, r] of g.base) moverNaTela(id, { ...r, x: Math.round(r.x + dx), y: Math.round(r.y + dy) });
    else if (g.tipo === 'tamanho') moverNaTela(g.card, { ...g.r0, w: Math.round(G.limitar(g.r0.w + dx, Q.LADO_MIN * 2, Q.LADO_MAX)), h: Math.round(G.limitar(g.r0.h + dy, Q.LADO_MIN, Q.LADO_MAX)) });
    else if (g.tipo === 'seta') {
      const c = G.setaSolta(geo(g.card), g.lado, m);
      b.previa.setAttribute('d', c.d);
      b.previaPonta.setAttribute('d', c.cabecas);
      b.previa.parentNode.removeAttribute('hidden');
      apontar(cardEm(m, g.card));
    }
  }
  function limparGesto() {
    const g = b.gesto;
    b.gesto = null;
    if (g) clearTimeout(g.timer);
    b.raiz.classList.remove('qd-arrastando');
    b.camadaCards.querySelectorAll('.qd-erguido').forEach(el => el.classList.remove('qd-erguido'));
    b.previa.parentNode.setAttribute('hidden', '');
    apontar(null);
    return g;
  }
  function cancelarGesto() {
    const g = limparGesto();
    if (!g) return;
    if (g.tipo === 'arrastar' || g.tipo === 'tamanho') {
      const ids = [...b.solta.keys()];
      b.solta.clear();
      for (const id of ids) if (b.porId.has(id)) { moverNaTela(id, soRet(b.porId.get(id))); b.solta.delete(id); }
    }
    marcas();
  }

  function aoDescer(ev) {
    if (ev.target.closest('.qd-edit')) return;
    b.toque = ev.pointerType !== 'mouse';
    b.raiz.classList.toggle('qd-toque', b.toque);
    b.rect = b.palco.getBoundingClientRect();
    b.engolir = false;
    viaTeclado = false;
    if (b.editando) terminarEdicao();
    if (b.voo) { cancelAnimationFrame(b.voo); b.voo = 0; }
    const p = local(ev);
    b.dedos.set(ev.pointerId, p);
    if (b.dedos.size === 2 && b.toque) {
      cancelarGesto();
      const [q, r] = [...b.dedos.values()];
      b.gesto = { tipo: 'pinca', z0: b.vista.z, d0: Math.max(20, Math.hypot(q.x - r.x, q.y - r.y)), m0: mundo({ x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 }) };
      b.engolir = true;
      for (const id of b.dedos.keys()) capturar(id);
      return;
    }
    if (b.dedos.size > 1) return;
    const g = { id: ev.pointerId, p0: p, p, toque: b.toque, tipo: 'espera', moveu: false, card: null, seta: null };
    b.gesto = g;
    if (ev.button === 1) { ev.preventDefault(); g.tipo = 'vista'; g.v0 = b.vista; capturar(ev.pointerId); return; }
    if (ev.button !== 0) { b.gesto = null; b.dedos.delete(ev.pointerId); return; }
    const alca = ev.target.closest('[data-alca]');
    if (alca && pode()) {
      guardarPassos();
      ev.preventDefault();
      g.card = alca.closest('.qd-marca') === b.marcaSel ? unico() : b.hover;
      g.m0 = mundo(p);
      if (alca.dataset.alca === 'tamanho') { g.tipo = 'tamanho'; g.r0 = soRet(geo(g.card)); b.raiz.classList.add('qd-arrastando'); }
      else { g.tipo = 'seta'; g.lado = alca.dataset.alca; }
      capturar(ev.pointerId);
      return;
    }
    const card = ev.target.closest('.qd-card'), seta = ev.target.closest('.qd-seta, .qd-rot');
    g.card = card && card.dataset.id;
    g.seta = !card && seta && (seta.dataset.id || seta.dataset.seta);
    if (g.toque && g.card && pode() && !b.ligando && !b.sel.has(g.card)) g.timer = setTimeout(() => {
      if (b.gesto !== g || g.tipo !== 'espera') return;
      b.engolir = true;
      comecarArraste(g);
      capturar(g.id);
      if (navigator.vibrate) navigator.vibrate(10);
      marcas();
    }, SEGURAR);
  }
  function aoMover(ev) {
    if (!b.dedos.has(ev.pointerId)) { if (ev.pointerType === 'mouse') pairar(ev); return; }
    const p = local(ev), g = b.gesto;
    b.dedos.set(ev.pointerId, p);
    if (!g) return;
    if (g.tipo === 'pinca') { agendar(); return; }
    if (g.id !== ev.pointerId) return;
    g.p = p;
    if (!g.moveu) {
      if (Math.hypot(p.x - g.p0.x, p.y - g.p0.y) < (g.toque ? FOLGA_TOQUE : FOLGA_MOUSE)) return;
      g.moveu = true;
      b.engolir = true;
      clearTimeout(g.timer);
      if (g.tipo === 'espera') {
        if (g.card && pode() && !b.ligando && (!g.toque || b.sel.has(g.card))) comecarArraste(g);
        else { g.tipo = 'vista'; g.v0 = b.vista; g.p0 = p; }
        capturar(ev.pointerId);
      }
      marcas();
    }
    agendar();
  }
  function aoSoltar(ev) {
    if (!b.dedos.delete(ev.pointerId)) return;
    const g = b.gesto;
    if (!g) return;
    if (g.tipo === 'pinca') {
      const resta = [...b.dedos][0];
      b.gesto = resta ? { id: resta[0], p0: resta[1], p: resta[1], tipo: 'vista', v0: b.vista, toque: true, moveu: true } : null;
      return;
    }
    if (g.id !== ev.pointerId) return;
    if (b.quadroRaf) { cancelAnimationFrame(b.quadroRaf); b.quadroRaf = 0; passoDoGesto(); mostrarVista(); }
    const destino = b.apontado;
    limparGesto();
    if (g.tipo === 'espera') tocar(g, ev);
    else if (g.tipo === 'arrastar' || g.tipo === 'tamanho') { soltarNoLugar(g.tipo === 'arrastar' && g.moveu); const el = elDe(g.card); if (el) el.focus({ preventScroll: true }); }
    else if (g.tipo === 'seta' && g.moveu) { if (destino) criarLigacao(g.card, destino, g.lado); else if (!G.contem(geo(g.card), mundo(g.p))) proximo(g.card, g.lado, mundo(g.p)); }
    marcas();
  }
  function tocar(g, ev) {
    const id = g.card || g.seta || '', u = b.ultimo, duplo = !!u && u.id === id && ev.timeStamp - u.t < DUPLO && Math.hypot(u.p.x - g.p.x, u.p.y - g.p.y) < 24;
    b.ultimo = duplo ? null : { id, t: ev.timeStamp, p: g.p };
    if (b.ligando) {
      if (g.card === b.ligando.de) return;
      const de = pararLigar();
      b.ultimo = null;
      if (g.card) criarLigacao(de, g.card); else proximo(de, null, mundo(g.p));
      return;
    }
    if (ev.target.closest && ev.target.closest('a, button')) return;
    if (g.card) { if (duplo) abrirCard(g.card); else selecionar([g.card], true); } else if (g.seta) { selecionar([g.seta], true); if (duplo) rotular(g.seta); }
    else if (duplo && pode()) novoTexto(mundo(g.p));
    else { selecionar([]); b.palco.focus({ preventScroll: true }); }
  }
  function pairar(ev) {
    const m = ev.target.closest('.qd-marca'), card = ev.target.closest('.qd-card');
    const id = m ? (m === b.marcaHover ? b.hover : null) : card && card.dataset.id ? card.dataset.id : null;
    if (id === b.hover) return;
    b.hover = id;
    marcas();
  }
  let roda = { t: 0, painel: false };
  function aoRodar(ev) {
    ev.preventDefault();
    if (b.voo) { cancelAnimationFrame(b.voo); b.voo = 0; }
    const k = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? b.rect.height : 1, dx = ev.deltaX * k, dy = ev.deltaY * k;
    if (ev.timeStamp - roda.t > 300) roda.painel = ev.deltaMode === 0 && (dx !== 0 || Math.abs(dy) < 50 || !Number.isInteger(ev.deltaY));
    roda.t = ev.timeStamp;
    if (ev.ctrlKey || ev.metaKey || !(roda.painel || ev.shiftKey)) {
      const p = local(ev), z = G.limitar(b.vista.z * Math.exp(-G.limitar(dy, -100, 100) * (ev.ctrlKey && Math.abs(dy) < 50 ? .01 : .002)), ZOOM_MIN, ZOOM_MAX), m = mundo(p);
      b.vista = { z, x: p.x - m.x * z, y: p.y - m.y * z };
    } else b.vista = { ...b.vista, x: b.vista.x - (ev.shiftKey && !dx ? dy : dx), y: b.vista.y - (ev.shiftKey && !dx ? 0 : dy) };
    agendar();
  }

  let viaTeclado = false;
  const livre = () => !!b && b.raiz.isConnected && !document.querySelector('dialog[open]') && !App.menu.aberto();
  function teclar(ev) {
    viaTeclado = true;
    if (!livre() || ev.isComposing || ev.defaultPrevented) return;
    const feito = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (b.editando) {
      if (ev.key === 'Escape' || (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))) { feito(); terminarEdicao(true); }
      return;
    }
    const alvo = document.activeElement, dentro = b.raiz.contains(alvo) || alvo === document.body;
    if (!dentro || App.u.editando(alvo)) return;
    if (ev.key === 'Escape') {
      if (b.gesto) { feito(); cancelarGesto(); } else if (b.ligando) { feito(); const de = pararLigar(); irParaNo(de); }
      else if (b.painel) { feito(); clicarAcao('voltar'); } else if (b.sel.size) { feito(); guardarPassos(); selecionar([]); b.palco.focus({ preventScroll: true }); }
      return;
    }
    if (!b.palco.contains(alvo)) return;
    const no = alvo.closest('.qd-card, .qd-seta'), id = no && no.dataset.id, passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], comando = ev.ctrlKey || ev.metaKey;
    if (ev.altKey) return;
    if (ev.key === 'Tab' && !comando) {
      const lista = ordem(), i = id ? lista.indexOf(id) : -1, prox = id ? lista[i + (ev.shiftKey ? -1 : 1)] : ev.shiftKey ? null : lista[0];
      if (!prox) return;
      feito();
      guardarPassos();
      if (b.ligando) { b.parada = prox; if (!elDe(prox)) pintarVisiveis(false); elDe(prox).focus({ preventScroll: true }); if (b.porId.has(prox)) trazerParaVista(geo(prox)); } else irParaNo(prox);
      return;
    }
    if (passo) {
      feito();
      const n = ev.shiftKey ? PASSO * 5 : PASSO;
      if (id && b.porId.has(id) && !b.ligando) { if (pode()) empurrar(id, passo[0] * n, passo[1] * n, comando); else anunciar('Quadro travado'); }
      else irPara({ ...b.vista, x: b.vista.x - passo[0] * n * 6, y: b.vista.y - passo[1] * n * 6 }, true);
      return;
    }
    if (comando) return;
    if (ev.key === '+' || ev.key === '=') { feito(); zoomPor(1.25); return; }
    if (ev.key === '-') { feito(); zoomPor(.8); return; }
    if (!id) return;
    if (ev.key === 'Enter' && alvo === no) {
      feito();
      if (b.ligando) { if (b.porId.has(id) && id !== b.ligando.de) { const de = pararLigar(); criarLigacao(de, id); irParaNo(id); } } else if (ehSeta(id)) rotular(id); else abrirCard(id);
    } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && !b.ligando) { feito(); if (pode()) excluir([id]); else anunciar('Quadro travado'); }
    else if (/^l$/i.test(ev.key) && b.porId.has(id) && !b.ligando) { feito(); if (pode()) comecarLigar(id); else anunciar('Quadro travado'); }
  }
  function teclarDesfazer(ev) {
    if (!livre() || ev.defaultPrevented || ev.altKey || !(ev.ctrlKey || ev.metaKey) || App.u.editando(ev.target)) return;
    const k = ev.key.toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    ev.preventDefault();
    if (k === 'y' || ev.shiftKey) refazer(); else desfazer();
  }

  const FERRAMENTAS = () => ['texto', 'nota', 'item', 'projeto', 'link'].filter(t => (t !== 'nota' || App.modulos.ligado('notas')) && (t !== 'projeto' || App.modulos.ligado('projetos')));
  function menuDoPalco(alvo) {
    if (!b) return null;
    const no = alvo.closest('.qd-card, .qd-seta, .qd-rot'), id = no && (no.dataset.id || no.dataset.seta);
    if (id && (b.porId.has(id) || ehSeta(id))) {
      selecionar([id], true);
      return acoesDe(id).map(x => ({ rotulo: x.rotulo, perigo: x.perigo, fn: x.painel ? () => clicarAcao(x.id) : x.fn }));
    }
    const p = b.gestoMenu ? mundo(b.gestoMenu) : null;
    return [...(pode() ? [...FERRAMENTAS().map(t => ({ rotulo: App.t(C.TIPOS[t].nome), fn: () => adicionar(t, p) })), 'sep'] : []),
      { rotulo: App.t('Ver tudo'), fn: () => verTudo() }, { rotulo: App.t(travado() ? 'Destravar quadro' : 'Travar quadro'), fn: () => travar(!travado()) }];
  }

  function encerrar() {
    if (!b) return;
    if (b.gesto) cancelarGesto();
    guardarPassos();
    if (b.editando) { const e = b.editando; b.editando = null; e.aoFim(e.ta.value); App.salvarAgora(); }
    cancelAnimationFrame(b.quadroRaf);
    cancelAnimationFrame(b.voo);
    clearTimeout(b.pouso);
    b.soltar.forEach(f => f());
    b = null;
  }

  function abrirQuadro(el, id) {
    encerrar();
    const q = A.ativo(id), raiz = document.createElement('div');
    raiz.className = 'visao-quadro';
    const ajuda = App.u.id('qda'), ib = (chave, rotulo, ico, extra = '') => `<button type="button" class="botao-icone" data-qt="${chave}" data-foco="qt:${chave}" aria-label="${T(rotulo)}" title="${T(rotulo)}"${extra}>${ico}</button>`;
    raiz.innerHTML = `<header class="qd-cabeca">
        <a class="botao-icone" href="#/quadros" aria-label="${T('Voltar para Quadros')}" title="${T('Voltar para Quadros')}">${ICO.volta}</a>
        <h1 class="qd-nome"><button type="button" data-qt="nome" data-foco="qt:nome" title="${T('Renomear quadro')}"></button></h1>
        ${ib('desfazer', 'Desfazer', ICO.desfazer)}${ib('refazer', 'Refazer', ICO.refazer)}${ib('trava', 'Travar quadro', '', ' aria-pressed="false"')}${ib('mais', 'Mais opções', icone('mais'), ' aria-haspopup="menu"')}
      </header>
      <div class="qd-area">
        <div class="qd-barra" role="group" aria-label="${T('Adicionar ao quadro')}">${FERRAMENTAS().map(t => `<button type="button" data-qn="${t}" data-foco="qn:${t}">${icone(C.TIPOS[t].icone)}<span>${T(C.TIPOS[t].nome)}</span></button>`).join('')}</div>
        <div class="qd-faixa" hidden><span></span><button type="button" class="link forte" data-qt="faixa"></button></div>
        <div class="qd-zoom" role="group" aria-label="${T('Zoom')}">${ib('mais-zoom', 'Aproximar', icone('plus'))}<button type="button" class="botao-icone qd-pct" data-qt="cem" title="${T('Voltar a 100%')}"><span class="visually-hidden">${T('Voltar a 100%')}: </span><span data-qd-pct></span></button>${ib('menos-zoom', 'Afastar', ICO.menos)}${ib('tudo', 'Ver tudo', ICO.tudo)}</div>
        <div class="qd-palco" tabindex="0" role="application" aria-describedby="${ajuda}">
          <div class="qd-fundo" aria-hidden="true"></div>
          <div class="qd-mundo"><svg class="qd-setas" width="1" height="1"><g class="qd-previa" hidden><path class="qd-seta-linha"/><path class="qd-seta-ponta"/></g></svg><div class="qd-rotulos"></div><div class="qd-cards"></div></div>
          <div class="qd-marca" data-marca="hover" aria-hidden="true" hidden></div><div class="qd-marca" data-marca="sel" aria-hidden="true" hidden></div>
          <div class="qd-vazio vazio" hidden><p class="vazio-tit">${T('Quadro vazio')}</p><p class="vazio-txt"></p></div>
        </div>
        <div class="qd-acoes" role="group" hidden></div>
        <p class="visually-hidden" id="${ajuda}">${T('Tab passa pelos cards e setas. Setas do teclado movem o card, com Shift mais rápido e com Ctrl mudam o tamanho. Enter abre, L liga a outro card, Delete exclui, Esc cancela.')}</p>
        <p class="visually-hidden" role="status" aria-live="polite" data-qd-voz></p>
      </div>`;
    el.append(raiz);
    const s = x => raiz.querySelector(x), alcas = ['cima', 'direita', 'baixo', 'esquerda'].map(l => `<span class="qd-alca" data-alca="${l}"></span>`).join('');
    s('[data-marca=hover]').innerHTML = alcas;
    s('[data-marca=sel]').innerHTML = `${alcas}<span class="qd-canto" data-alca="tamanho"></span>`;
    b = { id, raiz, palco: s('.qd-palco'), mundo: s('.qd-mundo'), fundo: s('.qd-fundo'), svg: s('.qd-setas'), camadaRot: s('.qd-rotulos'), camadaCards: s('.qd-cards'), previa: s('.qd-previa path'), previaPonta: s('.qd-previa path + path'),
      marcaSel: s('[data-marca=sel]'), marcaHover: s('[data-marca=hover]'), acoes: s('.qd-acoes'), barra: s('.qd-barra'), faixa: s('.qd-faixa'), vazio: s('.qd-vazio'), voz: s('[data-qd-voz]'), pct: s('[data-qd-pct]'),
      topo: { nome: s('[data-qt=nome]'), desfazer: s('[data-qt=desfazer]'), refazer: s('[data-qt=refazer]'), trava: s('[data-qt=trava]') },
      hist: H.de(id, () => { if (b && b.id === id) pintarTopo(); }), nosC: new Map(), nosS: new Map(), solta: new Map(), sel: new Set(), dedos: new Map(), vista: vistas.get(id) || { x: 0, y: 0, z: 1 },
      parada: null, hover: null, ligando: null, gesto: null, editando: null, painel: '', apontado: null, toque: matchMedia('(hover: none)').matches, travado: q.travado, soltar: [], rect: null };
    raiz.classList.toggle('qd-toque', b.toque);
    b.rect = b.palco.getBoundingClientRect();
    const ouvir = (quem, tipo, fn, opc) => { quem.addEventListener(tipo, fn, opc); b.soltar.push(() => quem.removeEventListener(tipo, fn, opc)); };
    ouvir(b.palco, 'pointerdown', aoDescer);
    ouvir(b.palco, 'pointermove', aoMover);
    ouvir(b.palco, 'pointerup', aoSoltar);
    ouvir(b.palco, 'pointercancel', ev => { if (b.dedos.delete(ev.pointerId)) cancelarGesto(); });
    ouvir(b.palco, 'pointerleave', () => { if (!b.gesto && b.hover) { b.hover = null; marcas(); } });
    ouvir(b.palco, 'wheel', aoRodar, { passive: false });
    ouvir(b.palco, 'dragstart', ev => ev.preventDefault());
    ouvir(b.palco, 'mousedown', ev => { if (ev.button === 1) ev.preventDefault(); });
    ouvir(b.palco, 'scroll', () => { b.palco.scrollLeft = b.palco.scrollTop = 0; });
    ouvir(b.palco, 'focusin', ev => {
      const no = ev.target.closest('.qd-card[data-id], .qd-seta');
      if (no && ev.target === no && !b.dedos.size && !b.ligando && !b.sel.has(no.dataset.id)) selecionar([no.dataset.id]);
    });
    ouvir(b.palco, 'click', ev => {
      if (b.engolir) { ev.preventDefault(); ev.stopPropagation(); return; }
      if (!ev.target.closest('[data-qd=restaurar]') || !pode()) return;
      const c = b.porId.get(ev.target.closest('.qd-card').dataset.id), msg = C.restaurar(c);
      if (msg) App.toast(msg);
    }, true);
    ouvir(b.palco, 'contextmenu', ev => {
      if ((ev.pointerType || (b.toque ? 'touch' : 'mouse')) === 'touch' || b.editando) { if (!b.editando) { ev.preventDefault(); ev.stopPropagation(); } return; }
      b.gestoMenu = ev.clientX || ev.clientY ? local(ev) : null;
    });
    ouvir(raiz, 'click', ev => {
      const x = ev.target.closest('[data-qt], [data-qn], [data-qa]');
      if (!x) return;
      if (x.dataset.qa !== undefined) { clicarAcao(x.dataset.qa); return; }
      if (x.dataset.qn) { adicionar(x.dataset.qn); return; }
      const r = x.getBoundingClientRect();
      ({ nome: () => pode() && L.renomear(b.id), desfazer: () => desfazer(), refazer, trava: () => travar(!travado()), mais: () => App.menu.abrir(r.right - 200, r.bottom + 4, L.menu(b.id, true), x),
        faixa: () => { if (b.ligando) irParaNo(pararLigar()); else travar(false); }, cem: () => zoomEm(meioDaTela(), 1), 'mais-zoom': () => zoomPor(1.25), 'menos-zoom': () => zoomPor(.8), tudo: () => verTudo() })[x.dataset.qt]();
    });
    ouvir(raiz, 'mousedown', ev => { if (b.editando && ev.target.closest('.qd-barra, .qd-zoom')) terminarEdicao(); });
    ouvir(document, 'keydown', teclar, true);
    ouvir(document, 'keydown', teclarDesfazer);
    ouvir(window, 'pagehide', () => { guardarPassos(); terminarEdicao(); });
    ouvir(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') { guardarPassos(); terminarEdicao(); } });
    const medida = new ResizeObserver(() => {
      if (!b || !b.raiz.isConnected) return;
      const r = b.palco.getBoundingClientRect(), mudou = r.width !== b.rect.width || r.height !== b.rect.height;
      b.rect = r;
      if (mudou) { b.pintadoEm = null; agendar(); }
    });
    medida.observe(b.palco);
    b.soltar.push(() => medida.disconnect());
    ler();
    if (!vistas.has(id)) verTudo(true);
    pintar();
    mostrarVista();
    pousar();
  }

  App.registrarVisao('quadro', { titulo: 'Quadros', render(el, params) { abrirQuadro(el, params.quadroId); } });

  App.on('rota', () => { if (b && !b.raiz.isConnected) encerrar(); });
  App.on('mudou', () => {
    if (!b || !b.raiz.isConnected) return;
    if (!A.ativo(b.id)) { App.ir('#/quadros'); return; }
    pintar();
  });
  App.on('dia', () => { if (b && b.raiz.isConnected) pintar(); });

  App.quadroTela = { menuDoPalco, novoCard: () => { if (b) adicionar('texto'); } };
})();
