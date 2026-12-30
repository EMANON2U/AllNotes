(function () {
  'use strict';
  const { norm, T, tem, movel, esc } = App.u;

  Object.assign(App.I18N.en, {
    'Gasto': 'Expense', 'Gasto rápido': 'Quick expense', 'Anotar': 'Add', '25 mercado': '25 groceries', 'Lançar gasto': 'Add expense',
    'Escreva o valor e o que foi.': 'Type the amount and what it was.', 'Ex.: uber 12,90 ontem': 'E.g.: uber 12.90 yesterday',
    'Não achei o valor. Ex.: 25 mercado.': 'I could not find the amount. E.g.: 25 groceries.',
    'O valor precisa ser maior que zero e até R$ 9.999.999.': 'The amount must be above zero and up to R$ 9,999,999.',
    'sem categoria': 'no category', 'Categoria do gasto': 'Expense category',
    '{valor} a pagar em {data}': '{valor} to pay on {data}', '{valor} lançado em {categoria}': '{valor} added to {categoria}', '{valor} lançado sem categoria': '{valor} added with no category',
    'Perto do limite de {mes}: {gasto} de {limite}': 'Near the limit for {mes}: {gasto} of {limite}', 'Limite de {mes} atingido: {gasto} de {limite}': 'Limit for {mes} reached: {gasto} of {limite}',
    'Passou do limite de {mes}: {gasto} de {limite}': 'Over the limit for {mes}: {gasto} of {limite}',
    'Valor': 'Amount', 'Alerta de limite: {categoria}': 'Limit alert: {categoria}', 'Não quero ver mais': 'Do not show again',
    'Para reativar o alerta, abra Ajustes e toque em Gastos.': 'To turn the alert back on, open Settings and tap Spending.',
    'Perto do limite': 'Near the limit', 'Limite atingido': 'Limit reached', 'Limite estourado': 'Over the limit',
    'Você usou {n}% do limite de {categoria} em {mes}.': 'You used {n}% of the {categoria} limit in {mes}.',
    '{valor} acima.': '{valor} over.', 'Último gasto: {titulo}, {valor}.': 'Latest expense: {titulo}, {valor}.',
    'Entendi': 'Got it', 'Ver os gastos': 'See expenses', 'Subir o limite': 'Raise the limit', 'Não quero ver este aviso': 'Do not show this alert',
    '{gasto} de {limite}, {n}%': '{gasto} of {limite}, {n}%', 'Perto do limite de {categoria}': 'Near the {categoria} limit', 'Limite de {categoria} atingido': '{categoria} limit reached', 'de {limite}': 'of {limite}'
  });

  const { GASTO_MAX, PALAVRAS_MAX } = App.u, TEXTO_MAX = 200, TITULO_MAX = 80;
  const DATA = '\u0001', VALOR = '\u0002';
  const FIM = '(?![\\p{L}\\p{N}])', INI = '(?<![\\p{L}\\p{N}])';
  const re = (fonte, f = 'iu') => new RegExp(fonte, f);
  const NUMERO = /\d+(?:[.,]\d+)*/g;
  const MOEDA_ANTES = re('(?:^|[^\\p{L}\\p{N}])(r\\$|\\$)\\s*([-−]?)$');
  const MOEDA_DEPOIS = re(`^\\s*(?:r?\\$(?!\\s*\\d)|(?:reais|real)${FIM})`);
  const MIL = re(`^\\s*mil${FIM}`), CENTAVOS = re(`^\\s*centavos?${FIM}`), E_CENTAVOS = re(`^\\s+e\\s+(\\d{1,2}\\s+centavos?|\\d{2})${FIM}`);
  const QUANTIDADE = re(`^\\s*(?:%|(?:x|vez|vezes|parcelas?|kg|kgs|quilos?|g|gr|gramas?|mg|l|lt|lts|litros?|ml|un|und|unid|unidades?|km|cm|mm|m|h|hs|horas?|min|minutos?|dias?|semanas?|m[eê]s|meses|anos?|pessoas?)${FIM})`);
  const NUMERADO = re('(?:#|(?:^|\\s)n[º°.])\\s*$');
  const VERBO = re('^\\s*(?:gastei|paguei|comprei|spent|paid|bought)\\s+');
  const CON_INICIO = 'de|do|da|dos|das|com|no|na|nos|nas|em|pra|para|pro|for|on|at|of';
  const CON_FIM = 'de|do|da|com|em|por|a|no|na|for|at|on';
  const PONTA = `[\\s${DATA}${VALOR},;:.=+–—-]*`;
  const RELATIVAS = [[re(`${INI}depois de amanh[ãa]${FIM}`), -2], [re(`(?<!(?<![\\p{L}])(?:de|da|do)\\s+(?:hoje\\s+(?:para|pra)\\s+)?)${INI}(?:amanh[ãa]|tomorrow)${FIM}`), -1], [re(`${INI}(?:anteontem|antes de ontem)${FIM}`), 2], [re(`${INI}(?:ontem|yesterday)${FIM}`), 1], [re(`${INI}(?:hoje|today)${FIM}`), 0]];
  const DIA_MES = re('(?<![\\p{L}\\p{N}/.,:-])(?:(?:no|em|na|do|de|on)\\s+)?(?:dia\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\p{L}\\p{N}/]|[.,]\\d)', 'giu');
  const DIA_SO = re(`(?<!(?<!\\d)1\\s*)${INI}(?:(?:no|em|do)\\s+)?dia\\s+(\\d{1,2})(?![\\p{L}\\p{N}/]|[.,:]\\d)`);
  const SEMANA = ['domingo', 'segunda', 'ter[çc]a', 'quarta', 'quinta', 'sexta', 's[áa]bado'];
  const GENERICAS = new Set(('de do da dos das com no na nos nas em por pra para pro um uma uns umas os as ao aos meu minha meus minhas seu sua e a o ' +
    'compra compras conta contas pagamento parcela parcelas gasto gastos vez vezes kg quilo quilos litro litros the of for my and').split(' '));

  const dataReal = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d ? App.u.iso(x) : null; };

  function centavosDe(txt) {
    const partes = txt.split(/[.,]/), seps = txt.replace(/\d/g, ''), ult = seps.slice(-1), fim = partes[partes.length - 1];
    const misto = seps.includes('.') && seps.includes(',');
    let grupos = partes, dec = '';
    if (misto ? seps.indexOf(ult) === seps.length - 1 : seps.length === 1 && fim.length <= 2) {
      if (fim.length > 2) return null;
      dec = fim;
      grupos = partes.slice(0, -1);
    } else if (misto) return null;
    if (grupos.length > 1 && (!/^[1-9]\d{0,2}$/.test(grupos[0]) || grupos.slice(1).some(g => g.length !== 3))) return null;
    const inteiro = grupos.join('').replace(/^0+(?=\d)/, '');
    if (inteiro.length > 12) return Infinity;
    return Number(inteiro) * 100 + Number(dec.padEnd(2, '0') || 0);
  }
  const lerValor = txt => {
    const m = /^\s*(?:r?\$\s*)?(\d+(?:[.,]\d+)*)\s*$/i.exec(String(txt ?? ''));
    const c = m ? centavosDe(m[1]) : null;
    return c > 0 && c <= GASTO_MAX ? c / 100 : null;
  };

  const PASSADO = re(`${INI}(?:gastei|paguei|comprei|spent|paid|bought)${FIM}`);
  const maisPerto = (antes, depois, hoje) => (!antes || (depois && App.u.noites(hoje, depois) < App.u.noites(antes, hoje)) ? depois : antes);

  function acharData(texto, hoje, ordem) {
    const cobrir = (m, data) => ({ data, texto: `${texto.slice(0, m.index)} ${DATA} ${texto.slice(m.index + m[0].length)}` });
    const [ha, hm, hd] = hoje.split('-').map(Number);
    for (const m of texto.matchAll(DIA_MES)) {
      if (m[0].trim() === '1/2') continue;
      const [d, mes] = ordem === 'mdy' ? [Number(m[2]), Number(m[1])] : [Number(m[1]), Number(m[2])];
      if (m[3]) {
        const data = dataReal(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), mes, d);
        if (data) return cobrir(m, data);
        continue;
      }
      let antes = null, depois = null;
      for (let a = ha; a > ha - 9 && !antes; a--) { const data = dataReal(a, mes, d); if (data && data <= hoje) antes = data; }
      const explicita = /^\s*(?:dia|em|no|na|on)\s/i.test(m[0]) || (m[1].length === 2 && m[2].length === 2);
      for (let a = ha; explicita && !PASSADO.test(texto) && a < ha + 9 && !depois; a++) { const data = dataReal(a, mes, d); if (data && data > hoje) depois = data; }
      if (antes || depois) return cobrir(m, maisPerto(antes, depois, hoje));
    }
    for (const [r, n] of RELATIVAS) { const m = r.exec(texto); if (m) return cobrir(m, App.u.somarDias(hoje, -n)); }
    const so = DIA_SO.exec(texto);
    if (so) {
      let antes = null, depois = null;
      for (let k = 0; k < 12; k++) {
        const de = new Date(ha, hm - 1 - k, 1), para = new Date(ha, hm - 1 + k, 1);
        const a = dataReal(de.getFullYear(), de.getMonth() + 1, Number(so[1])), b = dataReal(para.getFullYear(), para.getMonth() + 1, Number(so[1]));
        if (!antes && a && a <= hoje) antes = a;
        if (!depois && b && b > hoje && !PASSADO.test(texto)) depois = b;
      }
      if (antes || depois) return cobrir(so, maisPerto(antes, depois, hoje));
    }
    const semana = new Date(ha, hm - 1, hd).getDay();
    for (let i = 0; i < 7; i++) {
      const solto = i === 0 || i === 6 ? '' : `(?:\\s*-?\\s*feira${FIM}|\\s+passada${FIM}|(?=(?:[\\s.,;$]|\\d|r\\$|reais${FIM}|mil${FIM})*$))`;
      const m = re(`${INI}(?:(?:na|no|nesta|neste|[úu]ltim[ao])\\s+)?${SEMANA[i]}${FIM}${solto}(?:\\s+passad[ao]${FIM})?`).exec(texto);
      if (m) return cobrir(m, App.u.somarDias(hoje, -((semana - i + 7) % 7 || 7)));
    }
    return { data: hoje, texto };
  }

  function acharValor(texto) {
    const achados = [];
    for (const m of texto.matchAll(NUMERO)) {
      let ini = m.index, fim = ini + m[0].length, nivel, negativo = false;
      const antes = texto.slice(0, ini), depois = () => texto.slice(fim);
      const consumir = r => { const x = r.exec(depois()); if (x) fim += x[0].length; return x; };
      let centavos = centavosDe(m[0]);
      if (centavos === null) continue;
      const marca = MOEDA_ANTES.exec(antes);
      if (marca) { negativo = !!marca[2]; ini = antes.length - marca[0].length + marca[0].indexOf(marca[1]); }
      const sinal = /(?:^|\s)[-−]$/.exec(texto.slice(0, ini));
      if (sinal) { negativo = true; ini--; }
      const vizinho = texto.slice(0, ini).slice(-2);
      if (!marca && vizinho && !/(?:[\s(=+;\u0001]|(?:^|\D):|\D,)$/.test(vizinho)) continue;
      if (NUMERADO.test(antes)) continue;
      nivel = centavos % 100 || /[.,]/.test(m[0]) ? 2 : 1;
      if (consumir(MIL)) { centavos *= 1000; nivel = 2; }
      else if (!/[.,]/.test(m[0]) && consumir(CENTAVOS)) { centavos /= 100; nivel = 3; }
      const x = MOEDA_DEPOIS.exec(depois());
      if (x && !(/real/i.test(x[0]) && centavos !== 100)) {
        fim += x[0].length;
        nivel = 3;
        const resto = centavos % 100 ? null : consumir(E_CENTAVOS);
        if (resto) centavos += parseInt(resto[1], 10);
      }
      if (marca) nivel = 3;
      if (nivel < 3 && QUANTIDADE.test(depois())) continue;
      if (!/^(?:$|[\s);!?\u0001]|[.,:](?!\d))/.test(depois())) continue;
      achados.push({ ini, fim, nivel, centavos: negativo ? -centavos : centavos });
    }
    if (!achados.length) return null;
    const topo = Math.max(...achados.map(a => a.nivel)), iguais = achados.filter(a => a.nivel === topo);
    const comeco = re(`^(?:${VERBO.source})?${PONTA}$`), final = re(`^${PONTA}$`);
    return iguais.find(a => final.test(texto.slice(a.fim))) || iguais.find(a => comeco.test(texto.slice(0, a.ini))) || iguais[iguais.length - 1];
  }

  function limparTitulo(texto) {
    const s = texto.replace(VERBO, `${DATA} `)
      .replace(re(`\\s(?:de|por|for)\\s+(?=${VALOR})`, 'giu'), ' ')
      .replace(re(`^${PONTA}[${DATA}${VALOR}]${PONTA}(?:(?:${CON_INICIO})\\s+)+`), '')
      .replace(re(`\\s(?:${CON_FIM})\\s*[${DATA}${VALOR}]${PONTA}$`), '')
      .replace(re(`[${DATA}${VALOR}]`, 'gu'), ' ').replace(/\s+/g, ' ')
      .replace(/^[\s,;:.=+–—-]+|[\s,;:=+–—-]+$|(?<!\.)\.$/g, '').trim();
    const letras = [...s];
    return letras.length ? (letras[0].toLocaleUpperCase('pt-BR') + letras.slice(1, TITULO_MAX).join('')).trim() : '';
  }

  const palavras = s => norm(s).match(/[\p{L}\p{N}]+/gu) || [];
  const singular = p => (p.length >= 4 && p.endsWith('s') ? p.slice(0, -1) : p);
  const contem = (frase, nome) => nome.length > 0 && frase.some((x, i) => nome.every((n, k) => frase[i + k] !== undefined && singular(frase[i + k]) === singular(n)));
  function maisLongo(frase, nomes) {
    let melhor = null;
    for (const x of nomes) {
      const ps = palavras(x.nome), peso = ps.join('').length;
      if (contem(frase, ps) && (!melhor || peso > melhor.peso)) melhor = { ...x, peso };
    }
    return melhor;
  }
  function acharCategoria(titulo, categorias, aprendido) {
    const frase = palavras(titulo), nomes = Object.keys(categorias);
    const subsDe = c => (Array.isArray(categorias[c].subs) ? categorias[c].subs : []).map(nome => ({ nome, categoria: c }));
    const cat = maisLongo(frase, nomes.map(nome => ({ nome })));
    if (cat) { const s = maisLongo(frase, subsDe(cat.nome)); return { categoria: cat.nome, subcategoria: s ? s.nome : '', origem: 'nome' }; }
    const sub = maisLongo(frase, nomes.flatMap(subsDe));
    if (sub) return { categoria: sub.categoria, subcategoria: sub.nome, origem: 'subcategoria' };
    for (const p of frase) if (tem(aprendido, p) && tem(categorias, aprendido[p])) return { categoria: aprendido[p], subcategoria: '', origem: 'aprendida' };
    return { categoria: '', subcategoria: '', origem: '' };
  }
  function palavraPrincipal(titulo, categorias) {
    const nomes = new Set(Object.keys(categorias).flatMap(c => [c, ...(Array.isArray(categorias[c].subs) ? categorias[c].subs : [])]).map(n => palavras(n).map(singular).join(' ')));
    return palavras(titulo).find(p => /\p{L}/u.test(p) && p.length >= 2 && p.length <= 40 && !GENERICAS.has(p) && !nomes.has(singular(p))) || '';
  }

  function interpretar(texto, hojeISO, categorias, aprendido, opc = {}) {
    const limpo = String(texto ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, TEXTO_MAX).trim();
    const nada = erro => ({ ok: false, erro, centavos: 0, valor: null, titulo: '', categoria: '', subcategoria: '', origem: '', data: hojeISO });
    if (!limpo) return nada('valor');
    const d = acharData(limpo, hojeISO, opc.ordem);
    const v = acharValor(d.texto);
    if (!v) return nada('valor');
    if (!(v.centavos > 0) || v.centavos > GASTO_MAX) return nada('limite');
    const centavos = Math.round(v.centavos);
    const titulo = limparTitulo(`${d.texto.slice(0, v.ini)} ${VALOR} ${d.texto.slice(v.fim)}`);
    return { ok: true, erro: '', centavos, valor: centavos / 100, titulo, data: d.data, ...acharCategoria(titulo, categorias || {}, aprendido || {}) };
  }

  const reais = n => 'R$ ' + App.u.decimais2(n);
  const categorias = () => App.categoriasGasto.mapa();
  const lerTexto = txt => interpretar(txt, App.u.hoje(), categorias(), App.estado.prefs.gastoPalavras, { ordem: App.u.ordemData() });

  function aprender(titulo, categoria) {
    const cats = categorias(), p = palavraPrincipal(titulo, cats);
    if (!p) return;
    const mapa = {};
    for (const [k, c] of Object.entries(App.estado.prefs.gastoPalavras || {})) if (k !== p && tem(cats, c)) mapa[k] = c;
    if (categoria) mapa[p] = categoria;
    for (const k of Object.keys(mapa).slice(0, Math.max(0, Object.keys(mapa).length - PALAVRAS_MAX))) delete mapa[k];
    App.estado.prefs.gastoPalavras = mapa;
    App.salvar();
  }

  const rascunho = { texto: '', categoria: null };
  let campo = null, timer = 0, assinatura = '';

  const opcoes = sel => App.u.opcoes([['', App.t('Sem categoria')], ...App.categoriasGasto.nomes().map(n => [n, n])], sel);
  const assinar = () => JSON.stringify([App.idioma(), ...App.categoriasGasto.nomes()]);
  const quando = data => { const r = App.u.rotuloData(data); return Math.abs(App.u.dias(data)) <= 1 ? r.toLowerCase() : r; };
  function ler() {
    const r = lerTexto(campo.input.value);
    if (r.ok && rascunho.categoria !== null) Object.assign(r, { categoria: rascunho.categoria, subcategoria: r.categoria === rascunho.categoria ? r.subcategoria : '' });
    return r;
  }
  function mostrarErro(chave) {
    campo.erro.textContent = chave ? App.t(chave) : '';
    campo.erro.hidden = !chave;
    if (chave) campo.input.setAttribute('aria-invalid', 'true'); else campo.input.removeAttribute('aria-invalid');
  }
  function pintar() {
    clearTimeout(timer);
    if (!campo) return;
    const r = ler();
    const texto = r.ok ? [reais(r.valor), App.u.curto(r.titulo) || App.t('Gasto'), App.u.curto(r.categoria) || App.t('sem categoria'), quando(r.data), ...(r.data > App.u.hoje() ? [App.t('a pagar')] : [])].join(' · ') : '';
    if (campo.previa.textContent !== texto) campo.previa.textContent = texto;
    campo.form.classList.toggle('lido', r.ok);
    campo.cat.hidden = !r.ok;
    if (r.ok) campo.select.value = r.categoria;
  }
  function atualizarOpcoes() {
    if (!campo || !campo.form.isConnected || assinar() === assinatura) return;
    assinatura = assinar();
    if (rascunho.categoria && !tem(categorias(), rascunho.categoria)) rascunho.categoria = null;
    campo.select.innerHTML = opcoes(campo.select.value);
    pintar();
  }
  const FRASE_AVISO = { perto: 'Perto do limite de {mes}: {gasto} de {limite}', atingido: 'Limite de {mes} atingido: {gasto} de {limite}', acima: 'Passou do limite de {mes}: {gasto} de {limite}' };
  const TITULO_AVISO = { perto: 'Perto do limite', atingido: 'Limite atingido', acima: 'Limite estourado' };
  function avisoLimite(it) {
    const s = App.categoriasGasto.situacao(it.categoria, App.u.diaPago(it).slice(0, 7));
    if (!s || s.estado === 'dentro') return null;
    const mes = App.u.parse(App.u.diaPago(it)).toLocaleDateString(App.u.locale, { month: 'long' });
    return { ...s, mes, pct: Math.floor(Math.round(s.gasto * 100) * 100 / Math.round(s.limite * 100)), texto: App.t(FRASE_AVISO[s.estado], { mes, gasto: reais(s.gasto), limite: reais(s.limite) }) };
  }
  const alertaLigado = () => App.estado.prefs.gastoAlerta80 !== false;
  function definirAlerta(on) {
    if (on) delete App.estado.prefs.gastoAlerta80; else App.estado.prefs.gastoAlerta80 = false;
    App.salvar();
  }
  const NIVEIS = ['discreto', 'normal', 'forte'];
  const porcentagem = () => App.estado.prefs.gastoAlertaPct || 80;
  const intensidade = () => App.estado.prefs.gastoAlertaNivel || 'normal';
  const lerPorcentagem = v => { const m = /^\s*(\d{1,3})\s*%?\s*$/.exec(String(v ?? '')), n = m ? Number(m[1]) : 0; return n >= 1 && n <= 100 ? n : null; };
  function definirPorcentagem(n) {
    if (n === 80) delete App.estado.prefs.gastoAlertaPct; else App.estado.prefs.gastoAlertaPct = n;
    App.salvar();
  }
  function definirIntensidade(v) {
    if (!NIVEIS.includes(v)) return;
    if (v === 'normal') delete App.estado.prefs.gastoAlertaNivel; else App.estado.prefs.gastoAlertaNivel = v;
    App.salvar();
  }
  const contado = i => (i && i.pago && i.categoria && App.u.diaPago(i) && !i.excluidoEm
    ? { categoria: i.categoria, mes: App.u.diaPago(i).slice(0, 7), valor: i.valorPago ?? i.valorMax ?? i.valorMin ?? 0 } : null);
  const barraAlerta = a => {
    const total = Math.max(a.gasto, a.limite), cheio = Math.min(a.gasto, a.limite) / total * 100;
    return `<span class="gm-barra" aria-hidden="true"><b style="width:${cheio}%"></b>${a.estado === 'acima' ? `<i style="width:${100 - cheio}%"></i>` : ''}</span>`;
  };
  function faixaAlerta(categoria, a) {
    document.querySelectorAll('.gm-faixa').forEach(x => x.remove());
    const el = document.createElement('div');
    el.className = 'gm-faixa';
    el.setAttribute('role', 'status');
    el.innerHTML = `${App.u.icone('alerta')}<div class="gm-faixa-txt"><p class="gm-faixa-tit">${esc(App.t(a.estado === 'atingido' ? 'Limite de {categoria} atingido' : 'Perto do limite de {categoria}', { categoria: App.u.curto(categoria) }))}</p>
      <p>${esc(App.t('{gasto} de {limite}, {n}%', { gasto: reais(a.gasto), limite: reais(a.limite), n: a.pct }))}</p>${barraAlerta(a)}</div>
      <button type="button" class="botao-icone" aria-label="${T('Fechar aviso')}" title="${T('Fechar aviso')}">${App.u.icone('x')}</button>`;
    let timer = 0;
    const sair = () => { clearTimeout(timer); el.remove(); };
    const armar = () => { clearTimeout(timer); timer = setTimeout(sair, 6000); };
    el.querySelector('button').addEventListener('click', sair);
    ['mouseenter', 'focusin'].forEach(n => el.addEventListener(n, () => clearTimeout(timer)));
    ['mouseleave', 'focusout'].forEach(n => el.addEventListener(n, armar));
    document.body.append(el);
    armar();
  }
  function ultimoGasto(categoria, mes) {
    return App.ativos(App.estado.itens).filter(i => { const c = contado(i); return c && c.categoria === categoria && c.mes === mes; })
      .sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)))[0] || null;
  }
  function abrirAlerta(categoria, aviso, item) {
    if (document.querySelector('dialog.folha-alerta[open]')) return;
    const forte = aviso.estado === 'acima' || intensidade() === 'forte';
    if (!forte && intensidade() === 'discreto') return faixaAlerta(categoria, aviso);
    const id = App.u.id('ga');
    const ultimo = item || ultimoGasto(categoria, App.u.hoje().slice(0, 7));
    const frase = forte
      ? [aviso.estado === 'acima' ? App.t('{valor} acima.', { valor: reais(aviso.sobra) }) : aviso.texto + '.', ultimo ? App.t('Último gasto: {titulo}, {valor}.', { titulo: App.u.curto(ultimo.titulo), valor: reais(contado(ultimo) ? contado(ultimo).valor : 0) }) : ''].filter(Boolean).join(' ')
      : App.t('Você usou {n}% do limite de {categoria} em {mes}.', { n: aviso.pct, categoria: App.u.curto(categoria), mes: aviso.mes });
    let calou = false, depois = null;
    const nota = `<p class="gm-nota ${aviso.estado}" id="${id}">${esc(frase)}</p>`;
    const valor = `<p class="gm-valor"><strong>${esc(reais(aviso.gasto))}</strong> <span>${esc(App.t('de {limite}', { limite: reais(aviso.limite) }))}</span></p>${barraAlerta(aviso)}`;
    App.folha({
      titulo: App.t(TITULO_AVISO[aviso.estado]), salvar: App.t('Entendi'), classe: 'folha-gasto folha-alerta' + (forte ? ' forte-alerta' : ''), sujo: () => false, avisosAtras: true,
      html: forte ? `<p class="gm-sub">${esc(App.u.curto(categoria))}, ${esc(aviso.mes)}</p>${valor}${nota}` : `${nota}${valor}`,
      aoMontar(dlg, f) {
        const pe = f.querySelector('.folha-pe'), calar = pe.querySelector('[data-fechar]'), entendi = pe.querySelector('[type=submit]');
        calar.textContent = App.t('Não quero ver este aviso');
        calar.classList.add('gm-calar');
        calar.addEventListener('click', () => { calou = true; definirAlerta(false); });
        const extra = (rotulo, fn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'link';
          b.textContent = App.t(rotulo);
          b.addEventListener('click', () => { depois = fn; dlg.close(); });
          pe.insertBefore(b, entendi);
        };
        extra('Ver os gastos', () => App.gastosTela.ver(categoria));
        if (forte) extra('Subir o limite', () => App.gastosTela.limites());
        pe.append(calar);
        dlg.setAttribute('aria-describedby', id);
        f.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.repeat) ev.preventDefault(); });
        if (forte) {
          f.querySelector('.folha-topo h2').insertAdjacentHTML('afterbegin', App.u.icone('alerta'));
          requestAnimationFrame(() => App.mov.tremer(f));
          if (App.u.movel() && !App.u.reduzMovimento() && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([180, 80, 180]);
        }
        entendi.focus();
      },
      aoFechar() {
        if (calou) setTimeout(() => App.toast(App.t('Para reativar o alerta, abra Ajustes e toque em Gastos.')), 0);
        if (depois) setTimeout(depois, 0);
      }
    });
  }
  function vigiar(item) {
    const antes = contado(item);
    return depois => {
      const agora = contado(depois);
      if (!agora || !agora.valor || (antes && antes.categoria === agora.categoria && antes.mes === agora.mes && agora.valor <= antes.valor)) return;
      const aviso = alertaLigado() && App.modulos.ligado('gastos') && avisoLimite(depois);
      if (aviso) setTimeout(() => abrirAlerta(agora.categoria, aviso, depois), 0);
    };
  }
  function lancar() {
    const texto = campo.input.value, corrigida = rascunho.categoria !== null, r = ler();
    if (!r.ok) {
      mostrarErro(r.erro === 'limite' ? 'O valor precisa ser maior que zero e até R$ 9.999.999.' : 'Não achei o valor. Ex.: 25 mercado.');
      campo.input.focus();
      App.mov.tremer(campo.caixa);
      return;
    }
    gravar(r, texto, corrigida);
  }
  function registrar(r, desfeito) {
    const futuro = r.data > App.u.hoje();
    if (r.categoria) App.categoriasGasto.garantir(r.categoria, r.subcategoria);
    const comum = { titulo: r.titulo || App.t('Gasto'), categoria: r.categoria, subcategoria: r.subcategoria, data: r.data };
    const it = App.itens.criar(futuro ? { ...comum, tipo: 'tarefa', janelaId: 'tarefas', noLista: true, noKanban: false, valorMin: r.valor, valorMax: r.valor, pago: false }
      : { ...comum, tipo: 'gasto', valorPago: r.valor });
    if (!futuro) App.emit('gasto', { item: it });
    App.toastDesfazer(App.t(futuro ? '{valor} a pagar em {data}' : r.categoria ? '{valor} lançado em {categoria}' : '{valor} lançado sem categoria', { valor: reais(r.valor), categoria: App.u.curto(r.categoria), data: App.u.fmtData(r.data) }), () => { App.itens.apagar(it.id); if (desfeito) desfeito(); });
    App.realcar(it.id, { rolar: false });
    vigiar(null)(it);
  }
  function gravar(r, texto, corrigida) {
    if (corrigida) aprender(r.titulo, r.categoria);
    limpar();
    campo.input.focus();
    registrar(r, () => {
      if (rascunho.texto || !campo || !campo.form.isConnected) return;
      campo.input.value = rascunho.texto = texto;
      rascunho.categoria = corrigida ? r.categoria : null;
      pintar();
      campo.input.focus();
    });
  }
  function limpar() {
    campo.input.value = rascunho.texto = '';
    rascunho.categoria = null;
    mostrarErro('');
    pintar();
  }

  function montar(el) {
    const id = App.u.id('gr');
    const form = document.createElement('form');
    form.className = 'gr';
    form.noValidate = true;
    form.innerHTML = `<label class="gr-rot" for="${id}">${T('Gasto rápido')}</label>
      <div class="gr-caixa"><input type="text" id="${id}" name="gasto" class="gr-campo" placeholder="${T('25 mercado')}" maxlength="${TEXTO_MAX}" autocomplete="off" enterkeyhint="send" aria-describedby="${id}e ${id}p ${id}d" data-foco="gr:campo">
        <button type="submit" class="gr-enviar" title="${T('Lançar gasto')}">${T('Anotar')}</button></div>
      <p class="gr-erro" id="${id}e" role="alert" hidden></p>
      <div class="gr-pe"><p class="gr-dica" id="${id}d">${T('Escreva o valor e o que foi.')}<span class="gr-dica-ex"> ${T('Ex.: uber 12,90 ontem')}</span></p>
        <p class="gr-previa" id="${id}p" aria-live="polite"></p>
        <label class="gr-cat" hidden><span>${T('Categoria')}</span><select name="categoria" aria-label="${T('Categoria do gasto')}">${opcoes('')}</select></label></div>`;
    el.append(form);
    campo = { form, caixa: form.querySelector('.gr-caixa'), input: form.querySelector('.gr-campo'), erro: form.querySelector('.gr-erro'), previa: form.querySelector('.gr-previa'), cat: form.querySelector('.gr-cat'), select: form.querySelector('select') };
    assinatura = assinar();
    campo.input.value = rascunho.texto;
    campo.input.addEventListener('input', () => {
      rascunho.texto = campo.input.value;
      if (!rascunho.texto.trim()) rascunho.categoria = null;
      if (!campo.erro.hidden) mostrarErro('');
      clearTimeout(timer);
      timer = setTimeout(pintar, rascunho.texto.trim() ? 180 : 0);
    });
    campo.select.addEventListener('change', () => { rascunho.categoria = campo.select.value; pintar(); });
    form.addEventListener('mousedown', ev => { if (ev.target.closest('.gr-enviar')) ev.preventDefault(); });
    form.addEventListener('submit', ev => { ev.preventDefault(); lancar(); });
    pintar();
  }
  function focar() {
    let voltas = 0;
    const tentar = () => {
      if (!campo || !campo.form.isConnected) return;
      if (document.querySelector('dialog[open]') && voltas++ < 20) { setTimeout(tentar, 50); return; }
      campo.input.focus({ preventScroll: movel() });
    };
    tentar();
  }
  function preencher(texto) {
    if (!campo) return;
    campo.input.value = rascunho.texto = texto;
    rascunho.categoria = null;
    mostrarErro('');
    pintar();
    focar();
  }
  const caixaAvisos = document.getElementById('toast');
  if (caixaAvisos) caixaAvisos.addEventListener('mousedown', ev => { if (campo && document.activeElement === campo.input) ev.preventDefault(); });

  App.on('mudou', atualizarOpcoes);
  App.gastoRapido = { lerValor, reais, aprender, montar, focar, preencher, vigiar, alertaLigado, definirAlerta, porcentagem, definirPorcentagem, lerPorcentagem, intensidade, definirIntensidade, registrar };
})();
