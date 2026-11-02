/* Travas do workspace: "Travar layout" e "Travar cards" (estado.prefs, sincronizadas), botão de cadeado e menu pequeno.
   Início e Kanban pedem o botão a App.travas.html() e consultam App.travas.layout() / cards(). */
(function () {
  'use strict';
  const { esc, icone } = App.u;
  const T = (texto, vars) => esc(App.t(texto, vars));

  Object.assign(App.I18N.en, {
    'Travas': 'Locks',
    'Travas: layout e cards': 'Locks: layout and cards',
    'Travar layout': 'Lock layout',
    'Travar cards': 'Lock cards',
    'Impede mover e redimensionar widgets e mover colunas': 'Stops moving and resizing widgets and moving columns',
    'Impede arrastar cards no Kanban e reordenar tarefas sem data na lista': 'Stops dragging cards on the Kanban and reordering undated tasks in the list',
    'Layout travado': 'Layout locked',
    'Cards travados': 'Cards locked',
    'Destrave o layout no cadeado para personalizar': 'Unlock the layout with the padlock to customize'
  });

  const CHAVE = { layout: 'travarLayout', cards: 'travarCards' };
  const ler = k => !!(App.estado && App.estado.prefs && App.estado.prefs[CHAVE[k]] === true);
  let aberto = false;

  const menuHtml = () => `<div class="travas-menu" role="menu" aria-label="${T('Travas')}">${Object.keys(CHAVE).map(k => {
    const on = ler(k);
    return `<button type="button" role="menuitemcheckbox" class="travas-i${on ? ' on' : ''}" aria-checked="${on}" data-travas="${k}" data-foco="travas:${k}">
      <span class="ck">${on ? icone('check') : ''}</span>
      <span><b>${T(k === 'layout' ? 'Travar layout' : 'Travar cards')}</b><small>${T(k === 'layout' ? 'Impede mover e redimensionar widgets e mover colunas' : 'Impede arrastar cards no Kanban e reordenar tarefas sem data na lista')}</small></span>
    </button>`;
  }).join('')}</div>`;

  // Botão de cadeado (fechado se alguma trava está ligada) e, se aberto, o menu. Sempre dentro de um contêiner .travas-box.
  function html() {
    const on = ler('layout') || ler('cards');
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
      if (focar) box.querySelector('.travas-i').focus();
    } else if (focar) btn.focus();
  }

  function definir(k, valor) {
    if (!App.estado.prefs) App.estado.prefs = {};
    App.estado.prefs[CHAVE[k]] = !!valor;
    App.salvar(); // as visões redesenham ao ouvir 'mudou'
    const alvo = document.querySelector(`.travas-i[data-travas="${k}"]`);
    if (alvo) alvo.focus();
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
    else if (Object.hasOwn(CHAVE, acao)) definir(acao, !ler(acao));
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

  App.travas = { layout: () => ler('layout'), cards: () => ler('cards'), html, definir };
})();
