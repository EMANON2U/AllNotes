/* Núcleo do Organizador v3: estado, migração, eventos, utilitários, CRUD, toast, roteador. */
(function () {
  'use strict';

  const App = window.App = {};
  const CHAVE = 'organizador-v3', CHAVE_V2 = 'organizador-v2', CHAVE_V1 = 'minhas-tarefas-v1', CHAVE_BACKUP = 'organizador-v3-backup';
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
    const base = (dic && dic[texto]) || texto;
    return vars ? base.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : base;
  };

  // ---------- Ícones ----------
  const svg = (p, w = 1.8) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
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
    x: svg('<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>', 2),
    check: svg('<path d="M5 10.5l3.3 3.2L15 6.8"/>', 2.6),
    search: svg('<circle cx="8.8" cy="8.8" r="5.3"/><path d="m13 13 4 4"/>'),
    copy: svg('<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 4.5V4a1.5 1.5 0 0 0-1.5-1.5h-7A1.5 1.5 0 0 0 3 4v7.5A1.5 1.5 0 0 0 4.5 13H5"/>'),
    ext: svg('<path d="M11 3.5h5.5V9M16.5 3.5 9 11"/><path d="M14 12v3a1.5 1.5 0 0 1-1.5 1.5h-7.5A1.5 1.5 0 0 1 3.5 15V7.5A1.5 1.5 0 0 1 5 6h3"/>'),
    cal: svg('<rect x="3" y="4.5" width="14" height="12.5" rx="2.5"/><path d="M3 8.5h14M7 2.5v3.5M13 2.5v3.5"/>'),
    clock: svg('<circle cx="10" cy="10" r="7"/><path d="M10 6v4l2.6 1.8"/>'),
    lista: LISTA_SVG, list: LISTA_SVG,
    kanban: svg('<rect x="3" y="3.5" width="4.2" height="13" rx="1.3"/><rect x="8" y="3.5" width="4.2" height="8" rx="1.3"/><rect x="13" y="3.5" width="4" height="10.5" rx="1.3"/>'),
    grade: svg('<rect x="3" y="3" width="6" height="6" rx="1.6"/><rect x="11" y="3" width="6" height="6" rx="1.6"/><rect x="3" y="11" width="6" height="6" rx="1.6"/><rect x="11" y="11" width="6" height="6" rx="1.6"/>'),
    estrela: svg('<path d="m10 3 2.1 4.4 4.8.6-3.5 3.3.9 4.8L10 13.8 5.7 16.1l.9-4.8L3.1 8l4.8-.6z"/>'),
    livro: svg('<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H16v12.5H5.5A1.5 1.5 0 0 0 4 17z"/><path d="M4 17V4.5M7.5 6.5h5"/>'),
    coracao: svg('<path d="M10 16.5S3.5 12.6 3.5 8A3.2 3.2 0 0 1 10 6.8 3.2 3.2 0 0 1 16.5 8c0 4.6-6.5 8.5-6.5 8.5z"/>'),
    carrinho: svg('<path d="M3 4h2.2l1.7 8.2h7.6L16 6.5H6"/><circle cx="8" cy="15.5" r="1.1"/><circle cx="14" cy="15.5" r="1.1"/>'),
    maleta: svg('<rect x="3" y="6.5" width="14" height="10" rx="2"/><path d="M7.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 12.5 5v1.5M3 11h14"/>'),
    raio: svg('<path d="M11 2.5 4.5 11H10l-1 6.5L15.5 9H10z"/>'),
    janela: svg('<rect x="3" y="4" width="14" height="12" rx="2.5"/><path d="M3 8h14"/>')
  };
  App.ICONES_JANELA = ['janela', 'lista', 'estrela', 'casa', 'livro', 'coracao', 'carrinho', 'maleta', 'raio'];
  App.CORES = ['blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'teal', 'gray'];

  // ---------- Utilitários ----------
  const REPETE = {
    diaria: ['Repete diariamente', 'Repete a cada {n} dias'], semanal: ['Repete semanalmente', 'Repete a cada {n} semanas'],
    mensal: ['Repete mensalmente', 'Repete a cada {n} meses'], anual: ['Repete anualmente', 'Repete a cada {n} anos']
  };
  const prefs = () => (App.estado && App.estado.prefs) || {};
  const sepData = ordem => ordem === 'ymd' ? '-' : '/';
  const ordensLocale = {};
  const PASTEIS = { blue: 'blue', indigo: 'purple', purple: 'purple', green: 'green', teal: 'green', pink: 'pink', red: 'pink', orange: 'orange', yellow: 'yellow', gray: 'gray', graphite: 'gray' };
  const u = App.u = {
    esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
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
    // Texto na ordem ativa (completo, ou só dia e mês) -> 'YYYY-MM-DD' (null se inválida). Sem ano: ano atual, ou o próximo se a data já passou.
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
      if (!ano && dt.getMonth() === mes - 1 && dt.getDate() === d && u.iso(dt) < u.hoje()) { a++; dt = new Date(a, mes - 1, d); }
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
    nomeJanela: j => FIXAS[j.id] && j.nome === FIXAS[j.id]().nome ? App.t(j.nome) : j.nome,
    nomeColuna: (j, c) => NOMES_COLUNAS[j.id] && NOMES_COLUNAS[j.id][c.id] === c.nome ? App.t(c.nome) : c.nome,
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
    dataCurta: s => s ? u.fmtData(s) : '—',
    brl: n => 'R$ ' + Number(n).toLocaleString(u.locale),
    faixa(min, max) {
      if (min == null) min = max;
      if (max == null) max = min;
      return min === max ? u.brl(min) : `${u.brl(min)} – ${Number(max).toLocaleString(u.locale)}`;
    },
    cv: c => !c ? 'var(--gray)' : /^(#|rgb|hsl|var\()/.test(c) ? c : `var(--${c})`,
    pastel: c => PASTEIS[c] ? `var(--pastel-${PASTEIS[c]})` : `color-mix(in srgb, ${u.cv(c)} 24%, var(--card-solido))`,
    id: prefixo => (prefixo || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    agora: () => new Date().toISOString(),
    icone: nome => ICONES[nome] || ICONES.janela,
    repeticao(r) {
      if (!r || !REPETE[r.freq]) return '';
      const [um, varios] = REPETE[r.freq];
      const n = Math.max(1, Number(r.intervalo) || 1);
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
  const STATUS_V2 = { ideia: 'ideia', 'em andamento': 'andamento', andamento: 'andamento', pausado: 'pausado', concluido: 'concluido' };
  const colunaConcluida = j => j.colunas.find(c => c.concluida);
  const colunaAberta = j => j.colunas.find(c => !c.concluida) || j.colunas[0];

  // ---------- Normalização e migração ----------
  function itemBase() {
    return { janelaId: 'tarefas', titulo: '', notas: '', categoria: '', subcategoria: '', data: null, prioridade: 'nenhuma',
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
    if (typeof novo.categoria !== 'string') novo.categoria = '';
    if (novo.categoria && !e.categorias[novo.categoria]) e.categorias[novo.categoria] = { cor: 'gray', subs: [] };
    novo.subcategoria = novo.subcategoria || '';
    Object.assign(it, novo);
    for (const k of Object.keys(it)) if (!(k in novo)) delete it[k];
    reconciliar(it, it.coluna ? 'coluna' : 'feito');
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
      const chave = STATUS_V2[u.norm(novo.status)];
      const porNome = j.colunas.find(c => u.norm(c.nome) === u.norm(novo.status));
      novo.coluna = (j.colunas.find(c => c.id === chave) || porNome || colunaAberta(j)).id;
    }
    delete novo.status;
    if (!novo.atualizadoEm) novo.atualizadoEm = novo.atualizado ? new Date(novo.atualizado + 'T12:00:00').toISOString() : agora;
    delete novo.atualizado;
    novo.criadoEm = novo.criadoEm || novo.atualizadoEm;
    novo.excluidoEm = novo.excluidoEm || null;
    if (!Array.isArray(novo.etapas)) novo.etapas = [];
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
    if (!e.perfil || typeof e.perfil !== 'object') e.perfil = {};
    if (typeof e.perfil.nome !== 'string') e.perfil.nome = '';
    if (!e.prefs || typeof e.prefs !== 'object') e.prefs = {};
    if (e.prefs.trocarLista !== 'lista') e.prefs.trocarLista = 'manter';
    if (e.prefs.visao !== 'kanban') e.prefs.visao = 'lista';
    if (!['auto', 'pt', 'en'].includes(e.prefs.idioma)) e.prefs.idioma = 'auto';
    if (!['auto', 'claro', 'escuro'].includes(e.prefs.tema)) e.prefs.tema = 'auto';
    if (!['auto', 'dmy', 'mdy', 'ymd'].includes(e.prefs.formatoData)) e.prefs.formatoData = 'auto';
    if (!['auto', '24', '12'].includes(e.prefs.formatoHora)) e.prefs.formatoHora = 'auto';
    const agora = u.agora();
    for (const id of Object.keys(FIXAS)) if (!e.janelas.some(j => j.id === id)) e.janelas.push(FIXAS[id]());
    e.janelas.forEach((j, i) => {
      const fixa = FIXAS[j.id] && FIXAS[j.id]();
      j.tipo = fixa ? fixa.tipo : (j.tipo || 'custom');
      j.nome = j.nome || (fixa ? fixa.nome : 'Janela');
      j.icone = j.icone || (fixa ? fixa.icone : 'janela');
      j.cor = j.cor || (fixa ? fixa.cor : 'blue');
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
  const lido = k => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch (err) { return null; } };

  function prepararEstado(e) {
    const antes = App.estado;
    App.estado = e;
    normalizar(e);
    App.estado = antes || e;
    return e;
  }

  function carregar() {
    const v3 = lido(CHAVE);
    if (v3 && v3.versao === 3 && Array.isArray(v3.itens)) return prepararEstado(v3);
    const v2 = lido(CHAVE_V2);
    if (v2 && Array.isArray(v2.tarefas)) return prepararEstado(deV2(v2));
    const v1 = lido(CHAVE_V1);
    if (v1 && Array.isArray(v1.tarefas)) {
      const cats = v1.categorias || {};
      for (const [nome, c] of Object.entries(cats)) c.cor = (window.CATEGORIAS && window.CATEGORIAS[nome] && window.CATEGORIAS[nome].cor) || 'gray';
      return prepararEstado(deV2({ categorias: cats, tarefas: v1.tarefas, projetos: globais().projetos }));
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
  const persistir = () => { try { localStorage.setItem(CHAVE, JSON.stringify(App.estado)); } catch (err) { /* sem armazenamento */ } };
  App.salvar = () => { persistir(); App.emit('mudou'); };
  persistir(); // grava já a migração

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
    atualizar(id, patch) {
      const it = achar(App.estado.itens, id);
      if (!it) return null;
      const estava = it.feito;
      Object.assign(it, patch);
      if ('janelaId' in patch && !App.janela(it.janelaId)) it.janelaId = 'tarefas';
      reconciliar(it, 'coluna' in patch ? 'coluna' : 'feito' in patch ? 'feito' : null);
      toque(it);
      App.salvar();
      if (!estava && it.feito) App.emit('item:concluido', { item: it });
      if (estava && !it.feito) App.emit('item:reaberto', { item: it });
      return it;
    },
    concluir: (id, feito = true) => App.itens.atualizar(id, { feito: !!feito }),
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
      App.emit('item:excluido', { item: it });
      if (opc.silencioso) return; // quem exclui em lote mostra um toast só
      const j = App.janela(it.janelaId);
      App.toast(App.t(j && j.id !== 'tarefas' ? 'Item excluído' : 'Tarefa excluída'), { acao: { rotulo: App.t('Desfazer'), fn: () => App.itens.restaurar(id) } });
    },
    restaurar(id) {
      const it = achar(App.estado.itens, id);
      if (!it) return;
      it.excluidoEm = null;
      const j = App.janela(it.janelaId);
      if (j && j.excluidoEm) { j.excluidoEm = null; toque(j); }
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
    atualizar(id, patch) {
      const p = achar(App.estado.projetos, id);
      if (!p) return null;
      Object.assign(p, patch);
      toque(p);
      App.salvar();
      return p;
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
      App.emit('projeto:excluido', { projeto: p });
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
      const j = { id: u.id('j'), nome: String(dados.nome || 'Nova janela').trim(), tipo: 'custom', icone: dados.icone || 'janela', cor: dados.cor || 'blue',
        ordem: App.estado.janelas.reduce((m, x) => Math.max(m, x.ordem || 0), 0) + 1, visao: 'lista',
        colunas: dados.colunas && dados.colunas.length ? dados.colunas : colunasTarefas(), atualizadoEm: u.agora(), excluidoEm: null };
      App.estado.janelas.push(j);
      App.salvar();
      return j;
    },
    atualizar(id, patch) {
      const j = App.janela(id);
      if (!j) return null;
      Object.assign(j, patch);
      if (patch.colunas) {
        const ids = new Set(j.colunas.map(c => c.id));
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
      if (!j || FIXAS[id] || j.excluidoEm) return false;
      const ts = j.excluidoEm = u.agora();
      toque(j);
      App.estado.itens.filter(i => i.janelaId === id && !i.excluidoEm).forEach(i => { i.excluidoEm = ts; });
      App.salvar();
      if (App.rota && App.rota.params && App.rota.params.janelaId === id) App.ir('/inicio');
      App.toast(App.t('Janela excluída'), { acao: { rotulo: App.t('Desfazer'), fn: () => App.janelas.restaurar(id) } });
      return true;
    },
    restaurar(id) {
      const j = App.janela(id);
      if (!j || !j.excluidoEm) return;
      App.estado.itens.filter(i => i.janelaId === id && i.excluidoEm === j.excluidoEm).forEach(i => { i.excluidoEm = null; });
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
      const cats = App.estado.categorias;
      if (!cats[nome]) cats[nome] = { cor: CORES_CAT[Object.keys(cats).length % CORES_CAT.length], subs: [] };
      if (sub && !cats[nome].subs.includes(sub)) cats[nome].subs.push(sub);
      return nome;
    }
  };

  // ---------- Exportar / importar ----------
  const backup = () => { try { localStorage.setItem(CHAVE_BACKUP, JSON.stringify(App.estado)); } catch (err) { /* ok */ } };
  const trocarEstado = novo => {
    backup();
    if (!novo.perfil) novo.perfil = clone(App.estado.perfil); // perfil e preferências sobrevivem a importações sem eles
    if (!novo.prefs) novo.prefs = clone(App.estado.prefs);
    App.estado = prepararEstado(novo); App.salvar(); if (App.rota) rotear(); };
  App.exportar = () => clone(App.estado);
  App.importar = obj => {
    if (obj && obj.versao === 3 && Array.isArray(obj.itens)) { trocarEstado(clone(obj)); return { ok: true }; }
    if (obj && Array.isArray(obj.tarefas) && obj.categorias && typeof obj.categorias === 'object') { trocarEstado(deV2(clone(obj))); return { ok: true }; }
    return { ok: false, erro: App.t('Arquivo inválido.') };
  };
  App.restaurarExemplo = () => trocarEstado(deV2(globais()));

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
    toastTimer = setTimeout(() => el.classList.remove('on'), opc.acao ? 6000 : 2200);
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
  App.rota = null;
  App.rotaAnterior = null;

  // Preferência de visão: 'grade' é guardada como 'lista'. Não dispara 'mudou'.
  App.lembrarVisao = v => {
    App.estado.prefs.visao = v === 'kanban' ? 'kanban' : 'lista';
    persistir();
  };
  // Sufixo de rota para abrir uma janela: '' (lista/grade) ou '/kanban'. Aceita janela ou id; use `#/janela/${id}${App.visaoPara(j)}`.
  App.visaoPara = janela => {
    const p = App.estado.prefs;
    if (p.trocarLista === 'lista') return '';
    return p.visao === 'kanban' ? '/kanban' : '';
  };

  function resolver(hash) {
    const [a, b, c] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    if (!a || a === 'inicio') return { visao: 'inicio', params: {}, hash: '#/inicio' };
    if (a === 'janela') {
      const j = App.janela(b);
      if (!j || j.excluidoEm) return null;
      const params = { janela: j, janelaId: j.id };
      if (c === 'kanban') return { visao: 'kanban', params, hash: `#/janela/${j.id}/kanban` };
      return { visao: j.tipo === 'projetos' ? 'projetos' : 'lista', params, hash: `#/janela/${j.id}` };
    }
    if (['lixeira', 'gastos', 'ajustes'].includes(a)) return { visao: a, params: {}, hash: '#/' + a };
    return null;
  }

  function rotear() {
    const r = resolver(location.hash);
    if (!r) { history.replaceState(null, '', '#/inicio'); return rotear(); }
    const el = document.getElementById('view');
    if (App.rota && App.rota.hash !== r.hash) App.rotaAnterior = App.rota.hash;
    App.rota = r;
    const j = r.params.janela;
    if (j) { // lembra a última visão usada, sem disparar 'mudou'
      const visao = r.visao === 'kanban' ? 'kanban' : j.tipo === 'projetos' ? 'grade' : 'lista';
      if (j.visao !== visao) { j.visao = visao; persistir(); }
    }
    el.innerHTML = '';
    const v = visoes[r.visao];
    if (v) v.render(el, r.params);
    else el.innerHTML = `<div class="em-breve"><h2>${u.esc(App.t('Página não encontrada'))}</h2></div>`;
    document.title = `${j ? u.nomeJanela(j) : v ? App.t(v.titulo) : App.t('Organizador')} · ${App.t('Organizador')}`;
    window.scrollTo(0, 0);
    App.emit('rota', { rota: r });
  }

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
