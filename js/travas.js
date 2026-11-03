/* Travas do workspace por área: "Travar layout" e "Travar cards" (estado.prefs.travas[escopo], sincronizadas), botão de cadeado e menu pequeno.
   Escopo = 'inicio' ou o id da janela (a Lista e o Kanban de uma janela dividem o escopo dela). Sem escopo explícito, vale o da rota atual.
   Início e Kanban pedem o botão a App.travas.html() e consultam App.travas.layout() / cards(). */
(function () {
  'use strict';
  const { esc, icone } = App.u;
  const T = (texto, vars) => esc(App.t(texto, vars));

  Object.assign(App.I18N.en, {
    'Travas': 'Locks',
    'Travas: layout e cards': 'Locks: layout and cards',
    'Travar layout': 'Lock layout', 'Travar cards': 'Lock cards',
    'Mantém widgets e colunas no lugar.': 'Keeps widgets and columns in place.',
    'Mantém cards e tarefas no lugar.': 'Keeps cards and tasks in place.',
    'Nesta janela: {nome}': 'In this window: {nome}',
    'Layout travado': 'Layout locked',
    'Cards travados': 'Cards locked',
    'Destrave o layout no cadeado para personalizar': 'Unlock the layout with the padlock to customize',
    'Travas por área': 'Locks per area',
    'Cada janela tem as suas travas.': 'Each window has its own locks.',
    'Layout': 'Layout',
    'Cards': 'Cards'
  });

  const CHAVES = ['layout', 'cards'];
  let aberto = false;

  // Escopo da rota atual: 'inicio', o id da janela, ou null em páginas sem travas (Ajustes, Gastos, Lixeira, Vault).
  function escopoAtual() {
    const r = App.rota;
    if (!r) return null;
    if (r.visao === 'inicio') return 'inicio';
    return r.params && typeof r.params.janelaId === 'string' ? r.params.janelaId : null;
  }
  const janelaDe = esc_ => (esc_ && esc_ !== 'inicio' ? App.janela(esc_) : null);
  const nomeDe = escopo => (escopo === 'inicio' ? App.t('Início') : janelaDe(escopo) ? App.u.nomeJanela(janelaDe(escopo)) : '');

  // Só chave própria de prefs.travas vale ('toString', '__proto__' etc. herdam de Object.prototype).
  const registro = escopo => {
    const t = App.estado && App.estado.prefs && App.estado.prefs.travas;
    return typeof escopo === 'string' && t && typeof t === 'object' && Object.hasOwn(t, escopo) ? t[escopo] : null;
  };
  const ler = (k, escopo = escopoAtual()) => { const r = registro(escopo); return !!r && Object.hasOwn(r, k) && r[k] === true; };

  // Travas que fazem sentido na área: o Início só tem layout (nada nele usa cards); janela sem Kanban não tem colunas para travar.
  function aplicaveis(escopo = escopoAtual()) {
    if (escopo === 'inicio') return ['layout'];
    const j = janelaDe(escopo);
    if (!j) return [];
    return App.kanbanAtivo(j) ? ['layout', 'cards'] : ['cards'];
  }

  const rotulo = k => (k === 'layout' ? 'Travar layout' : 'Travar cards');
const descricao = k => (k === 'layout' ? 'Mantém widgets e colunas no lugar.' : 'Mantém cards e tarefas no lugar.');

  const menuHtml = () => {
    const escopo = escopoAtual();
    return `<div class="travas-menu" role="menu" aria-label="${T('Travas')}">
      <p class="travas-cab">${T('Nesta janela: {nome}', { nome: nomeDe(escopo) })}</p>${aplicaveis(escopo).map(k => {
    const on = ler(k, escopo);
    return `<button type="button" role="menuitemcheckbox" class="travas-i${on ? ' on' : ''}" aria-checked="${on}" data-travas="${k}" data-foco="travas:${k}">
      <span class="ck">${on ? icone('check') : ''}</span>
      <span><b>${T(rotulo(k))}</b><small>${T(descricao(k))}</small></span>
    </button>`;
  }).join('')}</div>`;
  };

  // Botão de cadeado (fechado se alguma trava da área está ligada) e, se aberto, o menu. Sempre dentro de um contêiner .travas-box.
  function html() {
    const on = aplicaveis().some(k => ler(k));
    return `<span class="travas-box">
      <button type="button" class="botao-icone travas-btn${on ? ' on' : ''}" data-travas="menu" data-foco="travas" aria-haspopup="menu" aria-expanded="${aberto}" aria-label="${T('Travas')}" title="${T('Travas: layout e cards')}">${icone(on ? 'cadeado' : 'cadeado-aberto')}</button>${aberto ? menuHtml() : ''}
    </span>`;
  }

  // Abre ou fecha o menu no próprio DOM (sem redesenhar a visão, que perderia o modo de edição e o foco).
  function alternar(box, abrir, focar) {
    aberto = abrir;
    const btn = box.querySelector('.travas-btn');
    const menu = box.querySelector('.travas-menu');
    if (menu) menu.remove();
    btn.setAttribute('aria-expanded', String(aberto));
    if (aberto) {
      btn.insertAdjacentHTML('afterend', menuHtml());
      if (focar) { const i = box.querySelector('.travas-i'); if (i) i.focus(); }
    } else if (focar) btn.focus();
  }

  // Liga ou desliga uma trava de uma área. O mapa inteiro passa por App.u.travasLimpas: escopo inválido não entra e área sem trava some.
  function definir(k, valor, escopo = escopoAtual()) {
    if (!CHAVES.includes(k) || typeof escopo !== 'string') return;
    if (!App.estado.prefs) App.estado.prefs = {};
    const velho = App.estado.prefs.travas;
    const mapa = {};
    if (velho && typeof velho === 'object') for (const e of Object.keys(velho)) if (Object.hasOwn(velho, e)) Object.defineProperty(mapa, e, { value: { ...velho[e] }, enumerable: true, writable: true, configurable: true });
    const reg = Object.hasOwn(mapa, escopo) ? mapa[escopo] : { layout: false, cards: false };
    reg[k] = !!valor;
    Object.defineProperty(mapa, escopo, { value: reg, enumerable: true, writable: true, configurable: true });
    App.estado.prefs.travas = App.u.travasLimpas(mapa);
    App.salvar(); // as visões redesenham ao ouvir 'mudou'
    const alvo = document.querySelector(`.travas-i[data-travas="${k}"]`);
    if (alvo) alvo.focus();
  }

  // Áreas para o Ajustes: o Início e cada janela viva, com as travas que fazem sentido nelas.
  function escopos() {
    const js = App.estado.janelas.filter(j => !j.excluidoEm).slice().sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
    return [{ id: 'inicio', nome: nomeDe('inicio'), aplica: aplicaveis('inicio') }]
      .concat(js.map(j => ({ id: j.id, nome: App.u.nomeJanela(j), aplica: aplicaveis(j.id) })));
  }

  document.addEventListener('click', ev => {
    const el = ev.target.closest && ev.target.closest('[data-travas]');
    if (!el) {
      if (aberto && !(ev.target.closest && ev.target.closest('.travas-box'))) {
        aberto = false;
        document.querySelectorAll('.travas-box').forEach(b => alternar(b, false, false));
      }
      return;
    }
    const acao = el.dataset.travas;
    if (acao === 'menu') alternar(el.closest('.travas-box'), !aberto, !aberto);
    else if (CHAVES.includes(acao)) definir(acao, !ler(acao));
  });

  document.addEventListener('keydown', ev => {
    const box = ev.target.closest && ev.target.closest('.travas-box');
    if (!box || !aberto) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); alternar(box, false, true); return; }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    const itens = [...box.querySelectorAll('.travas-i')];
    if (!itens.length) return;
    ev.preventDefault();
    const i = itens.indexOf(document.activeElement);
    itens[(i + (ev.key === 'ArrowDown' ? 1 : itens.length - 1)) % itens.length].focus();
  }, true);

  App.travas = { layout: escopo => ler('layout', escopo), cards: escopo => ler('cards', escopo), html, definir, escopo: escopoAtual, escopos, aplicaveis, nome: nomeDe };
})();
