(function () {
  'use strict';
  const { esc, icone, cv } = App.u;
  const K = App.quadroNucleo, C = App.quadrosCards, traco = K.traco;

  Object.assign(App.I18N.en, {
    'Ações do card': 'Card actions', 'Ações da seta': 'Arrow actions', 'Ações da seleção': 'Selection actions', 'Editar texto': 'Edit text', 'Sem cor': 'No color', 'Voltar às ações': 'Back to actions',
    'Tracejada': 'Dashed', 'Pontas': 'Arrowheads', 'Ponta no fim': 'Head at the end', 'Ponta nos dois lados': 'Heads at both ends', 'Sem ponta': 'No head', 'No fim': 'At the end', 'Dois lados': 'Both ends',
    'Mais ações': 'More actions', 'Ver de perto': 'Zoom to card', 'Copiar': 'Copy', 'Colar': 'Paste', 'Virar nota': 'Turn into a note', 'Virar tarefa': 'Turn into a task', 'Virar notas': 'Turn into notes', 'Virar tarefas': 'Turn into tasks',
    'Agrupar': 'Group', 'Alinhar': 'Align', 'Renomear grupo': 'Rename group', 'Selecionar os cards do grupo': 'Select the cards in the group', 'Selecionar tudo': 'Select all', 'Exportar seleção em PNG': 'Export selection as PNG',
    'À esquerda': 'Left', 'No centro': 'Center', 'À direita': 'Right', 'No topo': 'Top', 'No meio': 'Middle', 'Na base': 'Bottom', 'Espaçar na horizontal': 'Space horizontally', 'Espaçar na vertical': 'Space vertically', 'Na horizontal': 'Across', 'Na vertical': 'Down',
    'Mostrar mapa': 'Show map', 'Esconder mapa': 'Hide map', 'Alinhar à grade': 'Snap to grid', 'Soltar da grade': 'Stop snapping to grid', 'Exportar imagem PNG': 'Export PNG image', 'Exportar para o Obsidian (.canvas)': 'Export for Obsidian (.canvas)'
  });

  const ICO = {
    volta: traco('<path d="M12.5 4.5 7 10l5.5 5.5"/>'), ligar: traco('<rect x="2.5" y="3" width="6" height="5" rx="1.5"/><path d="M5.5 8v3.5a3 3 0 0 0 3 3h7.5M13 11.5l3 3-3 3"/>'),
    abrir: traco('<path d="M2.5 10S5.3 5 10 5s7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>'),
    rotulo: traco('<path d="M4 5.5h12M10 5.5v10M7.5 15.5h5"/>'), tracejada: traco('<path d="M2.5 10H6M8.3 10h3.4M14 10h3.5"/>'),
    fim: traco('<path d="M3 10h13M12.5 6.5 16 10l-3.5 3.5"/>'), ambas: traco('<path d="M4 10h12M12.5 6.5 16 10l-3.5 3.5M7.5 6.5 4 10l3.5 3.5"/>'), nenhuma: traco('<path d="M3 10h14"/>'),
    esquerda: traco('<path d="M3.5 3v14"/><rect x="6.5" y="5" width="10" height="3.5" rx="1"/><rect x="6.5" y="11.5" width="6" height="3.5" rx="1"/>'), centro: traco('<path d="M10 3v2M10 8.5v3M10 15v2"/><rect x="4" y="5" width="12" height="3.5" rx="1"/><rect x="6.5" y="11.5" width="7" height="3.5" rx="1"/>'),
    direita: traco('<path d="M16.5 3v14"/><rect x="3.5" y="5" width="10" height="3.5" rx="1"/><rect x="7.5" y="11.5" width="6" height="3.5" rx="1"/>'), topo: traco('<path d="M3 3.5h14"/><rect x="5" y="6.5" width="3.5" height="10" rx="1"/><rect x="11.5" y="6.5" width="3.5" height="6" rx="1"/>'),
    meio: traco('<path d="M3 10h2M8.5 10h3M15 10h2"/><rect x="5" y="4" width="3.5" height="12" rx="1"/><rect x="11.5" y="6.5" width="3.5" height="7" rx="1"/>'), base: traco('<path d="M3 16.5h14"/><rect x="5" y="3.5" width="3.5" height="10" rx="1"/><rect x="11.5" y="7.5" width="3.5" height="6" rx="1"/>'),
    horizontal: traco('<path d="M3 4v12M17 4v12"/><rect x="8" y="6" width="4" height="8" rx="1"/>'), vertical: traco('<path d="M4 3h12M4 17h12"/><rect x="6" y="8" width="8" height="4" rx="1"/>')
  };
  const PONTAS = [['fim', 'Ponta no fim', 'No fim'], ['ambas', 'Ponta nos dois lados', 'Dois lados'], ['nenhuma', 'Sem ponta', 'Sem ponta']];
  const ALINHAR = [['esquerda', 'À esquerda'], ['centro', 'No centro'], ['direita', 'À direita'], ['horizontal', 'Espaçar na horizontal', 'Na horizontal'], ['topo', 'No topo'], ['meio', 'No meio'], ['base', 'Na base'], ['vertical', 'Espaçar na vertical', 'Na vertical']];

  K.ferramentas = () => ['texto', 'nota', 'item', 'projeto', 'link', 'grupo'].filter(t => (t !== 'nota' || App.modulos.ligado('notas')) && (t !== 'projeto' || App.modulos.ligado('projetos')));

  const acao = (id, curto, ico, fn, mais) => ({ id, curto: App.t(curto), rotulo: App.t(curto), ico, fn, ...mais });
  const cor = () => acao('cor', 'Cor', icone('paleta'), null, { painel: 'cor' });
  const excluir = ids => acao('excluir', 'Excluir', icone('lixeira'), () => K.excluir(ids), { perigo: true });
  const linha = (rotulo, fn) => ({ rotulo: App.t(rotulo), fn });
  function virar(ids) {
    const n = K.textos(ids).length;
    if (!n || !K.pode()) return [];
    return [App.modulos.ligado('notas') && linha(n > 1 ? 'Virar notas' : 'Virar nota', () => K.virar(ids, 'nota')), linha(n > 1 ? 'Virar tarefas' : 'Virar tarefa', () => K.virar(ids, 'item'))].filter(Boolean);
  }

  function daSeta(id) {
    const s = K.b.setaPorId.get(id);
    return !K.pode() ? [] : [
      acao('rotulo', 'Texto', ICO.rotulo, () => K.rotular(id), { rotulo: App.t('Texto da seta') }), cor(),
      acao('traco', 'Tracejada', ICO.tracejada, () => K.mudar([id], { traco: s.traco === 'tracejado' ? 'cheio' : 'tracejado' }), { ligado: s.traco === 'tracejado' }),
      acao('pontas', 'Pontas', ICO[s.pontas], null, { painel: 'pontas' }), excluir([id])];
  }
  function maisDoCard(c) {
    const edita = K.pode(), id = c.id;
    return [
      ...(edita && c.t === 'link' ? [linha('Editar link', () => C.pedirLink(c, dados => { if (K.b && K.b.porId.has(id)) K.mudar([id], dados); }))] : []),
      ...virar([id]),
      ...(c.t === 'grupo' ? [linha('Selecionar os cards do grupo', () => K.selecionarConteudo(id))] : []),
      linha('Copiar', () => K.copiar([id])), linha('Ver de perto', () => K.verCard(id)),
      linha('Selecionar vários', () => { K.modoSelecao(true); K.selecionar([id], true); })
    ];
  }
  function doCard(id) {
    const c = K.b.porId.get(id), edita = K.pode();
    if (!c) return [];
    const a = K.alvoDe(c), abre = c.t === 'link' ? !!c.url : !!a && a.situacao === 'vivo';
    return [
      c.t === 'texto' ? edita && acao('editar', 'Editar', icone('lapis'), () => K.editarTexto(id), { rotulo: App.t('Editar texto') })
        : c.t === 'grupo' ? edita && acao('editar', 'Renomear', icone('lapis'), () => K.renomearGrupo(id), { rotulo: App.t('Renomear grupo') })
          : abre && acao('abrir', 'Abrir', c.t === 'link' ? icone('ext') : ICO.abrir, () => K.abrirCard(id), { rotulo: App.t(c.t === 'link' ? 'Abrir link' : 'Abrir') }),
      edita && acao('ligar', 'Ligar', ICO.ligar, () => K.comecarLigar(id)), edita && cor(),
      edita && acao('duplicar', 'Duplicar', icone('copy'), () => K.duplicar([id])),
      acao('mais', 'Mais', icone('mais'), null, { rotulo: App.t('Mais ações'), menu: () => maisDoCard(c) }), edita && excluir([id])
    ].filter(Boolean);
  }
  function deVarios(ids) {
    const cards = K.cardsSel(), edita = K.pode();
    const mais = () => [...virar(ids), linha('Copiar', () => K.copiar(ids)), linha('Exportar seleção em PNG', () => K.exportarPng(ids))];
    return [
      edita && cards.length > 1 && acao('agrupar', 'Agrupar', C.GRUPO, () => K.agrupar()),
      edita && cards.length > 1 && acao('alinhar', 'Alinhar', ICO.esquerda, null, { painel: 'alinhar' }),
      edita && cor(), edita && cards.length > 0 && acao('duplicar', 'Duplicar', icone('copy'), () => K.duplicar(ids)),
      cards.length > 0 && acao('mais', 'Mais', icone('mais'), null, { rotulo: App.t('Mais ações'), menu: mais }), edita && excluir(ids)
    ].filter(Boolean);
  }
  function lista() {
    const { b } = K, ids = b.editando || b.ligando || b.apresenta ? [] : [...b.sel];
    return !ids.length ? [] : ids.length > 1 ? deVarios(ids) : K.ehSeta(ids[0]) ? daSeta(ids[0]) : doCard(ids[0]);
  }

  K.medirAcoes = () => { const { b } = K; b.acoesW = b.acoes.offsetWidth; b.acoesH = b.acoes.offsetHeight; };
  K.pintarAcoes = () => {
    const { b } = K, acoes = lista(), foco = App.u.chaveFoco(b.acoes);
    b.acoes.hidden = !acoes.length;
    b.raiz.classList.toggle('qd-tem-sel', !!acoes.length);
    b.raiz.classList.toggle('qd-painel', !!acoes.length && !!b.painel);
    if (!acoes.length) { b.acoes.innerHTML = ''; b.acoesSig = ''; return; }
    const ids = [...b.sel], regs = ids.map(id => b.porId.get(id) || b.setaPorId.get(id)), igual = (k, v) => regs.every(r => r[k] === v);
    b.acoes.setAttribute('aria-label', App.t(ids.length > 1 ? 'Ações da seleção' : K.ehSeta(ids[0]) ? 'Ações da seta' : 'Ações do card'));
    const botao = (chave, rotulo, ico, extra = '', curto = '') => `<button type="button" class="qd-bt" data-qa="${chave}" data-foco="qa:${chave}" aria-label="${esc(rotulo)}" title="${esc(rotulo)}"${extra}>${ico}${curto ? `<span>${esc(curto)}</span>` : ''}</button>`;
    const voltar = botao('voltar', App.t('Voltar às ações'), ICO.volta);
    const html = b.painel === 'cor' ? `${voltar}<div class="qd-cores">${['', ...App.CORES].map(k => botao('cor:' + k, k ? App.corCampo.nome(k) : App.t('Sem cor'), `<i style="--c:${k ? cv(k) : 'transparent'}"></i>`, ` aria-pressed="${igual('cor', k)}"`)).join('')}</div>`
      : b.painel === 'pontas' ? voltar + PONTAS.map(([k, n, curto]) => botao('ponta:' + k, App.t(n), ICO[k], ` aria-pressed="${igual('pontas', k)}"`, App.t(curto))).join('')
        : b.painel === 'alinhar' ? `${voltar}<div class="qd-alinhar">${ALINHAR.map(([k, n, curto]) => botao('alinhar:' + k, App.t(n), ICO[k], k.endsWith('al') && !K.daParaEspacar() ? ' disabled' : '', App.t(curto || n))).join('')}</div>`
          : acoes.map(x => botao(x.id, x.rotulo, x.ico, `${'ligado' in x ? ` aria-pressed="${x.ligado}"` : ''}${x.painel ? ' aria-haspopup="true"' : x.menu ? ' aria-haspopup="menu"' : ''}${x.perigo ? ' data-perigo' : ''}`, x.curto)).join('');
    if (html === b.acoesSig) return;
    b.acoesSig = html;
    b.acoes.innerHTML = html;
    K.medirAcoes();
    if (foco) App.u.focarChave(b.acoes, foco, { preventScroll: true });
    K.lugarAcoes();
  };
  function painel(nome, foco) {
    K.b.painel = nome;
    K.pintarAcoes();
    App.u.focarChave(K.b.acoes, foco, { preventScroll: true });
  }
  K.clicarAcao = chave => {
    const { b } = K, ids = [...b.sel];
    if (!ids.length) return;
    if (chave === 'voltar') { painel('', 'qa:' + b.painel); return; }
    if (chave.startsWith('cor:')) { K.mudar(ids, { cor: chave.slice(4) }); return; }
    if (chave.startsWith('ponta:')) { K.mudar(ids, { pontas: chave.slice(6) }); return; }
    if (chave.startsWith('alinhar:')) { K.alinhar(chave.slice(8)); return; }
    const x = lista().find(k => k.id === chave);
    if (!x) return;
    if (x.painel) painel(x.painel, 'qa:voltar');
    else if (x.menu) { const el = b.acoes.querySelector(`[data-qa="${chave}"]`), r = el.getBoundingClientRect(); App.menu.abrir(r.left, r.bottom + 4, x.menu(), el); }
    else x.fn();
  };

  const colar = p => (K.temCopia() && K.pode() ? [linha('Colar', () => K.colar(p))] : []);
  const chaves = () => [linha(K.gradeLigada() ? 'Soltar da grade' : 'Alinhar à grade', K.alternarGrade), linha(K.mapaLigado() ? 'Esconder mapa' : 'Mostrar mapa', K.alternarMapa)];
  K.menuDaTela = (x, y) => {
    const noMenu = !K.b.raiz.querySelector('[data-qt=buscar]').offsetParent;
    return [
      ...(noMenu ? [linha('Buscar no quadro', K.abrirBusca), linha('Apresentar', K.apresentar)] : []), ...colar(),
      linha('Selecionar tudo', K.selecionarTudo), ...chaves(), ...K.menuDeEstilo(x, y),
      ...(noMenu ? [linha(K.travado() ? 'Destravar quadro' : 'Travar quadro', () => K.travar(!K.travado()))] : []), 'sep',
      linha('Exportar imagem PNG', () => K.exportarPng()), linha('Exportar para o Obsidian (.canvas)', () => K.exportarCanvas())
    ];
  };
  K.menuDoPalco = alvo => {
    const { b } = K;
    if (!b || b.apresenta) return null;
    const no = alvo.closest('.qd-card, .qd-seta, .qd-rot'), id = no && (no.dataset.id || no.dataset.seta);
    if (id && (b.porId.has(id) || K.ehSeta(id))) {
      if (!b.sel.has(id)) K.selecionar([id], true);
      return lista().flatMap(x => (x.menu ? x.menu() : [{ rotulo: x.rotulo, perigo: x.perigo, fn: x.painel ? () => K.clicarAcao(x.id) : x.fn }]));
    }
    const p = b.gestoMenu ? K.mundo(b.gestoMenu) : null, em = b.gestoMenu || { x: b.rect.width / 2, y: b.rect.height / 3 };
    const estilo = K.menuDeEstilo(b.rect.left + em.x, b.rect.top + em.y);
    const criar = K.pode() ? [...K.ferramentas().map(t => linha(C.TIPOS[t].nome, () => K.adicionar(t, p))), ...colar(p)] : [];
    const doQuadro = [...(estilo.length ? [...estilo, 'sep'] : []), ...chaves(), 'sep',
      linha('Selecionar tudo', K.selecionarTudo), linha('Ver tudo', () => K.verTudo()), linha(K.travado() ? 'Destravar quadro' : 'Travar quadro', () => K.travar(!K.travado()))];
    const blocos = App.u.movel() ? [doQuadro, criar] : [criar, doQuadro];
    return blocos.filter(x => x.length).flatMap((x, i) => (i ? ['sep', ...x] : x));
  };
})();
