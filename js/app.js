/* Monta rail, navbar, busca e Ajustes; inicia o roteador. Carrega por último. */
(function () {
  'use strict';
  const { esc, icone, hoje } = App.u;
  const T = (texto, vars) => esc(App.t(texto, vars)); // texto traduzido, já escapado para entrar em HTML

  // ---------- Rail ----------
  const rail = document.getElementById('rail');
  let assinatura = '';

  function destinoJanela(j) {
    return `#/janela/${encodeURIComponent(j.id)}${App.visaoPara()}`;
  }
  const ind = document.createElement('span');
  ind.className = 'rail-ind';
  ind.setAttribute('aria-hidden', 'true');

  function itemRail(chave, href, nome, ico) {
    return `<a href="${esc(href)}" data-chave="${esc(chave)}" data-tip="${esc(nome)}" aria-label="${esc(nome)}">${icone(ico)}</a>`;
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
    const sig = JSON.stringify([App.idioma(), ...janelas.map(j => [j.id, App.u.nomeJanela(j), j.icone])]);
    if (sig !== assinatura) { // só reconstrói quando a lista de janelas (ou o idioma) muda
      assinatura = sig;
      const foco = document.activeElement && rail.contains(document.activeElement) ? document.activeElement.getAttribute('data-tip') : null;
      rail.innerHTML = `
        <div class="marca" aria-hidden="true">${icone('check')}</div>
        <div class="rail-grupo">
          ${itemRail('inicio', '#/inicio', App.t('Início'), 'inicio')}
          ${janelas.map(j => itemRail('j:' + j.id, destinoJanela(j), App.u.nomeJanela(j), j.icone)).join('')}
          <button type="button" data-tip="${T('Nova janela')}" aria-label="${T('Nova janela')}" data-nova>${icone('plus')}</button>
        </div>
        <div class="rail-grupo rodape">
          ${itemRail('gastos', '#/gastos', App.t('Gastos'), 'gastos')}
          ${itemRail('lixeira', '#/lixeira', App.t('Lixeira'), 'lixeira')}
          ${itemRail('ajustes', '#/ajustes', App.t('Ajustes'), 'ajustes')}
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
  // Botão flutuante, o único "novo" do app: aparece em toda rota e segue a área
  const fab = document.getElementById('btnFab');
  document.getElementById('icoFab').innerHTML = icone('plus');
  function atualizarFab() {
    const j = janelaDaRota();
    const rotulo = App.t(j && j.tipo === 'projetos' ? 'Novo projeto' : 'Nova tarefa');
    fab.setAttribute('aria-label', rotulo);
    fab.title = rotulo;
    fab.hidden = !App.rota;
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
  if (!App.contaAtiva) window.aplicarTema(temaAplicado);
  App.on('mudou', () => { // Ajustes, importação de arquivo e sincronização
    if (App.estado.prefs.tema !== temaAplicado) window.aplicarTema(temaAplicado = App.estado.prefs.tema);
    lembrarTema(temaAplicado);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (App.estado.prefs.tema === 'auto') window.aplicarTema('auto');
  });

  // ---------- Ajustes ----------
  Object.assign(App.I18N.en, { 'Aparência': 'Appearance', 'Automático': 'Automatic', 'Claro': 'Light', 'Escuro': 'Dark' });
  const TEMAS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  const DESTINOS = [['lista', 'Só na Lista'], ['kanban', 'Só no Kanban'], ['ambos', 'Na Lista e no Kanban']];
  const MODOS_LEMBRETE = [['popup', 'Pop-up'], ['sutil', 'Sutil']];
  let confirmando = false;
  let importacao = null; // { pronto, origem: 'arquivo' | 'copia', em }: importação validada, à espera da confirmação com as contagens
  const LIMITE_IMPORTACAO = 25 * 1024 * 1024;
  // Idioma e região: [pref, rótulo do campo, opções [valor, texto]]. Os nomes dos idiomas ficam na própria língua.
  const EXEMPLO_DATA = '2026-12-25';
  const camposRegiao = () => {
    const u = App.u, auto = App.t('Automático');
    return [
      ['idioma', 'Idioma', [['auto', auto], ['pt', 'Português'], ['en', 'English']]],
      ['formatoData', 'Formato de data', [['auto', `${auto} (${u.fmtData(EXEMPLO_DATA, 'auto')})`],
        ...['dmy', 'mdy', 'ymd'].map(o => [o, `${u.modeloData(false, o)} (${u.fmtData(EXEMPLO_DATA, o)})`])]],
      ['formatoHora', 'Relógio', [['auto', `${auto} (${u.fmtHora('14:30', { forma: 'auto' })})`],
        ['24', `${App.t('24 horas')} (${u.fmtHora('14:30', { forma: '24' })})`], ['12', `${App.t('12 horas')} (${u.fmtHora('14:30', { forma: '12' })})`]]]
    ];
  };
  // Tela de confirmação antes de trocar os dados (arquivo ou cópia guardada): mostra o que sai, o que fica e o que entra.
  function blocoImportacao() {
    if (!importacao) return '';
    const { pronto, origem, em } = importacao, r = pronto.resumo, copia = origem === 'copia';
    const linha = (rotulo, c) => `<li><strong>${T(rotulo)}</strong>: ${T('apaga {a}, mantém {m}, novos {n}', { a: c.apaga, m: c.mantem, n: c.novos })}</li>`;
    const quando = em ? App.u.fmtData(App.u.iso(new Date(em))) : App.t('data desconhecida');
    return `<div class="ct-confirma" role="alertdialog" aria-label="${T(copia ? 'Restaurar a cópia guardada?' : 'Substituir seus dados pelo arquivo?')}">
      <p><strong>${T(copia ? 'Restaurar a cópia guardada?' : 'Substituir seus dados pelo arquivo?')}</strong></p>
      <p>${T(copia ? 'Isto troca tudo o que há aqui pela cópia de {data}. O estado de agora passa a ser a nova cópia.' : 'Isto troca tudo o que há aqui pelo conteúdo do arquivo. O estado de agora fica guardado e pode voltar em “Restaurar cópia”.', { data: quando })}${App.contaAtiva ? ' ' + T('A troca vale em todos os seus aparelhos.') : ''}</p>
      <ul class="aj-contagem">${linha('Itens', r.itens)}${linha('Projetos', r.projetos)}${linha('Janelas', r.janelas)}</ul>
      ${r.descartados ? `<p>${T('{n} registros do arquivo estão com problema e serão ignorados.', { n: r.descartados })}</p>` : ''}
      <div class="ajustes-acoes"><button type="button" class="botao perigo" data-aj="importar-sim">${T(copia ? 'Restaurar cópia' : 'Substituir')}</button>
        <button type="button" class="botao" data-aj="importar-nao">${T('Cancelar')}</button></div></div>`;
  }
  function desenharAjustes(el) {
    const e = App.estado;
    const temCopia = !!App.copiaAnterior();
    el.innerHTML = `
      <div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Ajustes')}</h1>
        <p class="subtitulo">${App.u.pl(App.ativos(e.itens).length, 'item', 'itens')} · ${App.u.pl(App.ativos(e.projetos).length, 'projeto', 'projetos')} · ${App.u.pl(App.janelas().length, 'janela', 'janelas')}</p></div></div>
      <div class="ajustes">
        ${App.contaAtiva ? '<section class="cartao" data-aj-conta></section>' : ''}
        <section class="cartao">
          <h2>${T('Perfil')}</h2>
          <label class="aj-campo">${T('Seu nome')}
            <input type="text" data-aj-nome value="${esc(e.perfil.nome)}" autocomplete="name" maxlength="60"></label>
        </section>
        <section class="cartao">
          <h2>${T('Idioma e região')}</h2>
          ${camposRegiao().map(([pref, rotulo, opcoes]) => `<label class="aj-campo">${T(rotulo)}
            <select data-aj-pref="${pref}">${opcoes.map(([v, txt]) => `<option value="${v}"${e.prefs[pref] === v ? ' selected' : ''}>${esc(txt)}</option>`).join('')}</select></label>`).join('')}
        </section>
        <section class="cartao">
          <h2>${T('Ao trocar de janela')}</h2>
          <fieldset class="aj-radios">
            <legend class="visually-hidden">${T('Ao trocar de janela')}</legend>
            <label class="aj-radio"><input type="radio" name="aj-troca" value="manter" ${e.prefs.trocarLista === 'lista' ? '' : 'checked'}><span>${T('Manter a visualização atual')}</span></label>
            <label class="aj-radio"><input type="radio" name="aj-troca" value="lista" ${e.prefs.trocarLista === 'lista' ? 'checked' : ''}><span>${T('Sempre abrir em Lista')}</span></label>
          </fieldset>
        </section>
        <section class="cartao">
          <h2>${T('Tarefas e lembretes')}</h2>
          <label class="aj-campo">${T('Onde criar')}
            <select data-aj-novo="destinoNovo">${DESTINOS.map(([v, rotulo]) => `<option value="${v}"${e.prefs.destinoNovo === v ? ' selected' : ''}>${T(rotulo)}</option>`).join('')}</select></label>
          <label class="aj-campo">${T('Horário padrão')}
            <input type="time" data-aj-novo="horaPadrao" value="${esc(e.prefs.horaPadrao)}"></label>
          <label class="aj-campo">${T('Aviso de lembrete')}
            <select data-aj-novo="lembreteModo">${MODOS_LEMBRETE.map(([v, rotulo]) => `<option value="${v}"${e.prefs.lembreteModo === v ? ' selected' : ''}>${T(rotulo)}</option>`).join('')}</select></label>
        </section>
        <section class="cartao">
          <h2>${esc(App.t('Aparência'))}</h2>
          <fieldset class="aj-radios">
            <legend class="visually-hidden">${esc(App.t('Aparência'))}</legend>
            ${TEMAS.map(([v, rotulo]) => `<label class="aj-radio"><input type="radio" name="aj-tema" value="${v}" ${e.prefs.tema === v ? 'checked' : ''}><span>${esc(App.t(rotulo))}</span></label>`).join('')}
          </fieldset>
        </section>
        <section class="cartao">
          <h2>${T('Dados')}</h2>
          <p class="subtitulo">${T(App.contaAtiva ? 'Seus dados ficam neste navegador e sincronizam com a sua conta. Restaurar um backup substitui tudo, em todos os seus aparelhos.' : 'Tudo fica salvo neste navegador. Exporte um arquivo para guardar ou levar para outro lugar.')}</p>
          ${importacao ? blocoImportacao() : `<div class="ajustes-acoes">
            <button type="button" class="botao" data-aj="exportar">${T('Exportar')}</button>
            <button type="button" class="botao" data-aj="importar-outro">${T('Importar de outro app')}</button>
            <button type="button" class="botao" data-aj="importar">${T('Restaurar backup')}</button>
            ${temCopia ? `<button type="button" class="botao" data-aj="restaurar-copia">${T('Restaurar cópia')}</button>` : ''}
            ${App.contaAtiva ? '' : confirmando
              ? `<span class="confirma">${T('Voltar aos dados de exemplo?')} <button type="button" class="botao perigo" data-aj="sim">${T('Restaurar')}</button><button type="button" class="botao" data-aj="nao">${T('Cancelar')}</button></span>`
              : `<button type="button" class="botao perigo" data-aj="restaurar">${T('Restaurar exemplo')}</button>`}
          </div>`}
          <input type="file" accept="application/json,.json" hidden data-aj-arquivo>
          <p class="aviso" role="status" data-aj-msg></p>
        </section>
      </div>`;
    const conta = el.querySelector('[data-aj-conta]');
    if (conta) App.conta.montarAjustes(conta);
  }
  App.registrarVisao('ajustes', {
    titulo: 'Ajustes',
    render(el) {
      confirmando = false;
      importacao = null;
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
          App.toast(App.t('Arquivo exportado'));
        } else if (a === 'importar-outro') App.importador.abrir();
        else if (a === 'importar') raiz.querySelector('[data-aj-arquivo]').click();
        else if (a === 'restaurar-copia') { // a cópia passa pela mesma validação e pela mesma confirmação de um arquivo
          const c = App.copiaAnterior(), p = c && App.prepararImportacao(c.dados);
          if (!p || !p.ok) { msg(App.t('Não há cópia guardada para restaurar.')); return; }
          importacao = { pronto: p, origem: 'copia', em: c.em };
          desenharAjustes(raiz);
          raiz.querySelector('[data-aj="importar-nao"]').focus();
        } else if (a === 'importar-nao') { importacao = null; desenharAjustes(raiz); raiz.querySelector('[data-aj="importar"]').focus(); }
        else if (a === 'importar-sim') {
          const { pronto, origem } = importacao || {};
          if (!pronto) return;
          const r = App.aplicarImportacao(pronto); // troca o estado e redesenha a rota: esta tela é refeita
          if (!r.ok) { // os dados mudaram desde que as contagens foram mostradas: mostra as novas e pede a confirmação de novo
            desenharAjustes(raiz);
            App.toast(App.t('Os dados mudaram. Confira as novas contagens e confirme de novo.'));
            return;
          }
          importacao = null;
          App.toast(App.t(!r.copia ? 'A troca foi feita, mas a cópia de segurança não coube no navegador' : origem === 'copia' ? 'Cópia restaurada' : 'Importado'), r.copia ? {} : { ms: 8000 });
        } else if (a === 'restaurar') { confirmando = true; desenharAjustes(raiz); raiz.querySelector('[data-aj="nao"]').focus(); }
        else if (a === 'nao') { confirmando = false; desenharAjustes(raiz); raiz.querySelector('[data-aj="restaurar"]').focus(); }
        else if (a === 'sim') { confirmando = false; App.restaurarExemplo(); App.toast(App.t('Exemplo restaurado')); }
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
        if (ev.target.matches('[data-aj-novo]')) {
          const pref = ev.target.dataset.ajNovo, v = ev.target.value;
          if (pref === 'destinoNovo' ? !DESTINOS.some(d => d[0] === v) : pref === 'lembreteModo' ? !MODOS_LEMBRETE.some(m => m[0] === v) : !App.u.horaOk(v)) { ev.target.value = App.estado.prefs[pref]; return; }
          App.estado.prefs[pref] = v;
          App.salvar();
          return;
        }
        if (ev.target.matches('[data-aj-pref]')) { // idioma, formato de data, relógio: aplica na hora (ver aplicarRegiao)
          const pref = ev.target.dataset.ajPref;
          const campo = camposRegiao().find(c => c[0] === pref);
          if (!campo || !campo[2].some(o => o[0] === ev.target.value)) return;
          App.estado.prefs[pref] = ev.target.value;
          App.salvar();
          const novo = document.querySelector(`[data-aj-pref="${pref}"]`); // a tela foi refeita: devolve o foco
          if (novo) novo.focus();
          return;
        }
        if (!ev.target.matches('[data-aj-arquivo]')) return;
        const f = ev.target.files[0];
        if (!f) return;
        if (f.size > LIMITE_IMPORTACAO) { msg(App.t('Arquivo inválido.')); ev.target.value = ''; return; }
        try {
          const p = App.prepararImportacao(JSON.parse(await f.text())); // só valida e conta; trocar os dados exige confirmar
          if (p.ok) {
            importacao = { pronto: p, origem: 'arquivo', em: null };
            desenharAjustes(raiz);
            raiz.querySelector('[data-aj="importar-nao"]').focus();
          } else msg(p.erro);
        } catch (err) { msg(App.t('Arquivo inválido.')); }
        ev.target.value = '';
      });
    }
  });

  // ---------- Idioma e região ao vivo ----------
  // Textos fixos do index.html e <html lang>; roda no início e a cada troca de idioma.
  function textosFixos() {
    document.documentElement.lang = App.idioma() === 'pt' ? 'pt-BR' : 'en';
    rail.setAttribute('aria-label', App.t('Janelas'));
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
    if (App.rota) App.ir(App.rota.hash); // redesenha a visão (re-roteia) e a migalha/título do documento; antes do roteador, não há o que redesenhar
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
