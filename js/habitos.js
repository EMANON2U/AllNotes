(function () {
  'use strict';
  const { esc, T, icone, iso, parse, hoje, somarDias, ehHabito } = App.u;

  Object.assign(App.I18N.en, {
    'Hábitos': 'Habits', 'Novo hábito': 'New habit', 'Editar hábito': 'Edit habit', 'Excluir hábito': 'Delete habit', 'Hábitos de hoje': 'Today’s habits',
    'Dias da semana': 'Days of the week', 'Todos os dias': 'Every day', 'Nome': 'Name',
    'A sequência soma os dias escolhidos que você marcou sem pular nenhum. Se um deles fica sem marcar, ela recomeça. Mudar os dias vale de hoje em diante.': 'The streak adds up the chosen days you marked without skipping any. If one is left unmarked, it starts over. Changing the days applies from today on.',
    'Compacto': 'Compact', 'Completo': 'Full', 'Em uso': 'In use', 'Esta semana de {nome}': 'This week of {nome}',
    'Escolha pelo menos um dia.': 'Choose at least one day.',
    'Sequência: {n} dia': 'Streak: {n} day', 'Sequência: {n} dias': 'Streak: {n} days', 'Melhor: {n} dia': 'Best: {n} day', 'Melhor: {n} dias': 'Best: {n} days',
    'Editar o hábito {nome}': 'Edit the habit {nome}', 'Ver {nome} compacto': 'Show {nome} compact', 'Ver {nome} completo': 'Show {nome} in full', 'Últimas 5 semanas de {nome}': 'Last 5 weeks of {nome}', 'fora dos dias do hábito': 'not a day for this habit',
    '{n} de {total} hoje': '{n} of {total} today', 'Nenhum hábito marcado para hoje': 'No habit set for today',
    'Nenhum hábito ainda': 'No habits yet', 'Crie um hábito, escolha os dias e marque quando fizer.': 'Create a habit, choose the days and mark it when you do it.',
    'Hábito “{titulo}” excluído': 'Habit “{titulo}” deleted', 'Hábito restaurado': 'Habit restored', 'Marcar hoje': 'Mark today', 'Tamanho': 'Size', 'Hábitos marcados: {n}': 'Habits marked: {n}', 'Dias alterados: {n}': 'Days changed: {n}', 'Hábitos duplicados: {n}': 'Habits duplicated: {n}', 'Hábitos desligados': 'Habits are off',
    'A tela de Hábitos e os hábitos no Início saem.': 'The Habits screen and the habits on Home go away.', 'As marcações continuam guardadas.': 'Your check marks are kept.',
    'Marque o que quer repetir e veja quantos dias seguidos fez.': 'Mark what you want to repeat and see how many days in a row you did it.',
    'O hábito e as marcações dele serão excluídos para sempre. Não dá para desfazer.': 'The habit and its check marks will be deleted forever. This cannot be undone.'
  });

  const SEMANAS = 5;
  const todos = () => App.estado.habitos;
  const achar = id => todos().find(r => r.id === id) || null;
  const ativos = () => todos().filter(r => ehHabito(r) && !r.excluidoEm).sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || a.id.localeCompare(b.id));
  const idMarca = (id, data) => `${id}~${data}`;
  const diaDaSemana = data => parse(data).getDay();

  function diasEm(h, data) {
    let dias = h.agenda[0].dias;
    for (const a of h.agenda) if (a.de <= data) dias = a.dias;
    return dias;
  }
  const previsto = (h, data) => diasEm(h, data).includes(diaDaSemana(data));
  const diasAtuais = h => h.agenda[h.agenda.length - 1].dias;

  function indice() {
    const m = new Map();
    for (const r of todos()) {
      if (ehHabito(r) || !r.feito) continue;
      const [id, data] = r.id.split('~');
      if (!m.has(id)) m.set(id, new Set());
      m.get(id).add(data);
    }
    return m;
  }

  function semFalta(h, de, ate) {
    for (let d = somarDias(de, 1); d < ate; d = somarDias(d, 1)) if (previsto(h, d)) return false;
    return true;
  }

  function sequencia(h, marcas = indice().get(h.id)) {
    const h0 = hoje();
    const feitas = [...(marcas || [])].filter(d => d <= h0 && previsto(h, d)).sort();
    let corrida = 0, melhor = 0;
    feitas.forEach((d, i) => {
      corrida = i && semFalta(h, feitas[i - 1], d) ? corrida + 1 : 1;
      melhor = Math.max(melhor, corrida);
    });
    const atual = feitas.length && semFalta(h, feitas[feitas.length - 1], h0) ? corrida : 0;
    return { atual, melhor };
  }

  function marcar(id, data, feito) {
    const h = achar(id);
    if (!h || data > hoje()) return;
    const agora = App.u.agora(), r = achar(idMarca(id, data));
    if (r) Object.assign(r, { feito, atualizadoEm: agora });
    else todos().push({ id: idMarca(id, data), feito, criadoEm: agora, atualizadoEm: agora, excluidoEm: null });
    App.salvar();
  }
  const marcado = (id, data) => !!(achar(idMarca(id, data)) || {}).feito;

  function criar({ nome, dias }) {
    const agora = App.u.agora();
    const h = { id: App.u.id('h'), nome: String(nome || '').trim().slice(0, App.u.HABITO_NOME_MAX), ordem: ativos().reduce((m, x) => Math.max(m, x.ordem || 0), 0) + 1,
      agenda: [{ de: '', dias: [...dias].sort() }], criadoEm: agora, atualizadoEm: agora, excluidoEm: null };
    todos().push(h);
    App.salvar();
    return h;
  }

  function atualizar(id, { nome, dias }) {
    const h = achar(id);
    if (!h) return null;
    h.nome = String(nome || '').trim().slice(0, App.u.HABITO_NOME_MAX) || h.nome;
    const novos = [...dias].sort();
    if (novos.length && novos.join() !== diasAtuais(h).join()) {
      const h0 = hoje(), recente = iso(new Date(h.criadoEm)) === h0 || !indice().has(id);
      h.agenda = recente ? [{ de: '', dias: novos }] : [...h.agenda.filter(a => a.de < h0), { de: h0, dias: novos }];
    }
    App.u.toque(h);
    App.salvar();
    return h;
  }

  function restaurar(id) {
    const h = achar(id);
    if (!h) return;
    h.excluidoEm = null;
    App.u.toque(h);
    App.salvar();
  }

  function excluir(id, opc = {}) {
    const h = achar(id);
    if (!h || h.excluidoEm) return;
    h.excluidoEm = App.u.agora();
    App.u.toque(h);
    App.salvar();
    if (opc.silencioso) return;
    App.toastDesfazer(App.t('Hábito “{titulo}” excluído', { titulo: App.u.curto(h.nome) }), () => { restaurar(id); App.realcar(id, { rolar: false }); });
  }

  const nomeDoDia = (d, forma) => new Date(2023, 0, 1 + d).toLocaleDateString(App.u.locale, { weekday: forma }).replace(/\.$/, '').replace(/-feira$/, '');
  const semana = () => Array.from({ length: 7 }, (_, i) => (App.u.inicioSemana() + i) % 7);
  const textoDias = dias => (dias.length === 7 ? App.t('Todos os dias') : semana().filter(d => dias.includes(d)).map(d => App.u.maiuscula(nomeDoDia(d, 'short'))).join(', '));
  const contar = (n, um, varios) => T(n === 1 ? um : varios, { n });
  const textoSequencia = s => contar(s.atual, 'Sequência: {n} dia', 'Sequência: {n} dias');

  const caixasDeDia = marcados => `<div class="campo hab-form-dias">${semana().map(d =>
    `<label><input type="checkbox" name="dia" value="${d}" aria-label="${esc(nomeDoDia(d, 'long'))}"${marcados.includes(d) ? ' checked' : ''}><span aria-hidden="true">${esc(App.u.maiuscula(nomeDoDia(d, 'short')))}</span></label>`).join('')}</div>`;
  function validarDias(form) {
    const caixas = [...form.querySelectorAll('[name=dia]')];
    const validar = () => caixas[0].setCustomValidity(caixas.some(c => c.checked) ? '' : App.t('Escolha pelo menos um dia.'));
    caixas.forEach(c => c.addEventListener('change', validar));
    validar();
  }

  function abrir(h) {
    const marcados = h ? diasAtuais(h) : [0, 1, 2, 3, 4, 5, 6];
    App.folha({
      titulo: App.t(h ? 'Editar hábito' : 'Novo hábito'),
      html: `<div class="grupo"><label class="campo"><span>${T('Nome')}</span><input type="text" name="nome" maxlength="${App.u.HABITO_NOME_MAX}" autocomplete="off" value="${esc(h ? h.nome : '')}"></label></div>
        <fieldset class="grupo hab-form"><legend>${T('Dias da semana')}</legend>${caixasDeDia(marcados)}</fieldset>
        <p class="aj-grupo-desc">${T('A sequência soma os dias escolhidos que você marcou sem pular nenhum. Se um deles fica sem marcar, ela recomeça. Mudar os dias vale de hoje em diante.')}</p>
        ${h ? `<button type="button" class="botao perigo" data-hab-excluir>${T('Excluir hábito')}</button>` : ''}`,
      aoMontar(dlg, form) {
        const nome = form.elements.nome;
        const validarNome = () => nome.setCustomValidity(nome.value.trim() ? '' : App.t('Escreva um nome.'));
        nome.addEventListener('input', validarNome);
        validarNome();
        validarDias(form);
        const del = dlg.querySelector('[data-hab-excluir]');
        if (del) del.addEventListener('click', () => { dlg.close(); excluir(h.id); });
        if (!h && !App.u.movel()) nome.focus();
      },
      aoSalvar(form) {
        const dados = { nome: form.elements.nome.value, dias: [...form.querySelectorAll('[name=dia]:checked')].map(c => Number(c.value)) };
        const salvo = h ? atualizar(h.id, dados) : criar(dados);
        if (salvo) App.realcar(salvo.id);
      }
    });
  }

  const chaveTamanho = id => 'habitoCompacto:' + id;
  function compacto(h) {
    const v = App.estado.prefs[chaveTamanho(h.id)];
    return typeof v === 'boolean' ? v : App.estado.prefs.habitosCompacto === true;
  }
  function definirTamanho(id, v, focar = true) {
    App.estado.prefs[chaveTamanho(id)] = v;
    App.salvar();
    if (focar) setTimeout(() => {
      const b = atual && atual.querySelector(`[data-foco="${CSS.escape('hab:' + id + ':editar')}"]`);
      if (b) b.focus({ preventScroll: true });
    }, 0);
  }
  function menu(id, soEditar) {
    const h = achar(id);
    if (!h || h.excluidoEm) return null;
    const usado = compacto(h);
    const alternar = { rotulo: App.t(usado ? 'Completo' : 'Compacto'), fn: () => definirTamanho(id, !usado) };
    return [...(soEditar ? [] : [alternar]), { rotulo: App.t('Editar hábito'), fn: () => abrir(achar(id)) },
      'sep', { rotulo: App.t('Excluir hábito'), perigo: true, fn: () => excluir(id) }];
  }

  function botaoHoje(h, marcas) {
    const h0 = hoje(), feito = !!(marcas && marcas.has(h0));
    return `<button type="button" class="hab-hoje" data-habito="${esc(h.id)}" data-data="${h0}" data-foco="hab:${esc(h.id)}" aria-pressed="${feito}">
      <span class="hab-visto" aria-hidden="true">${App.u.CHECK}</span><span class="hab-hoje-txt">${esc(h.nome)}</span><small>${textoSequencia(sequencia(h, marcas))}</small></button>`;
  }

  function inicioHtml() {
    if (!App.modulos.ligado('habitos')) return '';
    const h0 = hoje(), m = indice();
    const lista = ativos().filter(h => previsto(h, h0));
    if (!lista.length) return '';
    const feitos = lista.filter(h => m.get(h.id)?.has(h0)).length;
    return `<h2 class="hj-tit">${T('Hábitos de hoje')}<span>${T('{n} de {total} hoje', { n: feitos, total: lista.length })}</span></h2>
      <ul class="hab-lista-hoje">${lista.map(h => `<li data-id="${esc(h.id)}">${botaoHoje(h, m.get(h.id))}</li>`).join('')}</ul>`;
  }

  const inicioDaGrade = (h0, semanas = SEMANAS) => somarDias(h0, -((diaDaSemana(h0) - App.u.inicioSemana() + 7) % 7) - 7 * (semanas - 1));

  function celulas(h, marcas, foco, semanas) {
    const h0 = hoje(), inicio = inicioDaGrade(h0, semanas);
    const datas = Array.from({ length: 7 * semanas }, (_, i) => somarDias(inicio, i));
    const vale = d => d <= h0 && previsto(h, d);
    const parada = vale(foco) && foco >= inicio ? foco : datas.filter(vale).pop();
    return datas.map(d => {
      if (d > h0) return `<span class="hab-cel futuro" aria-hidden="true">${parse(d).getDate()}</span>`;
      const feito = !!(marcas && marcas.has(d)), ligado = previsto(h, d), dia = parse(d);
      const rotulo = dia.toLocaleDateString(App.u.locale, { weekday: 'long', day: 'numeric', month: 'long' }) + (ligado ? '' : ', ' + App.t('fora dos dias do hábito'));
      return `<button type="button" class="hab-cel${d === h0 ? ' hoje' : ''}" data-habito="${esc(h.id)}" data-data="${d}" data-foco="hab:${esc(h.id)}:${d}" tabindex="${d === parada ? 0 : -1}" aria-label="${esc(rotulo)}"${ligado ? ` aria-pressed="${feito}"` : ' disabled'}>
        <span aria-hidden="true">${dia.getDate()}</span>${feito && ligado ? `<i aria-hidden="true">${App.u.CHECK}</i>` : ''}</button>`;
    }).join('');
  }

  function grade(h, marcas, semanas) {
    return `<div class="hab-grade" role="group" aria-label="${T(semanas === 1 ? 'Esta semana de {nome}' : 'Últimas 5 semanas de {nome}', { nome: h.nome })}">
        ${semana().map(d => `<span class="hab-sem" aria-hidden="true">${esc(App.u.maiuscula(nomeDoDia(d, 'short')))}</span>`).join('')}
        ${celulas(h, marcas, paradas.get(h.id), semanas)}
      </div>`;
  }

  function cartao(h, marcas) {
    const s = sequencia(h, marcas), curto = compacto(h);
    const editar = `<button type="button" class="botao-icone" data-hab-editar="${esc(h.id)}" data-foco="hab:${esc(h.id)}:editar" aria-label="${T('Editar o hábito {nome}', { nome: h.nome })}" title="${T('Editar hábito')}">${icone('lapis')}</button>`;
    const tamanho = `<button type="button" class="botao-icone hab-tam" data-hab-tam="${esc(h.id)}" data-foco="hab:${esc(h.id)}:tam" aria-label="${T(curto ? 'Ver {nome} completo' : 'Ver {nome} compacto', { nome: h.nome })}" title="${T(curto ? 'Completo' : 'Compacto')}">${curto ? EXPANDIR : ENCOLHER}</button>`;
    const acoes = `<div class="hab-acoes">${tamanho}${editar}</div>`, extra = tocado === h.id ? ' tocado' : '';
    if (curto) {
      return `<article class="hab compacto${extra}" data-id="${esc(h.id)}">
      <header class="hab-topo"><div><h2>${esc(h.nome)}</h2><p>${textoSequencia(s)}</p></div>${acoes}</header>
      ${grade(h, marcas, 1)}</article>`;
    }
    return `<article class="hab${extra}" data-id="${esc(h.id)}">
      <header class="hab-topo"><div><h2>${esc(h.nome)}</h2><p>${esc(textoDias(diasAtuais(h)))}</p></div>${acoes}</header>
      <p class="hab-seq"><strong>${textoSequencia(s)}</strong><span>${contar(s.melhor, 'Melhor: {n} dia', 'Melhor: {n} dias')}</span></p>
      <p class="hab-periodo">${esc(App.u.fmtDiaMes(parse(inicioDaGrade(hoje()))))} – ${esc(App.u.fmtDiaMes(parse(hoje())))}</p>
      ${grade(h, marcas, SEMANAS)}</article>`;
  }

  const desenho = p => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
  const ENCOLHER = desenho('M8.5 3.5v5h-5M11.5 16.5v-5h5M8.5 8.5l-5-5M11.5 11.5l5 5'), EXPANDIR = desenho('M3.5 8V3.5H8M16.5 12v4.5H12M3.5 3.5 8 8M16.5 16.5 12 12');
  const escolhidos = ids => ids.map(achar).filter(h => h && !h.excluidoEm);
  const noBotao = (botao, itens) => { const r = botao.getBoundingClientRect(); App.menu.abrir(r.left, r.top - 8 - 44 * itens.length, itens, botao); };
  function marcarVarios(ids, botao, sair) {
    const h0 = hoje(), lista = escolhidos(ids).filter(h => previsto(h, h0) && !marcado(h.id, h0));
    sair();
    lista.forEach(h => marcar(h.id, h0, true));
    App.toastDesfazer(App.t('Hábitos marcados: {n}', { n: lista.length }), () => lista.forEach(h => marcar(h.id, h0, false)));
  }
  function tamanhoDeVarios(ids, botao, sair) {
    noBotao(botao, [['Compacto', true], ['Completo', false]].map(([rotulo, v]) => ({ rotulo: App.t(rotulo), fn: () => { const lista = escolhidos(ids); sair(); lista.forEach(h => definirTamanho(h.id, v, false)); } })));
  }
  function diasDeVarios(ids, botao, sair) {
    const lista = escolhidos(ids);
    if (!lista.length) return;
    App.folha({
      titulo: App.t('Dias da semana'),
      html: `<fieldset class="grupo hab-form"><legend>${T('Dias da semana')}</legend>${caixasDeDia(diasAtuais(lista[0]))}</fieldset>`,
      aoMontar(dlg, form) { validarDias(form); },
      aoSalvar(form) {
        const dias = [...form.querySelectorAll('[name=dia]:checked')].map(c => Number(c.value));
        const antes = lista.map(h => [h.id, h.nome, h.agenda.map(a => ({ ...a }))]);
        sair();
        lista.forEach(h => atualizar(h.id, { nome: h.nome, dias }));
        App.toastDesfazer(App.t('Dias alterados: {n}', { n: lista.length }), () => { antes.forEach(([id, , agenda]) => { const h = achar(id); h.agenda = agenda; App.u.toque(h); }); App.salvar(); });
      }
    });
  }
  function duplicarVarios(ids, botao, sair) {
    const lista = escolhidos(ids);
    sair();
    const copias = lista.map(h => criar({ nome: App.t('{nome} (cópia)', { nome: h.nome }), dias: diasAtuais(h) }).id);
    App.toastDesfazer(App.t('Hábitos duplicados: {n}', { n: copias.length }), () => copias.forEach(id => excluir(id, { silencioso: true })));
  }
  const emVarios = fn => (botao, ids, sair) => fn(ids, botao, sair);
  App.emMassa.registrar('habito', () => ({ botoes: [
    { id: 'marcar', rotulo: 'Marcar hoje', icone: icone('check'), fn: emVarios(marcarVarios) }, { id: 'dias', rotulo: 'Dias da semana', icone: icone('cal'), fn: emVarios(diasDeVarios) },
    { id: 'tamanho', rotulo: 'Tamanho', icone: icone('grade'), fn: emVarios(tamanhoDeVarios) }, { id: 'duplicar', rotulo: 'Duplicar', icone: icone('copy'), fn: emVarios(duplicarVarios) }
  ] }));

  let atual = null, tocado = null;
  const paradas = new Map();

  function desenhar() {
    if (!atual || !atual.isConnected) return;
    const chave = App.u.chaveFoco(atual), lista = ativos(), m = indice(), h0 = hoje();
    const deHoje = lista.filter(h => previsto(h, h0)), feitos = deHoje.filter(h => m.get(h.id)?.has(h0)).length;
    const sub = !lista.length ? '' : deHoje.length ? T('{n} de {total} hoje', { n: feitos, total: deHoje.length }) : T('Nenhum hábito marcado para hoje');
    atual.innerHTML = `<div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Hábitos')}</h1>${sub ? `<p class="subtitulo">${sub}</p>` : ''}</div></div>
      ${lista.length ? `<div class="hab-cartoes">${lista.map(h => cartao(h, m.get(h.id))).join('')}<button type="button" class="cartao-novo" data-hab-novo data-foco="hab:novo">${icone('plus')}${T('Novo hábito')}</button></div>`
        : `<div class="vazio">${icone('habitos')}<p class="vazio-tit">${T('Nenhum hábito ainda')}</p><p class="vazio-txt">${T('Crie um hábito, escolha os dias e marque quando fizer.')}</p><button type="button" class="botao primario" data-hab-novo data-foco="hab:novo">${T('Novo hábito')}</button></div>`}`;
    App.u.focarChave(atual, chave, { preventScroll: true });
  }

  const clicar = d => marcar(d.habito, d.data, !marcado(d.habito, d.data));

  function tecla(ev) {
    if (ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey)) {
      if (App.selecao.ativa()) return;
      const card = ev.target.closest('.hab[data-id]'), itens = card && menu(card.dataset.id);
      if (!itens) return;
      ev.preventDefault();
      ev.stopPropagation();
      const r = ev.target.getBoundingClientRect();
      App.menu.abrir(r.left, r.bottom, App.selecao.juntar(ev.target, itens), ev.target);
      return;
    }
    const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key];
    const b = ev.target.closest('.hab-cel[data-data]');
    if (!passo || !b || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const grade = b.closest('.hab-grade');
    for (let i = 1; i <= 7 * SEMANAS; i++) {
      const alvo = grade.querySelector(`[data-data="${somarDias(b.dataset.data, passo * i)}"]`);
      if (!alvo) return;
      if (alvo.disabled) continue;
      ev.preventDefault();
      b.tabIndex = -1;
      alvo.tabIndex = 0;
      paradas.set(alvo.dataset.habito, alvo.dataset.data);
      alvo.focus();
      return;
    }
  }

  App.habitos = { ativos, achar, criar, atualizar, excluir, restaurar, marcar, marcado, sequencia, abrir, inicioHtml, clicar, menu };

  App.registrarVisao('habitos', {
    titulo: 'Hábitos',
    render(el) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-habitos';
      el.append(raiz);
      atual = raiz;
      paradas.clear();
      tocado = null;
      raiz.addEventListener('click', ev => {
        const b = ev.target.closest('button');
        if (!b) return;
        if (b.dataset.habito) {
          paradas.set(b.dataset.habito, b.dataset.data);
          return clicar(b.dataset);
        }
        if (b.dataset.habTam) return definirTamanho(b.dataset.habTam, !compacto(achar(b.dataset.habTam)), false);
        if (b.dataset.habEditar) return abrir(achar(b.dataset.habEditar));
        if ('habNovo' in b.dataset) abrir(null);
      });
      raiz.addEventListener('keydown', tecla);
      raiz.addEventListener('pointerdown', ev => {
        if (ev.pointerType !== 'touch') return;
        const card = ev.target.closest('.hab[data-id]');
        tocado = card ? card.dataset.id : null;
        raiz.querySelectorAll('.hab').forEach(x => x.classList.toggle('tocado', x === card));
      });
      desenhar();
    }
  });
  App.on('mudou', desenhar);
  App.on('dia', desenhar);
})();
