(function () {
  'use strict';
  const { esc, icone, T } = App.u;
  Object.assign(App.I18N.en, { 'Planejar': 'Plan' });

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
    return r.visao === 'dia' ? 'calendario' : r.visao === 'nota' ? 'notas' : r.visao;
  }
  const abas = document.getElementById('abas');
  const mod = id => App.modulos.ligado(id);
  let assinaturaAbas = '';
  const chavesDe = raiz => new Set([...raiz.querySelectorAll('a[data-chave]')].map(a => a.dataset.chave));
  const marcarNovos = (raiz, antes) => { if (antes.size) raiz.querySelectorAll('a[data-chave]').forEach(a => a.classList.toggle('chegou', !antes.has(a.dataset.chave))); };
  const itemAba = (chave, href, nome, ico) => `<a class="aba" href="${esc(href)}" data-chave="${esc(chave)}" aria-label="${esc(nome)}">${App.u.iconeHtml(ico)}<span>${esc(nome)}</span></a>`;
  function montarAbas(janelas) {
    const fixas = janelas.slice(0, 2);
    const sig = JSON.stringify([App.idioma(), App.modulos.assinatura(), ...fixas.map(j => [j.id, App.u.nomeJanela(j), j.icone])]);
    if (sig !== assinaturaAbas) {
      assinaturaAbas = sig;
      const antes = chavesDe(abas);
      abas.innerHTML = `${itemAba('inicio', '#/inicio', App.t('Início'), 'inicio')}
        ${mod('calendario') ? itemAba('calendario', '#/calendario', App.t('Calendário'), 'cal') : ''}
        ${fixas.map(j => itemAba('j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone)).join('')}
        <button type="button" class="aba" data-aba-mais aria-haspopup="dialog" aria-label="${esc(App.t('Mais'))}">${icone('mais')}<span>${T('Mais')}</span></button>`;
      marcarNovos(abas, antes);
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
    const conteudo = [...janelas.map(j => linha('j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone)),
      ...[['notas', 'Notas', 'doc'], ['gastos', 'Gastos', 'gastos'], ['vault', 'Vault', 'cadeado']].filter(([id]) => mod(id)).map(([id, nome, ico]) => linha(id, '#/' + id, App.t(nome), ico))];
    const dlg = App.folha({
      titulo: App.t('Mais'), salvar: null, classe: 'folha-mais',
      html: `<nav class="mais-grupos" aria-label="${T('Mais')}">
        ${conteudo.length ? `<div class="mais-lista">${conteudo.join('')}</div>` : ''}
        <div class="mais-par">${linha('lixeira', '#/lixeira', App.t('Lixeira'), 'lixeira')}${linha('ajustes', '#/ajustes', App.t('Ajustes'), 'ajustes')}</div>
        <button type="button" class="mais-nova" data-mais-nova>${icone('plus')}<span>${T('Nova janela')}</span></button>
      </nav>`
    });
    dlg.corpo.addEventListener('click', e => {
      if (e.target.closest('[data-mais-nova]')) { dlg.close(); App.abrirJanela(null); }
      else if (e.target.closest('a.mais-item')) dlg.close();
    });
  }
  abas.addEventListener('click', e => { if (e.target.closest('[data-aba-mais]')) abrirMais(); });
  const campoTexto = el => !!el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select');
  const marcarTeclado = () => document.body.classList.toggle('teclado-aberto', campoTexto(document.activeElement) && matchMedia('(pointer: coarse)').matches);
  document.addEventListener('focusin', marcarTeclado);
  document.addEventListener('focusout', () => setTimeout(marcarTeclado, 0));

  function montarRail() {
    const janelas = App.janelas();
    montarAbas(janelas);
    const sig = JSON.stringify([App.idioma(), App.modulos.assinatura(), ...janelas.map(j => [j.id, App.u.nomeJanela(j), j.icone])]);
    if (sig !== assinatura) {
      assinatura = sig;
      const antes = chavesDe(rail);
      rail.innerHTML = `
        <div class="rail-topo"><a class="rail-marca" href="#/inicio"><span class="marca" aria-hidden="true">${icone('marca')}</span><span>${esc(App.t('AllNotes'))}</span></a></div>
        <button type="button" class="rail-nova" data-nova-item>${icone('plus')}<span id="railNovaRot">${T('Nova tarefa')}</span><kbd class="tecla-dica" aria-hidden="true">N</kbd></button>
        <div class="rail-grupo">
          <span class="rail-rotulo">${T('Planejar')}</span>
          ${itemRail('inicio', '#/inicio', App.t('Início'), 'inicio')}
          ${mod('calendario') ? itemRail('calendario', '#/calendario', App.t('Calendário'), 'cal') : ''}
          ${janelas.map(j => itemRail('j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone)).join('')}
          <button type="button" class="rail-item" data-nova>${icone('plus')}<span class="rot">${T('Nova janela')}</span></button>
        </div>
        <div class="rail-grupo rodape">
          ${mod('notas') ? itemRail('notas', '#/notas', App.t('Notas'), 'doc') : ''}
          ${mod('gastos') ? itemRail('gastos', '#/gastos', App.t('Gastos'), 'gastos') : ''}
          ${mod('vault') ? itemRail('vault', '#/vault', App.t('Vault'), 'cadeado') : ''}
          ${itemRail('lixeira', '#/lixeira', App.t('Lixeira'), 'lixeira')}
          ${itemRail('ajustes', '#/ajustes', App.t('Ajustes'), 'ajustes')}
        </div>`;
      marcarNovos(rail, antes);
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

  const busca = document.getElementById('busca');
  const buscaBox = document.getElementById('buscaBox');
  const escopoSel = document.getElementById('buscaEscopo');
  const GASTOS = '<gastos>';
  let escopo = 'tarefas', assinaturaEscopo = '';
  const ESCOPO_NOTAS = '#notas';
  const janelaDaRota = () => { const r = App.rota; return r && r.params && r.params.janela; };
  const emNotas = () => !!App.rota && (App.rota.visao === 'notas' || App.rota.visao === 'nota');
  function atualizarEscopo(daRota) {
    const lista = App.janelas();
    const sig = JSON.stringify([App.idioma(), App.modulos.assinatura(), ...lista.map(j => [j.id, App.u.nomeJanela(j)])]);
    if (daRota) { const jr = janelaDaRota(); escopo = jr ? jr.id : App.rota && App.rota.visao === 'gastos' ? GASTOS : emNotas() ? ESCOPO_NOTAS : 'tarefas'; }
    if (!(escopo === GASTOS && mod('gastos')) && !(escopo === ESCOPO_NOTAS && mod('notas')) && !lista.some(j => j.id === escopo)) escopo = 'tarefas';
    if (sig !== assinaturaEscopo) {
      assinaturaEscopo = sig;
      escopoSel.innerHTML = lista.map(j => `<option value="${esc(j.id)}">${esc(App.u.nomeJanela(j))}</option>`).join('') + (mod('gastos') ? `<option value="${esc(GASTOS)}">${T('Gastos')}</option>` : '') + (mod('notas') ? `<option value="${ESCOPO_NOTAS}">${T('Notas')}</option>` : '');
    }
    escopoSel.value = escopo;
    const j = App.janela(escopo);
    const pasta = escopo === ESCOPO_NOTAS && App.rota && App.rota.visao === 'notas' ? App.pastas.ativa(App.rota.params.pastaId) : null;
    const nome = escopo === GASTOS ? App.t('Gastos') : escopo === ESCOPO_NOTAS ? (pasta ? pasta.nome : App.t('Notas')) : j ? App.u.nomeJanela(j) : '';
    const rotulo = nome ? App.t('Buscar em {nome}', { nome }) : App.t('Buscar');
    busca.placeholder = App.u.movel() ? App.t('Buscar') : rotulo;
    busca.setAttribute('aria-label', rotulo);
  }
  function irParaEscopo() {
    if (escopo === GASTOS) {
      if (App.rota && App.rota.visao === 'gastos') return false;
      App.ir('#/gastos');
      return true;
    }
    if (escopo === ESCOPO_NOTAS) {
      if (App.rota && App.rota.visao === 'notas') return false;
      App.ir('#/notas');
      return true;
    }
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
    if (!busca.value.trim()) aplicar();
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
  let buscaAbertaEm = 0;
  buscaBox.addEventListener('click', ev => {
    if (ev.target.closest('input, select, .busca-cancelar')) return;
    buscaBox.classList.add('aberta');
    buscaAbertaEm = Date.now();
    busca.focus();
    requestAnimationFrame(() => { if (document.activeElement !== busca) busca.focus(); });
  });
  busca.addEventListener('blur', () => { if (!busca.value && Date.now() - buscaAbertaEm > 150) buscaBox.classList.remove('aberta'); });
  document.getElementById('buscaCancelar').addEventListener('click', () => {
    clearTimeout(timerBusca);
    const tinha = !!busca.value || !!App.busca;
    busca.value = '';
    App.busca = '';
    buscaBox.classList.remove('aberta');
    busca.blur();
    if (tinha) App.emit('mudou');
  });
  const fab = document.getElementById('btnFab');
  document.getElementById('icoFab').innerHTML = icone('plus');
  function atualizarFab() {
    const j = janelaDaRota();
    const rotulo = App.t(emNotas() ? 'Nova nota' : j && j.tipo === 'projetos' ? 'Novo projeto' : 'Nova tarefa');
    fab.setAttribute('aria-label', rotulo);
    fab.title = rotulo;
    const rn = document.getElementById('railNovaRot'); if (rn) rn.textContent = rotulo;
    const rb = document.querySelector('.rail-nova'); if (rb) rb.hidden = !App.rota || App.rota.visao === 'vault';
    fab.hidden = !App.rota || App.rota.visao === 'vault';
    fab.classList.toggle('fab-fora-celular', !App.rota || !['inicio', 'lista', 'kanban', 'calendario', 'dia', 'notas'].includes(App.rota.visao));
  }
  fab.addEventListener('click', () => {
    if (emNotas()) return App.notas.nova();
    const j = janelaDaRota();
    if (j && j.tipo === 'projetos') return App.abrirProjeto(null);
    if (j && App.rota.visao === 'lista') return App.abrirItem(null, { ...App.opcNovo(j.id), noLista: true, noKanban: false });
    if (j && App.rota.visao === 'kanban') return App.abrirItem(null, { janelaId: j.id, noLista: false, noKanban: true });
    App.abrirItem(null, { janelaId: 'tarefas', data: App.rota && App.rota.visao === 'dia' ? App.rota.params.dia : null });
  });
  App.on('rota', atualizarFab);
  atualizarFab();
  document.getElementById('icoBusca').innerHTML = icone('search');
  document.getElementById('logo').innerHTML = icone('marca');

  const lembrarTema = t => { if (App.contaAtiva && App.registros.chave()) try { localStorage.setItem('organizador-tema', t); } catch (err) {} };
  function trocarTema(tema) {
    if (temaAplicado === null || App.u.reduzMovimento() || document.hidden || !document.startViewTransition) return window.aplicarTema(tema);
    const troca = document.startViewTransition(() => window.aplicarTema(tema));
    for (const p of [troca.ready, troca.updateCallbackDone, troca.finished]) p.catch(() => {});
    return undefined;
  }
  let temaAplicado = App.contaAtiva ? null : App.estado.prefs.tema;
  if (!App.contaAtiva) window.aplicarTema(temaAplicado);
  App.on('mudou', () => {
    if (App.estado.prefs.tema !== temaAplicado) { trocarTema(App.estado.prefs.tema); temaAplicado = App.estado.prefs.tema; }
    lembrarTema(temaAplicado);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (App.estado.prefs.tema === 'auto') trocarTema('auto');
  });


  const pular = document.getElementById('pular');
  pular.addEventListener('click', e => { e.preventDefault(); document.getElementById('view').focus(); });
  function textosFixos() {
    document.documentElement.lang = App.idioma() === 'pt' ? 'pt-BR' : 'en';
    pular.textContent = App.t('Pular para o conteúdo');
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
  const assinaturaRegiao = () => { const p = App.estado.prefs; return [p.idioma, p.formatoData, p.formatoHora].join('|'); };
  let regiaoAplicada = assinaturaRegiao();
  function aplicarRegiao() {
    textosFixos();
    montarRail();
    atualizarEscopo(false);
    if (App.rota && location.hash === App.rota.hash) App.ir(App.rota.hash);
  }
  App.on('mudou', () => {
    const s = assinaturaRegiao();
    if (s === regiaoAplicada) return;
    regiaoAplicada = s;
    aplicarRegiao();
  });
  textosFixos();

  if (App.contaAtiva) App.conta.iniciar().catch(err => console.error(err));
  else App.iniciarRoteador();
})();
