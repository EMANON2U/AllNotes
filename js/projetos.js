(function () {
  'use strict';
  const { esc, icone, cv, pastel, pl, T } = App.u;
  Object.assign(App.I18N.en, { 'Tarefas ligadas': 'Linked tasks', 'Concluir tarefa': 'Complete task', 'Nenhuma tarefa ligada': 'No linked tasks', 'Compromissos ligados': 'Linked appointments', 'Crie o primeiro projeto para acompanhar as etapas.': 'Create your first project to track its steps.' });
  let atual = null;
  const filtros = Object.create(null);

  function cartao(p, j) {
    const col = j.colunas.find(c => c.id === p.coluna);
    const pr = App.projetos.progresso(p);
    return `<button type="button" class="cartao-projeto${col && col.concluida ? ' feito' : ''}" data-id="${esc(p.id)}" style="--c:${cv(p.cor)}">
      <span class="proj-col"><i aria-hidden="true"></i>${esc(col ? App.u.nomeColuna(j, col) : '')}</span>
      <span class="nome">${App.u.marcar(p.nome, App.busca)}</span>
      ${p.descricao ? `<span class="desc">${esc(p.descricao)}</span>` : ''}
      <span class="progresso">${pr.total
        ? `<span class="barra" aria-hidden="true"><b style="width:${pr.pct}%"></b></span><span>${pr.feitas}/${pr.total}</span>`
        : `<span>${T('Sem etapas')}</span>`}</span>
    </button>`;
  }

  function desenhar() {
    const { raiz, janelaId } = atual;
    const j = App.janela(janelaId);
    if (!j) return;
    const todos = App.ativos(App.estado.projetos);
    const q = App.u.norm(App.busca);
    const buscados = todos.filter(p => !q || App.u.norm(App.u.textoProjeto(p).join(' ')).includes(q));
    const fil = j.colunas.some(c => c.id === filtros[janelaId]) ? filtros[janelaId] : '';
    const ordem = id => j.colunas.findIndex(c => c.id === id);
    const lista = buscados.filter(p => !fil || p.coluna === fil)
      .sort((a, b) => ordem(a.coluna) - ordem(b.coluna) || (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''));
    const emAndamento = App.projetos.andamento().length;
    const foco = App.u.chaveFoco(raiz);
    raiz.innerHTML = `
      <div class="cabeca cabeca-col">
        <div class="cabeca-linha">
          <div class="cabeca-txt">
            <div class="titulo-linha">
              <h1 class="titulo-pagina">${esc(App.u.nomeJanela(j))}</h1>
              ${App.kanbanAtivo(j) ? `<div class="alterna so-icone" role="group" aria-label="${T('Visão')}">
                <a href="${esc(App.u.rotaJanela(j))}" aria-current="page" aria-label="${T('Grade')}" title="${T('Grade')}">${icone('grade')}</a>
                <a href="${esc(App.u.rotaJanela(j, '/kanban'))}" data-visao="kanban" aria-label="${T('Kanban')}" title="${T('Kanban')}">${icone('kanban')}</a>
              </div>` : ''}
            </div>
            <p class="subtitulo">${pl(todos.length, 'projeto', 'projetos')}${emAndamento ? ` · ${T('{n} em andamento', { n: emAndamento })}` : ''}</p>
          </div>
          <div class="cabeca-ctl">
            <button type="button" class="botao-icone" data-acao="editar-janela" aria-label="${T('Editar janela')}" title="${T('Editar janela')}">${icone('lapis')}</button>
          </div>
        </div>
        <div class="pilulas filtros-linha" role="group" aria-label="${T('Filtrar por coluna')}">
          <button type="button" class="pilula ${!fil ? 'on' : ''}" data-acao="filtro" data-f="" data-foco="p:" aria-pressed="${!fil}">${T('Todos')}</button>
          ${j.colunas.map(c => `<button type="button" class="pilula ${fil === c.id ? 'on' : ''}" data-acao="filtro" data-f="${esc(c.id)}" data-foco="p:${esc(c.id)}" aria-pressed="${fil === c.id}">${esc(App.u.nomeColuna(j, c))}<span class="n">${buscados.filter(p => p.coluna === c.id).length}</span></button>`).join('')}
        </div>
      </div>
      ${todos.length ? `<div class="grade-projetos">
        ${lista.map(p => cartao(p, j)).join('')}
        <button type="button" class="cartao-projeto novo" data-acao="novo">${icone('plus')}<span>${T('Novo projeto')}</span></button>
      </div>` : `<div class="vazio">${icone('projetos')}<p class="vazio-tit">${T('Nenhum projeto ainda.')}</p><p class="vazio-txt">${T('Crie o primeiro projeto para acompanhar as etapas.')}</p><button type="button" class="botao primario" data-acao="novo" data-foco="v:novo">${icone('plus')}${T('Novo projeto')}</button></div>`}
      ${!lista.length && todos.length ? `<div class="vazio"><p class="vazio-tit">${T('Nenhum projeto nesta seleção.')}</p></div>` : ''}`;
    App.u.focarChave(raiz, foco);
  }

  function detalhe(id) {
    let dlg;
    const ligadas = App.ligacoes.secao('projeto', id);
    let focarEtapa = false;
    const pega = () => App.estado.projetos.find(p => p.id === id);
    const montar = () => {
      const p = pega();
      if (!p || p.excluidoEm) { dlg.close(); return; }
      const j = App.janela('projetos');
      const col = j.colunas.find(c => c.id === p.coluna);
      const et = p.etapas || [];
      const pr = App.projetos.progresso(p);
      const lig = App.projetos.ligadas(p);
      const comps = App.itens.compromissos().filter(x => x.projetoId === p.id).sort((a, b) => a.data.localeCompare(b.data));
      const campo0 = dlg.corpo.querySelector('#novaEtapa');
      const digitado = campo0 ? { valor: campo0.value, ini: campo0.selectionStart, fim: campo0.selectionEnd, focado: document.activeElement === campo0 } : null;
      const foco = App.u.chaveFoco(dlg.corpo);
      const localOk = !!p.local && !App.u.localInvalido(p.local);
      const naRede = localOk && /^\s*[\\/]{2}/.test(p.local);
      const cmd = localOk && !naRede ? `cd "${p.local}"; claude --continue` : '';
      dlg.corpo.style.setProperty('--c', cv(p.cor));
      dlg.corpo.innerHTML = `
        <div class="heroi">
          <span class="chip grande" style="background:${pastel(p.cor)}">${App.u.iconeHtml(j.icone)}</span>
          <h3>${esc(p.nome)}</h3>
          ${p.descricao ? `<p>${esc(p.descricao)}</p>` : ''}
          <span class="selo">${esc(col ? App.u.nomeColuna(j, col) : '')}</span>
        </div>
        <div class="grupo">
          <label class="campo"><span>${T('Coluna')}</span><select data-campo="coluna">${j.colunas.map(c => `<option value="${esc(c.id)}"${c.id === p.coluna ? ' selected' : ''}>${esc(App.u.nomeColuna(j, c))}</option>`).join('')}</select></label>
          <div class="campo"><span>${T('Ferramenta')}</span><span class="val">${esc(p.ferramenta || '—')}</span></div>
          <div class="campo"><span>${T('Início')}</span><span class="val data">${p.inicio ? App.u.fmtData(p.inicio) : '—'}</span></div>
          <div class="campo"><span>${T('Atualizado')}</span><span class="val data">${p.atualizadoEm ? App.u.fmtData(App.u.iso(new Date(p.atualizadoEm))) : '—'}</span></div>
          <div class="campo"><span>${T('Progresso')}</span><span class="val">${pr.total ? `${pr.pct}% · ${pr.feitas}/${pr.total} ${T(pr.fonte === 'tarefas' ? 'tarefas' : 'etapas')}` : '—'}</span></div>
        </div>
        ${p.local || p.link ? `<div class="grupo">
          ${p.local ? `<div class="campo"><span>${T('Pasta')}</span><span class="val">${esc(p.local)}</span>${localOk ? `<button type="button" class="ib" data-copiar="${esc(p.local)}" aria-label="${T('Copiar caminho')}" title="${T('Copiar caminho')}">${icone('copy')}</button>` : ''}</div>
          ${cmd
            ? `<div class="campo"><span>${T('Retomar')}</span><span class="val">${esc(cmd)}</span><button type="button" class="ib" data-copiar="${esc(cmd)}" aria-label="${T('Copiar comando para o terminal')}" title="${T('Copiar comando para o terminal')}">${icone('copy')}</button></div>`
            : `<div class="campo"><span>${T('Retomar')}</span><span class="val">${T(naRede ? 'Pasta de rede: o comando não é gerado.' : 'Pasta com caracteres não permitidos: o comando não é gerado.')}</span></div>`}` : ''}
          ${p.link ? `<div class="campo"><span>${T('Link')}</span><span class="val"><a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.link.replace(/^https?:\/\//, ''))}</a></span><a class="ib" href="${esc(p.link)}" target="_blank" rel="noopener" aria-label="${T('Abrir link')}" title="${T('Abrir')}">${icone('ext')}</a></div>` : ''}
        </div>` : ''}
        <div>
          <p class="ghead">${T('Etapas')}${et.length ? ` · ${et.filter(x => x.feito).length}/${et.length}` : ''}</p>
          <div class="grupo">
            ${et.map((x, n) => `<div class="etapa"><button type="button" class="e ${x.feito ? 'on' : ''}" data-etapa="${n}" aria-pressed="${!!x.feito}"><span class="mini">${icone('check')}</span><span>${esc(x.t)}</span></button><button type="button" class="x" data-rm="${n}" aria-label="${T('Remover etapa')}">${icone('x')}</button></div>`).join('')}
            <div class="etapa"><span class="mais">${icone('plus')}</span><input id="novaEtapa" placeholder="${T('Adicionar etapa')}" aria-label="${T('Adicionar etapa')}" autocomplete="off"></div>
          </div>
        </div>
        <div><p class="ghead">${esc(App.t('Tarefas ligadas'))}${lig.length ? ` · ${lig.filter(x => x.feito).length}/${lig.length}` : ''}</p>
          <div class="grupo">
            ${lig.length ? lig.map(t => `<div class="etapa"><button type="button" class="e ${t.feito ? 'on' : ''}" style="flex:none" data-tarefa="${esc(t.id)}" aria-pressed="${!!t.feito}" aria-label="${esc(App.t('Concluir tarefa'))}"><span class="mini">${icone('check')}</span></button><button type="button" class="e ${t.feito ? 'on' : ''}" data-abrir-tarefa="${esc(t.id)}"><span>${esc(t.titulo)}</span></button></div>`).join('')
              : `<div class="campo"><span class="val">${esc(App.t('Nenhuma tarefa ligada'))}</span></div>`}
            <div class="etapa"><button type="button" class="link" data-acao="nova-tarefa">+ ${esc(App.t('Nova tarefa'))}</button></div>
          </div></div>
        ${comps.length ? `<div><p class="ghead">${esc(App.t('Compromissos ligados'))} · ${comps.length}</p><div class="grupo">${comps.map(c => `<div class="etapa"><button type="button" class="e" data-abrir-tarefa="${esc(c.id)}"><span>${esc(c.titulo)} · <b class="data">${esc(App.u.fmtData(c.data))}</b></span></button></div>`).join('')}</div></div>` : ''}
        ${p.notas ? `<div><p class="ghead">${T('Notas')}</p><div class="grupo"><div class="campo bloco"><div class="notas md">${App.md.html(p.notas)}</div></div></div></div>` : ''}
        ${ligadas.html}
        <div class="rodape-acoes">
          <button type="button" class="link" data-acao="editar">${T('Editar projeto')}</button>
          <button type="button" class="link perigo" data-acao="excluir">${T('Excluir')}</button>
        </div>`;
      ligadas.pintar();
      const campo = dlg.corpo.querySelector('#novaEtapa');
      if (focarEtapa) { focarEtapa = false; campo.focus(); }
      else if (digitado) {
        campo.value = digitado.valor;
        if (digitado.focado) {
          campo.focus();
          try { campo.setSelectionRange(digitado.ini, digitado.fim); } catch (err) {}
        }
      }
      App.u.focarChave(dlg.corpo, foco, { preventScroll: true });
    };
    let off = () => {};
    dlg = App.folha({
      titulo: App.t('Projeto'), salvar: null, html: '', classe: 'folha-edicao',
      aoFechar: () => off(),
      sujo: d => { const c = d.querySelector('#novaEtapa'); return !!c && !!c.value.trim(); },
      aoMontar(d) {
        dlg = d;
        ligadas.ligar(d);
        d.corpo.addEventListener('click', ev => {
          const p = pega();
          const b = ev.target.closest('button');
          if (!p || !b) return;
          if (b.dataset.copiar) return App.copiar(b.dataset.copiar);
          if (b.dataset.etapa != null) return App.projetos.atualizar(p.id, { etapas: p.etapas.map((x, n) => n === +b.dataset.etapa ? { ...x, feito: !x.feito } : x) });
          if (b.dataset.rm != null) return App.projetos.atualizar(p.id, { etapas: p.etapas.filter((x, n) => n !== +b.dataset.rm) });
          if (b.dataset.tarefa) { const t = App.itens.achar(b.dataset.tarefa); return t && App.itens.concluir(t.id, !t.feito); }
          if (b.dataset.abrirTarefa) { const t = App.itens.achar(b.dataset.abrirTarefa); if (!t) return; d.close(); return App.abrirItem(t); }
          if (b.dataset.acao === 'nova-tarefa') { d.close(); return App.abrirItem(null, { janelaId: 'tarefas', projetoId: p.id }); }
          if (b.dataset.acao === 'editar') { d.close(); return App.abrirProjeto(p); }
          if (b.dataset.acao === 'excluir') { d.close(); return App.projetos.excluir(p.id); }
        });
        d.corpo.addEventListener('change', ev => {
          if (ev.target.dataset.campo === 'coluna') App.projetos.mover(id, ev.target.value);
        });
        d.corpo.addEventListener('keydown', ev => {
          if (ev.target.id !== 'novaEtapa' || ev.key !== 'Enter') return;
          ev.preventDefault();
          const t = ev.target.value.trim();
          if (!t) return;
          focarEtapa = true;
          App.projetos.atualizar(id, { etapas: [...(pega().etapas || []), { t, feito: false }] });
        });
        off = App.on('mudou', () => { if (d.isConnected) montar(); });
        montar();
      }
    });
  }
  App.detalheProjeto = p => detalhe(p.id);

  function clicar(ev) {
    const j = App.janela(atual.janelaId);
    const vis = ev.target.closest('[data-visao]');
    if (vis) { App.lembrarVisao(vis.dataset.visao); return; }
    const cartaoEl = ev.target.closest('.cartao-projeto[data-id]');
    if (cartaoEl) return detalhe(cartaoEl.dataset.id);
    const el = ev.target.closest('[data-acao]');
    if (!el) return;
    if (el.dataset.acao === 'filtro') { filtros[j.id] = el.dataset.f; desenhar(); }
    else if (el.dataset.acao === 'novo') App.abrirProjeto(null);
    else if (el.dataset.acao === 'editar-janela') App.abrirJanela(j);
  }

  App.registrarVisao('projetos', {
    titulo: 'Projetos',
    render(el, params) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-projetos';
      el.append(raiz);
      atual = { raiz, janelaId: params.janelaId };
      raiz.addEventListener('click', clicar);
      desenhar();
    }
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
