(function () {
  'use strict';
  const { pastel } = App.u;
  const K = App.quadroNucleo, A = App.quadros, Q = App.u.QUADRO;

  Object.assign(App.I18N.en, {
    'Fundo do quadro': 'Board background', 'Cor do fundo': 'Background color', 'Estilo das setas': 'Arrow style', 'Voltar ao estilo padrão': 'Restore default style', 'Em uso': 'In use', 'Formato': 'Shape', 'Traço': 'Line',
    'Pontos': 'Dots', 'Liso': 'Plain', 'Curva': 'Curved', 'Reta': 'Straight', 'Em ângulo': 'Elbow', 'Cheia': 'Solid', '{forma}, {traco}': '{forma}, {traco}', 'Estilo do quadro': 'Board style'
  });

  const NOMES = {
    fundo: { pontos: 'Pontos', grade: 'Grade', liso: 'Liso' },
    tom: { '': 'Padrão', gray: 'Cinza', green: 'Verde', blue: 'Azul', yellow: 'Amarelo', pink: 'Rosa' },
    seta: { curva: 'Curva', reta: 'Reta', angulo: 'Em ângulo' },
    traco: { cheio: 'Cheia', tracejado: 'Tracejada' }
  };
  const LISTAS = { fundo: Q.FUNDOS, tom: Q.TONS, seta: Q.FORMAS, traco: Q.TRACOS };
  const atual = k => K.quadro()[k] || LISTAS[k][0];
  const nome = (k, v = atual(k)) => App.t(NOMES[k][v]);

  K.aplicarEstilo = () => {
    const { raiz } = K.b, fundo = atual('fundo'), tom = atual('tom');
    for (const f of Q.FUNDOS) raiz.classList.toggle('qd-fundo-' + f, f === fundo);
    raiz.style.setProperty('--qd-tom', tom ? pastel(tom) : 'var(--bg)');
  };

  function mudar(patch) {
    K.guardarPassos();
    if (!K.pode()) { K.anunciar('Quadro travado'); return; }
    K.acao(() => {
      A.atualizar(K.b.id, patch);
      if (patch.traco) A.atualizarLote(K.b.setas.map(s => ({ id: s.id, patch: { traco: patch.traco } })));
    });
    App.salvarAgora();
  }

  const opcoes = k => LISTAS[k].map(v => ({ rotulo: nome(k, v), desc: v === atual(k) ? App.t('Em uso') : '', fn: () => mudar({ [k]: v }) }));
  K.menuDeEstilo = (x, y) => {
    if (!K.pode()) return [];
    const abrir = itens => () => App.menu.abrir(x, y, itens(), K.b.palco);
    const grupo = (titulo, k) => [{ cab: App.t(titulo) }, ...opcoes(k)];
    const proprio = Object.keys(LISTAS).some(k => atual(k) !== LISTAS[k][0]);
    return [
      { cab: App.t('Estilo do quadro') },
      { rotulo: App.t('Fundo do quadro'), desc: nome('fundo'), fn: abrir(() => grupo('Fundo do quadro', 'fundo')) },
      { rotulo: App.t('Cor do fundo'), desc: nome('tom'), fn: abrir(() => grupo('Cor do fundo', 'tom')) },
      { rotulo: App.t('Estilo das setas'), desc: App.t('{forma}, {traco}', { forma: nome('seta'), traco: nome('traco').toLowerCase() }), fn: abrir(() => [...grupo('Formato', 'seta'), 'sep', ...grupo('Traço', 'traco')]) },
      proprio && { rotulo: App.t('Voltar ao estilo padrão'), fn: () => mudar(Object.fromEntries(Object.entries(LISTAS).filter(([k, l]) => atual(k) !== l[0]).map(([k, l]) => [k, l[0]]))) }
    ].filter(Boolean);
  };

  K.menuNoToque = (g, ev) => {
    const { b } = K, x = ev.clientX, y = ev.clientY, alvo = ev.target;
    b.gestoMenu = g.p;
    K.cancelarGesto();
    b.dedos.clear();
    b.engolir = true;
    const itens = K.menuDoPalco(alvo);
    if (!itens || !App.menu.abrir(x, y, itens, b.palco)) return;
    if (navigator.vibrate) navigator.vibrate(10);
    const calar = e => { e.preventDefault(); e.stopPropagation(); };
    document.addEventListener('click', calar, { capture: true, once: true });
    document.addEventListener('pointerup', () => setTimeout(() => document.removeEventListener('click', calar, true), 50), { capture: true, once: true });
  };
})();
