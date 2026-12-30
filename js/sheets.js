(function () {
  'use strict';
  const { esc, icone, cv, hoje, T, alfa, opcoes } = App.u;
  const movel = App.u.movel;

  function chavesVizinhas(origem, chave) {
    const li = chave && origem.closest('#view li');
    if (!li) return [];
    const irmas = [...li.parentElement.children], n = irmas.indexOf(li), prefixo = chave.slice(0, chave.lastIndexOf(':') + 1);
    return [...irmas.slice(n + 1, n + 30), ...irmas.slice(0, n).reverse().slice(0, 30)]
      .map(x => (prefixo && x.querySelector(`[data-foco^="${CSS.escape(prefixo)}"]`)) || x.querySelector('[data-foco]:not([data-alca])')).filter(Boolean).map(x => x.dataset.foco);
  }
  App.folha = function (opc) {
    document.querySelectorAll('dialog.saindo').forEach(d => { if (d.fecharJa) d.fecharJa(); });
    const origem = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    const chaveOrigem = origem && origem.dataset ? origem.dataset.foco || null : null;
    const vizinhas = chavesVizinhas(origem, chaveOrigem);
    const dlg = document.createElement('dialog');
    dlg.className = 'folha' + (opc.classe ? ' ' + opc.classe : '');
    App.u.saidaAnimada(dlg);
    const idTit = App.u.id('ft');
    dlg.setAttribute('aria-labelledby', idTit);
    dlg.innerHTML = `<form class="folha-form">
      <span class="folha-grab" aria-hidden="true"></span>
      <header class="folha-topo">
        <h2 id="${idTit}">${esc(opc.titulo)}</h2>
      </header>
      <div class="folha-corpo">${opc.html || ''}</div>
      <footer class="folha-pe">
        ${opc.salvar === null ? `<button type="button" class="link forte" data-fechar>${T('Fechar')}</button>` : `<button type="button" class="link" data-fechar>${T('Cancelar')}</button>
        <button type="submit" class="link forte">${esc(opc.salvar || App.t('Salvar'))}</button>`}
      </footer>
    </form>`;
    const form = dlg.querySelector('form');
    dlg.corpo = dlg.querySelector('.folha-corpo');
    let sujo = false, seguir = null;
    const temMudanca = () => (opc.sujo ? opc.sujo(dlg) : sujo);
    dlg.marcarSujo = () => { sujo = true; };
    const sujar = ev => { if (!(ev.target instanceof Element && ev.target.closest('[data-neutro]'))) dlg.marcarSujo(); };
    form.addEventListener('input', sujar);
    form.addEventListener('change', sujar);
    const tirarErro = c => {
      const id = c.dataset.erroId;
      const p = id && document.getElementById(id);
      if (p) p.remove();
      delete c.dataset.erroId;
      c.removeAttribute('aria-invalid');
      const desc = (c.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== id);
      if (desc.length) c.setAttribute('aria-describedby', desc.join(' ')); else c.removeAttribute('aria-describedby');
    };
    const mostrarErro = c => {
      let p = c.dataset.erroId && document.getElementById(c.dataset.erroId);
      if (!p) {
        p = document.createElement('p');
        p.className = 'campo-erro';
        p.id = App.u.id('erro');
        p.setAttribute('role', 'alert');
        (c.closest('.campos-par') || c.closest('.campo') || c).after(p);
        c.dataset.erroId = p.id;
        c.setAttribute('aria-describedby', [c.getAttribute('aria-describedby'), p.id].filter(Boolean).join(' '));
      }
      p.textContent = c.validationMessage;
      c.setAttribute('aria-invalid', 'true');
    };
    let primeiroInvalido = null;
    form.addEventListener('invalid', e => {
      e.preventDefault();
      mostrarErro(e.target);
      if (primeiroInvalido) return;
      primeiroInvalido = e.target;
      setTimeout(() => { const alvo = primeiroInvalido; primeiroInvalido = null; if (alvo.isConnected) alvo.focus(); }, 0);
    }, true);
    const revalidar = () => form.querySelectorAll('[data-erro-id]').forEach(c => { if (c.validity.valid) tirarErro(c); else mostrarErro(c); });
    form.addEventListener('input', revalidar);
    form.addEventListener('change', revalidar);
    const tentarFechar = () => {
      if (dlg.classList.contains('saindo')) return;
      if (!temMudanca()) { dlg.close(); return; }
      dlg.style.removeProperty('--arrasto');
      const box = dlg.querySelector('.folha-confirma');
      if (box) {
        box.remove();
        const campo = dlg.querySelector('.folha-corpo input:not([type=hidden]):not([type=radio]):not([type=checkbox]), .folha-corpo textarea, .folha-corpo select');
        if (campo) campo.focus({ preventScroll: true });
        return;
      }
      confirmarSaida(null);
    };
    const confirmarSaida = depois => {
      const velha = dlg.querySelector('.folha-confirma');
      if (velha) velha.remove();
      const salva = !!depois && opc.salvar !== null, pergunta = depois ? 'Há alterações não salvas.' : 'Descartar alterações?';
      const box = document.createElement('div');
      box.className = 'folha-confirma';
      box.setAttribute('role', 'alertdialog');
      box.setAttribute('aria-label', App.t(pergunta));
      box.innerHTML = `<p>${T(pergunta)}</p>
        <div><button type="button" class="link perigo" data-descartar>${T('Descartar')}</button>
        <button type="button" class="link${salva ? '' : ' forte'}" data-continuar>${T('Continuar editando')}</button>${salva ? `
        <button type="button" class="link forte" data-salvar-sair>${T('Salvar e abrir')}</button>` : ''}</div>`;
      const pe = dlg.querySelector('.folha-pe');
      pe.before(box);
      box.style.bottom = pe.offsetHeight + 'px';
      box.querySelector('[data-descartar]').addEventListener('click', () => { seguir = depois; dlg.close(); });
      box.querySelector('[data-continuar]').addEventListener('click', () => box.remove());
      if (salva) box.querySelector('[data-salvar-sair]').addEventListener('click', () => {
        seguir = depois;
        box.remove();
        form.requestSubmit();
        if (dlg.open && !dlg.classList.contains('saindo')) seguir = null;
      });
      box.querySelector(salva ? '[data-salvar-sair]' : '[data-continuar]').focus({ preventScroll: true });
    };
    dlg.sairPara = fn => {
      if (dlg.classList.contains('saindo')) return;
      if (temMudanca()) { confirmarSaida(fn); return; }
      seguir = fn;
      dlg.close();
    };
    dlg.addEventListener('cancel', e => {
      e.preventDefault();
      if (Date.now() - App.corCampo.escEm < 200) return;
      if (App.corCampo.aberto()) { App.corCampo.fechar(true); return; }
      tentarFechar();
    });
    dlg.addEventListener('click', e => { if (e.target.closest('[data-fechar]')) dlg.close(); });
    dlg.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) e.target.scrollIntoView({ block: 'nearest' }); });
    let fora = 0;
    dlg.addEventListener('pointerdown', e => {
      if (e.target !== dlg) return;
      fora = Date.now();
      if (e.pointerType === 'touch') {
        const engolir = ev => { ev.preventDefault(); ev.stopPropagation(); };
        document.addEventListener('click', engolir, true);
        setTimeout(() => document.removeEventListener('click', engolir, true), 450);
      }
      tentarFechar();
    });
    dlg.addEventListener('mousedown', e => { if (e.target === dlg && Date.now() - fora > 600) tentarFechar(); });
    let arr = null;
    dlg.addEventListener('pointerdown', e => {
      if (!movel() || e.button > 0 || !e.target.closest('.folha-grab, .folha-topo') || e.target.closest('button, a, input, select, textarea')) return;
      arr = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, vy: 0 };
      dlg.setPointerCapture(e.pointerId);
      dlg.classList.remove('soltando');
    });
    dlg.addEventListener('pointermove', e => {
      if (!arr || e.pointerId !== arr.id) return;
      const dt = Math.max(1, e.timeStamp - arr.t);
      arr.vy = (e.clientY - arr.y) / dt;
      arr.y = e.clientY; arr.t = e.timeStamp;
      dlg.style.setProperty('--arrasto', Math.max(0, e.clientY - arr.y0) + 'px');
    });
    const soltar = e => {
      if (!arr || e.pointerId !== arr.id) return;
      const dy = Math.max(0, arr.y - arr.y0), vy = arr.vy;
      arr = null;
      dlg.classList.add('soltando');
      if (e.type === 'pointercancel' || (dy < 120 && vy < 0.6)) { dlg.style.removeProperty('--arrasto'); return; }
      if (temMudanca()) { dlg.style.removeProperty('--arrasto'); tentarFechar(); return; }
      dlg.style.setProperty('--arrasto', '100dvh');
      setTimeout(() => dlg.fecharJa(), 180);
    };
    dlg.addEventListener('pointerup', soltar);
    dlg.addEventListener('pointercancel', soltar);
    const vv = window.visualViewport;
    const ajustarVV = () => {
      if (!movel() || !vv) { dlg.style.removeProperty('--vv-h'); dlg.style.removeProperty('--teclado'); return; }
      dlg.style.setProperty('--vv-h', vv.height + 'px');
      dlg.style.setProperty('--teclado', Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px');
    };
    if (vv) { vv.addEventListener('resize', ajustarVV); vv.addEventListener('scroll', ajustarVV); }
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (opc.salvar === null || dlg.classList.contains('saindo')) return;
      if (opc.aoSalvar && opc.aoSalvar(form, dlg) === false) return;
      dlg.close();
    });
    dlg.addEventListener('close', () => {
      if (vv) { vv.removeEventListener('resize', ajustarVV); vv.removeEventListener('scroll', ajustarVV); }
      if (opc.aoFechar) opc.aoFechar();
      dlg.remove();
      devolverFoco();
      if (seguir) seguir();
    });
    const devolverFoco = () => {
      const a = document.activeElement;
      if (a && a !== document.body && a.isConnected) return;
      if (origem && origem.isConnected) { origem.focus(); return; }
      if (!chaveOrigem) return;
      const raiz = [...document.querySelectorAll('dialog[open]')].pop() || document.getElementById('view');
      if (!raiz) return;
      const alvo = [chaveOrigem, ...vizinhas].map(k => raiz.querySelector(`[data-foco="${CSS.escape(k)}"]`)).find(Boolean);
      if (alvo) alvo.focus(); else if (raiz.id === 'view') raiz.focus({ preventScroll: true });
    };
    (document.getElementById('folhas') || document.body).append(dlg);
    dlg.showModal();
    if (!opc.avisosAtras) App.toastAcima();
    ajustarVV();
    if (opc.aoMontar) opc.aoMontar(dlg, form);
    if (movel()) { const a = document.activeElement; if (a && dlg.contains(a) && a.matches('input, textarea, select')) a.blur(); }
    return dlg;
  };

  const campo = (rotulo, ctl, extra = '') => `<label class="campo" ${extra}><span>${T(rotulo)}</span>${ctl}</label>`;
  const campoRepetido = (rotulo, ctl) => `<label class="campo rot-oculto"><span>${T(rotulo)}</span>${ctl}</label>`;
  const area = (nome, ph, v, rotulo = ph) => `<label class="campo pilha"><textarea name="${nome}" placeholder="${T(ph)}" aria-label="${T(rotulo)}">${esc(v || '')}</textarea></label>`;
  Object.assign(App.I18N.en, { 'Há alterações não salvas.': 'There are unsaved changes.', 'Salvar e abrir': 'Save and open' });
  Object.assign(App.I18N.en, { 'Prévia': 'Preview', 'Nada para mostrar.': 'Nothing to show.' });
  const comPrevia = campoHtml => `<div class="md-troca" role="group" aria-label="${T('Notas')}"><button type="button" class="pilula on" data-md="editar" aria-pressed="true">${T('Editar')}</button><button type="button" class="pilula" data-md="previa" aria-pressed="false">${T('Prévia')}</button></div>${campoHtml}<div class="notas md md-previa" data-md-previa hidden></div>`;
  const areaNotas = (nome, ph, v) => comPrevia(area(nome, ph, v, 'Notas'));
  function ligarPrevia(dlg, opcoes) {
    const troca = dlg.querySelector('.md-troca'), box = dlg.querySelector('[data-md-previa]'), ta = box && box.previousElementSibling.querySelector('textarea');
    if (!troca || !ta) return;
    troca.addEventListener('click', ev => {
      const b = ev.target.closest('[data-md]');
      if (!b) return;
      const prev = b.dataset.md === 'previa';
      troca.querySelectorAll('[data-md]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      box.innerHTML = !prev ? '' : ta.value.trim() ? App.md.html(ta.value, opcoes) : `<p class="md-previa-vazio">${T('Nada para mostrar.')}</p>`;
      box.hidden = !prev;
      ta.closest('label').hidden = prev;
    });
  }
  App.previa = { envolver: comPrevia, ligar: ligarPrevia };
  const num = v => (v === '' || v == null || !isFinite(Number(v)) ? null : Math.round(Number(v) * 100) / 100);
  Object.assign(App.I18N.en, { 'Escreva um título.': 'Enter a title.', 'Escreva um nome.': 'Enter a name.', 'O máximo não pode ser menor que o mínimo.': 'The maximum cannot be lower than the minimum.' });
  const exigirTexto = (campo, mensagem) => {
    const validar = () => campo.setCustomValidity(campo.value.trim() ? '' : App.t(mensagem));
    campo.addEventListener('input', validar);
    validar();
  };
  const NOME_COR = { blue: 'Azul', indigo: 'Índigo', purple: 'Roxo', pink: 'Rosa', red: 'Vermelho', orange: 'Laranja', yellow: 'Amarelo', green: 'Verde', teal: 'Verde-água', gray: 'Cinza' };

  const ICONE_CAL = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12" rx="2.5"/><path d="M3 8.5h14M7 3v3M13 3v3"/></svg>';
  const campoData = (rotulo, nome, isoVal, classe = '') => `<label class="campo campo-data${classe}"><span>${T(rotulo)}</span>
    <input type="text" name="${nome}" inputmode="numeric" placeholder="${esc(App.u.modeloData())}" maxlength="10" autocomplete="off" value="${esc(App.u.fmtData(isoVal))}">
    <button type="button" class="cal-btn" data-cal aria-label="${T('Abrir calendário')}" title="${T('Abrir calendário')}">${ICONE_CAL}</button>
    <input type="date" class="cal-nativo" tabindex="-1" aria-hidden="true"></label>`;
  const ligarDatas = raiz => raiz.querySelectorAll('.campo-data').forEach(c => {
    const txt = c.querySelector('input[type=text]'), nat = c.querySelector('.cal-nativo'), btn = c.querySelector('[data-cal]');
    const validar = () => txt.setCustomValidity(!txt.value || App.u.lerData(txt.value) ? '' : App.t('Data inválida. Use {completo} ou {curto}.', { completo: App.u.modeloData(), curto: App.u.modeloData(true) }));
    txt.addEventListener('input', () => {
      txt.value = App.u.maskData(txt.value);
      validar();
    });
    txt.addEventListener('blur', () => {
      const iso = App.u.lerData(txt.value);
      if (iso) { txt.value = App.u.fmtData(iso); validar(); }
    });
    btn.addEventListener('click', () => {
      nat.value = App.u.lerData(txt.value) || '';
      try { nat.showPicker(); } catch (err) { txt.focus(); }
    });
    nat.addEventListener('change', () => { txt.value = App.u.fmtData(nat.value); validar(); });
    validar();
  });
  const nomeCor = c => T(App.u.tem(NOME_COR, c) ? NOME_COR[c] : c);
  const swatches = (sel) => `<div class="swatches" role="radiogroup" aria-label="${T('Cor')}">${(sel && !App.CORES.includes(sel) ? [...App.CORES, sel] : App.CORES).map(c =>
    `<label style="--c:${cv(c)}" title="${nomeCor(c)}"><input type="radio" name="cor" value="${esc(c)}"${c === sel ? ' checked' : ''}><span class="visually-hidden">${nomeCor(c)}</span></label>`).join('')}</div>`;
  Object.assign(App.I18N.en, { 'Mais cores': 'More colors', 'Saturação e brilho': 'Saturation and brightness', 'Matiz': 'Hue',
    'Cores recentes': 'Recent colors', 'Aplicar': 'Apply', 'Cor atual': 'Current color' });
  const maisSwatch = (hex, base) => {
    const h = App.u.hex(hex);
    return `<span class="sw-mais${h ? ' on' : ''}" style="--c:${h || base}" title="${T('Mais cores')}"><button type="button" class="sw-mais-btn" aria-haspopup="dialog" aria-label="${T('Mais cores')}"></button><input type="hidden" value="${h || base}" name="cor-livre"></span>`;
  };

  const hexParaHsv = hex => {
    const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: mx ? d / mx : 0, v: mx };
  };
  const hsvParaHex = (h, s, v) => {
    const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  };
  const CHAVE_RECENTES = 'organizador-cores-recentes';
  const lerRecentes = () => { try { const l = JSON.parse(localStorage.getItem(CHAVE_RECENTES) || '[]'); return Array.isArray(l) ? l.map(App.u.hex).filter(Boolean).slice(0, 8) : []; } catch (err) { return []; } };
  const lembrarCor = h => { try { localStorage.setItem(CHAVE_RECENTES, JSON.stringify([h, ...lerRecentes().filter(x => x.toLowerCase() !== h.toLowerCase())].slice(0, 8))); } catch (err) {} };
  let pop = null;
  const fecharPop = (devolverFoco = true) => {
    if (!pop) return;
    const pop0 = pop, { el, ancora, fora } = pop;
    pop = null;
    document.removeEventListener('pointerdown', fora, true);
    window.removeEventListener('resize', pop0.redim);
    el.remove();
    if (devolverFoco && ancora.isConnected) ancora.focus({ preventScroll: true });
  };
  const azulDoTema = () => App.u.hex(getComputedStyle(document.documentElement).getPropertyValue('--blue'));
  function abrirPop(ancora, inicial, aoAplicar) {
    fecharPop(false);
    const base = App.u.hex(inicial) || azulDoTema();
    let { h, s, v } = hexParaHsv(base);
    const el = document.createElement('div');
    el.className = 'cor-pop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', App.t('Mais cores'));
    el.innerHTML = `<div class="cor-sv" tabindex="0" role="application" aria-label="${T('Saturação e brilho')}"><span class="cor-sv-pt"></span></div>
      <input type="range" class="cor-h" min="0" max="360" step="1" aria-label="${T('Matiz')}">
      <div class="cor-rec" role="group" aria-label="${T('Cores recentes')}">${lerRecentes().map(c => `<button type="button" class="cor-rec-i" data-c="${esc(c)}" style="--c:${esc(c)}" aria-label="${esc(c)}"></button>`).join('')}</div>
      <div class="cor-atual"><span class="cor-prev" aria-hidden="true"></span><output class="cor-hex" aria-label="${T('Cor atual')}"></output></div>
      <div class="cor-acoes"><button type="button" class="botao" data-cor="cancelar">${T('Cancelar')}</button><button type="button" class="botao primario" data-cor="aplicar">${T('Aplicar')}</button></div>`;
    const dono = ancora.closest('dialog[open]') || document.body;
    dono.append(el);
    const area = el.querySelector('.cor-sv'), ponto = el.querySelector('.cor-sv-pt'), faixa = el.querySelector('.cor-h');
    const hexAtual = () => hsvParaHex(h, s, v);
    const pintar = () => {
      const hx = hexAtual();
      area.style.setProperty('--matiz', hsvParaHex(h, 1, 1));
      ponto.style.left = s * 100 + '%'; ponto.style.top = (1 - v) * 100 + '%';
      area.setAttribute('aria-valuetext', `${Math.round(s * 100)}%, ${Math.round(v * 100)}%`);
      faixa.value = String(Math.round(h));
      el.querySelector('.cor-prev').style.background = hx;
      el.querySelector('.cor-hex').textContent = hx;
    };
    const definirHex = hx => { ({ h, s, v } = hexParaHsv(hx)); pintar(); };
    const mover = ev => {
      const r = area.getBoundingClientRect();
      s = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      v = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height));
      pintar();
    };
    area.addEventListener('pointerdown', ev => { ev.preventDefault(); area.focus({ preventScroll: true }); area.setPointerCapture(ev.pointerId); mover(ev); area.onpointermove = mover; });
    const soltar = ev => { area.onpointermove = null; if (area.hasPointerCapture(ev.pointerId)) area.releasePointerCapture(ev.pointerId); };
    area.addEventListener('pointerup', soltar); area.addEventListener('pointercancel', soltar);
    area.addEventListener('keydown', ev => {
      const passo = ev.shiftKey ? .1 : .02;
      if (ev.key === 'ArrowLeft') s -= passo; else if (ev.key === 'ArrowRight') s += passo;
      else if (ev.key === 'ArrowUp') v += passo; else if (ev.key === 'ArrowDown') v -= passo; else return;
      s = Math.max(0, Math.min(1, s)); v = Math.max(0, Math.min(1, v));
      ev.preventDefault(); pintar();
    });
    faixa.addEventListener('input', () => { h = Number(faixa.value) % 360; pintar(); });
    el.querySelector('.cor-rec').addEventListener('click', ev => { const b = ev.target.closest('[data-c]'); if (b) definirHex(b.dataset.c); });
    const aplicar = () => {
      const hx = App.u.hex(hexAtual());
      if (!hx) return;
      lembrarCor(hx);
      fecharPop(true);
      aoAplicar(hx);
    };
    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-cor]');
      if (!b) return;
      if (b.dataset.cor === 'aplicar') aplicar(); else fecharPop(true);
    });
    el.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); App.corCampo.escEm = Date.now(); fecharPop(true); }
      else if (ev.key === 'Enter' && !ev.target.closest('button')) { ev.preventDefault(); ev.stopPropagation(); aplicar(); }
    });
    const fora = ev => { if (!el.contains(ev.target) && !ancora.contains(ev.target)) fecharPop(false); };
    document.addEventListener('pointerdown', fora, true);
    const redim = () => fecharPop(false);
    window.addEventListener('resize', redim);
    pop = { el, ancora, fora, redim };
    pintar();
    const m = 8, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const a = ancora.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
    let x = Math.max(m, Math.min(a.left + a.width / 2 - w / 2, vw - w - m));
    let y = a.bottom + 8 + hh <= vh - m ? a.bottom + 8 : a.top - 8 - hh >= m ? a.top - 8 - hh : Math.max(m, vh - hh - m);
    if (movel()) { x = Math.max(m, (vw - w) / 2); y = Math.max(m, (vh - hh) / 2); }
    el.style.left = x + 'px'; el.style.top = y + 'px';
    const r = el.getBoundingClientRect();
    el.style.left = x - (r.left - x) + 'px'; el.style.top = y - (r.top - y) + 'px';
    area.focus({ preventScroll: true });
  }
  document.addEventListener('click', ev => {
    const btn = ev.target instanceof Element && ev.target.closest('.sw-mais-btn');
    if (!btn) return;
    const campo = btn.parentElement.querySelector('input[type=hidden]');
    if (!campo) return;
    abrirPop(btn, campo.value, hx => {
      campo.value = hx;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      campo.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  App.corCampo = {
    fechar: fecharPop,
    aberto: () => !!pop,
    nome: c => App.t(App.u.tem(NOME_COR, c) ? NOME_COR[c] : c),
    escEm: 0,
    html: sel => {
      const h = App.u.hex(sel);
      const pal = !h && sel && !App.CORES.includes(sel) ? [...App.CORES, sel] : App.CORES;
      return `<div class="swatches seletor-cor" role="radiogroup" aria-label="${T('Cor')}">${pal.map(c =>
        `<label style="--c:${cv(c)}" title="${nomeCor(c)}"><input type="radio" name="cor" value="${esc(c)}"${!h && c === sel ? ' checked' : ''}><span class="visually-hidden">${nomeCor(c)}</span></label>`).join('')}${maisSwatch(h, azulDoTema())}<input type="hidden" name="cor-hex" value="${h || ''}"></div>`;
    },
    ligar(raiz) {
      const cor = raiz.querySelector('input[name=cor-livre]'), oculto = raiz.querySelector('input[name=cor-hex]');
      if (!cor || !oculto) return;
      const rotulo = cor.closest('.sw-mais');
      cor.addEventListener('input', () => {
        const h = App.u.hex(cor.value);
        if (!h) return;
        oculto.value = h;
        rotulo.style.setProperty('--c', h);
        rotulo.classList.add('on');
        raiz.querySelectorAll('input[name=cor]').forEach(r => { r.checked = false; });
      });
      raiz.addEventListener('change', ev => { if (ev.target.name === 'cor') { oculto.value = ''; rotulo.classList.remove('on'); } });
    },
    ler(f) {
      const oculto = f.querySelector('input[name=cor-hex]');
      if (oculto && oculto.value) return App.u.hex(oculto.value) || false;
      return (f.querySelector('input[name=cor]:checked') || {}).value || null;
    }
  };
  const linhas = (txt) => String(txt || '').split('\n').map(s => s.trim()).filter(Boolean);
  const comEstado = (novas, antigas) => {
    const textos = linhas(novas), usada = new Set();
    const casada = textos.map(t => {
      const i = antigas.findIndex((a, k) => !usada.has(k) && a.t === t);
      if (i >= 0) usada.add(i);
      return i;
    });
    return textos.map((t, n) => {
      let i = casada[n];
      if (i < 0 && n < antigas.length && !usada.has(n)) { i = n; usada.add(n); }
      return { t, feito: i >= 0 && !!antigas[i].feito };
    });
  };

  Object.assign(App.I18N.en, { 'Editar gasto': 'Edit expense', 'Novo gasto': 'New expense', 'Excluir gasto': 'Delete expense', 'Escreva o que foi.': 'Enter what it was.',
    'Escreva um valor maior que zero, até 9.999.999.': 'Enter an amount above zero, up to 9,999,999.', 'Escolha o dia do gasto.': 'Pick the day of the expense.',
    'opcional': 'optional', 'Buscar categoria': 'Search category', 'Criar “{nome}”': 'Create “{nome}”', 'Nenhuma categoria encontrada.': 'No category found.',
    'Sem escolher, o gasto fica sem categoria.': 'With none chosen, the expense has no category.', 'Toque de novo em {nome} para tirar a categoria.': 'Tap {nome} again to remove the category.' });
  const FICHAS_GASTO = 3;
  function categoriaGasto(dlg, f, inicial) {
    const nomes = App.categoriasGasto.nomes();
    if (inicial && !nomes.includes(inicial)) nomes.push(inicial);
    const fichas = f.querySelector('.gc-fichas'), mais = f.querySelector('.gc-mais'), lista = f.querySelector('.gc-lista'), busca = f.querySelector('.gc-busca'), dica = f.querySelector('.gc-dica');
    const usos = new Map(nomes.map(n => [n, App.categoriasGasto.uso(n)]));
    const vista = nomes.slice().sort((a, b) => usos.get(b) - usos.get(a)).slice(0, FICHAS_GASTO);
    let escolhida = inicial, aberto = false;
    const ficha = n => `<button type="button" class="gc-ficha" data-gc="${esc(n)}" aria-pressed="${n === escolhida}" style="--c:${cv(App.categoriasGasto.cor(n))}"><i aria-hidden="true"></i><span>${esc(n)}</span></button>`;
    const pintar = () => {
      if (escolhida && !vista.includes(escolhida)) vista.splice(Math.max(0, FICHAS_GASTO - 1), 1, escolhida);
      fichas.innerHTML = vista.map(ficha).join('') + `<button type="button" class="gc-ficha gc-abre" data-gc-mais aria-expanded="${aberto}">${T('Mais')}</button>`;
      const q = App.u.norm(busca.value.trim()), achadas = nomes.filter(n => !vista.includes(n) && App.u.norm(n).includes(q)), nova = busca.value.trim();
      const existe = nomes.some(n => App.u.norm(n) === q);
      lista.innerHTML = achadas.map(ficha).join('') + (q && !achadas.length && existe ? '' : q && !existe ? `<button type="button" class="gc-ficha gc-nova" data-gc-nova>${icone('plus')}<span>${esc(App.t('Criar “{nome}”', { nome: App.u.curto(nova) }))}</span></button>` : !achadas.length ? `<p class="gc-nada">${T('Nenhuma categoria encontrada.')}</p>` : '');
      mais.hidden = !aberto;
      f.categoria.value = escolhida;
      dica.textContent = escolhida ? App.t('Toque de novo em {nome} para tirar a categoria.', { nome: App.u.curto(escolhida) }) : App.t('Sem escolher, o gasto fica sem categoria.');
    };
    const focar = n => { const b = f.querySelector(n === null ? '[data-gc-mais]' : `[data-gc="${CSS.escape(n)}"]`); if (b) b.focus(); };
    const escolher = n => {
      escolhida = escolhida === n ? '' : n;
      aberto = false;
      busca.value = '';
      dlg.marcarSujo();
      pintar();
      focar(vista.includes(n) ? n : null);
    };
    const criar = () => {
      const n = busca.value.trim().slice(0, 40);
      if (!n) return;
      if (!nomes.includes(n)) nomes.push(n);
      escolhida = '';
      escolher(n);
    };
    f.querySelector('.gc').addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-gc-mais')) { aberto = !aberto; pintar(); if (aberto) busca.focus(); else focar(null); }
      else if (b.hasAttribute('data-gc-nova')) criar();
      else escolher(b.dataset.gc);
    });
    busca.addEventListener('input', pintar);
    busca.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      const primeira = lista.querySelector('button');
      if (primeira && busca.value.trim()) primeira.click();
    });
    pintar();
  }
  App.abrirGasto = function (item) {
    const g = App.gastoRapido, novo = !item;
    const v = item || { titulo: '', categoria: '', data: hoje(), valorPago: null };
    const texto = v.valorPago == null ? '' : App.u.decimais2(v.valorPago);
    App.folha({
      titulo: App.t(novo ? 'Novo gasto' : 'Editar gasto'), classe: 'folha-edicao folha-gasto',
      html: `<div class="grupo">
          ${campo('Valor', `<input type="text" name="valor" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="R$ 0" value="${esc(texto)}">`)}
          <label class="campo"><span>${T('Descrição')}</span><input type="text" name="descricao"${novo ? '' : ' required'} maxlength="200" autocomplete="off" value="${esc(v.titulo || '')}"></label>
          ${campoData('Data', 'data', v.data || '')}
        </div>
        <fieldset class="gc"><legend>${T('Categoria')} <small>${T('opcional')}</small></legend>
          <div class="gc-fichas"></div>
          <div class="gc-mais" hidden><input type="search" class="gc-busca" data-neutro placeholder="${T('Buscar categoria')}" aria-label="${T('Buscar categoria')}" maxlength="40" autocomplete="off"><div class="gc-lista"></div></div>
          <p class="gc-dica" aria-live="polite"></p><input type="hidden" name="categoria"></fieldset>`,
      aoMontar(dlg, f) {
        if (!novo) exigirTexto(f.descricao, 'Escreva o que foi.');
        const validarValor = () => f.valor.setCustomValidity(g.lerValor(f.valor.value) == null ? App.t('Escreva um valor maior que zero, até 9.999.999.') : '');
        f.valor.addEventListener('input', validarValor);
        validarValor();
        ligarDatas(dlg);
        const validarData = () => { if (!f.data.value) f.data.setCustomValidity(App.t('Escolha o dia do gasto.')); };
        ['input', 'blur', 'change'].forEach(ev => f.data.addEventListener(ev, validarData));
        validarData();
        categoriaGasto(dlg, f, v.categoria || '');
        if (novo) return;
        const excluir = document.createElement('button');
        excluir.type = 'button';
        excluir.className = 'link perigo gc-excluir';
        excluir.setAttribute('data-excluir', '');
        excluir.innerHTML = `${icone('lixeira')}<span>${T('Excluir gasto')}</span>`;
        excluir.addEventListener('click', () => { dlg.close(); App.itens.excluir(item.id); });
        f.querySelector('.folha-pe').prepend(excluir);
      },
      aoSalvar(f) {
        const valor = g.lerValor(f.valor.value), data = App.u.lerData(f.data.value), titulo = f.descricao.value.trim(), categoria = f.categoria.value;
        if (valor == null || !data || (!novo && !titulo)) return false;
        if (novo) {
          if (categoria && titulo) g.aprender(titulo, categoria);
          g.registrar({ titulo, categoria, subcategoria: '', data, valor });
          return;
        }
        const mudou = categoria !== (item.categoria || '');
        if (mudou && categoria) App.categoriasGasto.garantir(categoria);
        if (mudou) g.aprender(titulo, categoria);
        const conferir = g.vigiar(item);
        App.itens.atualizar(item.id, { titulo, data, valorPago: valor, ...(mudou ? { categoria, subcategoria: '' } : {}) });
        conferir(App.itens.achar(item.id));
        App.toast(App.t('Alterações salvas'));
        App.realcar(item.id);
      }
    });
  };

  Object.assign(App.I18N.en, {
    'Tipo': 'Type', 'Escolha Lista, Kanban ou os dois.': 'Choose List, Kanban or both.', 'Tarefa': 'Task', 'Compromisso': 'Appointment', 'Novo compromisso': 'New appointment', 'Editar compromisso': 'Edit appointment', 'Excluir compromisso': 'Delete appointment',
    'Compromisso criado': 'Appointment created', 'Data final': 'End date', 'Hora final': 'End time', 'Local': 'Location', 'Endereço ou link': 'Address or link',
    'O fim precisa ser diferente do início.': 'The end must differ from the start.', 'O fim precisa ser depois do início.': 'The end must be after the start.',
    'A data final não pode ser antes do início.': 'The end date cannot be before the start.', 'Repetindo todo mês, dura no máximo 28 dias.': 'Repeating monthly, it can last up to 28 days.', 'Repetindo todo ano, dura no máximo 365 dias.': 'Repeating yearly, it can last up to 365 days.', 'Termina no dia seguinte.': 'Ends on the next day.',
    'Aparece todo mês no calendário. Editar ou excluir vale para todas as datas.': 'Shows up every month on the calendar. Editing or deleting applies to every date.',
    'Aparece todo ano no calendário. Editar ou excluir vale para todas as datas.': 'Shows up every year on the calendar. Editing or deleting applies to every date.',
    'Ao salvar, vira compromisso, sai da Lista e do Kanban e perde: {campos}.': 'When saved, it becomes an appointment, leaves the List and Kanban and loses: {campos}.',
    'Ao salvar, vira compromisso e sai da Lista e do Kanban.': 'When saved, it becomes an appointment and leaves the List and Kanban.',
    'Ao salvar, vira tarefa.': 'When saved, it becomes a task.', 'Ao salvar, vira tarefa e perde: {campos}.': 'When saved, it becomes a task and loses: {campos}.',
    'Virou compromisso': 'Now an appointment', 'Virou tarefa': 'Now a task', 'Ver no calendário': 'View on calendar',
  });
  Object.assign(App.I18N.en, { 'Vai salvar: {quando}': 'Will save: {quando}', 'Manter como texto': 'Keep as text', 'Contagem regressiva': 'Countdown', 'Sem hora, a contagem usa o horário em que foi criado.': 'With no time, the countdown uses the time it was created.' });
  const horaDe = quando => { const d = quando ? new Date(quando) : new Date(); return `${App.u.pad(d.getHours())}:${App.u.pad(d.getMinutes())}`; };
  const inicioPadrao = (criado, fim, noites) => { const h = horaDe(criado); return fim && !(noites > 0) && h >= fim ? '00:00' : h; };
  App.abrirItem = function (item, opc = {}) {
    if (item && App.u.ehGasto(item)) return App.abrirGasto(item);
    const e = App.estado;
    const v = item || {};
    const eraCompromisso = item ? App.u.ehCompromisso(item) : false;
    const comCalendario = App.modulos.ligado('calendario');
    const tipoInicial = eraCompromisso || (!item && opc.tipo === 'compromisso' && comCalendario) ? 'compromisso' : 'tarefa';
    const semModulo = [...(App.modulos.ligado('projetos') ? [] : ['projeto']), ...(App.modulos.ligado('gastos') ? [] : ['valor', 'pagamento'])];
    const janelasItens = App.janelas().filter(j => j.tipo !== 'projetos');
    const jId = item ? item.janelaId : (janelasItens.some(j => j.id === opc.janelaId) ? opc.janelaId : 'tarefas');
    const cats = App.categorias.nomes();
    const catSel = v.categoria || (opc.categoria && App.u.tem(e.categorias, opc.categoria) ? opc.categoria : '');
    const rec = v.recorrencia || null;
    const noLista = typeof opc.noLista === 'boolean' ? opc.noLista : item && !eraCompromisso ? !!v.noLista : e.prefs.destinoNovo !== 'kanban';
    const noKanban = typeof opc.noKanban === 'boolean' ? opc.noKanban : item && !eraCompromisso ? !!v.noKanban : e.prefs.destinoNovo !== 'lista';
    const idOnde = App.u.id('onde');
    const projetos = App.ativos(e.projetos);
    const colunasHtml = id => {
      const j = App.janela(id);
      const sel = (id === jId && v.coluna) || (opc.coluna && j.colunas.some(c => c.id === opc.coluna) && opc.coluna) || App.u.colunaAberta(j)?.id;
      return opcoes(j.colunas.map(c => [c.id, App.u.nomeColuna(j, c)]), sel);
    };
    const PRIORIDADES = [['alta', App.t('Alta')], ['media', App.t('Média')], ['baixa', App.t('Baixa')], ['nenhuma', App.t('Sem prioridade')]];
    const DETALHES = [['notas', 'Notas'], ['lembrete', 'Lembrete'], ['prazo', 'Prazo'], ['prioridade', 'Prioridade'], ['coluna', 'Status'], ['lista', 'Categoria'],
      ['subcategoria', 'Subcategoria'], ['projeto', 'Projeto'], ['valor', 'Valor previsto'], ['pagamento', 'Pagamento'],
      ['repeticao', 'Repetição'], ['subtarefas', 'Subtarefas'], ...(janelasItens.length > 1 ? [['janela', 'Mover para']] : [])];
    const SO_TAREFA = ['prazo', 'coluna', 'repeticao', 'janela'];
    const det = (id, nome, interno) => `<div class="det-campo" data-det="${id}" hidden>
      <p class="ghead">${T(nome)}</p>
      <button type="button" class="det-x" data-det-rm="${id}" aria-label="${T('Remover {nome}', { nome: App.t(nome) })}" title="${T('Remover')}">${icone('x')}</button>
      ${interno}</div>`;
    const colAberta = App.u.colunaAberta(App.janela(jId))?.id;
    const iniciais = new Set([
      (v.notas || opc.notas) && 'notas', v.lembrete && 'lembrete', v.prazo && 'prazo', (v.prioridade && v.prioridade !== 'nenhuma') && 'prioridade',
      ((item && !v.feito && v.coluna && v.coluna !== colAberta) || (opc.coluna && opc.coluna !== colAberta)) && 'coluna',
      (janelasItens.length > 1 && item && jId !== 'tarefas') && 'janela',
      catSel && 'lista', (v.subcategoria || opc.subcategoria) && 'subcategoria',
      (v.projetoId || opc.projetoId) && 'projeto', (v.valorMin != null || v.valorMax != null) && 'valor',
      (v.valorPago != null || v.pago) && 'pagamento', v.recorrencia && 'repeticao', (v.subtarefas || []).length && 'subtarefas'
    ].filter(id => id && !semModulo.includes(id)));
    const ligadas = item ? App.ligacoes.secao('item', item.id) : null;
    const html = `
      <div class="aj-seg tipo-item" role="radiogroup" aria-label="${T('Tipo')}" data-neutro${comCalendario || eraCompromisso ? '' : ' hidden'}>${[['tarefa', 'Tarefa'], ['compromisso', 'Compromisso']].map(([k, r]) =>
        `<label class="aj-seg-op"><input type="radio" name="tipoItem" value="${k}"${k === tipoInicial ? ' checked' : ''}><span>${T(r)}</span></label>`).join('')}</div>
      <p class="tipo-aviso" role="status" data-tipo-aviso hidden></p>
      ${item ? '' : App.modelos.fileira()}
      <div class="grupo">
        <label class="campo pilha"><input name="titulo" placeholder="${T('Título')}" aria-label="${T('Título')}" required autocomplete="off" value="${esc(v.titulo || opc.titulo || '')}"></label>
        <p class="dica-campo frase" data-frase hidden><span aria-live="polite"></span> <button type="button" class="link" data-frase-nao>${T('Manter como texto')}</button></p>
        <div class="campos-par">
          ${campoData('Data', 'data', v.data || opc.data || '')}
          ${campo('Hora', `<input type="time" name="hora" value="${esc(v.hora || opc.hora || '')}">`)}
        </div>
        <div class="campo onde-fica" data-so="tarefa" role="group" aria-labelledby="${idOnde}">
          <span id="${idOnde}">${T('Onde fica')}</span>
          <span class="onde-ops">
            <label class="onde-op"><input type="checkbox" name="noLista"${noLista ? ' checked' : ''}><span>${T('Lista')}</span></label>
            <label class="onde-op"><input type="checkbox" name="noKanban"${noKanban ? ' checked' : ''}><span>${T('Kanban')}</span></label>
          </span>
        </div>
        <p class="onde-erro" role="alert" data-onde-erro hidden>${T(comCalendario ? 'Sem data, escolha Lista, Kanban ou os dois.' : 'Escolha Lista, Kanban ou os dois.')}</p>
        <p class="dica-campo onde-solto" data-so="tarefa" data-solto hidden>${T('Fica só no calendário.')}</p>
        <div class="so-compromisso" data-so="compromisso" hidden>
          <div class="campos-par">
            ${campoData('Data final', 'dataFim', v.dataFim || '')}
            ${campo('Hora final', `<input type="time" name="horaFim" value="${esc(v.horaFim || '')}">`)}
          </div>
          <p class="dica-campo" data-vira hidden>${T('Termina no dia seguinte.')}</p>
          ${campo('Local', `<input name="local" maxlength="200" placeholder="${T('Endereço ou link')}" autocomplete="off" value="${esc(v.local || '')}">`)}
          ${campo('Repetir', `<select name="repete">${opcoes([['', App.t('Não repete')], ['mensal', App.t('Mensal')], ['anual', App.t('Anual')]], rec ? rec.freq : '')}</select>`)}
          <p class="dica-campo" data-repete-dica hidden></p>
          ${campo('Contagem regressiva', `<input type="checkbox" name="contagem" class="chave"${v.contagem ? ' checked' : ''}>`)}
          <p class="dica-campo">${T('Sem hora, a contagem usa o horário em que foi criado.')}</p>
        </div>
      </div>
      <div class="op-det">
        <div class="det-lista">
      ${det('notas', 'Notas', `<div class="grupo">${areaNotas('notas', 'Notas', v.notas || opc.notas)}</div>`)}
      ${det('lembrete', 'Lembrete', `<div class="grupo">${campoRepetido('Lembrete', `<input type="time" name="lembrete" value="${esc(v.lembrete || '')}">`)}
        ${campo('Tipo de aviso', `<select name="lembreteModo">${opcoes([['', App.t('Padrão')], ['popup', App.t('Pop-up')], ['sutil', App.t('Sutil')]], v.lembreteModo || '')}</select>`)}</div>`)}
      ${det('prazo', 'Prazo', `<div class="grupo">${campoData('Prazo', 'prazo', v.prazo || '', ' rot-oculto')}</div>`)}
      ${det('prioridade', 'Prioridade', `<div class="grupo">${campoRepetido('Prioridade', `<select name="prioridade">${opcoes(PRIORIDADES, v.prioridade || 'nenhuma')}</select>`)}</div>`)}
      ${janelasItens.length > 1 ? det('janela', 'Mover para', `<div class="grupo">
        ${campoRepetido('Mover para', `<select name="janelaId">${opcoes(janelasItens.map(j => [j.id, App.u.nomeJanela(j)]).sort((a, b) => alfa(a[1], b[1])), jId)}</select>`)}</div>`) : ''}
      ${det('coluna', 'Status', `<div class="grupo">
        ${campoRepetido('Status', `<select name="coluna">${colunasHtml(jId)}</select>`)}</div>`)}
      ${det('lista', 'Categoria', `<div class="grupo">
        ${campoRepetido('Categoria', `<select name="categoria">${opcoes([['', App.t('Nenhuma')], ...cats.map(c => [c, c])], catSel)}<option value="__nova">${T('Nova categoria…')}</option></select>`)}
        ${campo('Nome da categoria', `<input name="novaLista" placeholder="${T('Nova categoria')}" autocomplete="off">`, 'data-nova hidden')}</div>`)}
      ${det('subcategoria', 'Subcategoria', `<div class="grupo">${campoRepetido('Subcategoria', `<input name="subcategoria" list="dlSubs" placeholder="${T('Nenhuma')}" autocomplete="off" value="${esc(v.subcategoria ?? opc.subcategoria ?? '')}"><datalist id="dlSubs"></datalist>`)}</div>`)}
      ${det('projeto', 'Projeto', `<div class="grupo">${campoRepetido('Projeto', `<select name="projetoId">${opcoes([['', App.t('Nenhum')], ...[...projetos].sort((a, b) => alfa(a.nome, b.nome)).map(p => [p.id, p.nome])], v.projetoId || opc.projetoId || '')}</select>`)}</div>`)}
      ${det('valor', 'Valor previsto', `<div class="grupo">
        ${campo('Mínimo', `<input type="number" name="valorMin" min="0" step="any" max="${App.u.GASTO_MAX / 100}" placeholder="R$ 0" value="${v.valorMin ?? ''}">`)}
        ${campo('Máximo', `<input type="number" name="valorMax" min="0" step="any" max="${App.u.GASTO_MAX / 100}" placeholder="R$ 0" value="${v.valorMax ?? ''}">`)}</div>`)}
      ${det('pagamento', 'Pagamento', `<div class="grupo">
        ${campo('Pago', `<input type="checkbox" name="pago" class="chave"${v.pago ? ' checked' : ''}>`)}
        ${campo('Valor pago', `<input type="number" name="valorPago" min="0" step="any" max="${App.u.GASTO_MAX / 100}" placeholder="R$ 0" value="${v.valorPago ?? ''}"${v.pago ? '' : ' disabled'}>`)}</div>`)}
      ${det('repeticao', 'Repetição', `<div class="grupo">
        ${campo('Repetir', `<select name="freq">${opcoes([['', App.t('Não repete')], ['diaria', App.t('Diária')], ['semanal', App.t('Semanal')], ['mensal', App.t('Mensal')], ['anual', App.t('Anual')]], rec ? rec.freq : '')}</select>`)}
        ${campo('A cada', `<input type="number" name="intervalo" min="1" max="999" step="1" value="${rec ? rec.intervalo : 1}">`, `data-intervalo${rec ? '' : ' hidden'}`)}
        ${campo('Horário', '<input type="time" name="horario">', `data-horario${rec ? '' : ' hidden'}`)}</div>`)}
      ${det('subtarefas', 'Subtarefas', `<div class="grupo">${area('subtarefas', 'Uma por linha', (v.subtarefas || []).map(s => s.t).join('\n'), 'Subtarefas')}</div>`)}
        </div>
        ${App.opcoesTarefa.html(DETALHES.map(d => d[0]))}
      </div>
      ${ligadas ? ligadas.html : ''}
      ${item ? `<div class="rodape-acoes">${v.noKanban && !eraCompromisso ? `<button type="button" class="link" data-so="tarefa" data-lugar-lista>${T(v.noLista ? 'Tirar da Lista' : 'Enviar à Lista')}</button>` : ''}<button type="button" class="link" data-so="tarefa" data-salvar-modelo>${T('Salvar como modelo')}</button><button type="button" class="link perigo" data-excluir>${T(eraCompromisso ? 'Excluir compromisso' : 'Excluir tarefa')}</button></div>` : ''}`;
    const tituloFolha = tipo => App.t(tipo === 'compromisso' ? (item ? 'Editar compromisso' : 'Novo compromisso') : item ? 'Editar tarefa' : 'Nova tarefa');
    const perdas = tipo => {
      if (!item || tipo === tipoInicial) return [];
      if (tipo === 'tarefa') return [v.dataFim && App.t('Data final'), v.horaFim && App.t('Hora final'), v.local && App.t('Local')].filter(Boolean);
      return [v.feito && App.t('concluída'), ...DETALHES.filter(([id]) => iniciais.has(id) && SO_TAREFA.includes(id) && !(id === 'repeticao' && ['mensal', 'anual'].includes(rec.freq))).map(([, nome]) => App.t(nome))].filter(Boolean);
    };

    App.folha({
      titulo: tituloFolha(tipoInicial), html, classe: 'folha-edicao',
      aoMontar(dlg, f) {
        const validarNova = () => f.novaLista.setCustomValidity(f.categoria.value === '__nova' && !f.novaLista.value.trim() ? App.t('Escreva um nome.') : '');
        f.novaLista.addEventListener('input', validarNova);
        const subs = () => {
          validarNova();
          const c = App.u.tem(e.categorias, f.categoria.value) ? e.categorias[f.categoria.value] : null;
          dlg.querySelector('#dlSubs').innerHTML = (c ? [...c.subs].sort(alfa) : []).map(s => `<option value="${esc(s)}">`).join('');
          dlg.querySelector('[data-nova]').hidden = f.categoria.value !== '__nova';
          if (f.categoria.value === '__nova') f.novaLista.focus();
        };
        subs();
        exigirTexto(f.titulo, 'Escreva um título.');
        const validarFaixa = () => {
          const a = num(f.valorMin.value), b = num(f.valorMax.value);
          f.valorMax.setCustomValidity(a != null && b != null && a > b ? App.t('O máximo não pode ser menor que o mínimo.') : '');
        };
        f.valorMin.addEventListener('input', validarFaixa);
        f.valorMax.addEventListener('input', validarFaixa);
        validarFaixa();
        ligarDatas(dlg);
        ligarPrevia(dlg);
        if (ligadas) ligadas.ligar(dlg);
        const mais = dlg.querySelector('.op-det');
        const opcoesAdd = App.opcoesTarefa.ligar(dlg, DETALHES.map(d => d[0]));
        semModulo.forEach(id => { const c = dlg.querySelector(`[data-chip="${id}"]`); c.hidden = true; c.setAttribute('data-fora', ''); });
        const mostrar = (id, on, focar) => {
          const bloco = dlg.querySelector(`[data-det="${id}"]`), chip = dlg.querySelector(`[data-chip="${id}"]`);
          if (on && focar) { bloco.parentElement.append(bloco); bloco.classList.add('op-entra'); }
          bloco.hidden = !on;
          chip.setAttribute('aria-pressed', String(on));
          opcoesAdd.atualizar();
          if (on && focar) { const c = bloco.querySelector('input:not([type=hidden]):not([hidden]), select, textarea'); if (c) c.focus(); }
        };
        iniciais.forEach(id => mostrar(id, true, false));
        App.modelos.ligarTarefa(dlg, f, mostrar);
        const guardar = dlg.querySelector('[data-salvar-modelo]');
        if (guardar) guardar.addEventListener('click', () => App.modelos.deTarefa(f));
        const chipStatus = dlg.querySelector('[data-chip="coluna"]'), blocoStatus = dlg.querySelector('[data-det="coluna"]'), ondeErro = dlg.querySelector('[data-onde-erro]');
        const aplicarOnde = () => {
          chipStatus.hidden = f.tipoItem.value === 'compromisso' || !f.noKanban.checked;
          blocoStatus.hidden = chipStatus.hidden || chipStatus.getAttribute('aria-pressed') !== 'true';
          const temLugar = f.noLista.checked || f.noKanban.checked, temData = comCalendario && !!(App.u.lerData(f.data.value) || f.freq.value);
          if (temLugar || temData) ondeErro.hidden = true;
          solto.hidden = temLugar || !temData || f.tipoItem.value === 'compromisso';
          opcoesAdd.atualizar();
        };
        const solto = dlg.querySelector('[data-solto]');
        aplicarOnde();
        f.noLista.addEventListener('change', aplicarOnde);
        f.noKanban.addEventListener('change', () => {
          if (f.noKanban.checked && item && !item.noKanban && !item.feito) {
            const aberta = App.u.colunaAberta(App.janela(f.janelaId ? f.janelaId.value : jId));
            if (aberta) f.coluna.value = aberta.id;
          }
          aplicarOnde();
        });
        mais.addEventListener('click', e => {
          const chip = e.target.closest('[data-chip]'), rm = e.target.closest('[data-det-rm]');
          if (chip) mostrar(chip.dataset.chip, chip.getAttribute('aria-pressed') !== 'true', true);
          else if (rm) mostrar(rm.dataset.detRm, false, false);
        });
        const lugar = dlg.querySelector('[data-lugar-lista]');
        if (lugar) lugar.addEventListener('click', () => {
          if (!App.itens.definirLugar(item.id, 'lista', !item.noLista)) return;
          f.noLista.checked = item.noLista;
          lugar.textContent = App.t(item.noLista ? 'Tirar da Lista' : 'Enviar à Lista');
          aplicarOnde();
        });
        const ehComp = () => f.tipoItem.value === 'compromisso';
        const vira = dlg.querySelector('[data-vira]'), dicaRepete = dlg.querySelector('[data-repete-dica]'), avisoTipo = dlg.querySelector('[data-tipo-aviso]');
        const validarFim = () => {
          const fimV = f.horaFim.value, de = App.u.lerData(f.data.value) || hoje(), ate = App.u.lerData(f.dataFim.value);
          const noites = ate ? App.u.noites(de, ate) : 0;
          const ini = f.hora.value || (fimV || f.contagem.checked ? inicioPadrao(item && item.criadoEm, fimV, noites) : '');
          if (ate) f.dataFim.setCustomValidity(noites < 0 ? App.t('A data final não pode ser antes do início.')
            : f.repete.value === 'mensal' && noites > 27 ? App.t('Repetindo todo mês, dura no máximo 28 dias.')
            : f.repete.value === 'anual' && noites > 364 ? App.t('Repetindo todo ano, dura no máximo 365 dias.') : '');
          f.horaFim.setCustomValidity(!ehComp() || !fimV || noites > 0 ? ''
            : ate && fimV <= ini ? App.t('O fim precisa ser depois do início.') : fimV === ini ? App.t('O fim precisa ser diferente do início.') : '');
          vira.hidden = !ini || !fimV || fimV >= ini || !!ate;
        };
        const dicaDaRepeticao = () => {
          dicaRepete.hidden = !f.repete.value;
          if (f.repete.value) dicaRepete.textContent = App.t(f.repete.value === 'mensal' ? 'Aparece todo mês no calendário. Editar ou excluir vale para todas as datas.' : 'Aparece todo ano no calendário. Editar ou excluir vale para todas as datas.');
        };
        const pausados = new Set();
        const aplicarTipo = () => {
          const comp = ehComp();
          dlg.querySelector('.folha-topo h2').textContent = tituloFolha(f.tipoItem.value);
          dlg.querySelectorAll('[data-so]').forEach(x => { x.hidden = x.dataset.so !== f.tipoItem.value; });
          dlg.querySelectorAll('[data-det]').forEach(b => {
            if (!SO_TAREFA.includes(b.dataset.det)) return;
            const chip = dlg.querySelector(`[data-chip="${b.dataset.det}"]`);
            chip.hidden = comp;
            chip.toggleAttribute('data-fora', comp);
            b.hidden = comp || chip.getAttribute('aria-pressed') !== 'true';
            b.querySelectorAll('input, select, textarea').forEach(c => {
              if (comp && !c.disabled) { c.disabled = true; pausados.add(c); }
              else if (!comp && pausados.delete(c)) c.disabled = false;
            });
          });
          if (!comp) aplicarOnde();
          opcoesAdd.atualizar();
          f.dataFim.disabled = !comp;
          if (!f.data.value) f.data.setCustomValidity('');
          validarFim();
          dicaDaRepeticao();
          const perde = perdas(f.tipoItem.value);
          avisoTipo.hidden = !item || f.tipoItem.value === tipoInicial;
          if (!avisoTipo.hidden) avisoTipo.textContent = App.t(comp ? (perde.length ? 'Ao salvar, vira compromisso, sai da Lista e do Kanban e perde: {campos}.' : 'Ao salvar, vira compromisso e sai da Lista e do Kanban.')
            : perde.length ? 'Ao salvar, vira tarefa e perde: {campos}.' : 'Ao salvar, vira tarefa.', { campos: perde.join(', ') });
        };
        dlg.querySelector('.tipo-item').addEventListener('change', () => { aplicarTipo(); if (item) dlg.marcarSujo(); });
        f.hora.addEventListener('input', validarFim);
        f.contagem.addEventListener('change', validarFim);
        f.horaFim.addEventListener('input', validarFim);
        for (const c of [f.data, f.dataFim]) for (const ev of ['input', 'change', 'focusout']) c.closest('.campo-data').addEventListener(ev, validarFim);
        f.repete.addEventListener('change', () => { dicaDaRepeticao(); validarFim(); });
        f.addEventListener('invalid', e => {
          const bloco = e.target.closest && e.target.closest('[data-det]');
          if (bloco && bloco.hidden) mostrar(bloco.dataset.det, true, false);
        }, true);
        f.categoria.addEventListener('change', subs);
        f.pago.addEventListener('change', () => { f.valorPago.disabled = !f.pago.checked; });
        let antes = null;
        const aoRepetir = () => {
          const repete = !!f.freq.value;
          dlg.querySelector('[data-intervalo]').hidden = !repete;
          dlg.querySelector('[data-horario]').hidden = !repete;
          f.horario.required = repete;
          if (!repete) {
            if (antes) { f.hora.value = antes.hora; f.lembrete.value = antes.lembrete; antes = null; }
            f.horario.value = '';
            return;
          }
          if (f.horario.value) return;
          antes = { hora: f.hora.value, lembrete: f.lembrete.value };
          f.horario.value = f.hora.value || f.lembrete.value || e.prefs.horaPadrao;
          f.hora.value = f.lembrete.value = f.horario.value;
        };
        aoRepetir();
        f.freq.addEventListener('change', aoRepetir);
        const horas = [f.hora, f.horario, f.lembrete];
        horas.forEach(c => c.addEventListener('input', () => { if (f.freq.value && !ehComp()) horas.forEach(o => { if (o !== c) o.value = c.value; }); }));
        if (f.janelaId) f.janelaId.addEventListener('change', () => { f.coluna.innerHTML = colunasHtml(f.janelaId.value); });
        const ex = dlg.querySelector('[data-excluir]');
        if (ex) ex.addEventListener('click', () => { dlg.close(); App.itens.excluir(item.id); });
        for (const ev of ['input', 'change', 'focusout']) f.data.closest('.campo-data').addEventListener(ev, aplicarOnde);
        f.freq.addEventListener('change', aplicarOnde);
        aplicarTipo();
        if (!item) {
          const caixa = dlg.querySelector('[data-frase]'), dataInicial = f.data.value;
          let recusada = !!opc.titulo;
          dlg.lerFrase = () => {
            if (recusada || f.data.value !== dataInicial || f.hora.value || f.freq.value || f.repete.value) return null;
            const r = App.frase.ler(f.titulo.value, hoje(), App.u.ordemData());
            return r && { ...r, data: r.data || App.u.lerData(f.data.value) || hoje() };
          };
          const pintar = () => {
            const r = dlg.lerFrase();
            caixa.hidden = !r;
            if (r && r.hora) f.horaFim.setCustomValidity(''); else validarFim();
            if (r) caixa.firstElementChild.textContent = App.t('Vai salvar: {quando}', { quando: [r.titulo, App.u.fmtData(r.data), r.hora && App.u.fmtHora(r.hora)].filter(Boolean).join(' · ') });
          };
          for (const ev of ['input', 'change']) f.addEventListener(ev, pintar);
          caixa.querySelector('[data-frase-nao]').addEventListener('click', () => { recusada = true; pintar(); f.titulo.focus(); });
          pintar();
          if (opc.titulo || opc.notas) dlg.marcarSujo();
        }
        if (!item && !movel()) f.titulo.focus();
      },
      aoSalvar(f, dlg) {
        if (!f.titulo.value.trim()) { f.titulo.focus(); return false; }
        const frase = dlg.lerFrase && dlg.lerFrase();
        if (frase) {
          f.titulo.value = frase.titulo;
          f.data.value = App.u.fmtData(frase.data);
          f.data.setCustomValidity('');
          f.hora.value = frase.hora || '';
        }
        const antes = item && f.tipoItem.value !== tipoInicial ? JSON.parse(JSON.stringify(item)) : null;
        const avisarTroca = () => App.toastDesfazer(App.t(antes.tipo === 'compromisso' ? 'Virou tarefa' : 'Virou compromisso'), () => App.itens.atualizar(item.id, antes));
        const comuns = () => {
          let categoria = f.categoria.value === '__nova' ? f.novaLista.value.trim() : f.categoria.value;
          const subcategoria = f.subcategoria.value.trim();
          if (categoria) categoria = App.categorias.garantir(categoria, subcategoria) || categoria;
          return {
            titulo: f.titulo.value.trim(), notas: f.notas.value.trim(), categoria, subcategoria, lembreteModo: f.lembreteModo.value || null, prioridade: f.prioridade.value, projetoId: f.projetoId.value || null,
            valorMin: num(f.valorMin.value), valorMax: num(f.valorMax.value), valorPago: f.pago.checked ? num(f.valorPago.value) : null, pago: f.pago.checked,
            subtarefas: comEstado(f.subtarefas.value, v.subtarefas || [])
          };
        };
        if (f.tipoItem.value === 'compromisso') {
          const patch = {
            tipo: 'compromisso', ...comuns(), data: App.u.lerData(f.data.value) || hoje(), dataFim: App.u.lerData(f.dataFim.value) || null, hora: f.hora.value || (f.horaFim.value || f.contagem.checked ? inicioPadrao(item && item.criadoEm, f.horaFim.value, App.u.noites(App.u.lerData(f.data.value) || hoje(), App.u.lerData(f.dataFim.value) || App.u.lerData(f.data.value) || hoje())) : null), horaFim: f.horaFim.value || null, local: f.local.value.trim(), contagem: f.contagem.checked,
            lembrete: f.lembrete.value || null, recorrencia: f.repete.value ? { freq: f.repete.value, intervalo: 1 } : null
          };
          const conferir = App.gastoRapido.vigiar(item);
          const salvo = item ? App.itens.atualizar(item.id, patch) : App.itens.criar(patch);
          conferir(salvo);
          const r = App.rota, dia = '#/calendario/' + patch.data;
          if (antes) avisarTroca();
          else App.toast(App.t(item ? 'Alterações salvas' : 'Compromisso criado'), !item && r && r.visao !== 'calendario' && r.hash !== dia ? { acao: { rotulo: App.t('Ver no calendário'), fn: () => App.ir(dia) } } : {});
          if (salvo) App.realcar(salvo.id);
          return;
        }
        if (!f.noLista.checked && !f.noKanban.checked && !(comCalendario && (App.u.lerData(f.data.value) || f.freq.value))) {
          dlg.querySelector('[data-onde-erro]').hidden = false;
          f.noLista.focus();
          return false;
        }
        const freq = f.freq.value, lembrete = (freq ? f.horario.value : f.lembrete.value) || null;
        const agora = new Date(), passou = !freq && lembrete && lembrete <= `${App.u.pad(agora.getHours())}:${App.u.pad(agora.getMinutes())}`;
        const patch = {
          tipo: 'tarefa', ...comuns(),
          data: App.u.lerData(f.data.value) || (passou ? App.u.somarDias(hoje(), 1) : freq || lembrete ? hoje() : null), prazo: App.u.lerData(f.prazo.value) || null,
          hora: (freq ? f.horario.value : f.hora.value) || null, lembrete,
          noLista: f.noLista.checked, noKanban: f.noKanban.checked,
          janelaId: f.janelaId ? f.janelaId.value : jId, coluna: f.coluna.value,
          recorrencia: freq ? { freq, intervalo: App.u.intervalo(f.intervalo.value) } : null
        };
        const conferir = App.gastoRapido.vigiar(item);
        const salvo = item ? (App.itens.atualizar(item.id, patch), item) : App.itens.criar(patch);
        conferir(salvo);
        if (antes) avisarTroca(); else App.toast(App.t(item ? 'Alterações salvas' : 'Tarefa criada'));
        if (salvo) App.realcar(salvo.id);
      }
    });
  };

  App.abrirProjeto = function (projeto) {
    const p = projeto || {};
    const jp = App.janela('projetos');
    const ligadas = projeto ? App.ligacoes.secao('projeto', projeto.id) : null;
    const html = `
      <div class="grupo">
        <label class="campo pilha"><input name="nome" placeholder="${T('Nome do projeto')}" aria-label="${T('Nome do projeto')}" required autocomplete="off" value="${esc(p.nome || '')}"></label>
        ${area('descricao', 'Descrição', p.descricao)}
      </div>
      <div class="grupo">
        ${campo('Coluna', `<select name="coluna">${opcoes(jp.colunas.map(c => [c.id, App.u.nomeColuna(jp, c)]), p.coluna || App.u.colunaAberta(jp).id)}</select>`)}
        ${campo('Ferramenta', `<input name="ferramenta" list="dlFerr" placeholder="Claude Code" autocomplete="off" value="${esc(projeto ? p.ferramenta : 'Claude Code')}">
          <datalist id="dlFerr"><option value="Claude Code"><option value="Claude.ai"><option value="Claude Projects"><option value="Claude Desktop"><option value="Codex"><option value="Outro"></datalist>`)}
        ${campoData('Início', 'inicio', projeto ? p.inicio || '' : hoje())}
        <div class="campo"><span>${T('Cor')}</span>${swatches(p.cor || App.CORES[App.estado.projetos.length % App.CORES.length])}</div>
      </div>
      <div class="grupo">
        ${campo('Pasta', `<input name="local" placeholder="C:\\Users\\..." autocomplete="off" value="${esc(p.local || '')}">`)}
        ${campo('Link', `<input name="link" type="text" inputmode="url" placeholder="https://…" autocomplete="off" value="${esc(p.link || '')}">`)}
      </div>
      <div><p class="ghead">${T('Etapas')}</p><div class="grupo">${area('etapas', 'Uma por linha', (p.etapas || []).map(s => s.t).join('\n'), 'Etapas')}</div></div>
      <div><p class="ghead">${T('Notas')}</p><div class="grupo">${areaNotas('notas', 'Anotações', p.notas)}</div></div>
      ${ligadas ? ligadas.html : ''}
      ${projeto ? `<div class="rodape-acoes"><button type="button" class="link perigo" data-excluir>${T('Excluir projeto')}</button></div>` : ''}`;
    App.folha({
      titulo: App.t(projeto ? 'Editar projeto' : 'Novo projeto'), html, classe: 'folha-edicao',
      aoMontar(dlg, f) {
        exigirTexto(f.nome, 'Escreva um nome.');
        ligarDatas(dlg);
        ligarPrevia(dlg);
        if (ligadas) ligadas.ligar(dlg);
        const validarLocal = () => f.local.setCustomValidity(App.u.localInvalido(f.local.value) ? App.t('A pasta só pode ter letras, números, espaço e \\ / : . _ - ( ).') : '');
        f.local.addEventListener('input', validarLocal);
        validarLocal();
        const ex = dlg.querySelector('[data-excluir]');
        if (ex) ex.addEventListener('click', () => { dlg.close(); App.projetos.excluir(projeto.id); });
        if (!projeto && !movel()) f.nome.focus();
      },
      aoSalvar(f) {
        if (!f.nome.value.trim()) { f.nome.focus(); return false; }
        const patch = {
          nome: f.nome.value.trim(), descricao: f.descricao.value.trim(), coluna: f.coluna.value,
          ferramenta: f.ferramenta.value.trim(), inicio: App.u.lerData(f.inicio.value) || null,
          local: f.local.value.trim(), link: f.link.value.trim(),
          cor: (f.querySelector('input[name=cor]:checked') || {}).value || 'blue',
          notas: f.notas.value.trim(), etapas: comEstado(f.etapas.value, p.etapas || [])
        };
        if (projeto) App.projetos.atualizar(projeto.id, patch);
        else App.projetos.criar(patch);
      }
    });
  };

  App.abrirJanela = function (janela) {
    const j = janela || { nome: '', icone: 'janela', cor: 'blue', kanbanAtivo: true };
    const fixa = janela && App.janelas.fixa(janela.id);
    const nomeExib = janela ? App.u.nomeJanela(janela) : '';
    const compacto = movel();
    const linhaExp = (id, rotulo, prev, corpo) => `<div class="mais-det exp-linha">
        <button type="button" class="mais-btn" data-mais aria-expanded="false" aria-controls="exp-${id}">
          <span>${T(rotulo)}</span><span class="exp-prev" data-exp-prev="${id}" aria-hidden="true">${prev}</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 8 4 4 4-4"/></svg>
        </button>
        <div class="mais-corpo" id="exp-${id}"><div class="mais-in">${corpo}</div></div></div>`;
    const blocoIconeCor = compacto
      ? `<div class="grupo">${linhaExp('icone', 'Ícone', App.u.iconeHtml(j.icone), App.seletorIcone.html(j.icone, 'janela'))}${linhaExp('cor', 'Cor', '', App.corCampo.html(j.cor))}</div>`
      : `<div><p class="ghead">${T('Ícone')}</p><div class="grupo">${App.seletorIcone.html(j.icone, 'janela')}</div></div>
      <div><p class="ghead">${T('Cor')}</p><div class="grupo">${App.corCampo.html(j.cor)}</div></div>`;
    const html = `
      <div class="grupo">
        <label class="campo pilha"><input name="nome" placeholder="${T('Nome da janela')}" aria-label="${T('Nome da janela')}" required autocomplete="off" value="${esc(nomeExib)}"></label>
      </div>
      ${blocoIconeCor}
      <div class="grupo">${campo('Habilitar Kanban', `<input type="checkbox" name="kanbanAtivo" class="chave" role="switch"${App.kanbanAtivo(j) ? ' checked' : ''}>`)}
        <p class="dica-campo">${T('Desligado, a janela some do Kanban e da alternância entre Lista e Kanban. Nada é apagado.')}</p></div>
      ${janela && !fixa ? `<div class="rodape-acoes"><button type="button" class="link perigo" data-excluir>${T('Excluir janela')}</button></div>` : ''}`;
    App.folha({
      titulo: App.t(janela ? 'Editar janela' : 'Nova janela'), html, classe: 'folha-edicao',
      aoMontar(dlg, f) {
        exigirTexto(f.nome, 'Escreva um nome.');
        App.seletorIcone.ligar(dlg);
        App.corCampo.ligar(dlg);
        if (compacto) {
          dlg.querySelectorAll('.exp-linha').forEach(det => {
            const btn = det.querySelector('[data-mais]');
            btn.addEventListener('click', () => {
              const abre = !det.classList.contains('abre');
              det.classList.toggle('abre', abre);
              btn.setAttribute('aria-expanded', String(abre));
            });
          });
          const prevIc = dlg.querySelector('[data-exp-prev="icone"]'), prevCor = dlg.querySelector('[data-exp-prev="cor"]');
          const atualizar = () => {
            prevIc.innerHTML = App.u.iconeOk(f.icone.value) ? App.u.iconeHtml(f.icone.value) : '';
            const c = App.corCampo.ler(f);
            prevCor.style.setProperty('--c', typeof c === 'string' ? (App.u.hex(c) || cv(c)) : 'transparent');
          };
          dlg.addEventListener('change', atualizar);
          dlg.addEventListener('input', atualizar);
          atualizar();
        }
        const ex = dlg.querySelector('[data-excluir]');
        if (ex) ex.addEventListener('click', () => { dlg.close(); App.janelas.excluir(janela.id); });
        if (!janela && !movel()) f.nome.focus();
      },
      aoSalvar(f) {
        if (!f.nome.value.trim()) { f.nome.focus(); return false; }
        const cor = App.corCampo.ler(f);
        if (cor === false) return false;
        const patch = {
          nome: janela && f.nome.value.trim() === nomeExib ? janela.nome : f.nome.value.trim(),
          icone: App.u.iconeOk(f.icone.value) ? f.icone.value : 'janela',
          cor: cor || 'blue',
          kanbanAtivo: f.kanbanAtivo.checked
        };
        if (janela) {
          App.janelas.atualizar(janela.id, patch);
          const r = App.rota;
          if (!patch.kanbanAtivo && r && r.visao === 'kanban' && r.params.janelaId === janela.id) App.ir(App.u.rotaJanela(janela));
        } else App.ir('/janela/' + encodeURIComponent(App.janelas.criar(patch).id));
      }
    });
  };
})();
