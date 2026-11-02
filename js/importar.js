/* Importar tarefas de outros apps (CSV/TSV, Todoist, TickTick, Trello, Google Tasks, texto). Só adiciona; o arquivo é dado não confiável: só leitura, sem eval. */
(function () {
  'use strict';
  const { esc } = App.u;
  const T = (texto, vars) => esc(App.t(texto, vars));

  const MAX_BYTES = 5 * 1024 * 1024, MAX_TAREFAS = 5000, MAX_TITULO = 300, MAX_NOTAS = 10000, MAX_CATEGORIA = 100;
  const PROIBIDAS = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype'].map(k => k.toLowerCase())); // comparadas em minúsculas
  const NOME_FORMATO = { csv: 'CSV', tsv: 'TSV', todoist: 'Todoist (CSV)', ticktick: 'TickTick (CSV)', trello: 'Trello (JSON)', google: 'Google Tasks (JSON)', texto: 'Texto simples' };

  // ---------- Limpeza de valores ----------
  const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[_\-\s]+/g, ' ').trim();
  const str = v => typeof v === 'string' ? v : '';
  const limpaTitulo = v => str(v).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TITULO);
  const limpaNotas = v => str(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, MAX_NOTAS);
  const limpaCategoria = v => { const c = limpaTitulo(v).slice(0, MAX_CATEGORIA); return PROIBIDAS.has(c.toLowerCase()) ? '' : c; };

  // ---------- Datas: só YYYY-MM-DD que existe no calendário, senão null ----------
  function dataOk(a, m, d) {
    a = +a; m = +m; d = +d;
    if (a < 1970 || a > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(a, m - 1, d);
    return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d ? App.u.iso(dt) : null;
  }
  // modo 'dia': usa a data escrita (Google guarda meia-noite UTC para "o dia"); senão, hora com fuso vira o dia local.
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
    return App.u.ordemData() === 'mdy' ? dataOk(m[3], m[1], m[2]) : dataOk(m[3], m[2], m[1]); // dd/mm/aaaa, salvo com formato mm/dd ativo
  }

  // ---------- Prioridade e feito ----------
  const PRIO = new Map([['alta', 'alta'], ['alto', 'alta'], ['high', 'alta'], ['urgente', 'alta'], ['urgent', 'alta'], ['critical', 'alta'], ['critica', 'alta'], ['p1', 'alta'],
    ['media', 'media'], ['medio', 'media'], ['medium', 'media'], ['normal', 'media'], ['p2', 'media'],
    ['baixa', 'baixa'], ['baixo', 'baixa'], ['low', 'baixa'], ['p3', 'baixa']]);
  const prioDe = v => PRIO.get(norm(v)) || 'nenhuma';
  const PRIO_TODOIST = new Map([['4', 'alta'], ['3', 'media'], ['2', 'baixa']]);   // 1 = nenhuma
  const PRIO_TICKTICK = new Map([['5', 'alta'], ['3', 'media'], ['1', 'baixa']]);  // 0 = nenhuma
  const VERDADE = new Set(['true', '1', 'yes', 'y', 'sim', 's', 'x', 'done', 'completed', 'complete', 'concluido', 'concluida', 'feito', 'feita', 'closed', 'resolved']);
  const feitoDe = v => VERDADE.has(norm(v));

  // ---------- Saída ----------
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

  // ---------- CSV (RFC 4180: aspas duplas, "" escapa, quebra de linha dentro de aspas) ----------
  function lerCsv(texto, sep, maxLinhas) {
    const linhas = [], n = texto.length;
    let linha = [], cel = '', aspas = false, i = 0;
    const fecha = () => { linha.push(cel); cel = ''; if (linha.length > 1 || linha[0] !== '') linhas.push(linha); linha = []; };
    while (i < n) {
      const c = texto[i];
      if (aspas) {
        if (c === '"') {
          if (texto[i + 1] === '"') { cel += '"'; i += 2; continue; }
          aspas = false;
        } else cel += c;
        i++;
      } else if (c === '"' && cel === '') { aspas = true; i++; }
      else if (c === sep) { linha.push(cel); cel = ''; i++; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto[i + 1] === '\n') i++;
        i++;
        fecha();
        if (maxLinhas && linhas.length >= maxLinhas) return linhas;
      } else { cel += c; i++; }
    }
    if (cel !== '' || linha.length) fecha();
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

  // Cabeçalho = primeira linha (entre as 40 primeiras) com a coluna de título mais outra coluna conhecida (ou Todoist/TickTick): linhas de metadados antes dele são puladas.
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

  // ---------- JSON: Trello e Google Tasks ----------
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

  // ---------- Texto: uma tarefa por linha, "- ", "* ", "[ ]" e "[x]" no começo saem ----------
  function lerTexto(texto, r) {
    for (const linha of texto.split(/\r\n|\n|\r/)) {
      if (!linha.trim()) continue;
      const m = /^\s*(?:[-*•]\s+)?(?:\[([ xX]?)\]\s*)?(.*)$/.exec(linha);
      juntar(r, tarefa(m[2], { feito: /x/i.test(m[1] || '') }));
    }
    return 'texto';
  }

  // Parser puro. `formato` null = não reconhecido. Extras: `cortadas` (passou de 5000), `grande` (passou de 5 MB).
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

  // ---------- Aplicar: valida cada item, cria categorias novas e grava tudo de uma vez ----------
  function aplicar(res, lista, kanban) {
    const e = App.estado;
    const existentes = new Map(Object.keys(e.categorias).map(n => [norm(n), n]));
    const novas = Object.create(null);
    const cores = App.CORES.filter(c => c !== 'gray');
    let contador = existentes.size;
    const itens = [];
    for (const t of res.tarefas) {
      let cat = '';
      if (t.categoria) {
        const k = norm(t.categoria);
        if (existentes.has(k)) cat = existentes.get(k);
        else { cat = t.categoria; existentes.set(k, cat); novas[cat] = cores[contador++ % cores.length]; }
      }
      const it = App.registros.validar('item', { janelaId: 'tarefas', titulo: t.titulo, notas: t.notas, categoria: cat, subcategoria: '',
        data: t.data, prioridade: t.prioridade, feito: t.feito, noLista: lista, noKanban: kanban });
      if (it) itens.push(it);
    }
    const lote = App.itens.criarLote(itens, { categorias: novas });
    const n = lote.ids.length;
    App.toast(App.t(n === 1 ? '{n} tarefa importada' : '{n} tarefas importadas', { n }), {
      ms: 12000,
      acao: { rotulo: App.t('Desfazer'), fn: () => { App.itens.removerLote(lote); App.toast(App.t('Importação desfeita')); } }
    });
  }

  function novasCategorias(res) {
    const existentes = new Set(Object.keys(App.estado.categorias).map(norm)), vistas = new Set();
    for (const t of res.tarefas) if (t.categoria) { const k = norm(t.categoria); if (!existentes.has(k)) vistas.add(k); }
    return vistas.size;
  }

  // ---------- Folha ----------
  function abrir() {
    const dest = App.estado.prefs.destinoNovo;
    let res = null, lista = dest !== 'kanban', kanban = dest !== 'lista', seq = 0, timer = 0;
    const html = `
      <div class="grupo imp-bloco">
        <p class="imp-dica">${T('Escolha um arquivo (CSV, TSV, JSON ou texto) ou cole o texto. As tarefas só são adicionadas: nada é trocado nem apagado.')}</p>
        <div class="imp-linha"><button type="button" class="botao" data-imp-arq>${T('Escolher arquivo')}</button><span class="imp-nome" data-imp-nome></span></div>
        <input type="file" hidden accept=".csv,.tsv,.txt,.md,.json,text/plain,text/csv,application/json" data-imp-file>
        <textarea class="imp-texto" rows="4" placeholder="${T('Ou cole o texto aqui')}" aria-label="${T('Ou cole o texto aqui')}" data-imp-texto></textarea>
      </div>
      <p class="imp-msg" role="status" data-imp-msg></p>
      <div class="grupo imp-bloco" data-imp-previa hidden></div>`;
    App.folha({
      titulo: App.t('Importar de outro app'), salvar: App.t('Importar'), html, classe: 'folha-importar',
      aoMontar(dlg, form) {
        const corpo = dlg.corpo, previa = corpo.querySelector('[data-imp-previa]'), msg = corpo.querySelector('[data-imp-msg]');
        const enviar = form.querySelector('button[type="submit"]'), arquivo = corpo.querySelector('[data-imp-file]'), texto = corpo.querySelector('[data-imp-texto]');
        enviar.disabled = true;
        const desenhar = () => {
          const n = res.tarefas.length, cats = novasCategorias(res);
          previa.hidden = false;
          previa.innerHTML = `<p class="imp-formato">${T('Formato detectado')}: <strong>${T(NOME_FORMATO[res.formato])}</strong> · ${esc(App.u.pl(n, 'tarefa', 'tarefas'))}</p>
            <ol class="imp-lista">${res.tarefas.slice(0, 5).map(t => `<li>${esc(t.titulo)}</li>`).join('')}</ol>
            <p class="imp-detalhe">${esc(App.u.pl(cats, 'categoria nova', 'categorias novas'))} · ${esc(App.u.pl(res.ignoradas, 'linha ignorada', 'linhas ignoradas'))}</p>
            ${res.cortadas ? `<p class="imp-detalhe imp-alerta">${T('Só as primeiras {n} tarefas serão importadas.', { n: MAX_TAREFAS })}</p>` : ''}
            <div class="campo onde-fica" role="group" aria-label="${T('Onde criar')}">
              <span>${T('Onde criar')}</span>
              <span class="onde-ops">
                <label class="onde-op"><input type="checkbox" data-imp-lugar="lista"${lista ? ' checked' : ''}><span>${T('Lista')}</span></label>
                <label class="onde-op"><input type="checkbox" data-imp-lugar="kanban"${kanban ? ' checked' : ''}><span>${T('Kanban')}</span></label>
              </span>
            </div>`;
          enviar.textContent = App.t(n === 1 ? 'Importar {n} tarefa' : 'Importar {n} tarefas', { n });
          enviar.disabled = false;
        };
        const analisar = (conteudo, nome) => {
          res = null;
          enviar.disabled = true;
          enviar.textContent = App.t('Importar');
          previa.hidden = true;
          msg.textContent = '';
          if (!conteudo.trim()) return;
          const r = ler(conteudo, nome);
          if (r.grande) msg.textContent = App.t('Arquivo grande demais (máximo 5 MB).');
          else if (!r.formato) msg.textContent = App.t('Não reconheci este arquivo. Use CSV, TSV, JSON do Trello ou do Google Tasks, ou um texto com uma tarefa por linha.');
          else if (!r.tarefas.length) msg.textContent = App.t('Reconheci o formato ({formato}), mas não achei tarefas.', { formato: App.t(NOME_FORMATO[r.formato]) });
          else { res = r; desenhar(); }
        };
        corpo.querySelector('[data-imp-arq]').addEventListener('click', () => arquivo.click());
        arquivo.addEventListener('change', async () => {
          const f = arquivo.files[0], meu = ++seq;
          if (!f) return;
          corpo.querySelector('[data-imp-nome]').textContent = f.name;
          texto.value = '';
          if (f.size > MAX_BYTES) { analisar('', ''); msg.textContent = App.t('Arquivo grande demais (máximo 5 MB).'); arquivo.value = ''; return; }
          try {
            const conteudo = await f.text();
            if (meu === seq) analisar(conteudo, f.name);
          } catch (err) {
            if (meu === seq) { analisar('', ''); msg.textContent = App.t('Não foi possível ler o arquivo.'); }
          }
          arquivo.value = '';
        });
        texto.addEventListener('input', () => {
          seq++;
          corpo.querySelector('[data-imp-nome]').textContent = '';
          clearTimeout(timer);
          timer = setTimeout(() => analisar(texto.value, ''), 300);
        });
        corpo.addEventListener('change', ev => {
          const c = ev.target.closest('[data-imp-lugar]');
          if (c) {
            if (c.dataset.impLugar === 'lista') lista = c.checked; else kanban = c.checked;
            if (!lista && !kanban) { c.checked = true; if (c.dataset.impLugar === 'lista') lista = true; else kanban = true; } // ao menos um
          }
          ev.stopPropagation(); // texto colado não conta como alteração a descartar
        });
        corpo.addEventListener('input', ev => ev.stopPropagation());
        texto.focus();
      },
      aoSalvar() {
        if (!res || !res.tarefas.length || (!lista && !kanban)) return false;
        aplicar(res, lista, kanban);
      }
    });
  }

  App.importador = { ler, abrir };
})();
