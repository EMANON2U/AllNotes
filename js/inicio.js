/* Visão Início: dashboard personalizável (data e hora, semana, estatísticas, projetos em andamento). */
(function () {
  'use strict';
  const { esc, icone, hoje, iso, parse, pl, T, movel, reduzMovimento: reduzido, pesoPrioridade: peso } = App.u;

  // Grade fina: COLS colunas fluidas × linhas de LINHA px. Posição e tamanho dos widgets em unidades da grade.
  const COLS = 48;
  const LINHA = 8;
  const IMA = 10;   // px: distância em que as bordas se atraem
  const MAXH = 240; // altura máxima, em linhas
  const LEGADO = { P: 4, M: 8, G: 12 }; // tamanhos antigos = colunas de uma grade de 12

  // tam = tamanho antigo padrão (só para migrar); w/h = tamanho de um widget novo; min = menor tamanho em que o conteúdo ainda serve
  const TIPOS = {
    relogio: { nome: 'Data e hora', desc: 'Relógio e data de hoje', icone: 'clock', tam: 'P', w: 16, h: 24, min: { w: 12, h: 18 } },
    semana: { nome: 'Semana', desc: 'Tarefas dos 7 dias', icone: 'cal', tam: 'M', w: 32, h: 56, min: { w: 22, h: 24 } },
    estatisticas: { nome: 'Estatísticas', desc: 'Concluídas, atrasadas e para hoje', icone: 'tarefas', tam: 'P', w: 16, h: 40, min: { w: 12, h: 24 } },
    projetos: { nome: 'Projetos em andamento', desc: 'Cartões com progresso', icone: 'projetos', tam: 'M', w: 32, h: 38, min: { w: 14, h: 20 } },
    fotos: { nome: 'Fotos', desc: 'Álbum com troca suave', icone: 'estrela', tam: 'P', w: 16, h: 32, min: { w: 12, h: 16 }, opcional: true } // opcional: fora do painel padrão
  };
  // tipo e tamanho vêm de dado salvo ou importado: só vale chave própria ('toString' e afins herdam de Object.prototype).
  const tipoDe = t => (typeof t === 'string' && Object.hasOwn(TIPOS, t) ? TIPOS[t] : null);
  const legado = t => (typeof t === 'string' && Object.hasOwn(LEGADO, t) ? LEGADO[t] : undefined);
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  Object.assign(App.I18N.en, {
    'Mover widget {nome}. Arraste ou use as setas do teclado (Shift = 4 passos)': 'Move widget {nome}. Drag or use the arrow keys (Shift = 4 steps)',
    'Arraste ou use as setas': 'Drag or use the arrow keys',
    'Redimensionar widget {nome}: largura. Use as setas esquerda e direita (Shift = 4 passos)': 'Resize widget {nome}: width. Use the left and right arrow keys (Shift = 4 steps)',
    'Redimensionar widget {nome}: altura. Use as setas para cima e para baixo (Shift = 4 passos)': 'Resize widget {nome}: height. Use the up and down arrow keys (Shift = 4 steps)',
    'Redimensionar widget {nome}: largura e altura. Use as setas (Shift = 4 passos)': 'Resize widget {nome}: width and height. Use the arrow keys (Shift = 4 steps)',
    'Redimensionar widget {nome}: borda esquerda. Use as setas esquerda e direita (Shift = 4 passos)': 'Resize widget {nome}: left edge. Use the left and right arrow keys (Shift = 4 steps)',
    'Redimensionar widget {nome}: borda de cima. Use as setas para cima e para baixo (Shift = 4 passos)': 'Resize widget {nome}: top edge. Use the up and down arrow keys (Shift = 4 steps)',
    'Redimensionar widget {nome}: canto superior esquerdo. Use as setas (Shift = 4 passos)': 'Resize widget {nome}: top left corner. Use the arrow keys (Shift = 4 steps)',
    'Redimensionar widget {nome}: canto superior direito. Use as setas (Shift = 4 passos)': 'Resize widget {nome}: top right corner. Use the arrow keys (Shift = 4 steps)',
    'Redimensionar widget {nome}: canto inferior esquerdo. Use as setas (Shift = 4 passos)': 'Resize widget {nome}: bottom left corner. Use the arrow keys (Shift = 4 steps)',
    'Widget {nome} movido: coluna {x} de {n}, linha {y}': 'Widget {nome} moved: column {x} of {n}, row {y}',
    'Widget {nome} redimensionado: largura {w} de {n} colunas, altura {h} linhas': 'Widget {nome} resized: width {w} of {n} columns, height {h} rows',
    'Widget {nome} adicionado': 'Widget {nome} added',
    'Widget {nome} removido': 'Widget {nome} removed',
    'Remover widget {nome}': 'Remove widget {nome}',
    'Remover': 'Remove',
    'Fotos': 'Photos',
    'Álbum com troca suave': 'Album with a soft fade',
    'Carregando fotos…': 'Loading photos…',
    'Nenhuma foto. Use Personalizar para adicionar.': 'No photos. Use Customize to add some.',
    'Adicionar foto': 'Add photo',
    'Remover foto {n}': 'Remove photo {n}',
    'Foto {n} de {total}': 'Photo {n} of {total}',
    'Foto adicionada': 'Photo added',
    'Foto removida': 'Photo removed',
    'Widgets do painel': 'Dashboard widgets',
    'Reordenar widget {nome}: segure e arraste': 'Reorder widget {nome}: press and drag',
    'Segure e arraste': 'Press and drag',
    'Tamanho': 'Size', 'Meio': 'Half', 'Cheio': 'Full',
    'Mover para cima': 'Move up', 'Mover para baixo': 'Move down', 'Tamanho: meio': 'Size: half', 'Tamanho: cheio': 'Size: full',
    'Personalização descartada': 'Customization discarded',
    'Nenhum widget no painel. Use “Adicionar widget” para começar.': 'No widgets on the dashboard. Use “Add widget” to start.'
  });

  const sv = (p, w = 2) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const SETA_E = sv('<path d="m12 5-5 5 5 5"/>');
  const SETA_D = sv('<path d="m8 5 5 5-5 5"/>');
  const ALCA = icone('alca');

  // ---------- Estado da visão (só memória; o layout fica em App.estado.painel) ----------
  let atual = null, relogio = null;
  let editando = false, menuAberto = false, subTipos = false, focoMenu = false;
  let semanaOff = 0, diaSel = null;
  let novoId = null, recemId = null, arrastando = null, aviso = '', focoPend = null, diaRender = '';
  let fotoIdx = 0, fotoTick = 0, fotoAviso = '', fotoOcupada = false;
  // Personalizar trabalha num rascunho em memória: nada do layout é gravado nem sincronizado antes de Concluir; sair de outro jeito descarta.
  let rascunho = null, instantaneo = '';
  const assinaturaLayout = p => JSON.stringify([p.widgets, p.cel || null]);

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const fmt = (dia, opc) => parse(dia).toLocaleDateString(App.u.locale, opc);
  const horaTxt = d => App.u.fmtHora(d, { seg: true });
  const fmtData = v => App.u.fmtData(v);
  const diaTxt = dia => `${cap(fmt(dia, { weekday: 'long' }))}, ${fmtData(dia)}`;
  const dataTxt = d => diaTxt(iso(d));
  const tituloData = d => {
    const sem = cap(d.toLocaleDateString(App.u.locale, { weekday: 'long' }).replace(/-feira$/, ''));
    return `${sem}, ${d.toLocaleDateString(App.u.locale, { day: 'numeric', month: 'long' })}`;
  };
  const VISTO = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5.5 10.5l3 3L14.5 7"/></svg>';

  // ---------- Layout persistido ----------
  // widget = { id, tipo, x, y, w, h } em unidades da grade (x: coluna 0–47, y: linha de 8px).
  const bate = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const porPosicao = (a, b) => a.y - b.y || a.x - b.x;
  const clonar = ws => ws.map(w => ({ ...w }));
  const geomValida = w => [w.x, w.y, w.w, w.h].every(Number.isFinite);

  // Mantém o widget dentro da grade e no mínimo do tipo.
  function ajustar(w) {
    const m = TIPOS[w.tipo].min;
    w.w = clamp(Math.round(w.w), m.w, COLS);
    w.h = clamp(Math.round(w.h), m.h, MAXH);
    w.x = clamp(Math.round(w.x), 0, COLS - w.w);
    w.y = Math.max(0, Math.round(w.y));
  }

  // Resolve colisões em ws (muda x/y dos objetos). `fixo` não se move. Quem colide desce; com `subir`, os demais também sobem até encostar.
  function resolver(ws, fixo, subir) {
    const postos = fixo ? [fixo] : [];
    ws.filter(w => w !== fixo).sort(porPosicao).forEach(w => {
      const livre = y => !postos.some(o => bate({ x: w.x, y, w: w.w, h: w.h }, o));
      if (livre(w.y)) { if (subir) while (w.y > 0 && livre(w.y - 1)) w.y--; }
      else while (!livre(w.y)) w.y++;
      postos.push(w);
    });
  }

  // Sem buracos: cada widget sobe e vai para a esquerda até encostar em outro (ou na borda). Só muda x/y, nunca w/h: o tamanho
  // que a pessoa escolheu não é desfeito. Idempotente: repetir não muda nada. Muda x/y dos objetos de ws.
  function fechar(ws) {
    const livre = (w, x, y) => !ws.some(o => o !== w && bate({ x, y, w: w.w, h: w.h }, o));
    for (let mexeu = true, volta = 0; mexeu && volta < 400; volta++) {
      mexeu = false;
      ws.slice().sort(porPosicao).forEach(w => {
        while (w.y > 0 && livre(w, w.x, w.y - 1)) { w.y--; mexeu = true; }
        while (w.x > 0 && livre(w, w.x - 1, w.y)) { w.x--; mexeu = true; }
      });
    }
  }

  // Espaço `livre` ({x,y,w,h}) que um widget deixou (encolheu ou saiu): quem encostava na borda direita dele, nas mesmas linhas,
  // cresce para a esquerda até o próximo obstáculo. Sem vizinho à direita nada cresce. `sem` (o widget que encolheu) não é preenchido.
  function preencher(ws, livre, sem) {
    const borda = livre.x + livre.w;
    ws.forEach(o => {
      if (o === sem || o.x !== borda || o.y >= livre.y + livre.h || livre.y >= o.y + o.h) return;
      const lim = ws.reduce((m, p) => (p !== o && p.x + p.w <= o.x && p.y < o.y + o.h && o.y < p.y + p.h ? Math.max(m, p.x + p.w) : m), 0);
      if (lim < o.x) { o.w += o.x - lim; o.x = lim; }
    });
  }

  // Primeiro lugar livre (linha a linha, da esquerda para a direita) para um widget de tamanho w.w × w.h.
  function achar(w, ws) {
    for (let y = 0; ; y++) {
      for (let x = 0; x <= COLS - w.w; x++) {
        if (!ws.some(o => bate({ x, y, w: w.w, h: w.h }, o))) { w.x = x; w.y = y; return; }
      }
    }
  }

  // Layout antigo (P/M/G em grade de 12 colunas, fluxo denso) → posições novas com o mesmo arranjo.
  // Cada faixa tem a altura do maior widget dela, como a grade antiga esticava os cartões.
  // `enxuto` (só o painel padrão, nunca um layout salvo): Data e hora e Semana nascem ~25% mais baixos, sem passar do mínimo do tipo.
  const ENXUTOS = ['relogio', 'semana'];
  const altPadrao = (tipo, enxuto) => enxuto && ENXUTOS.includes(tipo) ? Math.max(TIPOS[tipo].min.h, Math.round(TIPOS[tipo].h * 0.75)) : TIPOS[tipo].h;
  function migrarLegado(ws, enxuto) {
    const ocup = [];
    const pos = ws.map(w => {
      const span = Math.max(legado(w.tamanho) || LEGADO[TIPOS[w.tipo].tam], Math.ceil(TIPOS[w.tipo].min.w / 4)); // nunca abaixo do mínimo do tipo
      for (let r = 0; ; r++) {
        const linha = ocup[r] || (ocup[r] = Array(12).fill(false));
        for (let c = 0; c + span <= 12; c++) {
          if (linha.slice(c, c + span).every(o => !o)) { linha.fill(true, c, c + span); return { r, c, span }; }
        }
      }
    });
    const alt = [];
    pos.forEach((p, i) => { alt[p.r] = Math.max(alt[p.r] || 0, altPadrao(ws[i].tipo, enxuto)); });
    const topo = [];
    let acc = 0;
    for (let r = 0; r < alt.length; r++) { topo[r] = acc; acc += alt[r] || 0; }
    ws.forEach((w, i) => {
      const p = pos[i];
      w.x = p.c * 4; w.y = topo[p.r]; w.w = p.span * 4; w.h = alt[p.r];
    });
  }

  const padrao = () => {
    const ws = Object.keys(TIPOS).filter(t => !TIPOS[t].opcional).map(t => ({ id: t, tipo: t, tamanho: TIPOS[t].tam }));
    migrarLegado(ws, true);
    ws.forEach(w => { delete w.tamanho; });
    return ws;
  };

  // Widget que esta versão não desenha: tem tipo (texto) que não está em TIPOS, vindo de uma versão mais nova. Fica no dado como está.
  const desconhecido = w => !!w && typeof w === 'object' && typeof w.tipo === 'string' && !tipoDe(w.tipo);

  // Lê o layout salvo e devolve uma cópia normalizada, só com os widgets conhecidos. NÃO mexe em estado.painel: desenhar o Início não
  // pode regravar o layout (isso carimbaria uma edição nova e apagaria o que outro aparelho acrescentou). Quem muda o layout chama gravar(p).
  // Só recai no padrão se não houver layout aproveitável.
  function painel() {
    if (editando && rascunho) return { ...rascunho, widgets: clonar(rascunho.widgets) };
    const e = App.estado;
    const bruto = e.painel && Array.isArray(e.painel.widgets) ? e.painel.widgets : null;
    const validos = bruto ? bruto.filter(w => w && typeof w === 'object' && tipoDe(w.tipo)) : [];
    const p = { ...(e.painel || {}), widgets: [] };
    if (!bruto || (!validos.length && bruto.length && !bruto.some(desconhecido))) p.widgets = padrao();
    else p.widgets = clonar(validos);
    const vistos = new Set(bruto ? bruto.filter(desconhecido).map(w => w.id) : []);
    p.widgets.forEach(w => { // id repetido ou ausente ganha um derivado do tipo (estável entre desenhos; o gravado muda só ao gravar)
      if (typeof w.id !== 'string' || !w.id || vistos.has(w.id)) {
        let id = w.tipo;
        for (let n = 2; vistos.has(id); n++) id = `${w.tipo}-${n}`;
        w.id = id;
      }
      vistos.add(w.id);
    });
    const com = p.widgets.filter(geomValida);
    const sem = p.widgets.filter(w => !geomValida(w));
    if (!com.length) migrarLegado(sem);
    else {
      com.forEach(ajustar);
      resolver(com, null, false);
      sem.forEach(w => {
        const t = TIPOS[w.tipo];
        w.w = legado(w.tamanho) ? legado(w.tamanho) * 4 : t.w;
        w.h = t.h;
        achar(w, com);
        com.push(w);
      });
    }
    p.widgets.forEach(w => { delete w.tamanho; });
    return p;
  }

  // Grava o layout `p` (de painel(), já alterado) em estado.painel, com os widgets desconhecidos de volta no fim.
  function gravar(p) {
    if (editando) { rascunho = { ...p, widgets: clonar(p.widgets) }; desenhar(); return; } // editando: só o rascunho muda
    const e = App.estado;
    const antigos = e.painel && Array.isArray(e.painel.widgets) ? e.painel.widgets : [];
    e.painel = { ...p, widgets: [...p.widgets, ...antigos.filter(desconhecido)] };
    App.salvar();
  }

  // ---------- Celular: ordem e tamanho próprios (painel.cel); o conjunto de widgets é o mesmo do desktop ----------
  // Sem cel, deriva do desktop: ordem por posição, largura >= 32 colunas = cheio. Semana e Projetos só cabem cheios.
  const SO_CHEIO = ['semana', 'projetos'];
  function celDe(p) {
    const base = p.widgets.slice().sort(porPosicao);
    const c = p.cel && typeof p.cel === 'object' ? p.cel : {};
    const ordem = [];
    if (Array.isArray(c.ordem)) c.ordem.forEach(id => { if (typeof id === 'string' && !ordem.includes(id) && base.some(w => w.id === id)) ordem.push(id); });
    base.forEach(w => { if (!ordem.includes(w.id)) ordem.push(w.id); });
    const t0 = c.tam && typeof c.tam === 'object' ? c.tam : {};
    const tam = {};
    base.forEach(w => {
      const v = Object.hasOwn(t0, w.id) ? t0[w.id] : null;
      tam[w.id] = SO_CHEIO.includes(w.tipo) ? 'cheio' : v === 'meio' || v === 'cheio' ? v : (w.w >= 32 ? 'cheio' : 'meio');
    });
    return { ordem, tam };
  }
  // Muda ordem/tamanho no painel (no rascunho, se editando). fn recebe { ordem, tam } completos.
  function editarCel(fn, aviso1) {
    const p = painel();
    const c = celDe(p);
    fn(c);
    p.cel = c;
    if (aviso1) aviso = aviso1;
    gravar(p);
  }
  function moverCel(id, dir) {
    focoPend = `m:${id}`;
    editarCel(c => {
      const i = c.ordem.indexOf(id), j = i + dir;
      if (i < 0 || j < 0 || j >= c.ordem.length) return;
      c.ordem.splice(j, 0, c.ordem.splice(i, 1)[0]);
    });
  }
  function tamanhoCel(id, tam) {
    if (tam !== 'meio' && tam !== 'cheio') return;
    editarCel(c => { if (id in c.tam && !SO_CHEIO.includes((painel().widgets.find(w => w.id === id) || {}).tipo)) c.tam[id] = tam; });
  }
  App.inicioCel = {
    ativo: () => editando && movel(),
    mover: moverCel,
    tamanho: tamanhoCel,
    tamanhoDe: id => { const p = painel(); const w = p.widgets.find(x => x.id === id); return w ? { tam: celDe(p).tam[id], fixo: SO_CHEIO.includes(w.tipo) } : null; }
  };

  // ---------- Dados ----------
  function dados() {
    const h = hoje();
    const itens = App.ativos(App.estado.itens);
    const pend = itens.filter(i => !i.feito);
    return {
      h, itens, total: itens.length, feitas: itens.length - pend.length,
      atrasadas: pend.filter(i => i.data && i.data < h),
      hojeP: pend.filter(i => i.data === h)
    };
  }

  function ordenar(a, b) {
    if (a.feito !== b.feito) return a.feito ? 1 : -1;
    if ((a.data || '9') !== (b.data || '9')) return (a.data || '9') < (b.data || '9') ? -1 : 1;
    if ((a.hora || '') !== (b.hora || '')) return !a.hora ? 1 : !b.hora ? -1 : a.hora < b.hora ? -1 : 1;
    if (peso(a.prioridade) !== peso(b.prioridade)) return peso(a.prioridade) - peso(b.prioridade);
    return a.titulo.localeCompare(b.titulo, App.u.locale);
  }

  function semanaDias(off) {
    const t = parse(hoje());
    const ini = App.idioma() === 'pt' ? 1 : 0;
    const seg = (t.getDay() - ini + 7) % 7;
    return Array.from({ length: 7 }, (_, i) => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - seg + off * 7 + i)));
  }

  // ---------- Widgets ----------
  function wRelogio() {
    const agora = new Date();
    return {
      acoes: '',
      corpo: `<div class="ini-relogio"><div class="ini-hora" data-relogio="hora">${horaTxt(agora)}</div><div class="ini-data" data-relogio="data">${esc(dataTxt(agora))}</div></div>`
    };
  }

  function linhaItem(i, h) {
    const atras = !i.feito && i.data && i.data < h;
    const quando = atras ? `<span class="q atrasada">${T('Atrasada · {data}', { data: fmtData(i.data) })}</span>`
      : i.lembrete && !i.feito ? `<span class="q">${esc(App.u.fmtHora(i.lembrete))}</span>` : '';
    return `<li class="ini-row ${i.feito ? 'feita' : ''}${i.feito && i.id === recemId ? ' recem' : ''}" data-id="${esc(i.id)}">
      <button type="button" class="ini-check" data-acao="toggle" data-foco="c:${esc(i.id)}" aria-label="${T(i.feito ? 'Desmarcar' : 'Concluir')}: ${esc(i.titulo)}">${VISTO}</button>
      <button type="button" class="ini-row-t" data-acao="abrir" data-foco="r:${esc(i.id)}" aria-label="${T('Abrir')}: ${esc(i.titulo)}">
        <span class="t">${i.prioridade === 'alta' && !i.feito ? '<span class="bang" aria-hidden="true">!!! </span>' : ''}${esc(i.titulo)}</span>${quando}
      </button></li>`;
  }

  function wSemana(d) {
    const dias7 = semanaDias(semanaOff);
    const sel = dias7.includes(diaSel) ? diaSel : dias7.includes(d.h) ? d.h : dias7[0];
    const doDia = dia => {
      const l = d.itens.filter(i => i.data === dia);
      if (dia === d.h) l.push(...d.atrasadas);
      const rec = recemId && d.itens.find(i => i.id === recemId);
      if (dia === d.h && rec && rec.feito && !l.includes(rec)) l.push(rec);
      return l;
    };
    const tira = dias7.map(dia => {
      const n = doDia(dia).filter(i => !i.feito).length;
      const on = dia === sel;
      return `<button type="button" class="ini-dia ${on ? 'on' : ''} ${dia === d.h ? 'hoje' : ''}" data-acao="dia" data-dia="${dia}" data-foco="d:${dia}" aria-pressed="${on}"
        aria-label="${esc(diaTxt(dia))}: ${pl(n, 'tarefa pendente', 'tarefas pendentes')}">
        <span class="s">${esc(fmt(dia, { weekday: 'short' }).replace('.', ''))}</span><span class="n">${parse(dia).getDate()}</span><span class="c ${n ? 'tem' : ''}">${n || ''}</span></button>`;
    }).join('');
    const lista = doDia(sel).sort(ordenar);
    const titulo = (sel === d.h ? App.t('Hoje') + ' · ' : '') + diaTxt(sel);
    const faixa = `${fmtData(dias7[0])} – ${fmtData(dias7[6])}`;
    return {
      acoes: `<span class="ini-faixa">${esc(faixa)}</span>
        ${semanaOff ? `<button type="button" class="link forte" data-acao="semana-hoje" data-foco="sh">${T('Hoje')}</button>` : ''}
        <button type="button" class="botao-icone" data-acao="semana" data-d="-1" data-foco="sa" aria-label="${T('Semana anterior')}">${SETA_E}</button>
        <button type="button" class="botao-icone" data-acao="semana" data-d="1" data-foco="sp" aria-label="${T('Próxima semana')}">${SETA_D}</button>`,
      corpo: `<div class="ini-tira" role="group" aria-label="${T('Dias da semana')}">${tira}</div>
        <h3 class="ini-dia-tit">${esc(titulo)}<span class="c">${pl(lista.length, 'tarefa', 'tarefas')}</span></h3>
        ${lista.length ? `<ul class="ini-lista">${lista.map(i => linhaItem(i, d.h)).join('')}</ul>` : `<p class="ini-vazio">${T('Nada para este dia.')}</p>`}`
    };
  }

  function wEstatisticas(d) {
    const pct = d.total ? Math.round(d.feitas / d.total * 100) : 0;
    return {
      acoes: '',
      corpo: `<div class="ini-est">
        <p class="ini-rot" role="img" aria-label="${T('{feitas} de {total} concluídas', { feitas: d.feitas, total: d.total })}"><span class="ini-num">${d.feitas}</span> / ${d.total} ${T('tarefas concluídas')}</p>
        <span class="barra" style="--c:var(--acento)" aria-hidden="true"><b style="width:${pct}%"></b></span>
        <dl class="ini-tiles">
          <div class="ini-tile atr"><dt>${T('Atrasadas')}</dt><dd>${d.atrasadas.length}</dd></div>
          <div class="ini-tile hj"><dt>${T('Para hoje')}</dt><dd>${d.hojeP.length}</dd></div>
        </dl></div>`
    };
  }

  const projetosAndamento = () => App.projetos.andamento();

  function wProjetos() {
    const ps = projetosAndamento();
    const cards = ps.map(p => {
      const pr = App.projetos.progresso(p);
      return `<button type="button" class="ini-proj" data-acao="projeto" data-id="${esc(p.id)}" data-foco="p:${esc(p.id)}" aria-label="${T('Abrir projeto {nome}, {estado}', { nome: p.nome, estado: pr.total ? App.t('{pct}% concluído', { pct: pr.pct }) : App.t('sem etapas') })}">
        <span class="nome">${esc(p.nome)}</span>
        <span class="info">${pr.total ? pr.pct + '%' : T('Sem etapas')}</span>
        <span class="barra" aria-hidden="true"><b style="width:${pr.pct}%"></b></span>
      </button>`;
    }).join('');
    return {
      acoes: `<a class="link forte" href="#/janela/projetos" data-foco="vp">${T('Ver todos')}</a>`,
      corpo: ps.length ? `<div class="ini-projs">${cards}</div>` : `<p class="ini-vazio">${T('Nenhum projeto em andamento.')}</p>`
    };
  }

  // Álbum: as fotos ficam empilhadas e a troca é só a opacidade (tick avança a foto "on"). Controles só no modo Personalizar.
  function wFotos() {
    const F = App.fotos;
    F.carregar();
    const lista = F.lista();
    if (fotoIdx >= lista.length) fotoIdx = 0;
    let palco;
    if (!F.carregado()) palco = `<p class="ini-fotos-msg">${T('Carregando fotos…')}</p>`;
    else if (F.falha()) palco = `<p class="ini-fotos-msg">${esc(F.mensagem({ codigo: F.falha() }))}</p>`;
    else if (!lista.length) palco = `<p class="ini-fotos-msg">${T('Nenhuma foto. Use Personalizar para adicionar.')}</p>`;
    else palco = lista.map((f, i) => `<img class="${i === fotoIdx ? 'on' : ''}" src="${f.url}" alt="${esc(App.t('Foto {n} de {total}', { n: i + 1, total: lista.length }))}" draggable="false">`).join('');
    let edicao = '';
    if (editando) {
      const minis = lista.map((f, i) => `<span><img src="${f.url}" alt="" draggable="false"><button type="button" data-acao="foto-remover" data-id="${esc(f.id)}" data-foco="fx:${esc(f.id)}" aria-label="${T('Remover foto {n}', { n: i + 1 })}" title="${T('Remover')}">${icone('x')}</button></span>`).join('');
      edicao = `<div class="ini-fotos-edit">${minis ? `<div class="ini-fotos-mini">${minis}</div>` : ''}
        <button type="button" class="botao" data-acao="foto-add" data-foco="fa"${F.carregado() && !F.falha() && lista.length < F.MAX && !fotoOcupada ? '' : ' disabled'}>${T('Adicionar foto')} (${lista.length}/${F.MAX})</button>
        <input type="file" class="visually-hidden" data-foto-input accept="image/jpeg,image/png,image/webp" tabindex="-1" aria-hidden="true">
        ${fotoAviso ? `<p class="ini-fotos-aviso" role="alert">${esc(fotoAviso)}</p>` : ''}</div>`;
    }
    return { acoes: '', corpo: `<div class="ini-fotos">${palco}</div>${edicao}` };
  }

  const RENDER = { relogio: wRelogio, semana: wSemana, estatisticas: wEstatisticas, projetos: wProjetos, fotos: wFotos };

  function widget(w, d, tamCel) {
    const t = TIPOS[w.tipo];
    const r = RENDER[w.tipo](d);
    const nomeT = App.t(t.nome);
    const nome = esc(nomeT);
    // Fora do modo Personalizar o widget não leva controle nenhum (alça, remover, bordas): nada aparece ao passar o mouse.
    const cabeca = `<header class="ini-w-cab"><h2 id="ini-t-${esc(w.id)}">${nome}</h2><div class="ini-w-acoes">${r.acoes}</div></header>
      <div class="ini-w-corpo">${r.corpo}</div>`;
    const abre = `<section class="ini-w t-${w.tipo} ${w.id === novoId ? 'entra' : ''}" data-id="${esc(w.id)}"${tamCel ? ` data-tam="${tamCel}"` : ''} style="--gx:${w.x};--gy:${w.y};--gw:${w.w};--gh:${w.h}" aria-labelledby="ini-t-${esc(w.id)}">`;
    if (!editando) return `${abre}\n      ${cabeca}\n    </section>`;
    if (tamCel) { // celular: alça de 44px (toque longo), [Meio|Cheio] e remover
      const fixo = SO_CHEIO.includes(w.tipo);
      const seg = fixo ? '' : `<div class="ini-tam" role="group" aria-label="${T('Tamanho')}">${['meio', 'cheio'].map(v =>
        `<button type="button" data-acao="tam" data-tam="${v}" data-foco="t:${esc(w.id)}:${v}" aria-pressed="${tamCel === v}">${T(v === 'meio' ? 'Meio' : 'Cheio')}</button>`).join('')}</div>`;
      return `${abre}
      <div class="ini-cel-bar">
        <button type="button" class="ini-cel-alca" data-foco="m:${esc(w.id)}" aria-label="${esc(App.t('Reordenar widget {nome}: segure e arraste', { nome: nomeT }))}" title="${esc(App.t('Segure e arraste'))}">${ALCA}</button>
        ${seg}
        <button type="button" class="ini-rm" data-acao="remover" data-foco="x:${esc(w.id)}" aria-label="${esc(App.t('Remover widget {nome}', { nome: nomeT }))}" title="${esc(App.t('Remover'))}">${icone('x')}</button>
      </div>
      ${cabeca}
    </section>`;
    }
    const ctl = `<div class="ini-ctl">
      <button type="button" class="ini-alca" data-acao="mover" data-foco="h:${esc(w.id)}" aria-label="${esc(App.t('Mover widget {nome}. Arraste ou use as setas do teclado (Shift = 4 passos)', { nome: nomeT }))}" title="${esc(App.t('Arraste ou use as setas'))}">${ALCA}</button>
      <button type="button" class="ini-rm" data-acao="remover" data-foco="x:${esc(w.id)}" aria-label="${esc(App.t('Remover widget {nome}', { nome: nomeT }))}" title="${esc(App.t('Remover'))}">${icone('x')}</button>
    </div>`;
    const rotulo = {
      e: 'Redimensionar widget {nome}: largura. Use as setas esquerda e direita (Shift = 4 passos)',
      s: 'Redimensionar widget {nome}: altura. Use as setas para cima e para baixo (Shift = 4 passos)',
      se: 'Redimensionar widget {nome}: largura e altura. Use as setas (Shift = 4 passos)',
      w: 'Redimensionar widget {nome}: borda esquerda. Use as setas esquerda e direita (Shift = 4 passos)',
      n: 'Redimensionar widget {nome}: borda de cima. Use as setas para cima e para baixo (Shift = 4 passos)',
      nw: 'Redimensionar widget {nome}: canto superior esquerdo. Use as setas (Shift = 4 passos)',
      ne: 'Redimensionar widget {nome}: canto superior direito. Use as setas (Shift = 4 passos)',
      sw: 'Redimensionar widget {nome}: canto inferior esquerdo. Use as setas (Shift = 4 passos)'
    };
    const redim = Object.keys(rotulo).map(b =>
      `<button type="button" class="ini-redim ini-redim-${b}" data-borda="${b}" data-foco="r:${esc(w.id)}:${b}" aria-label="${esc(App.t(rotulo[b], { nome: nomeT }))}"></button>`).join('');
    return `${abre}
      ${ctl}
      ${cabeca}
      ${redim}
    </section>`;
  }

  // ---------- Página ----------
  function hero(d) {
    const n = d.hojeP.length, a = d.atrasadas.length;
    let txt = n ? App.t('Você tem {x} para hoje', { x: `<strong>${pl(n, 'tarefa', 'tarefas')}</strong>` }) : App.t('Nenhuma tarefa para hoje');
    if (a) txt += ' ' + App.t('e {x}', { x: `<strong>${a} ${App.t(a === 1 ? 'atrasada' : 'atrasadas')}</strong>` });
    const itemMenu = (acao, ic, nome, desc, extra = '') =>
      `<button type="button" role="menuitem" class="ini-menu-i" data-acao="${acao}"${extra}>${icone(ic)}<span><b>${T(nome)}</b><small>${T(desc)}</small></span></button>`;
    const travado = App.travas.layout();
    let menu = '';
    if (menuAberto) {
      menu = subTipos
        ? `<div class="ini-menu" id="ini-menu" role="menu" aria-label="${T('Tipos de widget')}">${Object.keys(TIPOS).map(k => itemMenu('add', TIPOS[k].icone, TIPOS[k].nome, TIPOS[k].desc, ` data-tipo="${k}"`)).join('')}</div>`
        : `<div class="ini-menu" id="ini-menu" role="menu" aria-label="${T('Opções do painel')}">${travado ? itemMenu('editar', 'cadeado', 'Personalizar', 'Destrave o layout no cadeado para personalizar', ' disabled aria-disabled="true"') : itemMenu('editar', 'ajustes', editando ? 'Concluir' : 'Personalizar', editando ? 'Terminar a edição do painel' : 'Mover, redimensionar e remover widgets')}${itemMenu('menu-add', 'plus', 'Adicionar widget', 'Escolher um novo widget')}</div>`;
    }
    return `<section class="ini-hero ${menuAberto ? 'menu-aberto' : ''}" aria-labelledby="ini-saud">
      <div class="ini-hero-txt">
        <h1 class="ini-saud" id="ini-saud" data-titulo>${esc(tituloData(new Date()))}</h1>
        <p class="ini-resumo">${txt}.</p>
      </div>
      <div class="ini-add">
        ${App.travas.html()}
        <button type="button" class="botao-icone ini-mais ${editando ? 'on' : ''}" data-acao="menu" data-foco="mais" aria-haspopup="menu" aria-expanded="${menuAberto}"${menuAberto ? ' aria-controls="ini-menu"' : ''} aria-label="${T('Opções do painel')}" title="${T('Opções do painel')}">${sv('<path d="M4.5 10h.01M10 10h.01M15.5 10h.01" stroke-width="3"/>', 3)}</button>
        ${menu}
      </div>
    </section>`;
  }

  function desenhar() {
    if (!atual || arrastando) return;
    const { raiz, conteudo, status } = atual;
    if (editando && App.travas.layout()) { editando = false; rascunho = null; } // travar o layout encerra a edição (também vindo de outro aparelho) e descarta o rascunho
    const ativo = document.activeElement;
    const foco = focoPend || (ativo && conteudo.contains(ativo) ? ativo.dataset.foco : null);
    focoPend = null;
    const antes = new Map();
    conteudo.querySelectorAll('.ini-w').forEach(w => antes.set(w.dataset.id, w.getBoundingClientRect()));

    const p = painel(), d = dados();
    diaRender = d.h;
    const linhas = p.widgets.reduce((m, w) => Math.max(m, w.y + w.h), 0);
    raiz.classList.toggle('editando', editando);
    const cel = movel() ? celDe(p) : null; // celular: ordem e tamanho próprios
    const lista = cel ? cel.ordem.map(id => p.widgets.find(w => w.id === id)).filter(Boolean) : p.widgets;
    conteudo.innerHTML = `${hero(d)}
      ${lista.length ? `<div class="ini-grade" role="group" style="--linhas:${linhas}" aria-label="${esc(App.t('Widgets do painel'))}">${lista.map(w => widget(w, d, cel && cel.tam[w.id])).join('')}</div>`
        : `<p class="ini-vazio-geral cartao">${esc(App.t('Nenhum widget no painel. Use “Adicionar widget” para começar.'))}</p>`}
      ${cel && editando ? `<button type="button" class="ini-concluir" data-acao="editar" data-foco="concluir">${T('Concluir')}</button>` : ''}`;

    if (foco) { const alvo = conteudo.querySelector(`[data-foco="${CSS.escape(foco)}"]`); if (alvo) alvo.focus({ preventScroll: true }); }
    if (menuAberto && focoMenu) { const i = conteudo.querySelector('.ini-menu-i:not(:disabled)'); if (i) i.focus(); }
    focoMenu = false;
    recemId = null;

    const novo = novoId && conteudo.querySelector('.ini-w.entra');
    novoId = null;
    if (novo) novo.scrollIntoView({ block: 'nearest', behavior: reduzido() ? 'auto' : 'smooth' });
    if (!reduzido()) {
      // lê todas as posições novas antes de escrever qualquer transform: um layout só
      const mudancas = [];
      conteudo.querySelectorAll('.ini-w').forEach(w => {
        const r0 = antes.get(w.dataset.id);
        if (!r0) return;
        const r1 = w.getBoundingClientRect();
        mudancas.push([w, r0.left - r1.left, r0.top - r1.top]);
      });
      mudancas.forEach(([w, dx, dy]) => deslizar(w, dx, dy));
    }
    if (aviso) { const m = aviso; aviso = ''; status.textContent = ''; setTimeout(() => { status.textContent = m; }, 50); }
  }

  // Anima um elemento de (dx, dy) de volta à posição natural.
  function deslizar(el, dx, dy) {
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    void el.offsetWidth;
    el.style.transition = 'transform .24s cubic-bezier(.2, .8, .2, 1)';
    el.style.transform = '';
    el.addEventListener('transitionend', () => { el.style.transition = ''; }, { once: true });
  }

  // ---------- Ações de layout ----------
  function adicionar(tipo) {
    if (!tipoDe(tipo)) return;
    const p = painel();
    const w = { id: App.u.id('w'), tipo, x: 0, y: 0, w: TIPOS[tipo].w, h: TIPOS[tipo].h };
    achar(w, p.widgets);
    const cel = movel() ? celDe(p) : null; // celular: o widget novo entra no fim da ordem
    p.widgets.push(w);
    p.widgets.sort(porPosicao);
    if (cel) { cel.ordem.push(w.id); cel.tam[w.id] = SO_CHEIO.includes(tipo) || TIPOS[tipo].w >= 32 ? 'cheio' : 'meio'; p.cel = cel; }
    novoId = w.id;
    menuAberto = false; subTipos = false;
    focoPend = 'mais';
    aviso = App.t('Widget {nome} adicionado', { nome: App.t(TIPOS[tipo].nome) });
    gravar(p);
  }

  // Celular: "Adicionar widget" abre uma folha compacta com os tipos.
  function folhaAdicionar() {
    const dlg = App.folha({
      titulo: App.t('Adicionar widget'), salvar: null, classe: 'folha-mais',
      html: `<nav class="mais-lista" aria-label="${T('Tipos de widget')}">${Object.keys(TIPOS).map(k =>
        `<button type="button" class="mais-item" data-tipo="${k}">${icone(TIPOS[k].icone)}<span>${T(TIPOS[k].nome)}</span></button>`).join('')}</nav>`
    });
    dlg.corpo.addEventListener('click', ev => {
      const b = ev.target.closest('[data-tipo]');
      if (!b) return;
      dlg.close();
      adicionar(b.dataset.tipo);
    });
  }

  function remover(id) {
    const el = atual.conteudo.querySelector(`.ini-w[data-id="${CSS.escape(id)}"]`);
    if (el && el.classList.contains('saindo')) return;
    const fim = () => {
      const p = painel();
      const w = p.widgets.find(x => x.id === id);
      if (!w) return;
      p.widgets = p.widgets.filter(x => x.id !== id);
      if (p.cel) { // some do desktop e do celular: o conjunto é um só
        const c = celDe({ ...p, widgets: p.widgets });
        p.cel = { ordem: c.ordem, tam: c.tam };
      }
      preencher(p.widgets, w, null); // quem estava à direita cresce para o vazio
      fechar(p.widgets); // os de baixo sobem
      p.widgets.sort(porPosicao);
      aviso = App.t('Widget {nome} removido', { nome: App.t(TIPOS[w.tipo].nome) });
      focoPend = 'mais';
      gravar(p);
    };
    if (!el || reduzido()) return fim();
    el.classList.add('saindo');
    setTimeout(fim, 220);
  }

  // Grava o layout `copia` (já resolvido) em estado.painel; se nada mudou, só redesenha (desfaz o arrasto visual).
  function confirmar(copia, mov, foco, modo) {
    const p = painel();
    let mudou = false;
    p.widgets.forEach(w => {
      const c = copia.find(o => o.id === w.id);
      if (!c) return;
      ['x', 'y', 'w', 'h'].forEach(k => { if (w[k] !== c[k]) { w[k] = c[k]; mudou = true; } });
    });
    p.widgets.sort(porPosicao);
    focoPend = foco;
    if (!mudou) return desenhar();
    const nome = App.t(TIPOS[mov.tipo].nome);
    aviso = modo === 'mover'
      ? App.t('Widget {nome} movido: coluna {x} de {n}, linha {y}', { nome, x: mov.x + 1, n: COLS, y: mov.y + 1 })
      : App.t('Widget {nome} redimensionado: largura {w} de {n} colunas, altura {h} linhas', { nome, w: mov.w, n: COLS, h: mov.h });
    gravar(p);
  }

  // Aplica `rect` a um widget: empurra os que colidem para baixo e fecha os buracos na vertical. Ao encolher a largura, o vizinho
  // da direita cresce para o espaço liberado; sozinho na linha, o widget mantém a largura escolhida.
  // `troca` = [widget, patch]: um vizinho que muda de lugar junto (troca de posição pelo teclado).
  function alterar(id, rect, foco, modo, troca) {
    const copia = clonar(painel().widgets);
    const mov = copia.find(w => w.id === id);
    if (!mov) return;
    const ant = { x: mov.x, y: mov.y, w: mov.w, h: mov.h };
    Object.assign(mov, rect);
    if (troca) Object.assign(copia.find(w => w.id === troca[0]), troca[1]);
    if (modo === 'redim' && mov.x + mov.w < ant.x + ant.w) preencher(copia, ant, mov);
    resolver(copia, mov, true);
    fechar(copia);
    confirmar(copia, mov, foco, modo);
  }

  // Teclado: setas movem/redimensionam um passo (Shift = 4). Como o painel não tem buracos, o passo que cai em cima de um vizinho
  // troca os dois de lugar; um passo para o vazio é desfeito pelo fechamento dos buracos.
  function moverTeclado(id, dx, dy) {
    const p = painel();
    const w = p.widgets.find(x => x.id === id);
    if (!w) return;
    const outros = p.widgets.filter(o => o !== w);
    const topo = outros.reduce((m, o) => Math.max(m, o.y + o.h), 0);
    const x = clamp(w.x + dx, 0, COLS - w.w), y = clamp(w.y + dy, 0, topo);
    if (x === w.x && y === w.y) return;
    const area = o => Math.max(0, Math.min(x + w.w, o.x + o.w) - Math.max(x, o.x)) * Math.max(0, Math.min(y + w.h, o.y + o.h) - Math.max(y, o.y));
    const viz = outros.reduce((m, o) => (area(o) > (m ? area(m) : 0) ? o : m), null);
    if (!viz) return alterar(id, { x, y, w: w.w, h: w.h }, `h:${id}`, 'mover');
    const eu = { x: w.x, y: w.y, w: w.w, h: w.h }, outro = { x: viz.x, y: viz.y };
    if (dx) { eu.x = dx > 0 ? viz.x + viz.w - w.w : viz.x; outro.x = dx > 0 ? w.x : w.x + w.w - viz.w; }
    if (dy) { eu.y = dy > 0 ? viz.y + viz.h - w.h : viz.y; outro.y = dy > 0 ? w.y : w.y + w.h - viz.h; }
    eu.x = clamp(eu.x, 0, COLS - w.w); outro.x = clamp(outro.x, 0, COLS - viz.w);
    eu.y = Math.max(0, eu.y); outro.y = Math.max(0, outro.y);
    alterar(id, eu, `h:${id}`, 'mover', [viz.id, outro]);
  }

  // A borda que o teclado mexe segue a seta: seta para fora cresce, seta para dentro encolhe.
  function redimTeclado(id, borda, dx, dy) {
    const w = painel().widgets.find(x => x.id === id);
    if (!w) return;
    const m = TIPOS[w.tipo].min;
    const r = { x: w.x, y: w.y, w: w.w, h: w.h };
    if (borda.includes('e')) r.w = clamp(w.w + dx, m.w, COLS - w.x);
    if (borda.includes('w')) { r.x = clamp(w.x + dx, Math.max(0, w.x + w.w - COLS), w.x + w.w - m.w); r.w = w.x + w.w - r.x; }
    if (borda.includes('s')) r.h = clamp(w.h + dy, m.h, MAXH);
    if (borda.includes('n')) { r.y = clamp(w.y + dy, Math.max(0, w.y + w.h - MAXH), w.y + w.h - m.h); r.h = w.y + w.h - r.y; }
    if (r.x === w.x && r.y === w.y && r.w === w.w && r.h === w.h) return;
    alterar(id, r, `r:${id}:${borda}`, 'redim');
  }

  // ---------- Mover e redimensionar (mouse e toque) ----------
  // Encaixa uma coordenada bruta (unidades, fracionária): atrai para a borda de outro widget a até `lim` unidades; senão, arredonda.
  // `desloc` = posição das minhas bordas relativas à coordenada (ex.: [0, largura]).
  function encaixar(bruto, desloc, alvos, lim) {
    let melhor = null;
    desloc.forEach(d => alvos.forEach(t => {
      const dist = Math.abs(bruto + d - t);
      if (dist <= lim && (!melhor || dist < melhor.dist)) melhor = { dist, v: t - d };
    }));
    return melhor ? melhor.v : Math.round(bruto);
  }

  const escrever = (el, w) => {
    el.style.setProperty('--gx', w.x); el.style.setProperty('--gy', w.y);
    el.style.setProperty('--gw', w.w); el.style.setProperty('--gh', w.h);
  };

  // Linhas finas de acento nas bordas que coincidem com as de outros widgets (ou na largura/altura igual, ao redimensionar).
  function desenharGuias(a, r, outros) {
    const g = a.gap / 2, linhas = [];
    const lados = (menos, mais) => [...(a.borda.includes(menos) ? [0] : []), ...(a.borda.includes(mais) ? [1] : [])]; // 0 = borda esquerda/de cima
    const xs = a.modo === 'mover' ? [0, 1] : lados('w', 'e');
    const ys = a.modo === 'mover' ? [0, 1] : lados('n', 's');
    const ex = [r.x, r.x + r.w], ey = [r.y, r.y + r.h];
    outros.forEach(o => {
      const ox = [o.x, o.x + o.w], oy = [o.y, o.y + o.h];
      const y0 = Math.min(r.y, o.y) * LINHA + g, y1 = Math.max(r.y + r.h, o.y + o.h) * LINHA - g;
      const x0 = Math.min(r.x, o.x) * a.cw + g, x1 = Math.max(r.x + r.w, o.x + o.w) * a.cw - g;
      xs.forEach(i => { if (ox.includes(ex[i]) || (a.modo === 'redim' && o.w === r.w)) linhas.push(`<i class="ini-guia v" style="left:${ex[i] * a.cw + (i ? -g : g)}px;top:${y0}px;height:${y1 - y0}px"></i>`); });
      ys.forEach(i => { if (oy.includes(ey[i]) || (a.modo === 'redim' && o.h === r.h)) linhas.push(`<i class="ini-guia h" style="top:${ey[i] * LINHA + (i ? -g : g)}px;left:${x0}px;width:${x1 - x0}px"></i>`); });
    });
    a.guias.innerHTML = linhas.join('');
  }

  // Do ponteiro ao retângulo encaixado; empurra os outros (sem compactar) e atualiza a pré-visualização.
  function previa(a) {
    const px = a.x - a.gl - a.ox, py = a.y - (a.gt - window.scrollY) - a.oy; // borda de referência, em px, relativa à grade (posição da grade lida no início do gesto)
    const outros = a.base.filter(w => w.id !== a.id);
    const alvosX = outros.flatMap(o => [o.x, o.x + o.w]);
    const alvosY = outros.flatMap(o => [o.y, o.y + o.h]);
    const limX = IMA / a.cw, limY = IMA / LINHA;
    const m = TIPOS[a.eu.tipo].min;
    const r = { x: a.eu.x, y: a.eu.y, w: a.eu.w, h: a.eu.h };
    if (a.modo === 'mover') {
      const topo = outros.reduce((t, o) => Math.max(t, o.y + o.h), 0);
      r.x = clamp(encaixar(px / a.cw, [0, r.w], alvosX, limX), 0, COLS - r.w);
      r.y = clamp(encaixar(py / LINHA, [0, r.h], alvosY, limY), 0, topo);
    } else {
      const dir0 = a.eu.x + a.eu.w, base0 = a.eu.y + a.eu.h; // bordas que não se mexem quando o lado oposto é o arrastado
      if (a.borda.includes('e')) {
        const dir = encaixar(px / a.cw, [0], alvosX.concat(outros.map(o => r.x + o.w)), limX);
        r.w = clamp(dir - r.x, m.w, COLS - r.x);
      }
      if (a.borda.includes('w')) {
        const esq = encaixar(px / a.cw, [0], alvosX.concat(outros.map(o => dir0 - o.w)), limX);
        r.x = clamp(esq, Math.max(0, dir0 - COLS), dir0 - m.w);
        r.w = dir0 - r.x;
      }
      if (a.borda.includes('s')) {
        const base = encaixar(py / LINHA, [0], alvosY.concat(outros.map(o => r.y + o.h)), limY);
        r.h = clamp(base - r.y, m.h, MAXH);
      }
      if (a.borda.includes('n')) {
        const topo = encaixar(py / LINHA, [0], alvosY.concat(outros.map(o => base0 - o.h)), limY);
        r.y = clamp(topo, Math.max(0, base0 - MAXH), base0 - m.h);
        r.h = base0 - r.y;
      }
    }
    const copia = clonar(a.base);
    const mov = copia.find(w => w.id === a.id);
    Object.assign(mov, r);
    resolver(copia, mov, false);
    a.prev = copia; a.alvo = mov;
    copia.forEach(w => { if (!(a.modo === 'mover' && w.id === a.id)) escrever(a.els.get(w.id), w); });
    if (a.modo === 'mover') {
      a.el.style.transform = `translate(${px - a.eu.x * a.cw}px, ${py - a.eu.y * LINHA}px)`;
      escrever(a.fantasma, mov);
    }
    a.grade.style.setProperty('--linhas', copia.reduce((t, w) => Math.max(t, w.y + w.h), 0) + 6);
    desenharGuias(a, mov, copia.filter(w => w.id !== a.id));
  }

  function rolar() {
    const a = arrastando;
    if (!a) return;
    const dy = a.y < 70 ? -14 : a.y > window.innerHeight - 70 ? 14 : 0;
    if (dy) { const y0 = window.scrollY; window.scrollBy(0, dy); if (window.scrollY !== y0 && a.moveu) a.sujo = true; }
    if (a.sujo) { a.sujo = false; previa(a); } // a pré-visualização roda uma vez por quadro, não a cada pointermove
    a.raf = requestAnimationFrame(rolar);
  }

  // modo 'mover' (alça) ou 'redim' (um dos 8 lados: 'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'). A pré-visualização mexe só no DOM; o estado muda ao soltar.
  function iniciarGesto(ev, ctl, modo, borda) {
    if (arrastando || ev.button > 0 || movel() || !editando || App.travas.layout()) return;
    const el = ctl.closest('.ini-w');
    if (!el) return;
    const grade = el.parentElement;
    const base = clonar(painel().widgets);
    const eu = base.find(w => w.id === el.dataset.id);
    if (!eu) return;
    ev.preventDefault();
    const gr = grade.getBoundingClientRect();
    const cw = grade.clientWidth / COLS;
    const gap = Math.max(0, 2 * (el.getBoundingClientRect().left - gr.left - eu.x * cw)); // folga entre cartões
    const gx = ev.clientX - gr.left, gy = ev.clientY - gr.top;
    // borda de referência do ponteiro: no 'mover' o canto de cima à esquerda; no 'redim' a própria borda arrastada (o outro eixo não conta)
    const refX = modo === 'mover' || borda.includes('w') ? eu.x : eu.x + eu.w, refY = modo === 'mover' || borda.includes('n') ? eu.y : eu.y + eu.h;
    const a = arrastando = {
      modo, borda, el, ctl, grade, id: eu.id, base, eu: { ...eu }, cw, gap, prev: base, alvo: eu, raf: 0, fim: false, moveu: false, sujo: false,
      gl: gr.left, gt: gr.top + window.scrollY,
      ox: gx - refX * cw, oy: gy - refY * LINHA, x: ev.clientX, y: ev.clientY,
      els: new Map([...grade.children].filter(c => c.classList.contains('ini-w')).map(c => [c.dataset.id, c])),
      fantasma: null, guias: document.createElement('div')
    };
    a.guias.className = 'ini-guias';
    a.guias.setAttribute('aria-hidden', 'true');
    grade.append(a.guias);
    if (modo === 'mover') {
      a.fantasma = document.createElement('div');
      a.fantasma.className = 'ini-fantasma';
      a.fantasma.setAttribute('aria-hidden', 'true');
      escrever(a.fantasma, eu);
      grade.append(a.fantasma);
    }
    try { ctl.setPointerCapture(ev.pointerId); } catch (err) { /* sem captura */ }
    el.classList.add(modo === 'mover' ? 'arrastando' : 'redimensionando');
    atual.raiz.classList.add('arrastando-ativo');
    atual.raiz.style.cursor = modo === 'mover' ? 'grabbing' : getComputedStyle(ctl).cursor;
    const mover = e => { a.x = e.clientX; a.y = e.clientY; a.moveu = true; a.sujo = true; };
    const tecla = e => { if (e.key === 'Escape') encerrar(true); };
    const encerrar = cancelar => {
      if (a.fim) return;
      a.fim = true;
      cancelAnimationFrame(a.raf);
      if (!cancelar && a.sujo) { a.sujo = false; previa(a); } // o último movimento ainda não passou por um quadro
      ctl.removeEventListener('pointermove', mover);
      ctl.removeEventListener('pointerup', soltar);
      ctl.removeEventListener('pointercancel', cancelado);
      document.removeEventListener('keydown', tecla);
      a.guias.remove();
      if (a.fantasma) a.fantasma.remove();
      atual.raiz.classList.remove('arrastando-ativo');
      atual.raiz.style.cursor = '';
      arrastando = null;
      const foco = modo === 'mover' ? `h:${a.id}` : `r:${a.id}:${borda}`;
      if (cancelar || !a.moveu) { focoPend = foco; return desenhar(); } // Esc, cancelamento ou clique sem arrastar
      const copia = clonar(a.base);
      const mov = copia.find(w => w.id === a.id);
      Object.assign(mov, { x: a.alvo.x, y: a.alvo.y, w: a.alvo.w, h: a.alvo.h });
      if (modo === 'redim' && mov.x + mov.w < a.eu.x + a.eu.w) preencher(copia, a.eu, mov);
      resolver(copia, mov, true); // ao soltar, empurra quem colide e fecha os buracos na vertical
      fechar(copia);
      confirmar(copia, mov, foco, modo);
    };
    const soltar = () => encerrar(false);
    const cancelado = () => encerrar(true);
    ctl.addEventListener('pointermove', mover);
    ctl.addEventListener('pointerup', soltar);
    ctl.addEventListener('pointercancel', cancelado);
    document.addEventListener('keydown', tecla);
    a.raf = requestAnimationFrame(rolar);
  }

  // Celular: reordenar pela alça. Toque longo (~250 ms) arma o arrasto; o widget segue o dedo, os outros abrem espaço (a posição do
  // widget na grade é o espaço-fantasma) e a página rola perto das bordas. Ao soltar grava a nova ordem no rascunho.
  function arrastarCel(ev, alca) {
    if (arrastando || ev.button > 0 || !editando || !movel()) return;
    const el = alca.closest('.ini-w');
    if (!el) return;
    const grade = el.parentElement;
    const a = { cel: true, id: el.dataset.id, x: ev.clientX, y: ev.clientY, ativo: false, fim: false, raf: 0, pid: ev.pointerId };
    let timer = 0, gx = 0, gy = 0;
    const natural = () => { const t = el.style.transform; el.style.transform = ''; const r = el.getBoundingClientRect(); el.style.transform = t; return r; };
    const quadro = () => {
      if (a.fim) return;
      const dy = a.y < 90 ? -12 : a.y > window.innerHeight - 150 ? 12 : 0;
      if (dy) window.scrollBy(0, dy);
      const sob = [...grade.children].find(o => o !== el && o.classList.contains('ini-w') && (r => a.x >= r.left && a.x <= r.right && a.y >= r.top && a.y <= r.bottom)(o.getBoundingClientRect()));
      if (sob) {
        const filhos = [...grade.children];
        if (filhos.indexOf(sob) > filhos.indexOf(el)) sob.after(el); else sob.before(el);
      }
      const r = natural();
      el.style.transform = `translate(${a.x - gx - r.left}px, ${a.y - gy - r.top}px)`;
      a.raf = requestAnimationFrame(quadro);
    };
    const armar = () => {
      a.ativo = true;
      arrastando = a;
      try { alca.setPointerCapture(a.pid); } catch (err) { /* sem captura */ }
      const r = el.getBoundingClientRect();
      gx = a.x - r.left; gy = a.y - r.top;
      el.classList.add('arrastando');
      el.style.transition = 'none';
      atual.raiz.classList.add('arrastando-ativo');
      if (navigator.vibrate) navigator.vibrate(10);
      a.raf = requestAnimationFrame(quadro);
    };
    const mover = e => {
      if (e.pointerId !== a.pid) return;
      a.x = e.clientX; a.y = e.clientY;
      if (!a.ativo && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) > 10) encerrar(true);
    };
    const encerrar = cancelar => {
      if (a.fim) return;
      a.fim = true;
      clearTimeout(timer);
      cancelAnimationFrame(a.raf);
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', cancelado);
      document.removeEventListener('keydown', tecla);
      if (!a.ativo) return;
      const ordem = [...grade.children].filter(o => o.classList.contains('ini-w')).map(o => o.dataset.id);
      atual.raiz.classList.remove('arrastando-ativo');
      el.classList.remove('arrastando');
      el.style.transform = ''; el.style.transition = '';
      arrastando = null;
      focoPend = `m:${a.id}`;
      const ant = celDe(painel()).ordem;
      if (cancelar || ordem.join() === ant.join()) return desenhar();
      editarCel(c => { c.ordem = ordem; });
    };
    const soltar = e => { if (e.pointerId === a.pid) encerrar(false); };
    const cancelado = e => { if (e.pointerId === a.pid) encerrar(true); };
    const tecla = e => { if (e.key === 'Escape') encerrar(true); };
    // Na janela, não na alça: mover o widget no DOM durante o arrasto solta a captura do ponteiro, e o "soltar" não chegaria à alça.
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelado);
    document.addEventListener('keydown', tecla);
    timer = setTimeout(armar, 250);
  }

  // ---------- Eventos ----------
  function clicar(ev) {
    const el = ev.target.closest('[data-acao]');
    if (!el || !atual.raiz.contains(el)) return;
    const acao = el.dataset.acao;
    const w = el.closest('.ini-w');
    const li = el.closest('.ini-row');
    const item = li && App.estado.itens.find(x => x.id === li.dataset.id);
    switch (acao) {
      case 'editar': {
        if (App.travas.layout()) return;
        if (!editando) { const p = painel(); rascunho = { ...p, widgets: clonar(p.widgets) }; instantaneo = assinaturaLayout(rascunho); editando = true; }
        else { // Concluir: único caminho que grava
          const r = rascunho;
          editando = false; rascunho = null;
          if (r && assinaturaLayout(r) !== instantaneo) gravar(r); // widgets do desktop e ordem/tamanho do celular (cel)
        }
        menuAberto = false; subTipos = false; focoPend = 'mais'; return desenhar();
      }
      case 'menu': menuAberto = !menuAberto; subTipos = false; focoMenu = menuAberto; focoPend = menuAberto ? null : 'mais'; return desenhar();
      case 'menu-add':
        if (movel()) { menuAberto = false; subTipos = false; desenhar(); return folhaAdicionar(); }
        subTipos = true; focoMenu = true; return desenhar();
      case 'tam': return w && editando && tamanhoCel(w.dataset.id, el.dataset.tam);
      case 'add': return adicionar(el.dataset.tipo);
      case 'semana': semanaOff += Number(el.dataset.d); diaSel = null; return desenhar();
      case 'semana-hoje': semanaOff = 0; diaSel = null; return desenhar();
      case 'dia': diaSel = el.dataset.dia; return desenhar();
      case 'toggle': if (item) recemId = item.feito ? null : item.id; return item && App.itens.concluir(item.id, !item.feito);
      case 'abrir': return item && App.abrirItem(item);
      case 'projeto': { const pr = App.estado.projetos.find(x => x.id === el.dataset.id); return pr && App.abrirProjeto(pr); }
      case 'remover': return w && editando && remover(w.dataset.id);
      case 'foto-add': { if (!editando) return; const inp = w && w.querySelector('[data-foto-input]'); return inp && inp.click(); }
      case 'foto-remover':
        if (!editando) return;
        fotoAviso = '';
        return App.fotos.remover(el.dataset.id).then(() => { aviso = App.t('Foto removida'); desenhar(); }, e => { fotoAviso = App.fotos.mensagem(e); desenhar(); });
      default:
    }
  }

  function teclar(ev) {
    const celAlca = ev.target.closest('.ini-cel-alca');
    if (celAlca && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') && !arrastando) {
      ev.preventDefault();
      moverCel(celAlca.closest('.ini-w').dataset.id, ev.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    const alca = ev.target.closest('.ini-alca');
    const redim = ev.target.closest('.ini-redim');
    if (alca || redim) {
      const d = DIR[ev.key];
      if (!d || ev.altKey || ev.ctrlKey || ev.metaKey || arrastando || movel()) return;
      ev.preventDefault();
      const id = (alca || redim).closest('.ini-w').dataset.id;
      const k = ev.shiftKey ? 4 : 1;
      if (alca) moverTeclado(id, d[0] * k, d[1] * k); else redimTeclado(id, redim.dataset.borda, d[0] * k, d[1] * k);
      return;
    }
    if (ev.target.closest('.ini-menu')) {
      const itens = [...atual.conteudo.querySelectorAll('.ini-menu-i:not(:disabled)')];
      if (!itens.length) return;
      const i = itens.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown') { ev.preventDefault(); itens[(i + 1) % itens.length].focus(); return; }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); itens[(i - 1 + itens.length) % itens.length].focus(); return; }
    }
    if (ev.key === 'Escape' && menuAberto) {
      ev.preventDefault();
      if (subTipos) { subTipos = false; focoMenu = true; } else { menuAberto = false; focoPend = 'mais'; }
      desenhar();
    }
  }

  function adicionarFoto(arquivo) {
    fotoAviso = ''; fotoOcupada = true; desenhar();
    App.fotos.adicionar(arquivo).then(() => { aviso = App.t('Foto adicionada'); }, e => { fotoAviso = App.fotos.mensagem(e); })
      .then(() => { fotoOcupada = false; desenhar(); });
  }

  function tick() {
    if (!atual || !atual.raiz.isConnected) { clearInterval(relogio); relogio = null; App.fotos.liberar(); return; } // URLs de blob saem junto com a visão
    if (hoje() !== diaRender) return desenhar();
    const agora = new Date();
    atual.conteudo.querySelectorAll('[data-relogio="hora"]').forEach(e => { e.textContent = horaTxt(agora); });
    atual.conteudo.querySelectorAll('[data-relogio="data"]').forEach(e => { e.textContent = dataTxt(agora); });
    atual.conteudo.querySelectorAll('[data-titulo]').forEach(e => { e.textContent = tituloData(agora); });
    if (++fotoTick % 6 === 0) { // a cada 6 s, uma foto some e outra aparece (a transição é do CSS)
      const fotos = atual.conteudo.querySelectorAll('.ini-fotos > img');
      const n = App.fotos.lista().length;
      if (n > 1) {
        fotoIdx = (fotoIdx + 1) % n;
        fotos.forEach(im => { im.classList.toggle('on', [...im.parentNode.children].indexOf(im) === fotoIdx); });
      }
    }
  }

  // Esc em qualquer ponto da página: fecha o menu do painel; sem menu, encerra a edição e descarta o rascunho. Uma coisa por Esc.
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || ev.defaultPrevented || ev.isComposing || arrastando || !atual || !atual.raiz.isConnected) return;
    if (!(menuAberto || editando) || (App.menu && App.menu.aberto()) || document.querySelector('dialog[open], .cor-pop')) return;
    if (ev.target instanceof Element && ev.target.closest('input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
    ev.preventDefault();
    if (menuAberto) { if (subTipos) { subTipos = false; focoMenu = true; } else { menuAberto = false; focoPend = 'mais'; } return desenhar(); }
    editando = false; rascunho = null; subTipos = false; focoPend = 'mais';
    aviso = App.t('Personalização descartada');
    desenhar();
  });

  document.addEventListener('click', ev => {
    if (!menuAberto || !atual || !atual.raiz.isConnected) return;
    if (ev.composedPath().some(n => n.classList && (n.classList.contains('ini-mais') || n.classList.contains('ini-menu')))) return; // o cadeado, no mesmo canto, fecha este menu
    menuAberto = false; subTipos = false;
    desenhar();
  });

  App.registrarVisao('inicio', {
    titulo: 'Início',
    render(el) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-inicio';
      raiz.innerHTML = '<div class="visually-hidden" role="status" aria-live="polite"></div><div data-conteudo></div>';
      el.append(raiz);
      atual = { raiz, conteudo: raiz.querySelector('[data-conteudo]'), status: raiz.querySelector('[role="status"]') };
      editando = false; rascunho = null; menuAberto = false; subTipos = false; focoMenu = false; semanaOff = 0; diaSel = null; novoId = null; arrastando = null; aviso = ''; focoPend = null;
      raiz.addEventListener('click', clicar);
      raiz.addEventListener('keydown', teclar);
      raiz.addEventListener('change', ev => {
        const inp = ev.target.closest && ev.target.closest('[data-foto-input]');
        if (!inp || !editando) return;
        const arquivo = inp.files && inp.files[0];
        inp.value = '';
        if (arquivo) adicionarFoto(arquivo);
      });
      raiz.addEventListener('pointerdown', ev => {
        const celAlca = ev.target.closest('.ini-cel-alca');
        if (celAlca) return arrastarCel(ev, celAlca);
        const alca = ev.target.closest('.ini-alca');
        if (alca) return iniciarGesto(ev, alca, 'mover');
        const redim = ev.target.closest('.ini-redim');
        if (redim) iniciarGesto(ev, redim, 'redim', redim.dataset.borda);
      });
      desenhar();
      clearInterval(relogio);
      relogio = setInterval(tick, 1000);
    }
  });
  App.on('mudou', () => { if (atual && atual.raiz.isConnected) desenhar(); });
  let diaVisto = hoje();
  const verificarDia = () => {
    const h = hoje();
    if (h === diaVisto) return;
    diaVisto = h;
    App.emit('dia', { dia: h });
  };
  setInterval(verificarDia, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificarDia(); });
  // Girar o aparelho ou redimensionar a janela cruza os 720px: troca entre a grade do desktop e a do celular.
  matchMedia('(max-width: 720px)').addEventListener('change', () => { if (atual && atual.raiz.isConnected && !arrastando) desenhar(); });
  App.fotos.aoMudar(() => { if (atual && atual.raiz.isConnected) desenhar(); });
})();
