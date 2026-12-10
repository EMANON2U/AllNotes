/* Visão lixeira: itens, projetos e janelas excluídos. Some de vez após 30 dias. */
(function () {
  'use strict';
  const { esc, icone, iso, fmtData } = App.u;
  const t = App.t;
  Object.assign(App.I18N.en, {
    'Será excluído para sempre. Não dá para desfazer.': 'It will be deleted forever. This cannot be undone.',
    'A janela e os itens apagados dela serão excluídos para sempre. Não dá para desfazer.': 'The window and its deleted items will be deleted forever. This cannot be undone.',
    '{n} serão excluídos para sempre. Não dá para desfazer.': '{n} will be deleted forever. This cannot be undone.',
    'Itens excluídos ficam aqui por {n} dias e depois somem. Dá para restaurar até lá.': 'Deleted items stay here for {n} days, then disappear. You can restore them until then.',
    'Tudo o que você excluir aparece aqui.': 'Anything you delete shows up here.',
    '{n} itens da Lixeira foram excluídos de vez': '{n} items were permanently deleted from the Trash',
    'Não foi possível restaurar a cópia': 'Could not restore the copy'
  });

  const DIA = 864e5, PRAZO_DIAS = 30, RELOGIO_FOLGA_DIAS = 2, LOTE_AVISO = 20;
  const GRUPOS = [
    { tipo: 'item', nome: 'Tarefas e itens', lista: () => App.estado.itens, titulo: x => x.titulo, vazio: 'Sem título' },
    { tipo: 'projeto', nome: 'Projetos', lista: () => App.estado.projetos, titulo: x => x.nome, vazio: 'Sem nome' },
    { tipo: 'janela', nome: 'Janelas', lista: () => App.estado.janelas, titulo: x => x.nome, vazio: 'Sem nome' }
  ];

  let atual = null;
  let lote = false; // true enquanto apaga/restaura em lote: 'mudou' não redesenha a cada passo

  const idade = x => Date.now() - new Date(x.excluidoEm).getTime();
  const diasRestantes = x => Math.max(0, PRAZO_DIAS - Math.floor(idade(x) / DIA));
  const excluidos = lista => lista.filter(x => x.excluidoEm).sort((a, b) => b.excluidoEm.localeCompare(a.excluidoEm));

  // Apaga de vez vários de uma vez ({ tipo, id }): uma gravação por etapa, não por registro.
  function apagarLote(alvos) {
    const ids = { item: new Set(), projeto: new Set(), janela: new Set() };
    for (const v of alvos) ids[v.tipo].add(v.id);
    if (ids.projeto.size) App.itens.atualizarLote(App.estado.itens.filter(i => ids.projeto.has(i.projetoId)).map(i => ({ id: i.id, patch: { projetoId: null } })));
    // itens excluídos da janela saem junto; os ativos (criados em outro aparelho depois da exclusão) vão para 'tarefas'
    if (ids.janela.size) App.itens.atualizarLote(App.estado.itens.filter(i => ids.janela.has(i.janelaId) && !i.excluidoEm).map(i => ({ id: i.id, patch: { janelaId: 'tarefas', coluna: null } })));
    App.estado.itens = App.estado.itens.filter(i => !ids.item.has(i.id) && !ids.janela.has(i.janelaId));
    App.estado.projetos = App.estado.projetos.filter(p => !ids.projeto.has(p.id));
    App.estado.janelas = App.estado.janelas.filter(j => !ids.janela.has(j.id));
    App.salvar();
  }
  const apagar = (tipo, id) => apagarLote([{ tipo, id }]);
  const restaurar = (tipo, id) => {
    if (tipo === 'item') App.itens.restaurar(id);
    else if (tipo === 'projeto') App.projetos.restaurar(id);
    else App.janelas.restaurar(id);
  };

  function maiorCarimbo() {
    let max = 0;
    const e = App.estado;
    for (const lista of [e.itens, e.projetos, e.janelas]) {
      for (const x of lista) {
        for (const campo of ['criadoEm', 'atualizadoEm', 'excluidoEm']) {
          const v = x[campo] ? App.u.ms(x[campo]) : 0;
          if (v > max) max = v;
        }
      }
    }
    return max;
  }
  const relogioPlausivel = () => Date.now() - maiorCarimbo() <= RELOGIO_FOLGA_DIAS * DIA;

  // Apaga de vez o que passou de 30 dias. Retorna quantos foram removidos.
  function purgar() {
    const velhos = [];
    for (const g of GRUPOS) for (const x of g.lista()) if (x.excluidoEm && idade(x) > PRAZO_DIAS * DIA) velhos.push({ tipo: g.tipo, id: x.id });
    if (!velhos.length) return 0;
    if (!relogioPlausivel()) return 0;
    if (!App.backup()) return 0;
    const copia = velhos.length > LOTE_AVISO ? App.copiaAnterior() : null;
    lote = true;
    try { apagarLote(velhos); } finally { lote = false; }
    if (copia) {
      App.toast(t('{n} itens da Lixeira foram excluídos de vez', { n: velhos.length }), { acao: { rotulo: t('Desfazer'), fn: () => restaurarCopia(copia) } });
    }
    return velhos.length;
  }

  function restaurarCopia(copia) {
    const pronto = App.prepararImportacao(copia.dados);
    const r = pronto.ok ? App.aplicarImportacao(pronto) : { ok: false };
    App.toast(t(r.ok ? 'Cópia restaurada' : 'Não foi possível restaurar a cópia'));
  }

  function todos() {
    return GRUPOS.map(g => ({ ...g, itens: excluidos(g.lista()) })).filter(g => g.itens.length);
  }

  function linha(g, x, st) {
    const chave = g.tipo + ':' + x.id;
    const restam = diasRestantes(x);
    const titulo = g.titulo(x) || t(g.vazio);
    const quando = t('Excluído em {data}', { data: fmtData(iso(new Date(x.excluidoEm))) });
    const falta = restam === 0 ? t('Some hoje') : t(restam === 1 ? '{n} dia restante' : '{n} dias restantes', { n: restam });
    const confirmando = st.confirma === chave;
    const aviso = g.tipo === 'janela' ? 'A janela e os itens apagados dela serão excluídos para sempre. Não dá para desfazer.' : 'Será excluído para sempre. Não dá para desfazer.';
    const acoes = confirmando
      ? `<button type="button" class="link perigo" data-acao="apagar-sim" data-tipo="${g.tipo}" data-id="${esc(x.id)}">${esc(t('Excluir para sempre'))}</button>
         <button type="button" class="link" data-acao="cancelar" data-foco="r:${esc(chave)}:nao">${esc(t('Cancelar'))}</button>`
      : `<button type="button" class="link forte" data-acao="restaurar" data-tipo="${g.tipo}" data-id="${esc(x.id)}" data-foco="r:${esc(chave)}:rest">${esc(t('Restaurar'))}</button>
         <button type="button" class="link perigo" data-acao="apagar" data-chave="${esc(chave)}" data-foco="r:${esc(chave)}:del">${esc(t('Excluir para sempre'))}</button>`;
    const meta = confirmando
      ? `<span class="lx-aviso" role="alert">${esc(t(aviso))}</span>`
      : `${esc(quando)}<span aria-hidden="true"> · </span><span class="${restam <= 3 ? 'lx-urgente' : ''}">${esc(falta)}</span>`;
    return `<li class="lx-linha${confirmando ? ' confirma' : ''}">
      <div class="lx-txt">
        <div class="lx-titulo">${esc(titulo)}</div>
        <div class="lx-meta">${meta}</div>
      </div>
      <div class="lx-acoes">${acoes}</div>
    </li>`;
  }

  function desenhar() {
    if (!atual) return;
    const { raiz } = atual;
    const st = atual;
    const grupos = todos();
    const total = grupos.reduce((s, g) => s + g.itens.length, 0);
    if (!total) st.confirma = null;

    const esvaziar = !total || st.confirma === 'todas' ? ''
      : `<button type="button" class="botao perigo" data-acao="esvaziar" data-foco="e:btn">${esc(t('Esvaziar lixeira'))}</button>`;
    const barra = st.confirma === 'todas'
      ? `<div class="lx-barra" role="alert"><p>${esc(t('{n} serão excluídos para sempre. Não dá para desfazer.', { n: t(total === 1 ? '{n} item' : '{n} itens', { n: total }) }))}</p>
          <div class="lx-acoes"><button type="button" class="botao perigo" data-acao="esvaziar-sim">${esc(t('Excluir tudo'))}</button>
            <button type="button" class="botao" data-acao="cancelar" data-foco="e:nao">${esc(t('Cancelar'))}</button></div></div>`
      : '';

    const corpo = total
      ? grupos.map(g => `<section class="lx-grupo" aria-label="${esc(t(g.nome))}"><h2>${esc(t(g.nome))}<span class="c">${g.itens.length}</span></h2>
          <ul class="lx-lista">${g.itens.map(x => linha(g, x, st)).join('')}</ul></section>`).join('')
      : `<div class="lx-vazio"><p class="lx-vazio-tit">${esc(t('A lixeira está vazia.'))}</p><p>${esc(t('Itens excluídos ficam aqui por {n} dias e depois somem. Dá para restaurar até lá.', { n: PRAZO_DIAS }))}</p></div>`;

    const foco = document.activeElement && raiz.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    raiz.innerHTML = `
      <div class="cabeca">
        <div class="cabeca-txt">
          <h1 class="titulo-pagina">${esc(t('Lixeira'))}</h1>
          <p class="subtitulo">${esc(total ? t(total === 1 ? '{n} item' : '{n} itens', { n: total }) + ' · ' + t('Some de vez após {n} dias', { n: PRAZO_DIAS }) : t('Some de vez após {n} dias', { n: PRAZO_DIAS }))}</p>
        </div>
        <div class="cabeca-ctl">${esvaziar}</div>
      </div>
      ${barra}${corpo}`;
    if (foco) { const alvo = raiz.querySelector(`[data-foco="${CSS.escape(foco)}"]`); if (alvo) alvo.focus(); }
  }

  function focar(chave) {
    const alvo = chave && atual.raiz.querySelector(`[data-foco="${CSS.escape(chave)}"]`);
    if (alvo) alvo.focus();
  }

  function clicar(ev) {
    const b = ev.target.closest('[data-acao]');
    if (!b || !atual || !atual.raiz.contains(b)) return;
    const { acao, tipo, id, chave } = b.dataset;
    if (acao === 'apagar') { atual.confirma = chave; atual.volta = b.dataset.foco; desenhar(); return focar('r:' + chave + ':nao'); }
    if (acao === 'esvaziar') { atual.confirma = 'todas'; atual.volta = b.dataset.foco; desenhar(); return focar('e:nao'); }
    if (acao === 'cancelar') { atual.confirma = null; desenhar(); return focar(atual.volta); }
    if (acao === 'apagar-sim') { atual.confirma = null; apagar(tipo, id); return; }
    if (acao === 'esvaziar-sim') {
      const alvos = [];
      for (const g of GRUPOS) for (const x of g.lista()) if (x.excluidoEm) alvos.push({ tipo: g.tipo, id: x.id });
      atual.confirma = null;
      lote = true;
      try { apagarLote(alvos); } finally { lote = false; }
      desenhar();
      App.toast(t('Lixeira esvaziada'));
      return;
    }
    if (acao === 'restaurar') {
      restaurar(tipo, id);
      App.toast(t(tipo === 'item' ? 'Item restaurado' : tipo === 'projeto' ? 'Projeto restaurado' : 'Janela restaurada'));
    }
  }

  App.registrarVisao('lixeira', {
    titulo: 'Lixeira',
    render(el) {
      purgar();
      const raiz = document.createElement('div');
      raiz.className = 'visao-lixeira';
      el.append(raiz);
      atual = { raiz, confirma: null };
      raiz.addEventListener('click', clicar);
      desenhar();
    }
  });
  App.on('mudou', () => { if (!lote && atual && atual.raiz.isConnected) desenhar(); });

  // Com conta, o estado só chega depois do primeiro pull: js/conta.js chama isto de novo em executarPosPull.
  App.lixeira = { purgar };

  // Limpeza ao abrir o app (core.js já carregou e App.estado existe).
  purgar();
})();
