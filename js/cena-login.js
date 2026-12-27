(function () {
  'use strict';
  window.App = window.App || {};

  function criar(opc) {
    const raiz = opc.raiz, reduz = opc.reduz;
    const T = x => App.u.esc(App.t(x));
    const data = (d, o) => new Intl.DateTimeFormat(App.u.locale, o).format(d);
    const hoje = new Date();
    const dias = Array.from({ length: 7 }, (_, i) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (hoje.getDay() - App.u.inicioSemana() + 7) % 7 + i));
    const linha = (texto, valor, classe) => `<div class="ct-ln${classe ? ' ' + classe : ''}"><i class="ct-ck"></i><span class="ct-txt">${texto}</span><span class="ct-val">${valor || ''}</span></div>`;
    const ponto = (cor, texto, valor) => `<div class="ct-ln"><i class="ct-pt" style="--c:var(${cor})"></i><span>${texto}</span><span class="ct-val">${valor || ''}</span></div>`;
    const peca = (titulo, corpo) => `<div class="ct-peca"><div><p class="ct-tit">${titulo}</p>${corpo}</div></div>`;

    const pecas = peca(T('Hoje'), linha(T('Revisar contrato'), '09:00') + linha(T('Ligar para o encanador'), '11:30') + linha(T('Pagar o condomínio')))
      + peca(App.u.esc(App.t('Gastos de {mes}', { mes: data(hoje, { month: 'long' }) })), `<b class="ct-total">R$ 600,40</b><div class="ct-barras">${[30, 62, 20, 45, 78, 36, 90].map((h, i) => `<i style="--h:${h}%;animation-delay:${i * .07}s"></i>`).join('')}</div>`)
      + peca(T('Semana'), `<div class="ct-sem">${dias.map(d => `<span class="${d.getDate() === hoje.getDate() ? 'hoje' : ''}">${App.u.esc(data(d, { weekday: 'narrow' }))}<b>${d.getDate()}</b></span>`).join('')}</div>`)
      + peca(T('Nota · Viagem'), `<p>${T('Levar adaptador, reservar o hotel perto da praça e conferir o seguro.')}</p>`);

    const itens = linha(T('Enviar orçamento'), '18:00') + ponto('--a-gasto', T('Mercado'), 'R$ 186,40') + linha(T('Dentista'), App.u.esc(data(dias[4], { weekday: 'short' }).replace('.', '')))
      + ponto('--a-nota', T('Nota: presente da Marina')) + linha(T('Pagar internet'), '', 'feita') + ponto('--a-comp', T('Reunião do projeto'), '14:00');
    const palavras = ['tarefas', 'contas', 'notas', 'ideias'];

    const arte = document.createElement('div');
    arte.className = 'ct-arte';
    arte.setAttribute('aria-hidden', 'true');
    arte.innerHTML = `<div class="ct-fita"><div class="ct-trilho">${itens + itens}</div></div>
      <div class="ct-pecas">${pecas}</div>
      <p class="ct-gigante"><span>${T('Suas')}</span><span class="ct-roda">${palavras.map((p, i) => `<i${i ? '' : ' class="on"'}>${T(p)}</i>`).join('')}</span><span>${T('em ordem.')}</span></p>`;
    raiz.prepend(arte);

    const timers = [], cartoes = [...arte.querySelectorAll('.ct-peca')], linhas = [...cartoes[0].querySelectorAll('.ct-ln')], roda = [...arte.querySelectorAll('.ct-roda i')];
    let passo = 0, palavra = 0;
    const mover = ev => {
      const r = raiz.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5;
      cartoes.forEach((el, i) => { const p = [26, -34, -22, 30][i]; el.style.translate = `${x * p}px ${y * p}px`; });
    };
    if (!reduz) {
      timers.push(setInterval(() => {
        const i = passo++ % (linhas.length + 1);
        if (i === linhas.length) linhas.forEach(l => l.classList.remove('feita'));
        else linhas[i].classList.add('feita');
      }, 1600));
      timers.push(setInterval(() => {
        roda[palavra].classList.remove('on');
        palavra = (palavra + 1) % roda.length;
        roda[palavra].classList.add('on');
      }, 2200));
      if (matchMedia('(pointer: fine)').matches) raiz.addEventListener('pointermove', mover);
    }
    return { parar() { timers.forEach(clearInterval); raiz.removeEventListener('pointermove', mover); arte.remove(); } };
  }

  App.cenaLogin = { criar };
})();
