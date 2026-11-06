/* Visão gastos: previsto, pago e falta pagar dos itens com valor. */
(function () {
  'use strict';
  const { esc, icone, brl, faixa, cv, norm, rotuloData } = App.u;
  const t = App.t;

  const FILTROS = [
    { id: 'todos', nome: 'Todos', f: () => true },
    { id: 'apagar', nome: 'A pagar', f: i => !i.pago },
    { id: 'pagos', nome: 'Pagos', f: i => i.pago }
  ];

  let atual = null;
  let filtro = 'todos';

  const temGasto = i => i.valorMin != null || i.valorMax != null || i.valorPago != null || !!i.pago;
  const auto = i => i.valorMax ?? i.valorMin; // valor assumido ao marcar como pago
  // Faixa prevista do item ou null se não tem valor previsto (ausente não vira zero).
  const previsto = i => (i.valorMin == null && i.valorMax == null) ? null : { min: i.valorMin ?? i.valorMax, max: i.valorMax ?? i.valorMin };
  // Quanto já foi pago: só `pago` decide. Item pago conta o valorPago, ou o valor assumido se não há valor. Item não pago conta 0 (null),
  // mesmo com um valorPago guardado de antes: o valor fica no dado, mas não vira "pago".
  const pagoDe = i => (i.pago ? (i.valorPago ?? auto(i) ?? null) : null);
  // Quanto falta: item pago não deve nada; senão previsto menos o já pago. null sem previsto.
  function falta(i) {
    if (i.pago) return previsto(i) || pagoDe(i) != null ? { min: 0, max: 0 } : null;
    const p = previsto(i);
    if (!p) return null;
    const j = pagoDe(i) || 0;
    return { min: Math.max(0, p.min - j), max: Math.max(0, p.max - j) };
  }

  function somar(lista, fn) {
    let achou = false, min = 0, max = 0;
    for (const i of lista) {
      const v = fn(i);
      if (!v) continue;
      achou = true; min += v.min; max += v.max;
    }
    return achou ? { min, max } : null;
  }
  const mostrarFaixa = v => v ? faixa(v.min, v.max) : '—';
  const mostrarValor = n => n == null ? '—' : brl(n);

  function itens() {
    const q = norm(App.busca);
    return App.ativos(App.estado.itens).filter(temGasto)
      .filter(i => !q || norm([i.titulo, i.notas, i.categoria, i.subcategoria].join(' ')).includes(q));
  }
  function ordenar(a, b) {
    if (!!a.pago !== !!b.pago) return a.pago ? 1 : -1;
    if ((a.data || '9') !== (b.data || '9')) return (a.data || '9') < (b.data || '9') ? -1 : 1;
    return a.titulo.localeCompare(b.titulo, App.u.locale);
  }

  function porLista(todos) {
    const mapa = new Map();
    for (const i of todos) {
      const k = i.categoria || '';
      if (!mapa.has(k)) mapa.set(k, []);
      mapa.get(k).push(i);
    }
    const linhas = [...mapa].map(([nome, its]) => {
      const prev = somar(its, previsto), pago = somar(its, i => { const p = pagoDe(i); return p == null ? null : { min: p, max: p }; });
      return { nome, prev, pago: pago ? pago.min : null, peso: prev ? (prev.min + prev.max) / 2 : 0, n: its.length };
    }).sort((a, b) => b.peso - a.peso || (a.nome || '￿').localeCompare(b.nome || '￿', App.u.locale));
    const maior = linhas.reduce((m, l) => Math.max(m, l.peso), 0);
    return linhas.map(l => ({ ...l, pct: maior ? Math.round(l.peso / maior * 100) : 0 }));
  }

  function cartao(rotulo, valor, classe) {
    return `<div class="cartao gs-card ${classe || ''} ${valor === '—' ? 'nulo' : ''}"><div class="gs-rotulo">${esc(t(rotulo))}</div><div class="gs-valor">${esc(valor)}</div></div>`;
  }

  function linha(i) {
    const cat = i.categoria && App.u.tem(App.estado.categorias, i.categoria) ? App.estado.categorias[i.categoria] : null;
    const lista = i.categoria ? i.categoria + (i.subcategoria ? ' · ' + i.subcategoria : '') : t('Sem categoria');
    const p = previsto(i), pg = pagoDe(i);
    return `<li class="gs-linha ${i.pago ? 'paga' : ''}" data-id="${esc(i.id)}" role="button" tabindex="0" data-foco="l:${esc(i.id)}" style="--c:${cv(cat ? cat.cor : 'gray')}">
      <div class="gs-tit"><div class="gs-nome">${esc(i.titulo || t('Sem título'))}</div>
        <div class="gs-sub"><span class="gs-lista"><i></i>${esc(lista)}</span>${i.data ? `<span aria-hidden="true"> · </span><span>${esc(rotuloData(i.data))}</span>` : ''}</div></div>
      <div class="gs-val ${p ? '' : 'nulo'}"><span class="gs-r">${esc(t('Previsto'))}</span>${esc(p ? faixa(p.min, p.max) : '—')}</div>
      <div class="gs-val ${pg == null ? 'nulo' : ''}"><span class="gs-r">${esc(t('Pago'))}</span>${esc(mostrarValor(pg))}</div>
      <button type="button" class="pilula gs-btn ${i.pago ? 'on' : ''}" data-acao="pago" data-id="${esc(i.id)}" data-foco="b:${esc(i.id)}">${esc(t(i.pago ? 'Desfazer' : 'Marcar como pago'))}</button>
    </li>`;
  }

  function desenhar() {
    if (!atual) return;
    const { raiz } = atual;
    const todos = itens();
    const f = FILTROS.find(x => x.id === filtro) || FILTROS[0];
    const lista = todos.filter(f.f).sort(ordenar);

    let corpo;
    if (!todos.length) {
      corpo = `<div class="vazio">${icone('gastos')}<p class="vazio-tit">${esc(t('Sem gastos'))}</p><p class="vazio-txt">${esc(App.busca ? t('Nenhum gasto encontrado.') : t('Nenhum gasto ainda. Adicione um valor a um item para acompanhá-lo aqui.'))}</p></div>`;
    } else {
      const grupos = porLista(todos);
      corpo = `
        <div class="gs-cards">
          ${cartao('Previsto', mostrarFaixa(somar(todos, previsto)))}
          ${cartao('Pago', (() => { const v = somar(todos, i => { const p = pagoDe(i); return p == null ? null : { min: p, max: p }; }); return v ? brl(v.min) : '—'; })(), 'ok')}
          ${cartao('Falta pagar', mostrarFaixa(somar(todos, falta)), 'pend')}
        </div>
        <section class="cartao gs-bloco" aria-label="${esc(t('Por categoria'))}">
          <h2>${esc(t('Por categoria'))}</h2>
          <ul class="gs-listas">${grupos.map(g => {
            const cat = g.nome && App.u.tem(App.estado.categorias, g.nome) ? App.estado.categorias[g.nome] : null;
            return `<li style="--c:${cv(cat ? cat.cor : 'gray')}">
              <div class="gs-lh"><span class="gs-ln"><i></i>${esc(g.nome || t('Sem categoria'))}</span>
                <span class="gs-lv">${esc(mostrarFaixa(g.prev))}${g.pago != null ? `<span class="gs-lp"> · ${esc(t('pago'))} ${esc(brl(g.pago))}</span>` : ''}</span></div>
              <span class="barra" aria-hidden="true"><b style="width:${g.pct}%"></b></span></li>`;
          }).join('')}</ul>
        </section>
        <section class="gs-tabela" aria-label="${esc(t('Itens'))}">
          ${lista.length
            ? `<ul class="cartao gs-itens">${lista.map(linha).join('')}</ul>`
            : `<div class="vazio">${icone('gastos')}<p class="vazio-tit">${esc(t('Nada em {filtro}', { filtro: t(f.nome) }))}</p></div>`}
        </section>`;
    }

    const foco = document.activeElement && raiz.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    raiz.innerHTML = `
      <div class="cabeca cabeca-col">
        <div class="cabeca-txt">
          <h1 class="titulo-pagina">${esc(t('Gastos'))}</h1>
          <p class="subtitulo">${esc(todos.length ? t(todos.length === 1 ? '{n} item com valor' : '{n} itens com valor', { n: todos.length }) : t('Acompanhe o previsto e o pago'))}</p>
        </div>
        ${todos.length ? `<div class="pilulas filtros-linha" role="group" aria-label="${esc(t('Filtros'))}">${FILTROS.map(x =>
          `<button type="button" class="pilula ${filtro === x.id ? 'on' : ''}" data-acao="filtro" data-f="${x.id}" data-foco="p:${x.id}" aria-pressed="${filtro === x.id}">${esc(t(x.nome))}<span class="n">${todos.filter(x.f).length}</span></button>`).join('')}</div>` : ''}
      </div>
      ${corpo}`;
    if (foco) { const alvo = raiz.querySelector(`[data-foco="${CSS.escape(foco)}"]`); if (alvo) alvo.focus(); }
  }

  function alternarPago(id) {
    const i = App.estado.itens.find(x => x.id === id);
    if (!i) return;
    if (i.pago) {
      // desfaz também o valor que o "Marcar como pago" preencheu sozinho
      const patch = { pago: false };
      if (i.valorPago != null && i.valorPago === auto(i)) patch.valorPago = null;
      App.itens.atualizar(id, patch);
    } else {
      App.itens.atualizar(id, { pago: true, valorPago: i.valorPago ?? auto(i) ?? null });
    }
  }

  function clicar(ev) {
    const alvo = ev.target.closest('[data-acao], .gs-linha');
    if (!alvo || !atual || !atual.raiz.contains(alvo)) return;
    const acao = alvo.dataset.acao;
    if (acao === 'filtro') { filtro = alvo.dataset.f; return desenhar(); }
    if (acao === 'pago') return alternarPago(alvo.dataset.id);
    const item = App.estado.itens.find(x => x.id === alvo.dataset.id);
    if (item) App.abrirItem(item);
  }

  App.registrarVisao('gastos', {
    titulo: 'Gastos',
    render(el) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-gastos';
      el.append(raiz);
      atual = { raiz };
      raiz.addEventListener('click', clicar);
      raiz.addEventListener('keydown', ev => {
        if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.gs-linha')) { ev.preventDefault(); ev.target.click(); }
      });
      desenhar();
    }
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
