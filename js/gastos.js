/* Visão gastos: previsto, pago e falta pagar dos itens com valor. */
(function () {
  'use strict';
  const { esc, icone, cv, norm, rotuloData } = App.u;
  const t = App.t;
  const numero = n => { const r = Math.round(Number(n) * 100) / 100; return r.toLocaleString(App.u.locale, { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 }); };
  const brl = n => 'R$ ' + numero(n);
  const faixa = (min, max) => {
    if (min == null) min = max;
    if (max == null) max = min;
    return min === max ? brl(min) : `${brl(min)} – ${numero(max)}`;
  };
  Object.assign(App.I18N.en, {
    'Resumo': 'Summary', 'Pago do previsto': 'Paid of the expected total', '{n}% do previsto pago': '{n}% of the expected total paid',
    '{a} de {b} itens pagos': '{a} of {b} items paid'
  });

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
  const pagoFaixa = p => (p == null ? null : { min: p, max: p });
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
      const prev = somar(its, previsto), pago = somar(its, i => pagoFaixa(pagoDe(i)));
      return { nome, prev, pago: pago ? pago.min : null, peso: prev ? (prev.min + prev.max) / 2 : 0, n: its.length };
    }).sort((a, b) => b.peso - a.peso || (a.nome || '￿').localeCompare(b.nome || '￿', App.u.locale));
    const maior = linhas.reduce((m, l) => Math.max(m, l.peso), 0);
    return linhas.map(l => ({ ...l, pct: maior ? Math.round(l.peso / maior * 100) : 0 }));
  }

  const zero = n => (n == null ? 0 : n);

  function totais(rotulo, valor, sub, nulo) {
    return `<div class="gs-t"><dt class="gs-rotulo">${esc(t(rotulo))}</dt><dd class="gs-n${nulo ? ' nulo' : ''}">${esc(valor)}</dd><dd class="gs-s">${esc(sub)}</dd></div>`;
  }

  function resumo(todos) {
    const prev = somar(todos, previsto), pagoV = somar(todos, i => pagoFaixa(pagoDe(i))), fal = somar(todos, falta);
    const pago = pagoV ? pagoV.min : 0;
    const nPagos = todos.filter(i => i.pago).length;
    const pct = prev && prev.max > 0 ? Math.min(100, Math.round(pago / prev.max * 100)) : null;
    const prog = pct == null ? '' : `
      <div class="gs-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(t('Pago do previsto'))}"><b style="width:${pct}%"></b></div>
      <p class="gs-leg"><span>${esc(t('{n}% do previsto pago', { n: pct }))}</span><span>${esc(t('{a} de {b} itens pagos', { a: nPagos, b: todos.length }))}</span></p>`;
    return `<section class="gs-resumo" aria-label="${esc(t('Resumo'))}">
      <dl class="gs-tot">
        ${totais('Previsto', mostrarFaixa(prev), App.u.pl(todos.length, 'item', 'itens'), !prev)}
        ${totais('Pago', mostrarValor(pago), App.u.pl(nPagos, 'item', 'itens'))}
        ${totais('Falta pagar', mostrarFaixa(fal), App.u.pl(todos.length - nPagos, 'item', 'itens'), !fal)}
      </dl>${prog}
    </section>`;
  }

  function categorias(grupos) {
    return `<section class="gs-bloco" aria-label="${esc(t('Por categoria'))}">
      <h2>${esc(t('Por categoria'))}</h2>
      <ol class="gs-cats">${grupos.map(g => {
        const cat = g.nome && App.u.tem(App.estado.categorias, g.nome) ? App.estado.categorias[g.nome] : null;
        return `<li class="gs-cat" style="--c:${cv(cat ? cat.cor : 'gray')}">
          <span class="gs-cn"><i aria-hidden="true"></i><span class="gs-cnome">${esc(g.nome || t('Sem categoria'))}</span><span class="gs-cq">${esc(App.u.pl(g.n, 'item', 'itens'))}</span></span>
          <span class="gs-cv">${esc(mostrarFaixa(g.prev))}<span class="gs-cp">${esc(t('Pago'))} ${esc(brl(zero(g.pago)))}</span></span>
          <span class="gs-bar" aria-hidden="true"><b style="width:${g.pct}%"></b></span></li>`;
      }).join('')}</ol>
    </section>`;
  }

  function linha(i) {
    const cat = i.categoria && App.u.tem(App.estado.categorias, i.categoria) ? App.estado.categorias[i.categoria] : null;
    const lista = i.categoria ? i.categoria + (i.subcategoria ? ' · ' + i.subcategoria : '') : t('Sem categoria');
    const p = previsto(i), pg = pagoDe(i);
    return `<li class="gs-linha ${i.pago ? 'paga' : ''}" data-id="${esc(i.id)}" style="--c:${cv(cat ? cat.cor : 'gray')}">
      <div class="gs-tit"><div class="gs-nome"><button type="button" class="gs-abrir" data-acao="abrir" data-id="${esc(i.id)}" data-foco="l:${esc(i.id)}">${esc(i.titulo || t('Sem título'))}</button></div>
        <div class="gs-sub"><span class="gs-lista"><i aria-hidden="true"></i>${esc(lista)}</span>${i.data ? `<span aria-hidden="true">·</span><span>${esc(rotuloData(i.data))}</span>` : ''}</div></div>
      <div class="gs-val ${p ? '' : 'nulo'}"><span class="gs-r">${esc(t('Previsto'))}</span>${esc(p ? faixa(p.min, p.max) : '—')}</div>
      <div class="gs-val ${pg == null ? 'nulo' : ''}"><span class="gs-r">${esc(t('Pago'))}</span>${esc(mostrarValor(pg))}</div>
      <button type="button" class="gs-btn ${i.pago ? 'desfaz' : ''}" data-acao="pago" data-id="${esc(i.id)}" data-foco="b:${esc(i.id)}">${esc(t(i.pago ? 'Desfazer' : 'Marcar como pago'))}</button>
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
      corpo = `<div class="vazio">${icone('gastos')}<p class="vazio-tit">${esc(t('Sem gastos'))}</p><p class="vazio-txt">${esc(App.busca ? t('Nenhum gasto encontrado.') : t('Nenhum gasto ainda. Adicione um valor a um item para acompanhá-lo aqui.'))}</p>${App.busca ? '' : `<button type="button" class="gs-btn gs-vazio-bt" data-acao="novo">${icone('plus')}<span>${esc(t('Nova tarefa'))}</span></button>`}</div>`;
    } else {
      const grupos = porLista(todos);
      corpo = `
        ${resumo(todos)}
        <div class="gs-corpo">
          ${categorias(grupos)}
          <section class="gs-bloco gs-tabela" aria-label="${esc(t('Itens'))}">
            <div class="gs-tabela-cab"><h2>${esc(t('Itens'))}</h2>
              <div class="gs-filtros" role="group" aria-label="${esc(t('Filtros'))}">${FILTROS.map(x =>
                `<button type="button" class="gs-filtro" data-acao="filtro" data-f="${x.id}" data-foco="p:${x.id}" aria-pressed="${filtro === x.id}">${esc(t(x.nome))}<span class="n">${todos.filter(x.f).length}</span></button>`).join('')}</div></div>
            ${lista.length
              ? `<div class="gs-cols" aria-hidden="true"><span></span><span>${esc(t('Previsto'))}</span><span>${esc(t('Pago'))}</span><span></span></div><ul class="gs-itens">${lista.map(linha).join('')}</ul>`
              : `<p class="gs-nada">${esc(t('Nada em {filtro}', { filtro: t(f.nome) }))}</p>`}
          </section>
        </div>`;
    }

    const foco = document.activeElement && raiz.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    raiz.innerHTML = `
      <div class="cabeca">
        <div class="cabeca-txt">
          <h1 class="titulo-pagina">${esc(t('Gastos'))}</h1>
          <p class="subtitulo">${esc(todos.length ? t(todos.length === 1 ? '{n} item com valor' : '{n} itens com valor', { n: todos.length }) : t('Acompanhe o previsto e o pago'))}</p>
        </div>
      </div>
      ${corpo}`;
    const viz = atual.vizinhos;
    atual.vizinhos = null;
    const alvo = foco && raiz.querySelector(`[data-foco="${CSS.escape(foco)}"]`);
    if (alvo) alvo.focus();
    else if (foco && viz) {
      const vivo = [...viz.depois, ...viz.antes].find(x => raiz.querySelector(`.gs-linha[data-id="${CSS.escape(x)}"]`));
      const prox = vivo ? raiz.querySelector(`[data-foco="b:${CSS.escape(vivo)}"]`) : raiz.querySelector(`[data-foco="p:${filtro}"]`);
      if (prox) prox.focus();
    }
  }

  function focoDepoisDe(id) {
    const ids = [...atual.raiz.querySelectorAll('.gs-linha')].map(l => l.dataset.id);
    const n = ids.indexOf(id);
    if (n < 0) return null;
    return { depois: ids.slice(n + 1), antes: ids.slice(0, n).reverse() };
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
    if (acao === 'pago') {
      const ctx = atual;
      ctx.vizinhos = focoDepoisDe(alvo.dataset.id);
      alternarPago(alvo.dataset.id);
      queueMicrotask(() => { ctx.vizinhos = null; });
      return;
    }
    if (acao === 'novo') return App.abrirItem(null, { janelaId: 'tarefas' });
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
      desenhar();
    }
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
  App.on('dia', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
