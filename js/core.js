(function () {
  'use strict';
  function agendaOk(x) { return typeof x === 'string' && x !== 'primary' && /^[A-Za-z0-9._@-]{1,256}$/.test(x) ? x : ''; }

  const App = window.App = window.App || {};
  const CHAVE = 'organizador-v3', CHAVE_V2 = 'organizador-v2', CHAVE_V1 = 'minhas-tarefas-v1', CHAVE_BACKUP = 'organizador-v3-backup';
  const COM_CONTA = !!App.contaAtiva;
  const PRE_LIMITE = 'limite:';
  const clone = o => JSON.parse(JSON.stringify(o));
  const pad = n => String(n).padStart(2, '0');

  App.I18N = { en: {} };
  const emMassa = {};
  App.emMassa = {
    registrar: (tipo, fn) => (emMassa[tipo] = emMassa[tipo] || []).push(fn),
    plano: (tipo, ids) => {
      for (const fn of emMassa[tipo] || []) { const p = fn(ids); if (p) return p; }
      return null;
    }
  };
  App.idioma = () => {
    const p = App.estado && App.estado.prefs && App.estado.prefs.idioma;
    if (p === 'pt' || p === 'en') return p;
    return /^pt/i.test(navigator.language || 'pt') ? 'pt' : 'en';
  };
  App.t = (texto, vars) => {
    const dic = App.I18N[App.idioma()];
    const base = (dic && typeof texto === 'string' && Object.hasOwn(dic, texto) && typeof dic[texto] === 'string' && dic[texto]) || texto;
    return vars ? String(base).replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(vars, k) ? vars[k] : m)) : base;
  };

  const svg = (p, w = 1.5) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const LISTA_SVG = svg('<path d="M7.5 5.5h9M7.5 10h9M7.5 14.5h9"/><path d="M3.8 5.5h.01M3.8 10h.01M3.8 14.5h.01" stroke-width="2.6"/>', 2);
  const CASA_SVG = svg('<path d="M3.5 9 10 3.5 16.5 9v7a1 1 0 0 1-1 1H12v-5H8v5H4.5a1 1 0 0 1-1-1z"/>');
  const ICONES = {
    inicio: CASA_SVG, casa: CASA_SVG,
    tarefas: svg('<circle cx="10" cy="10" r="7"/><path d="M6.8 10.2l2.2 2.2 4.2-4.6"/>'),
    projetos: svg('<rect x="3" y="3" width="6" height="6" rx="1.6"/><rect x="11" y="3" width="6" height="6" rx="1.6"/><rect x="3" y="11" width="6" height="6" rx="1.6"/><rect x="11" y="11" width="6" height="6" rx="1.6"/>'),
    lixeira: svg('<path d="M4 6h12M8 6V4.2c0-.4.3-.7.7-.7h2.6c.4 0 .7.3.7.7V6M5.5 6l.7 9.5c0 .8.7 1.5 1.5 1.5h4.6c.8 0 1.5-.7 1.5-1.5L14.5 6M8.5 9v5M11.5 9v5"/>'),
    ajustes: svg('<path d="M4 6h7M15 6h1M4 14h1M9 14h7"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/>'),
    lapis: svg('<path d="M12.6 4.4 15.6 7.4 7.4 15.6 3.8 16.2 4.4 12.6z"/><path d="m10.8 6.2 3 3"/>'),
    'sem-rede': svg('<path d="M6.2 6.6A4.2 4.2 0 0 1 14 8.2a3.4 3.4 0 0 1 2.4 5.6M13.2 15.5H6a3.6 3.6 0 0 1-1.4-6.9"/><path d="m3.5 3.5 13 13"/>'),
    alerta: svg('<path d="M10 3.4 17.2 16H2.8z"/><path d="M10 8.2v3.6M10 13.9h.01"/>', 1.7),
    gastos: svg('<path d="M10 2.5v15"/><path d="M13.6 6.2c-.5-1.3-1.9-2.1-3.6-2.1-2.1 0-3.6 1.1-3.6 2.7 0 3.8 7.4 1.9 7.4 5.9 0 1.7-1.6 2.9-3.8 2.9-1.9 0-3.3-.9-3.8-2.3"/>'),
    plus: svg('<path d="M10 4.5v11M4.5 10h11"/>', 2.2),
    mais: svg('<path d="M4.5 10h.01M10 10h.01M15.5 10h.01"/>', 3),
    x: svg('<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>', 2),
    check: svg('<path d="M5 10.5l3.3 3.2L15 6.8"/>', 2.6),
    marca: svg('<circle cx="10" cy="10" r="6.2"/><path d="M7.2 10.2l2 2 3.6-4.2"/>', 1.6),
    search: svg('<circle cx="8.8" cy="8.8" r="5.3"/><path d="m13 13 4 4"/>'),
    copy: svg('<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 4.5V4a1.5 1.5 0 0 0-1.5-1.5h-7A1.5 1.5 0 0 0 3 4v7.5A1.5 1.5 0 0 0 4.5 13H5"/>'),
    ext: svg('<path d="M11 3.5h5.5V9M16.5 3.5 9 11"/><path d="M14 12v3a1.5 1.5 0 0 1-1.5 1.5h-7.5A1.5 1.5 0 0 1 3.5 15V7.5A1.5 1.5 0 0 1 5 6h3"/>'),
    cal: svg('<rect x="3" y="4.5" width="14" height="12.5" rx="2.5"/><path d="M3 8.5h14M7 2.5v3.5M13 2.5v3.5"/>'),
    lista: LISTA_SVG,
    kanban: svg('<rect x="3" y="3.5" width="4.2" height="13" rx="1.3"/><rect x="8" y="3.5" width="4.2" height="8" rx="1.3"/><rect x="13" y="3.5" width="4" height="10.5" rx="1.3"/>'),
    grade: svg('<rect x="3" y="3" width="6" height="6" rx="1.6"/><rect x="11" y="3" width="6" height="6" rx="1.6"/><rect x="3" y="11" width="6" height="6" rx="1.6"/><rect x="11" y="11" width="6" height="6" rx="1.6"/>'),
    estrela: svg('<path d="m10 3 2.1 4.4 4.8.6-3.5 3.3.9 4.8L10 13.8 5.7 16.1l.9-4.8L3.1 8l4.8-.6z"/>'),
    livro: svg('<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H16v12.5H5.5A1.5 1.5 0 0 0 4 17z"/><path d="M4 17V4.5M7.5 6.5h5"/>'),
    coracao: svg('<path d="M10 16.5S3.5 12.6 3.5 8A3.2 3.2 0 0 1 10 6.8 3.2 3.2 0 0 1 16.5 8c0 4.6-6.5 8.5-6.5 8.5z"/>'),
    carrinho: svg('<path d="M3 4h2.2l1.7 8.2h7.6L16 6.5H6"/><circle cx="8" cy="15.5" r="1.1"/><circle cx="14" cy="15.5" r="1.1"/>'),
    maleta: svg('<rect x="3" y="6.5" width="14" height="10" rx="2"/><path d="M7.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 12.5 5v1.5M3 11h14"/>'),
    raio: svg('<path d="M11 2.5 4.5 11H10l-1 6.5L15.5 9H10z"/>'),
    janela: svg('<rect x="3" y="4" width="14" height="12" rx="2.5"/><path d="M3 8h14"/>'),
    cadeado: svg('<rect x="4.5" y="9" width="11" height="8" rx="2"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/>'),
    'cadeado-aberto': svg('<rect x="4.5" y="9" width="11" height="8" rx="2"/><path d="M7 9V6.5a3 3 0 0 1 5.6-1.5"/>'),
    carro: svg('<path d="M3.5 12.5v-3l1.6-3.4a1.5 1.5 0 0 1 1.4-.9h7a1.5 1.5 0 0 1 1.4.9l1.6 3.4v3a.8.8 0 0 1-.8.8H4.3a.8.8 0 0 1-.8-.8z"/><path d="M3.5 10h13"/><circle cx="6.5" cy="13" r="1"/><circle cx="13.5" cy="13" r="1"/>'),
    pessoas: svg('<circle cx="7.5" cy="7" r="2.6"/><path d="M2.8 16c0-2.6 2.1-4.4 4.7-4.4s4.7 1.8 4.7 4.4"/><circle cx="13.6" cy="7.6" r="2.1"/><path d="M14 11.8c2 .1 3.5 1.5 3.5 3.7"/>'),
    saude: svg('<path d="M8 3.5h4V8h4.5v4H12v4.5H8V12H3.5V8H8z"/>'),
    chip: svg('<rect x="5.5" y="5.5" width="9" height="9" rx="1.8"/><path d="M8 2.5v3M12 2.5v3M8 14.5v3M12 14.5v3M2.5 8h3M2.5 12h3M14.5 8h3M14.5 12h3"/>'),
    tag: svg('<path d="M3.5 4.5v5l7 7 6-6-7-7h-5a1 1 0 0 0-1 1z"/><circle cx="7" cy="8" r="1"/>'),
    sino: svg('<path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.3 1.5H3.7z"/><path d="M8.5 17h3"/>'),
    pin: svg('<path d="M10 17.5s5.5-4.9 5.5-9a5.5 5.5 0 0 0-11 0c0 4.1 5.5 9 5.5 9z"/><circle cx="10" cy="8.5" r="2"/>'),
    sol: svg('<circle cx="10" cy="10" r="3.5"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/>'),
    pessoa: svg('<circle cx="10" cy="7" r="3"/><path d="M3.8 16.5c0-3 2.8-5 6.2-5s6.2 2 6.2 5"/>'),
    paleta: svg('<path d="M10 3a7 7 0 1 0 0 14c1.2 0 1.8-.8 1.8-1.6 0-1.3-1-1.6-1-2.6 0-.8.6-1.3 1.4-1.3H14a3 3 0 0 0 3-3C17 5.6 13.9 3 10 3z"/><path d="M6.6 9.2h.01M9.2 6.6h.01M12.6 7h.01" stroke-width="2.4"/>'),
    teclado: svg('<rect x="2.5" y="5.5" width="15" height="9" rx="2"/><path d="M5.5 8.5h.01M8.5 8.5h.01M11.5 8.5h.01M14.5 8.5h.01M6.5 11.5h7" stroke-width="1.9"/>'),
    globo: svg('<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.2 2 3.2 4.3 3.2 7s-1 5-3.2 7c-2.2-2-3.2-4.3-3.2-7S7.8 5 10 3z"/>'),
    dados: svg('<ellipse cx="10" cy="5.5" rx="6" ry="2.5"/><path d="M4 5.5v9c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-9M4 10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"/>'),
    doc: svg('<path d="M5.5 2.5h6l3.5 3.5v10.5a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z"/><path d="M11.5 2.5V6H15M7 10h6M7 13h6"/>'),
    pasta: svg('<path d="M3 6a1.5 1.5 0 0 1 1.5-1.5h3.2l1.8 2h6A1.5 1.5 0 0 1 17 8v6.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5z"/>'),
    fixar: svg('<path d="M7 3h6M8 3v4.8L5.5 11h9L12 7.8V3M10 11v6"/>'),
    habitos: svg('<path d="M15.5 8a5.8 5.8 0 0 0-10.8-1.2M4.5 12a5.8 5.8 0 0 0 10.8 1.2"/><path d="M4.4 3.6v3.4h3.4M15.6 16.4V13h-3.4"/>'),
    quadros: svg('<rect x="2.5" y="3" width="6.5" height="5" rx="1.5"/><rect x="11" y="12" width="6.5" height="5" rx="1.5"/><path d="M9 5.5h2.2a3 3 0 0 1 3 3V12"/>'),
    texto: svg('<path d="M4 5.5V4h12v1.5M10 4v12M7.8 16h4.4"/>'),
    alca: svg('<path d="M7.5 5h.01M12.5 5h.01M7.5 10h.01M12.5 10h.01M7.5 15h.01M12.5 15h.01" stroke-width="3"/>', 3)
  };
  App.ICONES_JANELA = ['janela', 'lista', 'estrela', 'casa', 'livro', 'coracao', 'carrinho', 'maleta', 'raio', 'carro', 'pessoas', 'saude', 'chip', 'tag', 'sino', 'pin', 'sol', 'gastos', 'pasta'];
  App.CORES = ['blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'teal', 'gray'];

  const REPETE = {
    diaria: ['Repete diariamente', 'Repete a cada {n} dias'], semanal: ['Repete semanalmente', 'Repete a cada {n} semanas'],
    mensal: ['Repete mensalmente', 'Repete a cada {n} meses'], anual: ['Repete anualmente', 'Repete a cada {n} anos']
  };
  const prefs = () => (App.estado && App.estado.prefs) || {};
  const sepData = ordem => ordem === 'ymd' ? '-' : '/';
  const ordensLocale = {};
  const PESO_PRIORIDADE = { alta: 0, media: 1, baixa: 2 };
  const PASSADO_SEM_ANO = 90;
  const centavos = n => {
    if (n == null || n === '') return '';
    const r = Math.round(Number(n) * 100) / 100;
    return Number.isFinite(r) ? r.toLocaleString(u.locale, { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 }) : '';
  };
  let msId = 0, seqId = 0;
  const sorteId = () => {
    try { return crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(6, '0').slice(-6); } catch (err) { return Math.random().toString(36).slice(2, 8).padEnd(6, '0'); }
  };
  const PASTEIS = { blue: 'blue', indigo: 'purple', purple: 'purple', green: 'green', teal: 'green', pink: 'pink', red: 'pink', orange: 'orange', yellow: 'yellow', gray: 'gray', graphite: 'gray' };
  const posicoes = s => {
    const inteiro = u.norm(s);
    if (inteiro.length === s.length) return { norma: inteiro, mapa: null };
    const mapa = [];
    let norma = '', i = 0;
    for (const c of s) {
      const n = u.norm(c);
      for (let k = 0; k < n.length; k++) mapa.push(i);
      norma += n;
      i += c.length;
    }
    mapa.push(s.length);
    return { norma, mapa };
  };
  const u = App.u = {
    pad,
    ms: s => { const n = Date.parse(s); return isNaN(n) ? 0 : n; },
    agendaOk,
    gcalIdOk: s => typeof s === 'string' && GCAL_ID_OK.test(s),
    esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    T: (texto, vars) => u.esc(App.t(texto, vars)),
    norm: s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
    acharTermo(texto, termo) {
      const s = String(texto ?? ''), q = u.norm(termo);
      if (!q) return [];
      const { norma, mapa } = posicoes(s), l = [];
      for (let i = norma.indexOf(q); i >= 0; i = norma.indexOf(q, i + q.length)) l.push(mapa ? [mapa[i], mapa[i + q.length]] : [i, i + q.length]);
      return l;
    },
    marcar(texto, termo) {
      const s = String(texto ?? '');
      let html = '', fim = 0;
      for (const [a, b] of u.acharTermo(s, termo)) {
        if (b <= a || a < fim) continue;
        html += `${u.esc(s.slice(fim, a))}<mark class="achou">${u.esc(s.slice(a, b))}</mark>`;
        fim = b;
      }
      return html + u.esc(s.slice(fim));
    },
    pl: (n, um, varios) => `${n} ${App.t(n === 1 ? um : varios)}`,
    iso: d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    parse: s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); },
    hoje: () => u.iso(new Date()),
    dias: s => Math.round((u.parse(s) - u.parse(u.hoje())) / 864e5),
    get locale() {
      const p = prefs().idioma;
      if (p === 'pt') return 'pt-BR';
      if (p === 'en') return 'en-US';
      const nav = navigator.language || '';
      return /^(pt|en)/i.test(nav) ? nav : 'en-US';
    },
    ordemData(pref) {
      const f = pref || prefs().formatoData;
      if (f === 'dmy' || f === 'mdy' || f === 'ymd') return f;
      const loc = u.locale;
      if (!ordensLocale[loc]) {
        let o = '';
        try {
          o = new Intl.DateTimeFormat(loc, { day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(new Date(2000, 10, 25))
            .filter(p => p.type === 'day' || p.type === 'month' || p.type === 'year').map(p => p.type[0]).join('');
        } catch (err) {}
        ordensLocale[loc] = o === 'mdy' || o === 'ymd' ? o : 'dmy';
      }
      return ordensLocale[loc];
    },
    fmtData(s, ordem) {
      if (!s) return '';
      const dt = u.parse(s), o = u.ordemData(ordem);
      const p = { d: pad(dt.getDate()), m: pad(dt.getMonth() + 1), y: String(dt.getFullYear()).padStart(4, '0') };
      return [...o].map(k => p[k]).join(sepData(o));
    },
    fmtDiaMes(dt) {
      const o = u.ordemData().replace('y', ''), p = { d: pad(dt.getDate()), m: pad(dt.getMonth() + 1) };
      return [...o].map(k => p[k]).join(sepData(u.ordemData()));
    },
    modeloData(curto, ordem) {
      const o = u.ordemData(ordem), nome = { d: 'dd', m: 'mm', y: App.t('aaaa') };
      return [...(curto ? o.replace('y', '') : o)].map(k => nome[k]).join(sepData(o));
    },
    maskData(txt) {
      const o = u.ordemData(), sep = sepData(o), c = o === 'ymd' ? [4, 6] : [2, 4];
      const d = String(txt ?? '').replace(/\D/g, '').slice(0, 8);
      return d.slice(0, c[0]) + (d.length > c[0] ? sep + d.slice(c[0], c[1]) : '') + (d.length > c[1] ? sep + d.slice(c[1]) : '');
    },
    lerData(txt) {
      const o = u.ordemData();
      let t = String(txt ?? '');
      if (o === 'ymd' && /^\s*\d{4}\s*$/.test(t)) t = t.trim().slice(0, 2) + '-' + t.trim().slice(2);
      const m = /^\s*(\d{1,4})[/\-.](\d{1,2})(?:[/\-.](\d{1,4}))?\s*$/.exec(t);
      if (!m) return null;
      let dia, mes, ano = null;
      if (m[3] === undefined) {
        if (m[1].length > 2) return null;
        [dia, mes] = o === 'dmy' ? [m[1], m[2]] : [m[2], m[1]];
      } else if (o === 'ymd') {
        if (m[1].length !== 4 || m[3].length > 2) return null;
        [ano, mes, dia] = [m[1], m[2], m[3]];
      } else {
        if (m[3].length !== 4 || m[1].length > 2) return null;
        ano = m[3];
        [dia, mes] = o === 'dmy' ? [m[1], m[2]] : [m[2], m[1]];
      }
      const d = Number(dia);
      mes = Number(mes);
      let a = ano ? Number(ano) : new Date().getFullYear();
      let dt = new Date(a, mes - 1, d);
      if (!ano) {
        const hj = u.parse(u.hoje());
        const perto = [a - 1, a, a + 1].map(y => new Date(y, mes - 1, d))
          .filter(x => x.getMonth() === mes - 1 && x.getDate() === d && Math.round((x - hj) / 864e5) >= -PASSADO_SEM_ANO)
          .sort((x, y) => x - y)[0];
        if (!perto) return null;
        a = perto.getFullYear();
        dt = perto;
      }
      if (dt.getFullYear() !== a || dt.getMonth() !== mes - 1 || dt.getDate() !== d) return null;
      return `${String(a).padStart(4, '0')}-${pad(mes)}-${pad(d)}`;
    },
    fmtHora(x, opc = {}) {
      let d = x;
      if (typeof x === 'string') {
        const [h, mi] = x.split(':').map(Number);
        if (isNaN(h)) return x;
        d = new Date(2000, 0, 1, h, mi || 0);
      }
      const f = opc.forma || prefs().formatoHora, o = { hour: '2-digit', minute: '2-digit' };
      if (opc.seg) o.second = '2-digit';
      if (f === '24') o.hourCycle = 'h23'; else if (f === '12') o.hourCycle = 'h12';
      return new Intl.DateTimeFormat(u.locale, o).format(d);
    },
    tem: (obj, k) => typeof k === 'string' && Object.hasOwn(obj, k),
    CHECK: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5.5 10.5l3 3 6-6.5"/></svg>',
    BANDEIRA: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17V3.5M5 4h9l-2 3.2 2 3.3H5"/></svg>',
    seloPrioridade: () => `<span class="prio">${u.BANDEIRA}${u.T('Alta')}<span class="visually-hidden"> ${u.T('Prioridade alta')}</span></span>`,
    classeQuando(i) {
      const d = i.data ? u.dias(i.data) : 1;
      return i.feito ? '' : d < 0 ? 'atrasada' : d === 0 ? 'hoje' : '';
    },
    porData: (a, b) => ((a.data || '9') === (b.data || '9') ? 0 : (a.data || '9') < (b.data || '9') ? -1 : 1),
    porHoraEPrioridade: (a, b) => ((a.hora || '') !== (b.hora || '') ? (!a.hora ? 1 : !b.hora ? -1 : a.hora < b.hora ? -1 : 1)
      : u.pesoPrioridade(a.prioridade) - u.pesoPrioridade(b.prioridade) || a.titulo.localeCompare(b.titulo, u.locale)),
    textoProjeto: p => [p.nome, p.descricao, p.ferramenta, p.notas],
    textoItem: i => [i.titulo, i.notas, i.categoria, i.subcategoria, ...(i.subtarefas || []).map(s => s.t)],
    somarDias(data, n) { const d = u.parse(data); d.setDate(d.getDate() + n); return u.iso(d); },
    rotaJanela: (j, visao = '') => `#/janela/${encodeURIComponent(j.id || j)}${visao}`,
    rotaNota: id => `#/notas/nota/${encodeURIComponent(id)}`,
    rotaPasta: id => `#/notas/pasta/${encodeURIComponent(id)}`,
    maiuscula: s => s.charAt(0).toUpperCase() + s.slice(1),
    inicioSemana: () => 0,
    nomeDia: dia => u.maiuscula(u.parse(dia).toLocaleDateString(u.locale, { weekday: 'long' }).replace(/-feira$/, '')),
    decimais2: n => Number(n).toLocaleString(u.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    opcoes: (lista, sel) => lista.map(([v, t]) => `<option value="${u.esc(v)}"${v === sel ? ' selected' : ''}>${u.esc(t)}</option>`).join(''),
    anunciar(a, texto) {
      if (!a) return;
      a.textContent = '';
      setTimeout(() => { a.textContent = texto; }, 30);
    },
    deslize(raiz, aceita, ir) {
      let ini = null;
      raiz.addEventListener('touchstart', ev => { ini = ev.touches.length === 1 && aceita(ev) ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }, { passive: true });
      raiz.addEventListener('touchend', ev => {
        if (!ini || !u.movel()) { ini = null; return; }
        const t = ev.changedTouches[0], dx = t.clientX - ini.x, dy = t.clientY - ini.y;
        ini = null;
        if (Math.abs(dx) >= 50 && Math.abs(dx) >= Math.abs(dy) * 1.5) ir(dx < 0 ? 1 : -1);
      }, { passive: true });
      raiz.addEventListener('touchcancel', () => { ini = null; }, { passive: true });
    },
    chaveFoco: raiz => { const a = document.activeElement; return a && raiz.contains(a) ? a.dataset.foco : null; },
    focarChave: (raiz, chave, opc) => { const a = chave ? raiz.querySelector(`[data-foco="${CSS.escape(chave)}"]`) : null; if (a) a.focus(opc); return a; },
    travasLimpas: v => travasLimpas(v),
    get LIGACOES_MAX() { return LIGACOES_MAX; },
    ligacoesLimpas: v => ligacoesLimpas(v),
    tipoItem: i => tipoItem(i),
    ehHabito: r => !r.id.includes('~'),
    ehQuadro: r => !r.id.includes('~'),
    ehTarefa: i => tipoItem(i) === 'tarefa',
    ehGasto: i => tipoItem(i) === 'gasto',
    ehCompromisso: i => tipoItem(i) === 'compromisso',
    diaPago: i => i.data || (i.pago && i.pagoEm) || null,
    viraNoite: i => !i.dataFim && !!i.hora && !!i.horaFim && i.horaFim < i.hora,
    noites: (de, ate) => Math.round((u.parse(ate) - u.parse(de)) / 864e5),
    faixaHora: i => (i.hora ? u.fmtHora(i.hora) + (i.horaFim ? ' – ' + u.fmtHora(i.horaFim) : '') : ''),
    valorGasto: v => valorGasto(v),
    nomeJanela: j => { const f = fixaDe(j.id); return f && j.nome === f.nome ? App.t(j.nome) : j.nome; },
    nomeColuna: (j, c) => { const f = fixaDe(j.id); return f && f.colunas.some(d => d.id === c.id && d.nome === c.nome) ? App.t(c.nome) : c.nome; },
    localInvalido: s => typeof s === 'string' && !LOCAL_OK.test(s),
    rotuloData(s) {
      const d = u.dias(s);
      if (d === 0) return App.t('Hoje');
      if (d === 1) return App.t('Amanhã');
      if (d === -1) return App.t('Ontem');
      if (d >= 2 && d <= 7) {
        const dt = u.parse(s);
        const sem = new Intl.DateTimeFormat(u.locale, { weekday: 'short' }).format(dt).replace(/\.$/, '');
        return `${sem}, ${u.fmtDiaMes(dt)}`;
      }
      return u.fmtData(s);
    },
    horaOk: s => typeof s === 'string' && HORA_OK.test(s),
    reduzMovimento: () => !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches,
    movel: () => !!window.matchMedia && matchMedia('(max-width: 720px)').matches,
    alfa: (a, b) => String(a).localeCompare(String(b), u.locale),
    pesoPrioridade: p => (typeof p === 'string' && Object.hasOwn(PESO_PRIORIDADE, p) ? PESO_PRIORIDADE[p] : 3),
    rotuloQuando(i, horaAlt) {
      const h = i.hora || horaAlt;
      return [i.data ? u.rotuloData(i.data) : '', h ? u.fmtHora(h) : ''].filter(Boolean).join(' · ');
    },
    etiquetaPrazo(i) {
      if (!i.prazo) return '';
      return `<span class="prazo-tag${!i.feito && u.dias(i.prazo) < 0 ? ' vencido' : ''}">${u.esc(App.t('Prazo {data}', { data: u.fmtDiaMes(u.parse(i.prazo)) }))}</span>`;
    },
    brl: n => { const v = centavos(n); return v ? 'R$ ' + v : ''; },
    faixa(min, max) {
      let a = centavos(min), b = centavos(max);
      if (!a) a = b;
      if (!b) b = a;
      return !a ? '' : a === b ? 'R$ ' + a : `R$ ${a} – ${b}`;
    },
    cv: c => !c || typeof c !== 'string' || !COR_OK.test(c) ? 'var(--gray)' : /^(#|rgb|hsl|var\()/.test(c) ? c : `var(--${c})`,
    pastel: c => u.tem(PASTEIS, c) ? `var(--pastel-${PASTEIS[c]})` : `color-mix(in srgb, ${u.cv(c)} var(--mix-cat, 24%), var(--card-solido))`,
    id: prefixo => {
      const t = Date.now();
      seqId = t === msId ? seqId + 1 : 0;
      msId = t;
      return (prefixo || 'x') + t.toString(36) + seqId.toString(36) + sorteId();
    },
    agora: () => new Date().toISOString(),
    icone: nome => (Object.prototype.hasOwnProperty.call(ICONES, nome) && ICONES[nome]) || ICONES.janela,
    hex: v => {
      const m = typeof v === 'string' ? /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim()) : null;
      if (!m) return null;
      return '#' + (m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1]).toLowerCase();
    },
    iconeOk: v => iconeValido(v),
    iconeHtml: v => {
      if (typeof v !== 'string' || !iconeValido(v)) return ICONES.janela;
      if (v.startsWith('emoji:')) return `<span class="ic-emoji" aria-hidden="true">${u.esc(v.slice(6))}</span>`;
      if (v.startsWith('img:')) return `<img class="ic-img" src="${v.slice(4)}" alt="" draggable="false">`;
      return u.icone(v);
    },
    intervalo: n => Math.min(999, Math.max(1, parseInt(n, 10) || 1)),
    repeticao(r) {
      if (!r || !u.tem(REPETE, r.freq)) return '';
      const [um, varios] = REPETE[r.freq];
      const n = u.intervalo(r.intervalo);
      return n === 1 ? App.t(um) : App.t(varios, { n });
    }
  };

  const colunasTarefas = () => [
    { id: 'a-fazer', nome: 'A fazer', cor: 'gray', concluida: false },
    { id: 'fazendo', nome: 'Fazendo', cor: 'blue', concluida: false },
    { id: 'feito', nome: 'Feito', cor: 'green', concluida: true }];
  const colunasProjetos = () => [
    { id: 'ideia', nome: 'Ideia', cor: 'gray', concluida: false },
    { id: 'andamento', nome: 'Em andamento', cor: 'blue', concluida: false },
    { id: 'pausado', nome: 'Pausado', cor: 'orange', concluida: false },
    { id: 'concluido', nome: 'Concluído', cor: 'green', concluida: true }];
  const FIXAS = {
    tarefas: () => ({ id: 'tarefas', nome: 'Tarefas', tipo: 'tarefas', icone: 'tarefas', cor: 'blue', ordem: 1, visao: 'lista', colunas: colunasTarefas() }),
    projetos: () => ({ id: 'projetos', nome: 'Projetos', tipo: 'projetos', icone: 'projetos', cor: 'purple', ordem: 2, visao: 'grade', colunas: colunasProjetos() })
  };
  const fixaDe = id => (Object.hasOwn(FIXAS, id) ? FIXAS[id]() : null);
  const STATUS_V2 = { ideia: 'ideia', 'em andamento': 'andamento', andamento: 'andamento', pausado: 'pausado', concluido: 'concluido' };
  const colunaConcluida = j => j.colunas.find(c => c.concluida);
  const colunaAberta = u.colunaAberta = j => j.colunas.find(c => !c.concluida) || j.colunas[0];

  const PROIBIDAS = new Set(['__proto__', 'prototype', 'constructor']);
  const ID_OK = /^[^"'<>&`\\\u0000-\u001f]{1,128}$/;
  const COR_OK = /^(?:[\w-]{1,40}|#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/]{1,60}\)|var\(--[\w-]{1,40}\))$/i;
  const ICONE_IMG = /^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+={0,2}$/;
  const ICONE_EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️)+$/u;
  const LIMITE_ICONE_IMG = 24000;
  const LADO_MAXIMO = 256;
  function ladosOk(url) {
    let b;
    try { b = atob(url.slice(url.indexOf(',') + 1)); } catch (err) { return false; }
    const n = i => b.charCodeAt(i) * 256 + b.charCodeAt(i + 1);
    const cabe = (l, a) => l > 0 && a > 0 && l <= LADO_MAXIMO && a <= LADO_MAXIMO;
    if (url.startsWith('data:image/png')) return b.slice(12, 16) === 'IHDR' && n(16) === 0 && n(20) === 0 && cabe(n(18), n(22));
    let achou = false;
    for (let i = 2; i + 8 < b.length && b.charCodeAt(i) === 255;) {
      const m = b.charCodeAt(i + 1);
      if (m === 255) { i++; continue; }
      if (m === 218) break;
      if (m >= 192 && m <= 207 && m !== 196 && m !== 200 && m !== 204) {
        if (!cabe(n(i + 7), n(i + 5))) return false;
        achou = true;
      }
      i += 2 + n(i + 2);
    }
    return achou;
  }
  function iconeValido(v) {
    if (typeof v !== 'string') return false;
    if (v.startsWith('img:')) return v.length <= LIMITE_ICONE_IMG && ICONE_IMG.test(v.slice(4)) && ladosOk(v.slice(4));
    if (v.startsWith('emoji:')) return v.length <= 30 && ICONE_EMOJI.test(v.slice(6)) && /\p{Extended_Pictographic}/u.test(v);
    return /^[\w-]{1,40}$/.test(v);
  }
  const HORA_OK =/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const DATA_OK = {
    test: s => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (!m) return false;
      const d = new Date(+m[1], +m[2] - 1, +m[3]);
      return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
    }
  };
  const LOCAL_OK = /^[\p{L}\p{N} \\/:._\-()]*$/u;
  const LIMITE_REGISTRO = 256 * 1024, LIMITE_LISTA = 50000;
  const REPETICOES = u.REPETICOES = ['diaria', 'semanal', 'mensal', 'anual'];
  const TIPOS_ITEM = ['tarefa', 'compromisso', 'gasto'];
  const TIPOS_LIGACAO = ['item', 'projeto'], LIGACOES_MAX = 50;
  const GASTO_MAX = u.GASTO_MAX = 999999900, PALAVRAS_MAX = u.PALAVRAS_MAX = 200, LOCAL_MAX = 200;
  const PALAVRA_OK = /^(?=.*\p{L})[\p{L}\p{N}]{2,40}$/u;
  const ms = u.ms;
  const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
  function travasLimpas(v) {
    const o = {};
    if (!objeto(v)) return o;
    for (const k of Object.keys(v)) {
      if (PROIBIDAS.has(k) || !ID_OK.test(k) || !Object.hasOwn(v, k) || !objeto(v[k])) continue;
      const layout = Object.hasOwn(v[k], 'layout') && v[k].layout === true, cards = Object.hasOwn(v[k], 'cards') && v[k].cards === true;
      if (layout || cards) Object.defineProperty(o, k, { value: { layout, cards }, enumerable: true, writable: true, configurable: true });
    }
    return o;
  }
  function ligacoesLimpas(v) {
    const r = [], vistas = new Set();
    if (!Array.isArray(v)) return r;
    for (const l of v) {
      if (r.length >= LIGACOES_MAX) break;
      if (!objeto(l) || !TIPOS_LIGACAO.includes(l.t)) continue;
      const id = typeof l.id === 'number' ? String(l.id) : l.id;
      if (typeof id !== 'string' || !ID_OK.test(id) || vistas.has(l.t + ':' + id)) continue;
      vistas.add(l.t + ':' + id);
      r.push({ t: l.t, id });
    }
    return r;
  }
  function modeloLimpo(m) {
    if (!objeto(m)) return null;
    if (m.tipo === 'nota') return { tipo: 'nota' };
    if (m.tipo !== 'tarefa') return null;
    const curto = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
    return { tipo: 'tarefa', subtarefas: (Array.isArray(m.subtarefas) ? m.subtarefas : []).filter(s => typeof s === 'string' && s.trim()).slice(0, 100).map(s => s.slice(0, 500)),
      categoria: curto(m.categoria, 60), subcategoria: curto(m.subcategoria, 200), prioridade: ['alta', 'media', 'baixa'].includes(m.prioridade) ? m.prioridade : 'nenhuma' };
  }
  u.modeloLimpo = modeloLimpo;
  function palavrasLimpas(v) {
    const o = {};
    if (!objeto(v)) return o;
    let n = 0;
    for (const k of Object.keys(v)) {
      if (n >= PALAVRAS_MAX) break;
      if (PROIBIDAS.has(k) || !PALAVRA_OK.test(k) || typeof v[k] !== 'string' || !v[k] || v[k].length > 200 || PROIBIDAS.has(v[k])) continue;
      o[k] = v[k];
      n++;
    }
    return o;
  }
  const linkSeguro = s => {
    const txt = typeof s === 'string' ? s.trim() : '';
    const esquema = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(txt.replace(/[\s\u0000-\u001f]+/g, ''));
    return !esquema || /^(?:https?|mailto)$/i.test(esquema[1]) ? txt : '';
  };
  const limparJSON = (v, nivel = 0) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (nivel > 12 || typeof v !== 'object') return null;
    if (Array.isArray(v)) return v.map(x => limparJSON(x, nivel + 1));
    const o = {};
    for (const k of Object.keys(v)) if (!PROIBIDAS.has(k)) o[k] = limparJSON(v[k], nivel + 1);
    return o;
  };
  const CAMPOS = {
    item: { texto: ['titulo', 'notas', 'categoria', 'subcategoria', 'lembreteDisparadoEm'], num: ['ordem', 'ordemLista', 'recorrenciaDia'], numNulo: ['valorMin', 'valorMax', 'valorPago'],
      bool: ['feito', 'pago', 'noLista', 'noKanban', 'contagem'], ref: ['janelaId', 'coluna', 'projetoId', 'recorrenciaProx'], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm', 'lembreteAdiadoAte'], lista: ['subtarefas'] },
    projeto: { texto: ['nome', 'descricao', 'ferramenta', 'local', 'notas', 'status', 'atualizado'], num: ['ordem'], numNulo: [], bool: [],
      ref: ['coluna'], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm'], lista: ['etapas'] },
    pasta: { texto: ['nome'], num: ['ordem'], numNulo: [], bool: [], ref: [], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm'], lista: [] },
    nota: { texto: ['titulo', 'texto'], num: [], numNulo: [], bool: ['fixada'], ref: ['pastaId'], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm'], lista: [] },
    painel: { texto: ['nome'], num: ['ordem'], numNulo: [], bool: ['feito'], ref: [], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm'], lista: [] },
    quadro: { texto: ['nome', 'texto', 'rotulo'], num: ['ordem'], numNulo: [], bool: ['travado'], ref: ['ref'], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm'], lista: [] },
    janela: { texto: ['nome', 'tipo', 'visao', 'ordemSemData'], num: ['ordem'], numNulo: [], bool: ['kanbanAtivo'], ref: [], tempo: ['atualizadoEm', 'excluidoEm'], lista: [] }
  };
  const SOLTAS = { pasta: 'pastas', nota: 'notas', painel: 'habitos', quadro: 'quadros' };
  const HABITO_ID = /^h[\w-]{1,100}$/, MARCA_ID = /^h[\w-]{1,100}~(\d{4}-\d{2}-\d{2})$/;
  u.HABITO_NOME_MAX = 80;
  const QUADRO_ID = /^q[\w-]{1,50}$/, CARD_ID = /^(q[\w-]{1,50})~c[\w-]{1,50}$/, SETA_ID = /^(q[\w-]{1,50})~s[\w-]{1,50}$/;
  const QUADRO = u.QUADRO = {
    CARDS_MAX: 300, SETAS_MAX: 600, NOME_MAX: 80, TEXTO_MAX: 2000, ROTULO_MAX: 200, URL_MAX: 2000, POSICAO_MAX: 1000000, LADO_MIN: 40, LADO_MAX: 10000, NIVEL_MAX: 1000000,
    CARDS: ['nota', 'item', 'projeto', 'texto', 'link', 'grupo'], LADOS: ['cima', 'direita', 'baixo', 'esquerda'], TRACOS: ['cheio', 'tracejado'], PONTAS: ['fim', 'ambas', 'nenhuma'],
    FUNDOS: ['pontos', 'grade', 'liso'], TONS: ['', 'gray', 'green', 'blue', 'yellow', 'pink'], FORMAS: ['curva', 'reta', 'angulo']
  };
  const COLECOES = { janela: 'janelas', item: 'itens', projeto: 'projetos', ...SOLTAS };
  const GCAL_ID_OK = /^[A-Za-z0-9_-]{1,1024}$/;
  const limparPassos = lista => lista.filter(objeto).map(p => ({ ...p, t: typeof p.t === 'string' ? p.t : '', feito: !!p.feito }));
  const tipoItem = i => (i && TIPOS_ITEM.includes(i.tipo) ? i.tipo : 'tarefa');
  const valorGasto = v => {
    const c = typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) : 0;
    return c > 0 && c <= GASTO_MAX ? c / 100 : null;
  };
  function fixarGasto(o) {
    let valor = null;
    for (const k of ['valorPago', 'valorMax', 'valorMin']) if (valor === null) valor = valorGasto(o[k]);
    Object.assign(o, { tipo: 'gasto', janelaId: 'tarefas', coluna: null, projetoId: null, noLista: false, noKanban: false, feito: true, prioridade: 'nenhuma',
      hora: null, prazo: null, lembrete: null, recorrencia: null, subtarefas: [], pago: true, valorMin: valor, valorMax: valor, valorPago: valor });
    for (const k of ['recorrenciaProx', 'recorrenciaOrig', 'recorrenciaDia', 'lembreteModo', 'lembreteDisparadoEm', 'lembreteAdiadoAte', 'gcalId', 'pagoEm']) delete o[k];
    if (!o.data && u.ms(o.criadoEm)) o.data = u.iso(new Date(o.criadoEm));
    return o;
  }
  function fixarCompromisso(o) {
    const freq = objeto(o.recorrencia) && ['mensal', 'anual'].includes(o.recorrencia.freq) ? o.recorrencia.freq : null;
    Object.assign(o, { tipo: 'compromisso', janelaId: 'tarefas', coluna: null, noLista: false, noKanban: false, feito: false, prazo: null, recorrencia: freq ? { freq, intervalo: 1 } : null,
      local: typeof o.local === 'string' ? o.local.trim().slice(0, LOCAL_MAX) : '' });
    for (const k of ['recorrenciaProx', 'recorrenciaOrig', 'recorrenciaDia']) delete o[k];
    if (!o.data && u.ms(o.criadoEm)) o.data = u.iso(new Date(o.criadoEm));
    o.dataFim = o.data && typeof o.dataFim === 'string' && DATA_OK.test(o.dataFim) && o.dataFim > o.data ? o.dataFim : null;
    o.horaFim = o.hora && u.horaOk(o.horaFim) && (o.dataFim || o.horaFim !== o.hora) ? o.horaFim : null;
    return o;
  }
  const soltarCompromisso = o => { delete o.local; delete o.horaFim; delete o.dataFim; delete o.contagem; return o; };
  const limparRepeticao = r => objeto(r) && REPETICOES.includes(r.freq) ? { freq: r.freq, intervalo: u.intervalo(r.intervalo) } : null;

  function limparHabito(o) {
    if (typeof o.id !== 'string') return null;
    const marca = MARCA_ID.exec(o.id);
    const comum = { id: o.id };
    for (const k of ['criadoEm', 'atualizadoEm', 'excluidoEm']) if (k in o) comum[k] = o[k];
    if (marca) return DATA_OK.test(marca[1]) ? { ...comum, feito: !!o.feito } : null;
    if (!HABITO_ID.test(o.id) || !Array.isArray(o.agenda)) return null;
    const porData = new Map();
    for (const a of o.agenda) {
      if (!objeto(a) || !(a.de === '' || (typeof a.de === 'string' && DATA_OK.test(a.de))) || !Array.isArray(a.dias)) continue;
      const dias = [...new Set(a.dias.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
      if (dias.length) porData.set(a.de, dias);
    }
    const agenda = [...porData].sort((a, b) => a[0].localeCompare(b[0])).slice(-200).map(([de, dias]) => ({ de, dias }));
    if (!agenda.length) return null;
    return { ...comum, nome: (o.nome || '').trim().slice(0, u.HABITO_NOME_MAX), ordem: o.ordem || 0, agenda };
  }

  const urlWeb = u.urlWeb = s => {
    try {
      const x = new URL(typeof s === 'string' ? s.trim() : '');
      return /^https?:$/.test(x.protocol) && x.href.length <= QUADRO.URL_MAX ? x.href : '';
    } catch (err) { return ''; }
  };
  const cortar = (s, n) => (s || '').slice(0, n).replace(/[\u0000\p{Cs}]/gu, '');
  const medida = (v, min, max, padrao) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) + 0 : padrao);
  function limparQuadro(o) {
    if (typeof o.id !== 'string') return null;
    const comum = { id: o.id };
    for (const k of ['criadoEm', 'atualizadoEm', 'excluidoEm']) if (k in o) comum[k] = o[k];
    const um = (v, lista, padrao) => (lista.includes(v) ? v : padrao);
    if (QUADRO_ID.test(o.id)) {
      const q = { ...comum, nome: cortar((o.nome || '').trim(), QUADRO.NOME_MAX).trim(), ordem: medida(o.ordem, 0, QUADRO.NIVEL_MAX, 0), travado: !!o.travado };
      for (const [k, lista] of [['fundo', QUADRO.FUNDOS], ['tom', QUADRO.TONS], ['seta', QUADRO.FORMAS], ['traco', QUADRO.TRACOS]]) if (k in o) q[k] = um(o[k], lista, lista[0]);
      for (const k of ['grade', 'mapa']) if (k in o) q[k] = o[k] === true;
      return q;
    }
    const cor = typeof o.cor === 'string' && COR_OK.test(o.cor) ? o.cor : '';
    if (CARD_ID.test(o.id)) {
      if (!QUADRO.CARDS.includes(o.t)) return null;
      const P = QUADRO.POSICAO_MAX, N = QUADRO.NIVEL_MAX;
      return { ...comum, t: o.t, ref: ['nota', 'item', 'projeto'].includes(o.t) ? o.ref || null : null, texto: cortar(o.texto, QUADRO.TEXTO_MAX), url: o.t === 'link' ? urlWeb(o.url) : '',
        x: medida(o.x, -P, P, 0), y: medida(o.y, -P, P, 0), w: medida(o.w, QUADRO.LADO_MIN, QUADRO.LADO_MAX, 240), h: medida(o.h, QUADRO.LADO_MIN, QUADRO.LADO_MAX, 120), z: medida(o.z, -N, N, 0), cor };
    }
    const seta = SETA_ID.exec(o.id), ponta = v => { const m = typeof v === 'string' ? CARD_ID.exec(v) : null; return !!m && m[1] === seta[1]; };
    if (!seta || !ponta(o.de) || !ponta(o.para) || o.de === o.para) return null;
    return { ...comum, de: o.de, para: o.para, ladoDe: um(o.ladoDe, QUADRO.LADOS, null), ladoPara: um(o.ladoPara, QUADRO.LADOS, null), rotulo: cortar(o.rotulo, QUADRO.ROTULO_MAX), cor,
      traco: um(o.traco, QUADRO.TRACOS, 'cheio'), pontas: um(o.pontas, QUADRO.PONTAS, 'fim') };
  }
  function limitarQuadros(lista, local) {
    const unicos = [...new Map(lista.map(r => [r.id, r])).values()], conta = new Map();
    if (local) return unicos;
    return unicos.filter(r => {
      if (u.ehQuadro(r) || r.excluidoEm) return true;
      const card = CARD_ID.exec(r.id), k = card ? card[1] + 'c' : SETA_ID.exec(r.id)[1] + 's', n = (conta.get(k) || 0) + 1;
      conta.set(k, n);
      return n <= 2 * (card ? QUADRO.CARDS_MAX : QUADRO.SETAS_MAX);
    });
  }

  function limparColecao(tipo, o) {
    if (typeof o.id === 'number') o.id = String(o.id);
    if (typeof o.id !== 'string' || !ID_OK.test(o.id)) delete o.id;
    const c = CAMPOS[tipo];
    for (const k of c.texto) if (k in o && typeof o[k] !== 'string') delete o[k];
    for (const k of c.num) if (k in o && typeof o[k] !== 'number') delete o[k];
    for (const k of c.numNulo) if (k in o && o[k] !== null && typeof o[k] !== 'number') o[k] = null;
    for (const k of c.bool) if (k in o) o[k] = !!o[k];
    for (const k of c.ref) if (k in o && !(typeof o[k] === 'string' && ID_OK.test(o[k]))) o[k] = null;
    for (const k of c.tempo) if (k in o) { const n = o[k] === null ? 0 : ms(o[k]); if (n) o[k] = new Date(n).toISOString(); else if (k === 'excluidoEm') o[k] = null; else delete o[k]; }
    for (const k of c.lista) if (k in o) o[k] = Array.isArray(o[k]) ? limparPassos(o[k]) : [];
    if ('cor' in o && !(typeof o.cor === 'string' && COR_OK.test(o.cor))) delete o.cor;
    if (tipo === 'item') {
      if ('data' in o && !(typeof o.data === 'string' && DATA_OK.test(o.data))) o.data = null;
      if ('prazo' in o && !(typeof o.prazo === 'string' && DATA_OK.test(o.prazo))) o.prazo = null;
      if ('pagoEm' in o && !(typeof o.pagoEm === 'string' && DATA_OK.test(o.pagoEm))) delete o.pagoEm;
      if ('hora' in o && !u.horaOk(o.hora)) o.hora = null;
      if ('lembrete' in o && !u.horaOk(o.lembrete)) o.lembrete = null;
      if ('prioridade' in o && !['alta', 'media', 'baixa', 'nenhuma'].includes(o.prioridade)) o.prioridade = 'nenhuma';
      if ('lembreteModo' in o && !['popup', 'sutil'].includes(o.lembreteModo)) o.lembreteModo = null;
      if ('recorrenciaDia' in o && !(Number.isInteger(o.recorrenciaDia) && o.recorrenciaDia >= 1 && o.recorrenciaDia <= 31)) delete o.recorrenciaDia;
      if ('recorrencia' in o) o.recorrencia = limparRepeticao(o.recorrencia);
      if ('recorrenciaOrig' in o) o.recorrenciaOrig = limparRepeticao(o.recorrenciaOrig);
      if ('gcalId' in o && !(typeof o.gcalId === 'string' && GCAL_ID_OK.test(o.gcalId))) delete o.gcalId;
      o.tipo = tipoItem(o);
      if (o.tipo === 'gasto') fixarGasto(o);
      if (o.tipo === 'compromisso') fixarCompromisso(o); else soltarCompromisso(o);
    } else if (tipo === 'projeto') {
      if ('link' in o) o.link = linkSeguro(o.link);
      if ('local' in o && typeof o.local === 'string' && !LOCAL_OK.test(o.local)) o.local = '';
      if ('inicio' in o && !(typeof o.inicio === 'string' && DATA_OK.test(o.inicio))) o.inicio = null;
    } else if (tipo === 'painel') {
      return limparHabito(o);
    } else if (tipo === 'quadro') {
      return limparQuadro(o);
    } else if (tipo === 'pasta') {
      if ('icone' in o && !iconeValido(o.icone)) delete o.icone;
    } else if (tipo === 'nota') {
      if ('ligacoes' in o) o.ligacoes = ligacoesLimpas(o.ligacoes);
      if ('modelo' in o) { const m = modeloLimpo(o.modelo); if (m) o.modelo = m; else delete o.modelo; }
    } else {
      if ('tipo' in o && !['tarefas', 'projetos', 'custom'].includes(o.tipo)) o.tipo = 'custom';
      if ('icone' in o && !iconeValido(o.icone)) delete o.icone;
      if ('colunas' in o) {
        o.colunas = Array.isArray(o.colunas) ? o.colunas.filter(c2 => objeto(c2) && typeof c2.id === 'string' && ID_OK.test(c2.id))
          .map(c2 => ({ id: c2.id, nome: typeof c2.nome === 'string' ? c2.nome : '', cor: typeof c2.cor === 'string' && COR_OK.test(c2.cor) ? c2.cor : 'gray', concluida: !!c2.concluida })) : [];
      }
    }
    return o;
  }
  const limparCategorias = o => {
    const novo = {};
    for (const nome of Object.keys(o)) {
      const c = o[nome];
      if (nome.length > 200 || !objeto(c)) continue;
      novo[nome] = { ...c, cor: typeof c.cor === 'string' && COR_OK.test(c.cor) ? c.cor : 'gray', subs: Array.isArray(c.subs) ? c.subs.filter(s => typeof s === 'string') : [] };
      if ('icone' in c && !iconeValido(c.icone)) delete novo[nome].icone;
      if ('ordem' in c && !Number.isFinite(c.ordem)) delete novo[nome].ordem;
      if ('gasto' in c) {
        const g = c.gasto;
        if (!objeto(g)) delete novo[nome].gasto;
        else {
          const lado = { cor: typeof g.cor === 'string' && COR_OK.test(g.cor) ? g.cor : novo[nome].cor, subs: Array.isArray(g.subs) ? g.subs.filter(s => typeof s === 'string') : [] };
          if (iconeValido(g.icone)) lado.icone = g.icone;
          if (Number.isFinite(g.ordem)) lado.ordem = g.ordem;
          novo[nome].gasto = lado;
        }
      }
      if (novo[nome].semTarefa !== true || !novo[nome].gasto) delete novo[nome].semTarefa;
    }
    return novo;
  };
  const VAULT_ITER_MIN = u.VAULT_ITER = 600000, VAULT_ITER_MAX = 2000000, VAULT_CT_MAX = 220000;
  const b64Bytes = s => (typeof s === 'string' && s.length > 0 && s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s)
    ? s.length / 4 * 3 - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0) : -1);
  const instante = v => { const n = typeof v === 'string' ? ms(v) : 0; return n ? new Date(n).toISOString() : null; };
  function limparVaultMeta(o) {
    if (!objeto(o) || !objeto(o.verificador) || b64Bytes(o.salt) !== 16 || !Number.isInteger(o.iter) || o.iter < VAULT_ITER_MIN || o.iter > VAULT_ITER_MAX) return null;
    const { iv, ct } = o.verificador, t = instante(o.atualizadoEm);
    if (b64Bytes(iv) !== 12 || b64Bytes(ct) < 16 || ct.length > 512 || !t) return null;
    return { salt: o.salt, iter: o.iter, verificador: { iv, ct }, atualizadoEm: t };
  }
  function limparVaultNota(o) {
    if (!objeto(o) || typeof o.id !== 'string' || !ID_OK.test(o.id) || b64Bytes(o.iv) !== 12 || b64Bytes(o.ct) < 16 || o.ct.length > VAULT_CT_MAX) return null;
    const criadoEm = instante(o.criadoEm), atualizadoEm = instante(o.atualizadoEm);
    if (!criadoEm || !atualizadoEm || (o.excluidoEm != null && !instante(o.excluidoEm))) return null;
    if ((o.salt == null) !== (o.iter == null)) return null;
    const chaveDela = o.salt == null ? {} : (b64Bytes(o.salt) === 16 && Number.isInteger(o.iter) && o.iter >= VAULT_ITER_MIN && o.iter <= VAULT_ITER_MAX ? { salt: o.salt, iter: o.iter } : null);
    if (!chaveDela) return null;
    return { id: o.id, iv: o.iv, ct: o.ct, criadoEm, atualizadoEm, excluidoEm: o.excluidoEm == null ? null : instante(o.excluidoEm), ...chaveDela };
  }
  function limparVault(v, local) {
    const meta = limparVaultMeta(v);
    if (!meta) return null;
    const bruto = Array.isArray(v.entradas) ? v.entradas : [];
    if (!local && bruto.length > LIMITE_LISTA) throw new Error('lista grande demais');
    return { ...meta, entradas: [...new Map(bruto.map(limparVaultNota).filter(Boolean).map(n => [n.id, n])).values()] };
  }
  function validarRegistro(tipo, dados, local) {
    if (!objeto(dados)) return null;
    if (!local) {
      let bytes = 0;
      try { bytes = new Blob([JSON.stringify(dados)]).size; } catch (err) { return null; }
      if (bytes > LIMITE_REGISTRO) return null;
    }
    if (tipo === 'vaultmeta') return limparVaultMeta(dados);
    if (tipo === 'vault') return limparVaultNota(dados);
    const o = limparJSON(dados);
    if (CAMPOS[tipo]) return limparColecao(tipo, o);
    if (tipo === 'categorias') return limparCategorias(o);
    if (tipo === 'perfil') {
      const p = { ...o, nome: typeof o.nome === 'string' ? o.nome : '' };
      if (!objeto(p.aceite) || typeof p.aceite.em !== 'string' || typeof p.aceite.versao !== 'string') delete p.aceite;
      return p;
    }
    if (tipo === 'prefs') {
      const p = {};
      for (const k of Object.keys(o)) if (!objeto(o[k]) && !Array.isArray(o[k])) p[k] = o[k];
      delete p.travarLayout; delete p.travarCards;
      if (Object.hasOwn(o, 'travas')) p.travas = travasLimpas(o.travas);
      if (Object.hasOwn(o, 'gcal') && objeto(o.gcal)) p.gcal = { ativo: o.gcal.ativo === true, calendario: agendaOk(o.gcal.calendario) };
      if (Object.hasOwn(o, 'gastoPalavras')) p.gastoPalavras = palavrasLimpas(o.gastoPalavras);
      return p;
    }
    return null;
  }
  function limparEstado(bruto, local) {
    const lista = (v, tipo) => {
      if (!Array.isArray(v)) return [];
      if (!local && v.length > LIMITE_LISTA) throw new Error('lista grande demais');
      return v.map(x => validarRegistro(tipo, x, local)).filter(Boolean);
    };
    const o = { versao: 3, janelas: lista(bruto.janelas, 'janela'), itens: lista(bruto.itens, 'item'), projetos: lista(bruto.projetos, 'projeto'),
      categorias: validarRegistro('categorias', bruto.categorias, local) || {} };
    for (const [t, c] of Object.entries(SOLTAS)) if (Array.isArray(bruto[c])) o[c] = t === 'quadro' ? limitarQuadros(lista(bruto[c], t), local) : lista(bruto[c], t);
    for (const t of ['prefs', 'perfil']) { const r = validarRegistro(t, bruto[t], local); if (r) o[t] = r; }
    o.vault = limparVault(bruto.vault, local);
    return o;
  }

  function itemBase() {
    return { tipo: 'tarefa', janelaId: 'tarefas', titulo: '', notas: '', categoria: '', subcategoria: '', data: null, hora: null, prazo: null, noLista: true, noKanban: false, prioridade: 'nenhuma',
      valorMin: null, valorMax: null, valorPago: null, pago: false, feito: false, coluna: null, ordem: 0, projetoId: null,
      recorrencia: null, lembrete: null, subtarefas: [], criadoEm: null, atualizadoEm: null, excluidoEm: null };
  }

  function reconciliar(it, origem) {
    const j = App.janela(it.janelaId);
    if (!j) return;
    const col = j.colunas.find(c => c.id === it.coluna);
    if (origem === 'coluna' && col) {
      if (colunaConcluida(j)) it.feito = col.concluida;
    } else if (!col || origem === 'feito') {
      const alvo = it.feito ? colunaConcluida(j) : colunaAberta(j);
      if (alvo) it.coluna = alvo.id;
    } else if (colunaConcluida(j)) {
      it.feito = col.concluida;
    }
  }

  function normalizarItem(it, i) {
    if (it.ordemLista == null) it.ordemLista = it.ordem || 0;
    const semLugar = typeof it.noLista !== 'boolean' && typeof it.noKanban !== 'boolean';
    const e = App.estado;
    const novo = { ...itemBase(), ...it };
    novo.tipo = tipoItem(novo);
    if (!e.janelas.some(j => j.id === novo.janelaId)) novo.janelaId = 'tarefas';
    const agora = u.agora();
    novo.criadoEm = novo.criadoEm || agora;
    novo.atualizadoEm = novo.atualizadoEm || novo.criadoEm;
    novo.excluidoEm = novo.excluidoEm || null;
    novo.feito = !!novo.feito;
    if (!Array.isArray(novo.subtarefas)) novo.subtarefas = [];
    if (!novo.id) novo.id = u.id('t');
    if (!(novo.ordem > 0 || novo.ordem === 0)) novo.ordem = i || 0;
    if (typeof novo.categoria !== 'string' || PROIBIDAS.has(novo.categoria)) novo.categoria = '';
    if (novo.categoria && !u.tem(e.categorias, novo.categoria)) e.categorias[novo.categoria] = novo.tipo === 'gasto'
      ? { cor: 'gray', subs: [], semTarefa: true, gasto: { cor: 'gray', subs: [] } } : { cor: 'gray', subs: [] };
    else if (novo.categoria && novo.tipo !== 'gasto' && !novo.excluidoEm) delete e.categorias[novo.categoria].semTarefa;
    novo.subcategoria = novo.subcategoria || '';
    if ('lembreteModo' in novo && !['popup', 'sutil'].includes(novo.lembreteModo)) novo.lembreteModo = null;
    if ('gcalId' in novo && !(typeof novo.gcalId === 'string' && GCAL_ID_OK.test(novo.gcalId))) delete novo.gcalId;
    if (!novo.pago) delete novo.pagoEm;
    Object.assign(it, novo);
    for (const k of Object.keys(it)) if (!(k in novo)) delete it[k];
    if (it.tipo === 'gasto') return fixarGasto(it);
    if (it.tipo === 'compromisso') return fixarCompromisso(it);
    soltarCompromisso(it);
    reconciliar(it, it.coluna ? 'coluna' : 'feito');
    if (semLugar) {
      const j = App.janela(it.janelaId);
      it.noLista = true;
      it.noKanban = !it.feito && !!j && it.coluna !== colunaAberta(j).id;
    } else {
      it.noLista = !!it.noLista;
      it.noKanban = !!it.noKanban;
    }
    if (!it.noLista && !it.noKanban && !it.data) it.noLista = true;
    return it;
  }

  const nomeNoIdioma = (nome, id = App.idioma()) => (id === 'en' && App.I18N.en[nome]) || nome;
  function categoriasPadrao(id = 'pt') { return Object.fromEntries(CATEGORIAS_PADRAO.map(([nome, cor, icone], ordem) => [nomeNoIdioma(nome, id), { cor, icone, subs: [], ordem }])); }
  const nomesPadrao = () => new Set([...Object.keys(categoriasPadrao('pt')), ...Object.keys(categoriasPadrao('en'))]);
  const padraoDaqui = () => {
    const cats = App.estado.categorias, quantos = id => Object.keys(categoriasPadrao(id)).filter(n => u.tem(cats, n) && !cats[n].semTarefa).length;
    const pt = quantos('pt'), en = quantos('en');
    return categoriasPadrao(pt === en ? App.idioma() : pt > en ? 'pt' : 'en');
  };
  const ladoGasto = c => ({ cor: c.cor || 'gray', subs: [...(c.subs || [])], ...(c.icone ? { icone: c.icone } : {}), ...(Number.isFinite(c.ordem) ? { ordem: c.ordem } : {}) });
  function separarGastos(e) {
    const usados = new Set(), deTarefa = new Set(), padrao = nomesPadrao();
    for (const i of e.itens) {
      if (!i.categoria) continue;
      if (i.tipo === 'gasto') usados.add(i.categoria);
      else if (!i.excluidoEm) deTarefa.add(i.categoria);
    }
    for (const nome of Object.values((e.prefs && e.prefs.gastoPalavras) || {})) usados.add(nome);
    for (const nome of usados) {
      if (!u.tem(e.categorias, nome)) continue;
      const c = e.categorias[nome];
      if (c.gasto) continue;
      c.gasto = ladoGasto(c);
      if (!deTarefa.has(nome) && !padrao.has(nome)) c.semTarefa = true;
    }
  }

  function normalizarProjeto(p, i) {
    const e = App.estado;
    const j = e.janelas.find(x => x.id === 'projetos');
    const agora = u.agora();
    const novo = { descricao: '', coluna: null, ferramenta: '', local: '', link: '', cor: 'blue', inicio: null, notas: '', etapas: [],
      ordem: i || 0, criadoEm: null, atualizadoEm: null, excluidoEm: null, ...p };
    if (!novo.id) novo.id = u.id('p');
    if (!j.colunas.some(c => c.id === novo.coluna)) {
      const status = u.norm(novo.status);
      const chave = Object.hasOwn(STATUS_V2, status) ? STATUS_V2[status] : undefined;
      const porNome = j.colunas.find(c => u.norm(c.nome) === u.norm(novo.status));
      novo.coluna = (j.colunas.find(c => c.id === chave) || porNome || colunaAberta(j)).id;
    }
    delete novo.status;
    if (!novo.atualizadoEm) {
      const d = novo.atualizado ? new Date(novo.atualizado + 'T12:00:00') : null;
      novo.atualizadoEm = d && !isNaN(d) ? d.toISOString() : agora;
    }
    delete novo.atualizado;
    novo.criadoEm = novo.criadoEm || novo.atualizadoEm;
    novo.excluidoEm = novo.excluidoEm || null;
    if (!Array.isArray(novo.etapas)) novo.etapas = [];
    novo.link = linkSeguro(novo.link);
    if (u.localInvalido(novo.local)) novo.local = '';
    Object.assign(p, novo);
    return p;
  }

  function normalizarSolta(tipo, x, i) {
    const base = tipo === 'pasta' ? { nome: '', cor: 'blue', icone: 'pasta', ordem: i } : tipo === 'nota' ? { pastaId: null, titulo: '', texto: '', fixada: false, ligacoes: [] } : {};
    for (const k of Object.keys(base)) if (x[k] === undefined) x[k] = base[k];
    if (!x.id) x.id = u.id(tipo === 'pasta' ? 'pa' : 'n');
    x.atualizadoEm = x.atualizadoEm || x.criadoEm || u.agora();
    x.criadoEm = x.criadoEm || x.atualizadoEm;
    x.excluidoEm = x.excluidoEm || null;
  }

  function normalizarPrefs(p) {
    if (p.trocarLista !== 'lista') p.trocarLista = 'manter';
    if (p.visao !== 'kanban') p.visao = 'lista';
    if (p.barraLateral !== 'fixa') p.barraLateral = 'flexivel';
    if (!['auto', 'pt', 'en'].includes(p.idioma)) p.idioma = 'auto';
    if (!['auto', 'claro', 'escuro'].includes(p.tema)) p.tema = 'auto';
    if (!['auto', 'dmy', 'mdy', 'ymd'].includes(p.formatoData)) p.formatoData = 'auto';
    if (!['auto', '24', '12'].includes(p.formatoHora)) p.formatoHora = 'auto';
    if (!['lista', 'kanban', 'ambos'].includes(p.destinoNovo)) p.destinoNovo = 'lista';
    if (!u.horaOk(p.horaPadrao)) p.horaPadrao = '09:00';
    if (!['popup', 'sutil'].includes(p.lembreteModo)) p.lembreteModo = 'popup';
    if (p.atalhosTecla !== false) delete p.atalhosTecla;
    if (p.habitosCompacto !== true) delete p.habitosCompacto;
    for (const chave of Object.keys(p)) if (chave.startsWith('habitoCompacto:') && typeof p[chave] !== 'boolean') delete p[chave];
    if (p.gastoAlerta80 !== false) delete p.gastoAlerta80;
    if (!(Number.isInteger(p.gastoAlertaPct) && p.gastoAlertaPct >= 1 && p.gastoAlertaPct <= 100)) delete p.gastoAlertaPct;
    if (!['discreto', 'forte'].includes(p.gastoAlertaNivel)) delete p.gastoAlertaNivel;
    if (!['linha', 'area'].includes(p.gastoGrafico)) delete p.gastoGrafico;
    if (p.notasPorPastas !== true) delete p.notasPorPastas;
    if (!/^\d{4}-\d{2}-\d{2}(\.\d)?$/.test(p.novidadesVista)) delete p.novidadesVista;
    delete p.travarLayout; delete p.travarCards;
    if (Object.hasOwn(p, 'travas')) p.travas = travasLimpas(p.travas);
    if (Object.hasOwn(p, 'gastoPalavras')) p.gastoPalavras = palavrasLimpas(p.gastoPalavras);
    if (Object.hasOwn(p, 'gcal')) {
      const g = p.gcal;
      if (g && typeof g === 'object' && !Array.isArray(g)) p.gcal = { ativo: g.ativo === true, calendario: agendaOk(g.calendario) }; else delete p.gcal;
    }
    for (const k of ['apCor', 'apFundo', 'apSuperficie', 'apVidro', 'apCantos', 'apDensidade', 'apFonte']) delete p[k];
    return p;
  }

  function normalizar(e) {
    e.versao = 3;
    if (!Array.isArray(e.janelas)) e.janelas = [];
    if (!e.categorias || typeof e.categorias !== 'object') e.categorias = {};
    if (!Array.isArray(e.itens)) e.itens = [];
    if (!Array.isArray(e.projetos)) e.projetos = [];
    if (e.vault === undefined) e.vault = null;
    if (!e.perfil || typeof e.perfil !== 'object') e.perfil = {};
    if (typeof e.perfil.nome !== 'string') e.perfil.nome = '';
    if (!e.prefs || typeof e.prefs !== 'object') e.prefs = {};
    normalizarPrefs(e.prefs);
    const agora = u.agora();
    for (const id of Object.keys(FIXAS)) if (!e.janelas.some(j => j.id === id)) e.janelas.push(FIXAS[id]());
    e.janelas.forEach((j, i) => {
      if (!j.id) j.id = u.id('j');
      const fixa = fixaDe(j.id);
      j.tipo = fixa ? fixa.tipo : (j.tipo || 'custom');
      j.nome = j.nome || (fixa ? fixa.nome : 'Janela');
      j.icone = j.icone || (fixa ? fixa.icone : 'janela');
      j.cor = j.cor || (fixa ? fixa.cor : 'blue');
      j.kanbanAtivo = j.kanbanAtivo !== false;
      j.ordem = j.ordem ?? i + 1;
      j.visao = j.visao || (fixa ? fixa.visao : 'lista');
      if (!['manual', 'az', 'za', 'adicao', 'modificacao', 'prioridade'].includes(j.ordemSemData)) j.ordemSemData = 'manual';
      if (!Array.isArray(j.colunas) || !j.colunas.length) j.colunas = fixa ? fixa.colunas : colunasTarefas();
      j.atualizadoEm = j.atualizadoEm || agora;
      j.excluidoEm = j.excluidoEm || null;
    });
    for (const c of Object.values(e.categorias)) { c.cor = c.cor || 'gray'; if (!Array.isArray(c.subs)) c.subs = []; }
    const antes = App.estado;
    App.estado = e;
    e.itens.forEach((it, i) => normalizarItem(it, i));
    separarGastos(e);
    e.projetos.forEach((p, i) => normalizarProjeto(p, i));
    for (const [t, c] of Object.entries(SOLTAS)) {
      if (!Array.isArray(e[c])) e[c] = [];
      e[c].forEach((x, i) => normalizarSolta(t, x, i));
    }
    App.estado = antes;
    return e;
  }

  const globais = () => ({
    categorias: clone(window.CATEGORIAS || {}),
    tarefas: clone(window.TAREFAS_INICIAIS || []),
    projetos: clone(window.PROJETOS_INICIAIS || [])
  });
  const deV2 = o => ({
    versao: 3, janelas: [], categorias: o.categorias || {}, projetos: Array.isArray(o.projetos) ? o.projetos : [],
    itens: o.tarefas.map((t, i) => ({ ordem: i, ...t, janelaId: 'tarefas' }))
  });
  const cru = k => { try { return localStorage.getItem(k); } catch (err) { return null; } };
  const lido = k => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch (err) { return null; } };
  const CHAVE_VAULT_ILEGIVEL = 'organizador-v3-vault-ilegivel';
  let vaultIlegivelPendente = null;
  const gravarVaultIlegivel = () => {
    if (vaultIlegivelPendente === null) return true;
    try {
      if (localStorage.getItem(CHAVE_VAULT_ILEGIVEL) === null) localStorage.setItem(CHAVE_VAULT_ILEGIVEL, vaultIlegivelPendente);
      vaultIlegivelPendente = null;
      return true;
    } catch (err) { return false; }
  };
  const guardarVaultIlegivel = (bruto, limpo) => {
    if (!bruto || (limpo && Array.isArray(bruto.entradas) && limpo.entradas.length === bruto.entradas.length)) return;
    try { vaultIlegivelPendente = JSON.stringify(bruto); } catch (err) { return; }
    if (!gravarVaultIlegivel()) setTimeout(() => { if (vaultIlegivelPendente !== null) avisarSemEspaco(); }, 500);
  };
  const higienizar = bruto => {
    try {
      const limpo = limparEstado(bruto, true);
      guardarVaultIlegivel(bruto.vault, limpo.vault);
      return { ...bruto, ...limpo };
    } catch (err) { return bruto; }
  };
  const CHAVE_CORROMPIDO = 'organizador-v3-corrompido';
  let bloqueada = false, avisoBloqueio = 0;
  const avisarBloqueio = () => {
    if (Date.now() - avisoBloqueio < 30000 || typeof App.toast !== 'function') return;
    avisoBloqueio = Date.now();
    App.toast(App.t('Os dados salvos neste navegador não puderam ser lidos. O original foi mantido e uma cópia ficou em “organizador-v3-corrompido”. Nada será gravado por cima até você importar um arquivo.'), { ms: 20000 });
  };
  function protegerIlegivel(texto) {
    bloqueada = true;
    try { if (localStorage.getItem(CHAVE_CORROMPIDO) === null) localStorage.setItem(CHAVE_CORROMPIDO, texto); } catch (err) {}
    setTimeout(avisarBloqueio, 500);
  }
  const limparV2 = (o, local) => {
    const l = limparEstado({ itens: o.tarefas, projetos: o.projetos, categorias: o.categorias }, local);
    return { categorias: l.categorias, tarefas: l.itens, projetos: l.projetos };
  };
  const AMOSTRA = new Set(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 'p1', 'p2']);
  const CATEGORIAS_AMOSTRA = ['Casa', 'Estudos', 'Saúde', 'Finanças'];

  function prepararEstado(e) {
    const antes = App.estado;
    App.estado = e;
    normalizar(e);
    App.estado = antes || e;
    return e;
  }

  const NUNCA = '1970-01-01T00:00:00.000Z';
  const CATEGORIAS_PADRAO = [['Carro', 'blue', 'carro'], ['Casa', 'orange', 'casa'], ['Finanças', 'green', 'gastos'], ['Pessoal', 'purple', 'estrela'],
    ['Pessoas', 'pink', 'pessoas'], ['Saúde', 'red', 'saude'], ['Tecnologia', 'teal', 'chip'], ['Trabalho', 'indigo', 'maleta']];
  const estadoVazioConta = () => ({ versao: 3, itens: [], projetos: [], selos: {},
    categorias: categoriasPadrao(),
    janelas: Object.keys(FIXAS).map(id => ({ ...FIXAS[id](), atualizadoEm: NUNCA })) });

  function carregar() {
    if (COM_CONTA) return prepararEstado(estadoVazioConta());
    const textoV3 = cru(CHAVE), v3 = lido(CHAVE);
    if (v3 && v3.versao === 3 && Array.isArray(v3.itens)) return prepararEstado(higienizar(v3));
    if (textoV3) protegerIlegivel(textoV3);
    try {
      const v2 = lido(CHAVE_V2);
      if (v2 && Array.isArray(v2.tarefas)) return prepararEstado(deV2(limparV2(v2, true)));
      const v1 = lido(CHAVE_V1);
      if (v1 && Array.isArray(v1.tarefas)) {
        const cats = objeto(v1.categorias) ? v1.categorias : {};
        for (const [nome, c] of Object.entries(cats)) if (objeto(c)) c.cor = (window.CATEGORIAS && window.CATEGORIAS[nome] && window.CATEGORIAS[nome].cor) || 'gray';
        return prepararEstado(deV2(limparV2({ categorias: cats, tarefas: v1.tarefas, projetos: globais().projetos }, true)));
      }
    } catch (err) {
      console.error(err);
      if (!bloqueada) protegerIlegivel(cru(CHAVE_V2) || cru(CHAVE_V1) || '');
    }
    App.primeiraVisita = true;
    return prepararEstado(deV2(globais()));
  }

  const ouvintes = {};
  App.on = (ev, fn) => {
    (ouvintes[ev] = ouvintes[ev] || []).push(fn);
    return () => { ouvintes[ev] = ouvintes[ev].filter(f => f !== fn); };
  };
  App.emit = (ev, dados) => (ouvintes[ev] || []).slice().forEach(fn => { try { fn(dados); } catch (err) { console.error(err); } });

  App.janela = id => App.estado.janelas.find(j => j.id === id) || null;
  App.estado = carregar();
  App.busca = '';
  let chave = COM_CONTA ? null : CHAVE, chaveBackup = COM_CONTA ? null : CHAVE_BACKUP;
  let ultimoVisto = chave && cru(chave), gravacaoFalhou = false, avisoCheio = 0;
  let selo = 0, seloLido = 0, quadrosVistos = '';
  const seloDe = e => (Number.isFinite(e.quadrosSelo) && e.quadrosSelo > 0 ? e.quadrosSelo : 0);
  const verQuadros = e => { selo = seloDe(e); quadrosVistos = JSON.stringify(e.quadros); };
  verQuadros(App.estado);
  App.avisarArmazenamento = () => {
    App.emit('armazenamento:falhou');
    avisarSemEspaco();
  };
  const avisarSemEspaco = () => {
    if (Date.now() - avisoCheio < 30000 || typeof App.toast !== 'function') return;
    avisoCheio = Date.now();
    App.toast(App.t('Sem espaço no navegador: as últimas alterações podem não ficar salvas aqui. Exporte seus dados e libere espaço.'), { ms: 12000 });
  };
  const apagadaFora = () => rastreando && ultimoVisto !== null && cru(chave) === null;
  let recarregando = false, semCopia = false;
  const largarApagada = () => {
    if (!apagadaFora()) return false;
    if (!recarregando) {
      recarregando = true;
      setTimeout(() => {
        if (apagadaFora()) { App.vault.travar(); location.reload(); }
        recarregando = false;
      }, 0);
    }
    return true;
  };
  const gravar = () => {
    if (!chave || largarApagada()) return true;
    if (bloqueada) { avisarBloqueio(); return true; }
    try {
      incorporarOutraAba();
      if (!gravarVaultIlegivel()) avisarSemEspaco();
      const quadros = JSON.stringify(App.estado.quadros), novo = quadros === quadrosVistos ? selo : Math.max(selo + 1, Date.now());
      App.estado.quadrosSelo = novo;
      const txt = JSON.stringify(App.estado);
      localStorage.setItem(chave, txt);
      ultimoVisto = txt;
      selo = novo;
      quadrosVistos = quadros;
      gravacaoFalhou = false;
      return true;
    } catch (err) {
      gravacaoFalhou = true;
      App.avisarArmazenamento();
      return false;
    }
  };
  const persistir = () => { if (largarApagada()) return; if (rastreando) rastrear(); gravar(); };
  let salvarPendente = false;
  const descarregar = () => {
    if (!salvarPendente) return;
    salvarPendente = false;
    persistir();
    App.emit('mudou');
  };
  App.salvar = () => {
    if (salvarPendente) return;
    salvarPendente = true;
    queueMicrotask(descarregar);
  };
  App.salvarAgora = descarregar;
  addEventListener('pagehide', descarregar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') descarregar(); });

  const UNICOS = ['categorias', 'prefs', 'perfil'];
  const SO_APARELHO = { janela: ['visao'], item: ['lembreteDisparadoEm', 'lembreteAdiadoAte'], prefs: ['visao', 'avisosPerguntado', 'vaultMinutos'] };
  let rastreando = false, importando = false, foto = new Map();

  const paraEnvio = (tipo, dados) => {
    if (tipo === 'nota' && 'ligacoes' in dados) return { ...dados, ligacoes: ligacoesLimpas(dados.ligacoes) };
    const fora = SO_APARELHO[tipo];
    if (!fora) return dados;
    const o = { ...dados };
    fora.forEach(k => { delete o[k]; });
    return o;
  };
  const canon = u.canon = v => (Array.isArray(v) ? `[${v.map(canon).join(',')}]`
    : v && typeof v === 'object' ? `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
      : JSON.stringify(v));
  const juntarListas = (base, vence, perde) => {
    const tinha = new Set(base), a = new Set(vence), b = new Set(perde);
    return [...new Set([...vence.filter(x => b.has(x) || !tinha.has(x)), ...perde.filter(x => !a.has(x) && !tinha.has(x))])];
  };
  const semOrdem = v => {
    if (!objeto(v)) return v;
    const { ordem, ...resto } = v;
    if (objeto(resto.gasto)) resto.gasto = semOrdem(resto.gasto);
    return resto;
  };
  const soReordenado = (base, v) => objeto(base) && canon(semOrdem(base)) === canon(semOrdem(v));
  function juntarCampos(base, meu, deles, meuVence) {
    const b = canon(base), m = canon(meu), d = canon(deles);
    if (m === d || d === b) return meu;
    if (m === b) return deles;
    if (Array.isArray(meu) && Array.isArray(deles)) return juntarListas(Array.isArray(base) ? base : [], meuVence ? meu : deles, meuVence ? deles : meu);
    if (objeto(meu) && objeto(deles)) {
      const o = {}, tinha = objeto(base) ? base : {}, um = (x, k) => (u.tem(x, k) ? x[k] : undefined);
      for (const k of new Set([...Object.keys(deles), ...Object.keys(meu)])) {
        const v = PROIBIDAS.has(k) ? undefined : juntarCampos(um(tinha, k), um(meu, k), um(deles, k), meuVence);
        if (v !== undefined) o[k] = v;
      }
      return o;
    }
    if (meu === undefined && objeto(deles)) return soReordenado(base, deles) ? undefined : deles;
    if (deles === undefined && objeto(meu)) return soReordenado(base, meu) ? undefined : meu;
    return meuVence ? meu : deles;
  }
  const serialSolto = (tipo, dados) => canon(paraEnvio(tipo, dados));
  const VAZIO_UNICO = { categorias: {}, prefs: {}, perfil: { nome: '' } };
  const prontoParaJuntar = (tipo, dados) => { const o = clone(dados); return paraEnvio(tipo, tipo === 'prefs' ? normalizarPrefs(o) : o); };
  const definirBase = (tipo, dados) => {
    const e = App.estado;
    if (dados) (e.bases = e.bases || {})[tipo] = dados;
    else if (e.bases) { delete e.bases[tipo]; if (!Object.keys(e.bases).length) delete e.bases; }
  };

  const serial = (tipo, dados) => { const { atualizadoEm, ...resto } = paraEnvio(tipo, dados); return JSON.stringify(resto); };
  function registrosDe(e) {
    const m = new Map();
    const por = (tipo, id, dados, t) => m.set(`${tipo}:${id}`, { tipo, id, dados, t: t || NUNCA });
    for (const [t, c] of Object.entries(COLECOES)) e[c].forEach(x => por(t, x.id, x, x.atualizadoEm));
    for (const t of UNICOS) if (e[t] !== undefined) por(t, 'geral', e[t], e.selos && e.selos[t]);
    if (e.vault) {
      por('vaultmeta', 'geral', { salt: e.vault.salt, iter: e.vault.iter, verificador: e.vault.verificador, atualizadoEm: e.vault.atualizadoEm }, e.vault.atualizadoEm);
      if (Array.isArray(e.vault.entradas)) e.vault.entradas.forEach(x => por('vault', x.id, x, x.atualizadoEm));
    }
    return m;
  }
  const carimbar = (r, t) => {
    if (UNICOS.includes(r.tipo)) (App.estado.selos = App.estado.selos || {})[r.tipo] = t;
    else if (r.tipo === 'vaultmeta') App.estado.vault.atualizadoEm = r.dados.atualizadoEm = t;
    else r.dados.atualizadoEm = t;
    r.t = t;
  };
  const fotografar = () => {
    foto = new Map();
    for (const [k, r] of registrosDe(App.estado)) foto.set(k, { s: serial(r.tipo, r.dados), t: r.t });
  };
  function rastrear() {
    const atual = registrosDe(App.estado), agora = u.agora(), mudados = [], apagados = [], anteriores = {};
    for (const [k, r] of atual) {
      const s = serial(r.tipo, r.dados), antes = foto.get(k);
      if (antes && s === antes.s && ms(r.t) <= ms(antes.t)) { antes.t = r.t; continue; }
      if (antes ? (s !== antes.s && ms(r.t) <= ms(antes.t)) : importando) carimbar(r, antes ? new Date(Math.max(ms(agora), ms(antes.t) + 1)).toISOString() : agora);
      if (antes && s !== antes.s && UNICOS.includes(r.tipo)) anteriores[r.tipo] = JSON.parse(antes.s);
      foto.set(k, { s, t: r.t });
      mudados.push(k);
    }
    for (const [k, antes] of foto) {
      if (atual.has(k)) continue;
      foto.delete(k);
      if (antes.t !== NUNCA) apagados.push({ k, t: new Date(Math.max(ms(agora), ms(antes.t) + 1)).toISOString() });
    }
    if (mudados.length || apagados.length) App.emit('registros:mudaram', { mudados, apagados, anteriores });
  }
  const colecao = (e, tipo) => (tipo === 'vault' ? e.vault.entradas : e[COLECOES[tipo]]);
  const trocaInterna = (destino, origem) => { for (const k of Object.keys(destino)) if (!(k in origem)) delete destino[k]; Object.assign(destino, origem); };

  function adotar(e, d, atual) {
    if (d.tipo === 'vault' && !e.vault) return;
    if (d.tipo === 'vaultmeta') {
      e.vault = { ...(e.vault || { entradas: [] }), ...d.dados };
    } else if (atual) trocaInterna(atual.dados, d.dados);
    else colecao(e, d.tipo).push(d.dados);
    foto.set(`${d.tipo}:${d.id}`, { s: serial(d.tipo, d.dados), t: d.t });
  }
  function retirar(e, r) {
    if (r.tipo === 'vaultmeta') e.vault = null;
    else if (r.tipo !== 'vault') e[COLECOES[r.tipo]] = e[COLECOES[r.tipo]].filter(x => x.id !== r.id);
    else if (e.vault) e.vault.entradas = e.vault.entradas.filter(x => x.id !== r.id);
    foto.delete(`${r.tipo}:${r.id}`);
  }
  function juntarUnicoDaAba(e, d, visto, disco) {
    const tipo = d.tipo, t = (e.selos || {})[tipo] || NUNCA;
    const juntos = juntarCampos(visto && visto.dados, e[tipo], d.dados, ms(t) >= ms(d.t)), igual = serialSolto(tipo, juntos) === serialSolto(tipo, d.dados);
    e[tipo] = juntos;
    if (!rastreando) return;
    const novo = igual ? d.t : new Date(Math.max(ms(t), ms(d.t) + 1)).toISOString();
    if (novo !== NUNCA) (e.selos = e.selos || {})[tipo] = novo;
    definirBase(tipo, objeto(disco.bases) && u.tem(disco.bases, tipo) ? disco.bases[tipo] : igual ? null : paraEnvio(tipo, d.dados));
    foto.set(`${tipo}:geral`, { s: serial(tipo, juntos), t: novo });
  }
  function incorporarOutraAba() {
    try {
      const texto = cru(chave);
      if (texto === null || texto === ultimoVisto) return;
      const disco = JSON.parse(texto), antes = (ultimoVisto && JSON.parse(ultimoVisto)) || {};
      if (!disco || disco.versao !== 3 || !Array.isArray(disco.itens)) return;
      const semNoticia = new Set(Object.keys(COLECOES).filter(tipo => !Array.isArray(disco[COLECOES[tipo]])));
      if (!('vault' in disco)) semNoticia.add('vaultmeta').add('vault');
      if (seloDe(disco) > selo) verQuadros(disco); else { disco.quadros = []; semNoticia.add('quadro'); }
      for (const c of Object.values(COLECOES)) for (const x of [disco, antes]) if (!Array.isArray(x[c])) x[c] = [];
      const e = App.estado, deles = registrosDe(disco), meus = registrosDe(e), vistos = registrosDe(antes);
      const mesmo = (a, b) => !!a && !!b && ms(a.t) === ms(b.t) && serial(a.tipo, a.dados) === serial(b.tipo, b.dados);
      for (const [k, d] of deles) {
        const m = meus.get(k), v = vistos.get(k);
        if (UNICOS.includes(d.tipo)) juntarUnicoDaAba(e, d, v, disco);
        else if (!m) { if (!v) adotar(e, d); }
        else if (!mesmo(d, v) && (mesmo(m, v) || ms(d.t) > ms(m.t))) adotar(e, d, m);
      }
      for (const [k, m] of meus) if (!deles.has(k) && !UNICOS.includes(m.tipo) && !semNoticia.has(m.tipo) && mesmo(m, vistos.get(k))) retirar(e, m);
    } catch (err) { console.warn('Não foi possível juntar a edição de outra aba', err); }
  }

  function devolverQuadros(meus, pendentes, gravarSempre) {
    const lista = App.estado.quadros, deles = new Map(lista.map((r, i) => [r.id, i]));
    let voltou = false;
    for (const r of meus) {
      const k = `quadro:${r.id}`, i = deles.get(r.id);
      if (i === undefined) {
        if (!pendentes.has(k)) continue;
        lista.push(r);
        foto.delete(k);
      } else if (ms(r.atualizadoEm) > ms(lista[i].atualizadoEm) && serial('quadro', r) !== serial('quadro', lista[i])) {
        lista[i] = r;
      } else continue;
      voltou = true;
    }
    if (voltou) persistir(); else if (gravarSempre) gravar();
  }

  App.registros = {
    NUNCA,
    COLECOES,
    CHAVE_ANONIMA: CHAVE,
    TIPOS: ['janela', 'categorias', 'prefs', 'perfil', 'projeto', 'pasta', 'item', 'nota', 'painel', 'quadro', 'vaultmeta', 'vault'],
    validar: validarRegistro,
    idValido: (tipo, id) => (UNICOS.includes(tipo) || tipo === 'vaultmeta' ? id === 'geral' : tipo === 'quadro' ? typeof id === 'string' && [QUADRO_ID, CARD_ID, SETA_ID].some(r => r.test(id)) : typeof id === 'string' && ID_OK.test(id)),
    paraEnvio,
    unico: tipo => UNICOS.includes(tipo),
    definirBase,
    basear(pares) {
      descarregar();
      const antes = canon(App.estado.bases);
      for (const [tipo, dados] of pares) definirBase(tipo, dados);
      if (canon(App.estado.bases) !== antes) gravar();
    },
    comBase: () => UNICOS.filter(t => objeto(App.estado.bases) && u.tem(App.estado.bases, t)),
    juntar(tipo, deles, t, base) {
      const e = App.estado, guardada = base || (objeto(e.bases) && e.bases[tipo]);
      const meu = prontoParaJuntar(tipo, e[tipo]), dela = prontoParaJuntar(tipo, deles);
      const juntos = juntarCampos(prontoParaJuntar(tipo, objeto(guardada) ? guardada : VAZIO_UNICO[tipo]), meu, dela, ms((e.selos || {})[tipo]) >= ms(t));
      return { dados: validarRegistro(tipo, juntos, true), igualAoMeu: canon(juntos) === canon(meu), igualAoDeles: canon(juntos) === canon(dela) };
    },
    mapa: () => { descarregar(); return registrosDe(App.estado); },
    chave: () => chave,
    apagadaFora,
    semCopia: () => semCopia,
    selo: () => selo,
    seloLido: () => seloLido,
    abrir(uid) {
      descarregar();
      chave = `${CHAVE}:${uid}`;
      chaveBackup = `${CHAVE_BACKUP}:${uid}`;
      const salvo = lido(chave);
      ultimoVisto = cru(chave);
      semCopia = ultimoVisto === null;
      App.estado = prepararEstado(salvo && salvo.versao === 3 && Array.isArray(salvo.itens) ? higienizar(salvo) : estadoVazioConta());
      verQuadros(App.estado);
      seloLido = selo;
      fotografar();
      rastreando = true;
      gravar();
    },
    recarregar(pendentes = new Set()) {
      descarregar();
      const texto = chave && cru(chave);
      if (!texto || texto === ultimoVisto) return false;
      let salvo = null;
      try { salvo = JSON.parse(texto); } catch (err) { return false; }
      if (!salvo || salvo.versao !== 3 || !Array.isArray(salvo.itens)) return false;
      ultimoVisto = texto;
      const veio = seloDe(salvo), devolver = veio < selo, maisNovo = veio > selo;
      const meus = App.estado.quadros;
      if (!maisNovo) salvo.quadros = meus;
      App.estado = prepararEstado(salvo);
      if (maisNovo) verQuadros(App.estado);
      fotografar();
      if (maisNovo || devolver) devolverQuadros(meus, pendentes, devolver);
      return true;
    },
    gravacaoFalhou: () => { descarregar(); return gravacaoFalhou; },
    aplicar(lista) {
      descarregar();
      const e = App.estado;
      e.selos = e.selos || {};
      for (const r of lista) {
        if (r.base !== undefined) definirBase(r.tipo, r.base);
        if (r.tipo === 'vaultmeta') {
          e.vault = r.dados ? { ...(e.vault || { entradas: [] }), ...r.dados, atualizadoEm: r.t } : null;
          continue;
        }
        if (r.tipo === 'vault') {
          if (!e.vault) continue;
          const atual = e.vault.entradas.find(x => x.id === r.id);
          if (!r.dados) e.vault.entradas = e.vault.entradas.filter(x => x.id !== r.id);
          else if (atual) trocaInterna(atual, { ...r.dados, id: r.id, atualizadoEm: r.t });
          else e.vault.entradas.push({ ...r.dados, id: r.id, atualizadoEm: r.t });
          continue;
        }
        const unico = UNICOS.includes(r.tipo);
        if (!r.dados) {
          if (unico) { delete e[r.tipo]; delete e.selos[r.tipo]; }
          else e[COLECOES[r.tipo]] = e[COLECOES[r.tipo]].filter(x => x.id !== r.id);
          continue;
        }
        const novo = { ...r.dados };
        const fora = SO_APARELHO[r.tipo] || [];
        if (unico) {
          fora.forEach(k => { if (e[r.tipo] && k in e[r.tipo]) novo[k] = e[r.tipo][k]; });
          if (r.tipo === 'prefs' && !(e.prefs && 'vaultMinutos' in e.prefs)) delete novo.vaultMinutos;
          e[r.tipo] = novo;
          e.selos[r.tipo] = r.t;
          continue;
        }
        novo.id = r.id;
        novo.atualizadoEm = r.t;
        const lista2 = colecao(e, r.tipo), atual = lista2.find(x => x.id === r.id);
        if (atual) { fora.forEach(k => { if (k in atual) novo[k] = atual[k]; }); trocaInterna(atual, novo); }
        else lista2.push(novo);
      }
      prepararEstado(e);
      fotografar();
      gravar();
    },
    carimbar(k, t) {
      descarregar();
      const pares = Array.isArray(k) ? k : [[k, t]];
      if (!pares.length) return;
      const todos = registrosDe(App.estado);
      let achou = false;
      for (const [chave, tempo] of pares) {
        const r = todos.get(chave);
        if (!r) continue;
        carimbar(r, tempo);
        if (foto.has(chave)) foto.get(chave).t = tempo;
        achou = true;
      }
      if (achou) gravar();
    },
    anonimo() {
      let bruto = null, e = null;
      const v3 = lido(CHAVE), v2 = lido(CHAVE_V2), v1 = lido(CHAVE_V1);
      try {
        if (v3 && v3.versao === 3 && Array.isArray(v3.itens)) { bruto = v3; e = limparEstado(v3, true); }
        else if (v2 && Array.isArray(v2.tarefas)) { bruto = v2; e = deV2(limparV2(v2, true)); }
        else if (v1 && Array.isArray(v1.tarefas)) { bruto = v1; e = deV2(limparV2(v1, true)); }
      } catch (err) { return null; }
      if (!e) return null;
      prepararEstado(e);
      const intocado = x => AMOSTRA.has(x.id) && x.atualizadoEm === x.criadoEm && !x.excluidoEm;
      const padrao = j => { const f = fixaDe(j.id); return f && j.nome === f.nome && j.cor === f.cor && j.icone === f.icone && JSON.stringify(j.colunas) === JSON.stringify(f.colunas); };
      const itens = e.itens.filter(x => !intocado(x)), projetos = e.projetos.filter(x => !intocado(x)), janelas = e.janelas.filter(j => !padrao(j));
      const usadas = new Set(itens.map(x => x.categoria));
      const categorias = {};
      for (const nome of Object.keys(e.categorias)) if (usadas.has(nome) || e.prefs[PRE_LIMITE + nome] || !CATEGORIAS_AMOSTRA.includes(nome)) categorias[nome] = e.categorias[nome];
      const qtd = itens.length + projetos.length + janelas.filter(j => !fixaDe(j.id)).length + e.pastas.length + e.notas.length + e.habitos.filter(u.ehHabito).length + e.quadros.filter(u.ehQuadro).length + (e.vault ? e.vault.entradas.length : 0);
      if (!qtd && !e.perfil.nome) return null;
      return { bruto, qtd, itens, projetos, janelas, pastas: e.pastas, notas: e.notas, habitos: e.habitos, quadros: e.quadros, categorias, nome: e.perfil.nome, prefs: e.prefs, vault: e.vault };
    },
    trazer(a) {
      const e = App.estado;
      e.selos = e.selos || {};
      const juntar = (lista, novos) => novos.forEach(r => {
        const i = lista.findIndex(x => x.id === r.id);
        if (i < 0) lista.push(r);
        else if (ms(r.atualizadoEm) > ms(lista[i].atualizadoEm)) lista[i] = r;
      });
      for (const c of Object.values(COLECOES)) juntar(e[c], a[c]);
      for (const nome of Object.keys(a.categorias)) {
        const c = a.categorias[nome];
        if (!u.tem(e.categorias, nome)) { e.categorias[nome] = c; continue; }
        const meu = e.categorias[nome];
        if (!c.semTarefa) delete meu.semTarefa;
        c.subs.forEach(s => { if (!meu.subs.includes(s)) meu.subs.push(s); });
        if (c.gasto && !meu.gasto) meu.gasto = c.gasto;
        else if (c.gasto) {
          c.gasto.subs.forEach(s => { if (!meu.gasto.subs.includes(s)) meu.gasto.subs.push(s); });
        }
      }
      if (a.nome && !e.perfil.nome) e.perfil.nome = a.nome;
      if (!e.selos.prefs) Object.assign(e.prefs, paraEnvio('prefs', a.prefs));
      for (const k of Object.keys(a.prefs)) if ((k.startsWith(PRE_LIMITE) || k.startsWith('habitoCompacto:')) && !(k in e.prefs)) e.prefs[k] = a.prefs[k];
      if (!e.vault && a.vault) e.vault = a.vault;
      prepararEstado(e);
      App.salvar();
      App.salvarAgora();
    },
    apagarLocal(uid) {
      salvarPendente = false;
      rastreando = false;
      chave = chaveBackup = null;
      vaultIlegivelPendente = null;
      try {
        for (const k of Object.keys(localStorage)) if (k.startsWith(`${CHAVE}:${uid}`) || k.startsWith(`${CHAVE_BACKUP}:${uid}`) || k === 'organizador-tema' || k === CHAVE_VAULT_ILEGIVEL) localStorage.removeItem(k);
      } catch (err) {}
    }
  };
  gravar();

  App.ativos = lista => lista.filter(x => !x.excluidoEm);
  const toque = App.u.toque = o => { o.atualizadoEm = u.agora(); return o; };

  const achar = App.u.achar = (lista, id) => lista.find(x => x.id === id) || null;
  const proximaOrdem = (lista, filtro) => lista.filter(filtro).reduce((m, x) => Math.max(m, x.ordem || 0), 0) + 1;

  const marcarPago = (it, antes) => {
    if (!it.pago || u.ehGasto(it)) delete it.pagoEm;
    else if (!antes && !it.pagoEm) it.pagoEm = u.hoje();
  };

  App.itens = {
    achar: id => achar(App.estado.itens, id),
    tarefas: () => App.ativos(App.estado.itens).filter(u.ehTarefa),
    compromissos: () => App.ativos(App.estado.itens).filter(u.ehCompromisso),
    criar(dados = {}) {
      const j = App.janela(dados.janelaId) || App.janela('tarefas');
      const it = { ...dados, id: dados.id || u.id('t'), janelaId: j.id, titulo: String(dados.titulo || '').trim(),
        criadoEm: u.agora(), atualizadoEm: u.agora(), excluidoEm: null };
      if (it.ordem == null) it.ordem = 0;
      marcarPago(it, false);
      normalizarItem(it);
      if (dados.ordem == null) it.ordem = proximaOrdem(App.estado.itens, x => x.janelaId === j.id && x.coluna === it.coluna);
      if (dados.ordemLista == null) it.ordemLista = App.estado.itens.reduce((m, x) => x.janelaId === j.id ? Math.max(m, x.ordemLista || 0) : m, 0) + 1;
      App.estado.itens.push(it);
      App.salvar();
      if (it.feito && u.ehTarefa(it)) App.emit('item:concluido', { item: it });
      return it;
    },
    atualizar: (id, patch) => App.itens.atualizarLote([{ id, patch }])[0] || null,
    atualizarLote(lista) {
      const feitos = [];
      for (const { id, patch } of lista) {
        const it = achar(App.estado.itens, id);
        if (!it) continue;
        const estava = it.feito, pago = !!it.pago, lugarAntes = it.janelaId + '|' + it.coluna;
        Object.assign(it, patch);
        marcarPago(it, pago);
        if (!u.ehTarefa(it)) {
          if (u.ehGasto(it)) fixarGasto(it); else fixarCompromisso(it);
          toque(it);
          feitos.push({ it, estava: it.feito });
          continue;
        }
        soltarCompromisso(it);
        if (!it.noLista && !it.noKanban && !it.data) it.noLista = true;
        if ('janelaId' in patch && !App.janela(it.janelaId)) it.janelaId = 'tarefas';
        reconciliar(it, 'coluna' in patch ? 'coluna' : 'feito' in patch ? 'feito' : null);
        if (!('ordem' in patch) && it.janelaId + '|' + it.coluna !== lugarAntes) it.ordem = proximaOrdem(App.estado.itens, x => x !== it && x.janelaId === it.janelaId && x.coluna === it.coluna);
        toque(it);
        feitos.push({ it, estava });
      }
      if (!feitos.length) return [];
      App.salvar();
      for (const { it, estava } of feitos) {
        if (!estava && it.feito) App.emit('item:concluido', { item: it });
        if (estava && !it.feito) App.emit('item:reaberto', { item: it });
      }
      return feitos.map(f => f.it);
    },
    concluir(id, feito = true) {
      const it = achar(App.estado.itens, id);
      return it && u.ehTarefa(it) ? App.itens.atualizar(id, { feito: !!feito }) : null;
    },
    definirLugar(id, lugar, on) {
      const it = achar(App.estado.itens, id);
      if (!it || !u.ehTarefa(it)) return false;
      const campo = lugar === 'kanban' ? 'noKanban' : 'noLista', outro = lugar === 'kanban' ? 'noLista' : 'noKanban';
      if (!!it[campo] === !!on) return true;
      if (!on && !it[outro] && !it.data) { App.toast(App.t('Sem data, a tarefa precisa ficar na Lista ou no Kanban')); return false; }
      const patch = { [campo]: !!on };
      if (on && lugar === 'kanban' && !it.feito) {
        const j = App.janela(it.janelaId), col = j && colunaAberta(j);
        if (col) { patch.coluna = col.id; patch.ordem = proximaOrdem(App.estado.itens, x => x.janelaId === it.janelaId && x.coluna === col.id && x !== it); }
      }
      App.itens.atualizar(id, patch);
      return true;
    },
    excluir(id, opc = {}) {
      const it = achar(App.estado.itens, id);
      if (!it || it.excluidoEm) return;
      it.excluidoEm = u.agora();
      toque(it);
      App.salvar();
      if (opc.silencioso) return;
      const j = App.janela(it.janelaId);
      App.toastDesfazer(App.t(u.ehGasto(it) ? 'Gasto “{titulo}” excluído' : u.ehCompromisso(it) ? 'Compromisso “{titulo}” excluído' : j && j.id !== 'tarefas' ? 'Item “{titulo}” excluído' : 'Tarefa “{titulo}” excluída', { titulo: u.curto(it.titulo) }), () => { App.itens.restaurar(id); App.realcar(id, { rolar: false }); });
    },
    restaurar(id) {
      const it = achar(App.estado.itens, id);
      if (!it) return;
      it.excluidoEm = null;
      const j = App.janela(it.janelaId);
      if (j && j.excluidoEm) { it.janelaId = 'tarefas'; it.coluna = null; reconciliar(it, 'feito'); }
      toque(it);
      App.salvar();
    },
    apagar(id) {
      App.estado.itens = App.estado.itens.filter(x => x.id !== id);
      App.salvar();
    }
  };

  const NO_LOTE = [['itens', 't'], ['notas', 'n'], ['projetos', 'p'], ['pastas', 'f'], ['janelas', 'j']];
  App.lote = {
    criar({ janelas = [], projetos = [], pastas = [], notas = [], itens = [], categorias = {} }) {
      const e = App.estado, criadas = [], em = u.agora();
      let de = ms(em), ate = de, n = 0;
      const juntar = (lista, novos, antes = () => {}) => {
        const tem = new Set(lista.map(x => x.id));
        for (const dados of novos) {
          if (!dados || !dados.id || tem.has(dados.id)) continue;
          tem.add(dados.id);
          const x = { ...dados, criadoEm: dados.criadoEm || em, atualizadoEm: dados.atualizadoEm || em, excluidoEm: null };
          de = Math.min(de, ms(x.atualizadoEm));
          ate = Math.max(ate, ms(x.atualizadoEm));
          antes(x);
          lista.push(x);
          n++;
        }
      };
      let ordemCat = Object.values(e.categorias).reduce((m, c) => Math.max(m, Number.isFinite(c.ordem) ? c.ordem + 1 : 0), Object.keys(e.categorias).length);
      for (const nome of Object.keys(categorias)) {
        if (PROIBIDAS.has(nome) || u.tem(e.categorias, nome)) continue;
        e.categorias[nome] = { cor: App.CORES.includes(categorias[nome]) ? categorias[nome] : 'gray', subs: [], ordem: ordemCat++ };
        criadas.push(nome);
      }
      let ordem = e.janelas.reduce((m, x) => Math.max(m, x.ordem || 0), 0);
      juntar(e.janelas, janelas, j => { j.ordem = ++ordem; });
      ordem = e.projetos.reduce((m, x) => Math.max(m, x.ordem || 0), 0);
      juntar(e.projetos, projetos, p => { p.ordem = ++ordem; normalizarProjeto(p); });
      ordem = e.pastas.reduce((m, x) => Math.max(m, x.ordem || 0), 0);
      juntar(e.pastas, pastas, p => { p.ordem = ++ordem; normalizarSolta('pasta', p, ordem); });
      juntar(e.notas, notas, x => normalizarSolta('nota', x));
      const naColuna = new Map(), naLista = new Map(), somar = (m, k, v) => m.set(k, Math.max(m.get(k) || 0, v || 0));
      for (const x of e.itens) { somar(naColuna, x.janelaId + '|' + x.coluna, x.ordem); somar(naLista, x.janelaId, x.ordemLista); }
      juntar(e.itens, itens, it => {
        normalizarItem(it);
        const c = it.janelaId + '|' + it.coluna;
        it.ordem = (naColuna.get(c) || 0) + 1; naColuna.set(c, it.ordem);
        it.ordemLista = (naLista.get(it.janelaId) || 0) + 1; naLista.set(it.janelaId, it.ordemLista);
      });
      separarGastos(e);
      App.salvar();
      return { em: new Date(de).toISOString(), ate: new Date(ate).toISOString(), n, categorias: criadas };
    },
    alvos(lote) {
      const de = ms(lote && lote.em), ate = ms(lote && lote.ate), r = {};
      const doLote = (x, letra) => !!de && x.id.startsWith(`i${letra}-`) && ms(x.atualizadoEm) >= de && ms(x.atualizadoEm) <= ate;
      for (const [c, letra] of NO_LOTE) r[c] = new Set(App.estado[c].filter(x => doLote(x, letra)).map(x => x.id));
      const ficam = App.estado.itens.filter(x => !r.itens.has(x.id));
      for (const x of ficam) { r.projetos.delete(x.projetoId); r.janelas.delete(x.janelaId); }
      for (const x of App.estado.notas) if (!r.notas.has(x.id)) r.pastas.delete(x.pastaId);
      return r;
    },
    desfazer(lote) {
      const e = App.estado, alvos = App.lote.alvos(lote);
      let n = 0;
      for (const [c] of NO_LOTE) { n += alvos[c].size; e[c] = e[c].filter(x => !alvos[c].has(x.id)); }
      for (const nome of Array.isArray(lote.categorias) ? lote.categorias : []) if (u.tem(e.categorias, nome) && !e.itens.some(x => x.categoria === nome)) delete e.categorias[nome];
      App.salvar();
      return { n, mantidos: Math.max(0, (lote.n || 0) - n) };
    }
  };

  App.projetos = {
    criar(dados = {}) {
      const p = { ...dados, id: dados.id || u.id('p'), nome: String(dados.nome || '').trim(), criadoEm: u.agora(), atualizadoEm: u.agora(), excluidoEm: null };
      normalizarProjeto(p);
      if (dados.ordem == null) p.ordem = proximaOrdem(App.estado.projetos, x => x.coluna === p.coluna);
      App.estado.projetos.push(p);
      App.salvar();
      return p;
    },
    atualizar: (id, patch) => App.projetos.atualizarLote([{ id, patch }])[0] || null,
    atualizarLote(lista) {
      const feitos = [];
      for (const { id, patch } of lista) {
        const p = achar(App.estado.projetos, id);
        if (!p) continue;
        Object.assign(p, patch);
        if ('link' in patch) p.link = linkSeguro(p.link);
        if ('local' in patch && u.localInvalido(p.local)) p.local = '';
        toque(p);
        feitos.push(p);
      }
      if (feitos.length) App.salvar();
      return feitos;
    },
    mover(id, colunaId, ordem) {
      const p = achar(App.estado.projetos, id);
      if (!p) return null;
      return App.projetos.atualizar(id, { coluna: colunaId,
        ordem: ordem != null ? ordem : proximaOrdem(App.estado.projetos, x => x.coluna === colunaId && x !== p) });
    },
    excluir(id, opc = {}) {
      const p = achar(App.estado.projetos, id);
      if (!p || p.excluidoEm) return;
      p.excluidoEm = u.agora();
      toque(p);
      App.salvar();
      if (opc.silencioso) return;
      App.toastDesfazer(App.t('Projeto “{titulo}” excluído', { titulo: u.curto(p.nome) }), () => { App.projetos.restaurar(id); App.realcar(id, { rolar: false }); });
    },
    restaurar(id) {
      const p = achar(App.estado.projetos, id);
      if (!p) return;
      p.excluidoEm = null;
      toque(p);
      App.salvar();
    },
    andamento() {
      const j = App.janela('projetos');
      let cols = j ? j.colunas.filter(c => c.id === 'andamento' || u.norm(c.nome).includes('andamento')) : [];
      if (!cols.length && j) cols = j.colunas.filter(c => !c.concluida);
      const ids = new Set(cols.map(c => c.id));
      return App.ativos(App.estado.projetos).filter(p => ids.has(p.coluna)).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
    },
    ligadas: p => App.itens.tarefas().filter(i => i.projetoId === p.id),
    progresso(p) {
      const lig = App.projetos.ligadas(p);
      const base = lig.length ? { lista: lig, fonte: 'tarefas' } : (p.etapas || []).length ? { lista: p.etapas, fonte: 'etapas' } : null;
      if (!base) return { feitas: 0, total: 0, pct: 0, fonte: null };
      const feitas = base.lista.filter(x => x.feito).length;
      return { feitas, total: base.lista.length, pct: Math.round(feitas / base.lista.length * 100), fonte: base.fonte };
    }
  };

  const MODULOS = ['calendario', 'gastos', 'projetos', 'notas', 'quadros', 'habitos', 'vault'];
  const campoModulo = id => 'mod' + id[0].toUpperCase() + id.slice(1);
  const ligado = id => !App.estado || App.estado.prefs[campoModulo(id)] !== false;
  App.modulos = {
    lista: MODULOS, ligado,
    naTela: () => (App.rota ? moduloDe(App.rota) : ''),
    assinatura: () => MODULOS.map(id => +ligado(id)).join(''),
    definir(id, on) {
      if (!MODULOS.includes(id)) return;
      App.estado.prefs[campoModulo(id)] = !!on;
      if (id === 'vault' && !on && App.vault) App.vault.travar();
      App.salvar();
    }
  };
  u.oculto = i => u.ehCompromisso(i) && !ligado('calendario');
  const janelasAtivas = () => App.estado.janelas.filter(j => !j.excluidoEm && (j.id !== 'projetos' || ligado('projetos'))).sort((a, b) => a.ordem - b.ordem);
  App.janelas = Object.assign(janelasAtivas, {
    fixa: id => Object.hasOwn(FIXAS, id),
    criar(dados = {}) {
      const j = { id: u.id('j'), nome: String(dados.nome || 'Nova janela').trim(), tipo: 'custom', icone: iconeValido(dados.icone) ? dados.icone : 'janela', cor: dados.cor || 'blue', kanbanAtivo: dados.kanbanAtivo !== false,
        ordem: App.estado.janelas.reduce((m, x) => Math.max(m, x.ordem || 0), 0) + 1, visao: 'lista',
        colunas: dados.colunas && dados.colunas.length ? dados.colunas : colunasTarefas(), atualizadoEm: u.agora(), excluidoEm: null };
      App.estado.janelas.push(j);
      App.salvar();
      return j;
    },
    atualizar(id, patch) {
      const j = App.janela(id);
      if (!j) return null;
      const antes = new Map(j.colunas.map(c => [c.id, !!c.concluida]));
      Object.assign(j, patch);
      if (patch.colunas) {
        const ids = new Set(j.colunas.map(c => c.id));
        if (j.tipo !== 'projetos') {
          const mudou = new Set(j.colunas.filter(c => antes.has(c.id) && antes.get(c.id) !== !!c.concluida).map(c => c.id));
          if (mudou.size) App.estado.itens.filter(i => i.janelaId === id && u.ehTarefa(i) && mudou.has(i.coluna)).forEach(i => { reconciliar(i, 'coluna'); toque(i); });
        }
        if (j.tipo === 'projetos') {
          App.estado.projetos.filter(p => !ids.has(p.coluna)).forEach(p => { p.coluna = colunaAberta(j).id; toque(p); });
        } else {
          App.estado.itens.filter(i => i.janelaId === id && u.ehTarefa(i) && !ids.has(i.coluna)).forEach(i => { i.coluna = null; reconciliar(i, 'feito'); toque(i); });
        }
      }
      toque(j);
      App.salvar();
      return j;
    },
    excluir(id) {
      const j = App.janela(id);
      if (!j || Object.hasOwn(FIXAS, id) || j.excluidoEm) return false;
      const ts = j.excluidoEm = u.agora();
      toque(j);
      App.estado.itens.filter(i => i.janelaId === id && !i.excluidoEm).forEach(i => { i.excluidoEm = ts; toque(i); });
      App.salvar();
      if (App.rota && App.rota.params && App.rota.params.janelaId === id) App.ir('/inicio');
      App.toastDesfazer(App.t('Janela excluída'), () => App.janelas.restaurar(id));
      return true;
    },
    restaurar(id) {
      const j = App.janela(id);
      if (!j || !j.excluidoEm) return;
      App.estado.itens.filter(i => i.janelaId === id && i.excluidoEm === j.excluidoEm).forEach(i => { i.excluidoEm = null; toque(i); });
      j.excluidoEm = null;
      toque(j);
      App.salvar();
    }
  });

  const CORES_CAT = ['indigo', 'yellow', 'teal', 'pink', 'green', 'purple', 'orange', 'blue'];
  const nomeLimpo = nome => { const n = String(nome ?? '').trim().slice(0, 60); return PROIBIDAS.has(n) ? '' : n; };
  const igualA = (nome, menos) => Object.keys(App.estado.categorias).find(n => n !== menos && u.norm(n) === u.norm(nome));
  const emOrdem = lista => lista.map(([n, c], i) => [n, c, Number.isFinite(c.ordem) ? c.ordem : i]).sort((a, b) => a[2] - b[2]).map(x => x[0]);
  const daTarefa = () => Object.entries(App.estado.categorias).filter(([, c]) => !c.semTarefa);
  const proximaDe = lista => lista.reduce((m, c) => Number.isFinite(c.ordem) ? Math.max(m, c.ordem + 1) : m, lista.length);
  const moverPalavras = (de, para) => {
    const palavras = App.estado.prefs.gastoPalavras;
    if (!palavras) return;
    for (const k of Object.keys(palavras)) if (palavras[k] === de) { if (para) palavras[k] = para; else delete palavras[k]; }
  };
  const fotoCategorias = () => ({ categorias: clone(App.estado.categorias), itens: App.estado.itens.map(i => [i.id, i.categoria, i.subcategoria]), limites: Object.entries(App.estado.prefs).filter(([k]) => k.startsWith(PRE_LIMITE)) });
  App.categorias = {
    garantir(nome, sub) {
      nome = nomeLimpo(nome);
      if (!nome) return '';
      const cats = App.estado.categorias, ks = Object.keys(cats);
      if (!u.tem(cats, nome)) {
        const igual = igualA(nome);
        if (igual) nome = igual;
        else cats[nome] = { cor: CORES_CAT[ks.length % CORES_CAT.length], subs: [], ordem: proximaDe(Object.values(cats)) };
      }
      delete cats[nome].semTarefa;
      sub = String(sub ?? '').trim();
      if (sub && !cats[nome].subs.includes(sub)) cats[nome].subs.push(sub);
      return nome;
    },
    nomes() { return emOrdem(daTarefa()); },
    criar(nome, dados = {}) {
      nome = nomeLimpo(nome);
      const cats = App.estado.categorias;
      if (!nome) return '';
      const ja = igualA(nome);
      if (ja && !cats[ja].semTarefa) return '';
      if (ja) nome = ja;
      const c = { ...(ja ? cats[ja] : {}), cor: u.hex(dados.cor) || CORES_CAT[Object.keys(cats).length % CORES_CAT.length], subs: ja ? cats[ja].subs : [], ordem: proximaDe(daTarefa().map(x => x[1])) };
      delete c.semTarefa;
      if (iconeValido(dados.icone)) c.icone = dados.icone; else delete c.icone;
      cats[nome] = c;
      App.salvar();
      return nome;
    },
    atualizar(nome, patch) {
      const c = u.tem(App.estado.categorias, nome) && App.estado.categorias[nome];
      if (!c) return false;
      if (patch.cor !== undefined) c.cor = App.CORES.includes(patch.cor) ? patch.cor : (u.hex(patch.cor) || c.cor);
      if (patch.icone !== undefined) { if (iconeValido(patch.icone)) c.icone = patch.icone; else delete c.icone; }
      App.salvar();
      return true;
    },
    renomear(nome, novo) {
      novo = nomeLimpo(novo);
      const cats = App.estado.categorias;
      if (!u.tem(cats, nome) || !novo) return false;
      if (novo === nome) return true;
      const ja = igualA(novo, nome);
      if (ja && !cats[ja].semTarefa) return false;
      const ordem = App.categorias.nomes(), antiga = cats[nome], destino = ja || novo;
      const c = { ...antiga };
      delete c.gasto;
      delete c.semTarefa;
      if (ja) c.gasto = cats[ja].gasto;
      cats[destino] = c;
      if (antiga.gasto) antiga.semTarefa = true; else delete cats[nome];
      ordem.forEach((n, i) => { cats[n === nome ? destino : n].ordem = i; });
      App.estado.itens.forEach(i => { if (i.categoria === nome && !u.ehGasto(i)) { i.categoria = destino; toque(i); } });
      App.salvar();
      return true;
    },
    uso(nome) { return App.itens.tarefas().filter(i => i.categoria === nome).length; },
    usoCompromissos(nome) { return App.itens.compromissos().filter(i => i.categoria === nome).length; },
    remover(nome) {
      if (!u.tem(App.estado.categorias, nome)) return 0;
      let n = 0;
      App.estado.itens.forEach(i => { if (i.categoria === nome && !u.ehGasto(i)) { i.categoria = ''; i.subcategoria = ''; toque(i); if (!i.excluidoEm) n++; } });
      const c = App.estado.categorias[nome];
      if (c.gasto) c.semTarefa = true; else delete App.estado.categorias[nome];
      App.categorias.nomes().forEach((m, i) => { App.estado.categorias[m].ordem = i; });
      App.salvar();
      return n;
    },
    mover(nome, para) {
      const lista = App.categorias.nomes(), de = lista.indexOf(nome);
      if (de < 0) return false;
      lista.splice(de, 1);
      lista.splice(Math.max(0, Math.min(lista.length, para)), 0, nome);
      lista.forEach((n, i) => { App.estado.categorias[n].ordem = i; });
      App.salvar();
      return true;
    },
    padraoNoIdioma() {
      const e = App.estado, pt = categoriasPadrao('pt'), nomes = Object.keys(e.categorias);
      if (App.idioma() !== 'en' || objeto(e.perfil.aceite) || u.tem(e.selos || {}, 'categorias') || e.itens.length) return false;
      if (nomes.length !== Object.keys(pt).length || nomes.some(n => !u.tem(pt, n) || e.categorias[n].gasto || e.categorias[n].cor !== pt[n].cor)) return false;
      e.categorias = categoriasPadrao('en');
      App.salvar();
      App.salvarAgora();
      return true;
    },
    resumoPadrao() {
      const padrao = new Set(Object.keys(padraoDaqui()));
      const sai = daTarefa().filter(([n]) => !padrao.has(n));
      const semCasa = App.ativos(App.estado.itens).filter(i => i.categoria && !padrao.has(i.categoria));
      return { categorias: sai.length, tarefas: semCasa.filter(u.ehTarefa).length, compromissos: semCasa.filter(u.ehCompromisso).length };
    },
    redefinirPadrao() {
      const foto = fotoCategorias(), velhas = App.estado.categorias;
      const padrao = padraoDaqui();
      const nomes = new Set(Object.keys(padrao));
      for (const [nome, c] of Object.entries(velhas)) {
        if (!c.gasto) continue;
        if (u.tem(padrao, nome)) padrao[nome].gasto = c.gasto;
        else padrao[nome] = { cor: c.gasto.cor, subs: [], semTarefa: true, gasto: c.gasto };
      }
      App.estado.categorias = padrao;
      App.estado.itens.forEach(i => {
        if (u.ehGasto(i)) return;
        const cat = nomes.has(i.categoria) ? i.categoria : '';
        if (cat !== i.categoria || (i.subcategoria || '') !== '') { i.categoria = cat; i.subcategoria = ''; toque(i); }
      });
      App.salvar();
      return foto;
    },
    foto: fotoCategorias,
    restaurar(foto) {
      if (!foto) return;
      App.estado.categorias = clone(foto.categorias);
      for (const k of Object.keys(App.estado.prefs)) if (k.startsWith(PRE_LIMITE)) delete App.estado.prefs[k];
      Object.assign(App.estado.prefs, Object.fromEntries(foto.limites || []));
      const por = new Map(foto.itens.map(x => [x[0], x]));
      App.estado.itens.forEach(i => {
        const x = por.get(i.id);
        if (x && (i.categoria !== x[1] || i.subcategoria !== x[2])) { i.categoria = x[1]; i.subcategoria = x[2]; toque(i); }
      });
      App.salvar();
    }
  };

  const GASTO_SUGERIDAS = [['Mercado', 'green', 'carrinho'], ['Alimentação', 'orange', 'gastos'], ['Contas fixas', 'yellow', 'raio'], ['Assinaturas', 'indigo', 'cal'], ['Transporte', 'blue', 'carro'],
    ['Casa', 'purple', 'casa'], ['Saúde', 'red', 'saude'], ['Educação', 'teal', 'livro'], ['Compras', 'graphite', 'tag'], ['Lazer', 'pink', 'estrela']];
  const gravadas = () => Object.entries(App.estado.categorias).filter(([, c]) => c.gasto);
  const virtuais = () => !App.estado.prefs.catGasto && !gravadas().length;
  function ladosGasto() {
    if (virtuais()) return GASTO_SUGERIDAS.map(([nome, cor, icone], ordem) => [nomeNoIdioma(nome), { cor, subs: [], ordem, ...(icone ? { icone } : {}) }]);
    return gravadas().map(([nome, c]) => [nome, c.gasto]);
  }
  function fixarSugeridas() {
    if (!virtuais()) return;
    const cats = App.estado.categorias;
    for (const [nome, lado] of ladosGasto()) {
      if (u.tem(cats, nome)) cats[nome].gasto = lado;
      else cats[nome] = { cor: lado.cor, subs: [], semTarefa: true, gasto: lado };
    }
  }
  const ordenarGastos = nomes => nomes.forEach((n, i) => { App.estado.categorias[n].gasto.ordem = i; });
  const ladoDe = nome => u.tem(App.estado.categorias, nome) ? App.estado.categorias[nome].gasto : undefined;
  const limiteDe = nome => valorGasto(App.estado.prefs[PRE_LIMITE + nome]) || null;
  const gravarLimite = (nome, v) => { if (valorGasto(v)) App.estado.prefs[PRE_LIMITE + nome] = valorGasto(v); else delete App.estado.prefs[PRE_LIMITE + nome]; };
  App.categoriasGasto = {
    mapa() {
      const lados = ladosGasto(), por = new Map(lados);
      return Object.fromEntries(emOrdem(lados).map(n => [n, limiteDe(n) ? { ...por.get(n), limite: limiteDe(n) } : por.get(n)]));
    },
    nomes() { return emOrdem(ladosGasto()); },
    cor(nome) {
      const c = u.tem(App.estado.categorias, nome) ? App.estado.categorias[nome] : null;
      if (c) return (c.gasto || c).cor;
      const s = GASTO_SUGERIDAS.find(x => x[0] === nome || nomeNoIdioma(x[0], 'en') === nome);
      return s ? s[1] : 'gray';
    },
    garantir(nome, sub) {
      nome = nomeLimpo(nome);
      if (!nome) return '';
      fixarSugeridas();
      const cats = App.estado.categorias;
      if (!u.tem(cats, nome)) nome = igualA(nome) || nome;
      if (!u.tem(cats, nome)) {
        const cor = CORES_CAT[gravadas().length % CORES_CAT.length];
        cats[nome] = { cor, subs: [], semTarefa: true, gasto: { cor, subs: [], ordem: proximaDe(gravadas().map(x => x[1].gasto)) } };
      } else if (!cats[nome].gasto) cats[nome].gasto = { ...ladoGasto(cats[nome]), ordem: proximaDe(gravadas().map(x => x[1].gasto)) };
      sub = String(sub ?? '').trim();
      if (sub && !cats[nome].gasto.subs.includes(sub)) cats[nome].gasto.subs.push(sub);
      return nome;
    },
    restaurarPadrao() {
      const tem = new Set(App.categoriasGasto.nomes().map(u.norm));
      const faltam = GASTO_SUGERIDAS.filter(([nome]) => !tem.has(u.norm(nome)) && !tem.has(u.norm(nomeNoIdioma(nome, 'en'))));
      for (const [nome, cor, icone] of faltam) App.categoriasGasto.criar(nomeNoIdioma(nome), { cor, icone });
      return faltam.length;
    },
    criar(nome, dados = {}) {
      nome = nomeLimpo(nome);
      if (!nome) return '';
      const ja = App.categoriasGasto.nomes().find(n => u.norm(n) === u.norm(nome));
      if (ja) return '';
      nome = App.categoriasGasto.garantir(nome);
      App.categoriasGasto.atualizar(nome, { cor: dados.cor, icone: dados.icone });
      return nome;
    },
    atualizar(nome, patch) {
      fixarSugeridas();
      const g = ladoDe(nome);
      if (!g) return false;
      if (patch.cor !== undefined) g.cor = App.CORES.includes(patch.cor) ? patch.cor : (u.hex(patch.cor) || g.cor);
      if (patch.icone !== undefined) { if (iconeValido(patch.icone)) g.icone = patch.icone; else delete g.icone; }
      if (patch.limite !== undefined) gravarLimite(nome, patch.limite);
      const c = App.estado.categorias[nome];
      if (c.semTarefa) { c.cor = g.cor; if (g.icone) c.icone = g.icone; else delete c.icone; }
      App.salvar();
      return true;
    },
    renomear(nome, novo) {
      novo = nomeLimpo(novo);
      if (!novo) return false;
      if (novo === nome) return true;
      fixarSugeridas();
      const cats = App.estado.categorias, g = ladoDe(nome);
      if (!g) return false;
      const ja = igualA(novo, nome);
      if (ja && cats[ja].gasto) return false;
      const ordem = App.categoriasGasto.nomes(), antiga = cats[nome], destino = ja || novo;
      if (ja) cats[ja].gasto = g;
      else cats[destino] = { cor: g.cor, subs: [], semTarefa: true, gasto: g, ...(g.icone ? { icone: g.icone } : {}) };
      if (antiga.semTarefa) delete cats[nome]; else delete antiga.gasto;
      ordenarGastos(ordem.map(n => n === nome ? destino : n));
      App.estado.itens.forEach(i => { if (i.categoria === nome && u.ehGasto(i)) { i.categoria = destino; toque(i); } });
      moverPalavras(nome, destino);
      gravarLimite(destino, limiteDe(nome));
      gravarLimite(nome, null);
      App.estado.prefs.catGasto = true;
      App.salvar();
      return true;
    },
    uso(nome) { return App.ativos(App.estado.itens).filter(i => u.ehGasto(i) && i.categoria === nome).length; },
    situacao(nome, mes) {
      const mapa = App.categoriasGasto.mapa();
      const limite = nome && u.tem(mapa, nome) ? mapa[nome].limite : null;
      if (!limite) return null;
      const centavos = App.ativos(App.estado.itens).reduce((s, i) => i.categoria === nome && i.pago && (u.diaPago(i) || '').slice(0, 7) === mes
        ? s + Math.round((i.valorPago ?? i.valorMax ?? i.valorMin ?? 0) * 100) : s, 0);
      const teto = Math.round(limite * 100);
      const estado = centavos > teto ? 'acima' : centavos === teto ? 'atingido' : centavos * 100 >= teto * (App.estado.prefs.gastoAlertaPct || 80) ? 'perto' : 'dentro';
      return { limite, gasto: centavos / 100, sobra: Math.abs(teto - centavos) / 100, estado };
    },
    remover(nome) {
      fixarSugeridas();
      if (!ladoDe(nome)) return 0;
      let n = 0;
      App.estado.itens.forEach(i => { if (i.categoria === nome && u.ehGasto(i)) { i.categoria = ''; i.subcategoria = ''; toque(i); if (!i.excluidoEm) n++; } });
      const c = App.estado.categorias[nome];
      if (c.semTarefa) delete App.estado.categorias[nome]; else delete c.gasto;
      moverPalavras(nome, '');
      gravarLimite(nome, null);
      ordenarGastos(App.categoriasGasto.nomes().filter(x => ladoDe(x)));
      App.estado.prefs.catGasto = true;
      App.salvar();
      return n;
    },
    mover(nome, para) {
      fixarSugeridas();
      const lista = App.categoriasGasto.nomes(), de = lista.indexOf(nome);
      if (de < 0) return false;
      lista.splice(de, 1);
      lista.splice(Math.max(0, Math.min(lista.length, para)), 0, nome);
      ordenarGastos(lista);
      App.salvar();
      return true;
    }
  };

  const backup = () => {
    descarregar();
    if (!chaveBackup) return true;
    const txt = JSON.stringify(App.estado);
    let antiga = null;
    try {
      try { localStorage.setItem(chaveBackup, txt); } catch (cheio) {
        antiga = localStorage.getItem(chaveBackup);
        if (antiga === null) throw cheio;
        localStorage.removeItem(chaveBackup);
        localStorage.setItem(chaveBackup, txt);
      }
      try { localStorage.setItem(`${chaveBackup}:em`, JSON.stringify(u.agora())); } catch (semData) { localStorage.removeItem(`${chaveBackup}:em`); }
      return true;
    } catch (err) {
      if (antiga !== null) { try { if (localStorage.getItem(chaveBackup) === null) localStorage.setItem(chaveBackup, antiga); } catch (e2) { App.avisarArmazenamento(); } }
      return false;
    }
  };
  App.backup = backup;
  const trocarEstado = novo => {
    const guardou = bloqueada ? true : backup();
    bloqueada = false;
    if (!novo.perfil) novo.perfil = clone(App.estado.perfil);
    if (!novo.prefs) novo.prefs = clone(App.estado.prefs);
    if (!novo.vault) novo.vault = App.estado.vault || null;
    for (const c of Object.values(SOLTAS)) if (!novo[c]) novo[c] = App.estado[c];
    novo.perfil = { ...novo.perfil };
    if (App.estado.perfil.aceite) novo.perfil.aceite = clone(App.estado.perfil.aceite); else delete novo.perfil.aceite;
    novo.prefs = { ...novo.prefs };
    if (App.estado.prefs.tourVisto) novo.prefs.tourVisto = true;
    for (const k of ['gcal', 'vaultMinutos']) if (u.tem(App.estado.prefs, k)) novo.prefs[k] = clone(App.estado.prefs[k]); else delete novo.prefs[k];
    if (App.estado.prefs.novidadesVista) novo.prefs.novidadesVista = App.estado.prefs.novidadesVista;
    if (novo.prefs.abasFixas === undefined && App.estado.prefs.abasFixas !== undefined) novo.prefs.abasFixas = App.estado.prefs.abasFixas;
    if (COM_CONTA) novo.selos = App.estado.selos || {};
    if (App.estado.bases) novo.bases = App.estado.bases; else delete novo.bases;
    App.estado = prepararEstado(novo);
    importando = rastreando;
    try { App.salvar(); App.salvarAgora(); } finally { importando = false; }
    if (App.rota) rotear();
    return guardou;
  };
  App.exportar = () => { const o = clone(App.estado); delete o.selos; delete o.bases; delete o.quadrosSelo; return o; };

  const resumir = novo => {
    const e = App.estado;
    const por = (atuais, vindos, conta) => {
      const ids = new Set(vindos.map(x => x.id).filter(Boolean)), meus = new Set(atuais.map(x => x.id));
      return { apaga: atuais.filter(x => conta(x) && !ids.has(x.id)).length, mantem: atuais.filter(x => ids.has(x.id)).length, novos: vindos.filter(x => !x.id || !meus.has(x.id)).length };
    };
    const notas = v => (v && Array.isArray(v.entradas) ? v.entradas : []);
    const vault = novo.vault ? por(notas(e.vault), notas(novo.vault), x => !x.excluidoEm) : { apaga: 0, mantem: 0, novos: 0 };
    const trocaVault = !!(novo.vault && e.vault && novo.vault.salt !== e.vault.salt);
    if (trocaVault) Object.assign(vault, { apaga: notas(e.vault).filter(x => !x.excluidoEm).length, mantem: 0, novos: notas(novo.vault).length });
    return {
      itens: por(e.itens, novo.itens, x => !x.excluidoEm),
      projetos: por(e.projetos, novo.projetos, x => !x.excluidoEm),
      janelas: por(e.janelas.filter(j => !fixaDe(j.id)), novo.janelas.filter(j => !fixaDe(j.id)), x => !x.excluidoEm),
      ...Object.fromEntries(Object.values(SOLTAS).map(c => {
        const contados = l => (c === 'habitos' ? l.filter(u.ehHabito) : c === 'quadros' ? l.filter(u.ehQuadro) : l);
        return [c, novo[c] ? por(contados(e[c]), contados(novo[c]), x => !x.excluidoEm) : { apaga: 0, mantem: 0, novos: 0 }];
      })),
      cartoes: novo.quadros ? por(e.quadros.filter(x => !u.ehQuadro(x)), novo.quadros.filter(x => !u.ehQuadro(x)), x => !x.excluidoEm) : { apaga: 0, mantem: 0, novos: 0 },
      semNotas: !novo.notas && App.ativos(e.notas).length > 0,
      vault,
      trocaVault
    };
  };
  App.prepararImportacao = obj => {
    try {
      let novo = null, descartados = 0;
      if (obj && obj.versao === 3 && Array.isArray(obj.itens)) {
        novo = limparEstado(obj);
        const contar = o => Object.values(COLECOES).reduce((s, c) => s + (Array.isArray(o[c]) ? o[c].length : 0), 0);
        descartados = Math.max(0, contar(obj) - contar(novo));
        if (obj.vault && !novo.vault) descartados++;
        else if (novo.vault && Array.isArray(obj.vault.entradas)) descartados += Math.max(0, obj.vault.entradas.length - novo.vault.entradas.length);
      } else if (obj && Array.isArray(obj.tarefas) && obj.categorias && typeof obj.categorias === 'object') {
        novo = deV2(limparV2(obj));
        descartados = Math.max(0, obj.tarefas.length + (Array.isArray(obj.projetos) ? obj.projetos.length : 0) - novo.itens.length - novo.projetos.length);
      }
      if (novo) return { ok: true, novo, resumo: { ...resumir(novo), descartados } };
    } catch (err) {}
    return { ok: false, erro: App.t('Arquivo inválido.') };
  };
  App.aplicarImportacao = pronto => {
    const agora = resumir(pronto.novo), visto = pronto.resumo || {};
    if ([...Object.values(COLECOES), 'cartoes', 'vault'].some(k => JSON.stringify(agora[k]) !== JSON.stringify(visto[k]))) {
      pronto.resumo = { ...agora, descartados: visto.descartados || 0 };
      return { ok: false };
    }
    return { ok: true, copia: trocarEstado(pronto.novo) };
  };
  App.copiaAnterior = () => {
    const c = chaveBackup && lido(chaveBackup);
    if (!c || c.versao !== 3 || !Array.isArray(c.itens)) return null;
    const em = lido(`${chaveBackup}:em`);
    return { dados: c, em: typeof em === 'string' ? em : null };
  };
  App.restaurarExemplo = () => { if (!COM_CONTA) trocarEstado(deV2(globais())); };

  const toasts = [];
  const TOAST_MAX = 3;
  let elToast = null;
  const caixaToast = () => (elToast = elToast || document.getElementById('toast'));
  const casaToast = document.body;
  const abrirCaixa = subir => {
    const el = caixaToast();
    if (!el || typeof el.showPopover !== 'function') return;
    const dono = [...document.querySelectorAll('dialog[open]:not(.saindo)')].filter(d => d.matches(':modal')).pop() || casaToast;
    try {
      if (el.parentElement !== dono) dono.append(el);
      const aberta = el.matches(':popover-open');
      if (aberta && !subir) return;
      if (aberta) el.hidePopover();
      el.showPopover();
    } catch (err) {}
  };
  App.toastAcima = () => { if (toasts.length) abrirCaixa(true); };
  document.addEventListener('close', e => {
    const el = caixaToast();
    if (!el || !e.target.contains(el)) return;
    casaToast.append(el);
    if (toasts.length) abrirCaixa(true);
  }, true);
  const moverToasts = fn => { const el = caixaToast(); if (App.mov && el) App.mov.assentar(el, '.toast', fn); else fn(); };
  const tirarToast = (t, ja) => {
    const i = toasts.indexOf(t);
    if (i < 0) return;
    toasts.splice(i, 1);
    clearTimeout(t.timer);
    const fim = () => {
      if (!t.el.isConnected) return;
      moverToasts(() => t.el.remove());
      const el = caixaToast();
      if (el && !toasts.length) el.classList.remove('on');
    };
    if (ja || u.reduzMovimento()) { fim(); return; }
    t.el.classList.add('sai');
    t.el.addEventListener('animationend', fim, { once: true });
    setTimeout(fim, 400);
  };
  const armarToast = (t, ms) => { clearTimeout(t.timer); t.fim = Date.now() + ms; t.timer = setTimeout(() => tirarToast(t), ms); };
  const pausarToast = t => { if (!t.timer) return; clearTimeout(t.timer); t.timer = 0; t.resta = Math.max(0, t.fim - Date.now()); };
  const seguirToast = t => { if (t.timer || !toasts.includes(t) || t.el.matches(':hover, :focus-within')) return; armarToast(t, Math.max(t.resta, 2000)); };
  const usarAcaoToast = t => { tirarToast(t, true); t.acao.fn(); };
  function deslizarToast(t) {
    const { el } = t;
    let arr = null;
    const soltar = ev => {
      if (!arr || ev.pointerId !== arr.id) return;
      const { dx, vx, vai } = arr;
      arr = null;
      if (!vai) { seguirToast(t); return; }
      el.classList.remove('desliza');
      if (ev.type === 'pointerup' && (Math.abs(dx) >= 80 || (Math.abs(vx) > .5 && Math.abs(dx) > 24))) {
        if (u.reduzMovimento()) { tirarToast(t, true); return; }
        el.style.transform = `translateX(${dx < 0 ? -110 : 110}%)`;
        el.style.opacity = '0';
        setTimeout(() => tirarToast(t, true), tempoToken('--dur-saida'));
        return;
      }
      el.style.transform = el.style.opacity = '';
      armarToast(t, Math.max(t.resta, 2000));
    };
    el.addEventListener('pointerdown', ev => {
      if (ev.pointerType === 'mouse' || !ev.isPrimary || ev.target.closest('button')) return;
      arr = { id: ev.pointerId, x0: ev.clientX, x: ev.clientX, t: ev.timeStamp, dx: 0, vx: 0, vai: false };
      pausarToast(t);
    });
    el.addEventListener('pointermove', ev => {
      if (!arr || ev.pointerId !== arr.id) return;
      arr.vx = (ev.clientX - arr.x) / Math.max(1, ev.timeStamp - arr.t);
      arr.x = ev.clientX; arr.t = ev.timeStamp; arr.dx = ev.clientX - arr.x0;
      if (!arr.vai) {
        if (Math.abs(arr.dx) < 8) return;
        arr.vai = true;
        el.classList.add('desliza');
        try { el.setPointerCapture(ev.pointerId); } catch (err) {}
      }
      el.style.transform = `translateX(${arr.dx}px)`;
      el.style.opacity = String(Math.max(.3, 1 - Math.abs(arr.dx) / 240));
    });
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
  }
  App.toastDesfazer = (msg, fn) => App.toast(msg, { acao: { rotulo: App.t('Desfazer'), fn } });
  App.toast = (msg, opc = {}) => {
    const caixa = caixaToast();
    if (!caixa) return;
    if (!caixa.isConnected) casaToast.append(caixa);
    const texto = String(msg);
    const base = Math.min(10000, 2500 + texto.length * 60);
    const ms = opc.acao ? Math.max(8000, opc.ms || base) : (opc.ms || base);
    const ultimo = toasts[toasts.length - 1];
    if (ultimo && !ultimo.acao && !opc.acao && ultimo.texto === texto) { armarToast(ultimo, ms); return; }
    const el = document.createElement('div');
    el.className = 'toast';
    const span = document.createElement('span');
    span.className = 'toast-txt';
    span.textContent = texto;
    el.append(span);
    const t = { el, texto, acao: opc.acao || null, rota: location.hash, timer: 0, resta: 0, fim: 0 };
    if (t.acao) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'toast-acao';
      b.textContent = t.acao.rotulo;
      b.addEventListener('click', () => usarAcaoToast(t));
      el.append(b);
    }
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'toast-x';
    x.setAttribute('aria-label', App.t('Fechar aviso'));
    x.title = App.t('Fechar aviso');
    x.innerHTML = u.icone('x');
    x.addEventListener('click', () => tirarToast(t));
    el.append(x);
    el.addEventListener('mouseenter', () => pausarToast(t));
    el.addEventListener('focusin', () => pausarToast(t));
    el.addEventListener('mouseleave', () => seguirToast(t));
    el.addEventListener('focusout', () => setTimeout(() => seguirToast(t), 0));
    deslizarToast(t);
    toasts.push(t);
    moverToasts(() => caixa.append(el));
    caixa.classList.add('on');
    while (toasts.length > TOAST_MAX) tirarToast(toasts[0], true);
    abrirCaixa(!!document.querySelector('dialog[open]'));
    armarToast(t, ms);
  };
  const realces = new WeakMap();
  App.realcar = (id, { rolar = true } = {}) => setTimeout(() => {
    const el = document.querySelector(`#view [data-id="${CSS.escape(id)}"]`);
    if (!el) return;
    clearTimeout(realces.get(el));
    el.classList.remove('realce-novo');
    void el.offsetWidth;
    el.classList.add('realce-novo');
    realces.set(el, setTimeout(() => el.classList.remove('realce-novo'), tempoToken('--dur-realce')));
    if (rolar) el.scrollIntoView({ block: u.movel() ? 'center' : 'nearest', behavior: u.reduzMovimento() ? 'auto' : 'smooth' });
  }, 0);
  const CAMPO_DE_TEXTO = 'textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file], [type=image])';
  u.editando = el => el instanceof Element && !!el.closest(CAMPO_DE_TEXTO);
  u.erroDeRede = e => navigator.onLine === false || !e || e.status === 0 || e.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|load failed|network request failed/i.test(e.message || '');
  u.NOTA_MAX = 200000;
  u.baixarJson = (nome, dados) => u.baixar(nome, new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
  u.baixar = (nome, blob) => {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nome });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  u.curto = (txt, max = 28) => { const t = String(txt || '').trim(); return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t; };
  u.saidaAnimada = dlg => {
    const fecharNativo = HTMLDialogElement.prototype.close;
    let timer = 0;
    dlg.fecharJa = v => {
      clearTimeout(timer);
      dlg.classList.remove('saindo');
      if (dlg.open) fecharNativo.call(dlg, v);
    };
    dlg.close = v => {
      if (!dlg.open || dlg.classList.contains('saindo')) return;
      if (u.reduzMovimento() || !dlg.isConnected) { dlg.fecharJa(v); return; }
      dlg.classList.add('saindo');
      const fim = e => { if (!e || e.target === dlg) { dlg.removeEventListener('animationend', fim); dlg.fecharJa(v); } };
      dlg.addEventListener('animationend', fim);
      timer = setTimeout(fim, 320);
    };
    return dlg;
  };
  const limparToasts = (...hashes) => toasts.slice().forEach(t => { if (!hashes.includes(t.rota)) tirarToast(t, true); });
  document.addEventListener('keydown', e => {
    if (!toasts.length || e.defaultPrevented || e.isComposing) return;
    const caixa = caixaToast();
    const dentro = !!caixa && caixa.contains(e.target);
    if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!dentro && (u.editando(e.target) || document.querySelector('dialog[open]') || (App.menu && App.menu.aberto()) || document.querySelector('[aria-haspopup][aria-expanded="true"]'))) return;
      e.preventDefault();
      tirarToast(toasts[toasts.length - 1]);
      if (dentro) { const v = document.getElementById('view'); if (v) v.focus({ preventScroll: true }); }
      return;
    }
    if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      if (u.editando(e.target) || document.querySelector('dialog[open]')) return;
      const t = toasts.slice().reverse().find(x => x.acao && !x.acao.semTecla);
      if (!t) return;
      e.preventDefault();
      usarAcaoToast(t);
    }
  });
  App.copiar = async txt => {
    try { await navigator.clipboard.writeText(txt); }
    catch (err) {
      const ta = Object.assign(document.createElement('textarea'), { value: txt });
      document.body.append(ta); ta.select();
      try { document.execCommand('copy'); } catch (e2) {}
      ta.remove();
    }
    App.toast(App.t('Copiado'));
  };

  const visoes = {};
  App.registrarVisao = (id, def) => { visoes[id] = def; };
  App.kanbanAtivo = j => !!j && j.kanbanAtivo !== false;
  App.rota = null;
  let redesenhando = false;

  App.lembrarVisao = v => {
    App.estado.prefs.visao = v === 'kanban' ? 'kanban' : 'lista';
    persistir();
  };
  App.visaoPara = () => {
    const p = App.estado.prefs;
    if (p.trocarLista === 'lista') return '';
    return p.visao === 'kanban' ? '/kanban' : '';
  };

  function rotaNotas(b, c, d) {
    const raiz = { visao: 'notas', params: {}, hash: '#/notas' };
    const viva = lista => { const x = achar(lista, c); return !!x && !x.excluidoEm; };
    const id = c && encodeURIComponent(c);
    if (!b) return raiz;
    if (b === 'pasta' && viva(App.estado.pastas)) return { visao: 'notas', params: { pastaId: c }, hash: `#/notas/pasta/${id}` };
    if (b === 'nota' && viva(App.estado.notas)) return { visao: 'nota', params: { notaId: c }, hash: `#/notas/nota/${id}` };
    if (b === 'nova' && d && TIPOS_LIGACAO.includes(c)) {
      const x = achar(c === 'item' ? App.estado.itens : App.estado.projetos, d);
      return x && !(c === 'item' && u.ehGasto(x)) ? { visao: 'nota', params: { ligar: { t: c, id: d } }, hash: `#/notas/nova/${c}/${encodeURIComponent(d)}` } : { visao: 'nota', params: {}, hash: '#/notas/nova', corrigir: true };
    }
    if (b === 'nova') return viva(App.estado.pastas) ? { visao: 'nota', params: { pastaId: c }, hash: `#/notas/nova/${id}` } : { visao: 'nota', params: {}, hash: '#/notas/nova', corrigir: !!c };
    return { ...raiz, corrigir: true, sumiu: b === 'pasta' ? 'Pasta não encontrada' : b === 'nota' ? 'Nota não encontrada' : null };
  }

  function rotaQuadros(b) {
    const q = b && App.quadros.achar(b);
    if (q && !q.excluidoEm) return { visao: 'quadro', params: { quadroId: q.id }, hash: '#/quadros/' + encodeURIComponent(q.id) };
    return { visao: 'quadros', params: {}, hash: '#/quadros', corrigir: !!b, sumiu: b ? 'Quadro não encontrado' : null };
  }

  const DESLIGADO = { calendario: 'Calendário desligado', gastos: 'Gastos desligado', projetos: 'Projetos desligado', notas: 'Notas desligadas', vault: 'Vault desligado', habitos: 'Hábitos desligados', quadros: 'Quadros desligados' };
  const moduloDe = r => {
    if (r.visao === 'calendario' || r.visao === 'dia') return 'calendario';
    if (r.visao === 'gastos' || r.visao === 'vault' || r.visao === 'habitos') return r.visao;
    if (r.visao === 'notas' || r.visao === 'nota') return 'notas';
    if (r.visao === 'quadros' || r.visao === 'quadro') return 'quadros';
    return r.params.janelaId === 'projetos' ? 'projetos' : '';
  };

  function resolver(hash) {
    let partes = null;
    try { partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); } catch (err) { return null; }
    const [a, b, c, d] = partes;
    const secao = !b && /^ajustes\?secao=(categorias|modulos|novidades)$/.exec(a);
    if (secao) return { visao: 'ajustes', params: { secao: secao[1] }, hash: '#/ajustes', corrigir: true };
    if (a === 'gastos?rapido' && !b) return { visao: 'gastos', params: {}, hash: '#/gastos', corrigir: true };
    if (!a || a === 'inicio') return { visao: 'inicio', params: {}, hash: '#/inicio' };
    if (a === 'janela') {
      const j = App.janela(b);
      if (!j || j.excluidoEm) return null;
      const params = { janela: j, janelaId: j.id };
      const id = encodeURIComponent(j.id);
      if (c === 'kanban' && App.kanbanAtivo(j)) return { visao: 'kanban', params, hash: `#/janela/${id}/kanban` };
      if (c === 'kanban') return { visao: j.tipo === 'projetos' ? 'projetos' : 'lista', params, hash: `#/janela/${id}`, corrigir: true };
      return { visao: j.tipo === 'projetos' ? 'projetos' : 'lista', params, hash: `#/janela/${id}` };
    }
    if (a === 'calendario' && b) return DATA_OK.test(b) ? { visao: 'dia', params: { dia: b }, hash: '#/calendario/' + b } : { visao: a, params: {}, hash: '#/calendario', corrigir: true };
    if (a === 'notas') return rotaNotas(b, c, d);
    if (a === 'quadros') return rotaQuadros(b);
    if (['lixeira', 'gastos', 'ajustes', 'vault', 'calendario', 'habitos'].includes(a)) return { visao: a, params: {}, hash: '#/' + a };
    return null;
  }

  let viaTeclado = false;
  document.addEventListener('keydown', () => { viaTeclado = true; }, true);
  document.addEventListener('pointerdown', () => { viaTeclado = false; }, true);
  const tempoToken = nome => { const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim(); return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000 || 0; };
  function entrarVisao(el, visao) {
    if (u.reduzMovimento() || visao === 'inicio' || typeof el.animate !== 'function') return;
    el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: tempoToken('--dur'), easing: getComputedStyle(document.documentElement).getPropertyValue('--ease').trim() || 'ease-out' });
  }
  function focarVisao(el) {
    const a = document.activeElement;
    if (!viaTeclado || document.querySelector('dialog[open]') || (a && a !== document.body && (el.contains(a) || u.editando(a)))) return;
    el.focus({ preventScroll: true });
  }

  function rotear() {
    const r = resolver(location.hash);
    const fora = r && moduloDe(r);
    if (fora && !App.modulos.ligado(fora)) {
      history.replaceState(null, '', '#/inicio');
      rotear();
      App.toast(App.t(DESLIGADO[fora]));
      return;
    }
    if (!r) {
      const janela = /^#\/?janela\//.test(location.hash);
      history.replaceState(null, '', '#/inicio');
      rotear();
      if (janela) App.toast(App.t('Janela não encontrada'));
      return;
    }
    const el = document.getElementById('view');
    if (r.corrigir) history.replaceState(null, '', r.hash);
    const trocou = !!App.rota && App.rota.hash !== r.hash && !redesenhando;
    if (trocou) limparToasts(r.hash, location.hash);
    if (trocou && !(r.visao === 'dia' && App.rota.visao === 'dia')) entrarVisao(el, r.visao);
    App.rota = r;
    const j = r.params.janela;
    if (j && !redesenhando) {
      const visao = r.visao === 'kanban' ? 'kanban' : j.tipo === 'projetos' ? 'grade' : 'lista';
      if (j.visao !== visao) { j.visao = visao; persistir(); }
    }
    el.innerHTML = '';
    const v = Object.hasOwn(visoes, r.visao) ? visoes[r.visao] : null;
    if (v) {
      try { v.render(el, r.params); } catch (err) {
        console.error(err);
        el.innerHTML = `<div class="em-breve"><h2>${u.esc(App.t('Não foi possível mostrar esta página'))}</h2><p>${u.esc(App.t('Algum dado dela está com problema. Volte ao Início ou recarregue a página.'))}</p><p class="subtitulo erro-detalhe">${u.esc(String((err && err.message) || err))}</p><p><a href="#/inicio">${u.esc(App.t('Ir para o Início'))}</a> · <button type="button" class="link" data-recarregar>${u.esc(App.t('Recarregar'))}</button></p></div>`;
        const rec = el.querySelector('[data-recarregar]');
        if (rec) rec.addEventListener('click', () => location.reload());
      }
    } else el.innerHTML = `<div class="em-breve"><h2>${u.esc(App.t('Página não encontrada'))}</h2></div>`;
    document.title = `${j ? u.nomeJanela(j) : v ? App.t(v.titulo) : App.t('AllNotes')} · ${App.t('AllNotes')}`;
    window.scrollTo(0, 0);
    if (trocou) focarVisao(el);
    App.emit('rota', { rota: r });
    if (r.sumiu) App.toast(App.t(r.sumiu));
    if (rastreando) persistir();
  }

  App.redesenhar = () => {
    if (!App.rota) return;
    const r = resolver(location.hash);
    if (!r || r.hash !== App.rota.hash || r.params.janela !== App.rota.params.janela) {
      const y = window.scrollY;
      redesenhando = true;
      try { rotear(); } finally { redesenhando = false; }
      window.scrollTo(0, y);
    }
    App.emit('mudou');
  };

  App.ir = rota => {
    const h = rota.charAt(0) === '#' ? rota : '#' + rota;
    if (location.hash === h) rotear();
    else location.hash = h;
  };
  App.iniciarRoteador = () => {
    window.addEventListener('hashchange', rotear);
    rotear();
  };
})();
