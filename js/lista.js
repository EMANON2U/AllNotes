(function () {
  'use strict';
  const { esc, icone, dias, hoje, faixa, cv, norm, pl, T, reduzMovimento, alfa, pesoPrioridade: peso, CHECK } = App.u;

  Object.assign(App.I18N.en, {
    'Crie a primeira tarefa para ver o seu dia aqui.': 'Create your first task to see your day here.',
    'Mover {titulo}. Arraste ou use Alt com as setas para cima e para baixo': 'Move {titulo}. Drag or use Alt with the up and down arrow keys',
    '{a} de {b} subtarefas': '{a} of {b} subtasks', 'Movida para amanhã': 'Moved to tomorrow',
    '{titulo} movido: posição {pos} de {total}': '{titulo} moved: position {pos} of {total}'
  });

  const ORDEM_GRUPOS = ['Atrasadas', 'Hoje', 'Amanhã', 'Próximos 7 dias', 'Mais tarde', 'Sem data', 'Concluídas'];
  const ALCA = icone('alca');
  const ORDENAR = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 16V4M3.5 7l3-3 3 3M13.5 4v12M10.5 13l3 3 3-3"/></svg>';
  const TEMPO_FEITO = 520;
  const MOVEIS = '.grupo-lista, li.tarefa';
  const FILTROS = [
    { id: 'todas', nome: 'Todas', f: () => true },
    { id: 'hoje', nome: 'Hoje', f: i => !i.feito && i.data && dias(i.data) === 0 },
    { id: 'atrasadas', nome: 'Atrasadas', f: i => !i.feito && i.data && dias(i.data) < 0 },
    { id: 'agendadas', nome: 'Agendadas', f: i => !i.feito && !!i.data },
    { id: 'semdata', nome: 'Sem data', f: i => !i.feito && !i.data },
    { id: 'feitas', nome: 'Concluídas', f: i => i.feito }
  ];
  App.migalhas = function (j, nomeVisao) {
    const nome = esc(App.u.nomeJanela(j));
    return `<nav class="migalhas" aria-label="${T('Você está em')}"><span>${nome}</span><span class="sep" aria-hidden="true">/</span><span aria-current="page">${T(nomeVisao)}</span></nav>`;
  };

  const estados = Object.create(null);
  let atual = null;
  const ui = id => estados[id] || (estados[id] = { filtro: 'todas', cat: null, sub: null, abertas: new Set(), menuSd: false });

  const ORDENS_SD = [
    { id: 'manual', nome: 'Manual', cmp: () => 0 },
    { id: 'az', nome: 'A–Z', cmp: (a, b) => alfa(a.titulo, b.titulo) },
    { id: 'za', nome: 'Z–A', cmp: (a, b) => alfa(b.titulo, a.titulo) },
    { id: 'adicao', nome: 'Data de adição', cmp: (a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || '') },
    { id: 'modificacao', nome: 'Data de modificação', cmp: (a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || '') },
    { id: 'prioridade', nome: 'Prioridade', cmp: (a, b) => peso(a.prioridade) - peso(b.prioridade) }
  ];
  const ordemSd = j => ORDENS_SD.find(o => o.id === j.ordemSemData) || ORDENS_SD[0];
  const ordenarSd = (its, j) => {
    const o = ordemSd(j);
    return its.slice().sort((a, b) => o.cmp(a, b) || (a.ordemLista - b.ordemLista));
  };
  function menuOrdem(st, j) {
    const o = ordemSd(j);
    const nome = T('Ordem: {nome}', { nome: App.t(o.nome) });
    return `<span class="menu-ord">
      <button type="button" class="ord-botao" data-acao="ord-menu" data-foco="o:btn" aria-haspopup="menu" aria-expanded="${st.menuSd}" aria-controls="menu-ord-sd" aria-label="${nome}" title="${nome}">${ORDENAR}</button>
      <div class="menu-ord-lista${st.focarMenu ? ' abre-menu' : ''}" id="menu-ord-sd" role="menu" aria-label="${T('Ordenar Sem data')}"${st.menuSd ? '' : ' hidden'}><span class="menu-ord-cab" role="presentation">${T('Ordenar Sem data')}</span>${ORDENS_SD.map(x =>
        `<button type="button" role="menuitemradio" aria-checked="${x.id === o.id}" data-acao="ord-sd" data-ord="${x.id}" data-foco="o:${x.id}" tabindex="${x.id === o.id ? 0 : -1}"><span class="ck">${x.id === o.id ? icone('check') : ''}</span>${T(x.nome)}</button>`).join('')}</div>
    </span>`;
  }

  App.opcNovo = janelaId => {
    const st = ui(janelaId);
    return { janelaId, data: st.filtro === 'hoje' ? hoje() : null, categoria: st.cat, subcategoria: st.sub, noLista: true, noKanban: false };
  };

  const temValor = i => i.valorMin != null || i.valorMax != null;
  function grupoData(i) {
    if (i.feito) return 'Concluídas';
    if (!i.data) return 'Sem data';
    const d = dias(i.data);
    if (d < 0) return 'Atrasadas';
    if (d === 0) return 'Hoje';
    if (d === 1) return 'Amanhã';
    return d <= 7 ? 'Próximos 7 dias' : 'Mais tarde';
  }
  function ordenar(a, b) {
    if (a.feito !== b.feito) return a.feito ? 1 : -1;
    const porData = App.u.porData(a, b);
    if (porData) return porData;
    if (!a.data && !b.data && !a.feito && a.ordemLista !== b.ordemLista) return a.ordemLista - b.ordemLista;
    return App.u.porHoraEPrioridade(a, b);
  }

  App.compromissosAchados = {
    lista(cat, sub) {
      const q = norm(App.busca);
      if (!q || !App.modulos.ligado('calendario')) return [];
      const h = App.u.hoje(), { daVez, fim } = App.recorrencia;
      return App.itens.compromissos()
        .filter(i => norm([i.titulo, i.notas, i.categoria, i.subcategoria, i.local].join(' ')).includes(q) && (!cat || i.categoria === cat && (!sub || i.subcategoria === sub)))
        .map(i => { const dia = daVez(i); return { i, dia, passou: fim(i, dia) < h }; })
        .sort((a, b) => a.passou - b.passou || (a.passou ? -1 : 1) * a.dia.localeCompare(b.dia) || (a.i.hora || '').localeCompare(b.i.hora || ''));
    },
    html: achados => (!achados.length ? '' : `<section class="achados" aria-label="${T('Compromissos')}"><h2>${T('Compromissos')}<span class="c">${achados.length}</span></h2>
      <ul>${achados.map(({ i, dia }) => `<li><button type="button" class="achado" data-id="${esc(i.id)}" data-foco="q:${esc(i.id)}" style="--f:${esc(App.calendario.fundoDe(i))}">
        <span class="achado-tit"><span class="visually-hidden">${T('Compromisso')}: </span>${App.u.marcar(i.titulo, App.busca)}</span><span class="achado-q">${esc([...App.recorrencia.quando(i, dia), i.recorrencia && App.u.repeticao(i.recorrencia)].filter(Boolean).join(' · '))}</span></button></li>`).join('')}</ul></section>`)
  };
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('.achado');
    const it = b && App.itens.achar(b.dataset.id);
    if (it) App.abrirItem(it);
  });

  function linha(i, j, aberta, ordenavel) {
    const e = App.estado;
    const subs = i.subtarefas || [];
    let quando = '';
    const rotulo = App.u.rotuloQuando(i, i.data && !i.feito ? i.lembrete : null);
    if (rotulo) {
      quando = `<span class="quando ${App.u.classeQuando(i)}">${esc(rotulo)}</span>`;
    }
    const prazo = App.u.etiquetaPrazo(i);
    const cat = i.categoria && App.u.tem(e.categorias, i.categoria) ? e.categorias[i.categoria] : null;
    const prio = i.prioridade === 'alta' && !i.feito ? App.u.seloPrioridade() : '';
    const catHtml = i.categoria ? `<span class="cat"><i aria-hidden="true"></i><span class="cat-nome">${esc(i.categoria)}</span></span>` : '';
    const nSubs = subs.filter(s => s.feito).length;
    const subsHtml = subs.length ? `<span class="subs-n"><span aria-hidden="true">${icone('check')}${nSubs}/${subs.length}</span><span class="visually-hidden">${T('{a} de {b} subtarefas', { a: nSubs, b: subs.length })}</span></span>` : '';
    const metaDe = () => {
      const proj = i.projetoId && App.modulos.ligado('projetos') && App.ativos(e.projetos).find(p => p.id === i.projetoId);
      const gastos = App.modulos.ligado('gastos');
      const col = i.noKanban && j.tipo !== 'tarefas' && j.colunas.find(c => c.id === i.coluna);
      const meta = [];
      if (i.subcategoria) meta.push(`<span>${esc(i.subcategoria)}</span>`);
      if (gastos && temValor(i)) meta.push(`<span>${faixa(i.valorMin, i.valorMax)}</span>`);
      if (gastos && i.pago) meta.push(`<span>${T('Pago')}${i.valorPago != null ? ' ' + App.u.brl(i.valorPago) : ''}</span>`);
      if (proj) meta.push(`<span>${T('Projeto: {nome}', { nome: proj.nome })}</span>`);
      if (col) meta.push(`<span>${esc(App.u.nomeColuna(j, col))}</span>`);
      if (i.recorrencia) meta.push(`<span>${esc(App.u.repeticao(i.recorrencia))}</span>`);
      return meta.join('');
    };
    const extras = aberta ? metaDe() : '';
    return `<li class="tarefa ${i.feito ? 'feita' : ''}" data-id="${esc(i.id)}"${ordenavel ? ' data-ord="1"' : ''} style="--c:${cv(cat ? cat.cor : 'gray')}">
      ${ordenavel ? `<span class="alca" data-alca role="button" tabindex="0" data-foco="a:${esc(i.id)}" aria-label="${T('Mover {titulo}. Arraste ou use Alt com as setas para cima e para baixo', { titulo: i.titulo })}" title="${T('Arraste para reordenar')}">${ALCA}</span>` : ''}
      <button type="button" class="check" data-acao="toggle" data-foco="c:${esc(i.id)}" aria-label="${T(i.feito ? 'Desmarcar' : 'Concluir')}: ${esc(i.titulo)}"><span class="check-c">${CHECK}</span></button>
      <div class="corpo">
        <div class="linha" role="button" tabindex="0" data-acao="abrir" data-foco="l:${esc(i.id)}" aria-expanded="${aberta}">
          <span class="titulo">${App.u.marcar(i.titulo, App.busca)}</span>
          ${prio || quando || prazo || subsHtml || catHtml ? `<span class="quieto">${quando}${prazo}${prio}${subsHtml}${catHtml}</span>` : ''}
        </div>
        ${aberta ? `<div class="detalhes">
          ${extras ? `<div class="meta">${extras}</div>` : ''}
          ${i.notas ? `<div class="notas md">${App.md.html(i.notas)}</div>` : ''}
          ${subs.length ? `<ul class="subs">${subs.map((s, n) => `<li><button type="button" class="${s.feito ? 'on' : ''}${atual.traco === i.id + ':' + n ? ' traca' : ''}" data-acao="sub" data-n="${n}" data-foco="s:${esc(i.id)}:${n}" aria-pressed="${!!s.feito}"><span class="mini">${CHECK}</span><span>${esc(s.t)}</span></button></li>`).join('')}</ul>` : ''}
          <div class="acoes">
            <button type="button" class="link" data-acao="editar" data-foco="e:${esc(i.id)}">${T('Editar')}</button>
            <button type="button" class="link" data-acao="amanha">${T('Mover para amanhã')}</button>
            ${App.kanbanAtivo(j) ? `<button type="button" class="link" data-acao="kanban" data-foco="b:${esc(i.id)}">${T(i.noKanban ? 'Tirar do Kanban' : 'Enviar ao Kanban')}</button>` : ''}
            <button type="button" class="link perigo" data-acao="excluir">${T('Excluir')}</button>
          </div>
        </div>` : ''}
      </div>
    </li>`;
  }

  function painelListas(todos, st) {
    const e = App.estado;
    const nomes = App.categorias.nomes().filter(n => n !== '' && atual.janelaId === 'tarefas' || todos.some(i => i.categoria === n));
    if (!nomes.length) return '';
    const itens = nomes.map(nome => {
      const cat = e.categorias[nome];
      const dela = todos.filter(i => i.categoria === nome);
      const pend = dela.filter(i => !i.feito).length;
      const pct = dela.length ? Math.round((dela.length - pend) / dela.length * 100) : 0;
      const ativa = st.cat === nome;
      let h = `<button type="button" class="lista-cat ${ativa && !st.sub ? 'on' : ''}" data-acao="cat" data-cat="${esc(nome)}" data-foco="k:${esc(nome)}" aria-pressed="${ativa && !st.sub}" style="--c:${cv(cat.cor)}">
        <span class="nome">${cat.icone ? `<span class="cat-ic">${App.u.iconeHtml(cat.icone)}</span>` : '<i></i>'}${esc(nome)}</span><span class="n">${pend}</span><span class="barra"><b style="width:${pct}%"></b></span></button>`;
      if (ativa) for (const s of [...cat.subs].sort(alfa)) {
        const n = dela.filter(i => !i.feito && i.subcategoria === s).length;
        h += `<button type="button" class="lista-cat sub ${st.sub === s ? 'on' : ''}" data-acao="cat" data-cat="${esc(nome)}" data-sub="${esc(s)}" data-foco="k:${esc(nome)}/${esc(s)}" aria-pressed="${st.sub === s}" style="--c:${cv(cat.cor)}">
          <span class="nome"><i></i>${esc(s)}</span><span class="n">${n}</span></button>`;
      }
      return h;
    }).join('');
    return `<aside class="painel" aria-label="${T('Categorias')}"><h2>${T('Categorias')}</h2><div class="lista-cats">${itens}</div></aside>`;
  }

  const POR_GRUPO = 200;
  App.lista = { mostrarTudo() {
    if (!atual || !atual.raiz.isConnected) return;
    atual.raiz.querySelectorAll('[data-acao="mais-grupo"]').forEach(b => atual.limites.set(b.dataset.grupo, Infinity));
    desenhar();
  } };
  function desenhar() {
    const { raiz, janelaId } = atual;
    const j = App.janela(janelaId);
    if (!j) return;
    const e = App.estado, st = ui(janelaId);
    if (st.cat && !App.categorias.nomes().includes(st.cat)) st.cat = st.sub = null;
    atual.busca = App.busca;
    const todos = App.itens.tarefas().filter(i => i.janelaId === j.id && (i.noLista || i.noKanban && !App.kanbanAtivo(j)));
    const q = norm(App.busca);
    const noContexto = todos
      .filter(i => !q || norm(App.u.textoItem(i).join(' ')).includes(q))
      .filter(i => !st.cat || (i.categoria === st.cat && (!st.sub || i.subcategoria === st.sub)));
    const filtro = FILTROS.find(f => f.id === st.filtro);
    const lista = noContexto.filter(filtro.f).sort(ordenar);

    const achados = j.id === 'tarefas' ? App.compromissosAchados.lista(st.cat, st.sub) : [];
    const pend = noContexto.filter(i => !i.feito);
    const feitas = noContexto.length - pend.length;
    const comValor = pend.filter(temValor);
    const partes = [App.busca ? pl(noContexto.length + achados.length, 'resultado', 'resultados') : pl(pend.length, 'pendente', 'pendentes')];
    if (feitas && !App.busca) partes.push(pl(feitas, 'concluída', 'concluídas'));
    if (comValor.length && App.modulos.ligado('gastos')) partes.push(App.t('{valor} previstos', { valor: faixa(comValor.reduce((s, i) => s + (i.valorMin ?? i.valorMax), 0), comValor.reduce((s, i) => s + (i.valorMax ?? i.valorMin), 0)) }));

    const grupos = new Map(ORDEM_GRUPOS.map(g => [g, []]));
    lista.forEach(i => grupos.get(grupoData(i)).push(i));
    let corpo = '';
    for (let [nome, its] of grupos) {
      if (!its.length) continue;
      const semData = nome === 'Sem data';
      const ordenavel = semData && ordemSd(j).id === 'manual' && !App.travas.cards();
      if (semData) its = ordenarSd(its, j);
      let acoes = '';
      if (nome === 'Concluídas') {
        acoes = st.confirmaApagar
          ? `<span class="grupo-acoes" role="group" aria-label="${T('Confirmar')}"><span class="confirma">${T('Apagar {x}?', { x: pl(its.length, 'concluída', 'concluídas') })}</span>
              <button type="button" class="link perigo" data-acao="apagar-sim">${T('Apagar')}</button>
              <button type="button" class="link" data-acao="apagar-nao" data-foco="a:nao">${T('Cancelar')}</button></span>`
          : `<span class="grupo-acoes">
              <button type="button" class="link perigo" data-acao="apagar-feitas" data-foco="a:apagar">${T('Apagar concluídas')}</button>
              <button type="button" class="link" data-acao="reabrir-todas" data-foco="a:reabrir">${T('Reabrir todas')}</button></span>`;
      }
      const teto = atual.limites.get(nome) || POR_GRUPO, resto = its.length - teto;
      corpo += `<section class="grupo-lista" data-mov="g:${esc(nome)}"><h2 ${nome === 'Atrasadas' ? 'class="atrasadas"' : ''}>${T(nome)}<span class="c">${its.length}</span>${acoes}</h2>
        <ul class="linhas"${ordenavel ? ' data-ord-lista' : ''}>${its.slice(0, teto).map(i => linha(i, j, st.abertas.has(i.id), ordenavel)).join('')}</ul>${resto > 0 ? `<div class="grupo-resto"><button type="button" class="botao" data-acao="mais-grupo" data-grupo="${esc(nome)}" data-foco="mg:${esc(nome)}">${T('Mostrar mais {n}', { n: Math.min(resto, POR_GRUPO) })}</button></div>` : ''}</section>`;
    }
    atual.feitas = grupos.get('Concluídas');
    if (!atual.feitas.length) st.confirmaApagar = false;
    if (!lista.length && !achados.length) {
      if (App.busca) {
        corpo = `<div class="vazio">${icone('search')}<p class="vazio-tit">${T('Nada encontrado para “{termo}”.', { termo: App.busca })}</p><p class="vazio-txt">${T('Confira a grafia ou busque em outra janela.')}</p><button type="button" class="botao" data-acao="limpar-busca" data-foco="v:limpar">${T('Limpar busca')}</button></div>`;
      } else if (st.filtro !== 'todas' || st.cat) {
        const onde = st.filtro !== 'todas' ? App.t(filtro.nome) : st.cat ? (st.sub || st.cat) : App.t('busca');
        corpo = `<div class="vazio"><p class="vazio-tit">${T('Nada em {onde}', { onde })}</p><button type="button" class="botao" data-acao="limpar" data-foco="v:limpar">${T('Limpar filtros')}</button></div>`;
      } else corpo = `<div class="vazio">${icone('tarefas')}<p class="vazio-tit">${T('Nenhuma tarefa ainda.')}</p><p class="vazio-txt">${T('Crie a primeira tarefa para ver o seu dia aqui.')}</p><button type="button" class="botao primario" data-acao="novo" data-foco="v:novo">${icone('plus')}${T('Nova tarefa')}</button>${j.id === 'tarefas' ? `<button type="button" class="botao" data-acao="importar" data-foco="v:importar">${T('Importar de outro app')}</button>` : ''}</div>`;
    }

    const foco = App.u.chaveFoco(raiz), comFoco = raiz.contains(document.activeElement) && document.activeElement.closest('li.tarefa');
    const viz = comFoco && vizinhosDe(comFoco, foco && foco.startsWith('c:') ? 'c' : 'l'), saiu = viz && (atual.concluida === viz.id || !lista.some(i => i.id === viz.id));
    const titulo = st.cat ? (st.sub || st.cat) : App.u.nomeJanela(j);
    raiz.style.setProperty('--c', cv(st.cat ? App.u.tem(e.categorias, st.cat) && e.categorias[st.cat].cor : j.cor));
    raiz.innerHTML = `
      <div class="cabeca cabeca-col">
        <div class="cabeca-linha">
          <div class="cabeca-txt">
            ${st.cat ? App.migalhas(j, 'Lista') : ''}
            ${st.cat ? `<p class="eyebrow">${esc(st.sub ? st.cat : App.u.nomeJanela(j))}</p>` : ''}
            <div class="titulo-linha">
              <h1 class="titulo-pagina">${esc(titulo)}</h1>
              ${App.kanbanAtivo(j) ? `<div class="alterna so-icone" role="group" aria-label="${T('Visão')}">
                <a href="${esc(App.u.rotaJanela(j))}" aria-current="page" aria-label="${T('Lista')}" title="${T('Lista')}">${icone('lista')}</a>
                <a href="${esc(App.u.rotaJanela(j, '/kanban'))}" data-visao="kanban" aria-label="${T('Kanban')}" title="${T('Kanban')}">${icone('kanban')}</a>
              </div>` : ''}
            </div>
            <p class="subtitulo">${partes.join(' · ')}</p>
          </div>
          <div class="cabeca-ctl">
            <button type="button" class="botao-icone" data-acao="editar-janela" aria-label="${T('Editar janela')}" title="${T('Editar janela')}">${icone('lapis')}</button>
          </div>
        </div>
        <div class="filtros-caixa">
          <div class="pilulas filtros-linha" role="group" aria-label="${T('Filtros')}">${FILTROS.map(f =>
            `<button type="button" class="pilula ${st.filtro === f.id ? 'on' : ''}" data-acao="filtro" data-f="${f.id}" data-foco="p:${f.id}" aria-pressed="${st.filtro === f.id}">${T(f.nome)}<span class="n">${noContexto.filter(f.f).length}</span></button>`).join('')}</div>
          ${menuOrdem(st, j)}
        </div>
      </div>
      <div class="duas-colunas">
        <div class="principal">${App.compromissosAchados.html(achados)}${corpo}</div>
        ${painelListas(q ? todos.filter(i => norm(App.u.textoItem(i).join(' ')).includes(q)) : todos, st)}
      </div>`;
    atual.concluida = atual.traco = null;
    if (saiu) focarVizinho(viz, st); else App.u.focarChave(raiz, foco);
    if (st.focarMenu) { st.focarMenu = false; const o = raiz.querySelector('[role=menuitemradio][aria-checked=true]'); if (o) o.focus(); }
    else if (st.focarBtn) { st.focarBtn = false; const b = raiz.querySelector('[data-foco="o:btn"]'); if (b) b.focus(); }
  }

  function vizinhosDe(li, tipo) {
    const ids = [...atual.raiz.querySelectorAll('li.tarefa')].map(x => x.dataset.id), n = ids.indexOf(li.dataset.id);
    return { id: li.dataset.id, tipo, ids: [...ids.slice(n + 1), ...ids.slice(0, n).reverse()] };
  }
  function focarVizinho({ tipo, ids }, st) {
    const linhas = new Map([...atual.raiz.querySelectorAll(tipo === 'c' ? 'li.tarefa:not(.feita)' : 'li.tarefa')].map(x => [x.dataset.id, x]));
    const vivo = ids.find(id => linhas.has(id));
    const alvo = vivo ? linhas.get(vivo).querySelector(`[data-foco^="${tipo}:"]`) : atual.raiz.querySelector(`[data-foco="p:${st.filtro}"]`);
    if (alvo) alvo.focus();
  }
  const animar = () => App.mov.assentar(atual.raiz, MOVEIS, desenhar, atual.busca === App.busca);

  function fecharMenu(devolverFoco) {
    const st = atual && ui(atual.janelaId);
    if (!st || !st.menuSd) return;
    st.menuSd = false;
    st.focarBtn = !!devolverFoco;
    desenhar();
  }
  document.addEventListener('click', ev => { if (!ev.ordMenu && atual && atual.raiz.isConnected) fecharMenu(false); });

  function segurar() {
    const ctx = atual;
    ctx.seguro = true;
    clearTimeout(ctx.espera);
    ctx.espera = setTimeout(() => {
      ctx.seguro = false;
      if (atual === ctx && ctx.raiz.isConnected) animar();
    }, TEMPO_FEITO);
  }
  function largar() { clearTimeout(atual.espera); atual.seguro = false; }
  function reabrir(id) {
    largar();
    App.itens.concluir(id, false);
    App.realcar(id, { rolar: false });
  }
  function marcar(li) {
    atual.concluida = li.dataset.id;
    if (reduzMovimento()) return;
    li.classList.add('feita', 'marcou');
    segurar();
  }

  const feitasVisiveis = () => (atual.feitas || []).filter(i => i.feito && !i.excluidoEm);

  function reordenar(ids) {
    const grupo = App.itens.tarefas().filter(i => i.janelaId === atual.janelaId && !i.feito && !i.data)
      .map((it, n) => ({ it, n })).sort((a, b) => ((a.it.ordemLista || 0) - (b.it.ordemLista || 0)) || (a.n - b.n)).map(p => p.it);
    const porId = new Map(grupo.map(i => [i.id, i]));
    const novos = ids.map(id => porId.get(id)).filter(Boolean), movidos = new Set(novos);
    let k = 0;
    const final = grupo.map(i => (movidos.has(i) ? novos[k++] : i));
    App.itens.atualizarLote(final.map((it, n) => ({ it, ordemLista: n + 1 })).filter(p => p.it.ordemLista !== p.ordemLista)
      .map(p => ({ id: p.it.id, patch: { ordemLista: p.ordemLista } })));
    desenhar();
  }

  const anunciar = texto => App.u.anunciar(atual && atual.aviso, texto);

  function moverLinha(li, passo) {
    if (!li || App.travas.cards() || atual.arraste) return;
    const itens = [...li.parentElement.querySelectorAll(':scope > .tarefa')];
    const i = itens.indexOf(li), n = i + passo;
    if (i < 0 || n < 0 || n >= itens.length) return;
    const ids = itens.map(x => x.dataset.id);
    [ids[i], ids[n]] = [ids[n], ids[i]];
    const it = App.itens.achar(li.dataset.id);
    reordenar(ids);
    anunciar(App.t('{titulo} movido: posição {pos} de {total}', { titulo: it ? it.titulo : '', pos: n + 1, total: itens.length }));
  }

  const linhaOrdenavel = id => (atual && atual.raiz.isConnected ? atual.raiz.querySelector(`ul[data-ord-lista] > .tarefa[data-id="${CSS.escape(id)}"]`) : null);
  App.ordemManual = {
    pode(id) {
      const li = linhaOrdenavel(id);
      return { cima: !!li && !!li.previousElementSibling, baixo: !!li && !!li.nextElementSibling };
    },
    mover(id, passo) {
      moverLinha(linhaOrdenavel(id), passo);
      App.u.focarChave(atual.raiz, 'l:' + id);
    }
  };
  App.moverParaAmanha = id => {
    const it = App.estado.itens.find(x => x.id === id && !x.excluidoEm);
    if (!it || !App.u.ehTarefa(it)) return;
    const antes = it.data || null, amanha = App.u.somarDias(hoje(), 1);
    if (antes === amanha) return;
    App.itens.atualizar(id, { data: amanha });
    App.toastDesfazer(App.t('Movida para amanhã'), () => { App.itens.atualizar(id, { data: antes }); App.realcar(id, { rolar: false }); });
  };

  function iniciarArraste(ev) {
    const alca = ev.target.closest('[data-alca]');
    const li = alca && alca.closest('.tarefa');
    const ctx = atual;
    if (!li || ctx.arraste || !ev.isPrimary || App.travas.cards() || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const ul = li.parentElement;
    ev.preventDefault();
    ctx.arraste = true;
    const itens = [...ul.querySelectorAll(':scope > .tarefa')];
    const d = itens.indexOf(li);
    const rects = itens.map(x => x.getBoundingClientRect());
    const topo0 = rects[0].top, ulTopo = ul.getBoundingClientRect().top;
    const y0 = ev.clientY, rolagem0 = window.scrollY;
    const meio = r => r.top + r.height / 2;
    const reduz = reduzMovimento();
    const fantasma = document.createElement('li');
    fantasma.className = 'ord-fantasma';
    fantasma.setAttribute('aria-hidden', 'true');
    fantasma.style.height = rects[d].height + 'px';
    ul.append(fantasma);
    try { alca.setPointerCapture(ev.pointerId); } catch (err) {}
    ul.classList.add('ord-ativo');
    li.classList.add('arrastando');
    let k = d;
    const tops = [];
    const posicionar = () => {
      const ordem = itens.filter(x => x !== li);
      ordem.splice(k, 0, li);
      let y = topo0;
      ordem.forEach(x => { const n = itens.indexOf(x); tops[n] = y; y += rects[n].height; });
      itens.forEach((x, n) => { if (x !== li) x.style.transform = `translateY(${tops[n] - rects[n].top}px)`; });
      fantasma.style.transform = `translateY(${tops[d] - ulTopo}px)`;
    };
    posicionar();
    const mover = e => {
      const min = topo0 - rects[d].top, max = rects[itens.length - 1].bottom - rects[d].bottom;
      const dy = Math.max(min, Math.min(max, e.clientY - y0 + (window.scrollY - rolagem0)));
      li.style.transform = `translateY(${dy}px)`;
      const centro = meio(rects[d]) + dy;
      const novoK = itens.filter((x, n) => x !== li && meio(rects[n]) < centro).length;
      if (novoK !== k) { k = novoK; posicionar(); }
    };
    const fim = cancelou => {
      alca.removeEventListener('pointermove', mover);
      alca.removeEventListener('pointerup', soltou);
      alca.removeEventListener('pointercancel', cancelado);
      if (cancelou) { k = d; posicionar(); }
      const ordem = itens.filter(x => x !== li);
      ordem.splice(k, 0, li);
      const ids = ordem.map(x => x.dataset.id);
      const terminar = () => {
        ctx.arraste = false;
        if (k !== d) { ctx.redesenhar = false; return reordenar(ids); }
        ul.classList.remove('ord-ativo');
        li.classList.remove('arrastando', 'ord-solta');
        itens.forEach(x => { x.style.transform = ''; });
        fantasma.remove();
        if (ctx.redesenhar && atual === ctx && ctx.raiz.isConnected) { ctx.redesenhar = false; desenhar(); }
      };
      if (reduz) return terminar();
      li.classList.add('ord-solta');
      li.style.transform = `translateY(${tops[d] - rects[d].top}px)`;
      fantasma.style.opacity = '0';
      setTimeout(terminar, 220);
    };
    const soltou = () => fim(false);
    const cancelado = () => fim(true);
    alca.addEventListener('pointermove', mover);
    alca.addEventListener('pointerup', soltou);
    alca.addEventListener('pointercancel', cancelado);
  }

  function clicar(ev) {
    const { janelaId } = atual;
    const j = App.janela(janelaId), st = ui(janelaId);
    const vis = ev.target.closest('[data-visao]');
    if (vis) return App.lembrarVisao(vis.dataset.visao);
    const el = ev.target.closest('[data-acao]');
    if (!el) return;
    const acao = el.dataset.acao;
    const li = el.closest('.tarefa');
    const item = li && App.itens.achar(li.dataset.id);
    if (acao === 'filtro') { st.filtro = el.dataset.f; return desenhar(); }
    if (acao === 'limpar-busca' || acao === 'limpar') {
      if (acao === 'limpar') { st.filtro = 'todas'; st.cat = st.sub = null; }
      App.limparBusca();
      return desenhar();
    }
    if (acao === 'cat') {
      const { cat, sub } = el.dataset;
      if (!sub && st.cat === cat && !st.sub) st.cat = st.sub = null;
      else { st.cat = cat; st.sub = sub || null; }
      return desenhar();
    }
    if (acao === 'mais-grupo') {
      const g = el.dataset.grupo, antes = atual.limites.get(g) || POR_GRUPO, n = [...atual.raiz.querySelectorAll('.grupo-lista')].indexOf(el.closest('.grupo-lista'));
      atual.limites.set(g, antes + POR_GRUPO);
      desenhar();
      const secao = atual.raiz.querySelectorAll('.grupo-lista')[n], prox = secao && secao.querySelectorAll('.tarefa .linha')[antes];
      if (prox) prox.focus({ preventScroll: true });
      return;
    }
    if (acao === 'importar') return App.importador.abrir();
    if (acao === 'novo') return App.abrirItem(null, App.opcNovo(j.id));
    if (acao === 'ord-menu') { ev.ordMenu = true; st.menuSd = !st.menuSd; st.focarMenu = st.menuSd; return desenhar(); }
    if (acao === 'ord-sd') { ev.ordMenu = true; st.menuSd = false; st.focarBtn = true; if (ORDENS_SD.some(o => o.id === el.dataset.ord)) return App.janelas.atualizar(j.id, { ordemSemData: el.dataset.ord }); return desenhar(); }
    if (acao === 'editar-janela') return App.abrirJanela(j);
    if (acao === 'apagar-feitas') { st.confirmaApagar = true; return desenhar(); }
    if (acao === 'apagar-nao') { st.confirmaApagar = false; return desenhar(); }
    if (acao === 'apagar-sim') {
      st.confirmaApagar = false;
      const ids = feitasVisiveis().map(i => i.id);
      ids.forEach(id => App.itens.excluir(id, { silencioso: true }));
      animar();
      if (ids.length) App.toastDesfazer(App.t(ids.length === 1 ? '1 concluída apagada' : '{n} concluídas apagadas', { n: ids.length }),
        () => ids.forEach(id => { App.itens.restaurar(id); App.realcar(id, { rolar: false }); }));
      return;
    }
    if (acao === 'reabrir-todas') {
      const ids = feitasVisiveis().map(i => i.id);
      App.itens.atualizarLote(ids.map(id => ({ id, patch: { feito: false } })));
      return animar();
    }
    if (!item) return;
    if (acao === 'toggle') {
      const id = item.id, concluindo = !item.feito;
      if (!concluindo) largar(); else if (li) marcar(li);
      App.itens.concluir(id, concluindo);
      if (concluindo) App.toastDesfazer(App.t('Concluída'), () => reabrir(id));
      return;
    }
    if (acao === 'abrir') { st.abertas.has(item.id) ? st.abertas.delete(item.id) : st.abertas.add(item.id); return desenhar(); }
    if (acao === 'sub') {
      const subs = item.subtarefas.map((s, n) => n === +el.dataset.n ? { ...s, feito: !s.feito } : s);
      const n = +el.dataset.n, acabou = subs.every(s => s.feito) && !item.feito;
      if (acabou && li) { el.classList.add('on'); marcar(li); }
      else if (subs[n].feito) atual.traco = item.id + ':' + n;
      App.itens.atualizar(item.id, { subtarefas: subs });
      if (acabou) {
        const id = item.id;
        App.itens.concluir(id, true);
        App.toastDesfazer(App.t('Concluída'), () => {
          reabrir(id);
          App.itens.atualizar(id, { subtarefas: item.subtarefas.map((s, k) => k === n ? { ...s, feito: false } : s) });
        });
      }
      return;
    }
    if (acao === 'editar') return App.abrirItem(item);
    if (acao === 'amanha') return App.moverParaAmanha(item.id);
    if (acao === 'kanban') return App.itens.definirLugar(item.id, 'kanban', !item.noKanban);
    if (acao === 'excluir') return App.itens.excluir(item.id);
  }

  App.registrarVisao('lista', {
    titulo: 'Lista',
    render(el, params) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-lista';
      const aviso = document.createElement('div');
      aviso.className = 'visually-hidden';
      aviso.setAttribute('role', 'status');
      aviso.setAttribute('aria-live', 'polite');
      el.append(raiz, aviso);
      atual = { raiz, aviso, janelaId: params.janelaId, limites: new Map(), arraste: false, redesenhar: false };
      raiz.addEventListener('click', clicar);
      raiz.addEventListener('pointerdown', iniciarArraste);
      raiz.addEventListener('keydown', ev => {
        if (ev.key === 'Escape' && ui(atual.janelaId).menuSd) { ev.preventDefault(); return fecharMenu(true); }
        if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && ev.target.matches('[role=menuitemradio]')) {
          ev.preventDefault();
          const it = [...ev.target.parentElement.querySelectorAll('[role=menuitemradio]')];
          it[(it.indexOf(ev.target) + (ev.key === 'ArrowDown' ? 1 : it.length - 1)) % it.length].focus();
          return;
        }
        if (ev.altKey && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') && ev.target.matches('[data-alca]')) {
          ev.preventDefault();
          return moverLinha(ev.target.closest('.tarefa'), ev.key === 'ArrowUp' ? -1 : 1);
        }
        if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.linha')) { ev.preventDefault(); ev.target.click(); }
      });
      desenhar();
    }
  });
  App.on('mudou', () => {
    if (!atual || !atual.raiz.isConnected || atual.seguro) return;
    if (atual.arraste) { atual.redesenhar = true; return; }
    animar();
  });
  App.on('dia', () => { if (atual && atual.raiz.isConnected && !atual.arraste) desenhar(); });
})();
