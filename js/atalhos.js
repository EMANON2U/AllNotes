(function () {
  'use strict';
  const { esc, T } = App.u;

  Object.assign(App.I18N.en, {
    'Fecha o que estiver aberto (menu, folha, pop-up ou aviso)': 'Closes whatever is open (menu, sheet, pop-up or notice)',
    'Desfaz a ação do último aviso': 'Undoes the action of the last notice',
    'Nova tarefa, projeto ou nota, conforme a tela': 'New task, project or note, depending on the screen',
    'Trocar para a janela de mesmo número': 'Switch to the window with that number',
    'Alternar entre Lista e Kanban': 'Toggle between List and Kanban', 'Mostrar a lista de atalhos': 'Show the shortcut list', 'Fechar': 'Close',
    'Ir para o campo Gasto rápido, dentro de Gastos': 'Go to the Quick expense field, inside Expenses'
  });

  const LISTA = [
    ['Esc', 'Fecha o que estiver aberto (menu, folha, pop-up ou aviso)'],
    ['Ctrl + Z', 'Desfaz a ação do último aviso'],
    ['N', 'Nova tarefa, projeto ou nota, conforme a tela'],
    ['/', 'Buscar'],
    ['1 – 9', 'Trocar para a janela de mesmo número'],
    ['K', 'Alternar entre Lista e Kanban'],
    ['G', 'Ir para o campo Gasto rápido, dentro de Gastos'],
    ['?', 'Mostrar a lista de atalhos']
  ];
  const SEMPRE = ['Esc', 'Ctrl + Z'];
  const ligados = () => !(App.estado && App.estado.prefs && App.estado.prefs.atalhosTecla === false);
  App.atalhos = {
    ligados,
    lista: () => LISTA.filter(x => (ligados() || SEMPRE.includes(x[0])) && (x[0] !== 'G' || App.modulos.ligado('gastos'))).map(x => x.slice())
  };
  const mostrarDicas = () => document.documentElement.classList.toggle('sem-atalhos', !ligados());
  App.on('mudou', mostrarDicas);
  mostrarDicas();

  let ajuda = null;
  function abrirAjuda() {
    if (ajuda && ajuda.isConnected) return;
    ajuda = document.createElement('dialog');
    ajuda.className = 'atalhos';
    App.u.saidaAnimada(ajuda);
    ajuda.setAttribute('aria-labelledby', 'atalhos-t');
    ajuda.innerHTML = `<div class="atalhos-corpo"><h2 id="atalhos-t">${T('Atalhos de teclado')}</h2>
      <p class="subtitulo">${T('Os atalhos não funcionam enquanto você digita num campo.')}</p>
      <dl class="aj-atalhos">${App.atalhos.lista().map(([t, d]) => `<dt><kbd class="tecla">${esc(t)}</kbd></dt><dd>${T(d)}</dd>`).join('')}</dl>
      <button type="button" class="botao" data-fechar>${T('Fechar')}</button></div>`;
    ajuda.addEventListener('click', ev => { if (ev.target.closest('[data-fechar]') || ev.target === ajuda) ajuda.close(); });
    ajuda.addEventListener('close', () => { ajuda.remove(); });
    document.body.append(ajuda);
    ajuda.showModal();
    ajuda.querySelector('[data-fechar]').focus();
  }

  const DIGITA = 'textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=color]):not([type=file])';
  const digitando = el => el instanceof Element && !!el.closest(DIGITA);
  const janelaDaRota = () => App.rota && App.rota.params && App.rota.params.janela;

  document.addEventListener('keydown', ev => {
    if (ev.defaultPrevented || ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === 'Escape') {
      if (App.menu && App.menu.aberto()) { ev.preventDefault(); App.menu.fechar(); return; }
      if (digitando(ev.target) || document.querySelector('dialog[open]')) return;
      const aberto = document.querySelector('[aria-haspopup][aria-expanded="true"]');
      if (aberto) { ev.preventDefault(); aberto.click(); }
      return;
    }
    if (!ligados() || ev.repeat || digitando(ev.target) || document.querySelector('dialog[open]') || (App.menu && App.menu.aberto())) return;
    const k = ev.key;
    if (k === '?') { ev.preventDefault(); abrirAjuda(); return; }
    if (ev.shiftKey) return;
    if (k === 'n' || k === 'N') {
      const fab = document.getElementById('btnFab');
      if (fab && !fab.hidden) { ev.preventDefault(); fab.click(); }
    } else if (k === '/') {
      ev.preventDefault();
      document.getElementById('btnBusca').click();
    } else if (/^[1-9]$/.test(k)) {
      const j = App.janelas()[Number(k) - 1];
      if (j) { ev.preventDefault(); App.ir(`#/janela/${encodeURIComponent(j.id)}${App.visaoPara()}`); }
    } else if (k === 'g' || k === 'G') {
      if (!App.rota || App.rota.visao !== 'gastos') return;
      ev.preventDefault();
      App.gastoRapido.focar();
    } else if (k === 'k' || k === 'K') {
      const j = janelaDaRota();
      if (!j || !App.kanbanAtivo(j)) return;
      ev.preventDefault();
      App.ir(`#/janela/${encodeURIComponent(j.id)}${App.rota.visao === 'kanban' ? '' : '/kanban'}`);
    }
  });
})();
