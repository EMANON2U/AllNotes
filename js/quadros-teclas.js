(function () {
  'use strict';
  const { esc, T } = App.u;
  const K = App.quadroNucleo, PASSO = 10;

  Object.assign(App.I18N.en, {
    'No toque': 'With touch', 'No mouse': 'With a mouse', 'No teclado': 'With the keyboard',
    'Um dedo': 'One finger', 'Move o quadro.': 'Moves the board.', 'Dois dedos': 'Two fingers', 'Dão zoom.': 'Zoom in and out.', 'Um toque': 'One tap', 'Seleciona o card ou a seta. As ações aparecem embaixo.': 'Selects the card or arrow. The actions show up below.',
    'Dois toques': 'Two taps', 'Abrem o card. No espaço livre, criam um texto.': 'Open the card. On free space, they create a text.', 'Segurar e arrastar': 'Hold and drag', 'Move o card. Se já estiver selecionado, é só arrastar.': 'Moves the card. If it is already selected, just drag it.',
    'Toque no ícone do alto e depois em cada card.': 'Tap the icon at the top, then each card.',
    'Arrastar o fundo': 'Drag the background', 'Roda do mouse': 'Mouse wheel', 'Dá zoom onde está o ponteiro.': 'Zooms where the pointer is.', 'Shift e arrastar no fundo': 'Shift and drag the background', 'Seleciona os cards que a caixa tocar.': 'Selects the cards the box touches.',
    'Shift e clique': 'Shift and click', 'Junta o card à seleção ou tira dela.': 'Adds the card to the selection or removes it.', 'Dois cliques': 'Double-click', 'Bolinhas do card': 'Card dots', 'Arraste até outro card para criar uma seta.': 'Drag to another card to create an arrow.',
    'Botão direito': 'Right-click', 'Mostra as ações do lugar clicado. No fundo, o estilo do quadro.': 'Shows the actions for the place you clicked. On the background, the board style.', 'Canto do card ao redimensionar': 'Card corner while resizing', 'Shift mantém a proporção, Alt muda a partir do centro e Ctrl solta da grade.': 'Shift keeps the ratio, Alt resizes from the center and Ctrl releases the grid.', 'Segurar no fundo': 'Hold the background', 'Abre o menu do quadro, com as opções de estilo.': 'Opens the board menu, with the style options.', 'Arrastar o nome do grupo': 'Drag the group name', 'Leva o grupo com tudo o que está dentro.': 'Takes the group and everything inside.',
    'Tab': 'Tab', 'Passa pelos cards e pelas setas.': 'Goes through cards and arrows.', 'Teclas de seta': 'Arrow keys', 'Movem o card. Com Shift, mais rápido. Com Ctrl, mudam o tamanho.': 'Move the card. Faster with Shift. With Ctrl, they resize it.',
    'Abre o card ou edita o texto.': 'Opens the card or edits the text.', 'Liga a outro card: escolha com Tab e confirme com Enter.': 'Links to another card: choose with Tab and confirm with Enter.', 'Liga a seleção de vários. Espaço marca o card.': 'Turns on selecting several. Space marks the card.',
    'Agrupa os cards selecionados.': 'Groups the selected cards.', 'Seleciona tudo.': 'Selects everything.', 'Copia, recorta, cola e duplica.': 'Copies, cuts, pastes and duplicates.', 'Busca neste quadro.': 'Searches this board.', 'Desfaz e refaz.': 'Undoes and redoes.', 'Aproxima e afasta.': 'Zoom in and out.', 'Tira do quadro. A nota ou a tarefa continua no app.': 'Removes it from the board. The note or task stays in the app.'
  });

  K.livre = () => !!K.b && K.b.raiz.isConnected && !document.querySelector('dialog[open]') && !App.menu.aberto();
  const travado = () => K.anunciar('Quadro travado');
  const comPermissao = fn => { if (K.pode()) fn(); else if (!K.b.apresenta) travado(); };

  function comCtrl(ev) {
    const { b } = K, ids = [...b.sel], k = ev.key.toLowerCase(), cards = K.cardsSel();
    if (ev.shiftKey || ev.altKey) return false;
    if (k === 'a') K.selecionarTudo();
    else if (k === 'f') K.abrirBusca();
    else if (k === 'v') { K.pedirColar(); return false; }
    else if (!cards.length) return false;
    else if (k === 'c') { if (String(getSelection()).trim()) return false; K.copiar(ids); }
    else if (k === 'x') comPermissao(() => K.recortar(ids));
    else if (k === 'd') comPermissao(() => K.duplicar(ids));
    else return false;
    return true;
  }
  function escapar(feito) {
    const { b } = K;
    if (b.gesto) { feito(); K.cancelarGesto(); } else if (b.ligando) { feito(); K.irParaNo(K.pararLigar()); }
    else if (b.painel) { feito(); K.clicarAcao('voltar'); }
    else if (b.modoSel) { feito(); K.modoSelecao(false); b.palco.focus({ preventScroll: true }); }
    else if (b.sel.size) { feito(); K.guardarPassos(); K.selecionar([]); b.palco.focus({ preventScroll: true }); }
  }
  function tabular(ev, id, feito) {
    const { b } = K, lista = K.ordem(), i = id ? lista.indexOf(id) : -1, prox = id ? lista[i + (ev.shiftKey ? -1 : 1)] : ev.shiftKey ? null : lista[0];
    if (!prox) return;
    feito();
    K.guardarPassos();
    if (b.ligando || b.modoSel) K.focarNo(prox); else K.irParaNo(prox);
  }

  K.teclar = ev => {
    K.viaTeclado = true;
    const { b } = K;
    if (!K.livre() || ev.isComposing || ev.defaultPrevented) return;
    const feito = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (b.editando) {
      if (ev.key === 'Escape' || (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))) { feito(); K.terminarEdicao(true); }
      return;
    }
    const alvo = document.activeElement, dentro = b.raiz.contains(alvo) || alvo === document.body, comando = ev.ctrlKey || ev.metaKey;
    if (!dentro || App.u.editando(alvo)) return;
    if (b.apresenta) { K.teclarApresentacao(ev, feito); return; }
    if (comando && comCtrl(ev)) { feito(); return; }
    if (ev.key === 'Escape') { escapar(feito); return; }
    if (ev.key === '?') { feito(); K.ajuda(); return; }
    if (!b.palco.contains(alvo) || ev.altKey) return;
    const no = alvo.closest('.qd-card, .qd-seta'), id = no && no.dataset.id, passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (ev.key === 'Tab' && !comando) { tabular(ev, id, feito); return; }
    if (passo) {
      feito();
      const n = ev.shiftKey ? PASSO * 5 : PASSO;
      if (id && b.porId.has(id) && !b.ligando) comPermissao(() => K.empurrar(id, passo[0] * n, passo[1] * n, comando));
      else K.irPara({ ...b.vista, x: b.vista.x - passo[0] * n * 6, y: b.vista.y - passo[1] * n * 6 }, true);
      return;
    }
    if (comando) return;
    if (ev.key === '+' || ev.key === '=') { feito(); K.zoomPor(1.25); return; }
    if (ev.key === '-') { feito(); K.zoomPor(.8); return; }
    if (/^s$/i.test(ev.key) && !b.ligando) { feito(); K.modoSelecao(!b.modoSel); return; }
    if (/^g$/i.test(ev.key) && K.cardsSel().length > 1) { feito(); K.agrupar(); return; }
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && !b.ligando && (b.sel.size || id)) { feito(); comPermissao(() => K.excluir(b.sel.size ? [...b.sel] : [id])); return; }
    if (!id || alvo !== no) return;
    if (b.modoSel && (ev.key === ' ' || ev.key === 'Enter')) { feito(); K.alternar(id); return; }
    if (ev.key === 'Enter') {
      feito();
      if (b.ligando) { if (b.porId.has(id) && id !== b.ligando.de) { const de = K.pararLigar(); K.criarLigacao(de, id); K.irParaNo(id); } } else if (K.ehSeta(id)) K.rotular(id); else K.abrirCard(id);
    } else if (/^l$/i.test(ev.key) && b.porId.has(id) && !b.ligando) { feito(); comPermissao(() => K.comecarLigar(id)); }
  };
  K.teclarDesfazer = ev => {
    if (!K.livre() || K.b.apresenta || ev.defaultPrevented || ev.altKey || !(ev.ctrlKey || ev.metaKey) || App.u.editando(ev.target)) return;
    const k = ev.key.toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    ev.preventDefault();
    if (k === 'y' || ev.shiftKey) K.refazer(); else K.desfazer();
  };

  const TOQUE = ['No toque', [['Um dedo', 'Move o quadro.'], ['Dois dedos', 'Dão zoom.'], ['Um toque', 'Seleciona o card ou a seta. As ações aparecem embaixo.'], ['Dois toques', 'Abrem o card. No espaço livre, criam um texto.'], ['Segurar e arrastar', 'Move o card. Se já estiver selecionado, é só arrastar.'], ['Segurar no fundo', 'Abre o menu do quadro, com as opções de estilo.'], ['Selecionar vários', 'Toque no ícone do alto e depois em cada card.'], ['Arrastar o nome do grupo', 'Leva o grupo com tudo o que está dentro.']]];
  const MOUSE = ['No mouse', [['Arrastar o fundo', 'Move o quadro.'], ['Roda do mouse', 'Dá zoom onde está o ponteiro.'], ['Dois cliques', 'Abrem o card. No espaço livre, criam um texto.'], ['Bolinhas do card', 'Arraste até outro card para criar uma seta.'], ['Shift e arrastar no fundo', 'Seleciona os cards que a caixa tocar.'], ['Shift e clique', 'Junta o card à seleção ou tira dela.'], ['Arrastar o nome do grupo', 'Leva o grupo com tudo o que está dentro.'], ['Botão direito', 'Mostra as ações do lugar clicado. No fundo, o estilo do quadro.'], ['Canto do card ao redimensionar', 'Shift mantém a proporção, Alt muda a partir do centro e Ctrl solta da grade.']]];
  const TECLADO = ['No teclado', [['Tab', 'Passa pelos cards e pelas setas.'], ['Teclas de seta', 'Movem o card. Com Shift, mais rápido. Com Ctrl, mudam o tamanho.'], ['=Enter', 'Abre o card ou edita o texto.'], ['=L', 'Liga a outro card: escolha com Tab e confirme com Enter.'], ['=S', 'Liga a seleção de vários. Espaço marca o card.'], ['=G', 'Agrupa os cards selecionados.'], ['=Ctrl + A', 'Seleciona tudo.'],
    ['=Ctrl + C, X, V, D', 'Copia, recorta, cola e duplica.'], ['=Ctrl + F', 'Busca neste quadro.'], ['=Ctrl + Z, Y', 'Desfaz e refaz.'], ['=+  −', 'Aproxima e afasta.'], ['=Delete', 'Tira do quadro. A nota ou a tarefa continua no app.']]];
  K.ajuda = () => {
    const toque = K.b.toque, secoes = toque ? [TOQUE, MOUSE, TECLADO] : [MOUSE, TECLADO, TOQUE];
    App.folha({
      titulo: App.t('Gestos e atalhos'), salvar: null, classe: 'folha-edicao qd-ajuda', sujo: () => false,
      html: secoes.map(([nome, linhas], i) => `<section><h3 class="ghead"${i ? '' : ' tabindex="-1" autofocus'}>${T(nome)}</h3><dl class="grupo">${linhas.map(([a, d]) => `<div><dt>${a[0] === '=' ? esc(a.slice(1)) : T(a)}</dt><dd>${T(d)}</dd></div>`).join('')}</dl></section>`).join('')
    });
  };
})();
