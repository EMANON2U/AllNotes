(function () {
  'use strict';
  const MAX_BYTES = 5 * 1024 * 1024, MAX_TAREFAS = 5000, MAX_TITULO = 300, MAX_NOTAS = 50000, MAX_CATEGORIA = 60;
  const PROIBIDAS = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype'].map(k => k.toLowerCase()));
  const NOME_FORMATO = { csv: 'CSV', tsv: 'TSV', todoist: 'Todoist (CSV)', ticktick: 'TickTick (CSV)', trello: 'Trello (JSON)', google: 'Google Tasks (JSON)', texto: 'Texto simples' };

  const norm = s => App.u.norm(s).replace(/[_\-\s]+/g, ' ').trim();
  const str = v => typeof v === 'string' ? v : '';
  const limpaTitulo = v => str(v).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TITULO);
  const limpaNotas = v => str(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, MAX_NOTAS);
  const limpaCategoria = v => { const c = limpaTitulo(v).slice(0, MAX_CATEGORIA); return PROIBIDAS.has(c.toLowerCase()) ? '' : c; };

  function dataOk(a, m, d) {
    a = +a; m = +m; d = +d;
    if (a < 1970 || a > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const s = `${a}-${App.u.pad(m)}-${App.u.pad(d)}`;
    return App.u.iso(App.u.parse(s)) === s ? s : null;
  }
  function lerData(valor, modo) {
    const s = str(valor).trim();
    if (!s || s.length > 40) return null;
    let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,6})?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(s);
    if (m) {
      if (m[6] && modo !== 'dia') {
        const fuso = /^z$/i.test(m[6]) ? 'Z' : m[6].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
        const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00${fuso}`);
        if (!isNaN(d)) return dataOk(d.getFullYear(), d.getMonth() + 1, d.getDate());
      }
      return dataOk(m[1], m[2], m[3]);
    }
    m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?:[ T]+\d{1,2}:\d{2}.*)?$/.exec(s);
    if (!m) return null;
    return App.u.ordemData() === 'mdy' ? dataOk(m[3], m[1], m[2]) : dataOk(m[3], m[2], m[1]);
  }

  const PRIO = new Map([['alta', 'alta'], ['alto', 'alta'], ['high', 'alta'], ['urgente', 'alta'], ['urgent', 'alta'], ['critical', 'alta'], ['critica', 'alta'], ['p1', 'alta'],
    ['media', 'media'], ['medio', 'media'], ['medium', 'media'], ['normal', 'media'], ['p2', 'media'],
    ['baixa', 'baixa'], ['baixo', 'baixa'], ['low', 'baixa'], ['p3', 'baixa']]);
  const prioDe = v => PRIO.get(norm(v)) || 'nenhuma';
  const PRIO_TODOIST = new Map([['1', 'alta'], ['2', 'media'], ['3', 'baixa']]);
  const PRIO_TICKTICK = new Map([['5', 'alta'], ['3', 'media'], ['1', 'baixa']]);
  const VERDADE = new Set(['true', '1', 'yes', 'y', 'sim', 's', 'x', 'done', 'completed', 'complete', 'concluido', 'concluida', 'feito', 'feita', 'closed', 'resolved']);
  const feitoDe = v => VERDADE.has(norm(v));

  function tarefa(titulo, o = {}) {
    const t = limpaTitulo(titulo);
    if (!t) return null;
    return { titulo: t, notas: limpaNotas(o.notas), data: o.data || null, prioridade: o.prioridade || 'nenhuma', categoria: limpaCategoria(o.categoria), feito: !!o.feito };
  }
  function juntar(r, t) {
    if (!t) r.ignoradas++;
    else if (r.tarefas.length >= MAX_TAREFAS) r.cortadas++;
    else r.tarefas.push(t);
  }

  function* csv(texto, sep) {
    const n = texto.length, solto = new RegExp(`[^${sep === '\t' ? '\\t' : sep}\\r\\n]*`, 'y');
    let linha = [], cel = '', i = 0, abriu = false;
    while (i <= n) {
      if (texto[i] === '"' && cel === '' && !abriu) {
        abriu = true;
        i++;
        for (;;) {
          const f = texto.indexOf('"', i);
          if (f < 0) { cel += texto.slice(i); i = n; break; }
          cel += texto.slice(i, f);
          i = f + 1;
          if (texto[i] !== '"') break;
          cel += '"';
          i++;
        }
      }
      solto.lastIndex = i;
      cel += solto.exec(texto)[0];
      i = solto.lastIndex;
      linha.push(cel);
      cel = '';
      abriu = false;
      if (i < n && texto[i] === sep) { i++; continue; }
      if (linha.length > 1 || linha[0] !== '') yield linha;
      linha = [];
      if (i >= n) return;
      i += texto[i] === '\r' && texto[i + 1] === '\n' ? 2 : 1;
    }
  }
  function lerCsv(texto, sep, maxLinhas) {
    const linhas = [];
    for (const l of csv(texto, sep)) { linhas.push(l); if (maxLinhas && linhas.length >= maxLinhas) break; }
    return linhas;
  }

  const ALIAS = {
    titulo: ['title', 'titulo', 'tarefa', 'tarefas', 'task', 'tasks', 'name', 'nome', 'content', 'conteudo'],
    data: ['date', 'data', 'due', 'due date', 'vencimento'],
    notas: ['notes', 'notas', 'description', 'descricao', 'note'],
    prioridade: ['priority', 'prioridade'],
    categoria: ['category', 'categoria', 'list', 'lista', 'project', 'projeto', 'section', 'secao', 'folder', 'pasta', 'list name', 'folder name'],
    feito: ['done', 'feito', 'concluido', 'concluida', 'completed', 'status']
  };
  const coluna = (h, nomes) => { for (const a of nomes) { const i = h.indexOf(a); if (i >= 0) return i; } return -1; };

  function acharCabecalho(texto, sep) {
    const linhas = lerCsv(texto.slice(0, 40000), sep, 40);
    for (let i = 0; i < linhas.length; i++) {
      const h = linhas[i].map(norm);
      if (h.length < 2) continue;
      const todoist = h.includes('type') && h.includes('content');
      const ticktick = h.includes('title') && (h.includes('list name') || h.includes('folder name'));
      const geral = coluna(h, ALIAS.titulo) >= 0 && ['data', 'notas', 'prioridade', 'categoria', 'feito'].some(c => coluna(h, ALIAS[c]) >= 0);
      if (todoist || ticktick || geral) return { i, h, todoist, ticktick };
    }
    return null;
  }

  function lerTabela(texto, sep, cab, r) {
    const { h } = cab;
    const linhas = lerCsv(texto, sep).slice(cab.i + 1);
    const cel = (l, k) => k >= 0 && k < l.length ? l[k] : '';
    if (cab.todoist) {
      const kTipo = h.indexOf('type'), kTit = h.indexOf('content'), kNotas = h.indexOf('description'), kPrio = h.indexOf('priority'), kData = coluna(h, ['due date', 'date']);
      let secao = '';
      for (const l of linhas) {
        const tipo = norm(cel(l, kTipo));
        if (tipo === 'section') { secao = cel(l, kTit); continue; }
        if (tipo !== 'task') { r.ignoradas++; continue; }
        juntar(r, tarefa(cel(l, kTit), { notas: cel(l, kNotas), data: lerData(cel(l, kData)), prioridade: PRIO_TODOIST.get(cel(l, kPrio).trim()), categoria: secao }));
      }
      return 'todoist';
    }
    if (cab.ticktick) {
      const kTit = h.indexOf('title'), kNotas = h.indexOf('content'), kData = h.indexOf('due date'), kPrio = h.indexOf('priority'), kSt = h.indexOf('status');
      const kLista = h.indexOf('list name'), kPasta = h.indexOf('folder name'), kTipo = h.indexOf('kind');
      for (const l of linhas) {
        if (norm(cel(l, kTipo)) === 'note') { r.ignoradas++; continue; }
        const st = cel(l, kSt).trim();
        juntar(r, tarefa(cel(l, kTit), { notas: cel(l, kNotas), data: lerData(cel(l, kData)), prioridade: PRIO_TICKTICK.get(cel(l, kPrio).trim()),
          categoria: cel(l, kLista).trim() || cel(l, kPasta), feito: st === '1' || st === '2' }));
      }
      return 'ticktick';
    }
    const k = {};
    for (const campo of Object.keys(ALIAS)) k[campo] = coluna(h, ALIAS[campo]);
    for (const l of linhas) {
      juntar(r, tarefa(cel(l, k.titulo), { notas: cel(l, k.notas), data: lerData(cel(l, k.data)), prioridade: prioDe(cel(l, k.prioridade)),
        categoria: cel(l, k.categoria), feito: feitoDe(cel(l, k.feito)) }));
    }
    return sep === '\t' ? 'tsv' : 'csv';
  }

  function lerJson(o, r) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    if (Array.isArray(o.cards)) {
      const listas = new Map();
      if (Array.isArray(o.lists)) for (const l of o.lists) if (l && typeof l.id === 'string') listas.set(l.id, str(l.name));
      for (const c of o.cards) {
        if (!c || typeof c !== 'object' || c.closed) { r.ignoradas++; continue; }
        juntar(r, tarefa(c.name, { notas: c.desc, data: lerData(c.due), categoria: listas.get(c.idList) || '', feito: c.dueComplete === true }));
      }
      return 'trello';
    }
    if (Array.isArray(o.items)) {
      const lista = x => !!x && typeof x === 'object';
      const listas = o.items.filter(x => lista(x) && Array.isArray(x.items));
      const soltas = o.items.filter(x => lista(x) && !Array.isArray(x.items) && typeof x.title === 'string');
      if (!listas.length && !soltas.length) return null;
      const lerTarefa = (t, cat) => {
        if (!lista(t) || t.deleted === true) { r.ignoradas++; return; }
        juntar(r, tarefa(t.title, { notas: t.notes, data: lerData(t.due, 'dia'), categoria: cat, feito: t.status === 'completed' }));
      };
      for (const l of listas) for (const t of l.items) lerTarefa(t, str(l.title));
      for (const t of soltas) lerTarefa(t, '');
      return 'google';
    }
    return null;
  }

  function lerTexto(texto, r) {
    for (const linha of texto.split(/\r\n|\n|\r/)) {
      if (!linha.trim()) continue;
      const m = /^\s*(?:[-*•]\s+)?(?:\[([ xX]?)\]\s*)?(.*)$/.exec(linha);
      juntar(r, tarefa(m[2], { feito: /x/i.test(m[1] || '') }));
    }
    return 'texto';
  }

  function ler(texto, nomeArquivo) {
    const nada = extra => ({ formato: null, tarefas: [], ignoradas: 0, ...extra });
    if (typeof texto !== 'string') return nada();
    if (texto.length > MAX_BYTES) return nada({ grande: true });
    const t = texto.replace(/^﻿/, '');
    if (!t.trim() || /\u0000/.test(t.slice(0, 8192))) return nada();
    const r = { tarefas: [], ignoradas: 0, cortadas: 0 };
    let formato = null;
    if (/^\s*(?:\{|\[\s*[[{"])/.test(t.slice(0, 200))) {
      let obj;
      try { obj = JSON.parse(t); } catch (e) { return nada(); }
      formato = lerJson(obj, r);
    } else {
      const seps = /\.tsv$/i.test(String(nomeArquivo || '')) ? ['\t', ',', ';'] : [',', ';', '\t'];
      for (const sep of seps) {
        const cab = acharCabecalho(t, sep);
        if (cab) { formato = lerTabela(t, sep, cab, r); break; }
      }
      if (!formato) formato = lerTexto(t, r);
    }
    if (!formato) return nada();
    return { formato, tarefas: r.tarefas, ignoradas: r.ignoradas, cortadas: r.cortadas };
  }

  App.importador = { ler, base: { norm, str, limpaTitulo, limpaNotas, limpaCategoria, lerData, csv, coluna, ALIAS, NOME_FORMATO, PRIO_TODOIST, prioDe, feitoDe, MAX_BYTES } };
})();
