(function () {
  'use strict';
  const { norm, str, limpaTitulo, limpaCategoria, lerData, csv, coluna, PRIO_TODOIST, prioDe, feitoDe } = App.importador.base;
  const { Recusa } = App.zip;

  const MB = 1024 * 1024;
  const MAX_DADOS = 60 * MB, MAX_NOTA = 6 * MB, MAX_ZIP_DENTRO = 300 * MB, NIVEIS_ZIP = 2;
  const TETO_NOTA = 196000, MAX_TITULO_NOTA = 200, MAX_NOTAS_TAREFA = 50000, MAX_TITULO = 300, MAX_PASSOS = 400, MAX_CATEGORIAS = 40, TETO_ITEM = 200000;
  const LINHA_LONGA = 20000;
  const NOMES = { notion: 'Notion', obsidian: 'Obsidian', keep: 'Google Keep', trello: 'Trello', clickup: 'ClickUp', todoist: 'Todoist', ticktick: 'TickTick', google: 'Google Tasks', csv: 'CSV', tsv: 'TSV', texto: 'Texto simples' };
  const ANEXO = /^(?:png|jpe?g|gif|webp|svg|bmp|avif|heic|tiff?|pdf|mp3|m4a|wav|ogg|opus|flac|amr|3gp|mp4|mov|webm|mkv|docx?|xlsx?|pptx?|odt|ods|zip|rar|7z|psd|ai|eps|epub)$/;

  const u = () => App.u;
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const lista = v => (Array.isArray(v) ? v : []);
  const semNulo = v => { const s = str(v).trim(); return s === 'null' ? '' : s; };
  const umaLinha = v => str(v).replace(/\s+/g, ' ').trim();
  const codif = new TextEncoder();
  const pesoJson = s => codif.encode(JSON.stringify(s)).length;

  function embaralhar(txt) {
    let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
    for (let i = 0; i < txt.length; i++) {
      const k = txt.charCodeAt(i);
      a = b ^ Math.imul(a ^ k, 597399067);
      b = c ^ Math.imul(b ^ k, 2869860233);
      c = d ^ Math.imul(c ^ k, 951274213);
      d = a ^ Math.imul(d ^ k, 2716044179);
    }
    a = Math.imul(c ^ (a >>> 18), 597399067);
    b = Math.imul(d ^ (b >>> 22), 2869860233);
    c = Math.imul(a ^ (c >>> 17), 951274213);
    d = Math.imul(b ^ (d >>> 19), 2716044179);
    return [a ^ b ^ c ^ d, b ^ a, c ^ a, d ^ a].map(x => (x >>> 0).toString(36).padStart(7, '0')).join('');
  }
  const idDe = (letra, chave) => `i${letra}-${embaralhar(chave)}`;

  const MESES = [['january', 'janeiro'], ['february', 'fevereiro'], ['march', 'marco'], ['april', 'abril'], ['may', 'maio'], ['june', 'junho'], ['july', 'julho'],
    ['august', 'agosto'], ['september', 'setembro'], ['october', 'outubro'], ['november', 'novembro'], ['december', 'dezembro']];
  const mesDe = t => (t.length < 3 ? 0 : MESES.findIndex(n => n.some(x => x.startsWith(t))) + 1);
  const DIAS = [['sunday', 'domingo'], ['monday', 'segunda'], ['tuesday', 'terca'], ['wednesday', 'quarta'], ['thursday', 'quinta'], ['friday', 'sexta'], ['saturday', 'sabado']];
  const diaDe = t => (t.length < 3 ? -1 : DIAS.findIndex(n => n.some(x => x.startsWith(t.replace(/s$/, '')))));
  const baixo = v => u().norm(str(v)).replace(/\s+/g, ' ').trim();
  const montarData = (a, m, d) => lerData(`${a}-${u().pad(m)}-${u().pad(d)}`);

  function lerHora(resto) {
    const s = resto.replace(/^[,\s]+/, '');
    if (!s) return '';
    const m = /^(?:(?:at|as|@) ?)?(\d{1,2})(?::(\d{2})(?::\d{2}(?:\.\d+)?)?|( ?h)(\d{2})?)? ?(am|pm)?(?: ?\(?(?:gmt|utc|z\b)[^)]{0,12}\)?)?$/.exec(s);
    if (!m || (!m[2] && !m[3] && !m[5])) return null;
    let h = Number(m[1]);
    if (m[5] === 'pm' && h < 12) h += 12;
    if (m[5] === 'am' && h === 12) h = 0;
    const r = `${u().pad(h)}:${m[2] || m[4] || '00'}`;
    return u().horaOk(r) ? r : null;
  }
  const deData = d => (isNaN(d) || !lerData(u().iso(d)) ? null : { data: u().iso(d), hora: `${u().pad(d.getHours())}:${u().pad(d.getMinutes())}` });
  function semAno(m, d) {
    const hoje = u().parse(u().hoje()), a = hoje.getFullYear();
    for (const ano of [a, a + 1]) { const r = montarData(ano, m, d); if (r && (u().parse(r) - hoje) / 864e5 >= -90) return r; }
    return null;
  }
  function lerQuando(valor) {
    const s = baixo(valor);
    if (!s || s.length > 80) return null;
    let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[t ]+(.+))?$/.exec(s), data, resto;
    if (m) {
      if (m[4] && /(?:z|[+-]\d{2}:?\d{2})$/.test(m[4])) return deData(new Date(str(valor).trim().replace(' ', 'T').replace(/([+-]\d{2})(\d{2})$/, '$1:$2')));
      [data, resto] = [montarData(+m[1], +m[2], +m[3]), m[4]];
    } else if ((m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:[, ]+(.+))?$/.exec(s))) {
      const mdy = +m[1] <= 12 && (+m[2] > 12 || u().ordemData() === 'mdy');
      [data, resto] = [mdy ? montarData(+m[3], +m[1], +m[2]) : montarData(+m[3], +m[2], +m[1]), m[4]];
    } else if ((m = /^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?(?=[, ]|$)(.*)$/.exec(s)) && mesDe(m[1])) {
      [data, resto] = [m[3] ? montarData(+m[3], mesDe(m[1]), +m[2]) : semAno(mesDe(m[1]), +m[2]), m[4]];
    } else if ((m = /^(\d{1,2})(?:st|nd|rd|th|º)?(?: de)? ([a-z]{3,9})\.?(?:,?(?: de)? (\d{4}))?(?=[, ]|$)(.*)$/.exec(s)) && mesDe(m[2])) {
      [data, resto] = [m[3] ? montarData(+m[3], mesDe(m[2]), +m[1]) : semAno(mesDe(m[2]), +m[1]), m[4]];
    }
    if (!data) return null;
    const hora = lerHora(resto || '');
    return hora === null ? null : { data, hora: hora || null };
  }
  function lerIntervalo(valor) {
    const p = str(valor).split(/\s*(?:→|->)\s*/);
    const ini = lerQuando(p[0]);
    if (!ini) return null;
    if (p.length < 2) return { ...ini, fim: null };
    const fim = lerQuando(p[1]) || (lerHora(baixo(p[1])) ? { data: ini.data } : null);
    return fim ? { ...ini, fim: fim.data } : null;
  }
  const lerMs = v => { const n = Number(v); return Number.isFinite(n) && n > 0 && n < 8e15 ? new Date(n) : null; };
  const instante = d => (d && !isNaN(d) && d.getFullYear() >= 1970 && d.getFullYear() <= 2200 ? d.toISOString() : null);
  const instanteDe = v => { const q = lerQuando(v); return q ? instante(new Date(`${q.data}T${q.hora || '12:00'}:00`)) : null; };

  const UNIDADES = [[/^(?:days?|dias?)$/, 'diaria'], [/^(?:weeks?|semanas?)$/, 'semanal'], [/^(?:months?|mes|meses)$/, 'mensal'], [/^(?:years?|anos?)$/, 'anual']];
  const SOZINHAS = new Map([['daily', 'diaria'], ['diariamente', 'diaria'], ['everyday', 'diaria'], ['weekly', 'semanal'], ['semanalmente', 'semanal'], ['monthly', 'mensal'], ['mensalmente', 'mensal'], ['yearly', 'anual'], ['annually', 'anual'], ['anualmente', 'anual']]);
  const unidade = t => { const x = UNIDADES.find(([re]) => re.test(t)); return x ? x[1] : null; };
  function lerRepete(valor, base) {
    let s = baixo(valor), hora = null;
    if (!s || s.length > 80) return null;
    s = s.replace(/ when done$/, '');
    const comHora = /^(.*?)(?:,? (?:at|as|@) ?|,? )(\d{1,2}(?::\d{2}| ?h(?:\d{2})?)? ?(?:am|pm)?)$/.exec(s);
    if (comHora && lerHora(comHora[2])) { hora = lerHora(comHora[2]); s = comHora[1]; }
    const agora = new Date(), jaPassou = hora && hora <= `${u().pad(agora.getHours())}:${u().pad(agora.getMinutes())}`;
    const daqui = n => u().iso(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + n));
    const pronto = (freq, intervalo, data) => ({ recorrencia: { freq, intervalo }, hora, data: base || data || daqui(jaPassou || !hora ? 1 : 0) });
    if (SOZINHAS.has(s)) return pronto(SOZINHAS.get(s), 1);
    const m = /^(?:every!?|ev!?|tod[oa]s? (?:os |as )?|a cada|cada) ?(.+)$/.exec(s);
    if (!m) return null;
    const r = m[1].replace(/^(?:other|outr[oa]) /, '2 ').replace(/-feira$/, '');
    if (unidade(r)) return pronto(unidade(r), 1);
    let x = /^(\d{1,3}) ([a-z]+)$/.exec(r);
    if (x && unidade(x[2]) && +x[1] > 0) return pronto(unidade(x[2]), +x[1]);
    const semana = /^(?:week on )?([a-z]+)$/.exec(r);
    if (semana && diaDe(semana[1]) >= 0) {
      const falta = (diaDe(semana[1]) - agora.getDay() + 7) % 7;
      return pronto('semanal', 1, daqui(falta === 0 && jaPassou ? 7 : falta));
    }
    x = /^(?:month on the |dia )?(\d{1,2})(?:st|nd|rd|th)?$/.exec(r);
    if (x && +x[1] >= 1 && +x[1] <= 28) {
      const d = new Date(agora.getFullYear(), agora.getMonth(), +x[1]);
      if (u().iso(d) < u().hoje()) d.setMonth(d.getMonth() + 1);
      return pronto('mensal', 1, u().iso(d));
    }
    x = lerQuando(r);
    if (x && /[a-z]{3}/.test(r) && !/\d{4}/.test(r)) return pronto('anual', 1, x.data < u().hoje() ? montarData(+x.data.slice(0, 4) + 1, +x.data.slice(5, 7), +x.data.slice(8)) || x.data : x.data);
    return null;
  }

  function lerValor(valor) {
    let s = str(valor).replace(/[^\d.,-]/g, '');
    if (!/\d/.test(s) || s.length > 20 || /[a-z]{4,}/i.test(str(valor))) return null;
    const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (v >= 0 && p >= 0) s = v > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (v >= 0) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
    else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return u().valorGasto(Number(s));
  }

  function novoPlano() {
    return { origens: new Set(), janelas: new Map(), projetos: new Map(), pastas: new Map(), notas: [], tarefas: [], fora: new Map(), vistas: new Map() };
  }
  const fora = (p, motivo, n = 1) => { if (n > 0) p.fora.set(motivo, (p.fora.get(motivo) || 0) + n); };
  const unica = (p, chave) => { const n = (p.vistas.get(chave) || 0) + 1; p.vistas.set(chave, n); return n === 1 ? chave : `${chave}#${n}`; };
  const paragrafos = (...partes) => partes.map(x => (Array.isArray(x) ? x.filter(Boolean).join('\n') : str(x).trim())).filter(Boolean).join('\n\n');
  const rotulado = (nome, valor) => (valor ? `${App.t(nome)}: ${valor}` : '');
  const linkMd = (nome, url) => (/^https?:\/\/[^\s<>"]+$/i.test(str(url)) ? `[${umaLinha(nome).replace(/[[\]]/g, '') || url}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})` : '');
  function pastaDe(p, origem, nomes) {
    const limpos = nomes.map(umaLinha).filter(Boolean).slice(0, 2);
    if (!limpos.length) return null;
    const chave = `${origem}|pasta|${limpos.map(baixo).join('/')}`;
    if (!p.pastas.has(chave)) p.pastas.set(chave, { chave, nome: limpos.join(' / ') });
    return chave;
  }
  function projetoDe(p, chave, nome, descricao = '') {
    if (!p.projetos.has(chave)) p.projetos.set(chave, { chave, nome: umaLinha(nome).slice(0, 200) || App.t('Sem nome'), descricao });
    return chave;
  }
  function addNota(p, n) {
    if (!n.titulo.trim() && !n.texto.trim()) { fora(p, 'vazias'); return null; }
    p.notas.push(n);
    return n;
  }
  function addTarefa(p, t) {
    const titulo = umaLinha(t.titulo);
    if (!titulo) { fora(p, 'vazias'); return null; }
    if (titulo.length > MAX_TITULO) t.notas = paragrafos(titulo, t.notas);
    p.tarefas.push(Object.assign(t, { titulo }));
    return t;
  }
  function comoPasso(p, pai, f) {
    pai.subtarefas = pai.subtarefas || [];
    pai.subtarefas.push({ t: limpaTitulo(f.titulo), feito: !!f.feito });
    const quando = [f.data, f.prazo].filter(Boolean).map(d => u().fmtData(d)).join(' → ');
    if (!quando && !str(f.notas).trim()) return;
    pai.notas = paragrafos(pai.notas, `**${umaLinha(f.titulo)}**${quando ? ` (${quando})` : ''}${str(f.notas).trim() ? `\n${f.notas.trim()}` : ''}`);
  }
  const datas = (inicio, fim) => (inicio && fim && inicio.data !== fim.data ? { data: inicio.data, hora: inicio.hora || null, prazo: fim.data } : { data: (fim || inicio || {}).data || null, hora: (fim || inicio || {}).hora || null, prazo: null });

  const semMd = t => t.replace(/!?\[([^\]\n]{0,300})\]\([^\s()]{0,2000}\)/g, '$1').replace(/\*\*|~~|`|==/g, '').replace(/(^|\s)__(?=\S)|(\S)__(?=\s|$)/g, '$1$2').replace(/(^|\s)[*_](?=\S)|(\S)[*_](?=\s|$)/g, '$1$2').replace(/\s+/g, ' ').trim();
  const RE_LINK = /(!?)\[([^[\]\n]{0,500})\]\((<[^<>\n]{0,2000}>|[^\s()]{0,2000}(?:\([^\s()]{0,300}\)[^\s()]{0,300}){0,4})(?:\s+"[^"\n]{0,300}")?\)/g;
  const RE_WIKI = /(!?)\[\[([^[\]\n|]{1,400})(?:\|([^[\]\n]{0,400}))?\]\]/g;
  const RE_CAIXA = /^((?:\s|>){0,40})(?:[-*+]|\d{1,9}[.)])\s+\[(.)\]\s+(.*)$/u;
  const RE_DADOS = /data:[a-z]{1,20}\/[a-z0-9.+-]{1,40};base64,[A-Za-z0-9+/=]+/gi;
  const decodificar = s => { try { return decodeURIComponent(s); } catch (err) { return s; } };
  const fimDe = s => s.slice(s.lastIndexOf('/') + 1);
  const extDe = s => { const m = /\.([a-z0-9]{1,8})$/i.exec(s); return m ? m[1].toLowerCase() : ''; };

  function limparMd(p, texto, { limpaNome = x => x } = {}) {
    const linhas = texto.replace(/\r\n?/g, '\n').split('\n'), saida = [], caixas = [];
    const semDados = () => { fora(p, 'anexos'); return ''; };
    const link = (m, img, nome, alvo) => {
      const url = alvo.replace(/^<|>$/g, '');
      if (/^(?:https?:|mailto:)/i.test(url)) return img ? linkMd(nome || App.t('imagem'), url) || nome : m;
      if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return nome;
      const arq = fimDe(decodificar(url.split(/[?#]/)[0])), ext = extDe(arq);
      if (img || ANEXO.test(ext)) { fora(p, 'anexos'); return `(${App.t('anexo')}: ${nome || arq})`; }
      if (!url.startsWith('#')) fora(p, 'links');
      return nome || limpaNome(arq.replace(/\.(?:md|csv)$/i, ''));
    };
    const wiki = (m, img, alvo, apelido) => {
      const ext = extDe(alvo.split('#')[0]);
      if (img && ext !== 'md' && ext) { fora(p, 'anexos'); return `(${App.t('anexo')}: ${fimDe(alvo)})`; }
      fora(p, 'links');
      return umaLinha(apelido) || fimDe(alvo.replace(/\.md(?=#|$)/i, '')).replace(/^#\^?/, '').replace(/#\^?/g, ' › ');
    };
    let cerca = '';
    for (let l of linhas) {
      const f = /^(?:\s|>){0,40}(```+|~~~+)/.exec(l);
      if (f && (!cerca || f[1].startsWith(cerca))) { cerca = cerca ? '' : f[1].slice(0, 3); saida.push(l); continue; }
      if (cerca) { saida.push(l); continue; }
      if (l.includes(';base64,')) l = l.replace(RE_DADOS, semDados).replace(/!\[([^\]\n]{0,300})\]\(\)/g, `(${App.t('imagem')})`);
      if (l.length <= LINHA_LONGA) {
        if (l.includes('[[')) l = l.replace(RE_WIKI, wiki);
        if (l.includes('](')) l = l.replace(RE_LINK, link);
        if (/^\s*<\/?aside>\s*$/i.test(l)) continue;
        const c = RE_CAIXA.exec(l);
        if (c) caixas.push({ recuo: c[1].replace(/\t/g, '    ').length, marca: c[2], corpo: c[3] });
        else if (l.trim() && !/^\s/.test(l)) caixas.push(null);
      }
      saida.push(l);
    }
    return { texto: saida.join('\n').trim(), caixas };
  }

  const EMOJI_DATA = [['prazo', /(?:📅|📆|🗓)\ufe0f? ?(\d{4}-\d{2}-\d{2})/u], ['inicio', /(?:⏳|⌛)\ufe0f? ?(\d{4}-\d{2}-\d{2})/u], ['comeco', /🛫\ufe0f? ?(\d{4}-\d{2}-\d{2})/u],
    ['criado', /➕\ufe0f? ?(\d{4}-\d{2}-\d{2})/u], ['', /(?:✅|❌)\ufe0f? ?(\d{4}-\d{2}-\d{2})/u], ['', /(?:🆔|⛔|🏁)\ufe0f? ?[\w,-]+/u]];
  const EMOJI_PRIO = [[/🔺|⏫/u, 'alta'], [/🔼/u, 'media'], [/🔽|⏬/u, 'baixa']];
  const CAMPO_DV = new Map([['due', 'prazo'], ['scheduled', 'inicio'], ['start', 'comeco'], ['created', 'criado'], ['completion', ''], ['cancelled', ''], ['id', ''], ['dependson', ''], ['oncompletion', ''], ['priority', 'prio'], ['repeat', 'repete']]);
  const PRIO_DV = new Map([['highest', 'alta'], ['high', 'alta'], ['medium', 'media'], ['low', 'baixa'], ['lowest', 'baixa']]);
  const TAG_GERAL = new Set(['task', 'tasks', 'tarefa', 'tarefas', 'todo']);
  const RE_TAG = /(^|\s)#([\p{L}\p{N}_/-]{1,100})/gu;
  function lerCaixa(c) {
    let s = c.corpo.replace(/\s\^[A-Za-z0-9-]{1,80}\s*$/, '');
    const d = { prioridade: 'nenhuma' }, etiquetas = [];
    s = s.replace(/[[(]([A-Za-z]{2,20})::\s?([^\][()]{0,100})[\])]/g, (m, k, v) => {
      const campo = CAMPO_DV.get(k.toLowerCase());
      if (campo === undefined) return m;
      if (campo === 'prio') d.prioridade = PRIO_DV.get(baixo(v)) || 'nenhuma';
      else if (campo && !d[campo]) d[campo] = v.trim();
      return '';
    });
    for (const [campo, re] of EMOJI_DATA) s = s.replace(re, (m, v) => { if (campo && !d[campo]) d[campo] = v; return ''; });
    for (const [re, v] of EMOJI_PRIO) if (re.test(s)) { d.prioridade = v; s = s.replace(re, ''); }
    s = s.replace(/🔁\ufe0f? ?([A-Za-z0-9, ]{1,80})/u, (m, v) => { d.repete = v.trim(); return ''; });
    for (const m of s.matchAll(RE_TAG)) if (/\D/.test(m[2]) && !TAG_GERAL.has(baixo(m[2]))) etiquetas.push(m[2]);
    for (let antes = ''; antes !== s;) { antes = s; s = s.replace(/\s*(?:^|\s)#[\p{L}\p{N}_/-]{1,100}\s*$/u, ''); }
    const urls = [...s.matchAll(/\[([^\]\n]{1,300})\]\((https?:\/\/[^\s()]{1,2000})\)/g)].map(m => linkMd(m[1], m[2]));
    const q = k => (d[k] ? lerQuando(d[k]) : null);
    const quando = datas(q('inicio') || q('comeco'), q('prazo')), rep = d.repete ? lerRepete(d.repete, quando.data) : null;
    return { titulo: semMd(s), notas: paragrafos(urls, d.repete && !rep ? rotulado('Repetição', d.repete) : ''), ...quando, ...(rep || {}), hora: (rep && rep.hora) || quando.hora, prioridade: d.prioridade,
      etiquetas, feito: /x/i.test(c.marca), criado: d.criado ? instanteDe(d.criado) : null };
  }
  function caixasDe(p, caixas, nota) {
    let pai = null, recuoPai = 0;
    for (const c of caixas) {
      if (!c) { pai = null; continue; }
      if (c.marca === '-') { fora(p, 'canceladas'); continue; }
      const t = lerCaixa(c);
      if (!t.titulo) continue;
      if (pai && c.recuo > recuoPai) { comoPasso(p, pai, t); continue; }
      recuoPai = c.recuo;
      pai = addTarefa(p, { ...t, chave: unica(p, `${nota.chave}|caixa|${baixo(t.titulo)}`), caixa: true, nota: nota.chave, arq: nota.arq });
    }
  }

  function lerCabecalhoYaml(texto) {
    const m = /^---[ \t]*\n([\s\S]{0,20000}?)\n(?:---|\.\.\.)[ \t]*(?:\n|$)/.exec(texto);
    if (!m) return { campos: [], corpo: texto };
    const campos = [];
    const valor = v => v.trim().replace(/^(["'])([\s\S]*)\1$/, '$2');
    for (const l of m[1].split('\n')) {
      const item = /^\s*-\s+(.*)$/.exec(l), kv = /^([^\s:#][^:]{0,80}):(?:\s+(.*))?$/.exec(l);
      if (item && campos.length) campos[campos.length - 1][1].push(valor(item[1]));
      else if (kv) {
        const v = str(kv[2]).trim();
        campos.push([kv[1].trim(), /^\[.*\]$/.test(v) ? v.slice(1, -1).split(',').map(valor).filter(Boolean) : v && !/^[|>][-+]?$/.test(v) ? [valor(v)] : []]);
      } else if (l.trim() && campos.length) campos[campos.length - 1][1].push(l.trim());
    }
    return { campos, corpo: texto.slice(m[0].length) };
  }

  const semRaiz = caminhos => {
    const primeiro = caminhos.length ? caminhos[0].split('/')[0] : '';
    return caminhos.length && caminhos.every(c => c.startsWith(primeiro + '/')) ? primeiro.length + 1 : 0;
  };

  async function deObsidian(p, arquivos, ctx) {
    p.origens.add('obsidian');
    const corte = semRaiz(arquivos.map(a => a.caminho));
    for (const a of arquivos) {
      await ctx.pausa();
      const caminho = a.caminho.slice(corte), partes = caminho.split('/'), nome = partes.pop().replace(/\.(?:md|markdown)$/i, '');
      const texto = await ctx.ler(p, a, MAX_NOTA);
      if (texto === null) continue;
      const { campos, corpo } = lerCabecalhoYaml(texto.replace(/\r\n?/g, '\n')), md = limparMd(p, corpo);
      const etiquetas = [], resto = [];
      let criado = null, fixada = false;
      for (const [k, v] of campos) {
        const c = norm(k);
        if (c === 'tags' || c === 'tag') { for (const x of v) for (const y of x.split(/[,\s]+/)) if (y) etiquetas.push('#' + y.replace(/^#/, '')); continue; }
        if (c === 'cssclasses' || c === 'cssclass' || !v.length) continue;
        if ((c === 'pinned' || c === 'fixada') && feitoDe(v[0])) { fixada = true; continue; }
        if (!criado && ['created', 'criado', 'criado em', 'date', 'data', 'date created'].includes(c)) criado = instanteDe(v[0]);
        resto.push(`${k}: ${v.map(x => x.replace(RE_WIKI, (m, i, alvo, ap) => ap || alvo)).join(', ')}`);
      }
      const nota = addNota(p, { chave: `obsidian|${caminho.toLowerCase()}`, titulo: nome, texto: paragrafos(md.texto, [rotulado('Etiquetas', [...new Set(etiquetas)].join(' ')), ...resto]),
        pasta: pastaDe(p, 'obsidian', partes), fixada, criado, editado: instante(a.modificado) });
      if (nota) caixasDe(p, md.caixas, nota);
    }
  }

  function deKeep(p, o, caminho) {
    p.origens.add('keep');
    const criado = lerMs(o.createdTimestampUsec / 1000), editado = lerMs(o.userEditedTimestampUsec / 1000);
    fora(p, 'anexos', lista(o.attachments).length);
    if (o.isTrashed === true) { fora(p, 'lixeira'); return; }
    const itens = lista(o.listContent).filter(obj).map(x => ({ t: umaLinha(x.text), feito: x.isChecked === true })).filter(x => x.t);
    const corpo = str(o.textContent).trim() || (o.textContentHtml ? semHtml(o.textContentHtml) : '');
    const links = lista(o.annotations).filter(obj).map(x => (typeof x.url === 'string' && !corpo.includes(x.url) ? linkMd(x.title, x.url) : '')).filter(Boolean);
    const etiquetas = lista(o.labels).map(x => (obj(x) ? umaLinha(x.name) : '')).filter(Boolean);
    const chave = unica(p, `keep|${criado ? criado.getTime() : caminho}`);
    const nota = addNota(p, { chave, titulo: umaLinha(o.title), texto: paragrafos(corpo, itens.map(x => `- [${x.feito ? 'x' : ' '}] ${x.t}`), links, etiquetas.length > 1 ? rotulado('Etiquetas', etiquetas.map(x => '#' + x.replace(/\s+/g, '-')).join(' ')) : ''),
      pasta: etiquetas.length ? pastaDe(p, 'keep', [etiquetas[0]]) : null, fixada: o.isPinned === true, criado: instante(criado), editado: instante(editado), arq: o.isArchived === true });
    if (nota) for (const x of itens) addTarefa(p, { chave: unica(p, `${chave}|caixa|${baixo(x.t)}`), titulo: x.t, feito: x.feito, caixa: true, nota: chave, arq: nota.arq });
  }
  const ENTIDADES = new Map([['amp', '&'], ['quot', '"'], ['apos', "'"], ['lt', '<'], ['gt', '>'], ['nbsp', ' ']]);
  const entidades = s => (s.includes('&') ? s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (m, c) => {
    if (c[0] !== '#') return ENTIDADES.get(c.toLowerCase()) ?? m;
    const n = /^#x/i.test(c) ? parseInt(c.slice(2), 16) : Number(c.slice(1));
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : m;
  }) : s);
  const semHtml = h => entidades(str(h).replace(/<br\s?\/?>|<\/(?:p|div|li)>/gi, '\n').replace(/<[^<>]{0,2000}>/g, '')).replace(/\n{3,}/g, '\n\n').trim();

  const CONCLUIDA = new Set(['done', 'complete', 'completed', 'closed', 'finished', 'resolved', 'shipped', 'feito', 'feita', 'feitos', 'concluido', 'concluida', 'concluidos', 'concluidas', 'finalizado', 'finalizada', 'finalizados', 'pronto', 'pronta', 'entregue', 'entregues', 'encerrado', 'encerrada']);
  const ANDANDO = new Set(['in progress', 'doing', 'em andamento', 'em progresso', 'fazendo', 'in review', 'em execucao']);
  const ABERTA = new Set(['to do', 'todo', 'a fazer', 'open', 'not started', 'nao iniciado', 'nao iniciada', 'nao comecou', 'backlog', 'pendente']);
  const situacao = v => { const s = norm(v).replace(/[^\p{L}\p{N} ]/gu, '').trim(); return CONCLUIDA.has(s) ? 'feito' : ANDANDO.has(s) ? 'andando' : ABERTA.has(s) || !s ? 'aberta' : 'outra'; };

  const CORES_TRELLO = new Map([['green', 'green'], ['yellow', 'yellow'], ['orange', 'orange'], ['red', 'red'], ['purple', 'purple'], ['blue', 'blue'], ['sky', 'teal'], ['lime', 'green'], ['pink', 'pink'], ['black', 'gray']]);
  const NOME_VALOR = /^(?:valor|preco|custo|orcamento|total|price|cost|value|amount|budget)\b/;
  async function deTrello(p, o, ctx) {
    p.origens.add('trello');
    const idTexto = v => (typeof v === 'string' && v.length < 200 ? v : '');
    const pos = (a, b) => (Number(a.pos) || 0) - (Number(b.pos) || 0);
    const quadro = `trello|${idTexto(o.id) || umaLinha(o.name)}`, nome = umaLinha(o.name).slice(0, 60) || 'Trello';
    const listas = lista(o.lists).filter(l => obj(l) && idTexto(l.id)).sort(pos), porId = new Map(listas.map(l => [l.id, l]));
    const membros = new Map(lista(o.members).filter(obj).map(m => [m.id, umaLinha(m.fullName) || umaLinha(m.username)]));
    const campos = new Map(lista(o.customFields).filter(obj).map(c => [c.id, c]));
    const listasDoCartao = new Map(), comentarios = new Map();
    for (const c of lista(o.checklists).filter(obj).sort(pos)) { if (!listasDoCartao.has(c.idCard)) listasDoCartao.set(c.idCard, []); listasDoCartao.get(c.idCard).push(c); }
    for (const a of lista(o.actions)) {
      if (!obj(a) || a.type !== 'commentCard' || !obj(a.data) || !obj(a.data.card) || !str(a.data.text).trim()) continue;
      if (!comentarios.has(a.data.card.id)) comentarios.set(a.data.card.id, []);
      const q = lerQuando(a.date), quem = obj(a.memberCreator) ? umaLinha(a.memberCreator.fullName) : '';
      comentarios.get(a.data.card.id).unshift(`${[q && u().fmtData(q.data), quem].filter(Boolean).join(', ')}: ${a.data.text.trim()}`);
    }
    if (lista(o.actions).length >= 1000) fora(p, 'comentarios');
    const cores = ['gray', 'blue', 'teal', 'orange', 'purple', 'pink', 'yellow'];
    const colunas = listas.filter(l => l.closed !== true).map((l, i) => { const feita = situacao(l.name) === 'feito'; return { id: idDe('c', `${quadro}|${l.id}`), nome: umaLinha(l.name).slice(0, 60) || App.t('Sem nome'), cor: feita ? 'green' : cores[i % cores.length], concluida: feita }; });
    if (!colunas.some(c => !c.concluida)) colunas.unshift({ id: idDe('c', quadro + '|a-fazer'), nome: App.t('A fazer'), cor: 'gray', concluida: false });
    if (!colunas.some(c => c.concluida)) colunas.push({ id: idDe('c', quadro + '|feito'), nome: App.t('Feito'), cor: 'green', concluida: true });
    const concluidas = colunas.filter(c => c.concluida), ultima = concluidas[concluidas.length - 1];
    p.janelas.set(quadro, { chave: quadro, nome, colunas });
    const ordemLista = new Map(listas.map((l, i) => [l.id, i]));
    const cartoes = lista(o.cards).filter(obj).sort((a, b) => (ordemLista.get(a.idList) ?? 1e6) - (ordemLista.get(b.idList) ?? 1e6) || pos(a, b));
    for (const c of cartoes) {
      await ctx.pausa();
      if (c.isTemplate === true) { fora(p, 'modelos'); continue; }
      const l = porId.get(c.idList), arq = c.closed === true || !!(l && l.closed === true);
      const col = colunas.find(x => x.id === idDe('c', `${quadro}|${c.idList}`)), feito = c.dueComplete === true || !!(col && col.concluida);
      const etiquetas = lista(c.labels).map(x => (obj(x) ? { nome: umaLinha(x.name), cor: CORES_TRELLO.get(str(x.color).split('_')[0]) } : null)).filter(x => x && x.nome);
      const passos = [], grupos = listasDoCartao.get(c.id) || [];
      for (const g of grupos) for (const i of lista(g.checkItems).filter(obj).sort(pos)) if (umaLinha(i.name)) passos.push({ t: limpaTitulo((grupos.length > 1 && umaLinha(g.name) ? umaLinha(g.name) + ': ' : '') + semMd(i.name)), feito: i.state === 'complete' });
      const links = [];
      for (const a of lista(c.attachments).filter(obj)) { if (a.isUpload === true) fora(p, 'anexos'); else if (linkMd(a.name, a.url)) links.push(linkMd(a.name, a.url)); }
      let valor = null;
      const extras = [];
      for (const i of lista(c.customFieldItems).filter(obj)) {
        const def = campos.get(i.idCustomField), v = obj(i.value) ? i.value : {};
        if (!def) continue;
        const op = i.idValue ? lista(def.options).find(x => obj(x) && x.id === i.idValue) : null;
        const txt = op && obj(op.value) ? umaLinha(op.value.text) : v.checked != null ? App.t(v.checked === 'true' ? 'Sim' : 'Não') : v.date ? u().fmtData((lerQuando(v.date) || {}).data) : umaLinha(v.number ?? v.text);
        if (v.number != null && valor === null && NOME_VALOR.test(norm(def.name))) { valor = u().valorGasto(Number(v.number)); if (valor !== null) continue; }
        if (txt) extras.push(`${umaLinha(def.name)}: ${txt}`);
      }
      const gente = lista(c.idMembers).map(id => membros.get(id)).filter(Boolean), falas = comentarios.get(c.id) || [];
      addTarefa(p, { chave: `trello|${idTexto(c.id) || unica(p, quadro + '|' + baixo(c.name))}`, titulo: semMd(str(c.name)), notas: paragrafos(limparMd(p, str(c.desc)).texto, links, [rotulado('Responsáveis', gente.join(', ')), ...extras], falas.length ? [App.t('Comentários') + ':', ...falas] : ''),
        ...datas(c.start ? lerQuando(c.start) : null, c.due ? lerQuando(c.due) : null), etiquetas: etiquetas.map(x => x.nome), cor: etiquetas.length ? etiquetas[0].cor : null, subtarefas: passos, feito, valor,
        janela: quadro, coluna: feito && !(col && col.concluida) ? ultima.id : col ? col.id : null, criado: /^[0-9a-f]{24}$/i.test(str(c.id)) ? instante(lerMs(parseInt(c.id.slice(0, 8), 16) * 1000)) : null, arq });
    }
  }

  const listaTexto = v => {
    const s = semNulo(v);
    if (s.startsWith('[')) { try { const j = JSON.parse(s); if (Array.isArray(j)) return j.map(x => umaLinha(entidades(String(x)))).filter(Boolean); } catch (err) {} }
    return s.replace(/^\[|\]$/g, '').split(',').map(x => umaLinha(entidades(x)).replace(/^["']|["']$/g, '')).filter(Boolean);
  };
  const jsonDe = v => { try { return JSON.parse(semNulo(v)); } catch (err) { return null; } };
  const COL_CLICKUP = { id: ['task id'], titulo: ['task name', 'name'], notas: ['task content', 'description', 'content'], status: ['status'], prioridade: ['priority'], etiquetas: ['tags'], criado: ['date created', 'created'], inicio: ['start date'], inicioTxt: ['start date text'],
    fim: ['due date'], fimTxt: ['due date text'], pai: ['parent id', 'parent'], lista: ['list name', 'list', 'lists'], pasta: ['folder name/path', 'folder name', 'folder'], espaco: ['space name', 'space'], comentarios: ['comments'], passos: ['checklists'], anexos: ['attachments'], gente: ['assignees', 'assignee'] };
  const IGNORAR_CLICKUP = /^(?:task custom id|custom task id|task link|url|task type|date (?:created|updated|closed|done)( text)?|(?:start|due) date text|time (?:estimated|spent|estimate|logged)( text)?|rolled up time( text)?|assigned comments|latest comment|comment count|linked docs|created by|subtasks.*|position)$/;
  const PRIO_CLICKUP = new Map([['1', 'alta'], ['2', 'alta'], ['3', 'media'], ['4', 'baixa']]);
  async function deClickup(p, texto, sep, ctx, arquivo) {
    p.origens.add('clickup');
    let h = null, k = null, extras = [];
    const linhas = new Map(), ordem = [];
    for (const l of csv(texto, sep)) {
      await ctx.pausa();
      if (!h) {
        h = l.map(norm);
        if (coluna(h, COL_CLICKUP.titulo) < 0) { h = null; continue; }
        k = Object.fromEntries(Object.entries(COL_CLICKUP).map(([c, nomes]) => [c, coluna(h, nomes)]));
        const usadas = new Set(Object.values(k));
        extras = h.map((n, i) => ({ n, i, nome: umaLinha(l[i]) })).filter(x => x.nome && !usadas.has(x.i) && !IGNORAR_CLICKUP.test(x.n));
        continue;
      }
      const v = c => (k[c] >= 0 && k[c] < l.length ? semNulo(l[k[c]]) : '');
      const titulo = entidades(v('titulo'));
      if (!umaLinha(titulo)) { fora(p, 'vazias'); continue; }
      const espaco = entidades(v('espaco')), pasta = listaTexto(v('pasta')).filter(x => norm(x) !== 'hidden').join(' / '), lst = entidades(v('lista')) || arquivo;
      const id = v('id') || unica(p, `${espaco}|${pasta}|${lst}|${baixo(titulo)}`);
      if (linhas.has(id)) continue;
      const st = situacao(v('status')), passos = [], cl = jsonDe(v('passos'));
      if (Array.isArray(cl)) for (const g of cl.filter(obj)) for (const x of lista(g.items)) { const nome = obj(x) ? x.name : x; if (umaLinha(nome)) passos.push({ t: limpaTitulo(entidades(nome)), feito: obj(x) && x.resolved === true }); }
      if (obj(cl)) for (const g of Object.keys(cl)) for (const x of lista(cl[g])) if (umaLinha(String(x))) passos.push({ t: limpaTitulo((Object.keys(cl).length > 1 ? entidades(g) + ': ' : '') + entidades(String(x))), feito: false });
      const falas = lista(jsonDe(v('comentarios'))).filter(obj).map(c => { const q = deData(lerMs(c.date) || new Date(NaN)) || lerQuando(c.date); return str(c.text).trim() ? `${[q && u().fmtData(q.data), umaLinha(entidades(str(c.by)))].filter(Boolean).join(', ')}: ${entidades(c.text).trim()}` : ''; }).filter(Boolean);
      const anexos = lista(jsonDe(v('anexos'))).filter(obj);
      fora(p, 'anexos', anexos.length);
      const dia = (c, t) => { const ms = lerMs(v(c)), q = ms ? deData(ms) : lerQuando(v(c)) || lerQuando(v(t)); return q ? { data: q.data, hora: null } : null; };
      let valor = null;
      const sobra = [];
      for (const x of extras) {
        const txt = umaLinha(entidades(semNulo(l[x.i] || '')));
        if (!txt || txt === '[]') continue;
        if (valor === null && NOME_VALOR.test(x.n) && lerValor(txt) !== null) valor = lerValor(txt); else sobra.push(`${x.nome}: ${txt}`);
      }
      const nome = [pasta, lst].filter(Boolean).join(' / ');
      const t = { chave: `clickup|${id}`, titulo: semMd(titulo), notas: paragrafos(limparMd(p, entidades(v('notas'))).texto, [st === 'outra' ? rotulado('Status', v('status')) : '', rotulado('Responsáveis', listaTexto(v('gente')).join(', ')), ...sobra],
        anexos.map(a => linkMd(a.title, a.url)), falas.length ? [App.t('Comentários') + ':', ...falas] : ''), ...datas(dia('inicio', 'inicioTxt'), dia('fim', 'fimTxt')),
        prioridade: PRIO_CLICKUP.get(v('prioridade')) || prioDe(v('prioridade')), etiquetas: listaTexto(v('etiquetas')), subtarefas: passos, feito: st === 'feito', andando: st === 'andando', valor, criado: instante(lerMs(v('criado'))),
        projeto: nome ? projetoDe(p, `clickup|${baixo(espaco)}|${baixo(nome)}`, nome, espaco) : null };
      linhas.set(id, { t, pai: v('pai') });
      ordem.push(id);
    }
    for (const id of ordem) {
      const { t, pai } = linhas.get(id);
      let topo = linhas.has(pai) ? pai : null;
      const vistos = new Set([id]);
      while (topo && !vistos.has(topo) && linhas.has(linhas.get(topo).pai)) { vistos.add(topo); topo = linhas.get(topo).pai; }
      if (topo && !vistos.has(topo) && topo !== id) {
        const alvo = linhas.get(topo).t;
        comoPasso(p, alvo, t);
        for (const s of t.subtarefas) alvo.subtarefas.push({ t: limpaTitulo(`${t.titulo}: ${s.t}`), feito: s.feito });
      }
      else addTarefa(p, t);
    }
  }

  const ENTRADA = new Set(['inbox', 'entrada', 'caixa de entrada']);
  async function deTodoist(p, texto, sep, ctx, arquivo) {
    p.origens.add('todoist');
    const nome = fimDe(arquivo).replace(/\.csv$/i, '').replace(/\s*\[[\w-]{6,}\]$/, '').trim(), base = `todoist|${baixo(nome)}`;
    const projeto = nome && !ENTRADA.has(baixo(nome)) ? projetoDe(p, base, nome) : null;
    let h = null, secao = '', topo = null, ultima = null;
    const falas = new Map(), prontas = [];
    for (const l of csv(texto, sep)) {
      await ctx.pausa();
      if (!h) { const x = l.map(norm); if (x.includes('type') && x.includes('content')) h = x; continue; }
      const v = c => { const i = h.indexOf(c); return i >= 0 && i < l.length ? l[i].trim() : ''; };
      const tipo = norm(v('type'));
      if (tipo === 'section') { secao = semMd(v('content')); topo = ultima = null; continue; }
      if (tipo === 'note') {
        const txt = v('content').replace(/\[\[\s?file\s[\s\S]*?\]\]/g, () => { fora(p, 'anexos'); return ''; }).trim();
        if (txt && ultima) { if (!falas.has(ultima)) falas.set(ultima, []); falas.get(ultima).push(txt); }
        continue;
      }
      if (tipo !== 'task') continue;
      const etiquetas = [];
      const titulo = v('content').replace(/^\*\s+/, '').replace(/(^|\s)@([^\s@]{1,100})/g, (m, a, e) => { etiquetas.push(e); return ' '; });
      const cru = v('date'), rep = lerRepete(cru), q = rep ? null : lerQuando(cru), fim = lerQuando(v('deadline'));
      const url = /\[([^\]\n]{1,300})\]\((https?:\/\/[^\s()]{1,2000})\)/.exec(titulo), gente = v('responsible').replace(/\s*\(\d+\)$/, ''), dura = v('duration');
      const t = { titulo: semMd(titulo), notas: paragrafos(v('description'), url ? linkMd(url[1], url[2]) : '', [etiquetas.length && secao ? rotulado('Seção', secao) : '', rotulado('Responsável', gente), dura && norm(dura) !== 'none' ? rotulado('Duração', `${dura} min`) : '', cru && !rep && !q ? rotulado('Data no Todoist', cru) : '']),
        data: rep ? rep.data : q ? q.data : null, hora: rep ? rep.hora : q ? q.hora : null, prazo: fim ? fim.data : null, recorrencia: rep ? rep.recorrencia : null, prioridade: PRIO_TODOIST.get(v('priority')) || 'nenhuma', etiquetas, categoria: secao, projeto, subtarefas: [] };
      if (!t.titulo) { fora(p, 'vazias'); continue; }
      const nivel = Number(v('indent')) || 1;
      ultima = t;
      if (nivel > 1 && topo) { prontas.push({ pai: topo, t }); continue; }
      t.chave = unica(p, `${base}|${baixo(secao)}|${baixo(t.titulo)}`);
      topo = t;
      prontas.push({ pai: null, t });
    }
    for (const { t } of prontas) if (falas.has(t)) t.notas = paragrafos(t.notas, [App.t('Comentários') + ':', ...falas.get(t)]);
    for (const { pai, t } of prontas) if (pai) comoPasso(p, pai, t); else addTarefa(p, t);
  }

  function deSimples(p, r) {
    p.origens.add(r.formato);
    fora(p, 'vazias', r.ignoradas);
    fora(p, 'cortadas', r.cortadas || 0);
    for (const t of r.tarefas) addTarefa(p, { ...t, chave: unica(p, `simples|${r.formato}|${baixo(t.categoria)}|${t.data || ''}|${baixo(t.titulo)}`) });
  }

  const RE_HASH = /^(.*?)[\s_-]*\b([0-9a-f]{32})(_all)?$/i;
  const semHash = nome => { const m = RE_HASH.exec(nome); return umaLinha(m ? m[1] : nome.replace(/_all$/i, '')); };
  const hashDe = nome => { const m = RE_HASH.exec(nome); return m ? m[2].toLowerCase() : ''; };
  const EMBRULHO = /^(?:Export(?:Block)?-[0-9a-f-]{8,}.*|Private & Shared|Private|Shared)$/i;
  const COL_NOTION = { feito: ['done', 'feito', 'feita', 'concluido', 'concluida', 'complete', 'completed', 'checkbox', 'pronto', 'finalizado', 'ok'], status: ['status', 'estado', 'situacao', 'etapa', 'stage', 'progress', 'progresso'], prazo: ['due', 'due date', 'deadline', 'prazo', 'vencimento', 'data limite', 'data de entrega', 'entrega', 'data de vencimento'],
    data: ['date', 'data', 'when', 'quando', 'start', 'start date', 'inicio', 'data de inicio', 'dia'], prioridade: ['priority', 'prioridade'], categoria: ['category', 'categoria', 'tags', 'tag', 'etiquetas', 'etiqueta', 'labels', 'label', 'tipo', 'type', 'area'],
    valor: ['valor', 'preco', 'custo', 'orcamento', 'total', 'price', 'cost', 'amount', 'value', 'budget'], notas: ['notes', 'notas', 'description', 'descricao', 'note'], criado: ['created', 'created time', 'criado em', 'criado', 'data de criacao'] };
  const semAlvo = v => umaLinha(str(v).replace(/\s?\((?:https:\/\/(?:www\.)?notion\.[a-z]+\/|[^()]{0,1500}%20|(?:\.\.\/){1,20})[^()]{0,1500}\)/g, ''));

  const nomeColuna = s => norm(s).replace(/[^\p{L}\p{N} ]/gu, '').trim();

  async function deNotion(p, mds, csvs, ctx) {
    p.origens.add('notion');
    const lugar = caminho => {
      const partes = caminho.split('/'), arq = partes.pop().replace(/\.(?:md|csv)$/i, '');
      while (partes.length && EMBRULHO.test(partes[0])) partes.shift();
      const pastas = partes.map(semHash);
      return { pastas, nome: semHash(arq), id: hashDe(arq), todas: /_all$/i.test(arq), dir: pastas.map(baixo).join('/') };
    };
    const juntoDe = l => (l.dir ? l.dir + '/' : '') + baixo(l.nome), bancos = new Map(), paginas = new Map(), comFilhas = new Set();
    for (const a of csvs) {
      const l = lugar(a.caminho), chave = `${juntoDe(l)}|${l.id}`, atual = bancos.get(chave);
      if (!atual || (l.todas && !atual.l.todas)) bancos.set(chave, { a, l });
    }
    for (const a of mds) { const l = lugar(a.caminho); comFilhas.add(l.dir); if (!paginas.has(l.dir)) paginas.set(l.dir, []); paginas.get(l.dir).push({ a, l }); }
    for (const { l } of bancos.values()) comFilhas.add(l.dir);
    const abrirPagina = async pg => {
      const cru = await ctx.ler(p, pg.a, MAX_NOTA);
      if (cru === null) return null;
      const m = /^\s*#\s+([^\n]*)(?:\n|$)/.exec(cru.replace(/\r\n?/g, '\n'));
      const texto = cru.replace(/\r\n?/g, '\n').slice(m ? m[0].length : 0).replace(/^\n+/, '');
      return { titulo: umaLinha(m ? m[1] : pg.l.nome), texto, chave: `notion|${pg.l.id || pg.a.caminho.toLowerCase()}`, editado: instante(pg.a.modificado) };
    };
    const semPropriedades = (texto, nomes) => {
      const linhas = texto.split('\n');
      let i = 0;
      while (i < linhas.length) { const m = /^([^:\n]{1,100}):(?:\s|$)/.exec(linhas[i]); if (!m || !nomes.has(nomeColuna(m[1]))) break; i++; }
      return linhas.slice(i).join('\n').trim();
    };
    const guardarNota = (pg, pasta, texto, extra = {}) => {
      const md = limparMd(p, texto, { limpaNome: semHash }), nota = addNota(p, { chave: pg.chave, titulo: pg.titulo, texto: md.texto, pasta, fixada: false, criado: null, editado: pg.editado, ...extra });
      if (nota) caixasDe(p, md.caixas, nota);
      return nota;
    };

    for (const { a, l } of bancos.values()) {
      await ctx.pausa();
      const texto = await ctx.ler(p, a, MAX_DADOS);
      if (texto === null) continue;
      const dir = juntoDe(l), linhas = [], doBanco = new Map(), soltas = [];
      for (const x of csv(texto, ',')) { await ctx.pausa(); linhas.push(x); }
      for (const pg of paginas.get(dir) || []) {
        await ctx.pausa();
        const aberta = await abrirPagina(pg);
        if (!aberta) continue;
        const t = baixo(aberta.titulo);
        if (!doBanco.has(t)) doBanco.set(t, []);
        doBanco.get(t).push(aberta);
      }
      paginas.delete(dir);
      const h = (linhas.shift() || []).map(umaLinha), hn = h.map(nomeColuna), nomes = new Set(hn), k = {};
      const usadas = new Set([0]);
      for (const [c, op] of Object.entries(COL_NOTION)) { const i = hn.findIndex((n, j) => !usadas.has(j) && op.includes(n)); k[c] = i; if (i > 0) usadas.add(i); }
      const ehTarefa = k.status > 0 || k.feito > 0 || k.prazo > 0, ehGasto = !ehTarefa && k.valor > 0 && k.data > 0;
      const banco = `notion|${l.id || dir}`, pasta = pastaDe(p, 'notion', [...l.pastas, l.nome]);
      for (const x of linhas) {
        await ctx.pausa();
        const v = c => (k[c] > 0 && k[c] < x.length ? semAlvo(x[k[c]]) : ''), titulo = umaLinha(x[0]);
        const pg = (doBanco.get(baixo(titulo)) || []).shift();
        if (!titulo && x.every(c => !c.trim())) { if (pg) soltas.push(pg); continue; }
        const quando = lerIntervalo(v('data')), prazo = lerIntervalo(v('prazo')), criado = v('criado') ? instanteDe(v('criado')) : null, valor = v('valor') ? lerValor(v('valor')) : null;
        const perdeu = c => k[c] > 0 && v(c);
        const linhasExtras = () => hn.map((n, i) => (i > 0 && !usadas.has(i) && semAlvo(x[i]) ? `${h[i]}: ${semAlvo(x[i])}` : '')).filter(Boolean);
        const chave = pg ? pg.chave : unica(p, `${banco}|${baixo(titulo)}`);
        if (!ehTarefa && !(ehGasto && valor !== null)) {
          if (pg) guardarNota(pg, pasta, pg.texto, { criado });
          else addNota(p, { chave, titulo, texto: h.map((n, i) => (i > 0 && semAlvo(x[i]) ? `${n}: ${semAlvo(x[i])}` : '')).filter(Boolean).join('\n'), pasta, fixada: false, criado, editado: null });
          continue;
        }
        const st = situacao(v('status')), categorias = v('categoria').split(/\s*,\s*/).filter(Boolean);
        const d = prazo && quando ? datas(quando, prazo) : prazo || quando ? datas((prazo || quando).fim ? prazo || quando : null, { ...(prazo || quando), data: (prazo || quando).fim || (prazo || quando).data }) : datas(null, null);
        if (d.prazo) d.hora = (quando || prazo).hora;
        const t = addTarefa(p, { chave: chave + '|linha', titulo: titulo || App.t('Sem título'), ...d, prioridade: prioDe(v('prioridade')), etiquetas: categorias, valor, feito: st === 'feito' || (k.feito > 0 && feitoDe(v('feito'))), andando: st === 'andando', gasto: ehGasto, criado,
          projeto: ehGasto ? null : projetoDe(p, banco, l.nome),
          notas: paragrafos(v('notas'), [st === 'outra' ? rotulado('Status', v('status')) : '', perdeu('data') && !quando ? `${h[k.data]}: ${v('data')}` : '', perdeu('prazo') && !prazo ? `${h[k.prazo]}: ${v('prazo')}` : '', perdeu('valor') && valor === null ? `${h[k.valor]}: ${v('valor')}` : '',
            perdeu('prioridade') && prioDe(v('prioridade')) === 'nenhuma' ? `${h[k.prioridade]}: ${v('prioridade')}` : '', ...linhasExtras()]) });
        const corpo = pg ? semPropriedades(pg.texto, nomes) : '';
        if (t && corpo) { const nota = guardarNota(pg, pasta, corpo, { criado }); if (nota && !ehGasto) t.nota = nota.chave; }
      }
      for (const resto of doBanco.values()) soltas.push(...resto);
      for (const pg of soltas) guardarNota(pg, pasta, pg.texto);
    }
    for (const grupo of paginas.values()) for (const pg of grupo) {
      await ctx.pausa();
      const aberta = await abrirPagina(pg);
      if (!aberta) continue;
      guardarNota(aberta, pastaDe(p, 'notion', comFilhas.has(juntoDe(pg.l)) ? [...pg.l.pastas, pg.l.nome] : pg.l.pastas), aberta.texto);
    }
  }

  function dividir(texto, teto) {
    if (texto.length * 6 <= teto || pesoJson(texto) <= teto) return [texto];
    const partes = [];
    let parte = '', peso = 0;
    const fecha = () => { if (parte) partes.push(parte); parte = ''; peso = 0; };
    const por = (x, sep) => {
      const n = pesoJson(x) + 2;
      if (peso + n > teto) fecha();
      parte += (peso ? sep : '') + x;
      peso += n;
    };
    for (const linha of texto.split('\n')) {
      if (pesoJson(linha) + 2 <= teto) { por(linha, '\n'); continue; }
      for (let i = 0, sep = '\n'; i < linha.length; sep = '') {
        let f = Math.min(linha.length, i + Math.floor(teto / 6) - 1);
        if (f < linha.length && /[\ud800-\udbff]/.test(linha[f - 1])) f--;
        por(linha.slice(i, f), sep);
        i = f;
      }
    }
    fecha();
    return partes;
  }
  const limpo = s => { const t = str(s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ''); return typeof t.toWellFormed === 'function' ? t.toWellFormed() : t; };

  async function finalizar(p, ctx) {
    const { validar } = App.registros, notas = [], tarefas = [], donas = new Map();
    for (const n of p.notas) {
      await ctx.pausa();
      let titulo = umaLinha(limpo(n.titulo)), texto = limpo(n.texto).trim();
      if (titulo.length > MAX_TITULO_NOTA) texto = paragrafos(titulo, texto);
      titulo = titulo.slice(0, MAX_TITULO_NOTA);
      const partes = dividir(texto, TETO_NOTA);
      if (partes.length > 1) fora(p, 'divididas');
      const id = idDe('n', unica(p, 'nota|' + n.chave));
      if (!donas.has(n.chave)) donas.set(n.chave, id);
      partes.forEach((parte, i) => {
        const sufixo = partes.length > 1 ? ` (${i + 1}/${partes.length})` : '';
        const reg = validar('nota', { id: i ? `${id}-${i + 1}` : id, pastaId: null, titulo: titulo.slice(0, MAX_TITULO_NOTA - sufixo.length) + sufixo, texto: parte, fixada: !!n.fixada, ligacoes: [], criadoEm: n.criado || n.editado || u().agora(), excluidoEm: null });
        if (!reg || !reg.id) { fora(p, 'defeito'); return; }
        notas.push({ reg, pasta: n.pasta || null, arq: !!n.arq, quando: u().ms(n.editado || n.criado), tam: JSON.stringify(reg).length + 120 });
      });
    }
    for (const t of p.tarefas) {
      await ctx.pausa();
      let texto = limpo(t.notas).trim(), passos = (t.subtarefas || []).filter(s => s.t);
      if (texto.length > MAX_NOTAS_TAREFA || passos.length > MAX_PASSOS) fora(p, 'cortadas');
      if (passos.length > MAX_PASSOS) { texto = paragrafos(texto, passos.slice(MAX_PASSOS).map(s => `- [${s.feito ? 'x' : ' '}] ${s.t}`)); passos = passos.slice(0, MAX_PASSOS); }
      texto = texto.slice(0, MAX_NOTAS_TAREFA);
      const etiquetas = [...new Set((t.etiquetas || []).map(limpaCategoria).filter(Boolean))], principal = etiquetas[0] || limpaCategoria(t.categoria);
      if (etiquetas.length > 1) texto = paragrafos(texto, rotulado('Etiquetas', etiquetas.join(', ')));
      if (pesoJson([texto, passos]) > TETO_ITEM) { fora(p, 'cortadas'); texto = texto.slice(0, 15000); passos = passos.slice(0, 100); }
      const horaRep = t.recorrencia ? t.hora || App.estado.prefs.horaPadrao : t.hora || null;
      const reg = validar('item', t.gasto
        ? { id: idDe('t', t.chave), tipo: 'gasto', janelaId: 'tarefas', titulo: limpaTitulo(t.titulo), notas: texto, categoria: '', data: t.data, valorPago: t.valor, criadoEm: t.criado || u().agora(), excluidoEm: null }
        : { id: idDe('t', t.chave), tipo: 'tarefa', janelaId: 'tarefas', titulo: limpaTitulo(t.titulo), notas: texto, categoria: '', subcategoria: '', data: t.data || null, hora: t.data ? horaRep : null, prazo: t.prazo || null, lembrete: t.recorrencia ? horaRep : null,
          recorrencia: t.recorrencia && !t.feito ? t.recorrencia : null, prioridade: t.prioridade || 'nenhuma', subtarefas: passos.map(s => ({ t: s.t, feito: s.feito })), feito: !!t.feito, valorMin: t.valor ?? null, valorMax: t.valor ?? null, valorPago: null, pago: false,
          coluna: t.coluna || (t.andando && !t.feito ? 'fazendo' : null), projetoId: null, criadoEm: t.criado || u().agora(), excluidoEm: null });
      if (!reg || !reg.id || !reg.titulo) { fora(p, 'defeito'); continue; }
      tarefas.push({ reg, categoria: principal, cor: t.cor || null, projeto: t.projeto || null, janela: t.janela || null, nota: t.nota ? donas.get(t.nota) || null : null, caixa: !!t.caixa, arq: !!t.arq, tam: JSON.stringify(reg).length + 160 });
    }
    return { origens: [...p.origens], notas, tarefas, janelas: p.janelas, projetos: p.projetos, pastas: p.pastas, fora: p.fora };
  }

  const TIPOS_KEEP = ['isTrashed', 'isPinned', 'isArchived', 'userEditedTimestampUsec', 'createdTimestampUsec'];
  const ehKeep = o => obj(o) && TIPOS_KEEP.filter(k => Object.hasOwn(o, k)).length >= 3;

  async function reunir(arquivos, ctx) {
    const orc = App.zip.orcamento(), entradas = [];
    let defeitos = 0;
    const doZip = async (blob, nivel, raiz) => {
      const dentro = await App.zip.abrir(blob, orc);
      const keep = dentro.some(e => /(?:^|\/)Keep\/[^/]+\.json$/i.test(e.caminho));
      for (const e of dentro) {
        await ctx.pausa();
        if (keep && !/(?:^|\/)Keep\//i.test(e.caminho)) continue;
        if (extDe(e.caminho) === 'zip' && nivel < NIVEIS_ZIP && !/(?:^|\/)\./.test(e.caminho)) {
          const antes = entradas.length;
          try { await doZip(await e.blob(MAX_ZIP_DENTRO), nivel + 1, raiz); } catch (err) {
            if (!(err instanceof Recusa) || ['bomba', 'entradas', 'zip64', 'senha'].includes(err.motivo)) throw err;
            entradas.length = antes;
            defeitos++;
          }
        } else entradas.push({ caminho: e.caminho, modificado: e.modificado, bytes: e.bytes, raiz });
      }
    };
    for (const f of arquivos) {
      await ctx.pausa();
      const inicio = new Uint8Array(await f.slice(0, 4).arrayBuffer());
      if (inicio[0] === 0x50 && inicio[1] === 0x4b && (inicio[2] === 3 || inicio[2] === 5)) {
        if (!App.zip.suportado()) throw new Recusa('navegador');
        await doZip(f, 0, f.name);
      } else if (inicio[0] === 0x1f && inicio[1] === 0x8b) throw new Recusa('tgz');
      else if (/\.zip$/i.test(f.name)) throw new Recusa('corrompido');
      else entradas.push({ caminho: (f.caminho || f.webkitRelativePath || f.name).replace(/\\/g, '/').normalize('NFC'), modificado: f.lastModified ? new Date(f.lastModified) : null, raiz: '',
        bytes: async limite => { if (f.size > limite) throw new Recusa('grande'); return new Uint8Array(await f.arrayBuffer()); } });
    }
    return { entradas, defeitos };
  }

  function tabelaDe(texto) {
    for (const sep of [',', ';', '\t']) {
      let n = 0;
      for (const l of csv(texto.slice(0, 60000), sep)) {
        const h = l.map(norm);
        if (h.includes('type') && h.includes('content')) return { app: 'todoist', sep };
        if (h.includes('task name') && (h.includes('task id') || h.includes('status') || h.includes('list name'))) return { app: 'clickup', sep };
        if (++n >= 20) break;
      }
    }
    return null;
  }

  async function analisar(arquivos, { vivo = () => true, texto = null } = {}) {
    let marco = performance.now();
    const ctx = {
      async pausa() {
        if (performance.now() - marco < 12) return;
        await new Promise(r => setTimeout(r, 0));
        if (!vivo()) throw new Recusa('cancelado');
        marco = performance.now();
      },
      async ler(p, a, limite) {
        try { return App.zip.texto(await a.bytes(limite)).replace(/^\ufeff/, ''); } catch (err) {
          if (!(err instanceof Recusa) || ['bomba', 'senha', 'metodo', 'cancelado'].includes(err.motivo)) throw err;
          fora(p, err.motivo === 'grande' ? 'grandes' : 'defeito');
          return null;
        }
      }
    };
    const p = novoPlano();
    if (texto !== null) {
      const r = App.importador.ler(texto, '');
      if (r.grande) throw new Recusa('grande');
      if (!r.formato) throw new Recusa('formato');
      deSimples(p, r);
      return finalizar(p, ctx);
    }
    const { entradas, defeitos } = await reunir(arquivos, ctx);
    fora(p, 'defeito', defeitos);
    const visiveis = entradas.filter(e => !/(?:^|\/)\./.test(e.caminho)), cofre = entradas.length !== visiveis.length;
    fora(p, 'lixeira', entradas.filter(e => /(?:^|\/)\.trash\/.*\.md$/i.test(e.caminho)).length);
    const grupos = { md: [], csv: [], json: [], txt: [], html: [], anexo: [], outro: [] };
    for (const e of visiveis) {
      const x = extDe(e.caminho);
      if (/\.excalidraw\.md$/i.test(e.caminho)) grupos.outro.push(e);
      else (x === 'md' || x === 'markdown' ? grupos.md : x === 'csv' || x === 'tsv' ? grupos.csv : x === 'json' ? grupos.json : x === 'txt' ? grupos.txt : x === 'html' || x === 'htm' ? grupos.html : ANEXO.test(x) ? grupos.anexo : grupos.outro).push(e);
    }
    let keeps = 0, outros = grupos.outro.length;
    for (const e of grupos.json) {
      await ctx.pausa();
      const cru = await ctx.ler(p, e, MAX_DADOS);
      if (cru === null) continue;
      let o;
      try { o = JSON.parse(cru); } catch (err) { fora(p, 'defeito'); continue; }
      if (obj(o) && o.versao === 3 && Array.isArray(o.itens) && Array.isArray(o.janelas)) throw new Recusa('backup');
      if (ehKeep(o)) { keeps++; deKeep(p, o, e.caminho.toLowerCase()); continue; }
      if (obj(o) && Array.isArray(o.cards) && Array.isArray(o.lists)) { await deTrello(p, o, ctx); continue; }
      const r = cru.length <= App.importador.base.MAX_BYTES ? App.importador.ler(cru, e.caminho) : { formato: null };
      if (r.formato) deSimples(p, r); else outros++;
    }
    const doNotion = e => /(?:^|\/)[^/]*[0-9a-f]{32}(?:_all)?(?:\/|\.(?:md|csv)$)/i.test(e.caminho) || /_all\.csv$/i.test(e.caminho) || /^(?:Export(?:Block)?-[0-9a-f-]{8,})/i.test(e.caminho) || /^(?:ExportBlock-|Export-)[0-9a-f-]{8,}/i.test(fimDe(e.raiz || ''));
    const notion = !cofre && [...grupos.md, ...grupos.csv].some(doNotion);
    if (notion) await deNotion(p, grupos.md, grupos.csv.filter(e => extDe(e.caminho) === 'csv'), ctx);
    else {
      if (grupos.md.length) await deObsidian(p, grupos.md, ctx);
      for (const e of grupos.csv) {
        const cru = await ctx.ler(p, e, MAX_DADOS);
        if (cru === null) continue;
        const tab = tabelaDe(cru);
        if (tab && tab.app === 'todoist') await deTodoist(p, cru, tab.sep, ctx, e.caminho);
        else if (tab) await deClickup(p, cru, tab.sep, ctx, fimDe(e.caminho).replace(/\.csv$/i, ''));
        else if (grupos.md.length) outros++;
        else { const r = App.importador.ler(cru, e.caminho); if (r.formato && r.formato !== 'texto') deSimples(p, r); else outros++; }
      }
    }
    if (!p.origens.size) for (const e of grupos.txt) { const cru = await ctx.ler(p, e, App.importador.base.MAX_BYTES), r = cru === null ? {} : App.importador.ler(cru, e.caminho); if (r.formato) deSimples(p, r); else outros++; }
    else if (!keeps) outros += grupos.txt.length;
    if (!p.origens.size) {
      if (grupos.html.length) throw new Recusa('html');
      throw new Recusa(p.fora.get('grandes') ? 'grande' : p.fora.get('defeito') ? 'corrompido' : 'formato');
    }
    if (!keeps) { outros += grupos.html.length; if (!p.fora.get('anexos') || p.fora.get('anexos') < grupos.anexo.length) p.fora.set('anexos', grupos.anexo.length); }
    fora(p, 'outros', outros);
    if (!p.fora.get('anexos')) p.fora.delete('anexos');
    return finalizar(p, ctx);
  }

  const ehGasto = x => x.reg.tipo === 'gasto';
  const GRUPO = { notas: x => !x.arq, tarefas: x => !x.arq && !x.caixa && !ehGasto(x), gastos: x => !x.arq && ehGasto(x), caixas: x => !x.arq && x.caixa };
  function contar(plano, estado = App.estado) {
    const tem = new Set([...estado.itens, ...estado.notas].map(x => x.id)), nova = x => !tem.has(x.reg.id), n = (l, f) => l.filter(x => nova(x) && f(x)).length;
    const repetidas = [...plano.notas, ...plano.tarefas].filter(x => !nova(x)).length;
    return { notas: n(plano.notas, GRUPO.notas), tarefas: n(plano.tarefas, GRUPO.tarefas), gastos: n(plano.tarefas, GRUPO.gastos), caixas: n(plano.tarefas, GRUPO.caixas),
      arquivados: n(plano.notas, x => x.arq) + n(plano.tarefas, x => x.arq && !x.caixa), repetidas };
  }

  function montar(plano, sel, estado = App.estado) {
    const agora = Date.now(), tem = l => new Map(l.map(x => [x.id, x]));
    const idsNotas = tem(estado.notas), idsItens = tem(estado.itens), idsPastas = tem(estado.pastas), idsProjetos = tem(estado.projetos), idsJanelas = tem(estado.janelas);
    const quero = (x, tipo) => (x.arq ? sel.arquivados && (tipo === 'notas' || !x.caixa || sel.caixas) : tipo === 'notas' ? sel.notas : x.caixa ? sel.caixas : ehGasto(x) ? sel.gastos : sel.tarefas);
    const notas = plano.notas.filter(x => !idsNotas.has(x.reg.id) && quero(x, 'notas')), tarefas = plano.tarefas.filter(x => !idsItens.has(x.reg.id) && quero(x, 'tarefas'));
    const r = { janelas: [], projetos: [], pastas: [], notas: [], itens: [], categorias: Object.create(null), tam: 0, semVinculo: 0 };
    const recipiente = (mapa, ids, letra, criar) => {
      const feitos = new Map();
      return chave => {
        if (!chave || !mapa.has(chave)) return null;
        if (!feitos.has(chave)) {
          const id = idDe(letra, chave), atual = ids.get(id);
          if (!atual) criar(id, mapa.get(chave));
          feitos.set(chave, atual && atual.excluidoEm ? null : id);
        }
        return feitos.get(chave);
      };
    };
    const cores = App.CORES.filter(c => c !== 'gray'), cor = i => cores[i % cores.length], iso = n => new Date(n).toISOString();
    const pasta = recipiente(plano.pastas, idsPastas, 'f', (id, x) => r.pastas.push(App.registros.validar('pasta', { id, nome: limpo(x.nome).slice(0, 60), cor: cor(estado.pastas.length + r.pastas.length), icone: 'pasta', excluidoEm: null })));
    const projeto = recipiente(plano.projetos, idsProjetos, 'p', (id, x) => r.projetos.push(App.registros.validar('projeto', { id, nome: limpo(x.nome), descricao: limpo(x.descricao), coluna: 'andamento', cor: cor(estado.projetos.length + r.projetos.length), etapas: [], excluidoEm: null })));
    const janela = recipiente(plano.janelas, idsJanelas, 'j', (id, x) => r.janelas.push(App.registros.validar('janela', { id, nome: limpo(x.nome), tipo: 'custom', icone: 'janela', cor: cor(estado.janelas.length + r.janelas.length), kanbanAtivo: true, visao: 'kanban', ordemSemData: 'manual', colunas: x.colunas, excluidoEm: null })));

    const nomesCat = new Map(Object.keys(estado.categorias).map(n => [norm(n), n])), uso = new Map();
    for (const t of tarefas) if (t.categoria && !nomesCat.has(norm(t.categoria))) { const k = norm(t.categoria), x = uso.get(k) || { nome: t.categoria, cor: t.cor, n: 0 }; x.n++; uso.set(k, x); }
    [...uso].sort((a, b) => b[1].n - a[1].n).slice(0, MAX_CATEGORIAS).forEach(([k, x], i) => { nomesCat.set(k, x.nome); r.categorias[x.nome] = x.cor || cor(Object.keys(estado.categorias).length + i); });

    const dest = estado.prefs.destinoNovo, ligadas = new Map(), passo = Math.min(1, 2000 / (notas.length || 1));
    for (const t of tarefas) {
      const jan = janela(t.janela), cat = t.categoria ? nomesCat.get(norm(t.categoria)) : '';
      const it = { ...t.reg, janelaId: jan || 'tarefas', projetoId: projeto(t.projeto), categoria: cat || '' };
      if (it.tipo === 'gasto') delete it.projetoId;
      else Object.assign(it, { noLista: !!jan || dest !== 'kanban', noKanban: !!jan || dest !== 'lista', coluna: t.janela && !jan ? null : it.coluna });
      if (t.categoria && !cat) it.notas = paragrafos(it.notas, rotulado('Etiquetas', t.categoria));
      r.itens.push(it);
      r.tam += t.tam;
      if (t.nota) { if (!ligadas.has(t.nota)) ligadas.set(t.nota, []); ligadas.get(t.nota).push(it.id); }
    }
    notas.map((x, i) => ({ x, i })).sort((a, b) => a.x.quando - b.x.quando || b.i - a.i).forEach(({ x }, i) => {
      const alvos = ligadas.get(x.reg.id) || [];
      r.semVinculo += Math.max(0, alvos.length - App.u.LIGACOES_MAX);
      r.notas.push({ ...x.reg, pastaId: pasta(x.pasta), ligacoes: App.u.ligacoesLimpas(alvos.map(id => ({ t: 'item', id }))), atualizadoEm: iso(agora + Math.floor(i * passo)) });
      r.tam += x.tam + Math.min(alvos.length, App.u.LIGACOES_MAX) * 50;
    });
    r.total = r.notas.length + r.itens.length;
    r.registros = r.total + r.janelas.length + r.projetos.length + r.pastas.length;
    return r;
  }

  Object.assign(App.importador, { NOMES, analisar, contar, montar, _teste: { lerQuando, lerRepete, lerValor, lerIntervalo, dividir, embaralhar, limparMd, novoPlano, situacao } });
})();
