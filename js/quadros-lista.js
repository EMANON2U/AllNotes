(function () {
  'use strict';
  const { esc, icone, T, pl } = App.u;
  const A = App.quadros, G = App.quadrosGeo, C = App.quadrosCards, Q = App.u.QUADRO;

  Object.assign(App.I18N.en, {
    'Novo quadro': 'New board', 'Quadros duplicados: {n}': 'Boards duplicated: {n}', 'Renomear quadro': 'Rename board', 'Duplicar': 'Duplicate', 'Excluir quadro': 'Delete board', 'Quadros desligados': 'Boards are off', 'Quadro não encontrado': 'Board not found',
    'Nenhum quadro ainda': 'No boards yet', 'Crie um quadro para espalhar notas, tarefas e textos e ligar um no outro com setas.': 'Create a board to spread notes, tasks and text and link them with arrows.',
    'Opções do quadro {nome}': 'Options for board {nome}', 'Quadro duplicado': 'Board duplicated', 'quadro': 'board', 'quadros': 'boards', 'Editado: {data}': 'Edited: {data}', 'Vazio': 'Empty', 'Importar .canvas': 'Import .canvas', 'Travado': 'Locked'
  });

  function renomear(id) {
    const q = A.achar(id);
    C.pedirTexto({ titulo: App.t('Renomear quadro'), rotulo: App.t('Nome'), valor: q.nome, max: Q.NOME_MAX, exige: true, pronto: nome => { A.atualizar(id, { nome }); } });
  }
  function menu(id, dentro) {
    if (!A.ativo(id)) return null;
    return [
      !dentro && { rotulo: App.t('Abrir'), fn: () => App.ir('#/quadros/' + encodeURIComponent(id)) },
      { rotulo: App.t('Renomear'), fn: () => renomear(id) },
      { rotulo: App.t('Duplicar'), fn: () => { const copia = A.duplicar(id); if (!copia) return; App.toast(App.t('Quadro duplicado')); if (dentro) App.ir('#/quadros/' + encodeURIComponent(copia.id)); else App.realcar(copia.id); } },
      'sep',
      { rotulo: App.t('Excluir quadro'), perigo: true, fn: () => { if (!dentro) { A.excluir(id); return; } const parar = App.on('rota', () => { parar(); A.excluir(id); }); App.ir('#/quadros'); } }
    ].filter(Boolean);
  }

  const escolhidos = ids => ids.filter(id => A.ativo(id));
  App.emMassa.registrar('quadro', () => ({ botoes: [
    { id: 'duplicar', rotulo: 'Duplicar', icone: App.u.icone('copy'), fn: (botao, ids, sair) => {
      const origem = escolhidos(ids);
      sair();
      const copias = origem.map(id => A.duplicar(id)).filter(Boolean).map(q => q.id);
      App.toastDesfazer(App.t('Quadros duplicados: {n}', { n: copias.length }), () => copias.forEach(id => A.excluir(id, { silencioso: true })));
    } },
    { id: 'exportar', rotulo: 'Exportar', icone: App.u.icone('ext'), fn: (botao, ids, sair) => { const origem = escolhidos(ids); sair(); origem.forEach(id => App.quadrosCanvas.exportar(id)); } }
  ] }));

  let lista = null;
  function linhaQuadro(q) {
    const id = esc(q.id), cards = A.cards(q.id), setas = A.setas(q.id), nome = q.nome || App.t('Sem nome');
    const ultima = [q, ...cards, ...setas].reduce((m, r) => (r.atualizadoEm > m ? r.atualizadoEm : m), '');
    return `<li class="qd-linha" data-id="${id}"><a class="nt-link qd-abrir" href="#/quadros/${encodeURIComponent(q.id)}" data-foco="qd:${id}">
        <span class="qd-mapa">${G.miniatura(cards, setas) || `<span>${T('Vazio')}</span>`}</span>
        <span class="qd-linha-nome">${esc(nome)}</span><span class="qd-linha-meta">${[cards.length && pl(cards.length, 'card', 'cards'), setas.length && pl(setas.length, 'seta', 'setas'), q.travado && App.t('Travado'), App.t('Editado: {data}', { data: App.u.rotuloData(App.u.iso(new Date(ultima))) })].filter(Boolean).map(esc).join(' · ')}</span></a>
      <button type="button" class="nt-mais" data-ql="menu" data-foco="qm:${id}" aria-haspopup="menu" aria-label="${T('Opções do quadro {nome}', { nome })}">${icone('mais')}</button></li>`;
  }
  function desenharLista() {
    const todos = A.ativos(), foco = App.u.chaveFoco(lista);
    lista.innerHTML = `<div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Quadros')}</h1>${todos.length ? `<p class="subtitulo">${pl(todos.length, 'quadro', 'quadros')}</p>` : ''}</div><div class="cabeca-ctl"><button type="button" class="botao" data-ql="canvas" data-foco="ql:canvas">${T('Importar .canvas')}</button></div></div>
      ${todos.length ? `<ul class="qd-lista">${todos.map(linhaQuadro).join('')}<li class="nt-nova"><button type="button" class="cartao-novo" data-ql="novo" data-foco="ql:novo">${icone('plus')}${T('Novo quadro')}</button></li></ul>` : `<div class="vazio">${icone('quadros')}<p class="vazio-tit">${T('Nenhum quadro ainda')}</p><p class="vazio-txt">${T('Crie um quadro para espalhar notas, tarefas e textos e ligar um no outro com setas.')}</p><button type="button" class="botao primario" data-ql="novo" data-foco="ql:novo">${icone('plus')}${T('Novo quadro')}</button></div>`}`;
    App.u.focarChave(lista, foco, { preventScroll: true });
  }

  App.registrarVisao('quadros', {
    titulo: 'Quadros',
    render(el) {
      lista = document.createElement('div');
      lista.className = 'visao-quadros';
      el.append(lista);
      lista.addEventListener('click', ev => {
        const x = ev.target.closest('[data-ql]');
        if (!x) return;
        if (x.dataset.ql === 'novo') { App.quadrosModelos.novo(); return; }
        if (x.dataset.ql === 'canvas') { App.quadrosCanvas.escolher(); return; }
        const r = x.getBoundingClientRect();
        App.menu.abrir(r.right - 200, r.bottom + 4, App.selecao.juntar(x, menu(x.closest('[data-id]').dataset.id)), x);
      });
      desenharLista();
    }
  });

  App.on('mudou', () => { if (lista && lista.isConnected) desenharLista(); });

  App.quadrosLista = { novo: () => App.quadrosModelos.novo(), renomear, menu };
})();
