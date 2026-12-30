(function () {
  'use strict';
  const { esc, icone, hoje, T, cv, somarDias, brl, fmtData, ehTarefa, ativos } = App.u;

  Object.assign(App.I18N.en, {
    'Mover para projeto': 'Move to project', 'Mudar valor': 'Change value', 'Nenhum projeto': 'No project', 'Escolher data': 'Pick a date', 
    'Definir': 'Set', 'Somar': 'Add', 'Porcentagem': 'Percentage',
    'Escreva um número diferente de zero.': 'Enter a number other than zero.',
    'Vale para a tarefa selecionada.': 'Applies to the selected task.', 'Vale para as {n} tarefas selecionadas.': 'Applies to the {n} selected tasks.',
    '{n} item alterado': '{n} item changed', '{n} itens alterados': '{n} items changed',
    '{n} item duplicado': '{n} item duplicated', '{n} itens duplicados': '{n} items duplicated',
    'Nada para mudar na seleção.': 'Nothing to change in the selection.'
  });

  const svg = d => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CAL = svg('<rect x="3" y="4.5" width="14" height="12.5" rx="2.5"/><path d="M3 8.5h14M7 3v3M13 3v3"/>');
  const TETO = 9999999;
  const CORES = { blue: 'Azul', indigo: 'Índigo', purple: 'Roxo', pink: 'Rosa', red: 'Vermelho', orange: 'Laranja', yellow: 'Amarelo', green: 'Verde', teal: 'Verde-água', gray: 'Cinza' };

  const tarefas = ids => ids.map(App.itens.achar).filter(x => x && !x.excluidoEm && ehTarefa(x));
  const projetos = ids => ids.map(id => App.u.achar(App.estado.projetos, id)).filter(x => x && !x.excluidoEm);
  const aviso = (n, um, varios) => App.t(n === 1 ? um : varios, { n });
  const nada = () => App.toast(App.t('Nada para mudar na seleção.'));
  const menu = (origem, itens) => App.selecao.menu(origem, itens);

  function mudar(colecao, lista, patchDe) {
    const lote = lista.map(x => ({ x, patch: patchDe(x) })).filter(p => p.patch && Object.keys(p.patch).some(k => p.patch[k] !== p.x[k]));
    if (!lote.length) return nada();
    const antes = lote.map(({ x, patch }) => ({ id: x.id, patch: Object.fromEntries(Object.keys(patch).concat('coluna', 'ordem').map(k => [k, x[k]])) }));
    App.selecao.encerrar();
    colecao.atualizarLote(lote.map(p => ({ id: p.x.id, patch: p.patch })));
    App.salvarAgora();
    App.toastDesfazer(aviso(lote.length, '{n} item alterado', '{n} itens alterados'), () => { colecao.atualizarLote(antes); App.salvarAgora(); });
  }
  const mudarTarefas = (ids, patchDe) => mudar(App.itens, tarefas(ids), patchDe);
  const dataNova = data => x => (data ? { data } : { data: null, hora: null, lembrete: null, recorrencia: null });

  function categoria(origem, ids) {
    menu(origem, ['', ...App.categorias.nomes().filter(Boolean)].map(c => ({
      rotulo: c || App.t('Sem categoria'), fn: () => mudarTarefas(ids, x => (x.categoria === c ? null : { categoria: c, subcategoria: '' }))
    })));
  }
  function escolherData(ids) {
    App.folha({
      titulo: App.t('Escolher data'), salvar: App.t('Aplicar'),
      html: `<div class="grupo"><label class="campo"><span>${T('Data')}</span><input type="date" name="data" required value="${hoje()}" min="1900-01-01" max="2999-12-31"></label></div>`,
      aoSalvar(f) {
        if (!f.data.value) return false;
        mudarTarefas(ids, dataNova(f.data.value));
      }
    });
  }
  function data(origem, ids) {
    const h = hoje();
    menu(origem, [
      { rotulo: App.t('Hoje'), fn: () => mudarTarefas(ids, dataNova(h)) },
      { rotulo: App.t('Amanhã'), fn: () => mudarTarefas(ids, dataNova(somarDias(h, 1))) },
      { rotulo: App.t('Escolher data'), fn: () => escolherData(ids) },
      { rotulo: App.t('Sem data'), fn: () => mudarTarefas(ids, dataNova(null)) }
    ]);
  }
  function concluir(ids) {
    const lista = tarefas(ids).filter(x => !x.feito);
    if (!lista.length) return nada();
    const antes = lista.map(x => ({ id: x.id, patch: { coluna: x.coluna, ordem: x.ordem } }));
    App.selecao.encerrar();
    lista.forEach(x => App.itens.concluir(x.id, true));
    App.salvarAgora();
    App.toastDesfazer(aviso(lista.length, '{n} item alterado', '{n} itens alterados'), () => {
      antes.forEach(a => App.itens.concluir(a.id, false));
      App.itens.atualizarLote(antes);
      App.salvarAgora();
    });
  }
  function prioridade(origem, ids) {
    menu(origem, [['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa'], ['nenhuma', 'Sem prioridade']].map(([v, r]) => ({
      rotulo: App.t(r), fn: () => mudarTarefas(ids, x => ((x.prioridade || 'nenhuma') === v ? null : { prioridade: v }))
    })));
  }
  function paraProjeto(origem, ids) {
    menu(origem, [{ id: null, nome: App.t('Nenhum projeto') }, ...ativos(App.estado.projetos)].map(p => ({
      rotulo: p.nome, fn: () => mudarTarefas(ids, x => ((x.projetoId || null) === p.id ? null : { projetoId: p.id }))
    })));
  }

  function duplicar(colecao, lista, copiaDe) {
    if (!lista.length) return nada();
    App.selecao.encerrar();
    const novos = lista.map(x => colecao.criar(copiaDe(x)));
    App.salvarAgora();
    App.toastDesfazer(aviso(novos.length, '{n} item duplicado', '{n} itens duplicados'), () => { novos.forEach(x => colecao.excluir(x.id, { silencioso: true })); App.salvarAgora(); });
  }
  const sem = (x, chaves) => { const c = JSON.parse(JSON.stringify(x)); chaves.forEach(k => delete c[k]); return c; };
  const copiaTarefa = x => {
    const c = sem(x, ['id', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'ordem', 'ordemLista', 'gcalId', 'lembreteDisparadoEm', 'lembreteAdiadoAte', 'recorrenciaProx', 'pagoEm', 'valorPago']);
    if (c.feito) delete c.coluna;
    return { ...c, feito: false, pago: false };
  };
  const copiaProjeto = x => sem(x, ['id', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'ordem']);

  function copiar(linhas) {
    if (!linhas.length) return nada();
    App.selecao.encerrar();
    App.copiar(linhas.join('\n'));
  }
  const linhaTarefa = x => (x.data ? `${x.titulo} (${fmtData(x.data)})` : x.titulo);

  const numero = (txt, modo) => {
    if (modo !== '%') return App.gastoRapido.lerValor(txt);
    const n = Number(String(txt).replace('%', '').trim().replace(',', '.'));
    return Number.isFinite(n) && n !== 0 && n >= -100 && n <= 1000 ? n : null;
  };
  const centavos = n => Math.min(TETO, Math.max(0, Math.round(n * 100) / 100));
  function valorDe(modo, v) {
    return x => {
      if (modo === 'definir') return { valorMin: v, valorMax: v };
      const min = x.valorMin ?? x.valorMax, max = x.valorMax ?? x.valorMin;
      if (min == null) return modo === 'somar' ? { valorMin: v, valorMax: v } : null;
      const f = modo === 'somar' ? n => centavos(n + v) : n => centavos(n * (1 + v / 100));
      return { valorMin: f(min), valorMax: f(max) };
    };
  }
  function mudarValor(ids) {
    const n = tarefas(ids).length;
    if (!n) return nada();
    App.folha({
      titulo: App.t('Mudar valor'), salvar: App.t('Aplicar'),
      html: `<div class="aj-seg sel-modo" role="radiogroup" aria-label="${T('Mudar valor')}">${[['definir', T('Definir')], ['somar', T('Somar')], ['%', '%']].map(([v, r], i) =>
          `<label class="aj-seg-op"><input type="radio" name="modo" value="${v}"${i ? '' : ' checked'}${v === '%' ? ` aria-label="${T('Porcentagem')}"` : ''}><span>${r}</span></label>`).join('')}</div>
        <div class="grupo"><label class="campo"><span>${T('Valor')}</span><input type="text" name="valor" inputmode="decimal" autocomplete="off" required placeholder="0,00"></label></div>
        <p class="tipo-aviso">${n === 1 ? T('Vale para a tarefa selecionada.') : T('Vale para as {n} tarefas selecionadas.', { n })}</p>`,
      aoMontar(dlg, f) {
        const validar = () => {
          const modo = f.modo.value;
          f.valor.setCustomValidity(numero(f.valor.value, modo) != null ? '' : App.t(modo === '%' ? 'Escreva um número diferente de zero.' : 'Escreva um valor maior que zero, até 9.999.999.'));
        };
        f.addEventListener('input', validar);
        f.addEventListener('change', validar);
        validar();
      },
      aoSalvar(f) {
        const modo = f.modo.value, v = numero(f.valor.value, modo);
        if (v == null) return false;
        mudarTarefas(ids, valorDe(modo, v));
      }
    });
  }

  function planoTarefas(ids) {
    const gastos = App.modulos.ligado('gastos');
    return {
      botoes: [
        { id: 'categoria', rotulo: 'Categoria', icone: icone('tag'), fn: b => categoria(b, ids) },
        { id: 'data', rotulo: 'Data', icone: CAL, fn: b => data(b, ids) },
        { id: 'concluir', rotulo: 'Concluir', icone: icone('tarefas'), fn: () => concluir(ids) }
      ],
      mais: botao => (ids.length ? [
        { rotulo: App.t('Mover para amanhã'), fn: () => mudarTarefas(ids, x => (x.feito ? null : { data: somarDias(hoje(), 1) })) },
        { rotulo: App.t('Prioridade'), fn: () => prioridade(botao, ids) },
        App.modulos.ligado('projetos') && { rotulo: App.t('Mover para projeto'), fn: () => paraProjeto(botao, ids) },
        { rotulo: App.t('Duplicar'), fn: () => duplicar(App.itens, tarefas(ids), copiaTarefa) },
        { rotulo: App.t('Copiar'), fn: () => copiar(tarefas(ids).map(linhaTarefa)) },
        gastos && { rotulo: App.t('Mudar valor'), fn: () => mudarValor(ids) }
      ].filter(Boolean) : [])
    };
  }

  function coluna(origem, ids) {
    const j = App.janela('projetos');
    menu(origem, j.colunas.map(c => ({ rotulo: App.u.nomeColuna(j, c), fn: () => mudar(App.projetos, projetos(ids), x => (x.coluna === c.id ? null : { coluna: c.id })) })));
  }
  function cor(origem, ids) {
    menu(origem, App.CORES.map(c => ({ rotulo: App.t(CORES[c] || c), fn: () => mudar(App.projetos, projetos(ids), x => (x.cor === c ? null : { cor: c })) })));
  }
  function planoProjetos(ids) {
    return {
      botoes: [
        { id: 'coluna', rotulo: 'Coluna', icone: icone('kanban'), fn: b => coluna(b, ids) },
        { id: 'cor', rotulo: 'Cor', icone: icone('sol'), fn: b => cor(b, ids) },
        { id: 'duplicar', rotulo: 'Duplicar', icone: icone('copy'), fn: () => duplicar(App.projetos, projetos(ids), copiaProjeto) }
      ],
      mais: () => (ids.length ? [{ rotulo: App.t('Copiar'), fn: () => copiar(projetos(ids).map(p => p.nome)) }] : [])
    };
  }

  App.selecao.registrar((tipo, ids) => {
    const v = App.rota && App.rota.visao;
    if (tipo === 'projeto') return planoProjetos(ids);
    return tipo === 'item' && (v === 'lista' || v === 'kanban') ? planoTarefas(ids) : null;
  });
})();
