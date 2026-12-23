(function () {
  'use strict';
  const { esc, T } = App.u;
  Object.assign(App.I18N.en, {
    'Adicionar': 'Add', 'Editar': 'Edit', 'Personalizar': 'Customize', 'Pronto': 'Done', 'Fixos e Mais': 'Pinned and More', 'Fileira que desliza': 'Sliding row',
    'A estrela deixa a opção à vista. As setas mudam a ordem.': 'The star keeps the option in view. The arrows change the order.',
    'Fixar {nome}': 'Pin {nome}', 'Subir {nome}': 'Move {nome} up', 'Descer {nome}': 'Move {nome} down', 'Voltar ao padrão': 'Restore default',
    'Mais {n}': 'More {n}', 'Menos': 'Less', 'Editar opções': 'Edit options', 'Modo': 'Mode'
  });

  const ORDEM = ['prazo', 'lembrete', 'lista', 'notas', 'pagamento', 'prioridade', 'projeto', 'repeticao', 'coluna', 'subtarefas', 'valor', 'subcategoria', 'janela'];
  const FIXAS = ['prazo', 'lembrete', 'lista'];
  const NOMES = { prazo: 'Prazo', lembrete: 'Lembrete', lista: 'Categoria', notas: 'Notas', pagamento: 'Pagamento', prioridade: 'Prioridade', projeto: 'Projeto',
    repeticao: 'Repetição', coluna: 'Status', subtarefas: 'Subtarefas', valor: 'Valor', subcategoria: 'Subcategoria', janela: 'Mover para' };
  const DESENHOS = {
    lista: 'M4 4h7l9 9-7 7-9-9zM8 8h.01', lembrete: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4', notas: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5', pagamento: 'M3 6h18v12H3zM3 10h18',
    prazo: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 3', prioridade: 'M5 21V4h11l-2 4 2 4H5', projeto: 'M3 6h6l2 2h10v11H3z', repeticao: 'M4 11a7 7 0 0112-5l3 3M19 4v5h-5M20 13a7 7 0 01-12 5l-3-3M5 20v-5h5',
    coluna: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12l3 3 5-6', subtarefas: 'M4 5h16M8 12h12M8 19h12M4 10v9h2', valor: 'M12 3v18M16 7c-1-1.5-7-2-7 1.5s7 2.5 7 6-6 3-8 1.5',
    subcategoria: 'M4 6h7l3 3-3 3H4zM12 13h5l3 3-3 3h-5z', janela: 'M3 5h18v14H3zM3 9h18',
    estrela: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', sobe: 'M6 14l6-6 6 6', desce: 'M6 10l6 6 6-6'
  };
  const icone = nome => `<svg class="op-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DESENHOS[nome]}"/></svg>`;

  const listar = txt => String(txt).split(',').filter(x => ORDEM.includes(x));
  function ler() {
    const p = App.estado.prefs;
    const ordem = [...new Set([...(typeof p.opcoesOrdem === 'string' ? listar(p.opcoesOrdem) : []), ...ORDEM])];
    return { modo: p.opcoesModo === 'fileira' ? 'fileira' : 'mais', ordem, fixas: new Set(typeof p.opcoesFixas === 'string' ? listar(p.opcoesFixas) : FIXAS) };
  }
  function gravar(c) {
    Object.assign(App.estado.prefs, { opcoesModo: c.modo, opcoesOrdem: c.ordem.join(','), opcoesFixas: c.ordem.filter(k => c.fixas.has(k)).join(',') });
    App.salvar();
  }
  function padrao() {
    for (const k of ['opcoesModo', 'opcoesOrdem', 'opcoesFixas']) delete App.estado.prefs[k];
    App.estado.prefs.opcoesModo = 'mais';
    App.estado.prefs.opcoesOrdem = ORDEM.join(',');
    App.estado.prefs.opcoesFixas = FIXAS.join(',');
    App.salvar();
  }

  function html(ids) {
    const rot = App.u.id('op');
    return `<div class="op-bloco" role="group" aria-labelledby="${rot}">
      <div class="op-cab"><span id="${rot}">${T('Adicionar')}</span><button type="button" class="op-abrir" data-op-editar aria-haspopup="dialog" aria-label="${T('Editar opções')}">${T('Editar')}</button></div>
      <div class="det-chips op-tiles">${ids.map(id => `<button type="button" class="det-chip" data-chip="${id}" aria-pressed="false">${icone(id)}<span>${T(NOMES[id])}</span></button>`).join('')}
        <button type="button" class="op-mais" data-mais aria-expanded="false"></button></div></div>`;
  }

  function ligar(dlg, ids) {
    const bloco = dlg.querySelector('.op-bloco'), grade = bloco.querySelector('.op-tiles'), mais = grade.querySelector('.op-mais'), abrirBtn = bloco.querySelector('[data-op-editar]');
    const chips = new Map(ids.map(id => [id, grade.querySelector(`[data-chip="${id}"]`)]));
    let aberto = false;
    function atualizar() {
      const c = ler(), fileira = c.modo === 'fileira';
      grade.classList.toggle('fileira', fileira);
      let guardadas = 0;
      for (const [id, chip] of chips) {
        const resto = !fileira && !c.fixas.has(id) && chip.getAttribute('aria-pressed') !== 'true';
        chip.classList.toggle('op-recolhido', resto && !aberto);
        if (resto && !chip.hidden) guardadas++;
      }
      mais.hidden = fileira || !guardadas;
      mais.setAttribute('aria-expanded', String(aberto));
      mais.textContent = aberto ? App.t('Menos') : App.t('Mais {n}', { n: guardadas });
    }
    function ordenar() {
      const c = ler(), meus = c.ordem.filter(id => chips.has(id));
      const frente = meus.filter(id => c.fixas.has(id)), resto = meus.filter(id => !c.fixas.has(id));
      for (const id of [...frente, ...resto]) grade.append(chips.get(id));
      grade.append(mais);
      atualizar();
    }
    mais.addEventListener('click', () => { aberto = !aberto; atualizar(); });
    abrirBtn.addEventListener('click', () => editar(dlg, ids.filter(id => !chips.get(id).hasAttribute('data-fora')), ordenar, abrirBtn));
    ordenar();
    return { atualizar };
  }

  function editar(dlg, ids, mudou, voltar) {
    const painel = document.createElement('dialog');
    painel.className = 'op-editar';
    const tit = App.u.id('opt');
    painel.setAttribute('aria-labelledby', tit);
    const desenhar = () => {
      const c = ler(), meus = c.ordem.filter(id => ids.includes(id));
      const seg = (modo, nome) => `<button type="button" data-op-modo="${modo}" aria-pressed="${c.modo === modo}">${T(nome)}</button>`;
      const linha = (id, i) => {
        const nome = App.t(NOMES[id]);
        const botao = (acao, chave, desenho, extra = '') => `<button type="button" class="op-quad" data-op-acao="${acao}" data-op-id="${id}" aria-label="${T(chave, { nome })}"${extra}>${icone(desenho)}</button>`;
        return `<li>${botao('fixar', 'Fixar {nome}', 'estrela', ` aria-pressed="${c.fixas.has(id)}"`)}<span class="op-nome">${icone(id)}<span>${esc(nome)}</span></span>
          ${botao('sobe', 'Subir {nome}', 'sobe', i === 0 ? ' disabled' : '')}${botao('desce', 'Descer {nome}', 'desce', i === meus.length - 1 ? ' disabled' : '')}</li>`;
      };
      painel.innerHTML = `<div class="op-topo"><h2 id="${tit}">${T('Personalizar')}</h2><button type="button" class="op-pronto" data-op-pronto>${T('Pronto')}</button></div>
        <div class="op-seg" role="group" aria-label="${T('Modo')}">${seg('mais', 'Fixos e Mais')}${seg('fileira', 'Fileira que desliza')}</div>
        <p class="op-dica">${T('A estrela deixa a opção à vista. As setas mudam a ordem.')}</p>
        <ul class="op-lista">${meus.map(linha).join('')}</ul>
        <button type="button" class="op-padrao" data-op-padrao>${T('Voltar ao padrão')}</button>`;
    };
    const refazer = seletor => {
      const rolagem = painel.querySelector('.op-lista').scrollTop;
      desenhar();
      painel.querySelector('.op-lista').scrollTop = rolagem;
      mudou();
      const alvo = painel.querySelector(seletor);
      if (alvo && !alvo.disabled) alvo.focus();
    };
    painel.addEventListener('click', ev => {
      ev.stopPropagation();
      if (ev.target === painel || ev.target.closest('[data-op-pronto]')) return painel.close();
      const modo = ev.target.closest('[data-op-modo]'), acao = ev.target.closest('[data-op-acao]');
      const c = ler();
      if (modo) {
        c.modo = modo.dataset.opModo;
        gravar(c);
        return refazer(`[data-op-modo="${c.modo}"]`);
      }
      if (ev.target.closest('[data-op-padrao]')) { padrao(); return refazer('[data-op-padrao]'); }
      if (!acao) return;
      const id = acao.dataset.opId, a = acao.dataset.opAcao;
      if (a === 'fixar') { if (!c.fixas.delete(id)) c.fixas.add(id); }
      else {
        const meus = c.ordem.filter(x => ids.includes(x)), outro = meus[meus.indexOf(id) + (a === 'sobe' ? -1 : 1)];
        if (!outro) return;
        const de = c.ordem.indexOf(id), para = c.ordem.indexOf(outro);
        [c.ordem[de], c.ordem[para]] = [c.ordem[para], c.ordem[de]];
      }
      gravar(c);
      const mesmo = `[data-op-acao="${a}"][data-op-id="${id}"]`;
      refazer(mesmo);
      if (!painel.contains(document.activeElement)) painel.querySelector(`[data-op-acao="${a === 'sobe' ? 'desce' : 'sobe'}"][data-op-id="${id}"]`).focus();
    });
    for (const ev of ['input', 'change', 'keydown']) painel.addEventListener(ev, e => e.stopPropagation());
    painel.addEventListener('close', () => { painel.remove(); if (voltar.isConnected) voltar.focus(); });
    desenhar();
    dlg.append(painel);
    painel.showModal();
    painel.querySelector('[data-op-pronto]').focus();
  }

  App.opcoesTarefa = { html, ligar };
})();
