(function () {
  'use strict';
  const { esc, icone } = App.u;

  Object.assign(App.I18N.en, {
    'Menu de contexto': 'Context menu', 'Abrir': 'Open', 'Desfazer pagamento': 'Undo payment',
    'Nova tarefa nesta coluna': 'New task in this column', 'Novo compromisso neste dia': 'New appointment on this day',
    'Opções da coluna': 'Column options', 'Mover para cima': 'Move up', 'Mover para baixo': 'Move down',
    'Destravar layout': 'Unlock layout', 'Destravar cards': 'Unlock cards', 'Ver no Kanban': 'View as Kanban', 'Ver na Lista': 'View as List', 'Ver em grade': 'View as grid'
  });

  const traco = d => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const SETAS = { sobe: 'M5 12l5-5 5 5', desce: 'M5 8l5 5 5-5', esquerda: 'M12 5l-5 5 5 5', direita: 'M8 5l5 5-5 5', volta: 'M7 4 3.5 7.5 7 11M3.5 7.5h8a4.5 4.5 0 0 1 0 9H9' };
  const ICONE_DE = {
    ext: ['Abrir', 'Abrir o link', 'Exportar'], lapis: ['Editar', 'Editar projeto', 'Editar pasta', 'Editar hábito', 'Editar janela', 'Renomear', 'Editar texto', 'Editar como texto', 'Renomear grupo'],
    check: ['Concluir', 'Marcar como pago', 'Marcar hoje', 'Marcar', 'Selecionar vários', 'Selecionar tudo'], tarefas: ['Reabrir', 'Desfazer pagamento', 'Nova tarefa neste dia', 'Nova tarefa'],
    cal: ['Mover para amanhã', 'Novo compromisso neste dia', 'Data', 'Dias da semana'], plus: ['Salvar como modelo', 'Nova categoria', 'Nova tarefa nesta coluna', 'Nova janela', 'Nova nota nesta pasta', 'Nova coluna'], kanban: ['Enviar ao Kanban', 'Tirar do Kanban', 'Ver no Kanban', 'Opções da coluna', 'Coluna'],
    lista: ['Enviar à Lista', 'Tirar da Lista', 'Ver na Lista'], grade: ['Ver em grade', 'Compacto', 'Completo', 'Tamanho', 'Ver todos os modelos'], lixeira: ['Excluir', 'Excluir para sempre', 'Excluir janela', 'Excluir pasta', 'Excluir nota', 'Excluir quadro', 'Excluir grupo', 'Apagar Vault', 'Remover'],
    'cadeado-aberto': ['Destravar layout', 'Destravar cards'], cadeado: ['Travar layout', 'Travar cards'], x: ['Desativar', 'Desmarcar da seleção', 'Sair da seleção'], copy: ['Copiar', 'Duplicar', 'Colar'], fixar: ['Fixar', 'Desafixar'],
    pasta: ['Mover para pasta', 'Mover'], projetos: ['Mover para projeto'], tag: ['Categoria', 'Prioridade'], gastos: ['Valor', 'Mudar valor'], sol: ['Cor'], volta: ['Restaurar'], inicio: ['Ir para o Início'], ajustes: ['Ajustes'],
    sobe: ['Mover para cima'], desce: ['Mover para baixo'], esquerda: ['Mover para antes', 'Mover para a esquerda'], direita: ['Mover para depois', 'Mover para a direita']
  };
  const iconeDoItem = it => {
    const nome = it.ico || Object.keys(ICONE_DE).find(k => ICONE_DE[k].some(r => App.t(r) === it.rotulo));
    return nome ? (SETAS[nome] ? traco(SETAS[nome]) : icone(nome)) : '';
  };
  function agrupados(itens) {
    const saida = [];
    for (const it of itens.filter(Boolean)) {
      const ultimo = saida[saida.length - 1];
      if (it === 'sep') { if (ultimo && ultimo !== 'sep' && !ultimo.cab) saida.push(it); continue; }
      if (it.perigo && ultimo && ultimo !== 'sep' && !ultimo.cab && !ultimo.perigo) saida.push('sep');
      saida.push(it);
    }
    if (saida[saida.length - 1] === 'sep') saida.pop();
    return saida;
  }

  const LONGO = 550;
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

  function abrir(x, y, itens, origem) {
    fechar(false);
    itens = agrupados(itens);
    if (!itens.length) return false;
    volta = origem && origem.focus ? origem : (document.activeElement !== document.body ? document.activeElement : null);
    caixa = document.createElement('div');
    caixa.className = 'menu-app';
    caixa.setAttribute('role', 'menu');
    caixa.setAttribute('aria-label', App.t('Menu de contexto'));
    caixa.innerHTML = itens.map((it, i) => it === 'sep' ? '<div class="menu-app-sep" role="separator"></div>'
      : it.cab ? `<div class="menu-app-cab" role="presentation">${esc(it.cab)}</div>`
      : `<button type="button" role="menuitem" class="menu-app-i${it.perigo ? ' perigo' : ''}" data-i="${i}"${it.desabilitado ? ' disabled aria-disabled="true"' : ''}><i class="menu-app-ic" aria-hidden="true">${iconeDoItem(it)}</i><span>${esc(it.rotulo)}${it.desc ? `<small>${esc(it.desc)}</small>` : ""}</span></button>`).join('');
    if (App.u.movel()) {
      veu = document.createElement('div');
      veu.className = 'menu-app-veu';
      veu.setAttribute('aria-hidden', 'true');
      caixa.classList.add('menu-app-baixo');
      document.body.append(veu, caixa);
    } else {
      document.body.append(caixa);
      const w = caixa.offsetWidth, h = caixa.offsetHeight, m = 8;
      const esq = Math.max(m, Math.min(x, document.documentElement.getBoundingClientRect().width - w - m)), topo = Math.max(m, Math.min(y, window.innerHeight - h - m));
      caixa.style.left = esq + 'px';
      caixa.style.top = topo + 'px';
      caixa.style.transformOrigin = `${x - esq}px ${y - topo}px`;
    }
    const botoes = () => [...caixa.querySelectorAll('.menu-app-i:not(:disabled)')];
    caixa.addEventListener('click', ev => {
      const b = ev.target.closest('.menu-app-i');
      if (!b || b.disabled) return;
      const fn = itens[Number(b.dataset.i)].fn;
      fechar(false);
      setTimeout(fn, 0);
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

  const janelaAtual = () => App.rota && App.rota.params && App.rota.params.janela;
  const visaoAtual = () => App.rota && App.rota.visao;
  const clicar = (raiz, seletor) => { const b = raiz && raiz.querySelector(seletor); if (b && !b.disabled) b.click(); };

  function acoesItem(id) {
    const it = App.estado.itens.find(x => x.id === id && !x.excluidoEm);
    if (!it) return null;
    if (!App.u.ehTarefa(it)) return [{ rotulo: App.t('Abrir'), fn: () => App.abrirItem(it) }, 'sep', { rotulo: App.t('Excluir'), perigo: true, fn: () => App.itens.excluir(it.id) }];
    const j = App.janela(it.janelaId), v = visaoAtual(), kanban = j && App.kanbanAtivo(j);
    const ordem = App.ordemManual.pode(it.id), amanha = App.u.somarDias(App.u.hoje(), 1);
    return [
      { rotulo: App.t('Abrir'), fn: () => App.abrirItem(it) },
      { rotulo: App.t(it.feito ? 'Reabrir' : 'Concluir'), fn: () => App.itens.concluir(it.id, !it.feito) },
      !it.feito && it.data !== amanha ? { rotulo: App.t('Mover para amanhã'), fn: () => App.moverParaAmanha(it.id) } : null,
      ordem.cima ? { rotulo: App.t('Mover para cima'), fn: () => App.ordemManual.mover(it.id, -1) } : null,
      ordem.baixo ? { rotulo: App.t('Mover para baixo'), fn: () => App.ordemManual.mover(it.id, 1) } : null,
      kanban && v === 'lista' ? { rotulo: App.t(it.noKanban ? 'Tirar do Kanban' : 'Enviar ao Kanban'), fn: () => App.itens.definirLugar(it.id, 'kanban', !it.noKanban) } : null,
      kanban && v === 'kanban' ? { rotulo: App.t(it.noLista ? 'Tirar da Lista' : 'Enviar à Lista'), fn: () => App.itens.definirLugar(it.id, 'lista', !it.noLista) } : null,
      'sep',
      { rotulo: App.t('Excluir'), perigo: true, fn: () => App.itens.excluir(it.id) }
    ];
  }
  const acoesDia = data => [{ rotulo: App.t('Nova tarefa neste dia'), fn: () => App.abrirItem(null, { janelaId: 'tarefas', data }) },
    { rotulo: App.t('Novo compromisso neste dia'), fn: () => App.abrirItem(null, { tipo: 'compromisso', data }) }];
  function acoesProjeto(id) {
    const p = App.estado.projetos.find(x => x.id === id && !x.excluidoEm);
    if (!p) return null;
    return [{ rotulo: App.t('Abrir'), fn: () => App.detalheProjeto(p) }, { rotulo: App.t('Editar projeto'), fn: () => App.abrirProjeto(p) }, 'sep', { rotulo: App.t('Excluir'), perigo: true, fn: () => App.projetos.excluir(p.id) }];
  }
  const travaLayout = () => ({ rotulo: App.t(App.travas.layout() ? 'Destravar layout' : 'Travar layout'), desc: App.t(App.travas.descricao('layout')), trava: true, fn: () => App.travas.definir('layout', !App.travas.layout()) });
  const travaCards = () => ({ rotulo: App.t(App.travas.cards() ? 'Destravar cards' : 'Travar cards'), desc: App.t(App.travas.descricao('cards')), trava: true, fn: () => App.travas.definir('cards', !App.travas.cards()) });

  function acoesColuna(col) {
    return [
      col.querySelector('[data-acao="novo"]') ? { rotulo: App.t('Nova tarefa nesta coluna'), fn: () => clicar(col, '[data-acao="novo"]') } : null,
      col.querySelector('[data-acao="menu"]') ? { rotulo: App.t('Opções da coluna'), fn: () => clicar(col, '[data-acao="menu"]') } : null,
      'sep', travaLayout()
    ];
  }
  function acoesVazio() {
    const v = visaoAtual(), j = janelaAtual();
    const novo = App.criarAqui.disponivel() ? { rotulo: App.criarAqui.rotulo(), fn: App.criarAqui.fazer } : null;
    const alterna = j && App.kanbanAtivo(j) && (v === 'lista' || v === 'projetos' || v === 'kanban')
      ? { rotulo: App.t(v === 'kanban' ? (j.tipo === 'projetos' ? 'Ver em grade' : 'Ver na Lista') : 'Ver no Kanban'), fn: () => App.ir(App.u.rotaJanela(j, v === 'kanban' ? '' : '/kanban')) } : null;
    const trava = v === 'kanban' ? travaLayout() : v === 'lista' ? travaCards() : null;
    return [novo, alterna, trava, excluirJanela(j)];
  }
  const excluivel = j => !!j && !App.janelas.fixa(j.id);
  const excluirJanela = j => excluivel(j) ? { rotulo: App.t('Excluir janela'), perigo: true, fn: () => App.janelas.excluir(j.id) } : null;
  function acoesDestino(a) {
    const chave = String(a.dataset.chave), j = chave.startsWith('j:') ? App.janela(chave.slice(2)) : null;
    const modulo = j ? j.id : chave;
    const desativar = App.modulos.lista.includes(modulo) ? { rotulo: App.t('Desativar'), fn: () => { a.focus(); App.confirmarDesativar(modulo); } } : null;
    const excluir = excluirJanela(j);
    if (!j && !desativar) return null;
    return [{ rotulo: App.t('Abrir'), fn: () => App.ir(a.getAttribute('href')) }, desativar || excluir ? 'sep' : null, desativar, excluir];
  }

  function acoesGasto(id) {
    const l = acoesItem(id), it = App.itens.achar(id);
    if (!l || !it || App.u.ehGasto(it) || !App.u.ehTarefa(it)) return l;
    const botao = () => document.querySelector(`#view .gs-btn[data-id="${CSS.escape(id)}"]`);
    if (botao()) l.splice(1, 0, { rotulo: App.t(it.pago ? 'Desfazer pagamento' : 'Marcar como pago'), fn: () => clicar(document, `#view .gs-btn[data-id="${CSS.escape(id)}"]`) });
    return l;
  }
  function acoesLixeira(linha) {
    const botao = acao => linha.querySelector(`[data-acao="${acao}"]`);
    if (!botao('restaurar')) return null;
    const restaurar = botao('restaurar'), apagar = botao('apagar');
    return [{ rotulo: App.t('Restaurar'), fn: () => restaurar.click() }, 'sep', { rotulo: App.t('Excluir para sempre'), perigo: true, fn: () => apagar.click() }];
  }

  function contexto(alvo) {
    let el;
    if ((el = alvo.closest('.lx-linha'))) return acoesLixeira(el);
    if ((el = alvo.closest('.gs-linha[data-id]'))) return acoesGasto(el.dataset.id);
    if ((el = alvo.closest('.hj-fila li[data-id]'))) return acoesItem(el.dataset.id);
    if ((el = alvo.closest('.hj-habitos li[data-id]'))) return App.habitos.menu(el.dataset.id, true);
    if ((el = alvo.closest('#rail a[data-chave], #abas a[data-chave]'))) { const l = acoesDestino(el); if (l) return l; }
    if ((el = alvo.closest('.tarefa[data-id], .cal-tar[data-id], .dia-item[data-id], .achado[data-id]'))) return acoesItem(el.dataset.id);
    if ((el = alvo.closest('.cal-dia[data-dia]'))) return acoesDia(el.dataset.dia);
    if (alvo.closest('.visao-dia')) return acoesDia(App.rota.params.dia);
    if ((el = alvo.closest('.kb-cartao[data-id]'))) { const j = janelaAtual(); return j && j.tipo === 'projetos' ? acoesProjeto(el.dataset.id) : acoesItem(el.dataset.id); }
    if ((el = alvo.closest('.cartao-projeto[data-id]'))) return acoesProjeto(el.dataset.id);
    if ((el = alvo.closest('.hab[data-id]'))) return App.habitos.menu(el.dataset.id);
    if ((el = alvo.closest('.nt-pasta[data-id]'))) return App.notas.menuPasta(el.dataset.id);
    if ((el = alvo.closest('.nt-linha[data-id]'))) return App.notas.menuNota(el.dataset.id);
    if ((el = alvo.closest('.qd-linha[data-id]'))) return App.quadrosLista.menu(el.dataset.id);
    if (alvo.closest('.qd-palco')) return App.quadroTela.menuDoPalco(alvo);
    if ((el = alvo.closest('.kb-col'))) return acoesColuna(el);
    return null;
  }
  const temAcao = l => !!l && l.some(x => x && x !== 'sep');
  function acoesGerais() {
    const l = acoesVazio();
    const lista = l.filter(Boolean);
    if (!lista.length) lista.push({ rotulo: App.t('Ir para o Início'), fn: () => App.ir('#/inicio') }, { rotulo: App.t('Ajustes'), fn: () => App.ir('#/ajustes') });
    return lista;
  }
  function comCabecalho(itens) {
    const lista = itens.filter(Boolean);
    const trava = lista.some(x => x && x.trava);
    const escopo = trava && App.travas.escopo();
    return escopo ? [{ cab: App.t('Nesta janela: {nome}', { nome: App.travas.nome(escopo) }) }, ...lista] : lista;
  }

  const contextoOuGeral = alvo => { const e = contexto(alvo); return temAcao(e) ? App.selecao.juntar(alvo, e) : acoesGerais(); };

  function nativo(alvo) {
    if (alvo.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .menu-app, dialog[open], #view a[href]:not(.nt-link)')) return true;
    const s = window.getSelection && window.getSelection();
    return !!(s && !s.isCollapsed && String(s).trim());
  }

  let ignorarNativo = 0;
  document.addEventListener('contextmenu', ev => {
    if (!(ev.target instanceof Element)) return;
    if (caixa && caixa.contains(ev.target)) { ev.preventDefault(); return; }
    if (Date.now() < ignorarNativo) { ev.preventDefault(); return; }
    if (nativo(ev.target)) return;
    const itens = comCabecalho(contextoOuGeral(ev.target));
    let x = ev.clientX, y = ev.clientY;
    if (!x && !y) { const r = ev.target.getBoundingClientRect(); x = r.left + 16; y = r.top + 16; }
    if (abrir(x, y, itens, ev.target.closest('[tabindex], button, a') || null)) ev.preventDefault();
  });

  let toque = null;
  const cancelarToque = () => { if (toque) { clearTimeout(toque.t); toque = null; } };
  document.addEventListener('pointerdown', ev => {
    cancelarToque();
    if (ev.pointerType !== 'touch' || !ev.isPrimary || !(ev.target instanceof Element) || nativo(ev.target) || ev.target.closest('.qd-palco')) return;
    const alvo = ev.target, x = ev.clientX, y = ev.clientY;
    toque = { x, y, t: setTimeout(() => {
      toque = null;
      const itens = comCabecalho(contextoOuGeral(alvo));
      if (!abrir(x, y, itens, alvo.closest('[tabindex], button, a') || null)) return;
      ignorarNativo = Date.now() + 800;
      const calar = e => { e.preventDefault(); e.stopPropagation(); };
      document.addEventListener('click', calar, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', calar, true), 800);
    }, LONGO) };
  }, true);
  document.addEventListener('pointermove', ev => { if (toque && Math.hypot(ev.clientX - toque.x, ev.clientY - toque.y) > 10) cancelarToque(); }, true);
  document.addEventListener('pointerup', cancelarToque, true);
  document.addEventListener('pointercancel', cancelarToque, true);
  App.on('rota', () => fechar(false));
})();
