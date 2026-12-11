/* Núcleo do AllNotes v3: estado, migração, eventos, utilitários, CRUD, toast, roteador. */
(function () {
  'use strict';
  function agendaOk(x) { return typeof x === 'string' && x !== 'primary' && /^[A-Za-z0-9._@-]{1,256}$/.test(x) ? x : ''; } // id da agenda AllNotes no Google; 'primary' nunca

  const App = window.App = window.App || {}; // js/config.js e js/conta.js carregam antes (App.CONFIG, App.contaAtiva)
  const CHAVE = 'organizador-v3', CHAVE_V2 = 'organizador-v2', CHAVE_V1 = 'minhas-tarefas-v1', CHAVE_BACKUP = 'organizador-v3-backup';
  const COM_CONTA = !!App.contaAtiva;
  const clone = o => JSON.parse(JSON.stringify(o));
  const pad = n => String(n).padStart(2, '0');

  // ---------- Textos ----------
  // App.t('Texto em português', { n: 2 }): a frase em pt é a chave. App.I18N.en['Texto em português'] traz a tradução ('{n}' interpola).
  App.I18N = { en: {} };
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

  // ---------- Ícones ----------
  const svg = (p, w = 1.5) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const LISTA_SVG = svg('<path d="M7.5 5.5h9M7.5 10h9M7.5 14.5h9"/><path d="M3.8 5.5h.01M3.8 10h.01M3.8 14.5h.01" stroke-width="2.6"/>', 2);
  const CASA_SVG = svg('<path d="M3.5 9 10 3.5 16.5 9v7a1 1 0 0 1-1 1H12v-5H8v5H4.5a1 1 0 0 1-1-1z"/>');
  const ICONES = {
    inicio: CASA_SVG, casa: CASA_SVG,
    tarefas: svg('<circle cx="10" cy="10" r="7"/><path d="M6.8 10.2l2.2 2.2 4.2-4.6"/>'),
    projetos: svg('<rect x="3" y="3" width="6" height="6" rx="1.6"/><rect x="11" y="3" width="6" height="6" rx="1.6"/><rect x="3" y="11" width="6" height="6" rx="1.6"/><rect x="11" y="11" width="6" height="6" rx="1.6"/>'),
    lixeira: svg('<path d="M4 6h12M8 6V4.2c0-.4.3-.7.7-.7h2.6c.4 0 .7.3.7.7V6M5.5 6l.7 9.5c0 .8.7 1.5 1.5 1.5h4.6c.8 0 1.5-.7 1.5-1.5L14.5 6M8.5 9v5M11.5 9v5"/>'),
    ajustes: svg('<path d="M4 6h7M15 6h1M4 14h1M9 14h7"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/>'),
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
    clock: svg('<circle cx="10" cy="10" r="7"/><path d="M10 6v4l2.6 1.8"/>'),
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
    // Menu de Ajustes
    pessoa: svg('<circle cx="10" cy="7" r="3"/><path d="M3.8 16.5c0-3 2.8-5 6.2-5s6.2 2 6.2 5"/>'),
    paleta: svg('<path d="M10 3a7 7 0 1 0 0 14c1.2 0 1.8-.8 1.8-1.6 0-1.3-1-1.6-1-2.6 0-.8.6-1.3 1.4-1.3H14a3 3 0 0 0 3-3C17 5.6 13.9 3 10 3z"/><path d="M6.6 9.2h.01M9.2 6.6h.01M12.6 7h.01" stroke-width="2.4"/>'),
    teclado: svg('<rect x="2.5" y="5.5" width="15" height="9" rx="2"/><path d="M5.5 8.5h.01M8.5 8.5h.01M11.5 8.5h.01M14.5 8.5h.01M6.5 11.5h7" stroke-width="1.9"/>'),
    globo: svg('<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.2 2 3.2 4.3 3.2 7s-1 5-3.2 7c-2.2-2-3.2-4.3-3.2-7S7.8 5 10 3z"/>'),
    dados: svg('<ellipse cx="10" cy="5.5" rx="6" ry="2.5"/><path d="M4 5.5v9c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-9M4 10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"/>'),
    doc: svg('<path d="M5.5 2.5h6l3.5 3.5v10.5a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z"/><path d="M11.5 2.5V6H15M7 10h6M7 13h6"/>'),
    alca: svg('<path d="M7.5 5h.01M12.5 5h.01M7.5 10h.01M12.5 10h.01M7.5 15h.01M12.5 15h.01" stroke-width="3"/>', 3) // alça de arrastar
  };
  App.ICONES_JANELA = ['janela', 'lista', 'estrela', 'casa', 'livro', 'coracao', 'carrinho', 'maleta', 'raio', 'carro', 'pessoas', 'saude', 'chip', 'tag', 'sino', 'pin', 'sol', 'gastos'];
  App.CORES = ['blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'teal', 'gray'];

  // ---------- Utilitários ----------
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
  const u = App.u = {
    pad,
    ms: s => { const n = Date.parse(s); return isNaN(n) ? 0 : n; },
    agendaOk,
    gcalIdOk: s => typeof s === 'string' && GCAL_ID_OK.test(s),
    esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    // Texto traduzido e já escapado para entrar em HTML.
    T: (texto, vars) => u.esc(App.t(texto, vars)),
    norm: s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
    // Plural: `um` e `varios` são chaves de App.t (ex.: pl(2, 'item', 'itens') -> '2 items' em inglês).
    pl: (n, um, varios) => `${n} ${App.t(n === 1 ? um : varios)}`,
    iso: d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    parse: s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); },
    hoje: () => u.iso(new Date()),
    dias: s => Math.round((u.parse(s) - u.parse(u.hoje())) / 864e5),
    // Locale ativo: pref idioma 'pt' -> pt-BR, 'en' -> en-US, 'auto' -> navigator.language se começar com pt ou en, senão en-US.
    get locale() {
      const p = prefs().idioma;
      if (p === 'pt') return 'pt-BR';
      if (p === 'en') return 'en-US';
      const nav = navigator.language || '';
      return /^(pt|en)/i.test(nav) ? nav : 'en-US';
    },
    // Ordem dos campos da data: 'dmy' | 'mdy' | 'ymd'. `pref` (opcional) sobrepõe a preferência; 'auto' segue o locale.
    ordemData(pref) {
      const f = pref || prefs().formatoData;
      if (f === 'dmy' || f === 'mdy' || f === 'ymd') return f;
      const loc = u.locale;
      if (!ordensLocale[loc]) {
        let o = '';
        try {
          o = new Intl.DateTimeFormat(loc, { day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(new Date(2000, 10, 25))
            .filter(p => p.type === 'day' || p.type === 'month' || p.type === 'year').map(p => p.type[0]).join('');
        } catch (err) { /* locale sem suporte: usa dmy */ }
        ordensLocale[loc] = o === 'mdy' || o === 'ymd' ? o : 'dmy';
      }
      return ordensLocale[loc];
    },
    // 'YYYY-MM-DD' -> 'dd/mm/aaaa', 'mm/dd/aaaa' ou 'aaaa-mm-dd' conforme a preferência (ou `ordem`)
    fmtData(s, ordem) {
      if (!s) return '';
      const dt = u.parse(s), o = u.ordemData(ordem);
      const p = { d: pad(dt.getDate()), m: pad(dt.getMonth() + 1), y: String(dt.getFullYear()).padStart(4, '0') };
      return [...o].map(k => p[k]).join(sepData(o));
    },
    // Dia e mês sem ano, na ordem ativa: 'dd/mm', 'mm/dd' ou 'mm-dd'
    fmtDiaMes(dt) {
      const o = u.ordemData().replace('y', ''), p = { d: pad(dt.getDate()), m: pad(dt.getMonth() + 1) };
      return [...o].map(k => p[k]).join(sepData(u.ordemData()));
    },
    // Modelo para placeholder e avisos: 'dd/mm/aaaa' (completo) ou 'dd/mm' (curto, sem ano)
    modeloData(curto, ordem) {
      const o = u.ordemData(ordem), nome = { d: 'dd', m: 'mm', y: App.t('aaaa') };
      return [...(curto ? o.replace('y', '') : o)].map(k => nome[k]).join(sepData(o));
    },
    // Aplica a máscara de digitação (só dígitos, separadores nos lugares da ordem ativa)
    maskData(txt) {
      const o = u.ordemData(), sep = sepData(o), c = o === 'ymd' ? [4, 6] : [2, 4];
      const d = String(txt ?? '').replace(/\D/g, '').slice(0, 8);
      return d.slice(0, c[0]) + (d.length > c[0] ? sep + d.slice(c[0], c[1]) : '') + (d.length > c[1] ? sep + d.slice(c[1]) : '');
    },
    // Texto na ordem ativa (completo, ou só dia e mês) -> 'YYYY-MM-DD' (null se inválida). Sem ano: a data que passou há até 90 dias (fica atrasada), senão a próxima vez que ela cai.
    lerData(txt) {
      const o = u.ordemData();
      let t = String(txt ?? '');
      if (o === 'ymd' && /^\s*\d{4}\s*$/.test(t)) t = t.trim().slice(0, 2) + '-' + t.trim().slice(2); // 'mmdd' sem ano
      const m = /^\s*(\d{1,4})[/\-.](\d{1,2})(?:[/\-.](\d{1,4}))?\s*$/.exec(t);
      if (!m) return null;
      let dia, mes, ano = null;
      if (m[3] === undefined) { // sem ano: dia e mês na ordem ativa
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
    // Hora de um Date ou de 'HH:MM', conforme o relógio (pref formatoHora: auto segue o locale). opc: { seg: true, forma: 'auto'|'24'|'12' }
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
    // Nome da janela e da coluna para exibir: os nomes embutidos (Tarefas, Projetos e colunas padrão) são traduzidos;
    // o dado salvo não muda e nomes dados pelo usuário ficam como estão.
    // Valor guardado que serve de chave de tabela: só vale chave própria do objeto ('toString', '__proto__' etc. não).
    tem: (obj, k) => typeof k === 'string' && Object.hasOwn(obj, k),
    chaveFoco: raiz => { const a = document.activeElement; return a && raiz.contains(a) ? a.dataset.foco : null; },
    focarChave: (raiz, chave, opc) => { const a = chave ? raiz.querySelector(`[data-foco="${CSS.escape(chave)}"]`) : null; if (a) a.focus(opc); return a; },
    travasLimpas: v => travasLimpas(v),
    nomeJanela: j => { const f = fixaDe(j.id); return f && j.nome === f.nome ? App.t(j.nome) : j.nome; },
    nomeColuna: (j, c) => u.tem(NOMES_COLUNAS, j.id) && u.tem(NOMES_COLUNAS[j.id], c.id) && NOMES_COLUNAS[j.id][c.id] === c.nome ? App.t(c.nome) : c.nome,
    // Pasta que vira `cd "<pasta>"` num terminal: nada que feche aspas ou encadeie comando.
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
    // Prioridade vem de dado salvo: só vale chave própria; 'nenhuma' e desconhecida pesam 3.
    pesoPrioridade: p => (typeof p === 'string' && Object.hasOwn(PESO_PRIORIDADE, p) ? PESO_PRIORIDADE[p] : 3),
    // Data seguida da hora da tarefa: 'Hoje · 14:30'; sem data, só a hora. `horaAlt` entra quando a tarefa não tem hora.
    rotuloQuando(i, horaAlt) {
      const h = i.hora || horaAlt;
      return [i.data ? u.rotuloData(i.data) : '', h ? u.fmtHora(h) : ''].filter(Boolean).join(' · ');
    },
    // Etiqueta 'Prazo dd/mm' (já escapada), vermelha se venceu e a tarefa não foi feita.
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
    // Cor livre: só #rgb ou #rrggbb entram; devolve '#rrggbb' minúsculo ou null. Tudo que vira estilo CSS passa por aqui.
    hex: v => {
      const m = typeof v === 'string' ? /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim()) : null;
      if (!m) return null;
      return '#' + (m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1]).toLowerCase();
    },
    // Ícone de janela ou categoria: nome da biblioteca, 'emoji:<emoji>' ou 'img:data:image/(png|jpeg);base64,…' (nunca SVG).
    iconeOk: v => iconeValido(v),
    // Devolve o HTML do ícone (SVG da biblioteca, emoji ou <img>); valor inválido cai no ícone padrão.
    iconeHtml: v => {
      if (typeof v !== 'string' || !iconeValido(v)) return ICONES.janela;
      if (v.startsWith('emoji:')) return `<span class="ic-emoji" aria-hidden="true">${u.esc(v.slice(6))}</span>`;
      if (v.startsWith('img:')) return `<img class="ic-img" src="${v.slice(4)}" alt="" draggable="false">`;
      return u.icone(v);
    },
    repeticao(r) {
      if (!r || !u.tem(REPETE, r.freq)) return '';
      const [um, varios] = REPETE[r.freq];
      const n = Math.min(999, Math.max(1, parseInt(r.intervalo, 10) || 1));
      return n === 1 ? App.t(um) : App.t(varios, { n });
    }
  };

  // ---------- Janelas e colunas padrão ----------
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
  // Nomes embutidos das colunas das janelas fixas (só estes são exibidos traduzidos; ver u.nomeColuna)
  const NOMES_COLUNAS = {
    tarefas: { 'a-fazer': 'A fazer', fazendo: 'Fazendo', feito: 'Feito' },
    projetos: { ideia: 'Ideia', andamento: 'Em andamento', pausado: 'Pausado', concluido: 'Concluído' }
  };
  const fixaDe = id => (Object.hasOwn(FIXAS, id) ? FIXAS[id]() : null); // id vem de dado salvo: 'toString' ou '__proto__' não é janela fixa
  const STATUS_V2 = { ideia: 'ideia', 'em andamento': 'andamento', andamento: 'andamento', pausado: 'pausado', concluido: 'concluido' };
  const colunaConcluida = j => j.colunas.find(c => c.concluida);
  const colunaAberta = j => j.colunas.find(c => !c.concluida) || j.colunas[0];

  // ---------- Validação de dados de fora (importação e nuvem) ----------
  // Chaves que nunca entram em objeto nosso; ids e cores viram atributos e estilos no HTML das visões.
  const PROIBIDAS = new Set(['__proto__', 'prototype', 'constructor']);
  const ID_OK = /^[^"'<>&`\\\u0000-\u001f]{1,128}$/;
  const COR_OK = /^(?:[\w-]{1,40}|#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/]{1,60}\)|var\(--[\w-]{1,40}\))$/i;
  const ICONE_IMG = /^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+={0,2}$/;
  const ICONE_EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️)+$/u;
  const LIMITE_ICONE_IMG = 24000; // data URL de até 128 x 128 px, pequena o bastante para o registro de categorias e o banco
  function iconeValido(v) {
    if (typeof v !== 'string') return false;
    if (v.startsWith('img:')) return v.length <= LIMITE_ICONE_IMG && ICONE_IMG.test(v.slice(4));
    if (v.startsWith('emoji:')) return v.length <= 30 && ICONE_EMOJI.test(v.slice(6)) && /\p{Extended_Pictographic}/u.test(v);
    return /^[\w-]{1,40}$/.test(v);
  }
  const HORA_OK =/^(?:[01]\d|2[0-3]):[0-5]\d$/; // HH:MM exato
  const DATA_OK = { // AAAA-MM-DD exato e que existe no calendário
    test: s => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (!m) return false;
      const d = new Date(+m[1], +m[2] - 1, +m[3]);
      return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
    }
  };
  // Lista permitida (vira comando de terminal): letras, dígitos, espaço e \ / : . _ - ( ). Aspas retas ou curvas, crase, $, ;, |, & e quebras ficam de fora.
  const LOCAL_OK = /^[\p{L}\p{N} \\/:._\-()]*$/u;
  const LIMITE_REGISTRO = 256 * 1024, LIMITE_LISTA = 50000;
  const REPETICOES = ['diaria', 'semanal', 'mensal', 'anual'];
  const ms = u.ms;
  const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
  // prefs.travas = { [escopo]: { layout, cards } }, escopo = 'inicio' ou id de janela. Vem de arquivo ou nuvem: devolve objeto novo, só com
  // chaves próprias seguras e booleanos verdadeiros; escopo sem nenhuma trava ligada some.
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
  // Só http(s), mailto e link relativo: 'javascript:', 'data:', 'vbscript:', 'file:' e esquemas de app num href viram script ou página falsa. Compara sem espaços nem caracteres de controle.
  const linkSeguro = s => {
    const txt = typeof s === 'string' ? s.trim() : '';
    const esquema = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(txt.replace(/[\s\u0000-\u001f]+/g, ''));
    return !esquema || /^(?:https?|mailto)$/i.test(esquema[1]) ? txt : '';
  };
  // Cópia só com dados JSON, sem chaves perigosas e com profundidade limitada.
  const limparJSON = (v, nivel = 0) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (nivel > 12 || typeof v !== 'object') return null;
    if (Array.isArray(v)) return v.map(x => limparJSON(x, nivel + 1));
    const o = {};
    for (const k of Object.keys(v)) if (!PROIBIDAS.has(k)) o[k] = limparJSON(v[k], nivel + 1);
    return o;
  };
  // Campo inválido sai do objeto: a normalização põe o padrão no lugar, e o resto do registro não se perde.
  const CAMPOS = {
    item: { texto: ['titulo', 'notas', 'categoria', 'subcategoria', 'lembreteDisparadoEm'], num: ['ordem', 'ordemLista', 'recorrenciaDia'], numNulo: ['valorMin', 'valorMax', 'valorPago'],
      bool: ['feito', 'pago', 'noLista', 'noKanban'], ref: ['janelaId', 'coluna', 'projetoId', 'recorrenciaProx'], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm', 'lembreteAdiadoAte'], lista: ['subtarefas'] },
    projeto: { texto: ['nome', 'descricao', 'ferramenta', 'local', 'notas', 'status', 'atualizado'], num: ['ordem'], numNulo: [], bool: [],
      ref: ['coluna'], tempo: ['criadoEm', 'atualizadoEm', 'excluidoEm'], lista: ['etapas'] },
    janela: { texto: ['nome', 'tipo', 'visao', 'ordemSemData'], num: ['ordem'], numNulo: [], bool: ['kanbanAtivo'], ref: [], tempo: ['atualizadoEm', 'excluidoEm'], lista: [] }
  };
  const GCAL_ID_OK = /^[A-Za-z0-9_-]{1,1024}$/; // id de evento do Google Calendar (js/gcal.js)
  const limparPassos = lista => lista.filter(objeto).map(p => ({ ...p, t: typeof p.t === 'string' ? p.t : '', feito: !!p.feito }));
  const limparRepeticao = r => objeto(r) && REPETICOES.includes(r.freq) ? { freq: r.freq, intervalo: Math.min(999, Math.max(1, parseInt(r.intervalo, 10) || 1)) } : null;

  function limparColecao(tipo, o) {
    if (typeof o.id === 'number') o.id = String(o.id);
    if (typeof o.id !== 'string' || !ID_OK.test(o.id)) delete o.id; // sem id válido: a normalização cria outro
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
      if ('hora' in o && !u.horaOk(o.hora)) o.hora = null;
      if ('lembrete' in o && !u.horaOk(o.lembrete)) o.lembrete = null;
      if ('prioridade' in o && !['alta', 'media', 'baixa', 'nenhuma'].includes(o.prioridade)) o.prioridade = 'nenhuma';
      if ('lembreteModo' in o && !['popup', 'sutil'].includes(o.lembreteModo)) o.lembreteModo = null;
      if ('recorrenciaDia' in o && !(Number.isInteger(o.recorrenciaDia) && o.recorrenciaDia >= 1 && o.recorrenciaDia <= 31)) delete o.recorrenciaDia;
      if ('recorrencia' in o) o.recorrencia = limparRepeticao(o.recorrencia);
      if ('recorrenciaOrig' in o) o.recorrenciaOrig = limparRepeticao(o.recorrenciaOrig);
      if ('gcalId' in o && !(typeof o.gcalId === 'string' && GCAL_ID_OK.test(o.gcalId))) delete o.gcalId;
    } else if (tipo === 'projeto') {
      if ('link' in o) o.link = linkSeguro(o.link);
      if ('local' in o && typeof o.local === 'string' && !LOCAL_OK.test(o.local)) o.local = ''; // vira comando de terminal: caminho com aspas ou ; | & não entra
      if ('inicio' in o && !(typeof o.inicio === 'string' && DATA_OK.test(o.inicio))) o.inicio = null;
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
    }
    return novo;
  };
  // Widget de tipo que esta versão não conhece (criado por uma versão mais nova) fica no dado; só o Início deixa de desenhá-lo.
  const limparPainel = o => {
    const widgets = Array.isArray(o.widgets) ? o.widgets.filter(w => objeto(w) && typeof w.tipo === 'string' && w.tipo.length <= 40) : [];
    widgets.forEach(w => {
      if (typeof w.id !== 'string' || !ID_OK.test(w.id)) delete w.id;
      for (const k of ['x', 'y', 'w', 'h']) if (k in w && typeof w[k] !== 'number') delete w[k];
    });
    const r = { ...o, widgets };
    // cel (Início no celular): só ordem (ids de widgets existentes) e tamanhos permitidos; o resto é descartado. O desktop ignora esta chave.
    delete r.cel;
    if (objeto(o.cel)) {
      const ids = new Set(widgets.map(w => w.id).filter(id => typeof id === 'string'));
      const ordem = Array.isArray(o.cel.ordem) ? [...new Set(o.cel.ordem.filter(id => typeof id === 'string' && ids.has(id)))] : [];
      const tam = {};
      if (objeto(o.cel.tam)) for (const id of Object.keys(o.cel.tam)) if (ids.has(id) && (o.cel.tam[id] === 'meio' || o.cel.tam[id] === 'cheio')) tam[id] = o.cel.tam[id];
      if (ordem.length || Object.keys(tam).length) r.cel = { ordem, tam };
    }
    return r;
  };
  // Vault (js/vault.js): aqui só o formato do que está em claro. Tudo é recusado, nunca consertado: salt, iv e ct em base64 com tamanho exato ou limitado,
  // iter dentro da faixa. iter abaixo do mínimo é recusado para um registro adulterado não enfraquecer a próxima cifragem. Campo fora da lista não passa.
  const VAULT_ITER_MIN = 600000, VAULT_ITER_MAX = 2000000, VAULT_CT_MAX = 220000; // VAULT_CT_MAX em caracteres: cabe no limite de registro de sync.js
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
    // salt e iter da chave que cifrou esta nota (os dois ou nenhum): sem eles vale o da meta. Com eles, a nota sobrevive a uma troca de senha feita em outro aparelho.
    if ((o.salt == null) !== (o.iter == null)) return null;
    const chaveDela = o.salt == null ? {} : (b64Bytes(o.salt) === 16 && Number.isInteger(o.iter) && o.iter >= VAULT_ITER_MIN && o.iter <= VAULT_ITER_MAX ? { salt: o.salt, iter: o.iter } : null);
    if (!chaveDela) return null;
    return { id: o.id, iv: o.iv, ct: o.ct, criadoEm, atualizadoEm, excluidoEm: o.excluidoEm == null ? null : instante(o.excluidoEm), ...chaveDela };
  }
  // Vault inteiro (arquivo ou disco): sem meta válida não há como abrir, então é null; nota ruim sai e o resto fica.
  function limparVault(v, local) {
    const meta = limparVaultMeta(v);
    if (!meta) return null;
    const bruto = Array.isArray(v.entradas) ? v.entradas : [];
    if (!local && bruto.length > LIMITE_LISTA) throw new Error('lista grande demais');
    return { ...meta, entradas: [...new Map(bruto.map(limparVaultNota).filter(Boolean).map(n => [n.id, n])).values()] };
  }
  // Devolve cópia limpa do registro, ou null se não dá para aproveitar. `local`: estado do próprio navegador, sem o limite de tamanho do banco.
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
    if (tipo === 'painel') return limparPainel(o);
    if (tipo === 'perfil') {
      const p = { ...o, nome: typeof o.nome === 'string' ? o.nome : '' };
      if (!objeto(p.aceite) || typeof p.aceite.em !== 'string' || typeof p.aceite.versao !== 'string') delete p.aceite;
      return p;
    }
    if (tipo === 'prefs') {
      const p = {};
      for (const k of Object.keys(o)) if (!objeto(o[k]) && !Array.isArray(o[k])) p[k] = o[k];
      delete p.travarLayout; delete p.travarCards; // travas globais antigas: descartadas
      if (Object.hasOwn(o, 'travas')) p.travas = travasLimpas(o.travas);
      if (Object.hasOwn(o, 'gcal') && objeto(o.gcal)) p.gcal = { ativo: o.gcal.ativo === true, calendario: agendaOk(o.gcal.calendario) };
      return p;
    }
    return null;
  }
  // Estado inteiro vindo de arquivo: registro ruim sai, o resto entra.
  function limparEstado(bruto, local) {
    const lista = (v, tipo) => {
      if (!Array.isArray(v)) return [];
      if (!local && v.length > LIMITE_LISTA) throw new Error('lista grande demais');
      return v.map(x => validarRegistro(tipo, x, local)).filter(Boolean);
    };
    const o = { versao: 3, janelas: lista(bruto.janelas, 'janela'), itens: lista(bruto.itens, 'item'), projetos: lista(bruto.projetos, 'projeto'),
      categorias: validarRegistro('categorias', bruto.categorias, local) || {} };
    for (const t of ['prefs', 'perfil', 'painel']) { const r = validarRegistro(t, bruto[t], local); if (r) o[t] = r; }
    o.vault = limparVault(bruto.vault, local); // sempre presente: higienizar espalha o bruto antes, e o que não passou não pode ficar
    return o;
  }

  // ---------- Normalização e migração ----------
  function itemBase() {
    return { janelaId: 'tarefas', titulo: '', notas: '', categoria: '', subcategoria: '', data: null, hora: null, prazo: null, noLista: true, noKanban: false, prioridade: 'nenhuma',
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
    // ordem = posição na coluna do kanban; ordemLista = ordem manual do grupo "Sem data" na lista.
    if (it.ordemLista == null) it.ordemLista = it.ordem || 0;
    const semLugar = typeof it.noLista !== 'boolean' && typeof it.noKanban !== 'boolean'; // item antigo (inclui os criados pelo widget do iPhone, já removido)
    const e = App.estado;
    const novo = { ...itemBase(), ...it };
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
    if (novo.categoria && !u.tem(e.categorias, novo.categoria)) e.categorias[novo.categoria] = { cor: 'gray', subs: [] };
    novo.subcategoria = novo.subcategoria || '';
    if ('lembreteModo' in novo && !['popup', 'sutil'].includes(novo.lembreteModo)) novo.lembreteModo = null; // ausente continua ausente: item antigo não muda de conteúdo
    if ('gcalId' in novo && !(typeof novo.gcalId === 'string' && GCAL_ID_OK.test(novo.gcalId))) delete novo.gcalId;
    Object.assign(it, novo);
    for (const k of Object.keys(it)) if (!(k in novo)) delete it[k];
    reconciliar(it, it.coluna ? 'coluna' : 'feito');
    // Depois de reconciliar, quando a coluna já é a definitiva. Quem não diz nada fica na Lista; só vai ao Kanban quem já andou no quadro.
    if (semLugar) {
      const j = App.janela(it.janelaId);
      it.noLista = true;
      it.noKanban = !it.feito && !!j && it.coluna !== colunaAberta(j).id;
    } else {
      it.noLista = !!it.noLista;
      it.noKanban = !!it.noKanban;
    }
    if (!it.noLista && !it.noKanban) it.noLista = true; // um item está sempre em algum lugar
    return it;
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

  function normalizar(e) {
    e.versao = 3;
    // e.painel (layout do dashboard) é opcional e passa sem alteração: nada aqui mexe nele.
    if (!Array.isArray(e.janelas)) e.janelas = [];
    if (!e.categorias || typeof e.categorias !== 'object') e.categorias = {};
    if (!Array.isArray(e.itens)) e.itens = [];
    if (!Array.isArray(e.projetos)) e.projetos = [];
    if (e.vault === undefined) e.vault = null;
    if (!e.perfil || typeof e.perfil !== 'object') e.perfil = {};
    if (typeof e.perfil.nome !== 'string') e.perfil.nome = '';
    if (!e.prefs || typeof e.prefs !== 'object') e.prefs = {};
    if (e.prefs.trocarLista !== 'lista') e.prefs.trocarLista = 'manter';
    if (e.prefs.visao !== 'kanban') e.prefs.visao = 'lista';
    if (e.prefs.barraLateral !== 'fixa') e.prefs.barraLateral = 'flexivel';
    if (!['auto', 'pt', 'en'].includes(e.prefs.idioma)) e.prefs.idioma = 'auto';
    if (!['auto', 'claro', 'escuro'].includes(e.prefs.tema)) e.prefs.tema = 'auto';
    if (!['auto', 'dmy', 'mdy', 'ymd'].includes(e.prefs.formatoData)) e.prefs.formatoData = 'auto';
    if (!['auto', '24', '12'].includes(e.prefs.formatoHora)) e.prefs.formatoHora = 'auto';
    if (!['lista', 'kanban', 'ambos'].includes(e.prefs.destinoNovo)) e.prefs.destinoNovo = 'lista';
    if (!u.horaOk(e.prefs.horaPadrao)) e.prefs.horaPadrao = '09:00';
    if (!['popup', 'sutil'].includes(e.prefs.lembreteModo)) e.prefs.lembreteModo = 'popup';
    delete e.prefs.travarLayout; delete e.prefs.travarCards; // travas globais antigas: descartadas (agora são por janela)
    if (Object.hasOwn(e.prefs, 'travas')) e.prefs.travas = travasLimpas(e.prefs.travas);
    if (Object.hasOwn(e.prefs, 'gcal')) { // Google Calendar (js/gcal.js): só { ativo, calendario }; o token nunca entra aqui
      const g = e.prefs.gcal;
      if (g && typeof g === 'object' && !Array.isArray(g)) e.prefs.gcal = { ativo: g.ativo === true, calendario: agendaOk(g.calendario) }; else delete e.prefs.gcal;
    }
    // Aparência livre (js/ajustes.js): cor inválida ou fora da faixa some, e o padrão do tema vale. Valores chegam planos, sem objeto.
    for (const k of ['apCor', 'apFundo', 'apSuperficie', 'apVidro']) delete e.prefs[k];
    if ('apCantos' in e.prefs && !(Number.isFinite(e.prefs.apCantos) && e.prefs.apCantos >= 0 && e.prefs.apCantos <= 200)) delete e.prefs.apCantos;
    if ('apDensidade' in e.prefs && !['compacta', 'ampla'].includes(e.prefs.apDensidade)) delete e.prefs.apDensidade;
    if ('apFonte' in e.prefs && !/^[a-z]{1,20}$/.test(e.prefs.apFonte)) delete e.prefs.apFonte;
    const agora = u.agora();
    for (const id of Object.keys(FIXAS)) if (!e.janelas.some(j => j.id === id)) e.janelas.push(FIXAS[id]());
    e.janelas.forEach((j, i) => {
      if (!j.id) j.id = u.id('j');
      const fixa = fixaDe(j.id);
      j.tipo = fixa ? fixa.tipo : (j.tipo || 'custom');
      j.nome = j.nome || (fixa ? fixa.nome : 'Janela');
      j.icone = j.icone || (fixa ? fixa.icone : 'janela');
      j.cor = j.cor || (fixa ? fixa.cor : 'blue');
      j.kanbanAtivo = j.kanbanAtivo !== false; // desligar só esconde o Kanban da janela; nada é apagado
      j.ordem = j.ordem ?? i + 1;
      j.visao = j.visao || (fixa ? fixa.visao : 'lista');
      if (!['manual', 'az', 'za', 'adicao', 'modificacao', 'prioridade'].includes(j.ordemSemData)) j.ordemSemData = 'manual';
      if (!Array.isArray(j.colunas) || !j.colunas.length) j.colunas = fixa ? fixa.colunas : colunasTarefas();
      j.atualizadoEm = j.atualizadoEm || agora;
      j.excluidoEm = j.excluidoEm || null;
    });
    for (const c of Object.values(e.categorias)) { c.cor = c.cor || 'gray'; if (!Array.isArray(c.subs)) c.subs = []; }
    const antes = App.estado;
    App.estado = e; // reconciliar/normalizarItem leem App.estado
    e.itens.forEach((it, i) => normalizarItem(it, i));
    e.projetos.forEach((p, i) => normalizarProjeto(p, i));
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
  // Estado lido do disco passa pela mesma limpeza de um arquivo importado (ids e cores viram atributos no HTML), mas sem o limite de
  // tamanho do banco: registro grande e válido fica. Sem conserto, vale o estado como veio.
  // Vault em disco com algo que não passou na validação: o que sai fica numa cópia à parte (é só texto cifrado), para nada se perder em silêncio.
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
  // A chave do estado existe mas não foi lida (texto cortado por uma gravação parcial, versão de outro app): `bloqueada` impede gravar
  // por cima dela. O texto cru também vai para CHAVE_CORROMPIDO, sem trocar uma cópia que já esteja lá.
  const CHAVE_CORROMPIDO = 'organizador-v3-corrompido';
  let bloqueada = false, avisoBloqueio = 0;
  const avisarBloqueio = () => {
    if (Date.now() - avisoBloqueio < 30000 || typeof App.toast !== 'function') return;
    avisoBloqueio = Date.now();
    App.toast(App.t('Os dados salvos neste navegador não puderam ser lidos. O original foi mantido e uma cópia ficou em “organizador-v3-corrompido”. Nada será gravado por cima até você importar um arquivo.'), { ms: 20000 });
  };
  function protegerIlegivel(texto) {
    bloqueada = true;
    try { if (localStorage.getItem(CHAVE_CORROMPIDO) === null) localStorage.setItem(CHAVE_CORROMPIDO, texto); } catch (err) { /* sem espaço: o original continua na própria chave */ }
    setTimeout(avisarBloqueio, 500); // App.toast e as traduções só existem depois que os scripts terminam de carregar
  }
  // Formatos antigos (v1, v2): mesma limpeza da v3, por registro.
  const limparV2 = (o, local) => {
    const l = limparEstado({ itens: o.tarefas, projetos: o.projetos, categorias: o.categorias }, local);
    return { categorias: l.categorias, tarefas: l.itens, projetos: l.projetos };
  };
  // Ids e nomes de dados.exemplo.js: exemplo intocado não vai para conta nenhuma, mesmo que tenha ficado no navegador.
  const AMOSTRA = new Set(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 'p1', 'p2']);
  const CATEGORIAS_AMOSTRA = ['Casa', 'Estudos', 'Saúde', 'Finanças'];

  function prepararEstado(e) {
    const antes = App.estado;
    App.estado = e;
    normalizar(e);
    App.estado = antes || e;
    return e;
  }

  // Com conta, os registros padrão nascem com data NUNCA: não sobem para a nuvem e perdem para qualquer versão real.
  const NUNCA = '1970-01-01T00:00:00.000Z';
  const CATEGORIAS_PADRAO = [['Carro', 'blue', 'carro'], ['Casa', 'orange', 'casa'], ['Finanças', 'green', 'gastos'], ['Pessoal', 'purple', 'estrela'],
    ['Pessoas', 'pink', 'pessoas'], ['Saúde', 'red', 'saude'], ['Tecnologia', 'teal', 'chip'], ['Trabalho', 'indigo', 'maleta']];
  const estadoVazioConta = () => ({ versao: 3, itens: [], projetos: [], selos: {},
    categorias: Object.fromEntries(CATEGORIAS_PADRAO.map(([nome, cor, icone], ordem) => [nome, { cor, icone, subs: [], ordem }])),
    janelas: Object.keys(FIXAS).map(id => ({ ...FIXAS[id](), atualizadoEm: NUNCA })) });

  function carregar() {
    if (COM_CONTA) return prepararEstado(estadoVazioConta()); // nada anônimo nem de exemplo: App.registros.abrir troca pelo estado do usuário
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
    return prepararEstado(deV2(globais()));
  }

  // ---------- Estado e eventos ----------
  const ouvintes = {};
  App.on = (ev, fn) => {
    (ouvintes[ev] = ouvintes[ev] || []).push(fn);
    return () => { ouvintes[ev] = ouvintes[ev].filter(f => f !== fn); };
  };
  App.emit = (ev, dados) => (ouvintes[ev] || []).slice().forEach(fn => { try { fn(dados); } catch (err) { console.error(err); } });

  App.janela = id => App.estado.janelas.find(j => j.id === id) || null; // usada já na migração
  App.estado = carregar();
  App.busca = '';
  // Sem conta a chave é fixa; com conta fica vazia até abrir a sessão, e nada é gravado antes disso.
  let chave = COM_CONTA ? null : CHAVE, chaveBackup = COM_CONTA ? null : CHAVE_BACKUP;
  let ultimoVisto = null, gravacaoFalhou = false, avisoCheio = 0; // ultimoVisto: o texto que esta aba gravou ou leu por último na chave do estado
  // Disco cheio ou bloqueado: avisa na tela e para o sync saber que o estado em disco ficou para trás (ver App.on('armazenamento:falhou') em sync.js).
  App.avisarArmazenamento = () => {
    App.emit('armazenamento:falhou');
    avisarSemEspaco();
  };
  const avisarSemEspaco = () => {
    if (Date.now() - avisoCheio < 30000 || typeof App.toast !== 'function') return;
    avisoCheio = Date.now();
    App.toast(App.t('Sem espaço no navegador: as últimas alterações podem não ficar salvas aqui. Exporte seus dados e libere espaço.'), { ms: 12000 });
  };
  const gravar = () => {
    if (!chave) return true;
    if (bloqueada) { avisarBloqueio(); return true; } // a chave existe e não foi lida: gravar apagaria o que a pessoa tem lá
    try {
      if (rastreando) incorporarOutraAba();
      if (!gravarVaultIlegivel()) avisarSemEspaco();
      const txt = JSON.stringify(App.estado);
      localStorage.setItem(chave, txt);
      ultimoVisto = txt;
      gravacaoFalhou = false;
      return true;
    } catch (err) {
      gravacaoFalhou = true;
      App.avisarArmazenamento();
      return false;
    }
  };
  const persistir = () => { if (rastreando) rastrear(); gravar(); };
  // Gravação em lote: várias chamadas no mesmo tick viram uma persistência e um 'mudou' só, no fim da microtarefa.
  // Quem precisa ler o localStorage logo depois de salvar (sync, conta, Vault, importar, registros) chama App.salvarAgora().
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

  // ---------- Rastreio de registros (só com conta; quem sincroniza é js/sync.js) ----------
  // Registro = unidade de sincronização: item, projeto, janela, ou categorias/prefs/painel/perfil (um de cada, id 'geral').
  // Vários módulos mudam o estado direto e chamam App.salvar. Por isso a comparação fica aqui, a cada gravação, contra a última foto:
  // conteúdo novo sem data nova ganha carimbo, e id que sumiu vira lápide. estado.selos guarda as datas de categorias, prefs, painel e perfil.
  const UNICOS = ['categorias', 'prefs', 'painel', 'perfil'];
  // Valores deste aparelho: não sobem nem contam como mudança.
  // lembreteDisparadoEm e lembreteAdiadoAte: o aviso de lembrete (e o adiamento dele) é deste aparelho. Se contasse como edição, um aparelho com a cópia velha subiria por cima de outro que editou ou apagou o item.
  const SO_APARELHO = { janela: ['visao'], item: ['lembreteDisparadoEm', 'lembreteAdiadoAte'], prefs: ['visao', 'avisosPerguntado', 'vaultMinutos'] };
  let rastreando = false, importando = false, foto = new Map();

  const paraEnvio = (tipo, dados) => {
    const fora = SO_APARELHO[tipo];
    if (!fora) return dados;
    const o = { ...dados };
    fora.forEach(k => { delete o[k]; });
    return o;
  };
  const serial = (tipo, dados) => { const { atualizadoEm, ...resto } = paraEnvio(tipo, dados); return JSON.stringify(resto); };
  function registrosDe(e) {
    const m = new Map();
    const por = (tipo, id, dados, t) => m.set(`${tipo}:${id}`, { tipo, id, dados, t: t || NUNCA });
    e.janelas.forEach(x => por('janela', x.id, x, x.atualizadoEm));
    e.itens.forEach(x => por('item', x.id, x, x.atualizadoEm));
    e.projetos.forEach(x => por('projeto', x.id, x, x.atualizadoEm));
    for (const t of UNICOS) if (e[t] !== undefined) por(t, 'geral', e[t], e.selos && e.selos[t]);
    if (e.vault) { // só texto cifrado: a meta é um registro à parte, cada nota é outro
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
    const atual = registrosDe(App.estado), agora = u.agora(), mudados = [], apagados = [];
    for (const [k, r] of atual) {
      const s = serial(r.tipo, r.dados), antes = foto.get(k);
      if (antes && s === antes.s && ms(r.t) <= ms(antes.t)) { antes.t = r.t; continue; } // sem mudança; recorrencia.js pode recuar a data de propósito
      if (!antes && r.tipo === 'painel' && r.t === NUNCA && !importando) { foto.set(k, { s, t: r.t }); continue; } // layout padrão criado ao desenhar o Início: não vale como edição
      // Nunca abaixo da última data conhecida: relógio atrasado não pode gerar uma edição "mais velha" que a versão que o banco já tem.
      if (antes ? (s !== antes.s && ms(r.t) <= ms(antes.t)) : importando) carimbar(r, antes ? new Date(Math.max(ms(agora), ms(antes.t) + 1)).toISOString() : agora);
      foto.set(k, { s, t: r.t });
      mudados.push(k);
    }
    for (const [k, antes] of foto) {
      if (atual.has(k)) continue;
      foto.delete(k);
      if (antes.t !== NUNCA) apagados.push({ k, t: new Date(Math.max(ms(agora), ms(antes.t) + 1)).toISOString() });
    }
    if (mudados.length || apagados.length) App.emit('registros:mudaram', { mudados, apagados });
  }
  const colecao = (e, tipo) => (tipo === 'item' ? e.itens : tipo === 'projeto' ? e.projetos : tipo === 'vault' ? e.vault.entradas : e.janelas);
  const trocaInterna = (destino, origem) => { for (const k of Object.keys(destino)) if (!(k in origem)) delete destino[k]; Object.assign(destino, origem); };

  // Outra aba gravou e esta ainda não processou o evento 'storage': gravar o estado inteiro apagaria o que ela fez.
  // Antes de gravar, traz para a memória o registro que só existe no disco (criado lá) e o que a outra aba editou sem esta mexer.
  // Apagado lá não volta a sumir aqui por este caminho: a lápide já está na fila compartilhada e o próximo pull confirma.
  function adotar(e, d, atual) {
    if (d.tipo === 'vault' && !e.vault) return; // nota sem meta não abre: o próximo pull a traz junto com a meta
    if (d.tipo === 'vaultmeta') {
      e.vault = { ...(e.vault || { entradas: [] }), ...d.dados };
    } else if (UNICOS.includes(d.tipo)) {
      e[d.tipo] = d.dados;
      if (d.t !== NUNCA) (e.selos = e.selos || {})[d.tipo] = d.t;
    } else if (atual) trocaInterna(atual.dados, d.dados);
    else colecao(e, d.tipo).push(d.dados);
    foto.set(`${d.tipo}:${d.id}`, { s: serial(d.tipo, d.dados), t: d.t });
  }
  function incorporarOutraAba() {
    try {
      const texto = cru(chave);
      if (texto === null || texto === ultimoVisto) return;
      const disco = JSON.parse(texto);
      if (!disco || disco.versao !== 3 || !Array.isArray(disco.itens)) return;
      for (const c of ['janelas', 'projetos']) if (!Array.isArray(disco[c])) disco[c] = [];
      const e = App.estado, deles = registrosDe(disco), meus = registrosDe(e);
      for (const [k, d] of deles) {
        const m = meus.get(k), f = foto.get(k);
        if (!m) { if (!f) adotar(e, d); continue; } // f existe e m não: foi apagado aqui
        if (ms(d.t) > ms(m.t) && f && serial(m.tipo, m.dados) === f.s && ms(m.t) === ms(f.t)) adotar(e, d, m); // editado lá, intacto aqui
      }
    } catch (err) { console.warn('Não foi possível juntar a edição de outra aba', err); }
  }

  App.registros = {
    NUNCA,
    TIPOS: ['janela', 'categorias', 'prefs', 'painel', 'perfil', 'projeto', 'item', 'vaultmeta', 'vault'], // janelas e categorias antes dos itens que apontam para elas; meta do Vault antes das notas
    validar: validarRegistro,
    idValido: (tipo, id) => (UNICOS.includes(tipo) || tipo === 'vaultmeta' ? id === 'geral' : typeof id === 'string' && ID_OK.test(id)),
    paraEnvio,
    mapa: () => { descarregar(); return registrosDe(App.estado); }, // grava antes: o que ainda espera o fim da microtarefa entra carimbado
    chave: () => chave,
    // Troca para o estado deste usuário neste navegador. Não toca na rede.
    abrir(uid) {
      descarregar();
      chave = `${CHAVE}:${uid}`;
      chaveBackup = `${CHAVE_BACKUP}:${uid}`;
      const salvo = lido(chave);
      ultimoVisto = cru(chave);
      App.estado = prepararEstado(salvo && salvo.versao === 3 && Array.isArray(salvo.itens) ? higienizar(salvo) : estadoVazioConta());
      fotografar();
      rastreando = true;
      gravar();
    },
    // Outra aba gravou: lê de novo. As pendências já foram anotadas por ela.
    // Só relê se o disco mudou desde a última leitura ou gravação desta aba: assim também serve ao voltar para a aba, sem descartar o que falhou ao gravar.
    recarregar() {
      descarregar();
      const texto = chave && cru(chave);
      if (!texto || texto === ultimoVisto) return false;
      let salvo = null;
      try { salvo = JSON.parse(texto); } catch (err) { return false; }
      if (!salvo || salvo.versao !== 3 || !Array.isArray(salvo.itens)) return false;
      ultimoVisto = texto;
      App.estado = prepararEstado(salvo);
      fotografar();
      return true;
    },
    gravacaoFalhou: () => { descarregar(); return gravacaoFalhou; },
    // Aplica versões da nuvem: { tipo, id, t, dados } (dados null = apagado). Mantém os objetos existentes, que folhas e rotas podem estar usando.
    aplicar(lista) {
      descarregar(); // edição local ainda por gravar tem de ser rastreada antes de a foto ser refeita
      const e = App.estado;
      e.selos = e.selos || {};
      for (const r of lista) {
        if (r.tipo === 'vaultmeta') { // lápide da meta = Vault apagado; meta nova mantém as notas, que chegam como registros próprios
          e.vault = r.dados ? { ...(e.vault || { entradas: [] }), ...r.dados, atualizadoEm: r.t } : null;
          continue;
        }
        if (r.tipo === 'vault') {
          if (!e.vault) continue; // sem meta a nota não abre, e aparelho que apagou o Vault não a quer de volta
          const atual = e.vault.entradas.find(x => x.id === r.id);
          if (!r.dados) e.vault.entradas = e.vault.entradas.filter(x => x.id !== r.id);
          else if (atual) trocaInterna(atual, { ...r.dados, id: r.id, atualizadoEm: r.t });
          else e.vault.entradas.push({ ...r.dados, id: r.id, atualizadoEm: r.t });
          continue;
        }
        const unico = UNICOS.includes(r.tipo);
        if (!r.dados) {
          if (unico) { delete e[r.tipo]; delete e.selos[r.tipo]; }
          else if (r.tipo === 'item') e.itens = e.itens.filter(x => x.id !== r.id);
          else if (r.tipo === 'projeto') e.projetos = e.projetos.filter(x => x.id !== r.id);
          else e.janelas = e.janelas.filter(x => x.id !== r.id);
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
    // A nuvem corrigiu a data (relógio adiantado): vale a dela.
    // Aceita um par (k, t) ou uma lista [[k, t], …]: um registrosDe e uma gravação só.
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
    // Dados de antes do login: chaves antigas, sem o que for exemplo intocado. Devolve null se não houver conteúdo feito pelo usuário.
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
      for (const nome of Object.keys(e.categorias)) if (usadas.has(nome) || !CATEGORIAS_AMOSTRA.includes(nome)) categorias[nome] = e.categorias[nome];
      const qtd = itens.length + projetos.length + janelas.filter(j => !fixaDe(j.id)).length + (e.vault ? e.vault.entradas.length : 0);
      if (!qtd && !e.perfil.nome) return null;
      return { bruto, qtd, itens, projetos, janelas, categorias, nome: e.perfil.nome, prefs: e.prefs, painel: e.painel, vault: e.vault };
    },
    // Leva para a conta o que App.registros.anonimo devolveu. Por id, o mais novo vence; o rastreio anota o que precisa subir.
    trazer(a) {
      const e = App.estado;
      e.selos = e.selos || {};
      const juntar = (lista, novos) => novos.forEach(r => {
        const i = lista.findIndex(x => x.id === r.id);
        if (i < 0) lista.push(r);
        else if (ms(r.atualizadoEm) > ms(lista[i].atualizadoEm)) lista[i] = r;
      });
      juntar(e.janelas, a.janelas);
      juntar(e.projetos, a.projetos);
      juntar(e.itens, a.itens);
      for (const nome of Object.keys(a.categorias)) {
        const c = a.categorias[nome];
        if (!u.tem(e.categorias, nome)) e.categorias[nome] = c;
        else c.subs.forEach(s => { if (!e.categorias[nome].subs.includes(s)) e.categorias[nome].subs.push(s); });
      }
      if (a.nome && !e.perfil.nome) e.perfil.nome = a.nome;
      if (!e.selos.prefs) Object.assign(e.prefs, paraEnvio('prefs', a.prefs));
      if (!e.selos.painel && a.painel) { e.painel = a.painel; e.selos.painel = u.agora(); }
      if (!e.vault && a.vault) e.vault = a.vault; // conta com Vault próprio fica com o dela; o anônimo segue na cópia de antes do login
      prepararEstado(e);
      App.salvar();
      App.salvarAgora();
    },
    // Tira deste navegador tudo que é do usuário. Depois disso o app só deve recarregar.
    apagarLocal(uid) {
      salvarPendente = false; // nada mais deve ser gravado: a conta está saindo deste navegador
      rastreando = false;
      chave = chaveBackup = null;
      vaultIlegivelPendente = null;
      try {
        for (const k of Object.keys(localStorage)) if (k.startsWith(`${CHAVE}:${uid}`) || k.startsWith(`${CHAVE_BACKUP}:${uid}`) || k === 'organizador-tema' || k === CHAVE_VAULT_ILEGIVEL) localStorage.removeItem(k);
      } catch (err) { /* sem armazenamento */ }
    }
  };
  gravar(); // grava já a migração

  App.ativos = lista => lista.filter(x => !x.excluidoEm);
  const toque = o => { o.atualizadoEm = u.agora(); return o; };

  // ---------- Itens ----------
  const achar = (lista, id) => lista.find(x => x.id === id) || null;
  const proximaOrdem = (lista, filtro) => lista.filter(filtro).reduce((m, x) => Math.max(m, x.ordem || 0), 0) + 1;

  App.itens = {
    criar(dados = {}) {
      const j = App.janela(dados.janelaId) || App.janela('tarefas');
      const it = { ...dados, id: dados.id || u.id('t'), janelaId: j.id, titulo: String(dados.titulo || '').trim(),
        criadoEm: u.agora(), atualizadoEm: u.agora(), excluidoEm: null };
      if (it.ordem == null) it.ordem = 0;
      normalizarItem(it);
      if (dados.ordem == null) it.ordem = proximaOrdem(App.estado.itens, x => x.janelaId === j.id && x.coluna === it.coluna);
      if (dados.ordemLista == null) it.ordemLista = App.estado.itens.reduce((m, x) => x.janelaId === j.id ? Math.max(m, x.ordemLista || 0) : m, 0) + 1;
      App.estado.itens.push(it);
      App.salvar();
      if (it.feito) App.emit('item:concluido', { item: it });
      return it;
    },
    // Vários itens de uma vez (importação): uma gravação e um redesenho. `categorias` = { nome: cor } das que ainda não existem.
    // Devolve { ids, categorias: [nomes criados] }, que `removerLote` desfaz.
    criarLote(lista, { categorias = {} } = {}) {
      const e = App.estado, criadas = [], ids = [];
      for (const nome of Object.keys(categorias)) {
        if (PROIBIDAS.has(nome) || u.tem(e.categorias, nome)) continue;
        e.categorias[nome] = { cor: typeof categorias[nome] === 'string' && COR_OK.test(categorias[nome]) ? categorias[nome] : 'gray', subs: [] };
        criadas.push(nome);
      }
      const ordemMax = new Map(), listaMax = new Map(), usados = new Set(e.itens.map(x => x.id));
      const idLivre = () => { let id = u.id('t'); while (usados.has(id)) id = u.id('t'); usados.add(id); return id; };
      for (const x of e.itens) {
        const c = x.janelaId + '|' + x.coluna;
        ordemMax.set(c, Math.max(ordemMax.get(c) || 0, x.ordem || 0));
        listaMax.set(x.janelaId, Math.max(listaMax.get(x.janelaId) || 0, x.ordemLista || 0));
      }
      for (const dados of lista) {
        const j = App.janela(dados.janelaId) || App.janela('tarefas');
        const it = { ...dados, id: idLivre(), janelaId: j.id, titulo: String(dados.titulo || '').trim(), ordem: 0, ordemLista: 0, criadoEm: u.agora(), atualizadoEm: u.agora(), excluidoEm: null };
        normalizarItem(it);
        const c = it.janelaId + '|' + it.coluna;
        it.ordem = (ordemMax.get(c) || 0) + 1; ordemMax.set(c, it.ordem);
        it.ordemLista = (listaMax.get(it.janelaId) || 0) + 1; listaMax.set(it.janelaId, it.ordemLista);
        e.itens.push(it);
        ids.push(it.id);
      }
      App.salvar();
      return { ids, categorias: criadas };
    },
    // Desfaz `criarLote`: tira só o que ele pôs (itens, e categorias criadas que nenhum outro item usa).
    removerLote({ ids = [], categorias = [] } = {}) {
      const fora = new Set(ids);
      App.estado.itens = App.estado.itens.filter(x => !fora.has(x.id));
      for (const nome of categorias) if (u.tem(App.estado.categorias, nome) && !App.estado.itens.some(x => x.categoria === nome)) delete App.estado.categorias[nome];
      App.salvar();
    },
    atualizar: (id, patch) => App.itens.atualizarLote([{ id, patch }])[0] || null,
    // Vários itens com uma persistência e um 'mudou' só. Devolve os itens achados, na ordem.
    atualizarLote(lista) {
      const feitos = [];
      for (const { id, patch } of lista) {
        const it = achar(App.estado.itens, id);
        if (!it) continue;
        const estava = it.feito, lugarAntes = it.janelaId + '|' + it.coluna;
        Object.assign(it, patch);
        if (!it.noLista && !it.noKanban) it.noLista = true;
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
    concluir: (id, feito = true) => App.itens.atualizar(id, { feito: !!feito }),
    // Põe ou tira o item da Lista ('lista') ou do Kanban ('kanban'). Tirar do último lugar é recusado com toast e devolve false.
    definirLugar(id, lugar, on) {
      const it = achar(App.estado.itens, id);
      if (!it) return false;
      const campo = lugar === 'kanban' ? 'noKanban' : 'noLista', outro = lugar === 'kanban' ? 'noLista' : 'noKanban';
      if (!!it[campo] === !!on) return true;
      if (!on && !it[outro]) { App.toast(App.t('A tarefa precisa ficar na Lista ou no Kanban')); return false; }
      const patch = { [campo]: !!on };
      if (on && lugar === 'kanban' && !it.feito) { // entra no fim da primeira coluna aberta; feita fica na coluna concluída
        const j = App.janela(it.janelaId), col = j && colunaAberta(j);
        if (col) { patch.coluna = col.id; patch.ordem = proximaOrdem(App.estado.itens, x => x.janelaId === it.janelaId && x.coluna === col.id && x !== it); }
      }
      App.itens.atualizar(id, patch);
      return true;
    },
    mover(id, colunaId, ordem) {
      const it = achar(App.estado.itens, id);
      if (!it) return null;
      const patch = { coluna: colunaId };
      patch.ordem = ordem != null ? ordem : proximaOrdem(App.estado.itens, x => x.janelaId === it.janelaId && x.coluna === colunaId && x !== it);
      return App.itens.atualizar(id, patch);
    },
    excluir(id, opc = {}) {
      const it = achar(App.estado.itens, id);
      if (!it || it.excluidoEm) return;
      it.excluidoEm = u.agora();
      toque(it);
      App.salvar();
      if (opc.silencioso) return; // quem exclui em lote mostra um toast só
      const j = App.janela(it.janelaId);
      App.toast(App.t(j && j.id !== 'tarefas' ? 'Item excluído' : 'Tarefa excluída'), { acao: { rotulo: App.t('Desfazer'), fn: () => App.itens.restaurar(id) } });
    },
    restaurar(id) {
      const it = achar(App.estado.itens, id);
      if (!it) return;
      it.excluidoEm = null;
      const j = App.janela(it.janelaId);
      // janela excluída continua excluída: o item sozinho vai para 'tarefas' ("Restaurar janela" traz a janela inteira)
      if (j && j.excluidoEm) { it.janelaId = 'tarefas'; it.coluna = null; reconciliar(it, 'feito'); }
      toque(it);
      App.salvar();
    },
    apagar(id) {
      App.estado.itens = App.estado.itens.filter(x => x.id !== id);
      App.salvar();
    }
  };

  // ---------- Projetos ----------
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
    // Vários projetos com uma persistência e um 'mudou' só. Devolve os projetos achados, na ordem.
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
    excluir(id) {
      const p = achar(App.estado.projetos, id);
      if (!p || p.excluidoEm) return;
      p.excluidoEm = u.agora();
      toque(p);
      App.salvar();
      App.toast(App.t('Projeto excluído'), { acao: { rotulo: App.t('Desfazer'), fn: () => App.projetos.restaurar(id) } });
    },
    restaurar(id) {
      const p = achar(App.estado.projetos, id);
      if (!p) return;
      p.excluidoEm = null;
      toque(p);
      App.salvar();
    },
    apagar(id) {
      App.estado.projetos = App.estado.projetos.filter(x => x.id !== id);
      App.salvar();
    },
    // Projetos "em andamento": colunas com esse nome; sem nenhuma, todas as colunas não concluídas. Início e subtítulo da janela usam a mesma regra.
    andamento() {
      const j = App.janela('projetos');
      let cols = j ? j.colunas.filter(c => c.id === 'andamento' || u.norm(c.nome).includes('andamento')) : [];
      if (!cols.length && j) cols = j.colunas.filter(c => !c.concluida);
      const ids = new Set(cols.map(c => c.id));
      return App.ativos(App.estado.projetos).filter(p => ids.has(p.coluna)).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
    },
    ligadas: p => App.ativos(App.estado.itens).filter(i => i.projetoId === p.id),
    // Progresso: tarefas ligadas concluídas; sem tarefas ligadas, usa as etapas.
    progresso(p) {
      const lig = App.projetos.ligadas(p);
      const base = lig.length ? { lista: lig, fonte: 'tarefas' } : (p.etapas || []).length ? { lista: p.etapas, fonte: 'etapas' } : null;
      if (!base) return { feitas: 0, total: 0, pct: 0, fonte: null };
      const feitas = base.lista.filter(x => x.feito).length;
      return { feitas, total: base.lista.length, pct: Math.round(feitas / base.lista.length * 100), fonte: base.fonte };
    }
  };

  // ---------- Janelas ----------
  const janelasAtivas = () => App.estado.janelas.filter(j => !j.excluidoEm).sort((a, b) => a.ordem - b.ordem);
  App.janelas = Object.assign(janelasAtivas, {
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
        // coluna que virou (ou deixou de ser) "Concluída": os itens dela acompanham agora, não só no próximo carregamento
        if (j.tipo !== 'projetos') {
          const mudou = new Set(j.colunas.filter(c => antes.has(c.id) && antes.get(c.id) !== !!c.concluida).map(c => c.id));
          if (mudou.size) App.estado.itens.filter(i => i.janelaId === id && mudou.has(i.coluna)).forEach(i => { reconciliar(i, 'coluna'); toque(i); });
        }
        // itens ou projetos em colunas removidas voltam para a primeira coluna aberta (ou concluída, se feitos)
        if (j.tipo === 'projetos') {
          App.estado.projetos.filter(p => !ids.has(p.coluna)).forEach(p => { p.coluna = colunaAberta(j).id; toque(p); });
        } else {
          App.estado.itens.filter(i => i.janelaId === id && !ids.has(i.coluna)).forEach(i => { i.coluna = null; reconciliar(i, 'feito'); toque(i); });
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
      App.toast(App.t('Janela excluída'), { acao: { rotulo: App.t('Desfazer'), fn: () => App.janelas.restaurar(id) } });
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

  // ---------- Categorias ----------
  const CORES_CAT = ['indigo', 'yellow', 'teal', 'pink', 'green', 'purple', 'orange', 'blue'];
  App.categorias = {
    // Cria a lista/subcategoria se ainda não existir; quem chama salva depois.
    garantir(nome, sub) {
      nome = String(nome ?? '').trim().slice(0, 60);
      if (!nome || PROIBIDAS.has(nome)) return '';
      const cats = App.estado.categorias, ks = Object.keys(cats);
      if (!u.tem(cats, nome)) {
        const igual = ks.find(n => u.norm(n) === u.norm(nome));
        if (igual) nome = igual;
        else cats[nome] = { cor: CORES_CAT[ks.length % CORES_CAT.length], subs: [], ordem: ks.reduce((m, n) => Number.isFinite(cats[n].ordem) ? Math.max(m, cats[n].ordem + 1) : m, ks.length) };
      }
      sub = String(sub ?? '').trim();
      if (sub && !cats[nome].subs.includes(sub)) cats[nome].subs.push(sub);
      return nome;
    },
    // Nomes na ordem escolhida em Ajustes; sem `ordem` valem a ordem em que foram criadas (o banco não guarda a ordem das chaves).
    nomes() {
      const cats = App.estado.categorias, ks = Object.keys(cats);
      return ks.map((n, i) => [n, Number.isFinite(cats[n].ordem) ? cats[n].ordem : i]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    },
    // Cria categoria nova no fim. Devolve o nome, ou '' se vazio, repetido (sem distinguir maiúsculas) ou reservado.
    criar(nome, dados = {}) {
      nome = String(nome || '').trim().slice(0, 60);
      const cats = App.estado.categorias;
      if (!nome || PROIBIDAS.has(nome) || Object.keys(cats).some(n => u.norm(n) === u.norm(nome))) return '';
      const c = { cor: u.hex(dados.cor) || CORES_CAT[Object.keys(cats).length % CORES_CAT.length], subs: [], ordem: Object.keys(cats).length };
      if (iconeValido(dados.icone)) c.icone = dados.icone;
      cats[nome] = c;
      App.salvar();
      return nome;
    },
    // cor: token ou hex; icone: '' tira o ícone. Só mexe no que vem no patch.
    atualizar(nome, patch) {
      const c = u.tem(App.estado.categorias, nome) && App.estado.categorias[nome];
      if (!c) return false;
      if (patch.cor !== undefined) c.cor = App.CORES.includes(patch.cor) ? patch.cor : (u.hex(patch.cor) || c.cor);
      if (patch.icone !== undefined) { if (iconeValido(patch.icone)) c.icone = patch.icone; else delete c.icone; }
      App.salvar();
      return true;
    },
    // Troca o nome e leva junto as tarefas. Devolve false se o novo nome é vazio ou já existe em outra categoria.
    renomear(nome, novo) {
      novo = String(novo || '').trim().slice(0, 60);
      const cats = App.estado.categorias;
      if (!u.tem(cats, nome) || !novo || PROIBIDAS.has(novo)) return false;
      if (novo === nome) return true;
      if (Object.keys(cats).some(n => n !== nome && u.norm(n) === u.norm(novo))) return false;
      const ordem = App.categorias.nomes();
      cats[novo] = cats[nome];
      delete cats[nome];
      ordem.forEach((n, i) => { cats[n === nome ? novo : n].ordem = i; });
      App.estado.itens.forEach(i => { if (i.categoria === nome) { i.categoria = novo; toque(i); } });
      App.salvar();
      return true;
    },
    // Quantas tarefas ativas usam a categoria.
    uso(nome) { return App.ativos(App.estado.itens).filter(i => i.categoria === nome).length; },
    // Exclui a categoria; as tarefas (também as da Lixeira) ficam sem categoria.
    remover(nome) {
      if (!u.tem(App.estado.categorias, nome)) return 0;
      let n = 0;
      App.estado.itens.forEach(i => { if (i.categoria === nome) { i.categoria = ''; i.subcategoria = ''; toque(i); if (!i.excluidoEm) n++; } });
      delete App.estado.categorias[nome];
      App.categorias.nomes().forEach((m, i) => { App.estado.categorias[m].ordem = i; });
      App.salvar();
      return n;
    },
    // Põe a categoria na posição `para` (0 = primeira) da ordem escolhida.
    mover(nome, para) {
      const lista = App.categorias.nomes(), de = lista.indexOf(nome);
      if (de < 0) return false;
      lista.splice(de, 1);
      lista.splice(Math.max(0, Math.min(lista.length, para)), 0, nome);
      lista.forEach((n, i) => { App.estado.categorias[n].ordem = i; });
      App.salvar();
      return true;
    },
    // Quantas categorias sairiam e quantas tarefas (ativas) ficariam Sem categoria se o conjunto voltasse ao padrão.
    resumoPadrao() {
      const padrao = new Set(CATEGORIAS_PADRAO.map(c => c[0]));
      const sai = new Set(Object.keys(App.estado.categorias).filter(n => !padrao.has(n)));
      return { categorias: sai.size, tarefas: App.ativos(App.estado.itens).filter(i => i.categoria && !padrao.has(i.categoria)).length };
    },
    // Volta ao conjunto padrão. Tarefas de categoria que deixou de existir ficam com categoria ''. Devolve a foto para `restaurar`.
    redefinirPadrao() {
      const foto = { categorias: clone(App.estado.categorias), itens: App.estado.itens.map(i => [i.id, i.categoria, i.subcategoria]) };
      const padrao = Object.fromEntries(CATEGORIAS_PADRAO.map(([nome, cor, ic], ordem) => [nome, { cor, icone: ic, subs: [], ordem }]));
      App.estado.categorias = padrao;
      App.estado.itens.forEach(i => {
        const cat = u.tem(padrao, i.categoria) ? i.categoria : '';
        if (cat !== i.categoria || (i.subcategoria || '') !== '') { i.categoria = cat; i.subcategoria = ''; toque(i); }
      });
      App.salvar();
      return foto;
    },
    restaurar(foto) {
      if (!foto) return;
      App.estado.categorias = clone(foto.categorias);
      const por = new Map(foto.itens.map(x => [x[0], x]));
      App.estado.itens.forEach(i => {
        const x = por.get(i.id);
        if (x && (i.categoria !== x[1] || i.subcategoria !== x[2])) { i.categoria = x[1]; i.subcategoria = x[2]; toque(i); }
      });
      App.salvar();
    }
  };

  // ---------- Exportar / importar ----------
  // Uma só posição de cópia, a do estado de antes da última troca. Devolve false se não coube (disco cheio).
  const backup = () => {
    descarregar(); // a cópia leva o que ainda esperava o fim da microtarefa
    if (!chaveBackup) return true;
    const txt = JSON.stringify(App.estado);
    let antiga = null;
    try {
      try { localStorage.setItem(chaveBackup, txt); } catch (cheio) {
        antiga = localStorage.getItem(chaveBackup);
        if (antiga === null) throw cheio;
        localStorage.removeItem(chaveBackup); // sem espaço para duas cópias: a antiga sai para a nova caber
        localStorage.setItem(chaveBackup, txt);
      }
      try { localStorage.setItem(`${chaveBackup}:em`, JSON.stringify(u.agora())); } catch (semData) { localStorage.removeItem(`${chaveBackup}:em`); }
      return true;
    } catch (err) {
      if (antiga !== null) { try { if (localStorage.getItem(chaveBackup) === null) localStorage.setItem(chaveBackup, antiga); } catch (e2) { App.avisarArmazenamento(); } }
      return false;
    }
  };
  App.backup = backup; // vault.js guarda o estado antes de apagar o Vault
  const trocarEstado = novo => {
    const guardou = bloqueada ? true : backup(); // bloqueada: o estado em memória não é da pessoa, e a cópia dele trocaria uma cópia boa
    bloqueada = false; // trocar é decisão explícita: o texto ilegível já está em CHAVE_CORROMPIDO
    if (!novo.perfil) novo.perfil = clone(App.estado.perfil); // perfil e preferências sobrevivem a importações sem eles
    if (!novo.prefs) novo.prefs = clone(App.estado.prefs);
    if (!novo.vault) novo.vault = App.estado.vault || null; // arquivo sem Vault (ou com Vault recusado) não apaga o que está aqui
    // O registro do aceite dos termos é desta conta, não do arquivo: nem some nem é trocado por ele.
    novo.perfil = { ...novo.perfil };
    if (App.estado.perfil.aceite) novo.perfil.aceite = clone(App.estado.perfil.aceite); else delete novo.perfil.aceite;
    if (COM_CONTA) novo.selos = App.estado.selos || {};
    App.estado = prepararEstado(novo);
    importando = rastreando; // o arquivo substitui tudo: registros dele valem como edição de agora, mesmo com data antiga
    try { App.salvar(); App.salvarAgora(); } finally { importando = false; } // agora: o rastreio lê `importando` ao gravar
    if (App.rota) rotear();
    return guardou;
  };
  App.exportar = () => { const o = clone(App.estado); delete o.selos; return o; };

  // Conta o que a troca faria, por tipo: apaga (hoje ativo e fora do arquivo), mantém (nos dois) e novos (só no arquivo).
  const resumir = novo => {
    const e = App.estado;
    const por = (atuais, vindos, conta) => {
      const ids = new Set(vindos.map(x => x.id).filter(Boolean)), meus = new Set(atuais.map(x => x.id));
      return { apaga: atuais.filter(x => conta(x) && !ids.has(x.id)).length, mantem: atuais.filter(x => ids.has(x.id)).length, novos: vindos.filter(x => !x.id || !meus.has(x.id)).length };
    };
    // Arquivo sem Vault não mexe no daqui (ver trocarEstado). Com Vault de outro salt, as notas daqui saem todas, mesmo as de mesmo id.
    const notas = v => (v && Array.isArray(v.entradas) ? v.entradas : []);
    const vault = novo.vault ? por(notas(e.vault), notas(novo.vault), x => !x.excluidoEm) : { apaga: 0, mantem: 0, novos: 0 };
    if (novo.vault && e.vault && novo.vault.salt !== e.vault.salt) Object.assign(vault, { apaga: notas(e.vault).filter(x => !x.excluidoEm).length, mantem: 0, novos: notas(novo.vault).length });
    return {
      itens: por(e.itens, novo.itens, x => !x.excluidoEm),
      projetos: por(e.projetos, novo.projetos, x => !x.excluidoEm),
      janelas: por(e.janelas.filter(j => !fixaDe(j.id)), novo.janelas.filter(j => !fixaDe(j.id)), x => !x.excluidoEm),
      vault
    };
  };
  // Primeira metade da importação: valida o arquivo e conta o que mudaria. Nada é trocado aqui.
  // Dado de arquivo não é confiável: limparEstado tira chaves perigosas, tipos errados e registros sem conserto.
  App.prepararImportacao = obj => {
    try {
      let novo = null, descartados = 0;
      if (obj && obj.versao === 3 && Array.isArray(obj.itens)) {
        novo = limparEstado(obj);
        const bruto = ['janelas', 'itens', 'projetos'].reduce((s, c) => s + (Array.isArray(obj[c]) ? obj[c].length : 0), 0);
        descartados = Math.max(0, bruto - novo.janelas.length - novo.itens.length - novo.projetos.length);
        if (obj.vault && !novo.vault) descartados++;
        else if (novo.vault && Array.isArray(obj.vault.entradas)) descartados += Math.max(0, obj.vault.entradas.length - novo.vault.entradas.length);
      } else if (obj && Array.isArray(obj.tarefas) && obj.categorias && typeof obj.categorias === 'object') {
        novo = deV2(limparV2(obj));
        descartados = Math.max(0, obj.tarefas.length + (Array.isArray(obj.projetos) ? obj.projetos.length : 0) - novo.itens.length - novo.projetos.length);
      }
      if (novo) return { ok: true, novo, resumo: { ...resumir(novo), descartados, trocaVault: !!(novo.vault && App.estado.vault && novo.vault.salt !== App.estado.vault.salt) } };
    } catch (err) { /* cai em arquivo inválido */ }
    return { ok: false, erro: App.t('Arquivo inválido.') };
  };
  // Segunda metade: só depois de a pessoa ver as contagens e confirmar. { ok, copia }: copia = false se a cópia de segurança não coube.
  // Se os dados mudaram desde a confirmação (ex.: a nuvem trouxe itens), as contagens mostradas estão velhas: atualiza o resumo e não troca.
  App.aplicarImportacao = pronto => {
    const agora = resumir(pronto.novo), visto = pronto.resumo || {};
    if (['itens', 'projetos', 'janelas', 'vault'].some(k => JSON.stringify(agora[k]) !== JSON.stringify(visto[k]))) {
      pronto.resumo = { ...agora, descartados: visto.descartados || 0, trocaVault: !!(pronto.novo.vault && App.estado.vault && pronto.novo.vault.salt !== App.estado.vault.salt) };
      return { ok: false, mudou: true };
    }
    return { ok: true, copia: trocarEstado(pronto.novo) };
  };
  // Cópia de segurança da última troca (importação ou restauração), ou null. Passa pelo mesmo caminho e pela mesma confirmação de um arquivo.
  App.copiaAnterior = () => {
    const c = chaveBackup && lido(chaveBackup);
    if (!c || c.versao !== 3 || !Array.isArray(c.itens)) return null;
    const em = lido(`${chaveBackup}:em`);
    return { dados: c, em: typeof em === 'string' ? em : null };
  };
  App.restaurarExemplo = () => { if (!COM_CONTA) trocarEstado(deV2(globais())); }; // com conta o exemplo nunca entra

  // ---------- Toast ----------
  let toastTimer;
  App.toast = (msg, opc = {}) => {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = '';
    const t = document.createElement('span');
    t.textContent = msg;
    el.append(t);
    if (opc.acao) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = opc.acao.rotulo;
      b.addEventListener('click', () => { el.classList.remove('on'); clearTimeout(toastTimer); opc.acao.fn(); });
      el.append(b);
    }
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), opc.ms || (opc.acao ? 6000 : 2200));
  };
  App.copiar = async txt => {
    try { await navigator.clipboard.writeText(txt); }
    catch (err) {
      const ta = Object.assign(document.createElement('textarea'), { value: txt });
      document.body.append(ta); ta.select();
      try { document.execCommand('copy'); } catch (e2) { /* ok */ }
      ta.remove();
    }
    App.toast(App.t('Copiado'));
  };

  // ---------- Visões e roteador ----------
  const visoes = {};
  App.registrarVisao = (id, def) => { visoes[id] = def; };
  App.kanbanAtivo = j => !!j && j.kanbanAtivo !== false; // Habilitar Kanban da janela (padrão: sim)
  App.rota = null;
  let redesenhando = false;

  // Preferência de visão: 'grade' é guardada como 'lista'. Não dispara 'mudou'.
  App.lembrarVisao = v => {
    App.estado.prefs.visao = v === 'kanban' ? 'kanban' : 'lista';
    persistir();
  };
  // Sufixo de rota para abrir uma janela: '' (lista/grade) ou '/kanban'. Use `#/janela/${encodeURIComponent(id)}${App.visaoPara()}`.
  App.visaoPara = () => {
    const p = App.estado.prefs;
    if (p.trocarLista === 'lista') return '';
    return p.visao === 'kanban' ? '/kanban' : '';
  };

  function resolver(hash) {
    // '#/%' faz decodeURIComponent lançar: link malformado cai no Início em vez de derrubar o primeiro render.
    let partes = null;
    try { partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); } catch (err) { return null; }
    const [a, b, c] = partes;
    if (!a || a === 'inicio') return { visao: 'inicio', params: {}, hash: '#/inicio' };
    if (a === 'janela') {
      const j = App.janela(b);
      if (!j || j.excluidoEm) return null;
      const params = { janela: j, janelaId: j.id };
      const id = encodeURIComponent(j.id); // o id pode ter '/', '#', '?' ou '%': na rota ele vai codificado, e acima volta pelo decodeURIComponent
      if (c === 'kanban' && App.kanbanAtivo(j)) return { visao: 'kanban', params, hash: `#/janela/${id}/kanban` };
      if (c === 'kanban') return { visao: j.tipo === 'projetos' ? 'projetos' : 'lista', params, hash: `#/janela/${id}`, corrigir: true }; // Kanban desligado nesta janela
      return { visao: j.tipo === 'projetos' ? 'projetos' : 'lista', params, hash: `#/janela/${id}` };
    }
    if (['lixeira', 'gastos', 'ajustes', 'vault', 'calendario'].includes(a)) return { visao: a, params: {}, hash: '#/' + a };
    return null;
  }

  function rotear() {
    const r = resolver(location.hash);
    if (!r) {
      const janela = /^#\/?janela\//.test(location.hash);
      history.replaceState(null, '', '#/inicio');
      rotear();
      if (janela) App.toast(App.t('Janela não encontrada'));
      return;
    }
    const el = document.getElementById('view');
    if (r.corrigir) history.replaceState(null, '', r.hash);
    App.rota = r;
    const j = r.params.janela;
    if (j && !redesenhando) { // lembra a última visão usada, sem disparar 'mudou'
      const visao = r.visao === 'kanban' ? 'kanban' : j.tipo === 'projetos' ? 'grade' : 'lista';
      if (j.visao !== visao) { j.visao = visao; persistir(); }
    }
    el.innerHTML = '';
    const v = Object.hasOwn(visoes, r.visao) ? visoes[r.visao] : null;
    if (v) {
      try { v.render(el, r.params); } catch (err) {
        console.error(err); // dado ruim não pode derrubar o app inteiro nem a sincronização
        el.innerHTML = `<div class="em-breve"><h2>${u.esc(App.t('Não foi possível mostrar esta página'))}</h2><p>${u.esc(App.t('Algum dado dela está com problema. Volte ao Início ou recarregue a página.'))}</p><p class="subtitulo erro-detalhe">${u.esc(String((err && err.message) || err))}</p><p><a href="#/inicio">${u.esc(App.t('Ir para o Início'))}</a> · <button type="button" class="link" data-recarregar>${u.esc(App.t('Recarregar'))}</button></p></div>`;
        const rec = el.querySelector('[data-recarregar]');
        if (rec) rec.addEventListener('click', () => location.reload());
      }
    } else el.innerHTML = `<div class="em-breve"><h2>${u.esc(App.t('Página não encontrada'))}</h2></div>`;
    document.title = `${j ? u.nomeJanela(j) : v ? App.t(v.titulo) : App.t('AllNotes')} · ${App.t('AllNotes')}`;
    window.scrollTo(0, 0);
    App.emit('rota', { rota: r });
    if (rastreando) persistir(); // fotografa o que a visão acabou de criar no estado, se criou algo
  }

  // Redesenha a visão atual depois de dados chegarem de fora (nuvem, outra aba), sem mudar de lugar nem subir a página.
  App.redesenhar = () => {
    if (!App.rota) return;
    const r = resolver(location.hash);
    if (!r || r.hash !== App.rota.hash || r.params.janela !== App.rota.params.janela) {
      const y = window.scrollY;
      redesenhando = true; // sem gravar a visão: duas abas em visões diferentes ficariam se regravando sem parar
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
