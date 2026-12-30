(function () {
  'use strict';
  const { icone, T } = App.u;

  Object.assign(App.I18N.en, {
    '{n} item será excluído para sempre. Não dá para desfazer.': '{n} item will be deleted forever. This cannot be undone.', '{n} itens serão excluídos para sempre. Não dá para desfazer.': '{n} items will be deleted forever. This cannot be undone.', 'Os itens apagados da janela marcada também saem.': 'The deleted items of the selected window go too.',
    'Seleção múltipla': 'Multiple selection', 'Sair da seleção': 'Exit selection', 'Marcar': 'Select', 'Desmarcar da seleção': 'Deselect',
    '{n} item excluído': '{n} item deleted', '{n} itens excluídos': '{n} items deleted',
    '{n} item restaurado': '{n} item restored', '{n} itens restaurados': '{n} items restored',
    '{n} item excluído de vez': '{n} item deleted forever', '{n} itens excluídos de vez': '{n} items deleted forever'
  });

  const VISOES = ['lista', 'kanban', 'projetos', 'gastos', 'notas', 'habitos', 'quadros', 'lixeira'];
  const SELETORES = {
    item: '.tarefa[data-id], .gs-linha[data-id], .achado[data-id], .kb-cartao[data-id]',
    projeto: '.cartao-projeto[data-id], .kb-cartao[data-id]',
    habito: '.hab[data-id]', nota: '.nt-linha[data-id]', pasta: '.nt-pasta[data-id]', quadro: '.qd-linha[data-id]', lixo: '.lx-linha'
  };
  const PRINCIPAL = '.linha[tabindex], a.nt-abrir, a.qd-abrir, button.gs-abrir';
  const FOCAVEL = 'a[href], button, input, select, [tabindex]';
  const view = document.getElementById('view');
  let sel = null, toque = false;

  const idDe = (tipo, no) => (tipo === 'lixo' ? no.dataset.mov : no.dataset.id);
  const emProjetos = () => { const j = App.rota.params && App.rota.params.janela; return !!j && j.tipo === 'projetos'; };
  function ler(el) {
    if (!(el instanceof Element) || !view.contains(el) || !App.rota || !VISOES.includes(App.rota.visao)) return null;
    const tipos = App.rota.visao === 'lixeira' ? ['lixo'] : ['habito', 'nota', 'pasta', 'quadro', emProjetos() ? 'projeto' : 'item'];
    for (const tipo of tipos) {
      const no = el.closest(SELETORES[tipo]);
      if (no) return { tipo, id: idDe(tipo, no), no };
    }
    return null;
  }
  const nos = () => [...view.querySelectorAll(SELETORES[sel.tipo])];
  const doModo = el => { const r = sel && ler(el); return r && r.tipo === sel.tipo ? r : null; };

  function trocar(el, attr, valor) {
    if (el.getAttribute(attr) === valor) return;
    let antes = sel.antes.get(el);
    if (!antes) sel.antes.set(el, antes = {});
    if (!(attr in antes)) antes[attr] = el.getAttribute(attr);
    el.setAttribute(attr, valor);
  }
  const principal = no => (no.matches(FOCAVEL) ? no : no.querySelector(PRINCIPAL) || no);
  const nomeDe = no => { const t = no.querySelector('h2, .lx-titulo'); return t ? t.textContent.trim() : ''; };

  function marcar(no) {
    const on = sel.ids.has(idDe(sel.tipo, no)), alvo = principal(no);
    no.classList.add('sel-item');
    no.classList.toggle('sel-on', on);
    if (![...no.children].some(c => c.classList.contains('sel-caixa'))) no.insertAdjacentHTML('beforeend', `<span class="sel-caixa" aria-hidden="true">${App.u.CHECK}</span>`);
    if (!alvo.matches(FOCAVEL)) trocar(alvo, 'tabindex', '0');
    no.querySelectorAll(FOCAVEL).forEach(f => { if (f !== alvo) trocar(f, 'tabindex', '-1'); });
    if (alvo !== no || !no.matches('a, button')) { if (nomeDe(no) && alvo === no) trocar(alvo, 'aria-label', nomeDe(no)); }
    trocar(alvo, 'role', 'checkbox');
    trocar(alvo, 'aria-checked', String(on));
  }

  function pintar() {
    if (!sel) return;
    sel.obs.disconnect();
    const lista = nos(), vivos = new Set(lista.map(no => idDe(sel.tipo, no)));
    for (const id of sel.ids) if (!vivos.has(id)) sel.ids.delete(id);
    lista.forEach(marcar);
    desenharBarra();
    sel.obs.observe(view, { childList: true, subtree: true });
  }

  const plano = () => App.emMassa.plano(sel.tipo, [...sel.ids]);
  const botoesDoPlano = () => { const p = plano(); return p ? p.botoes : []; };
  function executar(id, botao) {
    const b = botoesDoPlano().find(x => x.id === id);
    if (b && sel.ids.size) b.fn(botao, [...sel.ids], () => sair(false));
  }

  function desenharBarra() {
    const n = sel.ids.size, lixo = sel.tipo === 'lixo';
    if (!n) sel.confirma = false;
    const contagem = T(n === 1 ? '1 selecionado' : '{n} selecionados', { n });
    const botao = (acao, rotulo, classe, vazio) => `<button type="button" class="botao ${classe}" data-sel="${acao}"${vazio && !n ? ' disabled' : ''}>${T(rotulo)}</button>`;
    const janela = lixo && [...sel.ids].some(c => c.startsWith('janela:'));
    sel.barra.classList.toggle('sel-plano', !lixo);
    const html = !lixo ? `<div class="sel-topo"><button type="button" class="botao-icone" data-sel="sair" aria-label="${T('Sair da seleção')}" title="${T('Sair da seleção')}">${icone('x')}</button>
          <span class="sel-n" role="status">${contagem}</span></div>
        <div class="sel-acoes">${botoesDoPlano().map(b => `<button type="button" class="botao" data-sel="x:${b.id}" data-nome="${b.id}"${n ? '' : ' disabled'}>${b.icone}<span>${T(b.rotulo)}</span></button>`).join('')}<button type="button" class="botao" data-sel="mais" aria-haspopup="menu">${icone('mais')}<span>${T('Mais')}</span></button><button type="button" class="botao-icone sel-lixar" data-sel="excluir" aria-label="${T('Excluir')}" title="${T('Excluir')}"${n ? '' : ' disabled'}>${icone('lixeira')}</button></div>`
      : sel.confirma
      ? `<p class="sel-aviso" role="alert">${T(n === 1 ? '{n} item será excluído para sempre. Não dá para desfazer.' : '{n} itens serão excluídos para sempre. Não dá para desfazer.', { n })}${janela ? ' ' + T('Os itens apagados da janela marcada também saem.') : ''}</p>
        <div class="sel-acoes">${botao('apagar-sim', 'Excluir para sempre', 'perigo')}${botao('apagar-nao', 'Cancelar', '')}</div>`
      : `<div class="sel-topo"><button type="button" class="botao-icone" data-sel="sair" aria-label="${T('Sair da seleção')}" title="${T('Sair da seleção')}">${icone('x')}</button>
          <span class="sel-n" role="status">${contagem}</span>${botao('tudo', 'Selecionar tudo', '')}</div>
        <div class="sel-acoes">${botao('restaurar', 'Restaurar', 'primario', true) + botao('apagar', 'Excluir para sempre', 'perigo', true)}</div>`;
    if (sel.barra.dataset.html === html) return;
    const foco = sel.barra.contains(document.activeElement) ? document.activeElement.dataset.sel : null;
    sel.barra.dataset.html = html;
    sel.barra.innerHTML = html;
    sel.barra.classList.toggle('sel-lixo', lixo);
    if (foco) { const b = sel.barra.querySelector(`[data-sel="${foco}"]:not(:disabled)`); if (b) b.focus({ preventScroll: true }); }
  }

  function alternar(id) {
    if (!sel.ids.delete(id)) sel.ids.add(id);
    sel.confirma = false;
    pintar();
  }
  function tudo() {
    if (sel.tipo === 'item' && App.lista && App.lista.mostrarTudo) App.lista.mostrarTudo();
    if (sel.tipo === 'nota') App.notas.mostrarTudo();
    sel.ids = new Set(nos().map(no => idDe(sel.tipo, no)));
    sel.confirma = false;
    pintar();
  }

  function sair(devolverFoco) {
    if (!sel) return;
    const ultimo = [...sel.ids][0], tipo = sel.tipo;
    sel.obs.disconnect();
    nos().forEach(no => {
      no.classList.remove('sel-item', 'sel-on');
      const c = [...no.children].find(x => x.classList.contains('sel-caixa'));
      if (c) c.remove();
      [no, ...no.querySelectorAll('*')].forEach(el => {
        const antes = sel.antes.get(el);
        if (antes) for (const [attr, v] of Object.entries(antes)) v === null ? el.removeAttribute(attr) : el.setAttribute(attr, v);
      });
    });
    sel.barra.remove();
    sel = null;
    document.body.classList.remove('selecionando');
    if (!devolverFoco) return;
    const no = [...view.querySelectorAll(SELETORES[tipo])].find(x => !ultimo || idDe(tipo, x) === ultimo);
    if (no) principal(no).focus({ preventScroll: true });
    else view.focus({ preventScroll: true });
  }

  function iniciar(tipo, id) {
    sair(false);
    if (tipo === 'lixo' && App.lixeira.soltar) App.lixeira.soltar();
    const barra = document.createElement('div');
    barra.className = 'sel-barra';
    barra.setAttribute('role', 'toolbar');
    barra.setAttribute('aria-label', App.t('Seleção múltipla'));
    document.body.append(barra);
    sel = { tipo, ids: new Set([id]), barra, antes: new WeakMap(), rota: App.rota.hash, confirma: false, obs: new MutationObserver(pintar) };
    barra.addEventListener('click', clicarBarra);
    document.body.classList.add('selecionando');
    pintar();
    const no = nos().find(x => idDe(tipo, x) === id);
    if (no) principal(no).focus({ preventScroll: true });
  }

  const EXCLUIR = {
    item: [id => App.itens.achar(id), id => App.itens.excluir(id, { silencioso: true }), id => App.itens.restaurar(id)],
    projeto: [id => App.u.achar(App.estado.projetos, id), id => App.projetos.excluir(id, { silencioso: true }), id => App.projetos.restaurar(id)],
    nota: [id => App.u.achar(App.estado.notas, id), id => App.notas.excluir(id, { silencioso: true }), id => App.notas.restaurar(id)],
    pasta: [id => App.u.achar(App.estado.pastas, id), id => App.pastas.excluir(id, { silencioso: true }), id => App.pastas.restaurar(id)],
    habito: [id => App.habitos.achar(id), id => App.habitos.excluir(id, { silencioso: true }), id => App.habitos.restaurar(id)],
    quadro: [id => App.u.achar(App.estado.quadros, id), id => App.quadros.excluir(id, { silencioso: true }), id => App.quadros.restaurar(id)]
  };

  function excluir() {
    if (!sel.ids.size) return;
    const [achar, apagar, restaurar] = EXCLUIR[sel.tipo];
    const feitos = [...sel.ids].filter(id => { const x = achar(id); return x && !x.excluidoEm; });
    sair(false);
    feitos.forEach(apagar);
    App.salvarAgora();
    view.focus({ preventScroll: true });
    App.toastDesfazer(App.t(feitos.length === 1 ? '{n} item excluído' : '{n} itens excluídos', { n: feitos.length }), () => { feitos.forEach(restaurar); App.salvarAgora(); });
  }

  function naLixeira(metodo, frase) {
    const chaves = [...sel.ids];
    sair(false);
    const n = App.lixeira[metodo](chaves);
    view.focus({ preventScroll: true });
    App.toast(App.t(frase[n === 1 ? 0 : 1], { n }));
  }

  function acao(nome, botao) {
    if (nome.startsWith('x:')) return executar(nome.slice(2), botao);
    if (nome === 'mais') {
      const p = plano(), lista = p && p.mais ? p.mais(botao) : [];
      return menuDe(botao, [...lista, lista.length && 'sep', { rotulo: App.t('Selecionar tudo'), fn: () => sel && tudo() }]);
    }
    if (nome === 'sair') return sair(true);
    if (nome === 'tudo') return tudo();
    if (nome === 'excluir') return excluir();
    if (nome === 'restaurar') return naLixeira('restaurarVarios', ['{n} item restaurado', '{n} itens restaurados']);
    if (nome === 'apagar-sim') return naLixeira('apagarVarios', ['{n} item excluído de vez', '{n} itens excluídos de vez']);
    if ((nome !== 'apagar' && nome !== 'apagar-nao') || !sel.ids.size) return;
    sel.confirma = nome === 'apagar';
    pintar();
    const b = sel.barra.querySelector(`[data-sel="${sel.confirma ? 'apagar-nao' : 'apagar'}"]`);
    if (b) b.focus({ preventScroll: true });
  }
  function clicarBarra(ev) {
    const b = ev.target.closest('[data-sel]');
    if (b && !b.disabled) acao(b.dataset.sel, b);
  }

  function menuDoModo(ev, r) {
    const n = sel.ids.size;
    let x = ev.clientX, y = ev.clientY;
    if (!x && !y) { const c = r.no.getBoundingClientRect(); x = c.left + 16; y = c.top + 16; }
    App.menu.abrir(x, y, [
      { rotulo: App.t(sel.ids.has(r.id) ? 'Desmarcar da seleção' : 'Marcar'), fn: () => sel && alternar(r.id) },
      { rotulo: App.t('Selecionar tudo'), fn: () => sel && tudo() },
      { rotulo: App.t('Sair da seleção'), fn: () => sair(true) },
      n && 'sep',
      ...(n && sel.tipo !== 'lixo' ? botoesDoPlano().map(b => ({ rotulo: App.t(b.rotulo), fn: () => sel && executar(b.id, principal(r.no)) })) : []),
      n && sel.tipo === 'lixo' && { rotulo: App.t('Restaurar'), fn: () => sel && acao('restaurar') },
      n && { rotulo: App.t(sel.tipo === 'lixo' ? 'Excluir para sempre' : 'Excluir'), perigo: true, fn: () => sel && acao(sel.tipo === 'lixo' ? 'apagar' : 'excluir') }
    ], principal(r.no));
  }

  function juntar(alvo, itens) {
    const r = !sel && itens && ler(alvo);
    if (!r) return itens;
    const lista = itens.filter(Boolean), novo = { rotulo: App.t('Selecionar vários'), fn: () => iniciar(r.tipo, r.id) };
    const fim = lista.lastIndexOf('sep');
    lista.splice(fim < 0 ? lista.length : fim, 0, novo);
    return lista;
  }

  window.addEventListener('pointerdown', ev => {
    toque = ev.pointerType === 'touch';
    if (doModo(ev.target) && !App.menu.aberto()) ev.stopPropagation();
  }, true);
  const deOutroTipo = el => { const r = sel && ler(el); return !!r && r.tipo !== sel.tipo; };
  window.addEventListener('click', ev => {
    const r = doModo(ev.target);
    if (!r && deOutroTipo(ev.target)) { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
    if (!r) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    alternar(r.id);
  }, true);
  window.addEventListener('contextmenu', ev => {
    const r = doModo(ev.target);
    if (!r) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!toque) menuDoModo(ev, r);
  }, true);
  window.addEventListener('dragstart', ev => { if (doModo(ev.target)) ev.preventDefault(); }, true);
  window.addEventListener('keydown', ev => {
    toque = false;
    if (!sel || App.menu.aberto() || document.querySelector('dialog[open]')) return;
    const escrevendo = App.u.editando(ev.target), r = doModo(ev.target);
    const usar = fn => { ev.preventDefault(); ev.stopPropagation(); fn(); };
    if (ev.key === 'Escape') { if (!escrevendo) usar(() => (sel.confirma ? acao('apagar-nao') : sair(true))); }
    else if (escrevendo) return;
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') usar(tudo);
    else if (ev.key === 'Delete') usar(() => acao(sel.tipo === 'lixo' ? 'apagar' : 'excluir'));
    else if (r && (ev.key === 'Enter' || ev.key === ' ')) usar(() => { if (!ev.repeat) alternar(r.id); });
    else if (r && ev.key.startsWith('Arrow') && (ev.altKey || ev.ctrlKey || ev.metaKey)) usar(() => {});
  }, true);
  window.addEventListener('keyup', ev => { if (ev.key === ' ' && doModo(ev.target)) ev.preventDefault(); }, true);
  App.on('rota', () => { if (sel && App.rota.hash !== sel.rota) sair(false); });

  function menuDe(origem, itens) {
    const r = origem.getBoundingClientRect();
    if (!App.menu.abrir(r.left, r.top, itens, origem)) return;
    const m = document.querySelector('.menu-app:not(.menu-app-baixo)');
    if (m) m.style.top = Math.max(8, r.top - m.offsetHeight - 8) + 'px';
  }
  function encerrar() {
    sair(false);
    view.focus({ preventScroll: true });
  }

  App.selecao = { juntar, iniciar, sair: () => sair(true), ativa: () => !!sel, menu: menuDe, encerrar };
})();
