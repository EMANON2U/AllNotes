(function () {
  'use strict';
  const { esc, icone, iso, fmtData, faixa } = App.u;
  const t = App.t;
  Object.assign(App.I18N.en, {
    'Será excluído para sempre. Não dá para desfazer.': 'It will be deleted forever. This cannot be undone.',
    'A janela e os itens apagados dela serão excluídos para sempre. Não dá para desfazer.': 'The window and its deleted items will be deleted forever. This cannot be undone.',
    '{n} serão excluídos para sempre. Não dá para desfazer.': '{n} will be deleted forever. This cannot be undone.',
    'Itens excluídos ficam aqui por {n} dias e depois somem. Dá para restaurar até lá.': 'Deleted items stay here for {n} days, then disappear. You can restore them until then.',
    '{n} itens da Lixeira foram excluídos de vez': '{n} items were permanently deleted from the Trash',
    'Não foi possível restaurar a cópia': 'Could not restore the copy', 'Gasto restaurado': 'Expense restored',
    'Compromissos': 'Appointments', 'Compromisso restaurado': 'Appointment restored',
    'A pasta será excluída para sempre. As notas dela continuam em “Sem pasta”.': 'The folder will be deleted forever. Its notes stay under “No folder”.',
    'Nota restaurada': 'Note restored', 'Pasta restaurada': 'Folder restored',
    'Modelo de nota': 'Note template', 'Modelo de tarefa': 'Task template', 'Pasta de notas': 'Notes folder', 'Hábito': 'Habit',
    '{nome} (na Lixeira)': '{nome} (in the Trash)'
  });

  const DIA = 864e5, PRAZO_DIAS = 30, RELOGIO_FOLGA_DIAS = 2, LOTE_AVISO = 20;
  const GRUPOS = [
    { tipo: 'item', nome: 'Tarefas e itens', lista: () => App.estado.itens.filter(App.u.ehTarefa), titulo: x => x.titulo, vazio: 'Sem título' },
    { tipo: 'item', nome: 'Compromissos', lista: () => App.estado.itens.filter(App.u.ehCompromisso), titulo: x => [x.titulo, [App.u.fmtData(x.data), x.dataFim && App.u.fmtData(x.dataFim)].filter(Boolean).join(' – ')].filter(Boolean).join(' · '), vazio: 'Sem título' },
    { tipo: 'item', nome: 'Gastos', lista: () => App.estado.itens.filter(App.u.ehGasto), titulo: x => [x.titulo, App.u.brl(x.valorPago)].filter(Boolean).join(' · '), vazio: 'Sem título' },
    { tipo: 'projeto', nome: 'Projetos', lista: () => App.estado.projetos, titulo: x => x.nome, vazio: 'Sem nome' },
    { tipo: 'janela', nome: 'Janelas', lista: () => App.estado.janelas, titulo: x => x.nome, vazio: 'Sem nome' },
    { tipo: 'painel', nome: 'Hábitos', lista: () => App.estado.habitos.filter(App.u.ehHabito), titulo: x => x.nome, vazio: 'Sem nome' },
    { tipo: 'quadro', nome: 'Quadros', lista: () => App.estado.quadros.filter(App.u.ehQuadro), titulo: x => x.nome, vazio: 'Sem nome' },
    { tipo: 'nota', nome: 'Notas', lista: () => App.estado.notas, titulo: x => x.titulo, vazio: 'Sem título' },
    { tipo: 'pasta', nome: 'Pastas', lista: () => App.estado.pastas, titulo: x => x.nome, vazio: 'Sem nome' }
  ];
  const AVISOS = { quadro: 'O quadro, os cards e as setas dele serão excluídos para sempre. As notas, tarefas e projetos continuam. Não dá para desfazer.', painel: 'O hábito e as marcações dele serão excluídos para sempre. Não dá para desfazer.', janela: 'A janela e os itens apagados dela serão excluídos para sempre. Não dá para desfazer.', pasta: 'A pasta será excluída para sempre. As notas dela continuam em “Sem pasta”.' };
  const RESTAURADOS = { item: 'Item restaurado', gasto: 'Gasto restaurado', compromisso: 'Compromisso restaurado', projeto: 'Projeto restaurado', janela: 'Janela restaurada', nota: 'Nota restaurada', pasta: 'Pasta restaurada', painel: 'Hábito restaurado', quadro: 'Quadro restaurado' };

  const campo = (rotulo, valor) => valor ? `${t(rotulo)}: ${valor}` : '';
  const lugar = (rotulo, lista, id, nome) => {
    const x = id && lista.find(y => y.id === id);
    return x ? campo(rotulo, x.excluidoEm ? t('{nome} (na Lixeira)', { nome: nome(x) }) : nome(x)) : '';
  };
  const nomeOu = x => x.nome || t('Sem nome');
  const categoriaDe = x => campo('Categoria', x.categoria && [x.categoria, x.subcategoria].filter(Boolean).join(' / '));
  const projetoDe = x => lugar('Projeto', App.estado.projetos, x.projetoId, nomeOu);
  const ORIGENS = {
    tarefa: x => [t('Tarefa'), lugar('Janela', App.estado.janelas, x.janelaId, App.u.nomeJanela), projetoDe(x), categoriaDe(x), x.pago ? '' : campo('A pagar', faixa(x.valorMin, x.valorMax))],
    compromisso: x => [t('Compromisso'), projetoDe(x), categoriaDe(x), campo('Local', x.local)],
    gasto: x => [t('Gasto'), categoriaDe(x) || t('Sem categoria'), campo('Data', fmtData(x.data))],
    nota: x => x.modelo ? [t(x.modelo.tipo === 'tarefa' ? 'Modelo de tarefa' : 'Modelo de nota'), campo('Categoria', x.modelo.categoria)] : [t('Nota'), lugar('Pasta', App.estado.pastas, x.pastaId, nomeOu) || t('Sem pasta')],
    pasta: () => [t('Pasta de notas')],
    painel: () => [t('Hábito')],
    quadro: x => { const n = App.quadros.contagem(x.id); return [t('Quadro'), App.u.pl(n.cards, 'card', 'cards'), App.u.pl(n.setas, 'seta', 'setas')]; },
    projeto: () => [t('Projeto')],
    janela: () => [t('Janela')]
  };
  const origem = (tipo, x) => ORIGENS[tipo === 'item' ? App.u.tipoItem(x) : tipo](x).filter(Boolean).join(' · ');

  let atual = null;
  let lote = false;

  const idade = x => Date.now() - new Date(x.excluidoEm).getTime();
  const diasRestantes = x => Math.max(0, PRAZO_DIAS - Math.floor(idade(x) / DIA));
  const excluidos = lista => lista.filter(x => x.excluidoEm).sort((a, b) => b.excluidoEm.localeCompare(a.excluidoEm));

  function apagarLote(alvos) {
    const colecoes = Object.entries(App.registros.COLECOES);
    const ids = Object.fromEntries(colecoes.map(([t]) => [t, new Set()]));
    for (const v of alvos) ids[v.tipo].add(v.id);
    if (ids.projeto.size) App.itens.atualizarLote(App.estado.itens.filter(i => ids.projeto.has(i.projetoId)).map(i => ({ id: i.id, patch: { projetoId: null } })));
    if (ids.janela.size) App.itens.atualizarLote(App.estado.itens.filter(i => ids.janela.has(i.janelaId) && !i.excluidoEm).map(i => ({ id: i.id, patch: { janelaId: 'tarefas', coluna: null } })));
    for (const [t, c] of colecoes) App.estado[c] = App.estado[c].filter(y => !ids[t].has(y.id) && !(t === 'item' && ids.janela.has(y.janelaId)) && !(['painel', 'quadro'].includes(t) && ids[t].has(y.id.split('~')[0])));
    App.salvar();
  }
  const apagar = (tipo, id) => apagarLote([{ tipo, id }]);
  const restaurar = (tipo, id) => App[App.registros.COLECOES[tipo]].restaurar(id);

  function maiorCarimbo() {
    let max = 0;
    const e = App.estado;
    for (const lista of Object.values(App.registros.COLECOES).map(c => e[c])) {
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

  function purgar() {
    const velhos = [];
    for (const g of GRUPOS) for (const x of g.lista()) if (x.excluidoEm && idade(x) > PRAZO_DIAS * DIA) velhos.push({ tipo: g.tipo, id: x.id });
    const visiveis = velhos.length;
    for (const x of App.estado.quadros) if (!App.u.ehQuadro(x) && x.excluidoEm && idade(x) > PRAZO_DIAS * DIA) velhos.push({ tipo: 'quadro', id: x.id });
    if (!velhos.length) return 0;
    if (!relogioPlausivel()) return 0;
    if (visiveis && !App.backup()) return 0;
    const copia = visiveis > LOTE_AVISO ? App.copiaAnterior() : null;
    lote = true;
    try { apagarLote(velhos); } finally { lote = false; }
    if (copia) {
      App.toastDesfazer(t('{n} itens da Lixeira foram excluídos de vez', { n: visiveis }), () => restaurarCopia(copia));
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
    const aviso = AVISOS[g.tipo] || 'Será excluído para sempre. Não dá para desfazer.';
    const acoes = confirmando
      ? `<button type="button" class="link perigo" data-acao="apagar-sim" data-tipo="${g.tipo}" data-id="${esc(x.id)}">${esc(t('Excluir para sempre'))}</button>
         <button type="button" class="link" data-acao="cancelar" data-foco="r:${esc(chave)}:nao">${esc(t('Cancelar'))}</button>`
      : `<button type="button" class="link forte" data-acao="restaurar" data-tipo="${g.tipo}" data-id="${esc(x.id)}" data-foco="r:${esc(chave)}:rest">${esc(t('Restaurar'))}</button>
         <button type="button" class="link perigo" data-acao="apagar" data-chave="${esc(chave)}" data-foco="r:${esc(chave)}:del">${esc(t('Excluir para sempre'))}</button>`;
    const meta = confirmando
      ? `<span class="lx-aviso" role="alert">${esc(t(aviso))}</span>`
      : `${esc(quando)}<span aria-hidden="true"> · </span><span class="${restam <= 3 ? 'lx-urgente' : ''}">${esc(falta)}</span>`;
    return `<li class="lx-linha${confirmando ? ' confirma' : ''}" data-mov="${esc(chave)}">
      <div class="lx-txt">
        <div class="lx-titulo">${esc(titulo)}</div>
        <div class="lx-origem">${esc(origem(g.tipo, x))}</div>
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
      : `<button type="button" class="botao perigo lx-esvaziar" data-acao="esvaziar" data-foco="e:btn">${icone('lixeira')} ${esc(t('Esvaziar lixeira'))}</button>`;
    const topo = total ? `<div class="lx-topo"><button type="button" class="botao" data-acao="selecionar" data-foco="sel">${icone('check')} ${esc(t('Selecionar vários'))}</button>${esvaziar}</div>` : '';
    const barra = st.confirma === 'todas'
      ? `<div class="lx-barra" role="alert"><p>${esc(t('{n} serão excluídos para sempre. Não dá para desfazer.', { n: t(total === 1 ? '{n} item' : '{n} itens', { n: total }) }))}</p>
          <div class="lx-acoes"><button type="button" class="botao perigo" data-acao="esvaziar-sim">${esc(t('Excluir tudo'))}</button>
            <button type="button" class="botao" data-acao="cancelar" data-foco="e:nao">${esc(t('Cancelar'))}</button></div></div>`
      : '';

    const corpo = total
      ? grupos.map(g => `<section class="lx-grupo" data-mov="g:${esc(g.tipo)}" aria-label="${esc(t(g.nome))}"><h2>${esc(t(g.nome))}<span class="c">${g.itens.length}</span></h2>
          <ul class="lx-lista">${g.itens.map(x => linha(g, x, st)).join('')}</ul></section>`).join('')
      : `<div class="vazio">${icone('lixeira')}<p class="vazio-tit">${esc(t('A lixeira está vazia.'))}</p><p class="vazio-txt">${esc(t('Itens excluídos ficam aqui por {n} dias e depois somem. Dá para restaurar até lá.', { n: PRAZO_DIAS }))}</p></div>`;

    const foco = App.u.chaveFoco(raiz);
    raiz.innerHTML = `
      <div class="cabeca">
        <div class="cabeca-txt">
          <h1 class="titulo-pagina">${esc(t('Lixeira'))}</h1>
          <p class="subtitulo">${esc(total ? t(total === 1 ? '{n} item' : '{n} itens', { n: total }) + ' · ' + t('Some de vez após {n} dias', { n: PRAZO_DIAS }) : t('Some de vez após {n} dias', { n: PRAZO_DIAS }))}</p>
        </div>
      </div>
      ${topo}${barra}${corpo}`;
    App.u.focarChave(raiz, foco);
  }

  function focar(chave) {
    App.u.focarChave(atual.raiz, chave);
  }

  function clicar(ev) {
    const b = ev.target.closest('[data-acao]');
    if (!b || !atual || !atual.raiz.contains(b)) return;
    const { acao, tipo, id, chave } = b.dataset;
    if (acao === 'selecionar') return App.selecao.iniciar('lixo', null);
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
      const qual = tipo === 'item' ? App.u.tipoItem(App.itens.achar(id)) : '';
      restaurar(tipo, id);
      App.toast(t(RESTAURADOS[qual] || RESTAURADOS[tipo]));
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
  App.on('mudou', () => { if (!lote && atual && atual.raiz.isConnected) App.mov.assentar(atual.raiz, '.lx-grupo, .lx-linha', desenhar); });

  const separar = chaves => chaves.map(c => { const i = c.indexOf(':'); return { tipo: c.slice(0, i), id: c.slice(i + 1) }; });
  const existe = v => GRUPOS.some(g => g.tipo === v.tipo && g.lista().some(x => x.id === v.id && x.excluidoEm));
  const ANTES = ['janela', 'pasta', 'projeto'];
  const posicao = v => (ANTES.includes(v.tipo) ? ANTES.indexOf(v.tipo) : ANTES.length);
  function restaurarVarios(chaves) {
    const alvos = separar(chaves).filter(existe).sort((a, b) => posicao(a) - posicao(b));
    alvos.forEach(v => restaurar(v.tipo, v.id));
    App.salvarAgora();
    return alvos.length;
  }
  function apagarVarios(chaves) {
    const alvos = separar(chaves).filter(existe);
    lote = true;
    try { apagarLote(alvos); App.salvarAgora(); } finally { lote = false; }
    desenhar();
    return alvos.length;
  }
  function soltar() {
    if (!atual || !atual.confirma) return;
    atual.confirma = null;
    desenhar();
  }

  App.lixeira = { purgar, restaurarVarios, apagarVarios, soltar };

  purgar();
})();
