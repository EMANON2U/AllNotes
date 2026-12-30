(function () {
  'use strict';
  const { esc, icone, cv, norm, brl, faixa, diaPago, ehGasto, ehTarefa, T, tem, decimais2 } = App.u;
  const t = App.t;
  Object.assign(App.I18N.en, {
    'Resumo': 'Summary', 'Pago do previsto': 'Paid of the expected total', '{n}% do previsto pago': '{n}% of the expected total paid',
    '{a} de {b} itens pagos': '{a} of {b} items paid',
    'Exemplos': 'Examples', '32 almoço': '32 lunch', 'uber 12,90 ontem': 'uber 12.90 yesterday', 'R$ 80 farmácia': 'R$ 80 pharmacy',
    'Ainda vai pagar?': 'Not paid yet?', 'Crie uma tarefa com valor previsto': 'Create a task with an expected amount',
    'Confira a grafia ou limpe a busca.': 'Check the spelling or clear the search.',
    'Gasto em {periodo}': 'Spent in {periodo}', 'Ritmo do mês': 'Month pace', 'Ritmo da busca': 'Search pace', 'por dia': 'per day', 'em destaque: {nome}': 'highlighted: {nome}',
    'Dia {n}: {valor}': 'Day {n}: {valor}', 'Extrato': 'Statement', 'limpar': 'clear', 'Limpar filtro {nome}': 'Clear filter {nome}', 'Editar categorias': 'Edit categories',
    'falta {valor}': '{valor} left', 'previsto {valor}': 'expected {valor}', 'a pagar': 'to pay',
    'Ver todos': 'See all', 'maior: {valor} no dia {n}': 'highest: {valor} on day {n}',
    'Nenhum gasto neste período.': 'No expenses in this period.',
    'Definir limites': 'Set limits', 'Limites por mês': 'Monthly limits', 'Sem limite': 'No limit',
    'Vale para todos os meses. Só o que já foi pago conta. Deixe em branco para tirar o limite.': 'Applies to every month. Only what was already paid counts. Leave blank to remove the limit.',
    'Digite um valor acima de zero, até R$ 9.999.999.': 'Enter an amount above zero, up to R$ 9,999,999.',
    'Limite de {limite}: restam {valor}': 'Limit of {limite}: {valor} left', 'Perto do limite de {limite}: restam {valor}': 'Near the {limite} limit: {valor} left',
    'Limite de {limite} atingido': '{limite} limit reached', 'Passou {valor} do limite de {limite}': '{valor} over the {limite} limit',
    'Período': 'Period', 'Escolher mês': 'Choose month', 'Escolher ano': 'Choose year',
    'Estilo do gráfico': 'Chart style', 'Barras': 'Bars', 'Linha': 'Line', 'Área': 'Area', 'atual': 'current',
    'Avisar quando chegar em': 'Alert when it reaches', '% do limite': '% of the limit', 'Escreva um número de 1 a 100.': 'Enter a number from 1 to 100.'
  });

  const FILTROS = [
    { id: 'todos', nome: 'Todos', f: () => true },
    { id: 'apagar', nome: 'A pagar', f: i => !i.pago },
    { id: 'pagos', nome: 'Pagos', f: i => i.pago }
  ];

  let atual = null;
  let filtro = 'todos';
  let mes = null, dia = null, cat = null, visto = '';

  const temGasto = i => ehGasto(i) || (ehTarefa(i) || App.u.ehCompromisso(i)) && (i.valorMin != null || i.valorMax != null || i.valorPago != null || !!i.pago);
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
  const gasto = lista => Math.round(lista.reduce((s, i) => s + (pagoDe(i) || 0), 0) * 100) / 100;
  const mostrarFaixa = v => v ? faixa(v.min, v.max) : '—';

  const mesAtual = () => App.u.hoje().slice(0, 7);
  const dataMes = m => App.u.parse(m + '-01');
  const nomeMes = m => dataMes(m).toLocaleDateString(App.u.locale, m.slice(0, 4) === mesAtual().slice(0, 4) ? { month: 'long' } : { month: 'long', year: 'numeric' });
  const outroMes = (m, n) => { const d = dataMes(m); d.setMonth(d.getMonth() + n); return App.u.iso(d).slice(0, 7); };
  const nomeDia = iso => {
    const d = App.u.dias(iso);
    if (d === 0) return t('Hoje');
    if (d === -1) return t('Ontem');
    return App.u.parse(iso).toLocaleDateString(App.u.locale, iso.slice(0, 4) === mesAtual().slice(0, 4) ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const nomeCat = n => n || t('Sem categoria');
  const corCat = n => {
    if (!n) return 'gray';
    return App.categoriasGasto.cor(n);
  };

  function itens() {
    const q = norm(App.busca);
    return App.ativos(App.estado.itens).filter(temGasto)
      .filter(i => !q || norm([i.titulo, i.notas, i.categoria, i.subcategoria].join(' ')).includes(q));
  }
  function ordenar(a, b) {
    if (!!a.pago !== !!b.pago) return a.pago ? 1 : -1;
    if (a.criadoEm !== b.criadoEm) return (a.criadoEm || '') < (b.criadoEm || '') ? 1 : -1;
    return a.titulo.localeCompare(b.titulo, App.u.locale);
  }

  function recorte(todos) {
    const m = mes || mesAtual(), mesDe = i => (diaPago(i) || '').slice(0, 7), noMes = todos.filter(i => mesDe(i) === m);
    if (App.busca) return { m, noMes, escopo: todos };
    const fora = m === mesAtual() ? todos.filter(i => mesDe(i) !== m && (!i.pago || !mesDe(i))) : [];
    return { m, noMes, escopo: [...noMes, ...fora] };
  }

  function resumo(lista) {
    if (!lista.some(i => !ehGasto(i) && previsto(i))) return '';
    const prev = somar(lista, previsto), pagoV = somar(lista, i => pagoFaixa(pagoDe(i))), fal = somar(lista, falta);
    const pago = pagoV ? pagoV.min : 0;
    const pct = prev && prev.max > 0 ? Math.min(100, Math.round(pago / prev.max * 100)) : null;
    const nPagos = lista.filter(i => i.pago).length;
    const um = (rotulo, valor) => `<div class="gs-t"><dt class="gs-rotulo">${esc(t(rotulo))}</dt><dd class="gs-n">${esc(valor)}</dd></div>`;
    return `<section class="gs-resumo" aria-label="${esc(t('Resumo'))}">
      <dl class="gs-tot">${um('Previsto', mostrarFaixa(prev))}${um('Pago', brl(pago))}${um('Falta pagar', mostrarFaixa(fal))}</dl>
      ${pct == null ? '' : `<div class="gs-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(t('Pago do previsto'))}"><b style="width:${pct}%"></b></div>
      <p class="gs-leg"><span>${esc(t('{n}% do previsto pago', { n: pct }))}</span><span>${esc(t('{a} de {b} itens pagos', { a: nPagos, b: lista.length }))}</span></p>`}
    </section>`;
  }

  const ESTILOS = [['barras', 'Barras', '<path d="M5 16v-6M10 16V4M15 16v-9"/>'], ['linha', 'Linha', '<path d="m3 14 4-5 4 3 6-7"/>'], ['area', 'Área', '<path d="M3 16v-4l4-4 4 3 6-6v11z"/>']];
  const estiloAtual = () => ESTILOS.find(e => e[0] === App.estado.prefs.gastoGrafico) || ESTILOS[0];
  const desenho = d => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  function tracos(estilo, dias, maior, ate) {
    const ponto = (v, k) => `${k + .5} ${(98 - v / maior * 96).toFixed(2)}`;
    const uma = (campo, classe) => {
      const linha = 'M' + dias.slice(0, ate).map((d, k) => ponto(d[campo], k)).join('L');
      return `${estilo === 'area' ? `<path class="gs-area ${classe}" d="${linha}L${ate - .5} 100L.5 100Z"/>` : ''}<path class="gs-traco ${classe}" d="${linha}"/>`;
    };
    return `<svg class="gs-tracos" viewBox="0 0 ${dias.length} 100" preserveAspectRatio="none" aria-hidden="true">${uma('v', '')}${cat === null ? '' : uma('parte', 'destaque')}</svg>`;
  }

  function ritmo(m, noMes, anima) {
    const [a, n] = m.split('-').map(Number), total = new Date(a, n, 0).getDate();
    const dias = Array.from({ length: total }, (_, k) => {
      const iso = `${m}-${String(k + 1).padStart(2, '0')}`, do_ = noMes.filter(i => diaPago(i) === iso);
      return { n: k + 1, iso, v: gasto(do_), parte: cat === null ? 0 : gasto(do_.filter(i => (i.categoria || '') === cat)) };
    });
    const maior = Math.max(1, ...dias.map(d => d.v));
    const topo = dias.reduce((x, d) => (d.v > x.v ? d : x), dias[0]);
    const legenda = [cat === null ? t('por dia') : t('em destaque: {nome}', { nome: nomeCat(cat) }), topo.v ? t('maior: {valor} no dia {n}', { valor: brl(topo.v), n: topo.n }) : ''].filter(Boolean).join(' · ');
    const hoje = App.u.hoje();
    const parado = dia || (hoje.slice(0, 7) === m ? hoje : dias[0].iso);
    const [estilo, , icoEstilo] = estiloAtual();
    const ate = hoje.slice(0, 7) === m ? Math.max(Number(hoje.slice(8)), ...dias.filter(d => d.v).map(d => d.n)) : total;
    return `<section class="gs-cartao gs-ritmo${anima ? ' anima' : ''}" aria-labelledby="gsRitmo">
      <div class="gs-cab"><h2 id="gsRitmo">${esc(t(App.busca ? 'Ritmo da busca' : 'Ritmo do mês'))}</h2><button type="button" class="gs-estilo" data-acao="estilo" data-foco="estilo" aria-haspopup="menu" aria-label="${esc(t('Estilo do gráfico'))}" title="${esc(t('Estilo do gráfico'))}">${desenho(icoEstilo)}</button><span class="gs-legenda">${esc(legenda)}</span></div>
      <div class="gs-grafico${cat === null ? '' : ' destaca'}${estilo === 'barras' ? '' : ' traco ' + estilo}" role="group" aria-labelledby="gsRitmo">${dias.map((d, k) => {
        const alt = d.v ? Math.max(4, Math.round(d.v / maior * 100)) : 0;
        const parte = d.v ? Math.round(d.parte / d.v * 100) : 0;
        const rot = t('Dia {n}: {valor}', { n: d.n, valor: brl(d.v) });
        return `<button type="button" class="gs-dia-col${d.n === 1 || d.n % 5 === 0 ? ' marco' : ''}${d.iso === hoje ? ' hoje' : ''}" style="--k:${k}" data-acao="dia" data-dia="${d.iso}" data-foco="d:${d.iso}" tabindex="${d.iso === parado ? 0 : -1}" aria-pressed="${dia === d.iso}" aria-label="${esc(rot)}" title="${esc(rot)}">
          <span class="gs-trilho"><span class="gs-barra" style="height:${alt}%">${cat === null ? '' : `<i style="height:${parte}%"></i>`}</span></span><span class="gs-num" aria-hidden="true">${d.n}</span></button>`;
      }).join('')}${estilo === 'barras' ? '' : tracos(estilo, dias, maior, ate)}</div>
    </section>`;
  }

  function escolherEstilo(botao) {
    const r = botao.getBoundingClientRect(), atualId = estiloAtual()[0];
    App.menu.abrir(r.left, r.bottom + 4, ESTILOS.map(([id, nome]) => ({ rotulo: t(nome), desc: id === atualId ? t('atual') : '', fn: () => {
      if (id === 'barras') delete App.estado.prefs.gastoGrafico; else App.estado.prefs.gastoGrafico = id;
      App.salvar();
      desenhar();
      const b = atual.raiz.querySelector('[data-acao="estilo"]');
      if (b) b.focus();
    } })), botao);
  }

  let fecharSeletor = null;
  function irPara(m) {
    atual.sentido = m < (mes || mesAtual()) ? -1 : 1;
    mes = m === mesAtual() ? null : m;
    dia = cat = null;
    desenhar();
  }
  function abrirSeletor(tipo, botao, todos) {
    const aberto = botao.getAttribute('aria-expanded') === 'true';
    if (fecharSeletor) fecharSeletor();
    if (aberto) return;
    const m = mes || mesAtual(), ano = m.slice(0, 4), mm = m.slice(5);
    const meses = todos.map(i => (diaPago(i) || '').slice(0, 7)).filter(Boolean).sort();
    const teto = [mesAtual(), meses[meses.length - 1] || ''].sort()[1];
    const primeiro = Math.min(Number(mesAtual().slice(0, 4)) - 3, Number((meses[0] || mesAtual()).slice(0, 4)), Number(ano));
    const opcoes = tipo === 'mes'
      ? Array.from({ length: 12 }, (_, k) => { const v = `${ano}-${String(k + 1).padStart(2, '0')}`; return { v, nome: dataMes(v).toLocaleDateString(App.u.locale, { month: 'short' }).replace('.', ''), on: v === m, off: v > teto }; })
      : Array.from({ length: Number(teto.slice(0, 4)) - primeiro + 1 }, (_, k) => { const a = String(primeiro + k), v = `${a}-${mm}`; return { v: v > teto ? teto : v, nome: a, on: a === ano }; });
    const pop = document.createElement('div');
    pop.className = 'gs-pop ' + tipo;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', t(tipo === 'mes' ? 'Escolher mês' : 'Escolher ano'));
    pop.innerHTML = opcoes.map(o => `<button type="button" data-v="${o.v}" aria-pressed="${o.on}"${o.off ? ' disabled' : ''}>${esc(o.nome)}</button>`).join('');
    botao.parentElement.append(pop);
    botao.setAttribute('aria-expanded', 'true');
    const fora = ev => { if (!pop.contains(ev.target) && !botao.contains(ev.target)) fecharSeletor(); };
    const esc_ = ev => { if (ev.key !== 'Escape') return; ev.preventDefault(); ev.stopPropagation(); fecharSeletor(); botao.focus(); };
    fecharSeletor = () => {
      fecharSeletor = null;
      pop.remove();
      botao.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', fora, true);
      document.removeEventListener('keydown', esc_, true);
    };
    document.addEventListener('pointerdown', fora, true);
    document.addEventListener('keydown', esc_, true);
    pop.addEventListener('click', ev => {
      const b = ev.target.closest('[data-v]');
      if (!b) return;
      ev.stopPropagation();
      fecharSeletor();
      irPara(b.dataset.v);
      const volta = atual.raiz.querySelector(`[data-foco="sel-${tipo}"]`);
      if (volta) volta.focus();
    });
    (pop.querySelector('[aria-pressed="true"]') || pop.querySelector('button')).focus();
  }

  const FRASE_LIMITE = { dentro: 'Limite de {limite}: restam {valor}', perto: 'Perto do limite de {limite}: restam {valor}', atingido: 'Limite de {limite} atingido', acima: 'Passou {valor} do limite de {limite}' };
  const PESO_LIMITE = { acima: 3, atingido: 2, perto: 1, dentro: 0 };
  const pesoLimite = l => l.lim ? PESO_LIMITE[l.lim.estado] : 0;

  function abrirLimites() {
    const mapa = App.categoriasGasto.mapa();
    const nomes = [...new Set([...App.categoriasGasto.nomes(), ...App.ativos(App.estado.itens).filter(temGasto).map(i => i.categoria).filter(Boolean)])];
    const atuais = nomes.map(n => (tem(mapa, n) && mapa[n].limite) || null);
    const campos = nomes.map((n, k) => `<label class="campo"><span>${esc(n)}</span><input name="limite${k}" data-limite inputmode="decimal" autocomplete="off" maxlength="20" placeholder="${T('Sem limite')}" value="${atuais[k] ? decimais2(atuais[k]) : ''}"></label>`).join('');
    App.folha({
      titulo: t('Limites por mês'), classe: 'folha-edicao folha-limites',
      html: `<p class="gs-lim-ajuda">${T('Vale para todos os meses. Só o que já foi pago conta. Deixe em branco para tirar o limite.')}</p>
        ${nomes.length ? `<div class="grupo">${campos}</div>` : `<p class="gs-lim-ajuda">${T('Nenhuma categoria ainda.')}</p>`}
        <div class="grupo"><label class="campo gs-pct"><span>${T('Avisar quando chegar em')}</span><input name="pct" data-pct inputmode="numeric" autocomplete="off" maxlength="4" value="${App.gastoRapido.porcentagem()}"><span>${T('% do limite')}</span></label></div>`,
      aoMontar(dlg) {
        dlg.querySelectorAll('[data-limite], [data-pct]').forEach(c => c.addEventListener('input', () => c.setCustomValidity('')));
      },
      aoSalvar(f) {
        const lidos = nomes.map((n, k) => {
          const c = f.elements['limite' + k], texto = c.value.trim(), valor = texto ? App.gastoRapido.lerValor(texto) : null;
          c.setCustomValidity(texto && valor === null ? t('Digite um valor acima de zero, até R$ 9.999.999.') : '');
          return valor;
        });
        const pct = App.gastoRapido.lerPorcentagem(f.elements.pct.value);
        f.elements.pct.setCustomValidity(pct === null ? t('Escreva um número de 1 a 100.') : '');
        if (!f.reportValidity()) return false;
        App.gastoRapido.definirPorcentagem(pct);
        nomes.forEach((n, k) => {
          if (lidos[k] === atuais[k]) return;
          if (lidos[k]) App.categoriasGasto.garantir(n);
          App.categoriasGasto.atualizar(n, { limite: lidos[k] });
        });
        if (atual && atual.raiz.isConnected) desenhar();
      }
    });
  }

  function categorias(noMes, escopo, m) {
    const mapa = new Map();
    for (const i of escopo) {
      const k = i.categoria || '';
      if (!mapa.has(k)) mapa.set(k, []);
      mapa.get(k).push(i);
    }
    if (cat !== null && !mapa.has(cat)) mapa.set(cat, []);
    if (!App.busca) for (const [nome, lado] of Object.entries(App.categoriasGasto.mapa())) if (lado.limite && !mapa.has(nome)) mapa.set(nome, []);
    const linhas = [...mapa].map(([nome, its]) => ({ nome, v: gasto(noMes.filter(i => (i.categoria || '') === nome)), fal: somar(its.filter(i => !i.pago), falta), lim: App.busca ? null : App.categoriasGasto.situacao(nome, m) }))
      .sort((a, b) => pesoLimite(b) - pesoLimite(a) || b.v - a.v || (b.fal ? b.fal.max : 0) - (a.fal ? a.fal.max : 0) || nomeCat(a.nome).localeCompare(nomeCat(b.nome), App.u.locale));
    const maior = Math.max(1, ...linhas.map(l => l.v));
    return `<section class="gs-cartao gs-cats-bloco" aria-labelledby="gsCats">
      <div class="gs-cab"><h2 id="gsCats">${esc(t('Categorias'))}</h2><span class="gs-cab-acoes"><button type="button" class="botao gs-editar" data-acao="limites" data-foco="lim">${esc(t('Definir limites'))}</button><a class="botao gs-editar" href="#/ajustes?secao=categorias" data-acao="editar-cats" data-foco="ec">${esc(t('Editar categorias'))}</a></span></div>
      <ul class="gs-cats">${linhas.map(l => `<li><button type="button" class="gs-cat${l.lim ? ' com-limite ' + l.lim.estado : ''}" style="--c:${cv(corCat(l.nome))}" data-acao="cat" data-cat="${esc(l.nome)}" data-foco="c:${esc(l.nome)}" aria-pressed="${cat === l.nome}">
        <span class="gs-cn"><i aria-hidden="true"></i><span class="gs-cnome">${esc(nomeCat(l.nome))}</span></span>
        <span class="gs-cv">${esc(brl(l.v))}${l.fal && l.fal.max > 0 ? `<span class="gs-cp">${esc(t('falta {valor}', { valor: mostrarFaixa(l.fal) }))}</span>` : ''}</span>
        ${l.lim ? `<span class="gs-lim">${esc(t(FRASE_LIMITE[l.lim.estado], { limite: brl(l.lim.limite), valor: brl(l.lim.sobra) }))}</span>` : ''}
        <span class="gs-bar" aria-hidden="true"><b style="width:${l.lim ? Math.min(100, Math.round(l.lim.gasto / l.lim.limite * 100)) : Math.round(l.v / maior * 100)}%"></b></span></button></li>`).join('')}</ul>
    </section>`;
  }

  const EXEMPLOS = ['32 almoço', 'uber 12,90 ontem', 'R$ 80 farmácia'];
  function vazio() {
    return `<div class="gs-exemplos" role="group" aria-label="${esc(t('Exemplos'))}">${EXEMPLOS.map(x => `<button type="button" class="gs-ex" data-acao="exemplo" data-foco="ex:${esc(x)}">${esc(t(x))}</button>`).join('')}</div>
      <p class="gs-depois">${esc(t('Ainda vai pagar?'))} <button type="button" class="link" data-acao="novo" data-foco="novo">${esc(t('Crie uma tarefa com valor previsto'))}</button></p>
      <div class="gs-il" aria-hidden="true"></div>`;
  }

  function linha(i) {
    const avulso = ehGasto(i);
    const lista = nomeCat(i.categoria) + (i.categoria && i.subcategoria ? ' · ' + i.subcategoria : '');
    const p = previsto(i), pg = pagoDe(i);
    const cor = !i.categoria ? 'gray' : avulso ? corCat(i.categoria) : (App.u.tem(App.estado.categorias, i.categoria) ? App.estado.categorias[i.categoria].cor : 'gray');
    const valor = i.pago ? (pg == null ? '—' : brl(pg)) : mostrarFaixa(p);
    const nota = avulso ? '' : i.pago ? (p ? t('previsto {valor}', { valor: faixa(p.min, p.max) }) : '') : t('a pagar');
    return `<li class="gs-linha ${i.pago ? 'paga' : 'aberta'}${avulso ? ' avulso' : ''}" data-id="${esc(i.id)}" style="--c:${cv(cor)}">
      <div class="gs-tit"><button type="button" class="gs-abrir" data-acao="abrir" data-id="${esc(i.id)}" data-foco="l:${esc(i.id)}">${i.titulo ? App.u.marcar(i.titulo, App.busca) : esc(t('Sem título'))}</button>
        <span class="gs-lista"><i aria-hidden="true"></i>${esc(lista)}</span></div>
      <div class="gs-val">${esc(valor)}${nota ? `<span class="gs-nota">${esc(nota)}</span>` : ''}</div>
      ${avulso ? '' : `<button type="button" class="gs-btn ${i.pago ? 'desfaz' : ''}" data-acao="pago" data-id="${esc(i.id)}" data-foco="b:${esc(i.id)}">${esc(t(i.pago ? 'Desfazer' : 'Marcar como pago'))}</button>`}
    </li>`;
  }

  function extrato(lista, m, base) {
    const grupos = new Map();
    const solto = i => !App.busca && !i.pago && (!i.data || i.data.slice(0, 7) !== m);
    for (const i of lista) {
      const k = solto(i) ? '!' : diaPago(i) || '';
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(i);
    }
    const chaves = [...grupos.keys()].sort((a, b) => a === '!' ? -1 : b === '!' ? 1 : a < b ? 1 : a > b ? -1 : 0);
    const chip = [dia ? App.u.fmtDiaMes(App.u.parse(dia)) : '', cat === null ? '' : nomeCat(cat)].filter(Boolean).join(' · ');
    return `<section class="gs-extrato" aria-labelledby="gsExtrato">
      <div class="gs-cab"><h2 id="gsExtrato">${esc(t('Extrato'))}</h2>
        ${chip ? `<button type="button" class="gs-chip" data-acao="limpar" data-foco="limpa" aria-label="${esc(t('Limpar filtro {nome}', { nome: chip }))}">${esc(chip)} · ${esc(t('limpar'))} ${icone('x')}</button>` : ''}
        <div class="gs-filtros" role="group" aria-label="${esc(t('Filtros'))}">${FILTROS.map(x =>
          `<button type="button" class="gs-filtro" data-acao="filtro" data-f="${x.id}" data-foco="p:${x.id}" aria-pressed="${filtro === x.id}">${esc(t(x.nome))}<span class="n">${base.filter(x.f).length}</span></button>`).join('')}</div></div>
      ${chaves.map(k => {
        const its = grupos.get(k).sort(ordenar), soma = gasto(its);
        const nome = k === '!' ? t('A pagar') : k ? nomeDia(k) : t('Sem data');
        const total = k === '!' ? mostrarFaixa(somar(its, falta)) : soma ? brl(soma) : '';
        return `<div class="gs-cartao gs-grupo" data-mov="d:${esc(k)}"><div class="gs-grupo-cab"><h3>${esc(nome)}</h3><span>${esc(total)}</span></div><ul class="gs-itens">${its.map(linha).join('')}</ul></div>`;
      }).join('') || `<p class="gs-nada">${esc(filtro === 'todos' ? t('Nenhum gasto neste período.') : t('Nada em {filtro}', { filtro: t(FILTROS.find(x => x.id === filtro).nome) }))}</p>${filtro === 'todos' ? '' : `<button type="button" class="botao gs-ver-todos" data-acao="ver-todos" data-foco="vt">${esc(t('Ver todos'))}</button>`}`}
    </section>`;
  }

  function desenhar() {
    if (!atual) return;
    const { raiz, topo, total, tela } = atual;
    const todos = itens(), vazia = !todos.length && !App.busca;
    const { m, noMes, escopo } = recorte(todos);
    if (dia && dia.slice(0, 7) !== m) dia = null;
    atual.busca = App.busca;
    const f = FILTROS.find(x => x.id === filtro) || FILTROS[0];
    const base = escopo.filter(i => (cat === null || (i.categoria || '') === cat) && (!dia || diaPago(i) === dia));
    const anima = visto !== m;
    visto = m;

    let corpo;
    if (!todos.length) {
      corpo = App.busca
        ? `<div class="vazio">${icone('search')}<p class="vazio-tit">${esc(t('Nada encontrado para “{termo}”.', { termo: App.busca }))}</p><p class="vazio-txt">${esc(t('Confira a grafia ou limpe a busca.'))}</p><button type="button" class="botao" data-acao="limpar-busca" data-foco="limpar">${esc(t('Limpar busca'))}</button></div>`
        : vazio();
    } else {
      corpo = `${resumo(base)}${ritmo(m, noMes, anima)}
        <div class="gs-corpo">${categorias(noMes, escopo, m)}${extrato(base.filter(f.f), m, base)}</div>`;
    }

    const foco = App.u.chaveFoco(raiz);
    const rolagem = raiz.querySelector('.gs-cats');
    const lateral = rolagem ? rolagem.scrollLeft : 0;
    if (fecharSeletor) fecharSeletor();
    topo.innerHTML = `<div class="cabeca-txt"><h1 class="titulo-pagina">${esc(t('Gastos'))}</h1></div><div class="cabeca-ctl"><button type="button" class="botao" data-acao="novo-gasto" data-foco="ng">${icone('plus')} ${esc(t('Novo gasto'))}</button></div>`;
    const periodo = [dia ? App.u.fmtDiaMes(App.u.parse(dia)) : nomeMes(m), cat === null ? '' : nomeCat(cat)].filter(Boolean).join(' · ');
    const soma = gasto(noMes.filter(i => (cat === null || (i.categoria || '') === cat) && (!dia || diaPago(i) === dia)));
    const ultimo = todos.reduce((u, i) => { const x = (diaPago(i) || '').slice(0, 7); return x > u ? x : u; }, mesAtual());
    const seta = (acao, rotulo, d, off) => `<button type="button" class="gs-mes" data-acao="${acao}" data-foco="${acao}" aria-label="${esc(t(rotulo))}" title="${esc(t(rotulo))}"${off ? ' disabled' : ''}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></button>`;
    total.hidden = vazia;
    const nomeSo = dataMes(m).toLocaleDateString(App.u.locale, { month: 'long' });
    const escolhe = (tipo, texto, rotulo) => `<button type="button" class="gs-sel" data-acao="sel-${tipo}" data-foco="sel-${tipo}" aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(t(rotulo))}: ${esc(texto)}">${esc(texto)}</button>`;
    total.innerHTML = vazia ? '' : `<div class="gs-periodo" role="group" aria-label="${esc(t('Período'))}">${seta('mes-antes', 'Mês anterior', 'm12 5-5 5 5 5', false)}${escolhe('mes', nomeSo.charAt(0).toLocaleUpperCase(App.u.locale) + nomeSo.slice(1), 'Escolher mês')}${escolhe('ano', m.slice(0, 4), 'Escolher ano')}${seta('mes-depois', 'Próximo mês', 'm8 5 5 5-5 5', m >= ultimo)}</div>
      <p class="gs-rot-total">${esc(t('Gasto em {periodo}', { periodo }))}</p><p class="gs-valor-total" aria-live="polite">${esc(brl(soma))}</p>`;
    tela.innerHTML = corpo;
    raiz.classList.toggle('vazia', vazia);
    const ctx = [m, cat, dia, App.busca].join('|'), prog = tela.querySelector('.gs-prog');
    if (prog) {
      const pct = Number(prog.getAttribute('aria-valuenow')), antes = App.mov.valorAntes(atual, 'prog' + ctx, pct);
      if (pct && antes !== pct) App.mov.crescer(prog.firstElementChild, antes / pct);
    }
    const somaAntes = App.mov.valorAntes(atual, 'soma' + ctx, soma), sentido = atual.sentido;
    atual.sentido = 0;
    App.mov.deslizar(total.querySelector('.gs-valor-total'), sentido, sentido ? 0 : Math.sign(soma - somaAntes));
    const novaRolagem = raiz.querySelector('.gs-cats');
    if (novaRolagem) novaRolagem.scrollLeft = lateral;
    const viz = atual.vizinhos;
    atual.vizinhos = null;
    if (!App.u.focarChave(raiz, foco) && foco && viz) {
      const vivo = [...viz.depois, ...viz.antes].find(x => raiz.querySelector(`.gs-linha[data-id="${CSS.escape(x)}"]`));
      const prox = vivo ? raiz.querySelector(`[data-foco="b:${CSS.escape(vivo)}"], [data-foco="l:${CSS.escape(vivo)}"]`) : raiz.querySelector(`[data-foco="p:${filtro}"]`);
      if (prox) prox.focus();
    }
  }

  const animar = vale => App.mov.assentar(atual.raiz, '.gs-grupo, .gs-linha', desenhar, vale && atual.busca === App.busca);

  function focoDepoisDe(id) {
    const ids = [...atual.raiz.querySelectorAll('.gs-linha')].map(l => l.dataset.id);
    const n = ids.indexOf(id);
    if (n < 0) return null;
    return { depois: ids.slice(n + 1), antes: ids.slice(0, n).reverse() };
  }

  function alternarPago(id) {
    const i = App.itens.achar(id);
    if (!i || ehGasto(i)) return;
    if (i.pago) {
      const patch = { pago: false };
      if (i.valorPago != null && i.valorPago === auto(i)) patch.valorPago = null;
      App.itens.atualizar(id, patch);
    } else {
      const conferir = App.gastoRapido.vigiar(i);
      App.itens.atualizar(id, { pago: true, valorPago: i.valorPago ?? auto(i) ?? null });
      conferir(App.itens.achar(id));
    }
  }

  function clicar(ev) {
    const alvo = ev.target.closest('[data-acao], .gs-linha');
    if (!alvo || !atual || !atual.raiz.contains(alvo)) return;
    const acao = alvo.dataset.acao;
    if (acao === 'filtro') { filtro = alvo.dataset.f; return desenhar(); }
    if (acao === 'dia') { dia = dia === alvo.dataset.dia ? null : alvo.dataset.dia; return desenhar(); }
    if (acao === 'cat') { cat = cat === alvo.dataset.cat ? null : alvo.dataset.cat; return desenhar(); }
    if (acao === 'limpar' || acao === 'ver-todos') {
      if (acao === 'limpar') dia = cat = null; else filtro = 'todos';
      desenhar();
      const b = atual.raiz.querySelector(`[data-foco="p:${filtro}"]`);
      if (b) b.focus();
      return;
    }
    if (acao === 'mes-antes' || acao === 'mes-depois') {
      mes = outroMes(mes || mesAtual(), acao === 'mes-antes' ? -1 : 1);
      if (mes === mesAtual()) mes = null;
      dia = cat = null;
      atual.sentido = acao === 'mes-antes' ? -1 : 1;
      return desenhar();
    }
    if (acao === 'limites') return abrirLimites();
    if (acao === 'novo-gasto') return App.abrirGasto();
    if (acao === 'estilo') return escolherEstilo(alvo);
    if (acao === 'sel-mes' || acao === 'sel-ano') return abrirSeletor(acao.slice(4), alvo, itens());
    if (acao === 'editar-cats') { ev.preventDefault(); return App.ir('#/ajustes?secao=categorias'); }
    if (acao === 'pago') {
      const ctx = atual;
      ctx.vizinhos = focoDepoisDe(alvo.dataset.id);
      alternarPago(alvo.dataset.id);
      queueMicrotask(() => { ctx.vizinhos = null; });
      return;
    }
    if (acao === 'exemplo') return App.gastoRapido.preencher(alvo.textContent);
    if (acao === 'limpar-busca') {
      App.limparBusca();
      return App.emit('mudou');
    }
    if (acao === 'novo') return App.abrirItem(null, { janelaId: 'tarefas' });
    const item = App.itens.achar(alvo.dataset.id);
    if (item) App.abrirItem(item);
  }

  function teclar(ev) {
    const col = ev.target.closest('.gs-dia-col');
    if (!col) return;
    const todas = [...col.parentElement.children], k = todas.indexOf(col);
    const alvo = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: todas.length - 1 }[ev.key];
    if (alvo === undefined || !todas[alvo]) return;
    ev.preventDefault();
    col.tabIndex = -1;
    todas[alvo].tabIndex = 0;
    todas[alvo].focus();
  }

  let pedida = null;
  App.gastosTela = {
    limites: abrirLimites,
    ver(categoria) {
      pedida = categoria;
      if (App.rota.visao !== 'gastos') return App.ir('#/gastos');
      mes = dia = null;
      cat = pedida;
      pedida = null;
      desenhar();
    }
  };

  App.registrarVisao('gastos', {
    titulo: 'Gastos',
    render(el) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-gastos';
      raiz.innerHTML = '<div class="cabeca"></div><div class="gs-cima"><div class="gs-total"></div><div class="gs-rapido"></div></div><div class="gs-tela"></div>';
      el.append(raiz);
      const [topo, cima, tela] = raiz.children;
      const [total, rapido] = cima.children;
      atual = { raiz, topo, total, tela };
      mes = dia = null;
      cat = pedida;
      pedida = null;
      visto = '';
      raiz.addEventListener('click', clicar);
      raiz.addEventListener('keydown', teclar);
      App.gastoRapido.montar(rapido);
      desenhar();
    }
  });
  App.on('gasto', ({ item }) => {
    if (!atual || !atual.raiz.isConnected) return;
    const m = item.data.slice(0, 7), mesma = m === (mes || mesAtual()) && !dia && cat === null && filtro !== 'apagar';
    mes = m === mesAtual() ? null : m;
    dia = cat = null;
    if (filtro === 'apagar') filtro = 'todos';
    animar(mesma);
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) animar(true); });
  App.on('dia', () => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
(function () {
  'use strict';
  const { esc, icone, T, ehGasto, ehTarefa, decimais2 } = App.u;
  const t = App.t;
  Object.assign(App.I18N.en, {
    'Categoria do {n} item': 'Category of {n} item', 'Categoria de {n} itens': 'Category of {n} items',
    'Definir': 'Set', 'Somar': 'Add up', 'Porcentagem': 'Percent', 'Novo valor': 'New amount',
    'Como mudar': 'How to change', 'Mudar valor': 'Change amount', 'Mudar data': 'Change date', 'Aplicar a {n} item': 'Apply to {n} item', 'Aplicar a {n} itens': 'Apply to {n} items',
    'Use um número. Negativo diminui.': 'Use a number. A negative one lowers it.',
    '{n} item alterado': '{n} item changed', '{n} itens alterados': '{n} items changed',
    '{n} item duplicado': '{n} item duplicated', '{n} itens duplicados': '{n} items duplicated',
    '{n} item ficou como estava': '{n} item was left as it was', '{n} itens ficaram como estavam': '{n} items were left as they were'
  });

  const LIXO = () => `<button type="button" class="botao-icone perigo" data-sel="excluir" aria-label="${T('Excluir')}" title="${T('Excluir')}"`;
  const botoes = n => {
    const off = n ? '' : ' disabled';
    const um = (acao, ico, rotulo) => `<button type="button" class="botao" data-sel="${acao}" aria-haspopup="true"${off}>${icone(ico)}<span>${T(rotulo)}</span></button>`;
    return um('g-categoria', 'tag', 'Categoria') + um('g-data', 'cal', 'Data') + um('g-valor', 'gastos', 'Valor') + um('g-mais', 'mais', 'Mais') + `${LIXO()}${off}>${icone('lixeira')}</button>`;
  };

  const achar = ids => ids.map(id => App.itens.achar(id)).filter(i => i && !i.excluidoEm);
  const plural = (um, varios, n) => t(n === 1 ? um : varios, { n });

  function aplicar(itens, patchDe) {
    const lista = [], antes = [], conferir = [];
    for (const i of itens) {
      const patch = patchDe(i);
      if (!patch) continue;
      antes.push({ id: i.id, patch: Object.fromEntries(Object.keys(patch).map(k => [k, i[k] ?? null])) });
      conferir.push([i.id, App.gastoRapido.vigiar(i)]);
      lista.push({ id: i.id, patch });
    }
    const fora = itens.length - lista.length;
    App.selecao.sair();
    if (!lista.length) return App.toast(plural('{n} item ficou como estava', '{n} itens ficaram como estavam', fora));
    App.itens.atualizarLote(lista);
    App.salvarAgora();
    conferir.forEach(([id, fn]) => fn(App.itens.achar(id)));
    App.emit('mudou');
    App.toastDesfazer([plural('{n} item alterado', '{n} itens alterados', lista.length), fora ? plural('{n} item ficou como estava', '{n} itens ficaram como estavam', fora) : ''].filter(Boolean).join('. '), () => {
      App.itens.atualizarLote(antes);
      App.salvarAgora();
      App.emit('mudou');
    });
  }

  const abrirNo = (botao, itens) => {
    const r = botao.getBoundingClientRect();
    App.menu.abrir(r.left, r.top - 8, itens, botao);
  };

  function mudarCategoria(ids, nome) {
    if (nome) App.categoriasGasto.garantir(nome);
    aplicar(achar(ids), i => (i.categoria || '') === nome ? null : { categoria: nome, subcategoria: '' });
  }
  function categoria(ids, botao) {
    abrirNo(botao, [{ cab: plural('Categoria do {n} item', 'Categoria de {n} itens', ids.length) },
      ...App.categoriasGasto.nomes().map(n => ({ rotulo: n, fn: () => mudarCategoria(ids, n) })),
      { rotulo: t('Sem categoria'), fn: () => mudarCategoria(ids, '') }, 'sep',
      { rotulo: t('Nova categoria'), fn: () => App.folha({
        titulo: t('Nova categoria'), salvar: plural('Aplicar a {n} item', 'Aplicar a {n} itens', ids.length), classe: 'folha-edicao',
        html: `<div class="grupo"><label class="campo"><span>${T('Nome da categoria')}</span><input name="nome" required maxlength="40" autocomplete="off"></label></div>`,
        aoSalvar(f) {
          const nome = f.elements.nome.value.trim();
          f.elements.nome.setCustomValidity(nome ? '' : t('Escreva um nome.'));
          if (!f.reportValidity()) return false;
          mudarCategoria(ids, nome);
        }
      }) }]);
  }

  function data(ids) {
    App.folha({
      titulo: t('Mudar data'), salvar: plural('Aplicar a {n} item', 'Aplicar a {n} itens', ids.length), classe: 'folha-edicao',
      html: `<div class="grupo"><label class="campo"><span>${T('Data')}</span><input type="date" name="data" required value="${App.u.hoje()}"></label></div>`,
      aoSalvar(f) {
        const d = f.elements.data.value;
        if (!d) return false;
        aplicar(achar(ids), i => (ehGasto(i) || ehTarefa(i)) && i.data !== d ? { data: d } : null);
      }
    });
  }

  const lerNumero = txt => {
    const m = /^\s*([-−]?)\s*(.+?)\s*%?\s*$/.exec(String(txt ?? ''));
    if (!m) return null;
    const v = App.gastoRapido.lerValor(m[2]);
    return v === null ? null : m[1] ? -v : v;
  };
  const conta = (modo, n) => atualValor => {
    if (modo === 'definir') return n;
    if (atualValor == null) return null;
    const r = Math.round((modo === 'somar' ? atualValor + n : atualValor * (1 + n / 100)) * 100) / 100;
    return r > 0 && r <= App.u.GASTO_MAX ? r : null;
  };
  function patchValor(i, f) {
    if (ehGasto(i) || i.pago) {
      const v = f(i.valorPago ?? i.valorMax ?? i.valorMin);
      return v === null || v === i.valorPago ? null : { valorPago: v };
    }
    const min = f(i.valorMin ?? i.valorMax), max = f(i.valorMax ?? i.valorMin);
    return min === null || max === null || (min === i.valorMin && max === i.valorMax) ? null : { valorMin: min, valorMax: max };
  }
  function valor(ids) {
    const modos = [['definir', 'Definir'], ['somar', 'Somar'], ['pct', 'Porcentagem']];
    App.folha({
      titulo: t('Mudar valor'), salvar: plural('Aplicar a {n} item', 'Aplicar a {n} itens', ids.length), classe: 'folha-edicao',
      html: `<div class="aj-seg gs-modo" role="radiogroup" aria-label="${T('Como mudar')}">${modos.map(([v, r], k) => `<label class="aj-seg-op"><input type="radio" name="modo" value="${v}"${k ? '' : ' checked'}><span>${T(r)}</span></label>`).join('')}</div>
        <div class="grupo"><label class="campo"><span>${T('Novo valor')}</span><input name="valor" inputmode="decimal" autocomplete="off" maxlength="16"></label></div>
        <p class="gs-lim-ajuda">${T('Use um número. Negativo diminui.')}</p>`,
      aoMontar(dlg, f) { f.elements.valor.addEventListener('input', () => f.elements.valor.setCustomValidity('')); },
      aoSalvar(f) {
        const modo = f.elements.modo.value, n = lerNumero(f.elements.valor.value);
        const ruim = n === null || (modo === 'definir' && n <= 0);
        f.elements.valor.setCustomValidity(ruim ? t('Escreva um valor maior que zero, até 9.999.999.') : '');
        if (!f.reportValidity()) return false;
        aplicar(achar(ids), i => patchValor(i, conta(modo, n)));
      }
    });
  }

  const SO_DO_ORIGINAL = ['id', 'criadoEm', 'atualizadoEm', 'excluidoEm', 'ordem', 'ordemLista', 'gcalId', 'lembreteDisparadoEm', 'lembreteAdiadoAte', 'recorrencia', 'recorrenciaProx', 'recorrenciaOrig', 'recorrenciaDia'];
  function duplicar(ids) {
    const itens = achar(ids);
    App.selecao.sair();
    const novos = itens.map(i => {
      const copia = JSON.parse(JSON.stringify(i));
      SO_DO_ORIGINAL.forEach(k => delete copia[k]);
      return App.itens.criar(copia).id;
    });
    App.salvarAgora();
    App.emit('mudou');
    App.toastDesfazer(plural('{n} item duplicado', '{n} itens duplicados', novos.length), () => { novos.forEach(id => App.itens.apagar(id)); App.salvarAgora(); App.emit('mudou'); });
  }
  function copiar(ids) {
    const texto = achar(ids).map(i => [i.titulo, ehGasto(i) || i.pago ? App.u.brl(i.valorPago ?? i.valorMax ?? i.valorMin ?? 0) : App.u.faixa(i.valorMin, i.valorMax), i.categoria, i.data ? App.u.fmtData(i.data) : ''].filter(Boolean).join(' · ')).join('\n');
    App.selecao.sair();
    App.copiar(texto);
  }

  function acao(nome, ids, botao) {
    if (!nome.startsWith('g-') || !ids.length) return false;
    if (nome === 'g-categoria') categoria(ids, botao);
    else if (nome === 'g-data') data(ids);
    else if (nome === 'g-valor') valor(ids);
    else abrirNo(botao, [{ rotulo: t('Duplicar'), fn: () => duplicar(ids) }, { rotulo: t('Copiar'), fn: () => copiar(ids) }]);
    return true;
  }

  App.gastosLote = { botoes, acao };
})();
