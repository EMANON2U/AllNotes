/* Folhas (modais) estilo iOS: item, projeto, janela. */
(function () {
  'use strict';
  const { esc, icone, cv, hoje } = App.u;

  // Folha genérica: Cancelar · título · Salvar. aoSalvar(form) devolve false para manter aberta.
  App.folha = function (opc) {
    const dlg = document.createElement('dialog');
    dlg.className = 'folha';
    const idTit = App.u.id('ft');
    dlg.setAttribute('aria-labelledby', idTit);
    dlg.innerHTML = `<form class="folha-form">
      <header class="folha-topo">
        ${opc.salvar === null ? '<span></span>' : '<button type="button" class="link" data-fechar>Cancelar</button>'}
        <h2 id="${idTit}">${esc(opc.titulo)}</h2>
        ${opc.salvar === null ? '<button type="button" class="link forte" data-fechar>OK</button>' : `<button type="submit" class="link forte">${esc(opc.salvar || 'Salvar')}</button>`}
      </header>
      <div class="folha-corpo">${opc.html || ''}</div>
    </form>`;
    const form = dlg.querySelector('form');
    dlg.corpo = dlg.querySelector('.folha-corpo');
    dlg.addEventListener('click', e => { if (e.target.closest('[data-fechar]')) dlg.close(); });
    dlg.addEventListener('mousedown', e => { if (e.target === dlg) dlg.close(); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (opc.salvar === null) return;
      if (opc.aoSalvar && opc.aoSalvar(form, dlg) === false) return;
      dlg.close();
    });
    dlg.addEventListener('close', () => { if (opc.aoFechar) opc.aoFechar(); dlg.remove(); });
    (document.getElementById('folhas') || document.body).append(dlg);
    dlg.showModal();
    if (opc.aoMontar) opc.aoMontar(dlg, form);
    return dlg;
  };

  const opcoes = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const campo = (rotulo, ctl, extra = '') => `<label class="campo" ${extra}><span>${rotulo}</span>${ctl}</label>`;
  const area = (nome, ph, v) => `<label class="campo pilha"><textarea name="${nome}" placeholder="${ph}">${esc(v || '')}</textarea></label>`;
  const num = v => v === '' || v == null ? null : Number(v);
  const swatches = (sel) => `<div class="swatches" role="radiogroup" aria-label="Cor">${App.CORES.map(c =>
    `<label style="--c:${cv(c)}" title="${c}"><input type="radio" name="cor" value="${c}"${c === sel ? ' checked' : ''}><span class="visually-hidden">${c}</span></label>`).join('')}</div>`;
  const linhas = (txt) => String(txt || '').split('\n').map(s => s.trim()).filter(Boolean);
  const comEstado = (novas, antigas) => linhas(novas).map(t => ({ t, feito: !!antigas.find(a => a.t === t && a.feito) }));

  // ---------- Item ----------
  App.abrirItem = function (item, opc = {}) {
    const e = App.estado;
    const v = item || {};
    const janelasItens = App.janelas().filter(j => j.tipo !== 'projetos');
    const jId = item ? item.janelaId : (janelasItens.some(j => j.id === opc.janelaId) ? opc.janelaId : 'tarefas');
    const cats = Object.keys(e.categorias);
    const catSel = v.categoria || (e.categorias[opc.categoria] ? opc.categoria : cats[0]) || '';
    const rec = v.recorrencia || null;
    const projetos = App.ativos(e.projetos);
    const colunasHtml = id => {
      const j = App.janela(id);
      const sel = (id === jId && v.coluna) || (opc.coluna && j.colunas.some(c => c.id === opc.coluna) && opc.coluna) || j.colunas.find(c => !c.concluida)?.id;
      return opcoes(j.colunas.map(c => [c.id, c.nome]), sel);
    };
    const PRIORIDADES = [['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa'], ['nenhuma', 'Sem prioridade']];
    const resumo = !item ? '' : (() => {
      const proj = v.projetoId && projetos.find(p => p.id === v.projetoId);
      const prio = v.prioridade && v.prioridade !== 'nenhuma' && PRIORIDADES.find(([k]) => k === v.prioridade);
      const subsFeitas = (v.subtarefas || []).length;
      return [
        v.categoria ? v.categoria + (v.subcategoria ? ' › ' + v.subcategoria : '') : '',
        prio ? prio[1] : '', v.lembrete || '', proj ? proj.nome : '',
        v.valorMin != null || v.valorMax != null ? App.u.faixa(v.valorMin, v.valorMax) : '',
        v.valorPago != null || v.pago ? (v.pago ? 'Pago' : 'Pago parcial') : '',
        v.recorrencia ? App.u.repeticao(v.recorrencia) : '',
        subsFeitas ? App.u.pl(subsFeitas, 'subtarefa', 'subtarefas') : '', v.notas ? 'Notas' : ''
      ].filter(Boolean).join(' · ');
    })();
    const idMais = App.u.id('mais');
    const html = `
      <div class="grupo">
        <label class="campo pilha"><input name="titulo" placeholder="Título" required autocomplete="off" value="${esc(v.titulo || '')}"></label>
        ${campo('Data', `<input type="date" name="data" value="${esc(v.data || opc.data || '')}">`)}
      </div>
      <div class="mais-det">
        <button type="button" class="mais-btn" data-mais aria-expanded="false" aria-controls="${idMais}">
          <span>Mais detalhes</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 8 4 4 4-4"/></svg>
        </button>
        ${resumo ? `<p class="mais-resumo">${esc(resumo)}</p>` : ''}
        <div class="mais-corpo" id="${idMais}"><div class="mais-in">
      <div class="grupo">
        ${area('notas', 'Notas', v.notas)}
      </div>
      <div class="grupo">
        ${campo('Lembrete', `<input type="time" name="lembrete" value="${esc(v.lembrete || '')}">`)}
        ${campo('Prioridade', `<select name="prioridade">${opcoes(PRIORIDADES, v.prioridade || 'nenhuma')}</select>`)}
      </div>
      <div class="grupo">
        ${janelasItens.length > 1 ? campo('Janela', `<select name="janelaId">${opcoes(janelasItens.map(j => [j.id, j.nome]), jId)}</select>`) : ''}
        ${campo('Coluna', `<select name="coluna">${colunasHtml(jId)}</select>`)}
        ${campo('Lista', `<select name="categoria">${opcoes(cats.map(c => [c, c]), catSel)}<option value="__nova">Nova lista…</option></select>`)}
        ${campo('Nome da lista', '<input name="novaLista" placeholder="Nova lista" autocomplete="off">', 'data-nova hidden')}
        ${campo('Subcategoria', `<input name="subcategoria" list="dlSubs" placeholder="Nenhuma" autocomplete="off" value="${esc(v.subcategoria ?? opc.subcategoria ?? '')}"><datalist id="dlSubs"></datalist>`)}
        ${campo('Projeto', `<select name="projetoId">${opcoes([['', 'Nenhum'], ...projetos.map(p => [p.id, p.nome])], v.projetoId || opc.projetoId || '')}</select>`)}
      </div>
      <div><p class="ghead">Valor previsto</p><div class="grupo">
        ${campo('Mínimo', `<input type="number" name="valorMin" min="0" step="any" placeholder="R$ 0" value="${v.valorMin ?? ''}">`)}
        ${campo('Máximo', `<input type="number" name="valorMax" min="0" step="any" placeholder="R$ 0" value="${v.valorMax ?? ''}">`)}
      </div></div>
      <div><p class="ghead">Pagamento</p><div class="grupo">
        ${campo('Valor pago', `<input type="number" name="valorPago" min="0" step="any" placeholder="R$ 0" value="${v.valorPago ?? ''}">`)}
        ${campo('Pago', `<input type="checkbox" name="pago" class="chave"${v.pago ? ' checked' : ''}>`)}
      </div></div>
      <div><p class="ghead">Repetição</p><div class="grupo">
        ${campo('Repetir', `<select name="freq">${opcoes([['', 'Não repete'], ['diaria', 'Diária'], ['semanal', 'Semanal'], ['mensal', 'Mensal'], ['anual', 'Anual']], rec ? rec.freq : '')}</select>`)}
        ${campo('A cada', `<input type="number" name="intervalo" min="1" step="1" value="${rec ? rec.intervalo : 1}">`, `data-intervalo${rec ? '' : ' hidden'}`)}
      </div></div>
      <div><p class="ghead">Subtarefas</p><div class="grupo">${area('subtarefas', 'Uma por linha', (v.subtarefas || []).map(s => s.t).join('\n'))}</div></div>
        </div></div>
      </div>
      ${item ? '<div class="rodape-acoes"><button type="button" class="link perigo" data-excluir>Excluir tarefa</button></div>' : ''}`;

    App.folha({
      titulo: item ? 'Editar tarefa' : 'Nova tarefa', html,
      aoMontar(dlg, f) {
        const subs = () => {
          const c = e.categorias[f.categoria.value];
          dlg.querySelector('#dlSubs').innerHTML = (c ? c.subs : []).map(s => `<option value="${esc(s)}">`).join('');
          dlg.querySelector('[data-nova]').hidden = f.categoria.value !== '__nova';
          if (f.categoria.value === '__nova') f.novaLista.focus();
        };
        subs();
        const mais = dlg.querySelector('.mais-det'), maisBtn = dlg.querySelector('[data-mais]');
        const abrirMais = abre => {
          mais.classList.toggle('abre', abre);
          maisBtn.setAttribute('aria-expanded', String(abre));
        };
        maisBtn.addEventListener('click', () => abrirMais(!mais.classList.contains('abre')));
        // Campo inválido escondido em "Mais detalhes": abre a seção para o navegador mostrar o aviso.
        f.addEventListener('invalid', e => { if (mais.contains(e.target)) abrirMais(true); }, true);
        f.categoria.addEventListener('change', subs);
        f.freq.addEventListener('change', () => { dlg.querySelector('[data-intervalo]').hidden = !f.freq.value; });
        if (f.janelaId) f.janelaId.addEventListener('change', () => { f.coluna.innerHTML = colunasHtml(f.janelaId.value); });
        const ex = dlg.querySelector('[data-excluir]');
        if (ex) ex.addEventListener('click', () => { dlg.close(); App.itens.excluir(item.id); });
        if (!item) f.titulo.focus();
      },
      aoSalvar(f) {
        let categoria = f.categoria.value;
        if (categoria === '__nova') categoria = f.novaLista.value.trim() || cats[0] || 'Geral';
        const subcategoria = f.subcategoria.value.trim();
        App.categorias.garantir(categoria, subcategoria);
        const freq = f.freq.value;
        const patch = {
          titulo: f.titulo.value.trim(), notas: f.notas.value.trim(),
          data: f.data.value || null, lembrete: f.lembrete.value || null, prioridade: f.prioridade.value,
          janelaId: f.janelaId ? f.janelaId.value : jId, coluna: f.coluna.value,
          categoria, subcategoria, projetoId: f.projetoId.value || null,
          valorMin: num(f.valorMin.value), valorMax: num(f.valorMax.value),
          valorPago: num(f.valorPago.value), pago: f.pago.checked,
          recorrencia: freq ? { freq, intervalo: Math.max(1, parseInt(f.intervalo.value, 10) || 1) } : null,
          subtarefas: comEstado(f.subtarefas.value, v.subtarefas || []).map(s => ({ t: s.t, feito: s.feito }))
        };
        if (item) App.itens.atualizar(item.id, patch);
        else App.itens.criar(patch);
      }
    });
  };

  // ---------- Projeto ----------
  App.abrirProjeto = function (projeto) {
    const p = projeto || {};
    const jp = App.janela('projetos');
    const html = `
      <div class="grupo">
        <label class="campo pilha"><input name="nome" placeholder="Nome do projeto" required autocomplete="off" value="${esc(p.nome || '')}"></label>
        ${area('descricao', 'Descrição', p.descricao)}
      </div>
      <div class="grupo">
        ${campo('Coluna', `<select name="coluna">${opcoes(jp.colunas.map(c => [c.id, c.nome]), p.coluna || jp.colunas.find(c => !c.concluida).id)}</select>`)}
        ${campo('Ferramenta', `<input name="ferramenta" list="dlFerr" placeholder="Claude Code" autocomplete="off" value="${esc(projeto ? p.ferramenta : 'Claude Code')}">
          <datalist id="dlFerr"><option value="Claude Code"><option value="Claude.ai"><option value="Claude Projects"><option value="Claude Desktop"><option value="Codex"><option value="Outro"></datalist>`)}
        ${campo('Início', `<input type="date" name="inicio" value="${esc(projeto ? p.inicio || '' : hoje())}">`)}
        <div class="campo"><span>Cor</span>${swatches(p.cor || App.CORES[App.estado.projetos.length % App.CORES.length])}</div>
      </div>
      <div class="grupo">
        ${campo('Pasta', `<input name="local" placeholder="C:\\Users\\..." autocomplete="off" value="${esc(p.local || '')}">`)}
        ${campo('Link', `<input name="link" type="url" placeholder="https://…" autocomplete="off" value="${esc(p.link || '')}">`)}
      </div>
      <div><p class="ghead">Etapas</p><div class="grupo">${area('etapas', 'Uma por linha', (p.etapas || []).map(s => s.t).join('\n'))}</div></div>
      <div><p class="ghead">Notas</p><div class="grupo">${area('notas', 'Anotações', p.notas)}</div></div>
      ${projeto ? '<div class="rodape-acoes"><button type="button" class="link perigo" data-excluir>Excluir projeto</button></div>' : ''}`;
    App.folha({
      titulo: projeto ? 'Editar projeto' : 'Novo projeto', html,
      aoMontar(dlg, f) {
        const ex = dlg.querySelector('[data-excluir]');
        if (ex) ex.addEventListener('click', () => { dlg.close(); App.projetos.excluir(projeto.id); });
        if (!projeto) f.nome.focus();
      },
      aoSalvar(f) {
        const patch = {
          nome: f.nome.value.trim(), descricao: f.descricao.value.trim(), coluna: f.coluna.value,
          ferramenta: f.ferramenta.value.trim(), inicio: f.inicio.value || null,
          local: f.local.value.trim(), link: f.link.value.trim(),
          cor: (f.querySelector('input[name=cor]:checked') || {}).value || 'blue',
          notas: f.notas.value.trim(), etapas: comEstado(f.etapas.value, p.etapas || [])
        };
        if (projeto) App.projetos.atualizar(projeto.id, patch);
        else App.projetos.criar(patch);
      }
    });
  };

  // ---------- Janela ----------
  App.abrirJanela = function (janela) {
    const j = janela || { nome: '', icone: 'janela', cor: 'blue', colunas: [
      { nome: 'A fazer', concluida: false }, { nome: 'Fazendo', concluida: false }, { nome: 'Feito', concluida: true }] };
    const fixa = janela && (janela.id === 'tarefas' || janela.id === 'projetos');
    const linhaColuna = c => `<div class="coluna-linha">
      <input name="col-nome" value="${esc(c.nome)}" placeholder="Nome da coluna" aria-label="Nome da coluna" autocomplete="off" data-id="${esc(c.id || '')}" data-cor="${esc(c.cor || '')}">
      <label class="mini-chave"><input type="checkbox" name="col-feita"${c.concluida ? ' checked' : ''}><span>Concluída</span></label>
      <button type="button" class="x" data-rm aria-label="Remover coluna">${icone('x')}</button></div>`;
    const html = `
      <div class="grupo">
        <label class="campo pilha"><input name="nome" placeholder="Nome da janela" required autocomplete="off" value="${esc(j.nome)}"></label>
      </div>
      <div><p class="ghead">Ícone</p><div class="grupo"><div class="icones" role="radiogroup" aria-label="Ícone">${App.ICONES_JANELA.map(n =>
        `<label title="${n}"><input type="radio" name="icone" value="${n}"${n === j.icone ? ' checked' : ''}><span>${icone(n)}</span><span class="visually-hidden">${n}</span></label>`).join('')}</div></div></div>
      <div class="grupo"><div class="campo"><span>Cor</span>${swatches(j.cor)}</div></div>
      <div><p class="ghead">Colunas</p><div class="grupo" id="colunas">${j.colunas.map(linhaColuna).join('')}
        <button type="button" class="adicionar" data-add>${icone('plus')}Adicionar coluna</button></div></div>
      ${janela && !fixa ? '<div class="rodape-acoes"><button type="button" class="link perigo" data-excluir>Excluir janela</button></div>' : ''}`;
    App.folha({
      titulo: janela ? 'Editar janela' : 'Nova janela', html,
      aoMontar(dlg, f) {
        const box = dlg.querySelector('#colunas');
        box.addEventListener('click', ev => {
          const rm = ev.target.closest('[data-rm]');
          if (rm && box.querySelectorAll('.coluna-linha').length > 1) rm.closest('.coluna-linha').remove();
          if (ev.target.closest('[data-add]')) {
            box.querySelector('[data-add]').insertAdjacentHTML('beforebegin', linhaColuna({ nome: '', concluida: false }));
            const ins = box.querySelectorAll('.coluna-linha input[name=col-nome]');
            ins[ins.length - 1].focus();
          }
        });
        box.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.name === 'col-nome') { ev.preventDefault(); box.querySelector('[data-add]').click(); } });
        const ex = dlg.querySelector('[data-excluir]');
        if (ex) ex.addEventListener('click', () => { dlg.close(); App.janelas.excluir(janela.id); });
        if (!janela) f.nome.focus();
      },
      aoSalvar(f) {
        const usados = new Set();
        let colunas = [...f.querySelectorAll('.coluna-linha')].map((li, i) => {
          const inp = li.querySelector('[name=col-nome]');
          const nome = inp.value.trim();
          if (!nome) return null;
          let id = inp.dataset.id;
          if (!id) {
            const base = App.u.norm(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'col';
            id = base;
            for (let n = 2; usados.has(id) || (janela && janela.colunas.some(c => c.id === id)); n++) id = `${base}-${n}`;
          }
          usados.add(id);
          return { id, nome, cor: inp.dataset.cor || App.CORES[i % App.CORES.length], concluida: li.querySelector('[name=col-feita]').checked };
        }).filter(Boolean);
        if (!colunas.length) colunas = [{ id: 'a-fazer', nome: 'A fazer', cor: 'gray', concluida: false }, { id: 'feito', nome: 'Feito', cor: 'green', concluida: true }];
        if (!colunas.some(c => c.concluida)) colunas[colunas.length - 1].concluida = true;
        const patch = {
          nome: f.nome.value.trim(),
          icone: (f.querySelector('input[name=icone]:checked') || {}).value || 'janela',
          cor: (f.querySelector('input[name=cor]:checked') || {}).value || 'blue',
          colunas
        };
        if (janela) App.janelas.atualizar(janela.id, patch);
        else App.ir('/janela/' + App.janelas.criar(patch).id);
      }
    });
  };
})();
