(function () {
  'use strict';
  const { esc, icone, cv, norm, rotuloData, brl, faixa, ehGasto, ehTarefa } = App.u;
  const t = App.t;
  Object.assign(App.I18N.en, {
    'Resumo': 'Summary', 'Pago do previsto': 'Paid of the expected total', '{n}% do previsto pago': '{n}% of the expected total paid',
    '{a} de {b} itens pagos': '{a} of {b} items paid', 'nenhum gasto': 'no expenses', 'nada pago': 'nothing paid', 'nada a pagar': 'nothing due',
    'A barra enche conforme você paga.': 'The bar fills up as you pay.', 'Comece em 3 passos': 'Start in 3 steps',
    'Escreva o valor e o que foi': 'Type the amount and what it was', 'No campo Gasto rápido, na ordem que quiser. Toque num exemplo para testar:': 'In the Quick expense field, in any order. Tap an example to try it:',
    'Confira a categoria': 'Check the category', 'A prévia mostra valor, categoria e dia. Se você corrigir a categoria, o app lembra na próxima vez.': 'The preview shows amount, category and day. If you fix the category, the app remembers it next time.',
    'Envie': 'Send', 'O gasto entra como pago e soma no resumo. Errou? É só desfazer.': 'The expense is saved as paid and added to the summary. Made a mistake? Just undo it.',
    'Exemplos': 'Examples', 'uber 12,90 ontem': 'uber 12.90 yesterday', 'R$ 80 farmácia': 'R$ 80 pharmacy',
    'Ainda vai pagar?': 'Not paid yet?', 'Crie uma tarefa com valor previsto': 'Create a task with an expected amount',
    'Confira a grafia ou limpe a busca.': 'Check the spelling or clear the search.'
  });

  const FILTROS = [
    { id: 'todos', nome: 'Todos', f: () => true },
    { id: 'apagar', nome: 'A pagar', f: i => !i.pago },
    { id: 'pagos', nome: 'Pagos', f: i => i.pago }
  ];

  let atual = null;
  let filtro = 'todos';

  const temGasto = i => ehGasto(i) || ehTarefa(i) && (i.valorMin != null || i.valorMax != null || i.valorPago != null || !!i.pago);
  const auto = i => i.valorMax ?? i.valorMin;
  const previsto = i => (i.valorMin == null && i.valorMax == null) ? null : { min: i.valorMin ?? i.valorMax, max: i.valorMax ?? i.valorMin };
  const pagoDe = i => (i.pago ? (i.valorPago ?? auto(i) ?? null) : null);
  const pagoFaixa = p => (p == null ? null : { min: p, max: p });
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
    if ((a.data || '9') !== (b.data || '9')) return ((a.data || '9') < (b.data || '9')) === !a.pago ? -1 : 1;
    if (a.pago && a.criadoEm !== b.criadoEm) return (a.criadoEm || '') < (b.criadoEm || '') ? 1 : -1;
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

  const EXEMPLOS = ['25 mercado', 'uber 12,90 ontem', 'R$ 80 farmácia'];
  function zerado() {
    const passo = (titulo, txt, extra = '') => `<li class="gs-passo"><h3>${esc(t(titulo))}</h3><p>${esc(t(txt))}</p>${extra}</li>`;
    return `<section class="gs-resumo zerado" aria-label="${esc(t('Resumo'))}">
      <dl class="gs-tot">${totais('Previsto', brl(0), t('nenhum gasto'), true)}${totais('Pago', brl(0), t('nada pago'), true)}${totais('Falta pagar', brl(0), t('nada a pagar'), true)}</dl>
      <div class="gs-prog" aria-hidden="true"></div>
      <p class="gs-leg"><span>${esc(t('A barra enche conforme você paga.'))}</span></p>
    </section>
    <section class="gs-guia" aria-labelledby="gs-guia-t">
      <h2 id="gs-guia-t">${esc(t('Comece em 3 passos'))}</h2>
      <ol class="gs-passos">
        ${passo('Escreva o valor e o que foi', 'No campo Gasto rápido, na ordem que quiser. Toque num exemplo para testar:',
          `<div class="gs-exemplos" role="group" aria-label="${esc(t('Exemplos'))}">${EXEMPLOS.map(x => `<button type="button" class="gs-ex" data-acao="exemplo" data-foco="ex:${esc(x)}">${esc(t(x))}</button>`).join('')}</div>`)}
        ${passo('Confira a categoria', 'A prévia mostra valor, categoria e dia. Se você corrigir a categoria, o app lembra na próxima vez.')}
        ${passo('Envie', 'O gasto entra como pago e soma no resumo. Errou? É só desfazer.')}
      </ol>
      <p class="gs-depois">${esc(t('Ainda vai pagar?'))} <button type="button" class="link" data-acao="novo" data-foco="novo">${esc(t('Crie uma tarefa com valor previsto'))}</button></p>
    </section>`;
  }

  function linha(i) {
    const avulso = ehGasto(i);
    const cat = i.categoria && App.u.tem(App.estado.categorias, i.categoria) ? App.estado.categorias[i.categoria] : null;
    const lista = i.categoria ? i.categoria + (i.subcategoria ? ' · ' + i.subcategoria : '') : t('Sem categoria');
    const p = previsto(i), pg = pagoDe(i);
    return `<li class="gs-linha ${i.pago ? 'paga' : ''}${avulso ? ' avulso' : ''}" data-id="${esc(i.id)}" style="--c:${cv(cat ? cat.cor : 'gray')}">
      <div class="gs-tit"><div class="gs-nome"><button type="button" class="gs-abrir" data-acao="abrir" data-id="${esc(i.id)}" data-foco="l:${esc(i.id)}">${esc(i.titulo || t('Sem título'))}</button></div>
        <div class="gs-sub">${avulso ? `<span class="gs-tipo">${icone('gastos')}${esc(t('Gasto'))}</span>` : ''}<span class="gs-lista"><i aria-hidden="true"></i>${esc(lista)}</span>${i.data ? `<span aria-hidden="true">·</span><span>${esc(rotuloData(i.data))}</span>` : ''}</div></div>
      <div class="gs-val prev ${p ? '' : 'nulo'}"><span class="gs-r">${esc(t('Previsto'))}</span>${esc(p ? faixa(p.min, p.max) : '—')}</div>
      <div class="gs-val ${pg == null ? 'nulo' : ''}"><span class="gs-r">${esc(t('Pago'))}</span>${esc(mostrarValor(pg))}</div>
      ${avulso ? '' : `<button type="button" class="gs-btn ${i.pago ? 'desfaz' : ''}" data-acao="pago" data-id="${esc(i.id)}" data-foco="b:${esc(i.id)}">${esc(t(i.pago ? 'Desfazer' : 'Marcar como pago'))}</button>`}
    </li>`;
  }

  function desenhar() {
    if (!atual) return;
    const { raiz, topo, tela } = atual;
    const todos = itens();
    const f = FILTROS.find(x => x.id === filtro) || FILTROS[0];
    const lista = todos.filter(f.f).sort(ordenar);

    let corpo;
    if (!todos.length) {
      corpo = App.busca
        ? `<div class="vazio">${icone('search')}<p class="vazio-tit">${esc(t('Nada encontrado para “{termo}”.', { termo: App.busca }))}</p><p class="vazio-txt">${esc(t('Confira a grafia ou limpe a busca.'))}</p><button type="button" class="botao" data-acao="limpar-busca" data-foco="limpar">${esc(t('Limpar busca'))}</button></div>`
        : zerado();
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

    const foco = App.u.chaveFoco(raiz);
    topo.innerHTML = `<div class="cabeca-txt">
          <h1 class="titulo-pagina">${esc(t('Gastos'))}</h1>
          <p class="subtitulo">${esc(todos.length ? t(todos.length === 1 ? '{n} item com valor' : '{n} itens com valor', { n: todos.length }) : t('Acompanhe o previsto e o pago'))}</p>
        </div>`;
    tela.innerHTML = corpo;
    raiz.classList.toggle('vazia', !todos.length && !App.busca);
    const viz = atual.vizinhos;
    atual.vizinhos = null;
    if (!App.u.focarChave(raiz, foco) && foco && viz) {
      const vivo = [...viz.depois, ...viz.antes].find(x => raiz.querySelector(`.gs-linha[data-id="${CSS.escape(x)}"]`));
      const prox = vivo ? raiz.querySelector(`[data-foco="b:${CSS.escape(vivo)}"], [data-foco="l:${CSS.escape(vivo)}"]`) : raiz.querySelector(`[data-foco="p:${filtro}"]`);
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
    if (!i || ehGasto(i)) return;
    if (i.pago) {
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
    if (acao === 'exemplo') return App.gastoRapido.preencher(alvo.textContent);
    if (acao === 'limpar-busca') {
      App.busca = '';
      document.getElementById('busca').value = '';
      document.getElementById('buscaBox').classList.remove('aberta');
      return App.emit('mudou');
    }
    if (acao === 'novo') return App.abrirItem(null, { janelaId: 'tarefas' });
    const item = App.estado.itens.find(x => x.id === alvo.dataset.id);
    if (item) App.abrirItem(item);
  }

  App.registrarVisao('gastos', {
    titulo: 'Gastos',
    render(el, params) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-gastos';
      raiz.innerHTML = '<div class="cabeca"></div><div class="gs-rapido"></div><div class="gs-tela"></div>';
      el.append(raiz);
      const [topo, rapido, tela] = raiz.children;
      atual = { raiz, topo, tela };
      raiz.addEventListener('click', clicar);
      App.gastoRapido.montar(rapido);
      desenhar();
      if (params && params.rapido) App.gastoRapido.focar();
    }
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
  App.on('dia', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
