/* Menu de botão direito (e toque longo no celular) do próprio app: tarefa, cartão, coluna, projeto, widget e área vazia.
   Só oferece ações que já existem no contexto. Em campo de texto e em texto selecionado vale o menu do navegador. */
(function () {
  'use strict';
  const { esc } = App.u;

  Object.assign(App.I18N.en, {
    'Menu de contexto': 'Context menu', 'Abrir': 'Open', 'Reabrir': 'Reopen',
    'Nova tarefa nesta coluna': 'New task in this column',
    'Opções da coluna': 'Column options', 'Concluir personalização': 'Finish customizing', 'Remover widget': 'Remove widget',
    'Destravar layout': 'Unlock layout', 'Destravar cards': 'Unlock cards', 'Ver no Kanban': 'View as Kanban', 'Ver na Lista': 'View as List', 'Ver em grade': 'View as grid'
  });

  const LONGO = 550; // ms do toque longo
  let caixa = null, volta = null, veu = null;

  const estaAberto = () => !!(caixa && caixa.isConnected);
  function fechar(devolverFoco = true) {
    if (!estaAberto()) return;
    caixa.remove();
    caixa = null;
    if (veu) { veu.remove(); veu = null; }
    document.removeEventListener('pointerdown', foraDoMenu, true);
    window.removeEventListener('scroll', aoRolar, true);
    window.removeEventListener('resize', aoRolar);
    window.removeEventListener('blur', aoRolar);
    const alvo = volta;
    volta = null;
    if (devolverFoco && alvo && alvo.isConnected) alvo.focus({ preventScroll: true });
  }
  function foraDoMenu(ev) { if (!caixa || !caixa.contains(ev.target)) fechar(false); }
  function aoRolar(ev) { if (!caixa || !ev || !ev.target || !(ev.target.nodeType === 1 && caixa.contains(ev.target))) fechar(false); }

  // itens: [{ rotulo, fn, perigo, desabilitado } | 'sep']
  function abrir(x, y, itens, origem) {
    fechar(false);
    itens = itens.filter(Boolean);
    if (!itens.length) return false;
    volta = origem && origem.focus ? origem : (document.activeElement !== document.body ? document.activeElement : null);
    caixa = document.createElement('div');
    caixa.className = 'menu-app';
    caixa.setAttribute('role', 'menu');
    caixa.setAttribute('aria-label', App.t('Menu de contexto'));
    caixa.innerHTML = itens.map((it, i) => it === 'sep' ? '<div class="menu-app-sep" role="separator"></div>'
      : it.cab ? `<div class="menu-app-cab" role="presentation">${esc(it.cab)}</div>`
      : `<button type="button" role="menuitem" class="menu-app-i${it.perigo ? ' perigo' : ''}" data-i="${i}"${it.desabilitado ? ' disabled aria-disabled="true"' : ''}><span>${esc(it.rotulo)}${it.desc ? `<small>${esc(it.desc)}</small>` : ""}</span></button>`).join('');
    if (App.u.movel()) { // celular: folha de ações no rodapé, com véu; o toque no véu fecha (foraDoMenu)
      veu = document.createElement('div');
      veu.className = 'menu-app-veu';
      veu.setAttribute('aria-hidden', 'true');
      caixa.classList.add('menu-app-baixo');
      document.body.append(veu, caixa);
    } else {
      document.body.append(caixa);
      const w = caixa.offsetWidth, h = caixa.offsetHeight, m = 8;
      caixa.style.left = Math.max(m, Math.min(x, window.innerWidth - w - m)) + 'px';
      caixa.style.top = Math.max(m, Math.min(y, window.innerHeight - h - m)) + 'px';
    }
    const botoes = () => [...caixa.querySelectorAll('.menu-app-i:not(:disabled)')];
    caixa.addEventListener('click', ev => {
      const b = ev.target.closest('.menu-app-i');
      if (!b || b.disabled) return;
      const fn = itens[Number(b.dataset.i)].fn;
      fechar(false);
      setTimeout(fn, 0); // depois do clique terminar: os "clicar fora" dos outros menus não podem ver este clique
    });
    caixa.addEventListener('keydown', ev => {
      const lista = botoes(), i = lista.indexOf(document.activeElement);
      let alvo = null;
      if (ev.key === 'ArrowDown' || (ev.key === 'Tab' && !ev.shiftKey)) alvo = lista[(i + 1) % lista.length];
      else if (ev.key === 'ArrowUp' || (ev.key === 'Tab' && ev.shiftKey)) alvo = lista[(i - 1 + lista.length) % lista.length];
      else if (ev.key === 'Home') alvo = lista[0];
      else if (ev.key === 'End') alvo = lista[lista.length - 1];
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fechar(true); return; }
      else return;
      ev.preventDefault();
      if (alvo) alvo.focus();
    });
    caixa.addEventListener('contextmenu', ev => ev.preventDefault());
    document.addEventListener('pointerdown', foraDoMenu, true);
    window.addEventListener('scroll', aoRolar, true);
    window.addEventListener('resize', aoRolar);
    window.addEventListener('blur', aoRolar);
    const primeiro = botoes()[0];
    if (primeiro) primeiro.focus({ preventScroll: true });
    return true;
  }
  App.menu = { abrir, fechar: () => fechar(true), aberto: estaAberto };

  // ---------- Contextos ----------
  const janelaAtual = () => App.rota && App.rota.params && App.rota.params.janela;
  const visaoAtual = () => App.rota && App.rota.visao;
  const clicar = (raiz, seletor) => { const b = raiz && raiz.querySelector(seletor); if (b && !b.disabled) b.click(); };
  const tx = t => App.t(t);

  function acoesItem(id) {
    const it = App.estado.itens.find(x => x.id === id && !x.excluidoEm);
    if (!it) return null;
    const j = App.janela(it.janelaId), v = visaoAtual(), kanban = j && App.kanbanAtivo(j);
    return [
      { rotulo: tx('Abrir'), fn: () => App.abrirItem(it) },
      { rotulo: tx(it.feito ? 'Reabrir' : 'Concluir'), fn: () => App.itens.concluir(it.id, !it.feito) },
      kanban && v === 'lista' ? { rotulo: tx(it.noKanban ? 'Tirar do Kanban' : 'Enviar ao Kanban'), fn: () => App.itens.definirLugar(it.id, 'kanban', !it.noKanban) } : null,
      kanban && v === 'kanban' ? { rotulo: tx(it.noLista ? 'Tirar da Lista' : 'Enviar à Lista'), fn: () => App.itens.definirLugar(it.id, 'lista', !it.noLista) } : null,
      'sep',
      { rotulo: tx('Excluir'), perigo: true, fn: () => App.itens.excluir(it.id) }
    ];
  }
  function acoesProjeto(id) {
    const p = App.estado.projetos.find(x => x.id === id && !x.excluidoEm);
    if (!p) return null;
    return [{ rotulo: tx('Abrir'), fn: () => App.abrirProjeto(p) }, 'sep', { rotulo: tx('Excluir'), perigo: true, fn: () => App.projetos.excluir(p.id) }];
  }
  const travaLayout = () => ({ rotulo: tx(App.travas.layout() ? 'Destravar layout' : 'Travar layout'), desc: tx('Mantém widgets e colunas no lugar.'), trava: true, fn: () => App.travas.definir('layout', !App.travas.layout()) });
  const travaCards = () => ({ rotulo: tx(App.travas.cards() ? 'Destravar cards' : 'Travar cards'), desc: tx('Mantém cards e tarefas no lugar.'), trava: true, fn: () => App.travas.definir('cards', !App.travas.cards()) });

  // Personalizar do Início: abre o menu do painel e clica em Editar. `pre` restringe os seletores quando a raiz é o documento.
  const abrirEdicao = (raiz, pre = '') => { clicar(raiz, `${pre}[data-acao="menu"]`); clicar(raiz, `${pre}[data-acao="editar"]`); };
  function acoesColuna(col) {
    return [
      col.querySelector('[data-acao="novo"]') ? { rotulo: tx('Nova tarefa nesta coluna'), fn: () => clicar(col, '[data-acao="novo"]') } : null,
      col.querySelector('[data-acao="menu"]') ? { rotulo: tx('Opções da coluna'), fn: () => clicar(col, '[data-acao="menu"]') } : null,
      'sep', travaLayout()
    ];
  }
  function acoesWidget(w) {
    const raiz = w.closest('.visao-inicio') || document;
    const editando = !!w.querySelector('.ini-rm');
    const cel = editando && w.querySelector('.ini-cel-bar') && App.inicioCel ? App.inicioCel : null; // celular: ordem e tamanho próprios
    const tamanho = cel && cel.tamanhoDe(w.dataset.id);
    const irmaos = cel ? [...w.parentElement.querySelectorAll(':scope > .ini-w')] : [];
    const i = irmaos.indexOf(w);
    return [
      !App.travas.layout() ? { rotulo: tx(editando ? 'Concluir personalização' : 'Personalizar'), fn: () => abrirEdicao(raiz) } : null,
      cel && i > 0 ? { rotulo: tx('Mover para cima'), fn: () => cel.mover(w.dataset.id, -1) } : null,
      cel && i >= 0 && i < irmaos.length - 1 ? { rotulo: tx('Mover para baixo'), fn: () => cel.mover(w.dataset.id, 1) } : null,
      tamanho && !tamanho.fixo ? { rotulo: tx(tamanho.tam === 'meio' ? 'Tamanho: cheio' : 'Tamanho: meio'), fn: () => cel.tamanho(w.dataset.id, tamanho.tam === 'meio' ? 'cheio' : 'meio') } : null,
      editando ? { rotulo: tx('Remover widget'), perigo: true, fn: () => clicar(w, '.ini-rm') } : null,
      'sep', travaLayout()
    ];
  }
  function acoesVazio() {
    const v = visaoAtual(), j = janelaAtual(), fab = document.getElementById('btnFab');
    const novo = fab && !fab.hidden ? { rotulo: fab.getAttribute('aria-label') || tx('Nova tarefa'), fn: () => fab.click() } : null;
    const alterna = j && App.kanbanAtivo(j) && (v === 'lista' || v === 'projetos' || v === 'kanban')
      ? { rotulo: tx(v === 'kanban' ? (j.tipo === 'projetos' ? 'Ver em grade' : 'Ver na Lista') : 'Ver no Kanban'), fn: () => App.ir(`#/janela/${encodeURIComponent(j.id)}${v === 'kanban' ? '' : '/kanban'}`) } : null;
    const trava = v === 'inicio' || v === 'kanban' ? travaLayout() : v === 'lista' ? travaCards() : null;
    const edita = v === 'inicio' && !App.travas.layout() ? { rotulo: tx('Personalizar'), fn: () => abrirEdicao(document, '.visao-inicio ') } : null;
    return [novo, alterna, edita, trava, excluirJanela(j)];
  }
  // Janelas fixas (tarefas, projetos) nunca oferecem exclusão.
  const excluivel = j => !!j && j.id !== 'tarefas' && j.id !== 'projetos';
  const excluirJanela = j => excluivel(j) ? { rotulo: tx('Excluir janela'), perigo: true, fn: () => App.janelas.excluir(j.id) } : null;
  function acoesRail(a) {
    const j = App.janela(String(a.dataset.chave).slice(2));
    if (!j) return null;
    return [{ rotulo: tx('Abrir'), fn: () => App.ir(a.getAttribute('href')) }, excluivel(j) ? 'sep' : null, excluirJanela(j)];
  }

  function contexto(alvo) {
    let el;
    if ((el = alvo.closest('#rail a[data-chave^="j:"]'))) return acoesRail(el);
    if ((el = alvo.closest('.tarefa[data-id], .ini-row[data-id], .gs-linha[data-id], .cal-tar[data-id]'))) return acoesItem(el.dataset.id);
    if ((el = alvo.closest('.cal-dia[data-dia]'))) return [{ rotulo: tx('Nova tarefa neste dia'), fn: () => App.abrirItem(null, { janelaId: 'tarefas', data: el.dataset.dia }) }];
    if ((el = alvo.closest('.kb-cartao[data-id]'))) { const j = janelaAtual(); return j && j.tipo === 'projetos' ? acoesProjeto(el.dataset.id) : acoesItem(el.dataset.id); }
    if ((el = alvo.closest('.cartao-projeto[data-id]'))) return acoesProjeto(el.dataset.id);
    if ((el = alvo.closest('.kb-col'))) return acoesColuna(el);
    if ((el = alvo.closest('.ini-w'))) return acoesWidget(el);
    return null;
  }
  // Qualquer ponto da página abre o menu: sem ação específica, valem as gerais da página (e, no mínimo, ir ao Início e Ajustes).
  const temAcao = l => !!l && l.some(x => x && x !== 'sep');
  function acoesGerais() {
    const l = acoesVazio();
    const lista = l.filter(Boolean);
    if (!lista.length) lista.push({ rotulo: tx('Ir para o Início'), fn: () => App.ir('#/inicio') }, { rotulo: tx('Ajustes'), fn: () => App.ir('#/ajustes') });
    return lista;
  }
  function comCabecalho(itens) {
    const lista = itens.filter(Boolean);
    const trava = lista.some(x => x && x.trava);
    const escopo = trava && App.travas.escopo();
    return escopo ? [{ cab: App.t('Nesta janela: {nome}', { nome: App.travas.nome(escopo) }) }, ...lista] : lista;
  }

  const contextoOuGeral = alvo => { const e = contexto(alvo); return temAcao(e) ? e : acoesGerais(); };

  // Campo de texto e texto selecionado ficam com o menu do navegador.
  function nativo(alvo) {
    if (alvo.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .menu-app, dialog[open], #view a[href]')) return true;
    const s = window.getSelection && window.getSelection();
    return !!(s && !s.isCollapsed && String(s).trim());
  }

  let ignorarNativo = 0;
  document.addEventListener('contextmenu', ev => {
    if (!(ev.target instanceof Element)) return;
    if (caixa && caixa.contains(ev.target)) { ev.preventDefault(); return; }
    if (Date.now() < ignorarNativo) { ev.preventDefault(); return; } // veio do mesmo toque longo que já abriu o menu
    if (nativo(ev.target)) return;
    const itens = comCabecalho(contextoOuGeral(ev.target));
    let x = ev.clientX, y = ev.clientY;
    if (!x && !y) { const r = ev.target.getBoundingClientRect(); x = r.left + 16; y = r.top + 16; } // teclado (tecla de menu ou Shift+F10)
    if (abrir(x, y, itens, ev.target.closest('[tabindex], button, a') || null)) ev.preventDefault();
  });

  // Toque longo (celular): mesmo menu, no ponto do dedo. Mexer mais de 10 px é rolagem e cancela.
  let toque = null;
  const cancelarToque = () => { if (toque) { clearTimeout(toque.t); toque = null; } };
  document.addEventListener('pointerdown', ev => {
    cancelarToque();
    if (ev.pointerType !== 'touch' || !ev.isPrimary || !(ev.target instanceof Element) || nativo(ev.target) || ev.target.closest('.ini-cel-alca')) return;
    const alvo = ev.target, x = ev.clientX, y = ev.clientY;
    toque = { x, y, t: setTimeout(() => {
      toque = null;
      const itens = comCabecalho(contextoOuGeral(alvo));
      if (!abrir(x, y, itens, alvo.closest('[tabindex], button, a') || null)) return;
      ignorarNativo = Date.now() + 800;
      const calar = e => { e.preventDefault(); e.stopPropagation(); };
      document.addEventListener('click', calar, { capture: true, once: true }); // o dedo que levanta não aciona o que estava embaixo
      setTimeout(() => document.removeEventListener('click', calar, true), 800);
    }, LONGO) };
  }, true);
  document.addEventListener('pointermove', ev => { if (toque && Math.hypot(ev.clientX - toque.x, ev.clientY - toque.y) > 10) cancelarToque(); }, true);
  document.addEventListener('pointerup', cancelarToque, true);
  document.addEventListener('pointercancel', cancelarToque, true);
  App.on('rota', () => fechar(false));
})();
