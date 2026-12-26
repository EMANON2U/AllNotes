(function () {
  'use strict';
  const { esc, icone, T, norm, pl } = App.u;

  Object.assign(App.I18N.en, {
    'Notas ligadas': 'Linked notes', 'Nenhuma nota ligada.': 'No linked notes.', 'Ligar nota existente': 'Link existing note', 'Ligar nota': 'Link note', 'Buscar nota': 'Search notes',
    'Desligar a nota “{nome}”': 'Unlink the note “{nome}”', 'desligada': 'unlinked', 'Desfazer: ligar de novo a nota “{nome}”': 'Undo: link the note “{nome}” again', 'Outras notas': 'Other notes', 'Ligadas': 'Linked',
    'Nenhuma nota para ligar.': 'No notes to link.', 'Use “Nova nota” para escrever a primeira.': 'Use “New note” to write the first one.',
    'Tarefas e projetos ligados': 'Linked tasks and projects', 'Ligar a tarefa ou projeto': 'Link to task or project', 'Ligar': 'Link', 'Buscar tarefa ou projeto': 'Search tasks and projects',
    'Nenhuma tarefa ou projeto para ligar.': 'No tasks or projects to link.', 'Crie uma tarefa ou um projeto e volte aqui.': 'Create a task or project and come back.',
    'Desligar de “{nome}”': 'Unlink from “{nome}”', 'Desligada de “{titulo}”': 'Unlinked from “{titulo}”',
    'Tarefa removida': 'Removed task', 'Projeto removido': 'Removed project', 'removida': 'removed', 'removido': 'removed',
    'Está na Lixeira. Abrir a Lixeira': 'In the Trash. Open the Trash', 'Não existe mais': 'No longer exists',
    'Mostrar todas ({n})': 'Show all ({n})', 'Mostrando {n} de {total}. Use a busca para achar o resto.': 'Showing {n} of {total}. Use search to find the rest.',
    'Cada nota liga até {n} tarefas e projetos. Desligue uma para ligar outra.': 'Each note links up to {n} tasks and projects. Unlink one to link another.'
  });

  const LINHAS = 6, CHIPS = 8, POR_GRUPO = 30;
  const nomeNota = n => n.titulo || App.t('Sem título');
  const linkNota = id => `#/notas/nota/${encodeURIComponent(id)}`;
  const tem = (lista, t, id) => Array.isArray(lista) && lista.some(l => l.t === t && l.id === id);
  function trocar(lista, t, id, on) {
    const base = App.u.ligacoesLimpas(lista).filter(l => !(l.t === t && l.id === id));
    if (!on) return base;
    return base.length >= App.u.LIGACOES_MAX ? null : tem(lista, t, id) ? App.u.ligacoesLimpas(lista) : [...base, { t, id }];
  }
  function anteriores(item) {
    const antes = new Map(App.estado.itens.filter(x => x.recorrenciaProx).map(x => [x.recorrenciaProx, x])), vistos = new Set([item.id]), ids = [];
    for (let x = antes.get(item.id); x && !vistos.has(x.id); x = antes.get(x.id)) { vistos.add(x.id); if (x.feito) ids.unshift(x.id); }
    return ids;
  }
  function avancar(lista, item, proxId, serie = anteriores(item)) {
    if (!tem(lista, 'item', item.id)) return null;
    let nova = lista.map(l => (l.t === 'item' && l.id === item.id ? { t: 'item', id: proxId } : l));
    if (nova.length >= App.u.LIGACOES_MAX) {
      const velha = serie.find(id => tem(nova, 'item', id));
      if (!velha) return nova;
      nova = trocar(nova, 'item', velha, false);
    }
    return [...nova, { t: 'item', id: item.id }];
  }
  function voltar(lista, item, proxId) {
    if (!tem(lista, 'item', proxId)) return null;
    return trocar(lista, 'item', item.id, false).map(l => (l.t === 'item' && l.id === proxId ? { t: 'item', id: item.id } : l));
  }
  function alvo({ t, id }) {
    const achado = (t === 'projeto' ? App.estado.projetos : App.estado.itens).find(x => x.id === id);
    const x = achado && !(t === 'item' && App.u.ehGasto(achado)) ? achado : null;
    const tipo = t === 'projeto' ? 'projeto' : x && App.u.ehCompromisso(x) ? 'compromisso' : 'tarefa';
    return { t, id, x, tipo, vivo: !!x && !x.excluidoEm, icone: { projeto: 'projetos', compromisso: 'cal', tarefa: 'tarefas' }[tipo],
      nome: x ? (t === 'projeto' ? x.nome || App.t('Sem nome') : x.titulo || App.t('Sem título')) : App.t(t === 'projeto' ? 'Projeto removido' : 'Tarefa removida'),
      sumiu: App.t(tipo === 'tarefa' ? 'removida' : 'removido') };
  }
  const focar = (raiz, ...chaves) => setTimeout(() => { if (raiz.isConnected) chaves.some(k => App.u.focarChave(raiz, k, { preventScroll: true })); }, 0);

  function escolher({ titulo, rotuloBusca, grupos, mudar, vazio, dica }) {
    const listas = grupos.filter(g => g.itens.length), marcado = new Map();
    listas.forEach(g => g.itens.forEach(i => { marcado.set(i.chave, i.on); i.busca = norm(`${i.nome} ${i.sub}`); }));
    App.folha({
      titulo, salvar: null, classe: 'folha-edicao lg-folha', sujo: () => false,
      html: listas.length ? `<div class="lg-busca"><span aria-hidden="true">${icone('search')}</span><input type="text" data-lg-busca inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(rotuloBusca)}" aria-label="${esc(rotuloBusca)}"></div>
          <p class="lg-erro" role="alert" data-lg-erro></p><p class="visually-hidden" role="status" data-lg-conta></p><div data-lg-grupos></div>`
        : `<div class="vazio-mini"><p>${esc(vazio)}</p><p>${esc(dica)}</p></div>`,
      aoMontar(dlg) {
        if (!listas.length) return;
        const campo = dlg.querySelector('[data-lg-busca]'), caixa = dlg.querySelector('[data-lg-grupos]'), erro = dlg.querySelector('[data-lg-erro]'), conta = dlg.querySelector('[data-lg-conta]');
        const linha = i => `<label class="lg-op"><input type="checkbox" data-chave="${esc(i.chave)}"${marcado.get(i.chave) ? ' checked' : ''}><span class="lg-ic" aria-hidden="true">${icone(i.icone)}</span>
          <span class="lg-op-txt"><span class="lg-nome">${esc(i.nome)}</span>${i.sub ? `<span class="lg-sub">${esc(i.sub)}</span>` : ''}</span></label>`;
        const pintar = () => {
          const q = norm(campo.value.trim());
          let total = 0;
          const html = listas.map(g => {
            const achados = q ? g.itens.filter(i => i.busca.includes(q)) : g.itens;
            total += achados.length;
            return achados.length ? `<fieldset class="lg-grupo"><legend class="ghead">${esc(g.nome)}</legend><div class="grupo">${achados.slice(0, POR_GRUPO).map(linha).join('')}</div>
              ${achados.length > POR_GRUPO ? `<p class="lg-resto">${T('Mostrando {n} de {total}. Use a busca para achar o resto.', { n: POR_GRUPO, total: achados.length })}</p>` : ''}</fieldset>` : '';
          }).join('');
          caixa.innerHTML = html || `<div class="vazio-mini"><p>${T('Nada encontrado para “{termo}”.', { termo: campo.value.trim() })}</p><button type="button" class="link forte" data-lg-limpar>${T('Limpar busca')}</button></div>`;
          conta.textContent = q ? pl(total, 'resultado', 'resultados') : '';
        };
        campo.addEventListener('input', pintar);
        caixa.addEventListener('change', ev => {
          const c = ev.target, on = c.checked;
          if (mudar(c.dataset.chave, on)) { marcado.set(c.dataset.chave, on); erro.textContent = ''; return; }
          c.checked = !on;
          erro.textContent = App.t('Cada nota liga até {n} tarefas e projetos. Desligue uma para ligar outra.', { n: App.u.LIGACOES_MAX });
        });
        caixa.addEventListener('click', ev => { if (ev.target.closest('[data-lg-limpar]')) { campo.value = ''; pintar(); campo.focus(); } });
        pintar();
        if (!App.u.movel()) campo.focus();
      }
    });
  }

  function escolherNota(t, id) {
    const opcao = n => {
      const p = App.notas.pastaDe(n);
      return { chave: n.id, nome: nomeNota(n), sub: [p && p.nome, App.u.rotuloData(App.u.iso(new Date(n.atualizadoEm)))].filter(Boolean).join(' · '), icone: 'doc', on: tem(n.ligacoes, t, id) };
    };
    const todas = App.notas.ativas().map(opcao);
    escolher({
      titulo: App.t('Ligar nota'), rotuloBusca: App.t('Buscar nota'), vazio: App.t('Nenhuma nota para ligar.'), dica: App.t('Use “Nova nota” para escrever a primeira.'),
      grupos: [{ nome: App.t('Ligadas'), itens: todas.filter(o => o.on) }, { nome: App.t(todas.some(o => o.on) ? 'Outras notas' : 'Notas'), itens: todas.filter(o => !o.on) }],
      mudar: (notaId, on) => App.notas.ligar(notaId, t, id, on)
    });
  }

  function escolherAlvo({ ler, mudar }) {
    const ligadas = ler(), projetos = App.janela('projetos');
    const recentes = lista => lista.slice().sort((a, b) => Number(!!a.feito) - Number(!!b.feito) || App.u.ms(b.atualizadoEm) - App.u.ms(a.atualizadoEm));
    const opcao = t => x => {
      const a = alvo({ t, id: x.id }), col = t === 'projeto' && projetos.colunas.find(c => c.id === x.coluna), j = t === 'item' && x.janelaId !== 'tarefas' && App.janela(x.janelaId);
      return { chave: `${t}:${x.id}`, nome: a.nome, icone: a.icone, on: tem(ligadas, t, x.id),
        sub: (t === 'projeto' ? [col && App.u.nomeColuna(projetos, col)] : [x.feito && App.t('concluída'), App.u.rotuloQuando(x), j && App.u.nomeJanela(j), x.categoria]).filter(Boolean).join(' · ') };
    };
    const fora = lista => lista.filter(o => !o.on);
    escolher({
      titulo: App.t('Ligar a tarefa ou projeto'), rotuloBusca: App.t('Buscar tarefa ou projeto'), vazio: App.t('Nenhuma tarefa ou projeto para ligar.'), dica: App.t('Crie uma tarefa ou um projeto e volte aqui.'),
      grupos: [
        { nome: App.t('Ligadas'), itens: ligadas.map(alvo).map(a => (a.vivo ? opcao(a.t)(a.x) : { chave: `${a.t}:${a.id}`, nome: a.nome, icone: a.icone, on: true, sub: a.x ? a.sumiu : App.t('Não existe mais') })) },
        { nome: App.t('Projetos'), itens: App.modulos.ligado('projetos') ? fora(recentes(App.ativos(App.estado.projetos)).map(opcao('projeto'))) : [] },
        { nome: App.t('Tarefas'), itens: fora(recentes(App.itens.tarefas()).map(opcao('item'))) },
        { nome: App.t('Compromissos'), itens: App.modulos.ligado('calendario') ? fora(recentes(App.ativos(App.estado.itens).filter(App.u.ehCompromisso)).map(opcao('item'))) : [] }
      ],
      mudar: (chave, on) => { const i = chave.indexOf(':'); return mudar(chave.slice(0, i), chave.slice(i + 1), on); }
    });
  }

  function secao(t, id) {
    if (!App.modulos.ligado('notas')) return { html: '', ligar() {}, pintar() {} };
    const idTit = App.u.id('lg');
    const soltas = new Set();
    let dlg = null, tudo = false, ordem = [];
    const pintar = () => {
      const raiz = dlg && dlg.querySelector('[data-lg-notas]');
      if (!raiz) return;
      const mapa = new Map(App.notas.ativas().map(n => [n.id, n])), ligada = n => tem(n.ligacoes, t, id);
      for (const k of soltas) if (!mapa.has(k) || ligada(mapa.get(k))) soltas.delete(k);
      const quais = [...mapa.values()].filter(n => ligada(n) || soltas.has(n.id)).map(n => n.id);
      ordem = [...quais.filter(k => !ordem.includes(k)), ...ordem.filter(k => quais.includes(k))];
      const notas = ordem.map(k => mapa.get(k)), total = notas.length - soltas.size;
      const lista = raiz.querySelector('[data-lg-lista]'), foco = App.u.chaveFoco(raiz), vistas = tudo ? notas : notas.slice(0, LINHAS);
      raiz.querySelector('[data-lg-n]').textContent = total ? ` · ${total}` : '';
      lista.innerHTML = vistas.map(n => soltas.has(n.id) ? `<li class="etapa solta"><span class="e"><span class="lg-ic" aria-hidden="true">${icone('doc')}</span><span class="lg-nome">${esc(nomeNota(n))}</span><span class="lg-sumiu">${T('desligada')}</span></span>
        <button type="button" class="link forte" data-lg="religar" data-nota="${esc(n.id)}" data-foco="lg:x:${esc(n.id)}" aria-label="${T('Desfazer: ligar de novo a nota “{nome}”', { nome: nomeNota(n) })}">${T('Desfazer')}</button></li>` : `<li class="etapa"><a class="e" href="${esc(linkNota(n.id))}" data-lg="abrir" data-nota="${esc(n.id)}" data-foco="lg:a:${esc(n.id)}"><span class="lg-ic" aria-hidden="true">${icone('doc')}</span><span class="lg-nome">${esc(nomeNota(n))}</span></a>
        <button type="button" class="x" data-lg="desligar" data-nota="${esc(n.id)}" data-foco="lg:x:${esc(n.id)}" aria-label="${T('Desligar a nota “{nome}”', { nome: nomeNota(n) })}">${icone('x')}</button></li>`).join('')
        + (vistas.length < notas.length ? `<li class="etapa"><button type="button" class="link" data-lg="todas">${T('Mostrar todas ({n})', { n: notas.length })}</button></li>` : '');
      lista.hidden = !notas.length;
      raiz.querySelector('[data-lg-vazio]').hidden = !!notas.length;
      if (foco && !raiz.contains(document.activeElement)) App.u.focarChave(raiz, foco, { preventScroll: true });
    };
    const clicar = ev => {
      const b = ev.target.closest('[data-lg]');
      if (!b) return;
      const { lg, nota } = b.dataset;
      if (lg === 'abrir') {
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
        ev.preventDefault();
        dlg.sairPara(() => App.ir(linkNota(nota)));
      } else if (lg === 'nova') dlg.sairPara(() => App.ir(`#/notas/nova/${t}/${encodeURIComponent(id)}`));
      else if (lg === 'ligar') escolherNota(t, id);
      else if (lg === 'todas') {
        tudo = true;
        pintar();
        App.u.focarChave(dlg, 'lg:a:' + ordem[LINHAS]);
      } else if (lg === 'desligar') {
        if (App.notas.ligar(nota, t, id, false)) soltas.add(nota);
      } else if (lg === 'religar') App.notas.ligar(nota, t, id);
    };
    return {
      html: `<section class="lg-secao" data-lg-notas data-neutro aria-labelledby="${idTit}"><p class="ghead" id="${idTit}">${T('Notas ligadas')}<span data-lg-n></span></p>
        <div class="grupo"><ul class="lg-lista" data-lg-lista hidden></ul><p class="lg-vazio" data-lg-vazio>${T('Nenhuma nota ligada.')}</p>
          <div class="lg-acoes"><button type="button" class="link" data-lg="nova" data-foco="lg:nova">${icone('plus')}${T('Nova nota')}</button><button type="button" class="link" data-lg="ligar" data-foco="lg:ligar">${T('Ligar nota existente')}</button></div></div></section>`,
      pintar,
      ligar(d) {
        dlg = d;
        d.corpo.addEventListener('click', clicar);
        d.addEventListener('close', App.on('mudou', pintar));
        pintar();
      }
    };
  }

  function chips(raiz, { ler, mudar }) {
    let sig = '', tudo = false;
    const chave = a => `${a.t}:${a.id}`;
    const chip = a => {
      const k = esc(chave(a)), dados = `data-t="${a.t}" data-id="${esc(a.id)}"`, miolo = `<span class="lg-ic" aria-hidden="true">${icone(a.icone)}</span><span class="lg-nome">${esc(a.nome)}</span>${a.sub ? `<span class="lg-sumiu">${esc(a.sub)}</span>` : ''}`, nome = [a.nome, a.sub].filter(Boolean).join(' · ');
      const corpo = a.vivo ? `<button type="button" class="lg-chip-a" data-lg="abrir" ${dados} data-foco="lc:${k}" aria-haspopup="dialog" title="${esc(nome)}">${miolo}</button>`
        : a.x ? `<a class="lg-chip-a" href="#/lixeira" data-foco="lc:${k}" title="${T('Está na Lixeira. Abrir a Lixeira')}">${miolo}</a>`
          : `<span class="lg-chip-a" title="${T('Não existe mais')}">${miolo}</span>`;
      return `<li class="lg-chip${a.vivo ? '' : ' sumiu'}">${corpo}<button type="button" class="lg-chip-x" data-lg="desligar" ${dados} data-foco="lx:${k}" aria-label="${T('Desligar de “{nome}”', { nome })}" title="${T('Desligar de “{nome}”', { nome })}">${icone('x')}</button></li>`;
    };
    const comSub = (a, i, todos) => ({ ...a, sub: a.x ? [a.t === 'item' && a.x.data && todos.some(o => o !== a && o.t === a.t && o.nome === a.nome) && App.u.rotuloData(a.x.data), a.x.feito && App.t('concluída'), !a.vivo && a.sumiu].filter(Boolean).join(' · ') : '' });
    const pintar = ligacoes => {
      const alvos = ligacoes.map(alvo).filter(a => (a.t !== 'projeto' || App.modulos.ligado('projetos')) && (a.tipo !== 'compromisso' || App.modulos.ligado('calendario'))).map(comSub), nova = JSON.stringify([App.idioma(), tudo, alvos.map(a => [a.t, a.id, a.nome, a.tipo, a.vivo, !!a.x, a.sub])]);
      if (nova === sig) return;
      sig = nova;
      const foco = App.u.chaveFoco(raiz), vistos = tudo ? alvos : alvos.slice(0, CHIPS);
      raiz.innerHTML = `${alvos.length ? `<ul>${vistos.map(chip).join('')}</ul>` : ''}${vistos.length < alvos.length ? `<button type="button" class="lg-ligar" data-lg="todas">${T('Mostrar todas ({n})', { n: alvos.length })}</button>` : ''}
        <button type="button" class="lg-ligar" data-lg="ligar" data-foco="lc:ligar" aria-haspopup="dialog" aria-label="${T('Ligar a tarefa ou projeto')}">${icone('plus')}${T(alvos.length ? 'Ligar' : 'Ligar a tarefa ou projeto')}</button>`;
      if (foco) App.u.focarChave(raiz, foco, { preventScroll: true });
    };
    raiz.addEventListener('click', ev => {
      const b = ev.target.closest('[data-lg]');
      if (!b) return;
      const { lg, t, id } = b.dataset;
      if (lg === 'ligar') escolherAlvo({ ler, mudar });
      else if (lg === 'todas') { tudo = true; pintar(ler()); App.u.focarChave(raiz, 'lc:ligar'); }
      else if (lg === 'abrir') {
        const { x, vivo } = alvo({ t, id });
        if (vivo && t === 'projeto') App.detalheProjeto(x); else if (vivo) App.abrirItem(x);
      } else if (lg === 'desligar') {
        const lista = ler(), i = lista.findIndex(l => l.t === t && l.id === id), viz = lista[i + 1] || lista[i - 1], { nome } = alvo({ t, id });
        if (i < 0 || !mudar(t, id, false)) return;
        App.toast(App.t('Desligada de “{titulo}”', { titulo: App.u.curto(nome) }), { acao: { rotulo: App.t('Desfazer'), fn: () => mudar(t, id, true) } });
        focar(raiz, ...(viz ? [`lx:${viz.t}:${viz.id}`] : []), 'lc:ligar');
      }
    });
    return { pintar };
  }

  App.ligacoes = { tem, trocar, avancar, voltar, anteriores, secao, chips };
})();
