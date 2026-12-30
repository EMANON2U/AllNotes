(function () {
  'use strict';
  const { esc, T } = App.u;

  Object.assign(App.I18N.en, {
    'Formatação': 'Formatting', 'Subtítulo': 'Subtitle', 'Negrito': 'Bold', 'Itálico': 'Italic', 'Lista com marcadores': 'Bulleted list',
    'Lista numerada': 'Numbered list', 'Caixa de marcar': 'Checkbox', 'Escreva aqui': 'Write here',
    'Bloco selecionado. Aperte de novo para apagar.': 'Block selected. Press again to delete it.',
    'A nota mudou enquanto o link era escrito. Feche e selecione o texto de novo.': 'The note changed while you were adding the link. Close this and select the text again.',
    'Editar link': 'Edit link', 'Tirar link': 'Remove link', 'Texto do link': 'Link text', 'Endereço do link': 'Link address',
    'Digite um endereço válido, como exemplo.com.br.': 'Enter a valid address, such as example.com.'
  });

  const MAX_LINHA = 20000, MAX_LINHAS = 3000, MAX_HTML = 2000000, PASSOS = 100, JUNTAR = 800, MARCA = '\u0002';
  const TIPO_INTERNO = 'text/x-allnotes';

  const RE_Q = /^(?:\s{0,3}>\s?)+/;
  const RE_H = /^\s{0,3}(#{1,6})\s+/;
  const RE_HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
  const RE_ITEM = /^(\s*)(?:([-*+])|(\d+)([.)]))(\s+)(?:\[([ xX])\](\s+))?/;
  const RE_CERCA = /^\s*(```|~~~)/;
  const temCerca = t => /^(?:\s{0,3}>\s?)*\s*(?:```|~~~)/m.test(t);

  function partes(linha) {
    const q = (linha.match(RE_Q) || [''])[0], r = linha.slice(q.length);
    if (RE_HR.test(r)) return { t: 'hr', q, pre: linha, corpo: '' };
    const h = r.match(RE_H);
    if (h) return { t: 'h' + h[1].length, q, pre: q + h[0], corpo: r.slice(h[0].length) };
    const m = r.match(RE_ITEM);
    if (!m) return { t: 'p', q, pre: q, corpo: r };
    return { t: m[6] ? 'task' : m[3] ? 'ol' : 'ul', q, ind: m[1], marca: m[2], num: m[3], ponto: m[4], vao: m[5], feita: !!m[6] && m[6] !== ' ', pre: q + m[0], corpo: r.slice(m[0].length) };
  }
  const daLista = p => p.t === 'ul' || p.t === 'ol' || p.t === 'task';
  const comNumero = (p, n) => p.pre.slice(0, p.q.length + p.ind.length) + n + p.pre.slice(p.q.length + p.ind.length + p.num.length);
  function continuacao(p) {
    if (!daLista(p)) return p.q;
    return p.q + p.ind + (p.num ? (p.num.length > 9 ? p.num : Number(p.num) + 1) + p.ponto : p.marca) + p.vao + (p.t === 'task' ? '[ ] ' : '');
  }

  const igual = (a, b) => a.m === b.m && a.a === b.a;
  function juntar(runs) {
    const s = [];
    for (const r of runs) {
      if (!r.t) continue;
      const u = s[s.length - 1];
      if (u && igual(u, r)) u.t += r.t; else s.push({ ...r });
    }
    return s;
  }
  const semMarca = r => !r.m && !r.a;
  function aparar(runs) {
    let lista = juntar(runs);
    for (const k of 'bis') {
      if (!lista.some(r => r.m.includes(k))) continue;
      const nova = [];
      for (let i = 0; i < lista.length;) {
        if (!lista[i].m.includes(k)) { nova.push(lista[i++]); continue; }
        let j = i;
        while (j < lista.length && lista[j].m.includes(k)) j++;
        const grupo = lista.slice(i, j), fora = r => ({ ...r, m: r.m.replace(k, '') }), antes = [], depois = [];
        while (grupo.length) {
          const n = grupo[0].t.match(/^\s*/)[0].length;
          if (n) antes.push(fora({ ...grupo[0], t: grupo[0].t.slice(0, n) }));
          if (n < grupo[0].t.length) { grupo[0] = { ...grupo[0], t: grupo[0].t.slice(n) }; break; }
          grupo.shift();
        }
        while (grupo.length) {
          const u = grupo.length - 1, n = grupo[u].t.trimEnd().length;
          if (n < grupo[u].t.length) depois.unshift(fora({ ...grupo[u], t: grupo[u].t.slice(n) }));
          if (n) { grupo[u] = { ...grupo[u], t: grupo[u].t.slice(0, n) }; break; }
          grupo.pop();
        }
        nova.push(...antes, ...grupo, ...depois);
        i = j;
      }
      lista = juntar(nova);
    }
    return lista;
  }
  const chave = runs => JSON.stringify(aparar(runs).map(r => [r.t, r.m, r.a]));
  const tamanho = runs => runs.reduce((n, r) => n + r.t.length, 0);
  function corte(runs, ini, fim = Infinity) {
    const s = [];
    let p = 0;
    for (const r of runs) {
      const a = Math.max(0, ini - p), b = Math.min(r.t.length, fim - p);
      if (b > a) s.push({ ...r, t: r.t.slice(a, b) });
      p += r.t.length;
    }
    return s;
  }

  const TAG_MARCA = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', DEL: 's', S: 's', STRIKE: 's', CODE: 'c' };
  const somar = (m, k) => (m.includes(k) ? m : [...m + k].sort().join(''));
  function marcasDe(no, m) {
    const k = Object.hasOwn(TAG_MARCA, no.tagName) ? TAG_MARCA[no.tagName] : '', e = no.style, peso = e ? e.fontWeight : '';
    let r = k ? somar(m, k) : m;
    if (peso) r = peso === 'bold' || peso === 'bolder' || Number(peso) >= 600 ? somar(r, 'b') : r.replace('b', '');
    if (e && e.fontStyle) r = e.fontStyle === 'normal' ? r.replace('i', '') : somar(r, 'i');
    return r;
  }
  function ler(no, m = '', a = '', s = []) {
    for (const f of no.childNodes) {
      if (f.nodeType === 3) s.push({ t: f.data, m, a });
      else if (f.nodeType === 1 && f.tagName !== 'BR') ler(f, marcasDe(f, m), f.tagName === 'A' && f.dataset.auto === undefined ? f.getAttribute('href') || a : a, s);
    }
    return s;
  }
  function pintar(el, corpo) {
    el.innerHTML = App.md.inline(corpo);
    el.querySelectorAll('a').forEach(a => { if (a.textContent === a.getAttribute('href')) a.dataset.auto = ''; });
  }
  const lerMd = corpo => { const d = document.createElement('div'); pintar(d, corpo); return ler(d); };

  const ORDEM = ['b', 's', 'i', 'a', 'c'];
  function escrever(runs, i, b) {
    const tem = (r, k) => (k === 'a' ? !!r.a : r.m.includes(k));
    let s = '';
    for (let x = 0; x < runs.length;) {
      let melhor = '', fim = x + 1;
      for (const k of ORDEM) {
        if (!tem(runs[x], k)) continue;
        let j = x + 1;
        while (j < runs.length && tem(runs[j], k) && (k !== 'a' || runs[j].a === runs[x].a)) j++;
        if (!melhor || j > fim) { melhor = k; fim = j; }
      }
      if (!melhor) { s += runs[x++].t; continue; }
      const dentro = escrever(runs.slice(x, fim).map(r => (melhor === 'a' ? { ...r, a: '', t: r.t.replace(/\[/g, '(').replace(/\]/g, ')') } : { ...r, m: r.m.replace(melhor, '') })), i, b);
      if (melhor === 'a') s += `[${dentro}](${runs[x].a})`;
      else { const f = { b, i, s: '~~', c: '`' }[melhor]; s += f + dentro + f; }
      x = fim;
    }
    return s;
  }
  function mdDe(brutos) {
    if (brutos.every(semMarca)) return brutos.map(r => r.t).join('');
    const runs = aparar(brutos), alvo = chave(runs);
    const jeitos = [['*', '**'], ['_', '**'], ['_', '__'], ['*', '__']];
    if (runs.some(r => r.m.includes('b') && r.m.includes('i'))) jeitos.unshift(jeitos[1]);
    for (const [i, b] of jeitos) {
      const md = escrever(runs, i, b);
      if (chave(lerMd(md)) === alvo) return md;
    }
    return escrever(runs, ...jeitos[0]);
  }

  const PULAR = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TITLE', 'HEAD', 'META', 'LINK', 'SVG', 'MATH', 'IFRAME', 'OBJECT', 'EMBED', 'VIDEO', 'AUDIO', 'CANVAS', 'SELECT', 'TEXTAREA', 'BUTTON', 'INPUT', 'IMG']);
  const BLOCO = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'UL', 'OL', 'BLOCKQUOTE', 'TABLE', 'TBODY', 'THEAD', 'TR', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'NAV', 'ASIDE', 'PRE', 'HR', 'DL', 'DT', 'DD', 'FIGURE', 'FIGCAPTION', 'ADDRESS', 'FORM', 'FIELDSET', 'DETAILS', 'SUMMARY']);
  const SOLTO = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'TABLE', 'PRE', 'HR']);
  const urlSegura = u => {
    const t = String(u || '').trim().replace(/[()"'<>\\\s]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
    return App.md.urlOk(t) ? t : '';
  };
  const marcaPre = el => ['```', '~~~'].find(m => !el.textContent.includes(m));
  function deHtml(raiz, cru) {
    const saida = [];
    let linha = [], pre = '', base = '';
    const fechar = () => {
      let runs = juntar(linha), vao = true;
      linha = [];
      if (!cru) {
        if (/^#/.test(pre.slice(base.length))) runs = runs.map(r => ({ ...r, m: r.m.replace('b', '') }));
        runs = runs.map(r => {
          const t = r.t.replace(/[\s\u00a0]+/g, ' ').slice(vao && /^[\s\u00a0]/.test(r.t) ? 1 : 0);
          if (t) vao = t.endsWith(' ');
          return { ...r, t: t.replace(/\ue000/g, ' ').replace(/\ue001/g, '\t') };
        }).filter(r => r.t);
        const u = runs[runs.length - 1];
        if (u) u.t = u.t.trimEnd();
      }
      if (!tamanho(runs)) return;
      saida.push(pre + mdDe(runs));
      pre = base;
    };
    const respiro = () => { if (!cru && saida.length && saida[saida.length - 1].trim()) saida.push(base.trimEnd()); };
    const bloco = (f, m, a, c) => {
      const tag = f.tagName, solto = SOLTO.has(tag) && !c.nivel, antes = saida.length, fora = base;
      fechar();
      if (solto) respiro();
      if (tag === 'HR') saida.push(base + '---');
      else if (tag === 'PRE' && !cru && marcaPre(f)) saida.push(...[marcaPre(f), ...f.textContent.replace(/\n$/, '').split('\n'), marcaPre(f)].map(l => base + l));
      else if (tag === 'UL' || tag === 'OL') {
        if (!c.nivel) respiro();
        anda(f, m, a, { nivel: (c.nivel || 0) + 1, ordem: tag === 'OL' ? { n: 0 } : null, fixo: c.fixo });
        fechar();
        if (!c.nivel) respiro();
      } else {
        if (tag === 'BLOCKQUOTE') pre = base += '> ';
        else if (/^H[1-6]$/.test(tag)) pre = base + '#'.repeat(Number(tag[1])) + ' ';
        else if (tag === 'LI') {
          const caixa = f.querySelector(':scope > input[type=checkbox], :scope > :is(label, p, div, span) > input[type=checkbox]');
          pre = base + '  '.repeat(Math.max(0, (c.nivel || 1) - 1)) + (caixa ? `- [${caixa.hasAttribute('checked') ? 'x' : ' '}] ` : c.ordem ? `${++c.ordem.n}. ` : '- ');
        }
        if (cru && f.dataset.pre !== undefined) pre = f.dataset.pre;
        const vazio = pre;
        anda(f, marcasDe(f, m), a, c);
        fechar();
        if (cru && saida.length === antes) saida.push(vazio);
      }
      pre = base = fora;
      if (solto) respiro();
    };
    function anda(no, m, a, c) {
      const ws = cru ? '' : no.tagName === 'PRE' ? 'pre' : (no.style && no.style.whiteSpace) || '';
      if (ws) c = { ...c, fixo: ws.startsWith('pre') || ws === 'break-spaces' };
      for (const f of no.childNodes) {
        if (f.nodeType === 3) {
          if (!c.fixo) { linha.push({ t: f.data.replace(/\n/g, ' '), m, a }); continue; }
          f.data.split(/\r?\n/).forEach((t, i) => {
            if (i) { if (linha.length) fechar(); else saida.push(base.trimEnd()); }
            if (t) linha.push({ t: t.replace(/[ \u00a0]/g, '\ue000').replace(/\t/g, '\ue001'), m, a });
          });
          continue;
        }
        if (f.nodeType !== 1 || PULAR.has(f.tagName.toUpperCase())) continue;
        if (f.tagName === 'BR') {
          if (linha.length) fechar();
          else if (cru) { if (f.nextSibling) saida.push(pre); }
          else if (saida.length && (c.fixo || saida[saida.length - 1].trim())) saida.push(base.trimEnd());
        } else if (cru && inteira(f)) { fechar(); saida.push(fonte(f)); }
        else if (BLOCO.has(f.tagName)) bloco(f, m, a, c);
        else {
          const href = f.tagName === 'A' ? f.getAttribute('href') || '' : '', url = !cru ? urlSegura(href) : f.dataset.auto === undefined ? href : '';
          anda(f, marcasDe(f, m), url && url !== f.textContent.trim() ? url : a, c);
          if ((f.tagName === 'TD' || f.tagName === 'TH') && f.nextElementSibling) linha.push({ t: ' | ', m: '', a: '' });
        }
      }
    }
    anda(raiz, '', '', {});
    fechar();
    while (!cru && saida.length && !saida[saida.length - 1]) saida.pop();
    return saida.join('\n');
  }

  const originais = new WeakMap(), fontes = new WeakMap();
  const ehBloco = el => el.classList.contains('ed-bloco');
  const inteira = el => ehBloco(el) || (el.classList.contains('ed-l') && !el.querySelector([...BLOCO].join()) && [...el.querySelectorAll('br')].every(br => el.textContent === '' ? !br.nextSibling && !br.previousSibling : !br.nextSibling));
  function fonte(el) {
    if (ehBloco(el)) return el.dataset.fonte;
    if (fontes.has(el)) return fontes.get(el);
    const pre = el.dataset.pre || '', o = originais.get(el);
    let s;
    if (o && o.cru) s = pre + el.textContent;
    else { const runs = ler(el); s = pre + (o && o.chave === chave(runs) ? o.corpo : mdDe(runs)); }
    fontes.set(el, s);
    return s;
  }
  function vestir(el, p) {
    el.dataset.pre = p.pre;
    el.dataset.t = p.t;
    const q = (p.q.match(/>/g) || []).length;
    if (q) { el.dataset.q = q; el.style.setProperty('--q', String(q)); } else { delete el.dataset.q; el.style.removeProperty('--q'); }
    if (p.num) el.dataset.n = p.num + p.ponto; else delete el.dataset.n;
    if (p.t === 'task') { el.dataset.feita = String(p.feita); el.dataset.rotulo = App.t(p.feita ? 'Tarefa concluída' : 'Tarefa pendente'); } else { delete el.dataset.feita; delete el.dataset.rotulo; }
    if (p.t[0] === 'h') { el.setAttribute('role', 'heading'); el.setAttribute('aria-level', String(Math.min(6, Number(p.t[1]) + 2))); } else { el.removeAttribute('role'); el.removeAttribute('aria-level'); }
  }
  const especial = (l, p) => p.t === 'hr' || RE_CERCA.test(l.replace(RE_Q, '')) || (p.t === 'p' && App.md.ehVideo(p.corpo));
  function novaLinha(src) {
    let p = partes(src);
    if (p.t === 'hr') p = { t: 'p', q: '', pre: '', corpo: src };
    const el = document.createElement('div');
    el.className = 'ed-l';
    vestir(el, p);
    if (p.corpo) {
      pintar(el, p.corpo);
      const runs = ler(el), o = { corpo: p.corpo, chave: chave(runs), cru: false };
      if (runs.some(r => !semMarca(r)) ? chave(lerMd(mdDe(runs))) !== o.chave : el.textContent !== p.corpo) { el.textContent = p.corpo; o.cru = true; }
      originais.set(el, o);
    } else el.append(document.createElement('br'));
    return el;
  }
  function novoBloco(src) {
    const el = document.createElement('div');
    el.className = 'ed-bloco';
    el.contentEditable = 'false';
    el.dataset.fonte = src;
    el.innerHTML = App.md.html(src);
    return el;
  }
  function elementos(texto) {
    const linhas = texto.split('\n'), s = [];
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i], q = (l.match(RE_Q) || [''])[0], cerca = l.slice(q.length).match(RE_CERCA);
      if (cerca) {
        let fim = i + 1;
        while (fim < linhas.length && (!q || RE_Q.test(linhas[fim])) && linhas[fim].replace(q ? RE_Q : '', '').trim().slice(0, 3) !== cerca[1]) fim++;
        if (fim >= linhas.length || (q && !RE_Q.test(linhas[fim]))) { s.push(novaLinha(l)); continue; }
        s.push(novoBloco(linhas.slice(i, fim + 1).join('\n')));
        i = fim;
      } else {
        s.push(especial(l, partes(l)) ? novoBloco(l) : novaLinha(l));
      }
    }
    return s;
  }

  const svg = p => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const BOTOES = [
    { b: 'h1', nome: 'Título', tecla: 'Ctrl + Alt + 1', rotulo: true, svg: '<path d="M4 6V4h12v2M10 4v12M7.5 16h5"/>' },
    { b: 'h2', nome: 'Subtítulo', tecla: 'Ctrl + Alt + 2', rotulo: true, svg: '<path d="M6 9V7.5h8V9M10 7.5V16M8.3 16h3.4"/>' },
    { b: 'b', nome: 'Negrito', tecla: 'Ctrl + B', svg: '<path stroke-width="2" d="M6.5 4h4.2a2.9 2.9 0 0 1 0 5.8H6.5zM6.5 9.8h5a3.1 3.1 0 0 1 0 6.2h-5z"/>', grupo: true },
    { b: 'i', nome: 'Itálico', tecla: 'Ctrl + I', svg: '<path d="M8.5 4h6M5.5 16h6M11.8 4 8.2 16"/>' },
    { b: 'ul', nome: 'Lista com marcadores', tecla: 'Ctrl + Shift + 8', svg: '<path d="M8 5.5h8.5M8 10h8.5M8 14.5h8.5"/><path stroke-width="2.6" d="M4 5.5h.01M4 10h.01M4 14.5h.01"/>', grupo: true },
    { b: 'ol', nome: 'Lista numerada', tecla: 'Ctrl + Shift + 7', svg: '<path d="M8.5 5.5h8M8.5 10h8M8.5 14.5h8M3.2 4.2 4.4 3.5v4M3.2 12.9c.3-.9 2.2-.9 2.2.3 0 .9-2.2 1.6-2.2 2.8h2.3"/>' },
    { b: 'task', nome: 'Caixa de marcar', tecla: 'Ctrl + Shift + 9', svg: '<rect x="3.5" y="3.5" width="13" height="13" rx="3"/><path d="m6.8 10.2 2.2 2.2 4.2-4.6"/>' },
    { b: 'a', nome: 'Link', tecla: 'Ctrl + K', svg: '<path d="M8.6 11.4a3 3 0 0 0 4.3 0l2.6-2.6a3 3 0 0 0-4.3-4.3l-.9.9M11.4 8.6a3 3 0 0 0-4.3 0l-2.6 2.6a3 3 0 0 0 4.3 4.3l.9-.9"/>', grupo: true },
    { b: 'desfazer', nome: 'Desfazer', tecla: 'Ctrl + Z', svg: '<path d="M7 4 3.5 7.5 7 11M3.5 7.5h8a4.5 4.5 0 0 1 0 9H8"/>', grupo: true }
  ];
  const barraHtml = () => BOTOES.map((x, i) => `<button type="button" class="ed-bt${x.grupo ? ' ed-novo-grupo' : ''}" data-edb="${x.b}" tabindex="${i ? -1 : 0}" aria-label="${T(x.nome)}" title="${T(x.nome)} (${x.tecla})"${x.b === 'a' || x.b === 'desfazer' ? '' : ' aria-pressed="false"'}>${svg(x.svg)}${x.rotulo ? `<span class="ed-rot">${T(x.nome)}</span>` : ''}</button>`).join('');

  function criar({ area, barra, aviso, rotulo, cabe, recusar, mudou }) {
    let ultimo = '', salva = { ini: { l: 0, o: 0 }, fim: { l: 0, o: 0 }, vazia: true }, antes = salva, linhaAtual = null, compondo = false, preso = false, mandando = false, emLote = false, escolhido = null;
    let desfaz = [], refaz = [], tipoPasso = '', horaPasso = 0;
    const mexidas = new WeakSet();
    const observar = new MutationObserver(invalidar);

    const filhos = () => area.children;
    const linhaDe = no => { while (no && no.parentNode !== area) no = no.parentNode; return no && no.nodeType === 1 ? no : null; };
    const larg = el => (ehBloco(el) ? 0 : el.textContent.length);
    const info = el => partes((el.dataset.pre || '') + 'x');
    const limitar = p => { const l = Math.min(Math.max(0, p.l), filhos().length - 1); return { l, o: Math.min(p.o, larg(filhos()[l])) }; };
    const antesDe = (a, b) => a.l < b.l || (a.l === b.l && a.o <= b.o);

    function invalidar(lista) {
      for (const r of lista) { const el = r.target === area ? null : linhaDe(r.target); if (el) fontes.delete(el); }
    }
    function texto() {
      invalidar(observar.takeRecords());
      return [...filhos()].filter(el => !(el.dataset.prov && !el.dataset.pre && !el.textContent)).map(fonte).join('\n');
    }
    function posDe(no, off) {
      if (no === area) {
        const n = filhos().length;
        return off >= n ? { l: n - 1, o: larg(filhos()[n - 1]) } : { l: off, o: 0 };
      }
      const el = linhaDe(no);
      if (!el) return { l: 0, o: 0 };
      const l = [...filhos()].indexOf(el);
      if (ehBloco(el)) return { l, o: 0 };
      const r = document.createRange();
      r.setStart(el, 0);
      r.setEnd(no, off);
      return { l, o: r.toString().length };
    }
    function pontoDe({ l, o }) {
      const el = filhos()[l];
      if (ehBloco(el)) return [area, l];
      const anda = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n, ultimoNo = null;
      while ((n = anda.nextNode())) { if (o <= n.length) return [n, o]; o -= n.length; ultimoNo = n; }
      return ultimoNo ? [ultimoNo, ultimoNo.length] : [el, 0];
    }
    function sel() {
      const s = getSelection();
      if (!s.rangeCount || !area.contains(s.anchorNode) || !area.contains(s.focusNode)) return { ...salva, ini: limitar(salva.ini), fim: limitar(salva.fim) };
      const a = posDe(s.anchorNode, s.anchorOffset), f = posDe(s.focusNode, s.focusOffset), ordem = antesDe(a, f);
      return { ini: ordem ? a : f, fim: ordem ? f : a, vazia: s.isCollapsed };
    }
    function por(ini, fim = ini) {
      ini = limitar(ini); fim = limitar(fim);
      if (document.activeElement !== area) area.focus({ preventScroll: true });
      getSelection().setBaseAndExtent(...pontoDe(ini), ...pontoDe(fim));
      salva = { ini, fim, vazia: ini.l === fim.l && ini.o === fim.o };
      linhaAtual = filhos()[ini.l];
      verCaret();
    }
    function caixaDoCaret() {
      const s = getSelection();
      if (!s.rangeCount || !area.contains(s.focusNode)) return null;
      const r = document.createRange();
      r.setStart(s.focusNode, s.focusOffset);
      const el = linhaDe(s.focusNode);
      return r.getClientRects()[0] || (el && el.getBoundingClientRect()) || null;
    }
    function posicionar(c = caixaDoCaret()) {
      if (getComputedStyle(barra).position !== 'absolute') { barra.style.removeProperty('top'); barra.style.removeProperty('left'); return; }
      const pai = barra.offsetParent;
      if (!pai || !c) return;
      const p = pai.getBoundingClientRect(), folga = parseFloat(getComputedStyle(barra).marginTop) || 0;
      barra.style.top = Math.round(c.bottom - p.top - folga + 8) + 'px';
      barra.style.left = Math.round(Math.max(0, Math.min(area.getBoundingClientRect().left - p.left, p.width - barra.offsetWidth))) + 'px';
    }
    function verCaret() {
      const c = caixaDoCaret();
      if (!c) return;
      posicionar(c);
      const vv = window.visualViewport, b = barra.getBoundingClientRect(), embaixo = getComputedStyle(barra).position === 'fixed';
      const chao = embaixo && b.height ? b.top - 8 : (vv ? vv.offsetTop + vv.height : innerHeight) - (embaixo ? 24 : b.height + 104);
      if (c.bottom > chao) scrollBy(0, c.bottom - chao); else if (c.top < 8) scrollBy(0, c.top - 8);
    }

    function arrumar() {
      const f = filhos();
      if (!f.length) area.append(novaLinha(''));
      const prov = () => { const el = novaLinha(''); el.dataset.prov = '1'; return el; };
      if (ehBloco(f[0])) f[0].before(prov());
      if (ehBloco(f[f.length - 1])) f[f.length - 1].after(prov());
      let pilha = [];
      for (const el of f) {
        if (ehBloco(el)) { pilha = []; continue; }
        const p = info(el);
        if (!daLista(p)) { if (el.textContent && !/^\s/.test(el.textContent)) pilha = []; el.style.removeProperty('--nv'); continue; }
        while (pilha.length && pilha[pilha.length - 1] >= p.ind.length) pilha.pop();
        el.style.setProperty('--nv', String(Math.min(5, pilha.length)));
        pilha.push(p.ind.length);
      }
      vazio();
    }
    function vazio() {
      const f = filhos();
      area.classList.toggle('ed-vazio', f.length === 1 && !f[0].textContent && !f[0].dataset.pre && !ehBloco(f[0]));
    }
    function montar(t) { area.replaceChildren(...elementos(t)); arrumar(); }
    function encaixar(l, n, novos) {
      const ref = filhos()[l], velhos = Array.from({ length: n }, (x, i) => filhos()[l + i]);
      ref.before(...novos);
      velhos.forEach(v => v.remove());
      if (!emLote) arrumar();
    }
    const trocar = (l, n, ...fontesNovas) => encaixar(l, n, fontesNovas.map(novaLinha));

    function guardar(tipo) {
      const agora = Date.now();
      antes = sel();
      if (tipo && tipo === tipoPasso && agora - horaPasso < JUNTAR) { horaPasso = agora; return; }
      desfaz.push({ texto: ultimo, sel: antes });
      if (desfaz.length > PASSOS) desfaz.shift();
      refaz = [];
      tipoPasso = tipo;
      horaPasso = agora;
    }
    function voltar(de, para) {
      let e;
      while ((e = de.pop()) && e.texto === ultimo);
      if (!e) { estado(); return; }
      para.push({ texto: ultimo, sel: sel() });
      montar(e.texto);
      por(e.sel.ini, e.sel.fim);
      ultimo = e.texto;
      tipoPasso = '';
      mudou(ultimo);
      estado();
    }
    function depois() {
      const t = texto();
      if (t !== ultimo) {
        if (!cabe(t)) {
          montar(ultimo);
          por(antes.ini, antes.fim);
          recusar();
          estado();
          return false;
        }
        if (!desfaz.length) desfaz.push({ texto: ultimo, sel: antes });
        ultimo = t;
        mudou(t);
      }
      vazio();
      estado();
      return true;
    }
    function agir(fn) {
      if (compondo) return;
      guardar('');
      fn(sel());
      depois();
    }

    function vizinhaOl(i, passo) {
      const f = filhos(), p = info(f[i]);
      for (let j = i + passo; f[j] && !ehBloco(f[j]); j += passo) {
        const x = info(f[j]);
        if (!daLista(x) || x.q !== p.q || x.ind.length < p.ind.length) return -1;
        if (x.ind.length === p.ind.length) return x.t === 'ol' ? j : -1;
      }
      return -1;
    }
    const numero = i => { const el = filhos()[i], p = el && !ehBloco(el) && info(el); return p && p.t === 'ol' ? Number(p.num) : NaN; };
    function deslocar(i, de, para) {
      for (; i >= 0 && numero(i) === de; i = vizinhaOl(i, 1), de++, para++) vestir(filhos()[i], partes(comNumero(info(filhos()[i]), para) + 'x'));
    }

    function apagar(s) {
      const f = filhos(), { ini, fim } = s, a = f[ini.l], b = f[fim.l];
      if (ini.l === fim.l) {
        if (ehBloco(a)) { trocar(ini.l, 1, ''); por({ l: ini.l, o: 0 }); return; }
        const r = ler(a);
        trocar(ini.l, 1, a.dataset.pre + mdDe([...corte(r, 0, ini.o), ...corte(r, fim.o)]));
        por(ini);
        return;
      }
      const fica = !ini.o && !ehBloco(b) && larg(b) > fim.o, prox = fica ? fim.l : fim.l + 1, tirados = [];
      if (!Number.isNaN(numero(prox))) for (let i = vizinhaOl(prox, -1); i >= ini.l + (ini.o ? 1 : 0); i = vizinhaOl(i, -1)) tirados.unshift(numero(i));
      const de = numero(prox), seguida = tirados.length && tirados.every((n, i) => n === tirados[0] + i) && de === tirados[0] + tirados.length;
      const esq = ini.o ? corte(ler(a), 0, ini.o) : [], preA = ini.o ? a.dataset.pre : '';
      if (ehBloco(b)) trocar(ini.l, fim.l - ini.l, preA + mdDe(esq));
      else if (!ini.o && !fim.o) trocar(ini.l, fim.l - ini.l + 1, larg(b) || fim.l < f.length - 1 ? fonte(b) : '');
      else {
        const dir = corte(ler(b), fim.o);
        trocar(ini.l, fim.l - ini.l + 1, (ini.o ? preA : tamanho(dir) ? b.dataset.pre : '') + mdDe([...esq, ...dir]));
      }
      por(ini);
      if (seguida) deslocar(fica ? ini.l : ini.l + 1, de, tirados[0]);
    }
    function inserirTexto(t) {
      const { l, o } = sel().ini, el = filhos()[l];
      if (ehBloco(el)) { el.after(novaLinha(t)); arrumar(); por({ l: l + 1, o: larg(filhos()[l + 1]) }); return; }
      const r = ler(el), esq = corte(r, 0, o), viz = esq[esq.length - 1];
      trocar(l, 1, el.dataset.pre + mdDe([...esq, { t, m: viz ? viz.m : '', a: '' }, ...corte(r, o)]));
      por({ l, o: o + t.length });
    }
    function reavaliar(el) {
      if (ehBloco(el) || !el.isConnected) return el;
      const src = fonte(el);
      if (RE_CERCA.test(src.replace(RE_Q, ''))) return el;
      const nova = elementos(src)[0];
      if (!ehBloco(nova) && nova.dataset.pre === (el.dataset.pre || '') && nova.textContent === el.textContent && chave(ler(nova)) === chave(ler(el)) && nova.querySelectorAll('a').length === el.querySelectorAll('a').length) return el;
      el.replaceWith(nova);
      arrumar();
      return nova;
    }
    function quebrar(s) {
      if (!s.vazia) { apagar(s); s = sel(); }
      const { l } = s.ini;
      let { o } = s.ini, el = filhos()[l];
      if (!ehBloco(el) && o === larg(el)) { el = reavaliar(el); o = larg(el); }
      const onde = [...filhos()].indexOf(el);
      if (ehBloco(el)) {
        if (!(filhos()[onde + 1] && filhos()[onde + 1].dataset.prov)) { el.after(novaLinha('')); arrumar(); }
        por({ l: onde + 1, o: 0 });
        return;
      }
      const p = info(el), n = larg(el);
      if (!n && (p.t !== 'p' || p.q)) { trocar(onde, 1, daLista(p) ? p.q : ''); por({ l: onde, o: 0 }); return; }
      delete el.dataset.prov;
      const seg = p.num ? vizinhaOl(onde, 1) : -1, repete = seg >= 0 && numero(seg) === Number(p.num), nova = repete ? p.pre : continuacao(p);
      if (!o && n) { el.before(novaLinha(p.num ? p.pre : nova)); arrumar(); }
      else if (o === n) { el.after(novaLinha(nova)); arrumar(); }
      else { const r = ler(el); trocar(onde, 1, el.dataset.pre + mdDe(corte(r, 0, o)), nova + mdDe(corte(r, o))); }
      if (p.num && p.num.length < 10 && !repete) {
        const k = Number(p.num);
        if (!o && n) deslocar(onde + 1, k, k + 1); else deslocar(vizinhaOl(onde + 1, 1), k + 1, k + 2);
      }
      por({ l: onde + 1, o: 0 });
    }
    function escolher(el) {
      if (escolhido === el) { escolhido = null; return true; }
      largar();
      escolhido = el;
      el.classList.add('ed-escolhido');
      aviso.textContent = App.t('Bloco selecionado. Aperte de novo para apagar.');
      return false;
    }
    function largar() { if (escolhido) escolhido.classList.remove('ed-escolhido'); escolhido = null; }
    function noBloco() {
      const s = sel(), el = filhos()[s.ini.l];
      if (!s.vazia || !el || !ehBloco(el)) return false;
      if (escolher(el)) agir(() => { trocar(s.ini.l, 1, ''); por({ l: s.ini.l, o: 0 }); });
      return true;
    }
    function juntarAntes({ ini: { l } }) {
      const el = filhos()[l], p = info(el), corpo = fonte(el).slice(el.dataset.pre.length);
      if (p.t !== 'p' || p.q) { trocar(l, 1, (p.t === 'p' ? '' : p.q) + corpo); por({ l, o: 0 }); if (p.num) deslocar(l + 1, Number(p.num) + 1, 1); return; }
      const ant = filhos()[l - 1];
      if (!ant) return;
      const o = larg(ant);
      if (ehBloco(ant)) {
        if (!larg(el) && !el.dataset.prov) { trocar(l, 1); por({ l, o: 0 }); } else if (escolher(ant)) { trocar(l - 1, 1); por({ l: l - 1, o: 0 }); }
        return;
      }
      if (!o && !ant.dataset.pre) { trocar(l - 1, 1); por({ l: l - 1, o: 0 }); return; }
      if (!larg(el)) trocar(l, 1); else trocar(l - 1, 2, ant.dataset.pre + mdDe([...ler(ant), ...ler(el)]));
      por({ l: l - 1, o });
    }
    function juntarDepois({ ini: { l } }) {
      const el = filhos()[l], prox = filhos()[l + 1], o = larg(el);
      if (!prox) return;
      const k = numero(l + 1);
      if (ehBloco(prox)) {
        if (!o && !el.dataset.pre && !el.dataset.prov) { trocar(l, 1); por({ l, o: 0 }); } else if (escolher(prox)) { trocar(l + 1, 1); por({ l, o }); }
        return;
      }
      if (!larg(prox)) trocar(l + 1, 1);
      else if (!o && !el.dataset.pre) trocar(l, 1);
      else trocar(l, 2, el.dataset.pre + mdDe([...ler(el), ...ler(prox)]));
      por({ l, o });
      if (k) deslocar(l + 1, k + 1, k);
    }

    const alvos = s => {
      const f = filhos(), idx = [];
      for (let i = s.ini.l; i <= s.fim.l; i++) if (!ehBloco(f[i]) && !(i === s.fim.l && i > s.ini.l && !s.fim.o)) idx.push(i);
      const cheios = idx.filter(i => larg(f[i]));
      return cheios.length ? cheios : idx.slice(0, 1);
    };
    const eTipo = (el, t) => (t === 'h2' ? /^h[2-6]$/.test(el.dataset.t) : el.dataset.t === t);
    function mudarTipo(t) {
      agir(s => {
        const idx = alvos(s), f = filhos();
        if (!idx.length) return;
        const tirar = idx.every(i => eTipo(f[i], t));
        for (const i of idx) {
          if (!tirar && t !== 'ol' && f[i].dataset.t === t) continue;
          const el = f[i], p = info(el), corpo = fonte(el).slice(el.dataset.pre.length), ind = daLista(p) ? p.ind : '';
          const pre = p.q + (tirar ? '' : t === 'h1' ? '# ' : t === 'h2' ? '## ' : ind + { ul: '- ', ol: '1. ', task: '- [ ] ' }[t]);
          emLote = true;
          trocar(i, 1, pre + (tirar ? corpo : corpo.trimStart()));
          emLote = false;
        }
        arrumar();
        if (t === 'ol' && !tirar) for (const i of idx) { const a = vizinhaOl(i, -1); vestir(f[i], partes(comNumero(info(f[i]), a < 0 ? 1 : numero(a) + 1) + 'x')); }
        por(s.ini, s.fim);
      });
    }
    function trechos(s) {
      const v = [];
      for (let l = s.ini.l; l <= s.fim.l; l++) {
        const el = filhos()[l];
        if (ehBloco(el)) continue;
        const a = l === s.ini.l ? s.ini.o : 0, b = l === s.fim.l ? s.fim.o : larg(el);
        if (b > a) v.push({ l, a, b, el });
      }
      return v;
    }
    function asteriscos({ el, a, b }) {
      const t = el.textContent, e = (i, passo) => t[i] === '*' && i >= 0 && i < t.length ? 1 + e(i + passo, passo) : 0;
      while (a < b && /[\s*]/.test(t[a])) a++;
      while (b > a && /[\s*]/.test(t[b - 1])) b--;
      const n = a < b ? Math.min(e(a - 1, -1), e(b, 1)) : 0;
      return { t, a, b, n, m: (n >= 2 ? 'b' : '') + (n % 2 ? 'i' : '') };
    }
    function marcasDoTrecho(x) {
      const k = asteriscos(x), r = corte(ler(x.el), x.a, x.b).filter(y => y.t.trim());
      return k.n ? [{ t: k.t.slice(k.a, k.b), m: ['b', 'i'].reduce((m, c) => (r.every(y => y.m.includes(c)) ? somar(m, c) : m), k.m) }] : r;
    }
    const todoMarcado = (v, m) => { const r = v.flatMap(marcasDoTrecho); return !!r.length && r.every(x => x.m.includes(m)); };
    function marcar(m) {
      if (compondo) return;
      const s = sel();
      if (s.vazia) {
        if (document.activeElement !== area) por(s.ini);
        mandando = true;
        document.execCommand(m === 'b' ? 'bold' : 'italic');
        mandando = false;
        estado();
        return;
      }
      agir(() => {
        const v = trechos(s), tirar = todoMarcado(v, m), ini = { ...s.ini }, fim = { ...s.fim };
        for (const { l, a, b, el } of v) {
          const r = ler(el), k = asteriscos({ el, a, b }), lado = m === 'b' ? 2 : 1, antigo = el.textContent.length;
          if (!tirar && k.m.includes(m)) continue;
          const soltos = tirar && k.m.includes(m);
          const meio = corte(r, a, b).map(x => ({ ...x, m: tirar ? x.m.replace(m, '') : somar(x.m, m) }));
          const sinal = '*'.repeat(Math.max(0, k.n - lado)), partesNovas = soltos ? [...corte(r, 0, k.a - k.n), { t: sinal, m: '', a: '' }, ...corte(r, k.a, k.b), { t: sinal, m: '', a: '' }, ...corte(r, k.b + k.n)] : [...corte(r, 0, a), ...meio, ...corte(r, b)];
          emLote = true;
          trocar(l, 1, el.dataset.pre + mdDe(partesNovas));
          emLote = false;
          const desvio = (filhos()[l].textContent.length - antigo) / 2;
          if (l === s.ini.l && desvio) ini.o = k.a + desvio;
          if (l === s.fim.l && desvio) fim.o = k.b + desvio;
        }
        arrumar();
        por(ini, fim);
      });
    }
    function alternarCaixa(el) {
      const p = info(el);
      if (p.t !== 'task' || compondo) return;
      guardar('');
      const i = p.pre.lastIndexOf('[');
      vestir(el, partes(p.pre.slice(0, i + 1) + (p.feita ? ' ' : 'x') + p.pre.slice(i + 2) + 'x'));
      aviso.textContent = `${el.textContent}: ${App.t(p.feita ? 'Tarefa pendente' : 'Tarefa concluída')}`;
      depois();
    }

    function linkNoCaret() {
      const s = getSelection(), no = s.focusNode && area.contains(s.focusNode) ? s.focusNode : null;
      const el = no && (no.nodeType === 1 ? no : no.parentElement);
      return el ? el.closest('a') : null;
    }
    function abrirLink() {
      if (compondo) return;
      const s = sel(), a = linkNoCaret();
      let l = s.ini.l, el = filhos()[l];
      if (ehBloco(el)) return;
      let ini = s.ini.o, fim = s.fim.l === l ? s.fim.o : larg(el), url = '';
      const dono = a && linhaDe(a) === el;
      if (dono) { ini = posDe(a, 0).o; fim = ini + a.textContent.length; url = a.getAttribute('href'); }
      const rotuloLink = el.textContent.slice(ini, fim), direto = dono && a.dataset.auto !== undefined;
      const textoLinha = el.textContent;
      let volta = s;
      const aplicar = novo => {
        if (!el.isConnected) {
          const f = [...filhos()], igualA = x => x && !ehBloco(x) && x.textContent === textoLinha, achada = igualA(f[l]) ? f[l] : f.find(igualA);
          if (!achada) { App.toast(App.t('A nota mudou enquanto o link era escrito. Feche e selecione o texto de novo.')); return false; }
          el = achada;
          l = f.indexOf(el);
        }
        agir(() => {
          const r = ler(el), meio = corte(r, ini, fim), m = meio[0] ? meio[0].m : '';
          const miolo = !novo ? meio.map(x => ({ ...x, a: '' })) : novo.texto === rotuloLink && !direto ? meio.map(x => ({ ...x, a: novo.url })) : [{ t: novo.texto, m, a: novo.texto === novo.url ? '' : novo.url }];
          trocar(l, 1, el.dataset.pre + mdDe([...corte(r, 0, ini), ...miolo, ...corte(r, fim)]));
          const p = { l, o: ini + tamanho(miolo) };
          por(p);
          volta = { ini: p, fim: p };
        });
        return true;
      };
      App.folha({
        titulo: App.t(dono ? 'Editar link' : 'Link'), classe: 'folha-edicao',
        html: `<div class="grupo"><label class="campo pilha"><input name="url" type="text" inputmode="url" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="${T('Endereço do link')}" aria-label="${T('Endereço do link')}" value="${esc(url)}"></label>
          <label class="campo pilha"><input name="texto" type="text" autocomplete="off" placeholder="${T('Texto do link')}" aria-label="${T('Texto do link')}" value="${esc(rotuloLink)}"></label></div>
          ${dono ? `<div class="rodape-acoes"><button type="button" class="link" data-abrir>${T('Abrir link')}</button>${direto ? '' : `<button type="button" class="link perigo" data-tirar>${T('Tirar link')}</button>`}</div>` : ''}`,
        aoMontar(dlg, f) {
          const validar = () => f.url.setCustomValidity(lerUrl(f.url.value) ? '' : App.t('Digite um endereço válido, como exemplo.com.br.'));
          f.url.addEventListener('input', validar);
          validar();
          f.url.focus();
          if (!dono) return;
          dlg.querySelector('[data-abrir]').addEventListener('click', () => abrirUrl(url));
          const t = dlg.querySelector('[data-tirar]');
          if (t) t.addEventListener('click', () => { if (aplicar(null)) dlg.close(); });
        },
        aoSalvar(f) {
          const u = lerUrl(f.url.value), t = f.texto.value.replace(/\s+/g, ' ').trim();
          if (!u) return false;
          return aplicar({ url: u, texto: (!t || (direto && t === rotuloLink) ? u : t).replace(/\[/g, '(').replace(/\]/g, ')') });
        },
        aoFechar() { setTimeout(() => { if (area.isConnected && !area.closest('[hidden]')) por(volta.ini, volta.fim); }, 0); }
      });
    }

    function trechoMd(s) {
      const f = filhos();
      return Array.from({ length: s.fim.l - s.ini.l + 1 }, (x, i) => {
        const l = s.ini.l + i, el = f[l];
        if (ehBloco(el)) return l === s.fim.l && l > s.ini.l ? '' : el.dataset.fonte;
        const a = l === s.ini.l ? s.ini.o : 0, b = l === s.fim.l ? s.fim.o : larg(el);
        if (!a && b === larg(el) && s.ini.l !== s.fim.l) return fonte(el);
        return (!a && s.ini.l !== s.fim.l && b ? el.dataset.pre : '') + mdDe(corte(ler(el), a, b));
      }).join('\n');
    }
    function copiar(ev) {
      const s = sel();
      if (s.vazia || !ev.clipboardData) return false;
      const md = trechoMd(s);
      ev.preventDefault();
      ev.clipboardData.setData(TIPO_INTERNO, md);
      ev.clipboardData.setData('text/html', `<meta name="allnotes" content="${esc(md)}">` + App.md.html(md, { videos: false }));
      ev.clipboardData.setData('text/plain', elementos(md).map(el => (ehBloco(el) ? el.dataset.fonte : (el.dataset.t[0] === 'h' ? '' : el.dataset.pre) + el.textContent)).join('\n'));
      return true;
    }
    function colarAcima(l, md, solto) {
      const el = filhos()[l], p = info(el), inteiras = md.endsWith('\n'), k = numero(l);
      let linhas = (inteiras ? md.slice(0, -1) : md).split('\n');
      if (solto && daLista(p) && linhas.every(x => x.trim() && partes(x).t === 'p' && !RE_CERCA.test(x))) {
        let pre = p.num ? p.pre : continuacao(p);
        linhas = linhas.map(x => { const s = pre + x.trimStart(); pre = continuacao(partes(s)); return s; });
      }
      const novos = elementos(linhas.join('\n')), n = novos.length, ult = novos[n - 1];
      const segue = p.num && (k === 1 || numero(vizinhaOl(l, -1)) === k - 1) && numero(vizinhaOl(l, 1)) !== k && novos.every(x => { const q = !ehBloco(x) && info(x); return q && q.t === 'ol' && q.q === p.q && q.ind === p.ind; });
      encaixar(l, 0, novos);
      if (segue) {
        novos.forEach((x, i) => vestir(x, partes(comNumero(info(x), k + i) + 'x')));
        deslocar(l + n, k, k + n);
      }
      const alvo = [...filhos()].indexOf(el);
      if (inteiras || ehBloco(ult)) por({ l: alvo, o: 0 }); else por({ l: alvo - 1, o: larg(ult) });
    }
    function linhasInteiras(el, md, literal) {
      const novos = elementos(md.replace(/\n$/, '')), marcada = x => ehBloco(x) || !!x.dataset.pre;
      return novos.some(ehBloco) || (md.includes('\n') && (!!el.dataset.pre || marcada(novos[novos.length - 1]))) || (!literal && marcada(novos[0]));
    }
    function colarMd(bruto, literal, meu) {
      const md = bruto.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0002]/g, '');
      if (!md) return;
      agir(s => {
        if (!s.vazia) { apagar(s); s = sel(); }
        const { l, o } = s.ini, el = filhos()[l];
        if (ehBloco(el)) { const n = elementos(md); el.after(...n); arrumar(); por({ l: l + n.length, o: Infinity }); return; }
        if (!o && larg(el) && linhasInteiras(el, md, literal)) { colarAcima(l, md, !meu); return; }
        const p = info(el), r = ler(el), esq = mdDe(corte(r, 0, o)), dir = mdDe(corte(r, o));
        let linhas = md.split('\n');
        const cerca = temCerca(md), limpa = !esq && !el.dataset.pre;
        if (!limpa && !cerca && (!literal || (daLista(p) && daLista(partes(linhas[0]))))) linhas[0] = partes(linhas[0]).t === 'hr' ? linhas[0] : partes(linhas[0]).corpo;
        if (daLista(p) && linhas.length > 1 && !cerca && linhas.slice(1).every(x => x.trim() && partes(x).t === 'p')) {
          let q = p;
          linhas = linhas.map((x, i) => { if (!i) return x; const pre = continuacao(q); q = partes(pre + 'x'); return pre + x.trimStart(); });
        }
        const ate = (limpa ? '' : el.dataset.pre + esq + (cerca && esq ? '\n' : '')) + linhas.join('\n');
        const feitos = elementos(ate), n = feitos.length - 1, o2 = larg(feitos[n]), sobra = dir && (cerca || ehBloco(feitos[n]));
        const novos = sobra ? [...feitos, novaLinha(dir)] : dir ? elementos(ate + dir) : feitos, alvo = novos[Math.min(n, novos.length - 1)];
        encaixar(l, 1, novos);
        const onde = [...filhos()].indexOf(alvo);
        if (ehBloco(alvo) && filhos()[onde + 1]) por({ l: onde + 1, o: 0 }); else por({ l: onde, o: o2 });
        if (p.num && !Number.isNaN(numero(onde))) deslocar(vizinhaOl(onde, 1), Number(p.num) + 1, numero(onde) + 1);
      });
    }
    function colar(dados) {
      if (!dados) return;
      const meu = dados.getData(TIPO_INTERNO), html = meu ? '' : dados.getData('text/html');
      if (meu) { colarMd(meu, false, true); return; }
      let md = '';
      if (html && html.length < MAX_HTML) {
        try {
          const doc = new DOMParser().parseFromString(html, 'text/html'), nosso = doc.querySelector('meta[name=allnotes]');
          if (nosso && nosso.content) { colarMd(nosso.content, false, true); return; }
          md = deHtml(doc.body, false);
        } catch (err) { md = ''; }
      }
      if (md) colarMd(md); else colarMd(dados.getData('text/plain') || dados.getData('text/uri-list'), true);
    }

    function conferir() {
      if (area.childNodes.length === area.children.length && filhos().length && [...filhos()].every(el => el.tagName === 'DIV' && (simples(el) || inteira(el)))) return;
      const s = getSelection();
      if (s.rangeCount && area.contains(s.focusNode)) {
        const r = document.createRange();
        r.setStart(s.focusNode, s.focusOffset);
        r.insertNode(document.createTextNode(MARCA));
      }
      invalidar(observar.takeRecords());
      const lido = deHtml(area, true);
      montar(lido);
      const anda = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      let n, alvo = null;
      while ((n = anda.nextNode())) {
        const i = n.data.indexOf(MARCA);
        if (i < 0) continue;
        alvo = posDe(n, i);
        n.data = n.data.split(MARCA).join('');
        break;
      }
      if (!alvo && lido.includes(MARCA)) montar(lido.split(MARCA).join(''));
      if (alvo) { const el = filhos()[alvo.l]; if (!el.textContent) el.replaceChildren(document.createElement('br')); por(alvo); }
    }
    const simples = el => el.className === 'ed-l' && (!el.firstElementChild || (el.childNodes.length === 1 && el.firstChild.tagName === 'BR'));

    const zona = ev => {
      const el = linhaDe(ev.target);
      if (!el || el.dataset.t !== 'task') return null;
      const r = el.getBoundingClientRect(), rec = parseFloat(getComputedStyle(el).paddingLeft);
      return ev.clientX < r.left + rec ? el : null;
    };
    let lendo = false;
    area.addEventListener('mousedown', ev => {
      lendo = document.activeElement !== area;
      largar();
      if (ev.button === 0 && (zona(ev) || (lendo && ev.target.closest('a')))) ev.preventDefault();
    });
    area.addEventListener('click', ev => {
      const caixa = zona(ev), a = ev.target.closest('a');
      if (caixa) { alternarCaixa(caixa); return; }
      if (!a || !area.contains(a) || ev.target.closest('.ed-bloco')) return;
      ev.preventDefault();
      if (lendo || ev.ctrlKey || ev.metaKey) abrirUrl(a.getAttribute('href'));
    });

    area.addEventListener('beforeinput', ev => {
      const t = ev.inputType;
      if (mandando) return;
      if (!/^delete/.test(t) || ev.isComposing) largar();
      if (ev.isComposing || /Composition/.test(t)) { guardar('digitar'); return; }
      const s = sel(), el = filhos()[s.ini.l], g = getSelection(), varias = s.ini.l !== s.fim.l || ehBloco(el) || (!s.vazia && (g.anchorNode === area || g.focusNode === area));
      if (t === 'historyUndo' || t === 'historyRedo') { ev.preventDefault(); if (t === 'historyUndo') voltar(desfaz, refaz); else voltar(refaz, desfaz); return; }
      if (t === 'formatBold' || t === 'formatItalic') { ev.preventDefault(); marcar(t === 'formatBold' ? 'b' : 'i'); return; }
      if (t === 'insertParagraph' || t === 'insertLineBreak') { ev.preventDefault(); agir(quebrar); return; }
      if (/^delete/.test(t)) {
        if (t === 'deleteByCut' || t === 'deleteByDrag') { ev.preventDefault(); return; }
        if (noBloco()) { ev.preventDefault(); return; }
        const tras = !/Forward/.test(t);
        if (varias && !s.vazia) { ev.preventDefault(); agir(apagar); return; }
        if (s.vazia && tras && !s.ini.o) { ev.preventDefault(); agir(juntarAntes); return; }
        if (s.vazia && !tras && s.ini.o === larg(el)) { ev.preventDefault(); agir(juntarDepois); return; }
        guardar('apagar');
        return;
      }
      if (t === 'insertText' || t === 'insertReplacementText') {
        if (varias && ev.data != null) { ev.preventDefault(); agir(x => { if (!x.vazia) apagar(x); inserirTexto(ev.data); }); return; }
        guardar(ev.data === ' ' ? 'espaco' : 'digitar');
        return;
      }
      ev.preventDefault();
      if (/^insertFrom/.test(t)) colar(ev.dataTransfer);
    });
    area.addEventListener('compositionstart', () => {
      const s = sel();
      if (!s.vazia && s.ini.l !== s.fim.l) agir(apagar);
      compondo = true;
    });
    area.addEventListener('compositionend', () => { compondo = false; setTimeout(() => { if (!compondo && area.isConnected && !preso) aposDigitar(null); }, 0); });
    function aposDigitar(dado) {
      conferir();
      const s = sel(), el = filhos()[s.ini.l];
      if (el && !ehBloco(el)) {
        mexidas.add(el);
        linhaAtual = el;
        if (larg(el)) delete el.dataset.prov;
        if (dado === ' ' && s.vazia && s.ini.o && (el.dataset.t === 'p' || el.dataset.t === 'ul')) {
          invalidar(observar.takeRecords());
          const src = fonte(el), np = partes(src);
          if (!especial(src, np) && np.pre.length === el.dataset.pre.length + s.ini.o && depois()) {
            guardar('');
            trocar(s.ini.l, 1, src);
            por({ l: s.ini.l, o: 0 });
          }
        }
      }
      depois();
    }
    area.addEventListener('input', ev => { if (compondo || ev.isComposing) depois(); else aposDigitar(ev.data); });

    area.addEventListener('keydown', ev => {
      if (ev.key !== 'Backspace' && ev.key !== 'Delete') largar();
      else if (!compondo && !ev.isComposing && noBloco()) { ev.preventDefault(); return; }
      if (ev.isComposing || !(ev.ctrlKey || ev.metaKey)) return;
      const k = ev.key.toLowerCase(), c = ev.code, alt = ev.altKey, sh = ev.shiftKey;
      const faz = fn => { ev.preventDefault(); fn(); };
      if (alt) {
        if (sh || ev.getModifierState('AltGraph')) return;
        const t = { Digit1: 'h1', Digit2: 'h2' }[c];
        if (t) faz(() => mudarTipo(t));
      } else if (k === 'z') faz(() => (sh ? voltar(refaz, desfaz) : voltar(desfaz, refaz)));
      else if (k === 'y' && !sh) faz(() => voltar(refaz, desfaz));
      else if (k === 'b' && !sh) faz(() => marcar('b'));
      else if (k === 'i' && !sh) faz(() => marcar('i'));
      else if (k === 'u' && !sh) ev.preventDefault();
      else if (k === 'k' && !sh) faz(abrirLink);
      else if (k === 'enter' && !sh) { const el = filhos()[sel().ini.l]; if (el.dataset.t === 'task') faz(() => alternarCaixa(el)); }
      else if (sh && { Digit7: 1, Digit8: 1, Digit9: 1 }[c]) faz(() => mudarTipo({ Digit7: 'ol', Digit8: 'ul', Digit9: 'task' }[c]));
    });
    area.addEventListener('paste', ev => { ev.preventDefault(); colar(ev.clipboardData); });
    area.addEventListener('copy', copiar);
    area.addEventListener('cut', ev => { if (copiar(ev)) agir(apagar); });
    area.addEventListener('dragstart', ev => ev.preventDefault());
    area.addEventListener('drop', ev => {
      ev.preventDefault();
      const d = document, p = d.caretPositionFromPoint ? d.caretPositionFromPoint(ev.clientX, ev.clientY) : null, r = !p && d.caretRangeFromPoint ? d.caretRangeFromPoint(ev.clientX, ev.clientY) : null;
      const no = p ? p.offsetNode : r && r.startContainer;
      if (no && area.contains(no)) por(posDe(no, p ? p.offset : r.startOffset));
      colar(ev.dataTransfer);
    });

    function estado() {
      const s = sel(), idx = alvos(s), f = filhos(), v = s.vazia ? null : trechos(s);
      const em = { a: !!linkNoCaret() };
      for (const t of ['h1', 'h2', 'ul', 'ol', 'task']) em[t] = !!idx.length && idx.every(i => eTipo(f[i], t));
      const nativo = document.activeElement === area && !v;
      for (const [m, cmd] of [['b', 'bold'], ['i', 'italic']]) em[m] = v ? todoMarcado(v, m) : nativo && document.queryCommandState(cmd);
      barra.querySelectorAll('[aria-pressed]').forEach(b => b.setAttribute('aria-pressed', String(em[b.dataset.edb])));
      barra.querySelector('[data-edb=a]').classList.toggle('on', em.a);
      barra.querySelector('[data-edb=desfazer]').setAttribute('aria-disabled', String(!desfaz.some(e => e.texto !== ultimo)));
      if (barra.classList.contains('ed-ativa')) posicionar();
    }
    function aoSelecionar() {
      const s = getSelection();
      if (compondo || document.activeElement !== area || !s.rangeCount || !area.contains(s.focusNode)) return;
      salva = sel();
      const el = linhaDe(s.focusNode);
      if (el && el !== linhaAtual) {
        const velha = linhaAtual;
        linhaAtual = el;
        if (velha && s.isCollapsed && velha.isConnected && mexidas.has(velha)) { mexidas.delete(velha); if (reavaliar(velha) !== velha) salva = sel(); }
      }
      estado();
    }
    const teclado = () => {
      const vv = window.visualViewport;
      barra.style.setProperty('--teclado', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
    };
    const aoRedimensionar = () => { teclado(); if (document.activeElement === area) verCaret(); };
    function soltar() {
      preso = true;
      observar.disconnect();
      document.removeEventListener('selectionchange', aoSelecionar);
      if (window.visualViewport) { visualViewport.removeEventListener('resize', aoRedimensionar); visualViewport.removeEventListener('scroll', teclado); }
    }

    barra.setAttribute('role', 'toolbar');
    barra.setAttribute('aria-label', App.t('Formatação'));
    barra.innerHTML = barraHtml();
    barra.addEventListener('mousedown', ev => ev.preventDefault());
    barra.addEventListener('click', ev => {
      const b = ev.target.closest('[data-edb]');
      if (!b) return;
      const t = b.dataset.edb;
      if (t === 'desfazer') { if (!compondo) voltar(desfaz, refaz); } else if (t === 'a') abrirLink(); else if (t === 'b' || t === 'i') marcar(t); else mudarTipo(t);
    });
    barra.addEventListener('keydown', ev => {
      const bs = [...barra.children], i = bs.indexOf(document.activeElement), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: bs.length - 1 }[ev.key];
      if (i < 0 || j === undefined) return;
      ev.preventDefault();
      const alvo = bs[(j + bs.length) % bs.length];
      bs.forEach(b => { b.tabIndex = b === alvo ? 0 : -1; });
      alvo.focus();
    });
    const dentro = () => setTimeout(() => {
      const a = document.activeElement;
      barra.classList.toggle('ed-ativa', a === area || barra.contains(a));
      if (a === area) posicionar();
      if (a === area) verCaret();
    }, 0);
    for (const el of [area, barra]) { el.addEventListener('focusin', dentro); el.addEventListener('focusout', dentro); }

    area.className = `${area.className} md ed-area`.trim();
    area.contentEditable = 'true';
    area.setAttribute('role', 'textbox');
    area.setAttribute('aria-multiline', 'true');
    area.setAttribute('aria-label', rotulo);
    area.dataset.ph = App.t('Escreva aqui');
    observar.observe(area, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-pre', 'style', 'href'] });
    document.addEventListener('selectionchange', aoSelecionar);
    if (window.visualViewport) { visualViewport.addEventListener('resize', aoRedimensionar); visualViewport.addEventListener('scroll', teclado); teclado(); }

    return {
      abrir(t) {
        if (!representavel(t)) return false;
        montar(t);
        if (texto() !== t) return false;
        ultimo = t;
        desfaz = []; refaz = []; tipoPasso = '';
        salva = antes = { ini: { l: 0, o: 0 }, fim: { l: 0, o: 0 }, vazia: true };
        linhaAtual = null;
        estado();
        return true;
      },
      trocar(t) {
        const s = sel(), focado = document.activeElement === area;
        if (!this.abrir(t)) return false;
        if (focado) por(s.ini, s.fim);
        return true;
      },
      focar() { por({ l: 0, o: 0 }); },
      compondo: () => compondo,
      soltar
    };
  }

  const representavel = t => { const linhas = t.split('\n'); return linhas.length <= MAX_LINHAS && !/[\u0000-\u0002\r]/.test(t) && linhas.every(l => l.length <= MAX_LINHA); };
  function lerUrl(v) {
    let t = String(v).trim();
    if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(t)) t = 'mailto:' + t;
    else if (!/^(?:https?:\/\/|mailto:)/i.test(t)) { if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(t) || !/^[^\s/]+\.[^\s/]/.test(t)) return ''; t = 'https://' + t; }
    try { if (!/^(?:https?|mailto):$/.test(new URL(t).protocol)) return ''; } catch (err) { return ''; }
    return urlSegura(t);
  }
  function abrirUrl(u) { if (App.md.urlOk(u)) window.open(u, '_blank', 'noopener,noreferrer'); }

  App.editor = { criar };
})();
