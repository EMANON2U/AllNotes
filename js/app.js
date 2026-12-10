/* Monta rail, navbar, busca, tema e idioma ao vivo; inicia o roteador. Carrega por último. */
(function () {
  'use strict';
  const { esc, icone, hoje, T } = App.u;

  // ---------- Rail ----------
  const rail = document.getElementById('rail');
  let assinatura = '';

  function destinoJanela(j) {
    return `#/janela/${encodeURIComponent(j.id)}${App.visaoPara()}`;
  }
  function itemRail(chave, href, nome, ico) {
    return `<a class="rail-item" href="${esc(href)}" data-chave="${esc(chave)}">${App.u.iconeHtml(ico)}<span class="rot">${esc(nome)}</span></a>`;
  }
  function chaveAtiva() {
    const r = App.rota;
    if (!r) return null;
    if (r.params && r.params.janelaId) return 'j:' + r.params.janelaId;
    return r.visao;
  }
  // ---------- Barra de abas (celular, até 720px) ----------
  // Início, Calendário, as 2 primeiras janelas e "Mais". O .rail continua montado (escondido por CSS no celular).
  const abas = document.getElementById('abas');
  let assinaturaAbas = '';
  const itemAba = (chave, href, nome, ico) => `<a class="aba" href="${esc(href)}" data-chave="${esc(chave)}" aria-label="${esc(nome)}">${App.u.iconeHtml(ico)}<span>${esc(nome)}</span></a>`;
  function montarAbas(janelas) {
    const fixas = janelas.slice(0, 2);
    const sig = JSON.stringify([App.idioma(), ...fixas.map(j => [j.id, App.u.nomeJanela(j), j.icone])]);
    if (sig !== assinaturaAbas) {
      assinaturaAbas = sig;
      abas.innerHTML = `${itemAba('inicio', '#/inicio', App.t('Início'), 'inicio')}
        ${itemAba('calendario', '#/calendario', App.t('Calendário'), 'cal')}
        ${fixas.map(j => itemAba('j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone)).join('')}
        <button type="button" class="aba" data-aba-mais aria-haspopup="dialog" aria-label="${esc(App.t('Mais'))}">${icone('mais')}<span>${T('Mais')}</span></button>`;
    }
    const ativa = chaveAtiva();
    let achou = false;
    for (const a of abas.querySelectorAll('a[data-chave]')) {
      const on = a.dataset.chave === ativa;
      achou = achou || on;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (a.dataset.chave.startsWith('j:')) { const j = App.janela(a.dataset.chave.slice(2)); if (j) a.setAttribute('href', destinoJanela(j)); }
    }
    abas.querySelector('[data-aba-mais]').classList.toggle('on', !achou && !!ativa);
  }
  function abrirMais() {
    const janelas = App.janelas().slice(2);
    const ativa = chaveAtiva();
    const linha = (chave, href, nome, ico) => `<a class="mais-item" href="${esc(href)}" data-chave="${esc(chave)}"${chave === ativa ? ' aria-current="page"' : ''}>${App.u.iconeHtml(ico)}<span>${esc(nome)}</span></a>`;
    const dlg = App.folha({
      titulo: App.t('Mais'), salvar: null, classe: 'folha-mais',
      html: `<nav class="mais-lista" aria-label="${T('Mais')}">
        ${janelas.map(j => linha('j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone)).join('')}
        ${linha('gastos', '#/gastos', App.t('Gastos'), 'gastos')}
        ${linha('vault', '#/vault', App.t('Vault'), 'cadeado')}
        ${linha('lixeira', '#/lixeira', App.t('Lixeira'), 'lixeira')}
        ${linha('ajustes', '#/ajustes', App.t('Ajustes'), 'ajustes')}
        <button type="button" class="mais-item" data-mais-nova>${icone('plus')}<span>${T('Nova janela')}</span></button>
      </nav>`
    });
    dlg.corpo.addEventListener('click', e => {
      if (e.target.closest('[data-mais-nova]')) { dlg.close(); App.abrirJanela(null); }
      else if (e.target.closest('a.mais-item')) dlg.close();
    });
  }
  abas.addEventListener('click', e => { if (e.target.closest('[data-aba-mais]')) abrirMais(); });
  // Barra e FAB somem enquanto um campo tem foco (teclado aberto). Usa classe porque :has() com focus não cobre todos os navegadores.
  const campoTexto = el => !!el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select');
  const marcarTeclado = () => document.body.classList.toggle('teclado-aberto', campoTexto(document.activeElement));
  document.addEventListener('focusin', marcarTeclado);
  document.addEventListener('focusout', () => setTimeout(marcarTeclado, 0));

  function montarRail() {
    const janelas = App.janelas();
    montarAbas(janelas);
    const sig = JSON.stringify([App.idioma(), ...janelas.map(j => [j.id, App.u.nomeJanela(j), j.icone])]);
    if (sig !== assinatura) { // só reconstrói quando a lista de janelas (ou o idioma) muda
      assinatura = sig;
      rail.innerHTML = `
        <div class="rail-topo"><a class="rail-marca" href="#/inicio"><span class="marca" aria-hidden="true">${icone('check')}</span><span>${esc(App.t('AllNotes'))}</span></a></div>
        <button type="button" class="rail-nova" data-nova-item>${icone('plus')}<span id="railNovaRot">${T('Nova tarefa')}</span></button>
        <div class="rail-grupo">
          ${itemRail('inicio', '#/inicio', App.t('Início'), 'inicio')}
          ${itemRail('calendario', '#/calendario', App.t('Calendário'), 'cal')}
          ${janelas.map(j => itemRail('j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone)).join('')}
          <button type="button" class="rail-item" data-nova>${icone('plus')}<span class="rot">${T('Nova janela')}</span></button>
        </div>
        <div class="rail-grupo rodape">
          ${itemRail('gastos', '#/gastos', App.t('Gastos'), 'gastos')}
          ${itemRail('vault', '#/vault', App.t('Vault'), 'cadeado')}
          ${itemRail('lixeira', '#/lixeira', App.t('Lixeira'), 'lixeira')}
          ${itemRail('ajustes', '#/ajustes', App.t('Ajustes'), 'ajustes')}
        </div>`;
      atualizarFab();
    }
    const ativa = chaveAtiva();
    for (const a of rail.querySelectorAll('a[data-chave]')) {
      const chave = a.dataset.chave;
      if (chave === ativa) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (chave.startsWith('j:')) { const j = App.janela(chave.slice(2)); if (j) a.setAttribute('href', destinoJanela(j)); }
    }
  }
  rail.addEventListener('click', e => {
    if (e.target.closest('[data-nova]')) App.abrirJanela(null);
    else if (e.target.closest('[data-nova-item]')) document.getElementById('btnFab').click();
  });
  App.on('mudou', montarRail);
  App.on('rota', montarRail);

  // ---------- Navbar ----------
  const busca = document.getElementById('busca');
  const buscaBox = document.getElementById('buscaBox');
  const escopoSel = document.getElementById('buscaEscopo');
  let escopo = 'tarefas', assinaturaEscopo = '';
  const janelaDaRota = () => { const r = App.rota; return r && r.params && r.params.janela; };
  function atualizarEscopo(daRota) {
    const lista = App.janelas();
    const sig = JSON.stringify([App.idioma(), ...lista.map(j => [j.id, App.u.nomeJanela(j)])]);
    if (daRota) { const jr = janelaDaRota(); escopo = jr ? jr.id : 'tarefas'; }
    if (!lista.some(j => j.id === escopo)) escopo = 'tarefas';
    if (sig !== assinaturaEscopo) {
      assinaturaEscopo = sig;
      escopoSel.innerHTML = lista.map(j => `<option value="${esc(j.id)}">${esc(App.u.nomeJanela(j))}</option>`).join('');
    }
    escopoSel.value = escopo;
    const j = App.janela(escopo);
    const rotulo = j ? App.t('Buscar em {nome}', { nome: App.u.nomeJanela(j) }) : App.t('Buscar');
    busca.placeholder = rotulo;
    busca.setAttribute('aria-label', rotulo);
  }
  // Se o escopo escolhido não é a janela aberta, vai até ele mantendo App.busca e o texto do campo.
  function irParaEscopo() {
    const j = App.janela(escopo);
    const jr = janelaDaRota();
    if (!j || (jr && jr.id === j.id)) return false;
    App.ir(`#/janela/${encodeURIComponent(j.id)}${App.visaoPara()}`);
    return true;
  }
  let timerBusca = null;
  busca.addEventListener('input', () => {
    clearTimeout(timerBusca);
    const aplicar = () => {
      App.busca = busca.value.trim();
      if (App.busca && irParaEscopo()) return;
      App.emit('mudou');
    };
    if (!busca.value.trim()) aplicar(); // limpar o campo vale na hora
    else timerBusca = setTimeout(aplicar, 120);
  });
  escopoSel.addEventListener('change', () => {
    escopo = escopoSel.value;
    atualizarEscopo(false);
    if (busca.value.trim()) irParaEscopo();
  });
  App.on('rota', () => atualizarEscopo(true));
  App.on('mudou', () => atualizarEscopo(false));
  atualizarEscopo(true);
  document.getElementById('btnBusca').addEventListener('click', () => { buscaBox.classList.add('aberta'); busca.focus(); });
  busca.addEventListener('blur', () => { if (!busca.value) buscaBox.classList.remove('aberta'); });
  // Celular: "Cancelar" limpa a busca e recolhe o campo
  document.getElementById('buscaCancelar').addEventListener('click', () => {
    clearTimeout(timerBusca);
    const tinha = !!busca.value || !!App.busca;
    busca.value = '';
    App.busca = '';
    buscaBox.classList.remove('aberta');
    busca.blur();
    if (tinha) App.emit('mudou');
  });
  // Botão flutuante, o único "novo" do app: aparece em toda rota e segue a área
  const fab = document.getElementById('btnFab');
  document.getElementById('icoFab').innerHTML = icone('plus');
  function atualizarFab() {
    const j = janelaDaRota();
    const rotulo = App.t(j && j.tipo === 'projetos' ? 'Novo projeto' : 'Nova tarefa');
    fab.setAttribute('aria-label', rotulo);
    fab.title = rotulo;
    const rn = document.getElementById('railNovaRot'); if (rn) rn.textContent = rotulo;
    const rb = document.querySelector('.rail-nova'); if (rb) rb.hidden = !App.rota || App.rota.visao === 'vault';
    fab.hidden = !App.rota || App.rota.visao === 'vault'; // no Vault o "+" criaria uma tarefa comum, sem cifra, onde a pessoa espera uma nota protegida
    fab.classList.toggle('fab-fora-celular', !App.rota || !['inicio', 'lista', 'kanban', 'calendario'].includes(App.rota.visao)); // CSS esconde só no celular
  }
  fab.addEventListener('click', () => {
    const j = janelaDaRota();
    if (j && j.tipo === 'projetos') return App.abrirProjeto(null);
    if (j && App.rota.visao === 'lista') return App.abrirItem(null, { ...App.opcNovo(j.id), noLista: true, noKanban: false });
    if (j && App.rota.visao === 'kanban') return App.abrirItem(null, { janelaId: j.id, noLista: false, noKanban: true });
    App.abrirItem(null, { janelaId: 'tarefas' });
  });
  App.on('rota', atualizarFab);
  atualizarFab();
  document.getElementById('icoBusca').innerHTML = icone('search');
  document.getElementById('logo').innerHTML = icone('check');

  // ---------- Tema ----------
  // window.aplicarTema vem do <head> de index.html, que já aplicou o tema salvo antes da primeira pintura.
  // Com conta o <head> não sabe qual chave ler: guarda só o tema, para a próxima abertura não piscar.
  const lembrarTema = t => { if (App.contaAtiva && App.registros.chave()) try { localStorage.setItem('organizador-tema', t); } catch (err) { /* ok */ } };
  let temaAplicado = App.contaAtiva ? null : App.estado.prefs.tema; // com conta, o tema do usuário entra no primeiro 'mudou'
  if (!App.contaAtiva) { window.aplicarTema(temaAplicado); App.aparencia.meta(); }
  App.on('mudou', () => { // Ajustes, importação de arquivo e sincronização
    if (App.estado.prefs.tema !== temaAplicado) { window.aplicarTema(temaAplicado = App.estado.prefs.tema); App.aparencia.meta(); }
    lembrarTema(temaAplicado);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (App.estado.prefs.tema === 'auto') { window.aplicarTema('auto'); App.aparencia.meta(); }
  });

  // A página Ajustes mora em js/ajustes.js (carrega antes deste arquivo).

  // ---------- Idioma e região ao vivo ----------
  // Textos fixos do index.html e <html lang>; roda no início e a cada troca de idioma.
  function textosFixos() {
    document.documentElement.lang = App.idioma() === 'pt' ? 'pt-BR' : 'en';
    rail.setAttribute('aria-label', App.t('Janelas'));
    abas.setAttribute('aria-label', App.t('Janelas'));
    const bc = document.getElementById('buscaCancelar');
    bc.textContent = App.t('Cancelar');
    const bb = document.getElementById('btnBusca');
    bb.setAttribute('aria-label', App.t('Buscar'));
    bb.title = App.t('Buscar');
    escopoSel.setAttribute('aria-label', App.t('Buscar em'));
    document.getElementById('marcaNome').textContent = App.t('AllNotes');
    atualizarFab();
  }
  // Idioma, formato de data ou relógio mudou (Ajustes ou importação): atualiza rail, navbar e a visão atual, sem recarregar.
  const assinaturaRegiao = () => { const p = App.estado.prefs; return [p.idioma, p.formatoData, p.formatoHora].join('|'); };
  let regiaoAplicada = assinaturaRegiao();
  function aplicarRegiao() {
    textosFixos();
    montarRail();
    atualizarEscopo(false);
    // Redesenha a visão (re-roteia) e a migalha/título do documento; antes do roteador, não há o que redesenhar.
    // Endereço já trocado e a rota ainda não processada: o hashchange desenha a tela nova; reusar App.rota voltaria à página anterior.
    if (App.rota && location.hash === App.rota.hash) App.ir(App.rota.hash);
  }
  App.on('mudou', () => {
    const s = assinaturaRegiao();
    if (s === regiaoAplicada) return;
    regiaoAplicada = s;
    aplicarRegiao();
  });
  textosFixos();

  if (App.contaAtiva) App.conta.iniciar().catch(err => console.error(err)); // o roteador liga depois da sessão aberta
  else App.iniciarRoteador();
})();
