(function () {
  'use strict';
  const { esc, T, norm } = App.u;
  const K = App.quadroNucleo, A = App.quadros, G = App.quadrosGeo, C = App.quadrosCards, Q = App.u.QUADRO;

  Object.assign(App.I18N.en, {
    'Este arquivo passa de 2 MB.': 'This file is over 2 MB.', 'Não deu para ler este arquivo.': 'This file could not be read.', 'Este arquivo não é um quadro .canvas.': 'This file is not a .canvas board.', 'Não há nada para importar neste arquivo.': 'There is nothing to import in this file.',
    'Quadro importado': 'Board imported', 'Cards: {cards}. Setas: {setas}.': 'Cards: {cards}. Arrows: {setas}.', 'Quadro importado. Cards: {cards}. Setas: {setas}.': 'Board imported. Cards: {cards}. Arrows: {setas}.', 'O que ficou de fora ou mudou': 'What was left out or changed', 'Confira antes de apagar o arquivo original.': 'Check this before you delete the original file.',
    'Cards além do limite de {n} por quadro: {k}': 'Cards over the limit of {n} per board: {k}', 'Setas além do limite de {n} por quadro: {k}': 'Arrows over the limit of {n} per board: {k}', 'Cards com dados inválidos: {k}': 'Cards with invalid data: {k}', 'Cards de um tipo que o AllNotes não conhece: {k}': 'Cards of a type AllNotes does not know: {k}',
    'Links com endereço não aceito: {k}': 'Links with an address that is not accepted: {k}', 'Setas sem uma das pontas ou com dados inválidos: {k}': 'Arrows missing an end or with invalid data: {k}', 'Textos cortados em {n} caracteres: {k}': 'Texts cut at {n} characters: {k}', 'Nomes cortados: {k}': 'Names cut: {k}',
    'Arquivos que vieram só com o nome: {k}': 'Files that came in with only their name: {k}', 'Imagens de fundo de grupo: {k}': 'Group background images: {k}', 'Tamanhos ou posições ajustados: {k}': 'Sizes or positions adjusted: {k}',
    'Arquivo .canvas exportado': '.canvas file exported', 'Arquivo .canvas exportado. Setas tracejadas viraram cheias: {n}.': '.canvas file exported. Dashed arrows became solid: {n}.', 'quadro-allnotes': 'allnotes-board'
  });

  const BYTES_MAX = 2 * 1024 * 1024;
  const CORES = { 1: 'red', 2: 'orange', 3: 'yellow', 4: 'green', 5: 'teal', 6: 'purple' }, NUMERO = Object.fromEntries(Object.entries(CORES).map(([n, c]) => [c, n]));
  const LADOS = { top: 'cima', right: 'direita', bottom: 'baixo', left: 'esquerda' }, LADO_FORA = Object.fromEntries(Object.entries(LADOS).map(([a, b]) => [b, a]));
  const AVISOS = {
    muitosCards: ['Cards além do limite de {n} por quadro: {k}', Q.CARDS_MAX], muitasSetas: ['Setas além do limite de {n} por quadro: {k}', Q.SETAS_MAX], cardRuim: ['Cards com dados inválidos: {k}'], tipo: ['Cards de um tipo que o AllNotes não conhece: {k}'], link: ['Links com endereço não aceito: {k}'],
    setaRuim: ['Setas sem uma das pontas ou com dados inválidos: {k}'], cortado: ['Textos cortados em {n} caracteres: {k}', Q.TEXTO_MAX], nome: ['Nomes cortados: {k}'], arquivo: ['Arquivos que vieram só com o nome: {k}'], fundo: ['Imagens de fundo de grupo: {k}'], medida: ['Tamanhos ou posições ajustados: {k}']
  };
  class Recusa extends Error {}

  const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const palavra = v => (typeof v === 'string' ? v : '');
  const lado = v => (typeof v === 'string' && Object.hasOwn(LADOS, v) ? LADOS[v] : null);
  const cor = v => (typeof v !== 'string' ? '' : Object.hasOwn(CORES, v) ? CORES[v] : App.u.hex(v) || '');
  const LINK_SO = /^\[((?:\\[\\\[\]]|\\(?![\\\[\]])|[^\\\[\]\n])+)\]\((?:<(https?:\/\/[^\s<>]+)>|(https?:\/\/[^\s()]+))\)$/;

  function ler(bruto, notas = []) {
    let o;
    try { o = JSON.parse(bruto.replace(/^\uFEFF/, '')); } catch (err) { throw new Recusa('Este arquivo não é um quadro .canvas.'); }
    if (!objeto(o) || !['nodes', 'edges'].every(k => o[k] === undefined || Array.isArray(o[k])) || (Object.keys(o).length && !o.nodes)) throw new Recusa('Este arquivo não é um quadro .canvas.');
    const fora = {}, faltou = k => { fora[k] = (fora[k] || 0) + 1; }, lugar = new Map(), cards = [], setas = [], pares = new Set();
    const porTitulo = new Map();
    for (const n of notas) { const k = norm(n.titulo); porTitulo.set(k, porTitulo.has(k) ? null : n.id); }
    const cortar = (txt, max, aviso) => { if (txt.length > max) faltou(aviso); return txt.slice(0, max); };
    for (const n of o.nodes || []) {
      if (!objeto(n) || typeof n.id !== 'string' || !n.id || lugar.has(n.id) || ![n.x, n.y, n.width, n.height].every(Number.isFinite)) { faltou('cardRuim'); continue; }
      const c = { x: n.x, y: n.y, w: n.width, h: n.height, cor: cor(n.color) };
      if (n.type === 'text') {
        const txt = palavra(n.text), m = LINK_SO.exec(txt.trim()), url = m && App.u.urlWeb(m[2] || m[3]);
        Object.assign(c, url ? { t: 'link', url, texto: cortar(m[1].replace(/\\([\\\[\]])/g, '$1'), Q.TEXTO_MAX, 'cortado') } : { t: 'texto', texto: cortar(txt, Q.TEXTO_MAX, 'cortado') });
      } else if (n.type === 'group') {
        Object.assign(c, { t: 'grupo', texto: cortar(palavra(n.label), Q.NOME_MAX, 'nome') });
        if (n.background) faltou('fundo');
      } else if (n.type === 'link') {
        const url = App.u.urlWeb(n.url);
        if (!url) { faltou('link'); continue; }
        Object.assign(c, { t: 'link', url, texto: '' });
      } else if (n.type === 'file') {
        const nome = palavra(n.file).split('/').pop().replace(/\.md$/i, ''), nota = porTitulo.get(norm(nome));
        if (!nome) { faltou('cardRuim'); continue; }
        if (nota) Object.assign(c, { t: 'nota', ref: nota }); else { faltou('arquivo'); Object.assign(c, { t: 'texto', texto: nome.slice(0, Q.TEXTO_MAX) }); }
      } else { faltou('tipo'); continue; }
      if (cards.length >= Q.CARDS_MAX) { faltou('muitosCards'); continue; }
      if (Math.abs(c.x) > Q.POSICAO_MAX || Math.abs(c.y) > Q.POSICAO_MAX || Math.min(c.w, c.h) < Q.LADO_MIN || Math.max(c.w, c.h) > Q.LADO_MAX) faltou('medida');
      lugar.set(n.id, cards.length);
      cards.push(c);
    }
    for (const e of o.edges || []) {
      const de = objeto(e) ? lugar.get(e.fromNode) : undefined, para = objeto(e) ? lugar.get(e.toNode) : undefined;
      if (de === undefined || para === undefined || de === para) { faltou('setaRuim'); continue; }
      if (setas.length >= Q.SETAS_MAX) { faltou('muitasSetas'); continue; }
      const ini = e.fromEnd === 'arrow', fim = e.toEnd !== 'none', s = { de, para, ladoDe: lado(e.fromSide), ladoPara: lado(e.toSide), rotulo: cortar(palavra(e.label), Q.ROTULO_MAX, 'nome'), cor: cor(e.color), pontas: ini && fim ? 'ambas' : ini || fim ? 'fim' : 'nenhuma' };
      const certa = ini && !fim ? { ...s, de: para, para: de, ladoDe: s.ladoPara, ladoPara: s.ladoDe } : s, par = `${certa.de}>${certa.para}|${certa.rotulo}`;
      if (pares.has(par)) { faltou('setaRuim'); continue; }
      pares.add(par);
      setas.push(certa);
    }
    return { cards, setas, fora };
  }

  function mostrarFora(r, conta) {
    const linhas = Object.entries(r.fora).map(([k, n]) => App.t(AVISOS[k][0], { n: AVISOS[k][1], k: n }));
    if (!linhas.length) { App.toast(App.t('Quadro importado. Cards: {cards}. Setas: {setas}.', conta)); return; }
    App.folha({ titulo: App.t('Quadro importado'), salvar: null, classe: 'folha-edicao qd-importado', sujo: () => false,
      html: `<p>${T('Cards: {cards}. Setas: {setas}.', conta)}</p><h3 class="ghead">${T('O que ficou de fora ou mudou')}</h3><ul class="grupo">${linhas.map(l => `<li>${esc(l)}</li>`).join('')}</ul><p class="lg-resto">${T('Confira antes de apagar o arquivo original.')}</p>` });
  }
  async function importar(arquivo) {
    if (arquivo.size > BYTES_MAX) { App.toast(App.t('Este arquivo passa de 2 MB.')); return null; }
    let bruto;
    try { bruto = await arquivo.text(); } catch (err) { App.toast(App.t('Não deu para ler este arquivo.')); return null; }
    let r;
    try { r = ler(bruto, App.modulos.ligado('notas') ? App.notas.ativas() : []); } catch (err) {
      if (!(err instanceof Recusa)) throw err;
      App.toast(App.t(err.message));
      return null;
    }
    if (!r.cards.length) { App.toast(App.t('Não há nada para importar neste arquivo.')); return null; }
    const q = A.criar({ nome: arquivo.name.replace(/\.(canvas|json)$/i, '').trim() || App.t('Sem nome') });
    A.criarConjunto(q.id, r.cards, r.setas);
    App.salvarAgora();
    const conta = A.contagem(q.id);
    App.ir('#/quadros/' + encodeURIComponent(q.id));
    const parar = App.on('rota', () => {
      parar();
      if (App.registros.gravacaoFalhou()) App.toast(App.t('Sem espaço no navegador: as últimas alterações podem não ficar salvas aqui. Exporte seus dados e libere espaço.'), { ms: 12000 });
      else mostrarFora(r, conta);
    });
    return q.id;
  }
  function escolher() {
    const campo = Object.assign(document.createElement('input'), { type: 'file', hidden: true });
    campo.dataset.qdArquivo = '';
    document.querySelectorAll('[data-qd-arquivo]').forEach(x => x.remove());
    campo.addEventListener('change', () => { const f = campo.files[0]; campo.remove(); if (f) importar(f); });
    campo.addEventListener('cancel', () => campo.remove());
    document.body.append(campo);
    campo.click();
  }

  function corFora(v) {
    if (!v) return {};
    if (NUMERO[v]) return { color: NUMERO[v] };
    const sonda = document.createElement('i');
    sonda.style.color = App.u.cv(v);
    document.body.append(sonda);
    const m = getComputedStyle(sonda).color.match(/\d+(\.\d+)?/g);
    sonda.remove();
    return m ? { color: '#' + m.slice(0, 3).map(n => Math.round(Number(n)).toString(16).padStart(2, '0')).join('') } : {};
  }
  function textoFora(c, a) {
    if (c.t === 'texto') return c.texto;
    if (a.situacao !== 'vivo') return C.nome(c, a);
    if (c.t === 'nota') return [`# ${a.nome}`, a.x.texto].filter(Boolean).join('\n\n');
    if (c.t === 'projeto') return [`**${a.nome}**`, a.x.descricao].filter(x => typeof x === 'string' && x).join('\n\n');
    return [`${a.comp ? '' : a.x.feito ? '- [x] ' : '- [ ] '}${a.nome}`, App.u.rotuloQuando(a.x), a.x.notas].filter(x => typeof x === 'string' && x).join('\n\n');
  }
  function montar(id) {
    const cards = A.cards(id), idx = C.indice(cards), por = new Map(cards.map(c => [c.id, c])), curto = k => k.split('~')[1];
    const nodes = cards.slice().sort((p, q) => Number(q.t === 'grupo') - Number(p.t === 'grupo') || (p.t === 'grupo' ? q.w * q.h - p.w * p.h : p.z - q.z)).map(c => {
      const base = { id: curto(c.id), x: c.x, y: c.y, width: c.w, height: c.h, ...corFora(c.cor) };
      if (c.t === 'grupo') return { ...base, type: 'group', ...(c.texto ? { label: c.texto } : {}) };
      if (c.t === 'link' && !c.texto) return { ...base, type: 'link', url: c.url };
      if (c.t === 'link') return { ...base, type: 'text', text: `[${c.texto.replace(/\n/g, ' ').replace(/[\\\[\]]/g, '\\$&')}](${/[()]/.test(c.url) ? `<${c.url}>` : c.url})` };
      return { ...base, type: 'text', text: textoFora(c, C.alvo(c, idx)) };
    });
    const edges = A.setas(id).map(s => {
      const auto = G.ladosEntre(por.get(s.de), por.get(s.para));
      return { id: curto(s.id), fromNode: curto(s.de), fromSide: LADO_FORA[s.ladoDe || auto[0]], fromEnd: s.pontas === 'ambas' ? 'arrow' : 'none', toNode: curto(s.para), toSide: LADO_FORA[s.ladoPara || auto[1]], toEnd: s.pontas === 'nenhuma' ? 'none' : 'arrow', ...corFora(s.cor), ...(s.rotulo ? { label: s.rotulo } : {}) };
    });
    return { nodes, edges };
  }

  K.nomeDeArquivo = (nome, fim) => `${(nome || '').replace(/[\\/:*?"<>|\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '') || App.t('quadro-allnotes')}.${fim}`;
  K.exportarCanvas = () => {
    K.guardarPassos();
    const { id } = K.b, tracejadas = A.setas(id).filter(s => s.traco === 'tracejado').length;
    App.u.baixarJson(K.nomeDeArquivo(K.quadro().nome, 'canvas'), montar(id));
    App.toast(App.t(tracejadas ? 'Arquivo .canvas exportado. Setas tracejadas viraram cheias: {n}.' : 'Arquivo .canvas exportado', { n: tracejadas }));
  };

  function exportar(id) {
    App.u.baixarJson(K.nomeDeArquivo(A.achar(id).nome, 'canvas'), montar(id));
  }

  App.quadrosCanvas = { ler, montar, importar, escolher, exportar };
})();
