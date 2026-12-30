(function () {
  'use strict';
  const { esc, hoje, iso, parse, pl, T, maiuscula: cap } = App.u;

  Object.assign(App.I18N.en, {
    'Seu dia': 'Your day', 'Ir para hoje': 'Go to today',
    'Anotação rápida': 'Quick capture', 'Tipo de anotação': 'Capture type', 'Nota rápida': 'Quick note', 'Ideia, número, link': 'Idea, number, link', 'Nota salva': 'Note saved',
    'Agora': 'Now', 'Primeiro do dia': 'First of the day', 'Ficou pendente': 'Left pending', 'Depois': 'Later',
    'Nada pendente': 'Nothing pending', 'Aproveite o dia.': 'Enjoy your day.',
    'Dia todo': 'All day',
    'Sem horário': 'No time set',
    'Pôr em foco: {titulo}': 'Focus on: {titulo}',
    'Criar como tarefa: {quando}': 'Create as task: {quando}', 'O que fazer e quando': 'What to do and when', 'Tarefa rápida': 'Quick task', 'Termina hoje': 'Ends today', 'até {data}': 'until {data}', 'Falta 1 dia': '1 day left', 'Faltam {n} dias': '{n} days left'
  });

  const INI_H = 8, FIM_H = 19, ALTURA_MAX = 140, TITULO_NOTA = 80;
  const VISTO = App.u.CHECK;
  const fmt = (dia, opc) => parse(dia).toLocaleDateString(App.u.locale, opc);
  const { nomeDia } = App.u;
  const diaLongo = dia => `${dia === hoje() ? App.t('Hoje') : nomeDia(dia)}, ${fmt(dia, { day: 'numeric', month: 'long' })}`;

  let atual = null, sel = '', semana = 0, foco = null, pulo = 0, vistoHoje = '';
  let recusada = false, modo = 'nota', rascunhoNota = '', tocando = false, assentando = 0, travaRoda = 0, pulsar = false;

  function inicioDaSemana(dia) {
    const t = parse(dia);
    const ini = App.u.inicioSemana();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getDay() - ini + 7) % 7);
  }

  function dias(qual) {
    const ini = inicioDaSemana(hoje());
    return Array.from({ length: 7 }, (_, i) => iso(new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + qual * 7 + i)));
  }

  const ordenar = (a, b) => App.u.porData(a, b) || App.u.porHoraEPrioridade(a, b);

  function gastoDoDia(dia) {
    let total = 0;
    for (const i of App.ativos(App.estado.itens)) {
      if (App.u.diaPago(i) !== dia || !(App.u.ehGasto(i) || i.pago)) continue;
      total += i.valorPago ?? i.valorMax ?? i.valorMin ?? 0;
    }
    return total;
  }

  function dados() {
    const h = hoje();
    const doDia = App.calendario.doDia(sel);
    const tarefas = doDia.filter(App.u.ehTarefa);
    const comps = doDia.filter(App.u.ehCompromisso);
    const atrasadas = sel === h ? App.itens.tarefas().filter(i => !i.feito && i.data && i.data < h) : [];
    const pendentes = atrasadas.concat(tarefas.filter(i => !i.feito)).sort(ordenar);
    const i = pendentes.length ? pulo % pendentes.length : 0;
    const emFoco = pendentes.find(x => x.id === foco) || pendentes[i] || null;
    const semHora = atrasadas.concat(tarefas.filter(x => !x.hora && !x.feito)).filter(x => x !== emFoco).sort(ordenar);
    const horaDe = c => c.hora && (!c.dataFim || App.recorrencia.trecho(c, sel)?.n === 1) ? c.hora : '';
    const linha = tarefas.filter(x => x.hora).map(x => ({ it: x, hora: x.hora, comp: false }))
      .concat(comps.map(x => ({ it: x, hora: horaDe(x), comp: true })))
      .sort((a, b) => a.hora.localeCompare(b.hora) || a.it.titulo.localeCompare(b.it.titulo, App.u.locale));
    return { h, pendentes, emFoco, i, semHora, linha };
  }

  function diasHtml(qual) {
    const h = hoje();
    return dias(qual).map(dia => {
      const lista = App.calendario.doDia(dia);
      const t = lista.filter(x => App.u.ehTarefa(x) && !x.feito).length;
      const c = lista.filter(App.u.ehCompromisso).length;
      const pontos = '<i class="t"></i>'.repeat(Math.min(t, 3)) + '<i class="c"></i>'.repeat(Math.min(c, 3));
      const rot = [`${nomeDia(dia)}, ${fmt(dia, { day: 'numeric', month: 'long' })}`, t && pl(t, 'tarefa', 'tarefas'), c && pl(c, 'compromisso', 'compromissos')].filter(Boolean).join(', ');
      return `<button type="button" class="hj-d${dia === sel ? ' on' : ''}${dia === h ? ' hoje' : ''}" data-dia="${dia}" data-foco="dia:${dia}" aria-pressed="${dia === sel}" aria-label="${esc(rot)}">
        <span aria-hidden="true">${esc(cap(fmt(dia, { weekday: 'short' }).replace(/\.$/, '')))}</span><strong aria-hidden="true">${parse(dia).getDate()}</strong><span class="hj-pontos" aria-hidden="true">${pontos}</span></button>`;
    }).join('');
  }

  const semanaHtml = () => [-1, 0, 1].map(k => `<div class="hj-pag"${k ? ' inert' : ''}>${diasHtml(semana + k)}</div>`).join('');

  const forte = v => `<b class="data">${esc(v)}</b>`;
  const comData = (frase, data) => esc(App.t(frase, { data: '\u0001' })).replace('\u0001', () => forte(data));
  const quandoTarefa = (i, h) => [i.data && i.data < h ? comData('Atrasada · {data}', App.u.fmtData(i.data)) : i.hora ? forte(App.u.fmtHora(i.hora)) : '', esc(i.categoria || '')].filter(Boolean).join(' · ');

  function focoHtml(d) {
    const x = d.emFoco;
    if (!x) return `<span class="hj-rot">${T(sel === d.h ? 'Agora' : 'Primeiro do dia')}</span><h2 class="hj-foco-t">${T('Nada pendente')}</h2><p class="hj-sub">${T('Aproveite o dia.')}</p>`;
    const sub = quandoTarefa(x, d.h);
    return `<span class="hj-rot">${T(sel === d.h ? 'Agora' : sel < d.h ? 'Ficou pendente' : 'Primeiro do dia')}</span>
      <h2 class="hj-foco-t"><button type="button" data-abrir="${esc(x.id)}" data-foco="dia:abrir" aria-label="${T('Abrir')}: ${esc(x.titulo)}">${esc(x.titulo)}</button></h2>
      ${sub ? `<p class="hj-sub">${sub}</p>` : ''}
      <div class="hj-acoes"><button type="button" class="botao primario hj-concluir" data-concluir="${esc(x.id)}" data-foco="dia:concluir"><span class="hj-visto" aria-hidden="true">${VISTO}</span><span>${T('Concluir')}</span></button>
      ${d.pendentes.length > 1 ? `<button type="button" class="botao hj-depois" data-depois="${d.i}" data-foco="dia:depois">${T('Depois')}</button>` : ''}</div>`;
  }

  function blocoHtml(b, d) {
    const x = b.it;
    const quando = b.comp ? App.calendario.quandoNoDia(x, sel) : App.u.fmtHora(x.hora);
    const hora = b.hora ? App.u.fmtHora(b.hora) : App.t('Dia todo');
    const rotulo = b.comp ? [App.t('Compromisso') + ': ' + x.titulo, quando].filter(Boolean).join(', ')
      : x.feito ? `${App.t('Abrir')}: ${x.titulo}` : App.t('Pôr em foco: {titulo}', { titulo: x.titulo });
    return `<button type="button" class="hj-bloco ${b.comp ? 'comp' : 'tar'}${x.feito ? ' feito' : ''}${d.emFoco === x ? ' foco' : ''}" data-${b.comp || x.feito ? 'abrir' : 'focar'}="${esc(x.id)}" data-foco="dia:b:${esc(x.id)}" aria-label="${esc(rotulo)}">
      <b>${esc(hora)}</b><span>${esc(x.titulo)}</span></button>`;
  }

  function linhaHtml(d) {
    const horas = d.linha.filter(b => b.hora).map(b => Number(b.hora.slice(0, 2)));
    const soltos = d.linha.filter(b => !b.hora);
    let corpo = soltos.length ? `<div class="hj-h"><span class="hj-hl"></span><div class="hj-hc">${soltos.map(b => blocoHtml(b, d)).join('')}</div></div>` : '';
    if (horas.length) {
      for (let h = Math.min(INI_H, ...horas); h <= Math.max(FIM_H, ...horas); h++) {
        const da = d.linha.filter(b => b.hora && Number(b.hora.slice(0, 2)) === h);
        corpo += `<div class="hj-h${da.length ? '' : ' vaga'}"><span class="hj-hl" aria-hidden="true">${esc(App.u.fmtHora(String(h).padStart(2, '0') + ':00'))}</span><div class="hj-hc">${da.map(b => blocoHtml(b, d)).join('')}</div></div>`;
      }
    }
    return `<h2 class="hj-tit" id="hj-linha">${esc(diaLongo(sel))}</h2><div class="hj-horas">${corpo}</div>`;
  }

  function filaHtml(d) {
    if (!d.semHora.length) return '';
    return `<h2 class="hj-tit">${T('Sem horário')}<span>${d.semHora.length}</span></h2><ul>${d.semHora.map(x => {
      const sub = quandoTarefa(x, d.h);
      return `<li data-id="${esc(x.id)}"><button type="button" class="hj-check" data-concluir="${esc(x.id)}" data-foco="dia:c:${esc(x.id)}" aria-label="${T('Concluir')}: ${esc(x.titulo)}"><span>${VISTO}</span></button>
        <button type="button" class="hj-item" data-abrir="${esc(x.id)}" data-foco="dia:i:${esc(x.id)}" aria-label="${T('Abrir')}: ${esc(x.titulo)}"><span>${esc(x.titulo)}</span>${sub ? `<small${x.data < d.h ? ' class="atrasada"' : ''}>${sub}</small>` : ''}</button></li>`;
    }).join('')}</ul>`;
  }

  function contagemHtml() {
    if (!App.modulos.ligado('calendario')) return '';
    const lista = App.itens.compromissos().filter(c => c.contagem).map(c => {
      const inicio = App.recorrencia.daVez(c), fim = App.recorrencia.fim(c, inicio), ateFim = !!c.dataFim && inicio <= hoje();
      const dia = ateFim ? fim : inicio, hora = ateFim ? (c.horaFim === '00:00' ? null : c.horaFim) : c.hora;
      return { c, dia, hora, ateFim, n: App.u.dias(dia) };
    }).filter(x => x.n > 0 || (x.n === 0 && x.ateFim)).sort((a, b) => a.n - b.n);
    if (!lista.length) return '';
    return `<h2 class="hj-tit">${T('Contagem regressiva')}</h2><ul>${lista.map(({ c, dia, hora, ateFim, n }) => `<li><button type="button" data-abrir="${esc(c.id)}" data-foco="dia:cr:${esc(c.id)}">
      <strong>${n === 0 ? T('Termina hoje') : n === 1 ? T('Falta 1 dia') : T('Faltam {n} dias', { n })}</strong><span>${esc(c.titulo)}</span><small>${[ateFim ? comData('até {data}', App.u.fmtData(c.horaFim === '00:00' ? c.dataFim : dia)) : forte(App.u.fmtData(dia)), hora && forte(App.u.fmtHora(hora))].filter(Boolean).join(' · ')}</small></button></li>`).join('')}</ul>`;
  }

  const passoSemana = () => {
    const p = atual.slots.semana.children;
    return p.length > 1 ? p[1].offsetLeft - p[0].offsetLeft : 0;
  };
  const centrar = () => { if (atual && atual.raiz.isConnected) atual.slots.semana.scrollLeft = passoSemana(); };

  function desenhar(anima) {
    if (!atual || !atual.raiz.isConnected) return;
    soltar();
    const r = atual.raiz, chave = App.u.chaveFoco(r), viz = vizinhas(chave), d = dados(), s = atual.slots;
    s.semana.innerHTML = semanaHtml();
    if (pulsar) s.semana.children[1].querySelector('.hj-d.on')?.classList.add('escolhido');
    pulsar = false;
    centrar();
    s.hoje.hidden = semana === 0 && sel === d.h;
    s.foco.innerHTML = focoHtml(d);
    const focoAntes = s.foco.dataset.id || '', focoAgora = d.emFoco ? d.emFoco.id : '';
    s.foco.dataset.id = focoAgora;
    s.agenda.innerHTML = d.linha.length ? linhaHtml(d) : '';
    s.agenda.hidden = !d.linha.length;
    s.fila.innerHTML = filaHtml(d);
    s.fila.hidden = !d.semHora.length;
    s.habitos.innerHTML = sel === d.h ? App.habitos.inicioHtml() : '';
    s.habitos.hidden = !s.habitos.innerHTML;
    s.conta.innerHTML = contagemHtml();
    s.conta.hidden = !s.conta.innerHTML;
    s.total.textContent = App.gastoRapido.reais(gastoDoDia(d.h));
    aplicarModulos();
    const anim = anima && !App.u.reduzMovimento();
    for (const el of [s.foco, s.agenda, s.fila]) {
      el.classList.remove('entra');
      if (anim && (anima !== 'foco' || (el === s.foco && focoAntes !== focoAgora))) { void el.offsetWidth; el.classList.add('entra'); }
    }
    if (chave && !App.u.focarChave(r, chave, { preventScroll: true })) {
      const alvo = [...viz, 'dia:concluir', 'dia:' + sel].map(k => r.querySelector(`[data-foco="${CSS.escape(k)}"]`)).find(Boolean);
      if (alvo) alvo.focus();
    }
  }
  const animar = anima => { if (atual) App.mov.assentar(atual.raiz, '.hj-fila li', () => desenhar(anima)); };

  function vizinhas(chave) {
    const li = chave && document.activeElement.closest('.hj-fila li');
    if (!li) return [];
    const ids = [...li.parentElement.children].map(x => x.dataset.id), n = ids.indexOf(li.dataset.id), prefixo = chave.slice(0, 6);
    return [...ids.slice(n + 1), ...ids.slice(0, n).reverse()].map(id => prefixo + id);
  }
  function soltar() {
    clearTimeout(atual.espera);
    atual.espera = 0;
  }
  function segurar() {
    const ctx = atual;
    clearTimeout(ctx.espera);
    ctx.espera = setTimeout(() => { if (atual === ctx) animar('foco'); }, App.mov.tempo('--dur-visto') + App.mov.tempo('--passo'));
  }
  function concluir(botao, id) {
    const it = App.itens.achar(id);
    if (!it || it.feito) return;
    foco = null;
    if (!App.u.reduzMovimento()) { botao.classList.add('feito'); segurar(); }
    App.itens.concluir(id, true);
    App.toastDesfazer(App.t('Tarefa concluída'), () => {
      if (atual) soltar();
      foco = id;
      App.itens.concluir(id, false);
      App.realcar(id, { rolar: false });
    });
  }

  function escolher(dia) { sel = dia; foco = null; pulo = 0; pulsar = true; desenhar(true); }

  function virarSemana(k) {
    semana += k;
    escolher(App.u.somarDias(sel, k * 7));
  }

  function assentar() {
    if (tocando || !atual || !atual.raiz.isConnected) return;
    const x = atual.slots.semana.scrollLeft, p = passoSemana();
    if (!p) return;
    const n = Math.round(x / p);
    if (n !== 1 && Math.abs(x - n * p) <= 2) virarSemana(n - 1);
  }
  const agendarAssento = () => { clearTimeout(assentando); assentando = setTimeout(assentar, 120); };

  function roda(ev) {
    if (ev.ctrlKey || Math.abs(ev.deltaY) <= Math.abs(ev.deltaX)) return;
    ev.preventDefault();
    if (Date.now() < travaRoda) return;
    travaRoda = Date.now() + 450;
    atual.slots.semana.scrollBy({ left: Math.sign(ev.deltaY) * passoSemana(), behavior: App.u.reduzMovimento() ? 'auto' : 'smooth' });
  }

  function tecla(ev) {
    const passo = { ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7 }[ev.key];
    const b = ev.target.closest('[data-dia]');
    if (!passo || !b || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    ev.preventDefault();
    const dia = App.u.somarDias(b.dataset.dia, passo);
    semana = Math.round((inicioDaSemana(dia) - inicioDaSemana(hoje())) / 6048e5);
    escolher(dia);
    const alvo = atual.slots.semana.querySelector(`[data-dia="${dia}"]`);
    if (alvo) alvo.focus({ preventScroll: true });
  }

  function crescer() {
    const c = atual.slots.texto;
    c.style.height = 'auto';
    if (c.scrollHeight) c.style.height = Math.min(c.scrollHeight, ALTURA_MAX) + 'px';
  }

  function aplicarModulos() {
    const tem = { nota: App.modulos.ligado('notas'), gasto: App.modulos.ligado('gastos'), tarefa: true };
    const caixa = atual.raiz.querySelector('.hj-anota');
    caixa.querySelectorAll('[data-modo]').forEach(b => { b.hidden = !tem[b.dataset.modo]; });
    if (!tem[modo]) trocarModo(tem.nota ? 'nota' : 'tarefa');
  }

  function trocarModo(novo) {
    modo = novo;
    const r = atual.raiz;
    r.querySelectorAll('[data-modo]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    r.querySelectorAll('[data-painel]').forEach(p => { p.hidden = !p.dataset.painel.split(' ').includes(modo); });
    if (modo === 'gasto') return;
    const c = atual.slots.texto;
    c.placeholder = App.t(modo === 'tarefa' ? 'O que fazer e quando' : 'Ideia, número, link');
    c.setAttribute('aria-label', App.t(modo === 'tarefa' ? 'Tarefa rápida' : 'Nota rápida'));
    crescer();
    previa();
  }

  const chaveRascunho = () => 'organizador-rascunho:' + App.registros.chave();
  function guardarRascunho(texto) {
    rascunhoNota = texto;
    try { if (texto) sessionStorage.setItem(chaveRascunho(), texto); else sessionStorage.removeItem(chaveRascunho()); } catch (err) {}
  }
  function lerRascunho() {
    try { return sessionStorage.getItem(chaveRascunho()) || ''; } catch (err) { return ''; }
  }
  function desfazerAnotacao(colecao, lista, criado, escrito, tipo) {
    const visto = criado.atualizadoEm;
    return () => {
      const vivo = App.u.achar(App.estado[lista], criado.id);
      if (!vivo || vivo.excluidoEm) return;
      if (vivo.atualizadoEm !== visto || !atual || !atual.raiz.isConnected) return colecao.excluir(criado.id, { silencioso: true });
      colecao.apagar(criado.id);
      const campo = atual.slots.texto.value;
      if (modo === 'gasto') trocarModo(tipo);
      escreverNota(campo.trim() ? escrito.trimEnd() + '\n' + campo : escrito);
      atual.slots.texto.focus();
    };
  }

  function escreverNota(texto) {
    atual.slots.texto.value = texto;
    guardarRascunho(texto);
    if (!texto) recusada = false;
    crescer();
    previa();
  }

  const lerFrase = () => {
    const texto = atual.slots.texto.value.trim();
    if (recusada || texto.includes('\n')) return null;
    const r = App.frase.ler(texto, hoje(), App.u.ordemData());
    return r && { ...r, data: r.data || hoje() };
  };

  function previa() {
    const r = modo === 'gasto' ? null : lerFrase(), caixa = atual.slots.previa;
    caixa.hidden = !r;
    if (!r) return;
    const quando = [r.titulo, App.u.fmtData(r.data), r.hora && App.u.fmtHora(r.hora)].filter(Boolean).join(' · ');
    const html = modo === 'tarefa'
      ? `<span>${T('Vai salvar: {quando}', { quando })}</span> <button type="button" class="link" data-recusar>${T('Manter como texto')}</button>`
      : `<button type="button" class="link" data-virar>${T('Criar como tarefa: {quando}', { quando })}</button>`;
    if (caixa.innerHTML !== html) caixa.innerHTML = html;
  }

  function salvarTarefa() {
    const escrito = atual.slots.texto.value, texto = escrito.trim(), primeira = texto.split('\n')[0];
    if (!texto) { atual.slots.texto.focus(); return; }
    const r = lerFrase(), destino = App.estado.prefs.destinoNovo;
    const it = App.itens.criar({ tipo: 'tarefa', janelaId: 'tarefas', titulo: r ? r.titulo : App.u.curto(primeira, TITULO_NOTA), notas: primeira === texto && texto.length <= TITULO_NOTA ? '' : texto, data: r ? r.data : null, hora: r ? r.hora : null,
      noLista: destino !== 'kanban', noKanban: destino === 'kanban' || destino === 'ambos' });
    escreverNota('');
    atual.slots.texto.focus();
    App.toastDesfazer(App.t('Tarefa criada'), desfazerAnotacao(App.itens, 'itens', it, escrito, 'tarefa'));
  }

  function salvarNota() {
    if (modo === 'tarefa') return salvarTarefa();
    const escrito = atual.slots.texto.value, texto = escrito.trim();
    if (!texto) { atual.slots.texto.focus(); return; }
    const primeira = texto.split('\n')[0];
    const nota = App.notas.criar({ titulo: App.u.curto(primeira, TITULO_NOTA), texto: primeira === texto && texto.length <= TITULO_NOTA ? '' : texto });
    escreverNota('');
    atual.slots.texto.focus();
    App.toastDesfazer(App.t('Nota salva'), desfazerAnotacao(App.notas, 'notas', nota, escrito, 'nota'));
  }

  function clicar(ev) {
    const el = ev.target.closest('button');
    if (!el || !atual.raiz.contains(el)) return;
    const d = el.dataset;
    if (d.habito) return App.habitos.clicar(d);
    if (d.modo) return trocarModo(d.modo);
    if (d.virar !== undefined) return salvarTarefa();
    if (d.recusar !== undefined) { recusada = true; previa(); return atual.slots.texto.focus(); }
    if (d.dia) return escolher(d.dia);
    if (d.hoje !== undefined) { semana = 0; return escolher(hoje()); }
    if (d.depois !== undefined) { foco = null; pulo = Number(d.depois) + 1; return desenhar(true); }
    if (d.focar) { foco = d.focar; desenhar(true); const c = atual.raiz.querySelector('.hj-concluir'); if (c && App.u.movel()) c.scrollIntoView({ block: 'center', behavior: App.u.reduzMovimento() ? 'auto' : 'smooth' }); return; }
    if (d.concluir) { if (ev.detail < 2) concluir(el, d.concluir); return; }
    if (d.abrir) { const item = App.itens.achar(d.abrir); if (item) App.abrirItem(item); }
  }

  function montar(el) {
    el.textContent = '';
    const raiz = document.createElement('div');
    raiz.className = 'visao-inicio hj-vista';
    raiz.innerHTML = `<section class="hj-cartao hj-anota" aria-label="${T('Anotação rápida')}">
        <div class="hj-modo" role="group" aria-label="${T('Tipo de anotação')}"><button type="button" data-modo="nota">${T('Nota')}</button><button type="button" data-modo="gasto">${T('Gasto')}</button><button type="button" data-modo="tarefa">${T('Tarefa')}</button></div>
        <div class="hj-lado"><a class="hj-link" href="#/notas" data-painel="nota">${T('Ver notas')}</a><a class="hj-link" href="#/gastos" data-painel="gasto" title="${T('Ver gastos')}">${T('Hoje')}: <span data-s="total"></span></a></div>
        <form class="hj-nota" data-painel="nota tarefa" novalidate><div class="hj-nota-caixa"><textarea data-s="texto" class="hj-nota-campo" rows="1" maxlength="10000" placeholder="${T('Ideia, número, link')}" aria-label="${T('Nota rápida')}" data-foco="nota:campo"></textarea><button type="submit" class="hj-nota-enviar">${T('Anotar')}</button></div><p class="dica-campo frase hj-previa" data-s="previa" aria-live="polite" hidden></p></form>
        <div class="hj-gasto" data-s="campo" data-painel="gasto"></div>
      </section>
      <header class="hj-topo"><h1>${T('Seu dia')}</h1><button type="button" class="botao hj-hoje" data-hoje data-foco="dia:hoje" aria-label="${T('Ir para hoje')}">${T('Hoje')}</button></header>
      <div class="hj-semana" data-s="semana"></div>
      <div class="hj-grade">
        <section class="hj-cartao hj-foco" data-s="foco" aria-live="polite"></section>
        <section class="hj-cartao hj-agenda" data-s="agenda" aria-labelledby="hj-linha"></section>
        <section class="hj-fila" data-s="fila"></section>
      </div>
      <section class="hj-habitos" data-s="habitos"></section>
      <section class="hj-conta" data-s="conta"></section>`;
    el.append(raiz);
    const slots = {};
    raiz.querySelectorAll('[data-s]').forEach(n => { slots[n.dataset.s] = n; });
    slots.hoje = raiz.querySelector('.hj-hoje');
    atual = { raiz, slots, espera: 0 };
    semana = 0; sel = vistoHoje = hoje(); foco = null; pulo = 0; tocando = false;
    raiz.addEventListener('click', clicar);
    const forma = raiz.querySelector('.hj-nota'), texto = slots.texto, faixa = slots.semana;
    texto.value = rascunhoNota = rascunhoNota || lerRascunho();
    texto.addEventListener('input', () => { guardarRascunho(texto.value); if (!texto.value.trim()) recusada = false; crescer(); previa(); });
    texto.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing || (App.u.movel() && !ev.ctrlKey && !ev.metaKey)) return;
      ev.preventDefault();
      salvarNota();
    });
    forma.addEventListener('mousedown', ev => { if (ev.target.closest('button')) ev.preventDefault(); });
    forma.addEventListener('submit', ev => { ev.preventDefault(); salvarNota(); });
    faixa.addEventListener('scroll', agendarAssento, { passive: true });
    faixa.addEventListener('wheel', roda, { passive: false });
    faixa.addEventListener('keydown', tecla);
    faixa.addEventListener('touchstart', () => { tocando = true; }, { passive: true });
    for (const fim of ['touchend', 'touchcancel']) faixa.addEventListener(fim, () => { tocando = false; agendarAssento(); }, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => { centrar(); if (modo !== 'gasto') crescer(); }).observe(faixa);
    App.gastoRapido.montar(slots.campo);
    trocarModo(modo);
    desenhar(true);
  }

  App.on('mudou', () => { if (atual && !atual.espera) animar('foco'); });
  App.on('dia', () => {
    const h = hoje();
    if (sel === vistoHoje) { sel = h; semana = 0; foco = null; pulo = 0; }
    vistoHoje = h;
    desenhar(false);
  });

  App.registrarVisao('inicio', { titulo: 'Início', render: montar });
  let diaVisto = hoje();
  const verificarDia = () => {
    const h = hoje();
    if (h === diaVisto) return;
    diaVisto = h;
    App.emit('dia', { dia: h });
  };
  setInterval(verificarDia, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificarDia(); });
})();
