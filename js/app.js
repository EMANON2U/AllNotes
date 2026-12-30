(function () {
  'use strict';
  const { esc, icone, T } = App.u;
  Object.assign(App.I18N.en, { 'Planejar': 'Plan', 'Anotar{grupo}': 'Capture', 'Editar barra': 'Edit bar', 'Barra de baixo': 'Bottom bar', 'A estrela põe na barra, até {n} itens. As setas mudam a ordem. O resto fica em Mais.': 'The star puts an item on the bar, up to {n}. The arrows change the order. The rest stays in More.',
    'Pôr {nome} na barra': 'Put {nome} on the bar', 'Ver: {nome}': 'View: {nome}', 'Por pastas': 'By folder', 'Só notas': 'Notes only',
    'A sincronização está demorando. Nada se perdeu: tudo está salvo neste aparelho.': 'Sync is taking a while. Nothing is lost: everything is saved on this device.' });

  const rail = document.getElementById('rail');
  let assinatura = '';

  function destinoJanela(j) {
    return App.u.rotaJanela(j, App.visaoPara());
  }
  function itemRail(chave, href, nome, ico) {
    return `<a class="rail-item" href="${esc(href)}" data-chave="${esc(chave)}">${App.u.iconeHtml(ico)}<span class="rot">${esc(nome)}</span></a>`;
  }
  function chaveAtiva() {
    const r = App.rota;
    if (!r) return null;
    if (r.params && r.params.janelaId) return 'j:' + r.params.janelaId;
    return r.visao === 'dia' ? 'calendario' : r.visao === 'nota' ? 'notas' : r.visao === 'quadro' ? 'quadros' : r.visao;
  }
  const abas = document.getElementById('abas');
  const mod = id => App.modulos.ligado(id);
  let assinaturaAbas = '';
  const chavesDe = raiz => new Set([...raiz.querySelectorAll('a[data-chave]')].map(a => a.dataset.chave));
  const marcarNovos = (raiz, antes) => { if (antes.size) raiz.querySelectorAll('a[data-chave]').forEach(a => a.classList.toggle('chegou', !antes.has(a.dataset.chave))); };
  const itemAba = (chave, href, nome, ico) => `<a class="aba" href="${esc(href)}" data-chave="${esc(chave)}" aria-label="${esc(nome)}">${App.u.iconeHtml(ico)}<span>${esc(nome)}</span></a>`;
  const NA_BARRA = 4;
  const GRUPOS = [['planejar', 'Planejar'], ['anotar', 'Anotar{grupo}'], ['dinheiro', 'Dinheiro'], ['janelas', '']];
  function destinos() {
    const item = (grupo, chave, href, nome, ico) => ({ grupo, chave, href, nome, ico });
    const modulos = (grupo, lista) => lista.filter(([id]) => mod(id)).map(([id, nome, ico]) => item(grupo, id, '#/' + id, App.t(nome), ico));
    const janelas = (grupo, vale) => App.janelas().filter(j => vale(App.janelas.fixa(j.id))).map(j => item(grupo, 'j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone));
    return [item('planejar', 'inicio', '#/inicio', App.t('Início'), 'inicio'),
      ...modulos('planejar', [['calendario', 'Calendário', 'cal']]),
      ...janelas('planejar', fixa => fixa),
      ...modulos('planejar', [['habitos', 'Hábitos', 'habitos']]),
      ...modulos('anotar', [['notas', 'Notas', 'doc'], ['quadros', 'Quadros', 'quadros'], ['vault', 'Vault', 'cadeado']]),
      ...modulos('dinheiro', [['gastos', 'Gastos', 'gastos']]),
      ...janelas('janelas', fixa => !fixa)];
  }
  const agrupar = lista => GRUPOS.map(([id, nome]) => ({ id, nome: nome && App.t(nome).replace('{grupo}', ''), itens: lista.filter(d => d.grupo === id) }));
  const chavesGravadas = () => String(App.estado.prefs.abasFixas || '').split(',').filter(Boolean);
  function naBarra(todos) {
    const escolhidas = chavesGravadas().map(c => todos.find(d => d.chave === c)).filter(Boolean).slice(0, NA_BARRA);
    if (escolhidas.length) return escolhidas;
    const janelas = App.janelas().slice(0, 2).map(j => 'j:' + j.id);
    return todos.filter(d => d.chave === 'inicio' || d.chave === 'calendario' || janelas.includes(d.chave));
  }
  function montarAbas() {
    const fixas = naBarra(destinos());
    const sig = JSON.stringify([App.idioma(), ...fixas.map(d => [d.chave, d.nome, d.ico])]);
    if (sig !== assinaturaAbas) {
      assinaturaAbas = sig;
      const antes = chavesDe(abas);
      abas.innerHTML = `${fixas.map(d => itemAba(d.chave, d.href, d.nome, d.ico)).join('')}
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
    const todos = destinos(), barra = new Set(naBarra(todos).map(d => d.chave));
    const ativa = chaveAtiva();
    const linha = (chave, href, nome, ico) => `<a class="mais-item" href="${esc(href)}" data-chave="${esc(chave)}"${chave === ativa ? ' aria-current="page"' : ''}>${App.u.iconeHtml(ico)}<span>${esc(nome)}</span></a>`;
    const conteudo = agrupar(todos.filter(d => !barra.has(d.chave))).filter(g => g.itens.length).map(g => `<div class="mais-grupo"${g.nome ? ` role="group" aria-label="${esc(g.nome)}"` : ''}>${g.nome ? `<span class="rail-rotulo" aria-hidden="true">${esc(g.nome)}</span>` : ''}<div class="mais-lista">${g.itens.map(d => linha(d.chave, d.href, d.nome, d.ico)).join('')}</div></div>`);
    const dlg = App.folha({
      titulo: App.t('Mais'), salvar: null, classe: 'folha-mais',
      html: `<nav class="mais-grupos" aria-label="${T('Mais')}">
        ${conteudo.join('')}
        <div class="mais-par">${linha('lixeira', '#/lixeira', App.t('Lixeira'), 'lixeira')}${linha('ajustes', '#/ajustes', App.t('Ajustes'), 'ajustes')}</div>
        <div class="mais-par"><button type="button" class="mais-nova" data-mais-nova>${icone('plus')}<span>${T('Nova janela')}</span></button>
        <button type="button" class="mais-nova" data-mais-barra>${icone('lapis')}<span>${T('Editar barra')}</span></button></div>
      </nav>`
    });
    dlg.corpo.addEventListener('click', e => {
      if (e.target.closest('[data-mais-nova]')) { dlg.close(); App.abrirJanela(null); }
      else if (e.target.closest('[data-mais-barra]')) dlg.sairPara(editarBarra);
      else if (e.target.closest('a.mais-item')) dlg.close();
    });
  }
  function editarBarra() {
    const icOp = App.opcoesTarefa.icone;
    const dlg = App.folha({ titulo: App.t('Barra de baixo'), salvar: null, classe: 'folha-barra', html: '<div data-barra></div>' });
    const caixa = dlg.querySelector('[data-barra]');
    const gravar = chaves => {
      const visiveis = new Set(destinos().map(d => d.chave));
      App.estado.prefs.abasFixas = chaves.length ? [...chaves, ...chavesGravadas().filter(c => !visiveis.has(c))].join(',') : '';
      App.salvar();
      App.salvarAgora();
    };
    const desenhar = () => {
      const todos = destinos(), barra = naBarra(todos), cheia = barra.length >= NA_BARRA;
      const resto = todos.filter(d => !barra.includes(d) && !barra.some(b => b.chave === d.chave));
      const botao = (acao, d, rotulo, desenho, extra = '') => `<button type="button" class="op-quad" data-barra-acao="${acao}" data-barra-id="${esc(d.chave)}" aria-label="${T(rotulo, { nome: d.nome })}"${extra}>${icOp(desenho)}</button>`;
      const li = (d, i, fixa) => `<li>${botao('fixar', d, 'Pôr {nome} na barra', 'estrela', ` aria-pressed="${fixa}"${(fixa && barra.length === 1) || (!fixa && cheia) ? ' disabled' : ''}`)}
        <span class="op-nome" data-chave="${esc(d.chave)}">${App.u.iconeHtml(d.ico)}<span>${esc(d.nome)}</span></span>
        ${fixa ? botao('sobe', d, 'Subir {nome}', 'sobe', i === 0 ? ' disabled' : '') + botao('desce', d, 'Descer {nome}', 'desce', i === barra.length - 1 ? ' disabled' : '') : ''}</li>`;
      caixa.innerHTML = `<p class="op-dica">${T('A estrela põe na barra, até {n} itens. As setas mudam a ordem. O resto fica em Mais.', { n: NA_BARRA })}</p>
        <ul class="op-lista">${barra.map((d, i) => li(d, i, true)).join('')}${resto.map(d => li(d, -1, false)).join('')}</ul>
        <button type="button" class="op-padrao" data-barra-padrao>${T('Voltar ao padrão')}</button>`;
    };
    caixa.addEventListener('click', e => {
      if (e.target.closest('[data-barra-padrao]')) { gravar([]); desenhar(); caixa.querySelector('[data-barra-padrao]').focus(); return; }
      const b = e.target.closest('[data-barra-acao]');
      if (!b) return;
      const id = b.dataset.barraId, acao = b.dataset.barraAcao, chaves = naBarra(destinos()).map(d => d.chave), i = chaves.indexOf(id);
      if (acao === 'fixar') { if (i < 0) chaves.push(id); else chaves.splice(i, 1); }
      else { const j = i + (acao === 'sobe' ? -1 : 1); if (j < 0 || j >= chaves.length) return; [chaves[i], chaves[j]] = [chaves[j], chaves[i]]; }
      gravar(chaves);
      desenhar();
      const mesmo = caixa.querySelector(`[data-barra-acao="${acao}"][data-barra-id="${CSS.escape(id)}"]:not(:disabled)`) || caixa.querySelector(`[data-barra-acao][data-barra-id="${CSS.escape(id)}"]:not(:disabled)`);
      if (mesmo) mesmo.focus();
    });
    desenhar();
  }
  abas.addEventListener('click', e => { if (e.target.closest('[data-aba-mais]')) abrirMais(); });
  const marcarTeclado = () => document.body.classList.toggle('teclado-aberto', App.u.editando(document.activeElement) && matchMedia('(pointer: coarse)').matches);
  document.addEventListener('focusin', marcarTeclado);
  document.addEventListener('focusout', () => setTimeout(marcarTeclado, 0));
  for (const ev of ['mudou', 'rota']) App.on(ev, () => setTimeout(marcarTeclado, 0));

  const railDe = d => itemRail(d.chave, d.href, d.nome, d.ico);
  const grupoDaBarra = d => d.grupo === 'janelas' ? 'planejar' : d.grupo;
  function grupoRail(id, nome, ico, miolo) {
    return `<div class="rail-grupo" data-grupo="${id}">
      <button type="button" class="rail-item" data-abre="${id}" aria-haspopup="true" aria-expanded="false" aria-controls="railMenu-${id}">${App.u.iconeHtml(ico)}<span class="rot">${esc(nome)}</span></button>
      <div class="rail-menu" id="railMenu-${id}" role="group" aria-label="${esc(nome)}" hidden>${miolo}</div></div>`;
  }
  const CRIAR = [
    ['tarefa', 'Tarefa', 'tarefas', null, () => novaTarefa()],
    ['compromisso', 'Compromisso', 'cal', 'calendario', () => App.abrirItem(null, { tipo: 'compromisso', data: diaDaRota() })],
    ['gasto', 'Gasto', 'gastos', 'gastos', () => { App.ir('#/gastos'); setTimeout(() => App.gastoRapido.focar(), 0); }],
    ['nota', 'Nota', 'doc', 'notas', () => App.notas.nova()],
    ['projeto', 'Projeto', 'projetos', 'projetos', () => App.abrirProjeto(null)],
    ['habito', 'Hábito', 'habitos', 'habitos', () => App.habitos.abrir(null)],
    ['quadro', 'Quadro', 'quadros', 'quadros', () => App.quadrosLista.novo()]
  ];
  const criaveis = () => CRIAR.filter(c => !c[3] || mod(c[3]));
  function sugerido() {
    const j = janelaDaRota();
    return emNotas() ? 'nota' : emHabitos() ? 'habito' : visaoE('quadros') ? 'quadro' : visaoE('gastos') ? 'gasto' : visaoE('calendario') ? 'compromisso' : j && j.tipo === 'projetos' ? 'projeto' : 'tarefa';
  }
  function fecharGrupos(devolverFoco) {
    for (const b of rail.querySelectorAll('[aria-expanded="true"]')) {
      b.setAttribute('aria-expanded', 'false');
      document.getElementById(b.getAttribute('aria-controls')).hidden = true;
      if (devolverFoco) b.focus({ preventScroll: true });
    }
  }
  function alternarGrupo(botao, focar) {
    const abrir = botao.getAttribute('aria-expanded') !== 'true';
    fecharGrupos(false);
    if (!abrir) return;
    botao.setAttribute('aria-expanded', 'true');
    const menu = document.getElementById(botao.getAttribute('aria-controls'));
    menu.hidden = false;
    if (!focar) return;
    const alvo = menu.querySelector('[aria-current="page"]') || menu.querySelector(`[data-criar="${sugerido()}"]`) || menu.querySelector('.rail-item');
    if (alvo) alvo.focus({ preventScroll: true });
  }
  function montarRail() {
    const janelas = App.janelas();
    montarAbas();
    const sig = JSON.stringify([App.idioma(), App.modulos.assinatura(), ...janelas.map(j => [j.id, App.u.nomeJanela(j), j.icone])]);
    if (sig !== assinatura) {
      assinatura = sig;
      const antes = chavesDe(rail);
      const todos = destinos(), doGrupo = g => todos.filter(d => grupoDaBarra(d) === g && d.chave !== 'inicio');
      const inicio = todos.find(d => d.chave === 'inicio');
      const planejar = doGrupo('planejar'), proprias = planejar.filter(d => d.grupo === 'janelas'), anotar = doGrupo('anotar'), dinheiro = doGrupo('dinheiro');
      const aberto = rail.querySelector('[aria-expanded="true"]');
      rail.innerHTML = `
        ${railDe(inicio)}
        ${grupoRail('planejar', App.t('Planejar'), 'cal', `${planejar.filter(d => d.grupo !== 'janelas').map(railDe).join('')}
          <div class="rail-sep" role="separator"></div>${proprias.map(railDe).join('')}
          <button type="button" class="rail-item" data-nova>${icone('plus')}<span class="rot">${T('Nova janela')}</span></button>`)}
        ${anotar.length ? grupoRail('anotar', App.t('Anotar{grupo}').replace('{grupo}', ''), 'doc', anotar.map(railDe).join('')) : ''}
        <div class="rail-grupo" data-grupo="criar">
          <button type="button" class="rail-nova" data-nova-item data-abre="criar" aria-haspopup="true" aria-expanded="false" aria-controls="railMenu-criar" aria-label="${T('Criar')}" title="${T('Criar')}">${icone('plus')}</button>
          <div class="rail-menu" id="railMenu-criar" role="group" aria-label="${T('Criar')}" hidden>${criaveis().map(c => `<button type="button" class="rail-item" data-criar="${c[0]}">${icone(c[2])}<span class="rot">${T(c[1])}</span></button>`).join('')}</div>
        </div>
        ${dinheiro.length ? grupoRail('dinheiro', App.t('Dinheiro'), 'gastos', `${dinheiro.map(railDe).join('')}
          <button type="button" class="rail-item" data-limites>${icone('alerta')}<span class="rot">${T('Limites por mês')}</span></button>`) : ''}
        ${itemRail('lixeira', '#/lixeira', App.t('Lixeira'), 'lixeira')}
        ${itemRail('ajustes', '#/ajustes', App.t('Ajustes'), 'ajustes')}`;
      if (aberto) { const b = rail.querySelector(`[data-abre="${aberto.dataset.abre}"]`); if (b) alternarGrupo(b, false); }
      marcarNovos(rail, antes);
      atualizarFab();
    }
    const ativa = chaveAtiva();
    for (const a of rail.querySelectorAll('a[data-chave]')) {
      const chave = a.dataset.chave;
      if (chave === ativa) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (chave.startsWith('j:')) { const j = App.janela(chave.slice(2)); if (j) a.setAttribute('href', destinoJanela(j)); }
    }
    for (const b of rail.querySelectorAll('[data-abre]:not([data-abre="criar"])')) {
      if (b.parentElement.querySelector('.rail-menu [aria-current="page"]')) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    }
  }
  rail.addEventListener('click', e => {
    const abre = e.target.closest('[data-abre]');
    if (abre) return alternarGrupo(abre, e.detail === 0);
    const alvo = e.target.closest('a, button');
    if (!alvo) return;
    fecharGrupos(!!alvo.closest('.rail-menu') && alvo.tagName === 'BUTTON');
    if (alvo.hasAttribute('data-nova')) App.abrirJanela(null);
    else if (alvo.dataset.criar) CRIAR.find(c => c[0] === alvo.dataset.criar)[4]();
    else if (alvo.hasAttribute('data-limites')) { App.ir('#/gastos'); setTimeout(() => App.limitesGasto(), 0); }
  });
  rail.addEventListener('keydown', e => {
    const grupo = e.target.closest('.rail-grupo'), botao = grupo && grupo.querySelector('[data-abre]');
    if (!botao) return;
    if (e.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') { e.preventDefault(); e.stopPropagation(); fecharGrupos(false); botao.focus(); return; }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (botao.getAttribute('aria-expanded') !== 'true') return alternarGrupo(botao, true);
    const itens = [...grupo.querySelectorAll('.rail-menu .rail-item')], i = itens.indexOf(document.activeElement);
    itens[i < 0 ? (e.key === 'ArrowDown' ? 0 : itens.length - 1) : (i + (e.key === 'ArrowDown' ? 1 : itens.length - 1)) % itens.length].focus();
  });
  rail.addEventListener('focusout', e => {
    const grupo = e.target.closest('.rail-grupo');
    if (grupo && e.relatedTarget && !grupo.contains(e.relatedTarget) && !e.relatedTarget.closest('.menu-app')) fecharGrupos(false);
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.rail-grupo, .menu-app')) fecharGrupos(false); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && rail.querySelector('[aria-expanded="true"]') && !App.menu.aberto()) { e.preventDefault(); fecharGrupos(false); } }, true);
  App.on('rota', () => fecharGrupos(false));
  App.on('mudou', montarRail);
  App.on('rota', montarRail);

  const busca = document.getElementById('busca');
  const buscaBox = document.getElementById('buscaBox');
  const escopoSel = document.getElementById('buscaEscopo');
  const GASTOS = '<gastos>';
  let escopo = 'tarefas', assinaturaEscopo = '';
  const ESCOPO_NOTAS = '#notas';
  const janelaDaRota = () => { const r = App.rota; return r && r.params && r.params.janela; };
  const emHabitos = () => !!App.rota && App.rota.visao === 'habitos';
  const visaoE = v => !!App.rota && App.rota.visao === v;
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
    App.ir(App.u.rotaJanela(j, App.visaoPara()));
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
  App.limparBusca = () => {
    clearTimeout(timerBusca);
    busca.value = '';
    App.busca = '';
    buscaBox.classList.remove('aberta');
  };
  document.getElementById('buscaCancelar').addEventListener('mousedown', ev => ev.preventDefault());
  document.getElementById('buscaCancelar').addEventListener('click', () => {
    const tinha = !!busca.value || !!App.busca;
    App.limparBusca();
    if (buscaBox.contains(document.activeElement)) document.activeElement.blur();
    if (tinha) App.emit('mudou');
  });
  const fab = document.getElementById('btnFab');
  document.getElementById('icoFab').innerHTML = icone('plus');
  function atualizarFab() {
    const j = janelaDaRota();
    const rotulo = App.t(emNotas() ? 'Nova nota' : emHabitos() ? 'Novo hábito' : visaoE('quadros') ? 'Novo quadro' : visaoE('quadro') ? 'Novo texto' : j && j.tipo === 'projetos' ? 'Novo projeto' : 'Nova tarefa');
    fab.setAttribute('aria-label', rotulo);
    fab.title = rotulo;
    fab.hidden = !App.rota || App.rota.visao === 'vault';
    fab.classList.toggle('fab-fora-celular', !App.rota || !['inicio', 'lista', 'kanban', 'calendario', 'dia', 'notas', 'habitos', 'quadros'].includes(App.rota.visao));
  }
  App.criarAqui = {
    rotulo: () => fab.getAttribute('aria-label'),
    disponivel: () => !fab.hidden,
    fazer: () => fab.click()
  };
  fab.addEventListener('click', () => {
    if (emNotas()) return App.notas.nova();
    if (emHabitos()) return App.habitos.abrir(null);
    if (visaoE('quadros')) return App.quadrosLista.novo();
    if (visaoE('quadro')) return App.quadroTela.novoCard();
    const j = janelaDaRota();
    if (j && j.tipo === 'projetos') return App.abrirProjeto(null);
    novaTarefa();
  });
  function diaDaRota() { return App.rota && App.rota.visao === 'dia' ? App.rota.params.dia : null; }
  function novaTarefa() {
    const j = janelaDaRota();
    if (j && App.rota.visao === 'lista') return App.abrirItem(null, App.opcNovo(j.id));
    if (j && App.rota.visao === 'kanban') return App.abrirItem(null, { janelaId: j.id, noLista: false, noKanban: true });
    return App.abrirItem(null, { janelaId: 'tarefas', data: diaDaRota() });
  }
  App.botaoVisao = (href, visao, nome, ico) => {
    const rotulo = T('Ver: {nome}', { nome: App.t(nome) });
    return `<a class="botao-icone botao-visao" href="${esc(href)}" data-visao="${visao}" data-foco="visao" aria-label="${rotulo}" title="${rotulo}">${icone(ico)}</a>`;
  };
  document.addEventListener('click', e => {
    const voltar = e.target.closest('[data-aj-voltar]');
    if (voltar && !App.u.movel()) { const b = voltar.parentElement.querySelector('[data-aj-sec="conta"]'); if (b) { b.click(); b.focus(); } }
  });
  document.addEventListener('touchstart', () => {}, { passive: true });
  let demora = null;
  App.on('sync:situacao', s => {
    if (s !== 'sincronizando') { clearTimeout(demora); demora = null; return; }
    if (!demora) demora = setTimeout(() => App.toast(App.t('A sincronização está demorando. Nada se perdeu: tudo está salvo neste aparelho.'), { ms: 8000 }), 6000);
  });
  App.on('rota', atualizarFab);
  atualizarFab();
  let chegou = false;
  App.on('rota', () => {
    if (chegou) return;
    chegou = true;
    let c = null;
    try { c = JSON.parse(localStorage.getItem('organizador-chegada')); localStorage.removeItem('organizador-chegada'); } catch (err) {}
    if (c && Date.now() - c.em < 36e5) setTimeout(() => App.abrirItem(null, { janelaId: 'tarefas', titulo: c.titulo, notas: c.notas }), 0);
  });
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
