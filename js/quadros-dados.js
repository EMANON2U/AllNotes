(function () {
  'use strict';
  const { QUADRO, ehQuadro, urlWeb } = App.u;

  Object.assign(App.I18N.en, {
    'Quadros': 'Boards', 'Quadro “{titulo}” excluído': 'Board “{titulo}” deleted', 'Quadro restaurado': 'Board restored', '{nome} (cópia)': '{nome} (copy)',
    'card': 'card', 'cards': 'cards', 'seta': 'arrow', 'setas': 'arrows', 'Cards e setas dos quadros': 'Board cards and arrows',
    'O quadro, os cards e as setas dele serão excluídos para sempre. As notas, tarefas e projetos continuam. Não dá para desfazer.': 'The board, its cards and its arrows will be deleted forever. The notes, tasks and projects stay. This cannot be undone.',
    'A tela de Quadros sai do menu.': 'The Boards screen leaves the menu.', 'Os quadros, os cards e as setas continuam guardados.': 'Boards, cards and arrows are kept.',
    'Espalhe notas, tarefas e textos num espaço livre e ligue um no outro com setas.': 'Spread notes, tasks and text over a free space and link them with arrows.',
    'Este quadro já tem o máximo de {n} cards.': 'This board already has the maximum of {n} cards.', 'Este quadro já tem o máximo de {n} setas.': 'This board already has the maximum of {n} arrows.'
  });

  const COM_REF = ['nota', 'item', 'projeto'];
  const todos = () => App.estado.quadros;
  const buscar = id => todos().find(r => r.id === id) || null;
  const vivo = r => !!r && !r.excluidoEm;
  const ehCard = r => r.id.includes('~c');
  const ehSeta = r => r.id.includes('~s');
  const quadroDe = id => String(id).split('~')[0];
  const doQuadro = id => todos().filter(r => r.id.startsWith(id + '~'));
  const achar = id => { const q = buscar(id); return q && ehQuadro(q) ? q : null; };
  const ativo = id => { const q = achar(id); return vivo(q) ? q : null; };
  const ativos = () => todos().filter(r => ehQuadro(r) && !r.excluidoEm).sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));

  function conteudo(id) {
    const vivos = doQuadro(id).filter(vivo), cards = vivos.filter(ehCard), ids = new Set(cards.map(c => c.id));
    return { cards, setas: vivos.filter(s => ehSeta(s) && ids.has(s.de) && ids.has(s.para)) };
  }
  const cards = id => conteudo(id).cards.sort((a, b) => a.z - b.z || a.id.localeCompare(b.id));
  const setas = id => conteudo(id).setas;
  const contagem = id => { const c = conteudo(id); return { cards: c.cards.length, setas: c.setas.length }; };

  const montar = dados => { const agora = App.u.agora(); return App.registros.validar('quadro', { ...dados, criadoEm: agora, atualizadoEm: agora, excluidoEm: null }); };
  const proximaOrdem = () => ativos().reduce((m, q) => Math.max(m, q.ordem), 0) + 1;

  const estilo = q => Object.fromEntries(['fundo', 'tom', 'seta', 'traco', 'grade', 'mapa'].filter(k => k in q).map(k => [k, q[k]]));

  function criar({ nome } = {}) {
    const q = montar({ id: App.u.id('q'), nome, ordem: proximaOrdem(), travado: false });
    todos().push(q);
    App.salvar();
    return q;
  }

  const serve = (antes, v) => v !== undefined && (typeof antes === 'number' ? Number.isFinite(v) : typeof antes !== 'string' || typeof v === 'string');
  function mudar(r, pedido) {
    const patch = Object.fromEntries(Object.entries(pedido).filter(([k, v]) => serve(r[k], v)));
    const novo = App.registros.validar('quadro', { ...r, ...patch, id: r.id, criadoEm: r.criadoEm, atualizadoEm: r.atualizadoEm, excluidoEm: r.excluidoEm });
    if (!novo) return false;
    if (ehQuadro(r)) novo.nome = novo.nome || r.nome;
    if (novo.t === 'link' && !novo.url && r.url) novo.url = r.url;
    if (COM_REF.includes(novo.t) && !novo.ref && r.t === novo.t) novo.ref = r.ref;
    if (novo.t !== r.t && ((novo.t === 'link' && !novo.url) || (COM_REF.includes(novo.t) && !novo.ref))) return false;
    if (Object.keys(novo).every(k => novo[k] === r[k])) return false;
    Object.assign(r, novo);
    App.u.toque(r);
    return true;
  }
  function atualizarLote(lista) {
    const lidos = [], por = new Map(todos().map(r => [r.id, r]));
    let mudou = false;
    for (const { id, patch } of lista) {
      const r = por.get(id);
      if (!vivo(r)) continue;
      if (mudar(r, patch)) mudou = true;
      lidos.push(r);
    }
    if (mudou) App.salvar();
    return lidos;
  }
  const atualizar = (id, patch) => atualizarLote([{ id, patch }])[0] || null;
  const mover = lista => atualizarLote(lista.map(({ id, x, y }) => ({ id, patch: { x, y } })));

  function excluir(id, opc = {}) {
    const q = ativo(id);
    if (!q) return;
    q.excluidoEm = App.u.agora();
    App.u.toque(q);
    App.salvar();
    if (opc.silencioso) return;
    App.toastDesfazer(App.t('Quadro “{titulo}” excluído', { titulo: App.u.curto(q.nome || App.t('Sem nome')) }), () => restaurar(id));
  }
  function restaurar(id) {
    const q = achar(id);
    if (!q || !q.excluidoEm) return;
    q.excluidoEm = null;
    App.u.toque(q);
    App.salvar();
  }

  const cabe = (tem, novos, max, texto) => { if (tem + novos <= max) return true; App.toast(App.t(texto, { n: max })); return false; };

  function montarCards(id, lista) {
    const tem = conteudo(id).cards;
    if (!cabe(tem.length, lista.length, QUADRO.CARDS_MAX, 'Este quadro já tem o máximo de {n} cards.')) return [];
    let cima = tem.reduce((m, c) => Math.max(m, c.z), 0), baixo = tem.reduce((m, c) => Math.min(m, c.z), 0);
    const novos = [];
    for (const dados of lista) {
      if (dados.t === 'link' && !urlWeb(dados.url)) continue;
      const c = montar({ ...dados, id: `${id}~${App.u.id('c')}`, z: Number.isFinite(dados.z) ? dados.z : dados.t === 'grupo' ? --baixo : ++cima });
      if (!c || (COM_REF.includes(c.t) && !c.ref)) continue;
      novos.push(c);
    }
    return novos;
  }
  function criarCards(id, lista) {
    if (!ativo(id)) return [];
    const novos = montarCards(id, lista);
    todos().push(...novos);
    if (novos.length) App.salvar();
    return novos;
  }
  function criarConjunto(id, lista, ligacoes) {
    if (!ativo(id) || !cabe(conteudo(id).setas.length, ligacoes.length, QUADRO.SETAS_MAX, 'Este quadro já tem o máximo de {n} setas.')) return [];
    const novos = montarCards(id, lista);
    if (novos.length !== lista.length) return [];
    const setasNovas = ligacoes.map(s => montar({ ...s, id: `${id}~${App.u.id('s')}`, de: (novos[s.de] || {}).id, para: (novos[s.para] || {}).id })).filter(Boolean);
    todos().push(...novos, ...setasNovas);
    App.salvar();
    return novos;
  }
  const criarCard = (id, dados) => criarCards(id, [dados])[0] || null;

  function criarSeta(id, dados) {
    if (!ativo(id)) return null;
    const { cards: tem, setas: ja } = conteudo(id), ids = new Set(tem.map(c => c.id));
    if (!ids.has(dados.de) || !ids.has(dados.para) || dados.de === dados.para) return null;
    if (!cabe(ja.length, 1, QUADRO.SETAS_MAX, 'Este quadro já tem o máximo de {n} setas.')) return null;
    const s = montar({ traco: achar(id).traco, ...dados, id: `${id}~${App.u.id('s')}` });
    if (!s) return null;
    todos().push(s);
    App.salvar();
    return s;
  }

  function remover(ids) {
    const alvo = new Set(ids), agora = App.u.agora();
    const saem = todos().filter(r => !ehQuadro(r) && !r.excluidoEm && (alvo.has(r.id) || (ehSeta(r) && (alvo.has(r.de) || alvo.has(r.para)))));
    saem.forEach(r => { r.excluidoEm = agora; App.u.toque(r); });
    if (saem.length) App.salvar();
    return saem.map(r => r.id);
  }
  function recuperar(ids) {
    const alvo = new Set(ids), voltam = todos().filter(r => !ehQuadro(r) && r.excluidoEm && alvo.has(r.id));
    voltam.forEach(r => { r.excluidoEm = null; App.u.toque(r); });
    if (voltam.length) App.salvar();
    return voltam;
  }

  function duplicar(id) {
    const q = ativo(id);
    if (!q) return null;
    const base = q.nome || App.t('Sem nome'), sobra = QUADRO.NOME_MAX - App.t('{nome} (cópia)', { nome: '' }).length;
    const novo = montar({ id: App.u.id('q'), nome: App.t('{nome} (cópia)', { nome: base.slice(0, sobra) }), ordem: proximaOrdem(), travado: false, ...estilo(q) });
    const { cards: origem, setas: ligacoes } = conteudo(id), para = new Map(origem.map(c => [c.id, `${novo.id}~${App.u.id('c')}`]));
    todos().push(novo, ...origem.map(c => montar({ ...c, id: para.get(c.id) })), ...ligacoes.map(s => montar({ ...s, id: `${novo.id}~${App.u.id('s')}`, de: para.get(s.de), para: para.get(s.para) })));
    App.salvar();
    return novo;
  }

  App.quadros = { ativos, ativo, achar, criar, atualizar, atualizarLote, mover, excluir, restaurar, duplicar, buscar, quadroDe, cards, setas, contagem, criarCard, criarCards, criarConjunto, criarSeta, remover, recuperar };
})();
