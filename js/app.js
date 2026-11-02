/* Monta rail, navbar, busca e Ajustes; inicia o roteador. Carrega por último. */
(function () {
  'use strict';
  const { esc, icone, hoje } = App.u;

  // ---------- Rail ----------
  const rail = document.getElementById('rail');
  let assinatura = '';

  function destinoJanela(j) {
    return `#/janela/${j.id}${App.visaoPara(j)}`;
  }
  const ind = document.createElement('span');
  ind.className = 'rail-ind';
  ind.setAttribute('aria-hidden', 'true');

  function itemRail(chave, href, nome, ico) {
    return `<a href="${href}" data-chave="${esc(chave)}" data-tip="${esc(nome)}" aria-label="${esc(nome)}">${icone(ico)}</a>`;
  }
  function chaveAtiva() {
    const r = App.rota;
    if (!r) return null;
    if (r.params && r.params.janelaId) return 'j:' + r.params.janelaId;
    return r.visao;
  }
  // Move o indicador único até o ícone ativo (animado por CSS via transform).
  let ultimoX = null, ultimoY = null;
  function posicionarIndicador() {
    const a = rail.querySelector('a[aria-current="page"]');
    if (!a) { ind.classList.remove('on'); return; }
    const rr = rail.getBoundingClientRect(), ar = a.getBoundingClientRect();
    const x = ar.left - rr.left - rail.clientLeft + rail.scrollLeft;
    const y = ar.top - rr.top - rail.clientTop + rail.scrollTop;
    if (ultimoX !== null) {
      // salto longo: duração cresce com a raiz da distância (com teto) e a curva perde o efeito elástico
      const icones = Math.hypot(x - ultimoX, y - ultimoY) / 44;
      const dur = Math.min(460, 220 + 60 * Math.sqrt(icones));
      ind.style.setProperty('--ind-dur', `${Math.round(dur)}ms`);
      ind.style.setProperty('--ind-ease', icones <= 2 ? 'cubic-bezier(.34, 1.3, .5, 1)' : 'cubic-bezier(.22, 1, .36, 1)');
    }
    ultimoX = x; ultimoY = y;
    ind.style.transform = `translate(${x}px, ${y}px)`;
    ind.classList.add('on');
    if (!ind.classList.contains('pronto')) requestAnimationFrame(() => requestAnimationFrame(() => ind.classList.add('pronto')));
  }
  function montarRail() {
    const janelas = App.janelas();
    const sig = JSON.stringify(janelas.map(j => [j.id, j.nome, j.icone]));
    if (sig !== assinatura) { // só reconstrói quando a lista de janelas muda
      assinatura = sig;
      const foco = document.activeElement && rail.contains(document.activeElement) ? document.activeElement.getAttribute('data-tip') : null;
      rail.innerHTML = `
        <div class="marca" aria-hidden="true">${icone('check')}</div>
        <div class="rail-grupo">
          ${itemRail('inicio', '#/inicio', 'Início', 'inicio')}
          ${janelas.map(j => itemRail('j:' + j.id, destinoJanela(j), j.nome, j.icone)).join('')}
          <button type="button" data-tip="Nova janela" aria-label="Nova janela" data-nova>${icone('plus')}</button>
        </div>
        <div class="rail-grupo rodape">
          ${itemRail('gastos', '#/gastos', 'Gastos', 'gastos')}
          ${itemRail('lixeira', '#/lixeira', 'Lixeira', 'lixeira')}
          ${itemRail('ajustes', '#/ajustes', 'Ajustes', 'ajustes')}
        </div>`;
      rail.prepend(ind);
      if (foco) { const alvo = [...rail.querySelectorAll('[data-tip]')].find(x => x.getAttribute('data-tip') === foco); if (alvo) alvo.focus(); }
    }
    const ativa = chaveAtiva();
    for (const a of rail.querySelectorAll('a[data-chave]')) {
      const chave = a.dataset.chave;
      if (chave === ativa) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (chave.startsWith('j:')) { const j = App.janela(chave.slice(2)); if (j) a.setAttribute('href', destinoJanela(j)); }
    }
    posicionarIndicador();
  }
  // Rail escondido: abre na zona da borda esquerda ou com foco de teclado; fecha ~400ms depois que o ponteiro sai.
  const zona = document.getElementById('railZona');
  let timerRail = null;
  const focoTeclado = () => { try { return !!rail.querySelector(':focus-visible'); } catch (err) { return rail.contains(document.activeElement); } };
  function abrirRail() { clearTimeout(timerRail); rail.classList.add('aberto'); document.body.classList.add('rail-aberto'); }
  function agendarFechar() {
    clearTimeout(timerRail);
    timerRail = setTimeout(() => { if (!focoTeclado()) { rail.classList.remove('aberto'); document.body.classList.remove('rail-aberto'); } }, 400);
  }
  zona.addEventListener('pointerenter', abrirRail);
  zona.addEventListener('pointerleave', agendarFechar);
  rail.addEventListener('pointerenter', abrirRail);
  rail.addEventListener('pointerleave', agendarFechar);
  rail.addEventListener('focusin', abrirRail);
  rail.addEventListener('focusout', e => { if (!e.relatedTarget || !rail.contains(e.relatedTarget)) agendarFechar(); });
  rail.addEventListener('click', e => { if (e.target.closest('[data-nova]')) App.abrirJanela(null); });
  window.addEventListener('resize', posicionarIndicador);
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
    const sig = JSON.stringify(lista.map(j => [j.id, j.nome]));
    if (daRota) { const jr = janelaDaRota(); escopo = jr ? jr.id : 'tarefas'; }
    if (!lista.some(j => j.id === escopo)) escopo = 'tarefas';
    if (sig !== assinaturaEscopo) {
      assinaturaEscopo = sig;
      escopoSel.innerHTML = lista.map(j => `<option value="${esc(j.id)}">${esc(j.nome)}</option>`).join('');
    }
    escopoSel.value = escopo;
    const j = App.janela(escopo);
    const rotulo = j ? `Buscar em ${j.nome}` : 'Buscar';
    busca.placeholder = rotulo;
    busca.setAttribute('aria-label', rotulo);
  }
  // Se o escopo escolhido não é a janela aberta, vai até ele mantendo App.busca e o texto do campo.
  function irParaEscopo() {
    const j = App.janela(escopo);
    const jr = janelaDaRota();
    if (!j || (jr && jr.id === j.id)) return false;
    App.ir(`#/janela/${j.id}${App.visaoPara(j)}`);
    return true;
  }
  busca.addEventListener('input', () => {
    App.busca = busca.value.trim();
    if (App.busca && irParaEscopo()) return;
    App.emit('mudou');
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
  const btnNovo = document.getElementById('btnNovo');
  function atualizarNovo() {
    const j = janelaDaRota();
    const rotulo = j && j.tipo === 'projetos' ? 'Novo projeto' : 'Nova tarefa';
    btnNovo.setAttribute('aria-label', rotulo);
    btnNovo.title = rotulo;
  }
  btnNovo.addEventListener('click', () => {
    const j = janelaDaRota();
    if (j && j.tipo === 'projetos') return App.abrirProjeto(null);
    const id = j ? j.id : 'tarefas';
    App.abrirItem(null, (typeof App.opcNovo === 'function' && App.opcNovo(id)) || { janelaId: id });
  });
  App.on('rota', atualizarNovo);
  atualizarNovo();
  // Botão flutuante "Nova tarefa": só em lista/kanban de janela que não seja de projetos
  const fab = document.getElementById('btnFab');
  document.getElementById('icoFab').innerHTML = icone('plus');
  function atualizarFab() {
    const r = App.rota;
    const j = r && r.params && r.params.janela;
    fab.hidden = !(r && (r.visao === 'lista' || r.visao === 'kanban') && j && j.tipo !== 'projetos');
  }
  fab.addEventListener('click', () => {
    const j = App.rota && App.rota.params && App.rota.params.janela;
    if (!j) return;
    App.abrirItem(null, (typeof App.opcNovo === 'function' && App.opcNovo(j.id)) || { janelaId: j.id });
  });
  App.on('rota', atualizarFab);
  atualizarFab();
  document.getElementById('icoBusca').innerHTML = icone('search');
  document.getElementById('icoNovo').innerHTML = icone('plus');
  document.getElementById('logo').innerHTML = icone('check');

  // ---------- Tema ----------
  // window.aplicarTema vem do <head> de index.html, que já aplicou o tema salvo antes da primeira pintura.
  let temaAplicado = App.estado.prefs.tema;
  window.aplicarTema(temaAplicado);
  App.on('mudou', () => { // Ajustes e importação de arquivo
    if (App.estado.prefs.tema !== temaAplicado) window.aplicarTema(temaAplicado = App.estado.prefs.tema);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (App.estado.prefs.tema === 'auto') window.aplicarTema('auto');
  });

  // ---------- Ajustes ----------
  Object.assign(App.I18N.en, { 'Aparência': 'Appearance', 'Automático': 'Automatic', 'Claro': 'Light', 'Escuro': 'Dark' });
  const TEMAS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  let confirmando = false;
  function desenharAjustes(el) {
    const e = App.estado;
    el.innerHTML = `
      <div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">Ajustes</h1>
        <p class="subtitulo">${App.u.pl(App.ativos(e.itens).length, 'item', 'itens')} · ${App.u.pl(App.ativos(e.projetos).length, 'projeto', 'projetos')} · ${App.u.pl(App.janelas().length, 'janela', 'janelas')}</p></div></div>
      <div class="ajustes">
        <section class="cartao">
          <h2>Perfil</h2>
          <label class="aj-campo">Seu nome
            <input type="text" data-aj-nome value="${esc(e.perfil.nome)}" autocomplete="name" maxlength="60"></label>
        </section>
        <section class="cartao">
          <h2>Ao trocar de lista</h2>
          <fieldset class="aj-radios">
            <legend class="visually-hidden">Ao trocar de lista</legend>
            <label class="aj-radio"><input type="radio" name="aj-troca" value="manter" ${e.prefs.trocarLista === 'lista' ? '' : 'checked'}><span>Manter a visualização atual</span></label>
            <label class="aj-radio"><input type="radio" name="aj-troca" value="lista" ${e.prefs.trocarLista === 'lista' ? 'checked' : ''}><span>Sempre abrir em Lista</span></label>
          </fieldset>
        </section>
        <section class="cartao">
          <h2>${esc(App.t('Aparência'))}</h2>
          <fieldset class="aj-radios">
            <legend class="visually-hidden">${esc(App.t('Aparência'))}</legend>
            ${TEMAS.map(([v, rotulo]) => `<label class="aj-radio"><input type="radio" name="aj-tema" value="${v}" ${e.prefs.tema === v ? 'checked' : ''}><span>${esc(App.t(rotulo))}</span></label>`).join('')}
          </fieldset>
        </section>
        <section class="cartao">
          <h2>Dados</h2>
          <p class="subtitulo">Tudo fica salvo neste navegador. Exporte um arquivo para guardar ou levar para outro lugar.</p>
          <div class="ajustes-acoes">
            <button type="button" class="botao" data-aj="exportar">Exportar</button>
            <button type="button" class="botao" data-aj="importar">Importar</button>
            ${confirmando
              ? '<span class="confirma">Voltar aos dados de exemplo? <button type="button" class="botao perigo" data-aj="sim">Restaurar</button><button type="button" class="botao" data-aj="nao">Cancelar</button></span>'
              : '<button type="button" class="botao perigo" data-aj="restaurar">Restaurar exemplo</button>'}
            <input type="file" accept="application/json,.json" hidden data-aj-arquivo>
          </div>
          <p class="aviso" role="status" data-aj-msg></p>
        </section>
      </div>`;
  }
  App.registrarVisao('ajustes', {
    titulo: 'Ajustes',
    render(el) {
      confirmando = false;
      const raiz = document.createElement('div');
      el.append(raiz);
      desenharAjustes(raiz);
      const msg = t => { const m = raiz.querySelector('[data-aj-msg]'); if (m) m.textContent = t; };
      raiz.addEventListener('click', ev => {
        const b = ev.target.closest('[data-aj]');
        if (!b) return;
        const a = b.dataset.aj;
        if (a === 'exportar') {
          const blob = new Blob([JSON.stringify(App.exportar(), null, 2)], { type: 'application/json' });
          const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `organizador-${hoje()}.json` });
          document.body.append(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          App.toast('Arquivo exportado');
        } else if (a === 'importar') raiz.querySelector('[data-aj-arquivo]').click();
        else if (a === 'restaurar') { confirmando = true; desenharAjustes(raiz); raiz.querySelector('[data-aj="nao"]').focus(); }
        else if (a === 'nao') { confirmando = false; desenharAjustes(raiz); raiz.querySelector('[data-aj="restaurar"]').focus(); }
        else if (a === 'sim') { confirmando = false; App.restaurarExemplo(); App.toast('Exemplo restaurado'); }
      });
      raiz.addEventListener('change', async ev => {
        if (ev.target.matches('[data-aj-nome]')) {
          App.estado.perfil.nome = ev.target.value.trim();
          App.salvar();
          return;
        }
        if (ev.target.matches('input[name="aj-troca"]')) {
          App.estado.prefs.trocarLista = ev.target.value === 'lista' ? 'lista' : 'manter';
          App.salvar();
          return;
        }
        if (ev.target.matches('input[name="aj-tema"]')) {
          App.estado.prefs.tema = ev.target.value;
          App.salvar();
          return;
        }
        if (!ev.target.matches('[data-aj-arquivo]')) return;
        const f = ev.target.files[0];
        if (!f) return;
        try {
          const r = App.importar(JSON.parse(await f.text()));
          if (r.ok) App.toast('Importado');
          else msg(r.erro);
        } catch (err) { msg('Arquivo inválido.'); }
        ev.target.value = '';
      });
    }
  });

  App.iniciarRoteador();
})();
