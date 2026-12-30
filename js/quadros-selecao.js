(function () {
  'use strict';
  const K = App.quadroNucleo, A = App.quadros, G = App.quadrosGeo, C = App.quadrosCards, Q = App.u.QUADRO;

  Object.assign(App.I18N.en, {
    'Novo grupo': 'New group', 'Nome do grupo': 'Group name', 'Grupo criado': 'Group created', 'Os cards estão longe demais para um grupo só.': 'The cards are too far apart for one group.', 'Colado': 'Pasted', 'Duplicado': 'Duplicated',
    'Cards alinhados': 'Cards aligned', 'Tudo selecionado': 'Everything selected', 'Alinhar à grade ligado': 'Snap to grid on', 'Alinhar à grade desligado': 'Snap to grid off',
    'O texto colado passou do limite e foi cortado em {n} caracteres.': 'The pasted text was over the limit and was cut at {n} characters.',
    'Nota criada em Notas': 'Note created in Notes', '{n} notas criadas em Notas': '{n} notes created in Notes', 'Tarefa criada em Tarefas': 'Task created in Tasks', '{n} tarefas criadas em Tarefas': '{n} tasks created in Tasks'
  });

  const CHAVE = 'organizador-quadro-tela', FOLGA_GRUPO = 24, TOPO_GRUPO = 44, TITULO_MAX = 200;
  K.GRADE = 24;
  const lerTela = () => { try { const o = JSON.parse(localStorage.getItem(CHAVE)); return o && typeof o === 'object' ? { grade: o.grade === true, mapa: typeof o.mapa === 'boolean' ? o.mapa : null } : { grade: false, mapa: null }; } catch (err) { return { grade: false, mapa: null }; } };
  K.tela = lerTela();
  K.grudar = v => Math.round(v / K.GRADE) * K.GRADE;
  K.gradeLigada = () => K.quadro().grade ?? K.tela.grade;
  K.alternarGrade = () => { const grade = !K.gradeLigada(); A.atualizar(K.b.id, { grade }); App.salvarAgora(); K.anunciar(grade ? 'Alinhar à grade ligado' : 'Alinhar à grade desligado'); };

  const card = id => K.b.porId.get(id);
  const ehGrupo = id => card(id).t === 'grupo';
  function dentroDe(id, grupo) {
    const r = K.geo(id), g = K.geo(grupo);
    if (id === grupo) return false;
    if (!ehGrupo(id)) return G.contem(g, { x: r.x + r.w / 2, y: r.y + r.h / 2 });
    return r.w * r.h < g.w * g.h && r.x >= g.x && r.y >= g.y && r.x + r.w <= g.x + g.w && r.y + r.h <= g.y + g.h;
  }
  K.cardsSel = () => [...K.b.sel].filter(id => K.b.porId.has(id));
  K.comConteudo = ids => {
    const todos = new Set(ids);
    for (const g of ids) if (ehGrupo(g)) for (const c of K.b.cards) if (!todos.has(c.id) && dentroDe(c.id, g)) todos.add(c.id);
    return [...todos];
  };
  K.selecionarConteudo = id => {
    const dentro = K.comConteudo([id]).filter(k => k !== id);
    K.modoSelecao(true);
    K.selecionar(dentro, true);
  };
  K.selecionarTudo = () => {
    if (!K.b.cards.length) return;
    K.modoSelecao(true);
    K.selecionar(K.b.cards.map(c => c.id));
    K.b.palco.focus({ preventScroll: true });
    K.anunciar('Tudo selecionado');
  };
  K.passoDaCaixa = (g, m) => {
    const { b } = K, r = { x: Math.min(g.m0.x, m.x), y: Math.min(g.m0.y, m.y), x2: Math.max(g.m0.x, m.x), y2: Math.max(g.m0.y, m.y) }, { x, y, z } = b.vista;
    b.laco.hidden = false;
    b.laco.style.transform = `translate(${r.x * z + x}px, ${r.y * z + y}px)`;
    b.laco.style.width = (r.x2 - r.x) * z + 'px';
    b.laco.style.height = (r.y2 - r.y) * z + 'px';
    const nova = new Set(g.antes);
    for (const c of b.cards) {
      const dentro = c.t === 'grupo' ? c.x >= r.x && c.y >= r.y && c.x + c.w <= r.x2 && c.y + c.h <= r.y2 : c.x < r.x2 && c.x + c.w > r.x && c.y < r.y2 && c.y + c.h > r.y;
      if (dentro) nova.add(c.id);
    }
    const antes = b.sel;
    b.sel = nova;
    for (const id of new Set([...antes, ...nova])) if (antes.has(id) !== nova.has(id) && b.nosC.has(id)) K.marcarCard(id, b.nosC.get(id).el);
  };

  function unidades() {
    const ids = K.cardsSel(), grupos = ids.filter(ehGrupo);
    return ids.filter(id => !grupos.some(g => dentroDe(id, g)));
  }
  K.daParaEspacar = () => unidades().length > 2;
  K.alinhar = modo => {
    K.guardarPassos();
    const ids = unidades(), t = G.caixa(ids.map(K.geo)), eixo = ['esquerda', 'centro', 'direita', 'horizontal'].includes(modo) ? ['x', 'w'] : ['y', 'h'], [p, l] = eixo;
    if (!K.pode() || ids.length < 2) return;
    const novo = new Map();
    if (modo === 'horizontal' || modo === 'vertical') {
      const fila = ids.slice().sort((a, c) => K.geo(a)[p] + K.geo(a)[l] / 2 - K.geo(c)[p] - K.geo(c)[l] / 2), vao = (t[l] - fila.reduce((s, id) => s + K.geo(id)[l], 0)) / (fila.length - 1);
      let onde = t[p];
      for (const id of fila) { novo.set(id, onde); onde += K.geo(id)[l] + vao; }
    } else {
      const parte = { esquerda: 0, topo: 0, centro: .5, meio: .5, direita: 1, base: 1 }[modo];
      for (const id of ids) novo.set(id, t[p] + (t[l] - K.geo(id)[l]) * parte);
    }
    const lugares = new Map();
    for (const [id, v] of novo) for (const k of K.comConteudo([id])) if (!lugares.has(k)) lugares.set(k, { id: k, x: card(k).x, y: card(k).y, [p]: Math.round(card(k)[p] + v - K.geo(id)[p]) });
    K.acao(() => A.mover([...lugares.values()]));
    App.salvarAgora();
    K.anunciar('Cards alinhados');
  };

  const pedirNome = (titulo, valor, pronto) => { const dono = K.b.id; C.pedirTexto({ titulo: App.t(titulo), rotulo: App.t('Nome do grupo'), valor, max: Q.NOME_MAX, pronto: texto => { if (K.b && K.b.id === dono) pronto(texto); } }); };
  K.novoGrupo = centro => pedirNome('Novo grupo', '', texto => K.criarCard({ t: 'grupo', texto }, centro));
  K.renomearGrupo = id => pedirNome('Renomear grupo', card(id).texto, texto => { if (K.b.porId.has(id)) K.mudar([id], { texto }); });
  K.agrupar = () => {
    K.guardarPassos();
    const ids = K.cardsSel();
    if (!K.pode()) { K.anunciar('Quadro travado'); return; }
    if (ids.length < 2) return;
    pedirNome('Novo grupo', '', texto => {
      const vivos = ids.filter(id => K.b.porId.has(id)), r = G.caixa(vivos.map(K.geo));
      if (!r) return;
      const lugar = { x: r.x - FOLGA_GRUPO, y: r.y - TOPO_GRUPO, w: r.w + 2 * FOLGA_GRUPO, h: r.h + TOPO_GRUPO + FOLGA_GRUPO };
      if (lugar.w > Q.LADO_MAX || lugar.h > Q.LADO_MAX) { App.toast(App.t('Os cards estão longe demais para um grupo só.')); return; }
      const { saida } = K.acao(() => A.criarCard(K.b.id, { t: 'grupo', texto, ...lugar }));
      if (!saida) return;
      App.salvarAgora();
      K.modoSelecao(false);
      K.selecionar([saida.id], true);
      K.anunciar('Grupo criado');
    });
  };

  let copia = null;
  K.temCopia = () => !!copia;
  function juntar(ids) {
    const { b } = K, cards = K.comConteudo(ids.filter(id => b.porId.has(id))).map(card).sort((p, q) => p.z - q.z), lugar = new Map(cards.map((c, i) => [c.id, i]));
    return {
      cards: cards.map(({ t, ref, texto, url, x, y, w, h, cor }) => ({ t, ref, texto, url, x, y, w, h, cor })),
      setas: b.setas.filter(s => lugar.has(s.de) && lugar.has(s.para)).map(({ de, para, ladoDe, ladoPara, rotulo, cor, traco, pontas }) => ({ de: lugar.get(de), para: lugar.get(para), ladoDe, ladoPara, rotulo, cor, traco, pontas })),
      principais: ids.filter(id => lugar.has(id)).map(id => lugar.get(id)), nomes: cards.map(c => c.texto || K.nomeDe(c.id))
    };
  }
  function lugarDoConjunto(conjunto, dx, dy) {
    if (!conjunto.cards.some(c => c.t === 'grupo')) return [dx, dy];
    const r = G.caixa(conjunto.cards), y = r.y + dy, bate = () => K.b.cards.filter(c => c.x < x + r.w && c.x + c.w > x && c.y < y + r.h && c.y + c.h > y);
    let x = r.x + dx;
    for (let no = bate(); no.length; no = bate()) x = Math.max(...no.map(c => c.x + c.w)) + K.GRADE;
    return [x - r.x, dy];
  }
  function por(conjunto, dx0, dy0, aviso) {
    const [dx, dy] = lugarDoConjunto(conjunto, dx0, dy0);
    const { saida } = K.acao(() => A.criarConjunto(K.b.id, conjunto.cards.map(c => ({ ...c, x: c.x + dx, y: c.y + dy })), conjunto.setas));
    if (!saida.length) return false;
    App.salvarAgora();
    const novos = conjunto.principais.map(i => saida[i].id);
    if (K.b.modoSel || novos.length < 2) K.selecionar(novos, true); else { K.modoSelecao(true); K.selecionar(novos, true); }
    K.trazerParaVista(G.caixa(novos.map(K.geo)));
    K.anunciar(aviso);
    return true;
  }
  K.duplicar = ids => {
    K.guardarPassos();
    if (!K.pode()) { K.anunciar('Quadro travado'); return; }
    const c = juntar(ids);
    if (c.cards.length) por(c, 28, 28, 'Duplicado');
  };
  function paraOSistema(texto) {
    let feito = false;
    const gravar = ev => { ev.clipboardData.setData('text/plain', texto); ev.preventDefault(); ev.stopImmediatePropagation(); feito = true; };
    document.addEventListener('copy', gravar, true);
    try { document.execCommand('copy'); } catch (e) {}
    document.removeEventListener('copy', gravar, true);
    if (!feito && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).catch(() => {});
  }
  K.copiar = ids => {
    K.guardarPassos();
    const c = juntar(ids);
    if (!c.cards.length) return;
    copia = { ...c, de: K.b.id, vezes: 0, texto: c.nomes.join('\n\n') };
    paraOSistema(copia.texto);
    App.toast(App.t('Copiado'), { ms: 1600 });
  };
  K.recortar = ids => { K.copiar(ids); K.excluir(K.comConteudo(ids.filter(id => K.b.porId.has(id)))); };
  K.colar = centro => {
    K.guardarPassos();
    if (!copia) return;
    if (!K.pode()) { K.anunciar('Quadro travado'); return; }
    const r = G.caixa(copia.cards), { vista, rect } = K.b, passo = 28 * (copia.vezes + 1), z = vista.z;
    const aVista = (r.x + r.w / 2 + passo) * z + vista.x, aAltura = (r.y + r.h / 2 + passo) * z + vista.y, perto = !centro && copia.de === K.b.id && aVista > 0 && aVista < rect.width && aAltura > 0 && aAltura < rect.height;
    const p = centro || K.mundo({ x: rect.width / 2, y: K.alturaLivre() / 2 });
    if (por(copia, Math.round(perto ? passo : p.x - r.x - r.w / 2), Math.round(perto ? passo : p.y - r.y - r.h / 2), 'Colado')) copia.vezes++;
  };
  function colarTexto(bruto) {
    const texto = bruto.replace(/\r\n?/g, '\n').trim();
    if (!texto) return;
    const url = /^https?:\/\/\S+$/i.test(texto) ? App.u.urlWeb(texto) : '';
    if (url) { K.criarCard({ t: 'link', url, texto: '' }); return; }
    if (texto.length > Q.TEXTO_MAX) App.toast(App.t('O texto colado passou do limite e foi cortado em {n} caracteres.', { n: Q.TEXTO_MAX }));
    const cabe = texto.slice(0, Q.TEXTO_MAX), w = cabe.length > 300 ? 360 : C.TIPOS.texto.w, h = K.medir(cabe, w);
    K.criarCard({ t: 'texto', texto: cabe, ...K.lugarLivre(w, h) });
  }
  let esperaColar = 0;
  K.pedirColar = () => { clearTimeout(esperaColar); esperaColar = setTimeout(() => { if (K.b && copia) K.colar(); }, 120); };
  K.aoColar = ev => {
    if (!K.b || !K.livre() || K.b.editando || App.u.editando(ev.target)) return;
    clearTimeout(esperaColar);
    ev.preventDefault();
    const txt = ev.clipboardData ? ev.clipboardData.getData('text/plain') : '', limpo = s => s.replace(/\r\n?/g, '\n').trim();
    if (!K.pode()) { K.anunciar('Quadro travado'); return; }
    if (copia && (!txt || limpo(txt) === limpo(copia.texto))) K.colar(); else colarTexto(txt);
  };

  K.textos = ids => ids.map(id => K.b.porId.get(id)).filter(c => c && c.t === 'texto' && c.texto.trim());
  const FEITO = /^\s*[-*+]\s+\[[xX]\]\s/;
  const semMarca = l => l.replace(/^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[[ xX]\]\s+)?)/, '').replace(/(^|[^\w*])\*\*([^*]+)\*\*(?![\w*])/g, '$1$2').trim();
  function partes(texto) {
    const linhas = texto.split('\n'), i = linhas.findIndex(semMarca), titulo = i < 0 ? texto.trim() : semMarca(linhas[i]), feito = i >= 0 && FEITO.test(linhas[i]);
    return titulo.length > TITULO_MAX ? { feito, titulo: titulo.slice(0, TITULO_MAX - 1).trimEnd() + '…', resto: texto } : { feito, titulo, resto: [...linhas.slice(0, Math.max(i, 0)), ...linhas.slice(i + 1)].join('\n').trim() };
  }
  const CAIXA = /^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/;
  function criarDe(texto, tipo) {
    const { titulo, resto, feito } = partes(texto);
    if (tipo === 'nota') return App.notas.criar({ titulo, texto: feito ? texto : resto });
    const linhas = resto.split('\n'), passos = linhas.map(l => CAIXA.exec(l)).filter(Boolean);
    return App.itens.criar({ titulo, feito, janelaId: 'tarefas', notas: linhas.filter(l => !CAIXA.test(l)).join('\n').trim(), subtarefas: passos.map(m => ({ t: m[2].trim(), feito: m[1] !== ' ' })) });
  }
  K.virar = (ids, tipo) => {
    K.guardarPassos();
    if (!K.pode()) return;
    const textos = K.textos(ids), feitos = [];
    if (!textos.length) return;
    K.acao(() => A.atualizarLote(textos.map(c => { const x = criarDe(c.texto, tipo); feitos.push(x); return { id: c.id, patch: { t: tipo, ref: x.id, texto: '', h: Math.max(c.h, C.TIPOS[tipo].h) } }; })));
    App.salvarAgora();
    const n = feitos.length, nota = tipo === 'nota';
    App.toast(App.t(n > 1 ? (nota ? '{n} notas criadas em Notas' : '{n} tarefas criadas em Tarefas') : nota ? 'Nota criada em Notas' : 'Tarefa criada em Tarefas', { n }), n > 1 ? {} : { acao: { rotulo: App.t('Abrir'), semTecla: true, fn: () => { const c = A.buscar(textos[0].id); if (c && c.ref === feitos[0].id) C.abrir(c); } } });
  };
})();
