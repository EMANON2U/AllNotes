/* Visão kanban de qualquer janela: colunas editáveis, arrastar por ponteiro e teclado. Rota: #/janela/<id>/kanban */
(function () {
  'use strict';
  const { esc, icone, cv, norm, dias, T, reduzMovimento, alfa } = App.u;
  const lembrar = v => App.lembrarVisao(v);
  const nomeCol = (j, c) => App.u.nomeColuna(j, c); // nome da coluna para exibir (embutidos traduzidos)

  const MAIS = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="15.5" cy="10" r="1.5"/></svg>';
  const ALCA = icone('alca');
  const CHECK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5.5 10.5l3 3 6-6.5"/></svg>';
  const BANDEIRA = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17V3.5M5 4h9l-2 3.2 2 3.3H5"/></svg>';
  const PALETA =['blue', 'purple', 'pink', 'orange', 'yellow', 'teal', 'indigo', 'red'];
  const MARGEM = 8; // margin-bottom de .kb-cartao e .kb-fantasma em kanban.css

  Object.assign(App.I18N.en, {
    'Kanban': 'Kanban', 'Lista': 'List', 'Grade': 'Grid', 'Visão': 'View', 'Quadro': 'Board',
    'Nova coluna': 'New column', 'Renomear': 'Rename', 'Mover para a esquerda': 'Move left', 'Mover para a direita': 'Move right',
    'Remover': 'Remove', 'Nenhum cartão': 'No cards', 'Adicionar cartão': 'Add card', 'Novo cartão em {nome}': 'New card in {nome}',
    'Opções da coluna {nome}': '{nome} column options', 'Nome da coluna': 'Column name', '1 cartão': '1 card', '{n} cartões': '{n} cards',
    'Remover coluna': 'Remove column', '1 cartão será movido para:': '1 card will be moved to:', '{n} cartões serão movidos para:': '{n} cards will be moved to:',
    'Coluna removida': 'Column removed', 'Desfazer': 'Undo', 'Prioridade alta': 'High priority', 'Mover cartão para': 'Move card to',
    'Alt + setas movem o cartão entre colunas e dentro da coluna. Enter abre.': 'Alt + arrow keys move the card between columns and within the column. Enter opens it.',
    '{titulo} movido para {coluna}, posição {pos} de {total}': '{titulo} moved to {coluna}, position {pos} of {total}',
    'Mover coluna {nome}. Arraste ou use as setas esquerda e direita': 'Move column {nome}. Drag or use the left and right arrow keys',
    'Arraste ou use as setas': 'Drag or use the arrow keys',
    'Coluna {nome} movida: posição {pos} de {total}': 'Column {nome} moved: position {pos} of {total}'
  });

  const estados = Object.create(null);
  let atual = null;
  const ui = id => estados[id] || (estados[id] = { menu: null, renomeando: null, remover: null, destino: null, focoApos: null, rolarPara: null });

  // ---------- Dados ----------
  const ehProjetos = j => j.tipo === 'projetos';
  const cartoesDa = j => ehProjetos(j) ? App.ativos(App.estado.projetos) : App.ativos(App.estado.itens).filter(i => i.janelaId === j.id && i.noKanban);
  const nomeDe = (j, x) => (ehProjetos(j) ? x.nome : x.titulo) || '';
  // cartão cuja coluna não existe mais aparece na primeira
  const colDe = (j, x) => j.colunas.some(c => c.id === x.coluna) ? x.coluna : j.colunas[0].id;
  const ordenados = (j, lista) => lista.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || alfa(nomeDe(j, a), nomeDe(j, b)));
  const textoBusca = (j, x) => ehProjetos(j) ? [x.nome, x.descricao, x.ferramenta, x.notas]
    : [x.titulo, x.notas, x.categoria, x.subcategoria, ...(x.subtarefas || []).map(s => s.t)];
  const casa = (j, x, q) => !q || norm(textoBusca(j, x).join(' ')).includes(q);
  const visiveis = (j, colId) => {
    const q = norm(App.busca);
    return ordenados(j, cartoesDa(j).filter(x => colDe(j, x) === colId && casa(j, x, q)));
  };

  // Executa gravações em lote: nenhum redesenho no meio (quem chama redesenha no fim).
  function escrever(fn) {
    const ctx = atual, antes = ctx.reordenando;
    ctx.reordenando = true;
    try { fn(); } finally { ctx.reordenando = antes; }
  }

  // Grava a nova ordem de colunas (cada grupo = [ids na ordem final, colId]), mexendo só no que mudou, com uma persistência só.
  function renumerar(j, ...grupos) {
    const lote = ehProjetos(j) ? App.projetos.atualizarLote : App.itens.atualizarLote;
    const porId = new Map((ehProjetos(j) ? App.estado.projetos : App.estado.itens).map(y => [y.id, y]));
    const patches = [];
    for (const [ids, colId] of grupos) {
      ids.forEach((id, n) => {
        const x = porId.get(id);
        if (x && (x.coluna !== colId || x.ordem !== n + 1)) patches.push({ id, patch: { coluna: colId, ordem: n + 1 } });
      });
    }
    if (patches.length) lote(patches);
  }

  // Coloca o cartão na coluna `destino`. `vis` = ids visíveis do destino sem ele, `idx` = posição entre os visíveis.
  // Os cartões escondidos pela busca mantêm seu lugar relativo.
  function colocar(j, id, destino, vis, idx) {
    const todos = cartoesDa(j);
    const x = todos.find(i => i.id === id);
    if (!x) return;
    const origem = colDe(j, x);
    const noDestino = ordenados(j, todos.filter(i => i.id !== id && colDe(j, i) === destino)).map(i => i.id);
    let pos;
    if (vis[idx] !== undefined) pos = noDestino.indexOf(vis[idx]);
    else if (vis.length) pos = noDestino.indexOf(vis[vis.length - 1]) + 1;
    else pos = noDestino.length;
    if (pos < 0) pos = noDestino.length;
    noDestino.splice(pos, 0, id);
    const noOrigem = origem !== destino ? ordenados(j, todos.filter(i => i.id !== id && colDe(j, i) === origem)).map(i => i.id) : null;
    renumerar(j, [noDestino, destino], ...(noOrigem ? [[noOrigem, origem]] : []));
  }

  function anunciar(texto) {
    const a = atual && atual.aviso;
    if (!a) return;
    a.textContent = '';
    setTimeout(() => { a.textContent = texto; }, 30);
  }
  const textoMovido = (j, id, colId, idx, total) => {
    const x = cartoesDa(j).find(i => i.id === id), c = j.colunas.find(k => k.id === colId);
    return App.t('{titulo} movido para {coluna}, posição {pos} de {total}', { titulo: x ? nomeDe(j, x) : '', coluna: c ? nomeCol(j, c) : '', pos: idx + 1, total });
  };

  // ---------- Colunas ----------
  const salvarColunas = (j, colunas) => App.janelas.atualizar(j.id, { colunas });

  function criarColuna(j) {
    const col = { id: App.u.id('col'), nome: App.t('Nova coluna'), cor: PALETA[j.colunas.length % PALETA.length], concluida: false };
    const arr = j.colunas.slice();
    // fica antes da coluna de concluídas, se ela for a última
    if (arr.length && arr[arr.length - 1].concluida) arr.splice(arr.length - 1, 0, col);
    else arr.push(col);
    const st = ui(j.id);
    st.renomeando = col.id;
    st.rolarPara = col.id;
    salvarColunas(j, arr);
  }

  function moverColuna(j, id, dir) {
    if (App.travas.layout()) return;
    const arr = j.colunas.slice(), n = arr.findIndex(c => c.id === id), m = n + dir;
    if (n < 0 || m < 0 || m >= arr.length) return;
    [arr[n], arr[m]] = [arr[m], arr[n]];
    salvarColunas(j, arr);
    anunciar(App.t('Coluna {nome} movida: posição {pos} de {total}', { nome: nomeCol(j, arr[m]), pos: m + 1, total: arr.length }));
  }

  // A última coluna "concluída" não sai: sem ela, mover os cartões reabriria as tarefas feitas (e apagaria a próxima ocorrência de uma repetição).
  const ultimaConcluida = (j, c) => c.concluida && j.colunas.filter(k => k.concluida).length === 1;

  function devolverColuna(janelaId, coluna, posicao) {
    const j = App.janela(janelaId);
    if (!j || !coluna || j.colunas.some(c => c.id === coluna.id)) return;
    const arr = j.colunas.slice();
    arr.splice(Math.min(posicao, arr.length), 0, coluna);
    salvarColunas(j, arr);
  }

  // Cartões da coluna vão para `destino` (no fim) antes de ela sair; nada se perde.
  function removerColuna(j, id, destino) {
    if (j.colunas.length < 2) return;
    if (j.colunas.some(c => c.id === id && ultimaConcluida(j, c))) return;
    const todos = cartoesDa(j);
    const seus = ordenados(j, todos.filter(x => colDe(j, x) === id)).map(x => x.id);
    const antes = j.colunas.slice();
    const depois = antes.filter(c => c.id !== id);
    const removida = antes.find(c => c.id === id), posicao = antes.findIndex(c => c.id === id);
    if (seus.length && !depois.some(c => c.id === destino)) return;
    escrever(() => {
      if (seus.length) {
        const doDestino = ordenados(j, todos.filter(x => colDe(j, x) === destino)).map(x => x.id);
        renumerar(j, [[...doDestino, ...seus], destino]);
      }
      salvarColunas(j, depois);
    });
    desenhar();
    if (seus.length) App.toast(App.t('Coluna removida'));
    else App.toast(App.t('Coluna removida'), { acao: { rotulo: App.t('Desfazer'), fn: () => devolverColuna(j.id, removida, posicao) } });
  }

  function renomearColuna(j, id, nome) {
    salvarColunas(j, j.colunas.map(c => c.id === id ? { ...c, nome } : c));
  }

  // ---------- Desenho ----------
  function cartao(j, x, recem) {
    const e = App.estado;
    const comum = `class="kb-cartao${x.feito ? ' feita' : ''}${recem ? ' recem' : ''}" role="button" tabindex="0" data-id="${esc(x.id)}" data-foco="k:${esc(x.id)}" aria-describedby="kb-dica"`;
    const grip = `<span class="kb-grip" aria-hidden="true">${ALCA}</span>`;
    if (ehProjetos(j)) {
      const pr = App.projetos.progresso(x);
      return `<div ${comum} style="--c:${cv(x.cor)}">
        ${grip}
        <div class="kb-txt">
          <div class="kb-titulo">${esc(x.nome)}</div>
          ${pr.total ? `<div class="kb-meta"><span class="kb-sub">${icone('check')}${pr.feitas}/${pr.total}</span></div>` : ''}
        </div>
      </div>`;
    }
    const subs = x.subtarefas || [];
    const cat = x.categoria && App.u.tem(e.categorias, x.categoria) ? e.categorias[x.categoria] : null;
    const meta = [];
    if (x.prioridade === 'alta' && !x.feito) meta.push(`<span class="prio">${BANDEIRA}${T('Alta')}<span class="visually-hidden"> ${T('Prioridade alta')}</span></span>`);
    const rotulo = App.u.rotuloQuando(x);
    if (rotulo) {
      const d = x.data ? dias(x.data) : 1;
      meta.push(`<span class="kb-quando ${x.feito ? '' : d < 0 ? 'atrasada' : d === 0 ? 'hoje' : ''}">${esc(rotulo)}</span>`);
    }
    if (x.prazo) meta.push(App.u.etiquetaPrazo(x));
    if (subs.length) meta.push(`<span class="kb-sub">${icone('check')}${subs.filter(s => s.feito).length}/${subs.length}</span>`);
    if (x.categoria) meta.push(`<span class="kb-cat" style="--c:${cv(cat ? cat.cor : 'gray')}"><i aria-hidden="true"></i><span class="kb-cat-nome">${esc(x.categoria)}</span></span>`);
    return `<div ${comum}>
      ${grip}
      <span class="check-c" aria-hidden="true">${CHECK}</span>
      <div class="kb-txt">
        <div class="kb-titulo">${esc(x.titulo)}</div>
        ${meta.length ? `<div class="kb-meta">${meta.join('')}</div>` : ''}
      </div>
    </div>`;
  }

  function colunaHtml(j, c, n, st, its, total, recentes) {
    const id = esc(c.id), nomeTxt = nomeCol(j, c), nome = esc(nomeTxt), ultima = n === j.colunas.length - 1, unica = j.colunas.length === 1 || ultimaConcluida(j, c);
    const titulo = st.renomeando === c.id
      ? `<input class="kb-renome" data-col="${id}" data-foco="r:${id}" value="${nome}" maxlength="60" aria-label="${T('Nome da coluna')}" autocomplete="off">`
      : `<h2 class="kb-col-nome">${nome}</h2>`;
    const aberto = st.menu === c.id;
    const travado = App.travas.layout();
    const menu = aberto ? `<div class="kb-menu" role="menu" aria-label="${T('Opções da coluna {nome}', { nome: nomeTxt })}">
        <button type="button" role="menuitem" data-acao="renomear" data-col="${id}" data-foco="i:renomear">${T('Renomear')}</button>
        <button type="button" role="menuitem" data-acao="esq" data-col="${id}" data-foco="i:esq"${n === 0 || travado ? ' disabled' : ''}>${T('Mover para a esquerda')}</button>
        <button type="button" role="menuitem" data-acao="dir" data-col="${id}" data-foco="i:dir"${ultima || travado ? ' disabled' : ''}>${T('Mover para a direita')}</button>
        <button type="button" role="menuitem" class="perigo" data-acao="remover" data-col="${id}" data-foco="i:remover"${unica ? ' disabled' : ''}>${T('Remover')}</button>
      </div>` : '';
    let confirma = '';
    if (st.remover === c.id && !unica) {
      const outras = j.colunas.filter(o => o.id !== c.id);
      const dest = outras.some(o => o.id === st.destino) ? st.destino : (j.colunas[n - 1] || j.colunas[n + 1]).id;
      confirma = `<div class="kb-confirma" role="group" aria-label="${T('Remover coluna')}">
        <p>${total === 1 ? T('1 cartão será movido para:') : T('{n} cartões serão movidos para:', { n: total })}</p>
        <select data-dest data-foco="c:dest" aria-label="${T('Mover cartão para')}">${outras.map(o => `<option value="${esc(o.id)}"${o.id === dest ? ' selected' : ''}>${esc(nomeCol(j, o))}</option>`).join('')}</select>
        <div class="kb-confirma-acoes">
          <button type="button" class="link perigo" data-acao="remover-sim" data-col="${id}" data-foco="c:sim">${T('Remover')}</button>
          <button type="button" class="link" data-acao="remover-nao" data-col="${id}" data-foco="c:nao">${T('Cancelar')}</button>
        </div></div>`;
    }
    return `<section class="kb-col${c.concluida ? ' feita' : ''}" data-col="${id}" style="--c:${cv(c.cor)}">
      <header class="kb-col-topo">
        ${travado ? '' : `<button type="button" class="kb-alca" data-foco="h:${id}" aria-label="${T('Mover coluna {nome}. Arraste ou use as setas esquerda e direita', { nome: nomeTxt })}" title="${T('Arraste ou use as setas')}">${ALCA}</button>`}
        <i class="kb-ponto" aria-hidden="true"></i>
        ${titulo}
        <span class="kb-n">${its.length}</span>
        <span class="kb-col-acoes">
          ${c.concluida ? '' : `<button type="button" class="kb-ib" data-acao="novo" data-col="${id}" data-foco="a:${id}" aria-label="${T('Novo cartão em {nome}', { nome: nomeTxt })}" title="${T('Novo cartão em {nome}', { nome: nomeTxt })}">${icone('plus')}</button>`}
          <span class="kb-menu-box">
            <button type="button" class="kb-ib" data-acao="menu" data-col="${id}" data-foco="m:${id}" aria-haspopup="menu" aria-expanded="${aberto}" aria-label="${T('Opções da coluna {nome}', { nome: nomeTxt })}" title="${T('Opções da coluna {nome}', { nome: nomeTxt })}">${MAIS}</button>
            ${menu}
          </span>
        </span>
      </header>
      ${confirma}
      <div class="kb-lista" data-col="${id}" role="group" aria-label="${nome}">${its.length ? its.map(x => cartao(j, x, recentes.has(x.id))).join('') : `<div class="kb-vazio"><p>${T('Nenhum cartão')}</p>${c.concluida ? '' : `<button type="button" class="link" data-acao="novo" data-col="${id}">${T('Adicionar cartão')}</button>`}</div>`}</div>
    </section>`;
  }

  function desenhar() {
    const ctx = atual;
    const { raiz, conteudo, janelaId } = ctx;
    const j = App.janela(janelaId);
    if (!j) return;
    const st = ui(janelaId);
    const ids = new Set(j.colunas.map(c => c.id));
    if (st.menu && !ids.has(st.menu)) st.menu = null;
    if (st.renomeando && !ids.has(st.renomeando)) st.renomeando = null;
    if (st.remover && (!ids.has(st.remover) || j.colunas.length < 2)) st.remover = null;

    const q = norm(App.busca);
    const todos = cartoesDa(j);
    const porCol = new Map(j.colunas.map(c => [c.id, []]));
    const totais = new Map(j.colunas.map(c => [c.id, 0]));
    todos.forEach(x => {
      const c = colDe(j, x);
      totais.set(c, totais.get(c) + 1);
      if (casa(j, x, q)) porCol.get(c).push(x);
    });

    const proj = ehProjetos(j);
    const feitosAgora = new Set(proj ? [] : todos.filter(x => x.feito).map(x => x.id));
    const recentes = new Set(ctx.feitos && !reduzMovimento() ? [...feitosAgora].filter(id => !ctx.feitos.has(id)) : []);
    ctx.feitos = feitosAgora;
    const quadro0 = conteudo.querySelector('.kb-quadro');
    const esq = quadro0 ? quadro0.scrollLeft : 0;
    const topos = {};
    conteudo.querySelectorAll('.kb-lista').forEach(l => { topos[l.dataset.col] = l.scrollTop; });
    const foco = document.activeElement && conteudo.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    // Nome de coluna em edição: o texto digitado, o foco e a seleção sobrevivem a um redesenho de fora (sincronização, lembrete).
    const campo0 = conteudo.querySelector('.kb-renome');
    const digitado = campo0 ? { col: campo0.dataset.col, valor: campo0.value, ini: campo0.selectionStart, fim: campo0.selectionEnd, focado: document.activeElement === campo0 } : null;

    conteudo.innerHTML = `
      <div class="cabeca cabeca-col">
        <div class="cabeca-linha">
          <div class="cabeca-txt">
            <div class="titulo-linha">
              <h1 class="titulo-pagina">${esc(App.u.nomeJanela(j))}</h1>
              <div class="alterna so-icone" role="group" aria-label="${T('Visão')}">
                <a href="#/janela/${encodeURIComponent(j.id)}" data-visao="lista" aria-label="${proj ? T('Grade') : T('Lista')}" title="${proj ? T('Grade') : T('Lista')}">${icone(proj ? 'grade' : 'lista')}</a>
                <a href="#/janela/${encodeURIComponent(j.id)}/kanban" data-visao="kanban" aria-current="page" aria-label="${T('Kanban')}" title="${T('Kanban')}">${icone('kanban')}</a>
              </div>
            </div>
            <p class="subtitulo">${todos.length === 1 ? T('1 cartão') : T('{n} cartões', { n: todos.length })}</p>
          </div>
          <div class="cabeca-ctl">
            ${App.travas.html()}
            <button type="button" class="botao-icone" data-acao="editar-janela" aria-label="${T('Editar janela')}" title="${T('Editar janela')}">${icone('ajustes')}</button>
          </div>
        </div>
      </div>
      <div class="kb-quadro" role="group" aria-label="${T('Quadro')}">
        ${j.colunas.map((c, n) => colunaHtml(j, c, n, st, ordenados(j, porCol.get(c.id)), totais.get(c.id), recentes)).join('')}
        <div class="kb-nova"><button type="button" class="kb-nova-btn" data-acao="nova-col" data-foco="n:">${icone('plus')}<span>${T('Nova coluna')}</span></button></div>
      </div>`;

    raiz.classList.toggle('trava-cards', App.travas.cards());
    raiz.classList.toggle('trava-layout', App.travas.layout());
    const dica = raiz.querySelector('#kb-dica');
    if (dica) dica.textContent = App.travas.cards() ? '' : App.t('Alt + setas movem o cartão entre colunas e dentro da coluna. Enter abre.');
    const quadro = conteudo.querySelector('.kb-quadro');
    quadro.scrollLeft = esq;
    conteudo.querySelectorAll('.kb-lista').forEach(l => { l.scrollTop = topos[l.dataset.col] || 0; });
    if (st.rolarPara) {
      const col = quadro.querySelector(`.kb-col[data-col="${CSS.escape(st.rolarPara)}"]`);
      st.rolarPara = null;
      if (col) { const x = col.offsetLeft + col.offsetWidth - quadro.clientWidth + 24; if (x > quadro.scrollLeft) quadro.scrollLeft = x; }
    }

    const achar = chave => chave ? conteudo.querySelector(`[data-foco="${CSS.escape(chave)}"]`) : null;
    if (st.renomeando) {
      const campo = conteudo.querySelector('.kb-renome');
      if (campo && digitado && digitado.col === st.renomeando) {
        campo.value = digitado.valor;
        if (digitado.focado) {
          campo.focus({ preventScroll: true });
          try { campo.setSelectionRange(digitado.ini, digitado.fim); } catch (err) { /* sem seleção */ }
        }
      } else if (campo) { campo.focus({ preventScroll: true }); campo.select(); }
    } else {
      const alvo = achar(st.focoApos) || achar(foco);
      st.focoApos = null;
      if (alvo) {
        alvo.focus({ preventScroll: true });
        if (ctx.mostrarFoco) alvo.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    ctx.mostrarFoco = false;
  }

  // ---------- Teclado: Alt + setas ----------
  function moverTeclado(card, tecla) {
    if (App.travas.cards()) return;
    const ctx = atual, j = App.janela(ctx.janelaId), id = card.dataset.id;
    const x = cartoesDa(j).find(i => i.id === id);
    if (!x) return;
    const origem = colDe(j, x), ci = j.colunas.findIndex(c => c.id === origem);
    const semEle = col => visiveis(j, col).map(i => i.id).filter(i => i !== id);
    const naOrigem = visiveis(j, origem).map(i => i.id), pos = naOrigem.indexOf(id);
    let destino = origem, ids, idx;
    if (tecla === 'ArrowLeft' || tecla === 'ArrowRight') {
      const c = j.colunas[ci + (tecla === 'ArrowLeft' ? -1 : 1)];
      if (!c) return;
      destino = c.id;
      ids = semEle(destino);
      idx = Math.min(Math.max(pos, 0), ids.length);
    } else {
      const np = pos + (tecla === 'ArrowUp' ? -1 : 1);
      if (pos < 0 || np < 0 || np >= naOrigem.length) return;
      ids = semEle(origem);
      idx = np;
    }
    ctx.mostrarFoco = true;
    escrever(() => colocar(j, id, destino, ids, idx));
    desenhar();
    anunciar(textoMovido(j, id, destino, idx, ids.length + 1));
  }

  // ---------- Arrastar (mouse, caneta e toque) ----------
  // O cartão vira fixed e segue o ponteiro; no lugar dele fica um marcador suave. Os outros deslizam (FLIP) para abrir espaço.
  // Nada é gravado até soltar.
  function iniciarArraste(ev) {
    const ctx = atual, card = ev.target.closest('.kb-cartao');
    if (!card || App.travas.cards() || ctx.arraste || ctx.pendente || !ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const quadro = ctx.conteudo.querySelector('.kb-quadro');
    if (!quadro) return;
    const toque = ev.pointerType === 'touch', reduz = reduzMovimento();
    const d = { card, id: card.dataset.id, pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, timer: 0, raf: 0, ativo: false, fantasma: null, col: null };
    ctx.pendente = true;

    const proximo = el => {
      let n = el.nextElementSibling;
      while (n && (n === card || n.classList.contains('kb-vazio'))) n = n.nextElementSibling;
      return n;
    };
    const destacar = (col, lista) => {
      if (d.col !== col) { if (d.col) d.col.classList.remove('alvo'); col.classList.add('alvo'); d.col = col; }
      quadro.querySelectorAll('.tem-fantasma').forEach(l => { if (l !== lista) l.classList.remove('tem-fantasma'); });
      lista.classList.add('tem-fantasma');
    };

    // Escolhe a coluna pela posição horizontal e o índice pela vertical; move o marcador se mudou.
    const alvo = () => {
      let col = null, melhor = Infinity;
      quadro.querySelectorAll('.kb-col').forEach(c => {
        const r = c.getBoundingClientRect();
        const dx = d.x < r.left ? r.left - d.x : d.x > r.right ? d.x - r.right : 0;
        if (dx < melhor) { melhor = dx; col = c; }
      });
      if (!col) return;
      const lista = col.querySelector('.kb-lista'), fant = d.fantasma;
      const ly = d.y - lista.getBoundingClientRect().top + lista.scrollTop;
      const nela = fant.parentElement === lista;
      const outros = [...lista.querySelectorAll(':scope > .kb-cartao')].filter(c => c !== card);
      let k = 0;
      outros.forEach(c => {
        let topo = c.offsetTop; // layout natural, sem os transforms da animação
        if (nela && (fant.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)) topo -= fant.offsetHeight + MARGEM;
        if (topo + c.offsetHeight / 2 < ly) k++;
      });
      const ref = outros[k] || null;
      destacar(col, lista);
      if (nela && proximo(fant) === ref) return;
      const cruza = !nela;
      const antes = new Map();
      if (!reduz) {
        new Set([lista, fant.parentElement]).forEach(l => l.querySelectorAll(':scope > .kb-cartao, :scope > .kb-fantasma').forEach(c => {
          if (c !== card && !(cruza && c === fant)) antes.set(c, c.getBoundingClientRect().top);
        }));
      }
      lista.insertBefore(fant, ref);
      if (reduz) return;
      antes.forEach((t0, c) => {
        const dy = t0 - c.getBoundingClientRect().top;
        if (Math.abs(dy) > .5) { c.style.transition = 'none'; c.style.transform = `translateY(${dy}px)`; }
      });
      void quadro.offsetWidth; // fixa o ponto de partida antes de animar até a posição natural
      antes.forEach((t0, c) => { c.style.transition = ''; c.style.transform = ''; });
    };

    const seguir = () => {
      card.style.transform = `translate(${d.x - d.offX - d.r.left}px, ${d.y - d.offY - d.r.top}px)${reduz ? '' : ' scale(1.02)'}`;
      alvo();
    };

    // Rolagem automática perto das bordas: horizontal no quadro, vertical na coluna sob o ponteiro.
    const tick = () => {
      const Z = 64, vel = p => Math.round(4 + Math.min(1, p / Z) * 16);
      const q = quadro.getBoundingClientRect();
      let mexeu = false;
      if (d.x < q.left + Z && quadro.scrollLeft > 0) { quadro.scrollLeft -= vel(q.left + Z - d.x); mexeu = true; }
      else if (d.x > q.right - Z && quadro.scrollLeft < quadro.scrollWidth - quadro.clientWidth) { quadro.scrollLeft += vel(d.x - (q.right - Z)); mexeu = true; }
      const lista = d.fantasma.parentElement, lr = lista.getBoundingClientRect();
      if (d.y < lr.top + Z && lista.scrollTop > 0) { lista.scrollTop -= vel(lr.top + Z - d.y); mexeu = true; }
      else if (d.y > lr.bottom - Z && lista.scrollTop < lista.scrollHeight - lista.clientHeight) { lista.scrollTop += vel(d.y - (lr.bottom - Z)); mexeu = true; }
      if (mexeu) alvo();
      d.raf = requestAnimationFrame(tick);
    };

    const ativar = () => {
      if (!ctx.pendente || d.ativo) return;
      if (!card.isConnected) { desligar(); return; } // a tela foi refeita durante o toque longo: este cartão já não existe
      d.ativo = true;
      const r = d.r = card.getBoundingClientRect();
      d.offX = d.x - r.left;
      d.offY = d.y - r.top;
      d.lista0 = card.parentElement;
      d.col0 = card.closest('.kb-col').dataset.col;
      d.idx0 = [...d.lista0.querySelectorAll(':scope > .kb-cartao')].indexOf(card);
      d.fantasma = document.createElement('div');
      d.fantasma.className = 'kb-fantasma';
      d.fantasma.setAttribute('aria-hidden', 'true');
      d.fantasma.style.height = r.height + 'px';
      card.parentElement.insertBefore(d.fantasma, card);
      Object.assign(card.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px' });
      card.classList.add('arrastando');
      quadro.classList.add('kb-em-arraste');
      ctx.arraste = d;
      try { card.setPointerCapture(d.pid); } catch (err) { /* sem captura */ }
      try { if (toque && navigator.vibrate) navigator.vibrate(8); } catch (err) { /* sem vibração */ }
      if (window.getSelection) window.getSelection().removeAllRanges();
      seguir();
      d.raf = requestAnimationFrame(tick);
    };

    const desligar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltou);
      window.removeEventListener('pointercancel', cancelou);
      document.removeEventListener('keydown', tecla, true);
      clearTimeout(d.timer);
      cancelAnimationFrame(d.raf);
      ctx.pendente = false;
    };

    const abortar = () => {
      desligar();
      ctx.arraste = null;
      if (atual === ctx && ctx.raiz.isConnected) desenhar();
    };

    const finalizar = () => {
      desligar();
      const j = App.janela(ctx.janelaId);
      if (!j) { ctx.arraste = null; return; }
      const lista = d.fantasma.parentElement, col = lista.dataset.col;
      const vis = [];
      let idx = 0;
      [...lista.children].forEach(c => {
        if (c === d.fantasma) idx = vis.length;
        else if (c !== card && c.classList.contains('kb-cartao')) vis.push(c.dataset.id);
      });
      escrever(() => colocar(j, d.id, col, vis, idx));
      const moveu = col !== d.col0 || idx !== d.idx0;
      // Solta: o cartão desliza até o marcador e só então a tela é refeita.
      const fr = d.fantasma.getBoundingClientRect();
      card.classList.add('solta');
      card.style.transform = `translate(${fr.left - d.r.left}px, ${fr.top - d.r.top}px)`;
      ctx.semClique = true;
      setTimeout(() => { ctx.semClique = false; }, 300);
      const fim = () => {
        ctx.arraste = null;
        if (atual === ctx && ctx.raiz.isConnected) {
          desenhar();
          if (moveu) anunciar(textoMovido(j, d.id, col, idx, vis.length + 1));
        }
      };
      if (reduz) fim(); else setTimeout(fim, 200);
    };

    function mover(e) {
      if (e.pointerId !== d.pid) return;
      d.x = e.clientX;
      d.y = e.clientY;
      if (d.ativo) return seguir();
      const dist = Math.hypot(d.x - d.x0, d.y - d.y0);
      if (toque) { if (dist > 8) desligar(); } // o dedo andou antes do toque longo: é rolagem
      else if (dist > 5) ativar();
    }
    function soltou(e) {
      if (e.pointerId !== d.pid) return;
      if (!d.ativo) return desligar();
      if (!ctx.raiz.isConnected) { desligar(); ctx.arraste = null; return; }
      finalizar();
    }
    function cancelou(e) {
      if (e.pointerId !== d.pid) return;
      if (d.ativo) abortar(); else desligar();
    }
    function tecla(e) {
      if (e.key !== 'Escape' || !d.ativo) return;
      e.preventDefault();
      e.stopPropagation();
      abortar();
    }

    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltou);
    window.addEventListener('pointercancel', cancelou);
    document.addEventListener('keydown', tecla, true);
    if (toque) d.timer = setTimeout(ativar, 260);
  }

  // ---------- Arrastar coluna (mouse, caneta e toque) ----------
  // Mesma sensação do cartão: a coluna vira fixed e segue o ponteiro, um marcador guarda o lugar e as vizinhas deslizam (FLIP).
  // Pega-se pelo cabeçalho (fora dos botões e do campo de nome). Nada é gravado até soltar.
  function iniciarArrasteColuna(ev) {
    const ctx = atual, topo = ev.target.closest('.kb-col-topo');
    if (!topo || App.travas.layout() || ctx.arraste || ctx.pendente || !ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    if (ev.target.closest('button:not(.kb-alca), input, select, .kb-menu')) return;
    const quadro = ctx.conteudo.querySelector('.kb-quadro'), col = topo.closest('.kb-col');
    if (!quadro || !col) return;
    const toque = ev.pointerType === 'touch', reduz = reduzMovimento();
    const d = { col, id: col.dataset.col, pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, timer: 0, raf: 0, ativo: false, fantasma: null };
    ctx.pendente = true;
    let outros = []; // as colunas que ficam, com o centro que teriam sem a arrastada

    const proximo = el => {
      let n = el.nextElementSibling;
      while (n && n === col) n = n.nextElementSibling;
      return n;
    };

    // Escolhe o lugar pela posição horizontal do ponteiro; move o marcador se mudou.
    const alvo = () => {
      const q = quadro.getBoundingClientRect(), fant = d.fantasma;
      const px = d.x - q.left - quadro.clientLeft + quadro.scrollLeft;
      const k = outros.filter(o => o.centro < px).length;
      const ref = k < outros.length ? outros[k].el : quadro.querySelector('.kb-nova');
      if (proximo(fant) === ref) return;
      const antes = new Map();
      if (!reduz) [...quadro.children].forEach(c => { if (c !== col) antes.set(c, c.getBoundingClientRect().left); });
      quadro.insertBefore(fant, ref);
      if (reduz) return;
      antes.forEach((x0, c) => {
        const dx = x0 - c.getBoundingClientRect().left;
        if (Math.abs(dx) > .5) { c.style.transition = 'none'; c.style.transform = `translateX(${dx}px)`; }
      });
      void quadro.offsetWidth; // fixa o ponto de partida antes de animar até a posição natural
      antes.forEach((x0, c) => { c.style.transition = ''; c.style.transform = ''; });
    };

    const seguir = () => {
      col.style.transform = `translate(${d.x - d.offX - d.r.left}px, ${d.y - d.offY - d.r.top}px)${reduz ? '' : ' scale(1.02)'}`;
      alvo();
    };

    // Rolagem automática do quadro perto das bordas.
    const tick = () => {
      const Z = 64, vel = p => Math.round(4 + Math.min(1, p / Z) * 16);
      const q = quadro.getBoundingClientRect();
      let mexeu = false;
      if (d.x < q.left + Z && quadro.scrollLeft > 0) { quadro.scrollLeft -= vel(q.left + Z - d.x); mexeu = true; }
      else if (d.x > q.right - Z && quadro.scrollLeft < quadro.scrollWidth - quadro.clientWidth) { quadro.scrollLeft += vel(d.x - (q.right - Z)); mexeu = true; }
      if (mexeu) alvo();
      d.raf = requestAnimationFrame(tick);
    };

    const ativar = () => {
      if (!ctx.pendente || d.ativo) return;
      if (!col.isConnected) { desligar(); return; }
      d.ativo = true;
      const r = d.r = col.getBoundingClientRect();
      d.offX = d.x - r.left;
      d.offY = d.y - r.top;
      const gap = parseFloat(getComputedStyle(quadro).columnGap) || 0, passo = col.offsetWidth + gap;
      outros = [...quadro.querySelectorAll(':scope > .kb-col')].filter(c => c !== col).map(el => ({
        el, centro: el.offsetLeft + el.offsetWidth / 2 - (col.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING ? passo : 0)
      }));
      d.fantasma = document.createElement('div');
      d.fantasma.className = 'kb-col-fantasma';
      d.fantasma.setAttribute('aria-hidden', 'true');
      d.fantasma.style.flex = `0 0 ${r.width}px`;
      quadro.insertBefore(d.fantasma, col);
      Object.assign(col.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      col.classList.add('arrastando');
      quadro.classList.add('kb-em-arraste', 'kb-em-arraste-col');
      ctx.arraste = d;
      try { col.setPointerCapture(d.pid); } catch (err) { /* sem captura */ }
      try { if (toque && navigator.vibrate) navigator.vibrate(8); } catch (err) { /* sem vibração */ }
      if (window.getSelection) window.getSelection().removeAllRanges();
      seguir();
      d.raf = requestAnimationFrame(tick);
    };

    const desligar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltou);
      window.removeEventListener('pointercancel', cancelou);
      document.removeEventListener('keydown', tecla, true);
      clearTimeout(d.timer);
      cancelAnimationFrame(d.raf);
      ctx.pendente = false;
    };

    const abortar = () => {
      desligar();
      ctx.arraste = null;
      if (atual === ctx && ctx.raiz.isConnected) desenhar();
    };

    const finalizar = () => {
      desligar();
      const j = App.janela(ctx.janelaId);
      if (!j) { ctx.arraste = null; return; }
      const ordem = [...quadro.children].filter(c => c !== col && (c === d.fantasma || c.classList.contains('kb-col'))).map(c => c === d.fantasma ? d.id : c.dataset.col);
      const novo = ordem.map(id => j.colunas.find(c => c.id === id)).filter(Boolean);
      const moveu = novo.length === j.colunas.length && ordem.some((id, n) => id !== j.colunas[n].id);
      if (moveu) escrever(() => salvarColunas(j, novo));
      // Solta: a coluna desliza até o marcador e só então a tela é refeita.
      const fr = d.fantasma.getBoundingClientRect();
      col.classList.add('solta');
      col.style.transform = `translate(${fr.left - d.r.left}px, ${fr.top - d.r.top}px)`;
      ctx.semClique = true;
      setTimeout(() => { ctx.semClique = false; }, 300);
      const fim = () => {
        ctx.arraste = null;
        if (atual === ctx && ctx.raiz.isConnected) {
          desenhar();
          const c = j.colunas.find(k => k.id === d.id);
          if (moveu && c) anunciar(App.t('Coluna {nome} movida: posição {pos} de {total}', { nome: nomeCol(j, c), pos: ordem.indexOf(d.id) + 1, total: ordem.length }));
        }
      };
      if (reduz) fim(); else setTimeout(fim, 200);
    };

    function mover(e) {
      if (e.pointerId !== d.pid) return;
      d.x = e.clientX;
      d.y = e.clientY;
      if (d.ativo) return seguir();
      const dist = Math.hypot(d.x - d.x0, d.y - d.y0);
      if (toque) { if (dist > 8) desligar(); } // o dedo andou antes do toque longo: é rolagem
      else if (dist > 5) ativar();
    }
    function soltou(e) {
      if (e.pointerId !== d.pid) return;
      if (!d.ativo) return desligar();
      if (!ctx.raiz.isConnected) { desligar(); ctx.arraste = null; return; }
      finalizar();
    }
    function cancelou(e) {
      if (e.pointerId !== d.pid) return;
      if (d.ativo) abortar(); else desligar();
    }
    function tecla(e) {
      if (e.key !== 'Escape' || !d.ativo) return;
      e.preventDefault();
      e.stopPropagation();
      abortar();
    }

    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltou);
    window.addEventListener('pointercancel', cancelou);
    document.addEventListener('keydown', tecla, true);
    if (toque) d.timer = setTimeout(ativar, 260);
  }

  // ---------- Eventos ----------
  function clicar(ev) {
    const ctx = atual, j = App.janela(ctx.janelaId);
    if (!j) return;
    const vis = ev.target.closest('[data-visao]');
    if (vis) return lembrar(vis.dataset.visao);
    if (ctx.semClique) return; // o clique que sobra de um arraste não abre o cartão
    const st = ui(j.id);
    const el = ev.target.closest('[data-acao]');
    if (el) {
      const acao = el.dataset.acao, col = el.dataset.col;
      if (acao === 'editar-janela') return App.abrirJanela(j);
      if (acao === 'nova-col') return criarColuna(j);
      if (acao === 'novo') {
        if (ehProjetos(j)) return App.abrirProjeto(null);
        return App.abrirItem(null, { janelaId: j.id, noLista: false, noKanban: true, coluna: col });
      }
      if (acao === 'menu') {
        ev.kbMenu = true;
        st.menu = st.menu === col ? null : col;
        st.focoApos = st.menu ? 'i:renomear' : 'm:' + col;
        return desenhar();
      }
      if (acao === 'renomear') { st.menu = null; st.renomeando = col; return desenhar(); }
      if (acao === 'esq' || acao === 'dir') { st.menu = null; st.focoApos = 'm:' + col; return moverColuna(j, col, acao === 'esq' ? -1 : 1); }
      if (acao === 'remover') {
        st.menu = null;
        if (j.colunas.length < 2 || j.colunas.some(c => c.id === col && ultimaConcluida(j, c))) return desenhar();
        if (!cartoesDa(j).some(x => colDe(j, x) === col)) return removerColuna(j, col, null);
        st.remover = col;
        st.destino = null;
        st.focoApos = 'c:dest';
        return desenhar();
      }
      if (acao === 'remover-nao') { st.remover = null; st.focoApos = 'm:' + col; return desenhar(); }
      if (acao === 'remover-sim') {
        const sel = el.closest('.kb-confirma').querySelector('select');
        st.remover = null;
        return removerColuna(j, col, sel ? sel.value : null);
      }
      return;
    }
    const card = ev.target.closest('.kb-cartao');
    if (!card) return;
    if (ehProjetos(j)) {
      const p = App.estado.projetos.find(x => x.id === card.dataset.id);
      if (p) App.detalheProjeto(p);
    } else {
      const item = App.estado.itens.find(x => x.id === card.dataset.id);
      if (item) App.abrirItem(item);
    }
  }

  function teclar(ev) {
    const ctx = atual, st = ui(ctx.janelaId);
    const t = ev.target;
    if (t.classList && t.classList.contains('kb-cartao')) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); return t.click(); }
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && /^Arrow(Left|Right|Up|Down)$/.test(ev.key)) {
        ev.preventDefault();
        return moverTeclado(t, ev.key);
      }
      return;
    }
    if (t.classList && t.classList.contains('kb-alca')) { // alça da coluna: setas esquerda e direita movem a coluna
      if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
        ev.preventDefault();
        const j = App.janela(ctx.janelaId), id = t.closest('.kb-col').dataset.col;
        st.focoApos = 'h:' + id;
        if (j) moverColuna(j, id, ev.key === 'ArrowLeft' ? -1 : 1);
      }
      return;
    }
    if (t.classList && t.classList.contains('kb-renome')) {
      if (ev.key === 'Enter') { ev.preventDefault(); return fecharRenome(t, true); }
      if (ev.key === 'Escape') { ev.preventDefault(); return fecharRenome(t, false); }
      return;
    }
    if (ev.key === 'Escape' && st.menu) {
      ev.preventDefault();
      st.focoApos = 'm:' + st.menu;
      st.menu = null;
      return desenhar();
    }
    if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && t.matches && t.matches('.kb-menu [role=menuitem]')) {
      ev.preventDefault();
      const it = [...t.parentElement.querySelectorAll('[role=menuitem]:not(:disabled)')];
      it[(it.indexOf(t) + (ev.key === 'ArrowDown' ? 1 : it.length - 1)) % it.length].focus();
    }
  }

  // Renomear: Enter ou perder o foco salva; Escape descarta. Nome vazio mantém o anterior.
  function fecharRenome(input, salvar) {
    const ctx = atual, j = App.janela(ctx.janelaId), st = ui(ctx.janelaId), id = input.dataset.col;
    if (!j || st.renomeando !== id) return;
    st.renomeando = null;
    st.focoApos = 'm:' + id;
    const nome = input.value.trim(), c = j.colunas.find(k => k.id === id);
    if (salvar && nome && c && nome !== nomeCol(j, c)) renomearColuna(j, id, nome);
    else desenhar();
  }

  document.addEventListener('click', ev => {
    if (ev.kbMenu || !atual || !atual.raiz.isConnected) return;
    const st = ui(atual.janelaId);
    if (st.menu) { st.menu = null; desenhar(); }
  });

  App.registrarVisao('kanban', {
    titulo: 'Kanban',
    render(el, params) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-kanban';
      raiz.innerHTML = '<div class="kb-conteudo"></div><p class="visually-hidden" id="kb-dica"></p><div class="visually-hidden" role="status" aria-live="polite"></div>';
      raiz.querySelector('#kb-dica').textContent = App.t('Alt + setas movem o cartão entre colunas e dentro da coluna. Enter abre.');
      el.append(raiz);
      const ctx = atual = { raiz, conteudo: raiz.firstElementChild, aviso: raiz.lastElementChild, janelaId: params.janelaId,
        reordenando: false, arraste: null, pendente: false, semClique: false, mostrarFoco: false };
      raiz.addEventListener('click', clicar);
      raiz.addEventListener('pointerdown', iniciarArraste);
      raiz.addEventListener('pointerdown', iniciarArrasteColuna);
      raiz.addEventListener('keydown', teclar);
      raiz.addEventListener('focusout', ev => { if (ev.target.classList && ev.target.classList.contains('kb-renome')) fecharRenome(ev.target, true); });
      raiz.addEventListener('change', ev => { if (ev.target.matches('[data-dest]')) ui(ctx.janelaId).destino = ev.target.value; });
      raiz.addEventListener('contextmenu', ev => { if ((ctx.pendente || ctx.arraste) && ev.target.closest('.kb-cartao, .kb-col-topo')) ev.preventDefault(); });
      // depois do toque longo, o dedo arrasta o cartão em vez de rolar a página
      raiz.addEventListener('touchmove', ev => { if (ctx.arraste && ev.cancelable) ev.preventDefault(); }, { passive: false });
      desenhar();
    }
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected && !atual.reordenando && !atual.arraste && !atual.pendente) desenhar(); });
})();
