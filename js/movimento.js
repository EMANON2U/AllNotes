(function () {
  'use strict';
  const LISTAS = 'li.tarefa, .nt-pasta, .nt-linha, .kb-coluna, .proj, .vazio';
  const DISPARO = 96, INICIO = 14;
  const calmo = () => App.u.reduzMovimento();
  const token = (nome, padrao) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || padrao;
  const ms = v => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000);

  let visto = null;
  function entrar() {
    if (!App.rota || App.rota.hash === visto) return;
    visto = App.rota.hash;
    if (calmo()) return;
    const view = document.getElementById('view');
    const itens = [...view.querySelectorAll(LISTAS)].slice(0, 12);
    const duracao = ms(token('--dur-entra', '360ms')), passo = ms(token('--passo', '40ms')), curva = token('--ease', 'ease-out');
    itens.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
      { duration: duracao, delay: i * passo, easing: curva, fill: 'backwards' }));
  }
  App.on('rota', entrar);

  let gesto = null, engolir = 0;
  const soltar = () => {
    if (!gesto) return;
    const g = gesto;
    gesto = null;
    if (!g.arrastando) return;
    engolir = Date.now();
    const concluir = g.dx > DISPARO && g.el.isConnected;
    g.el.classList.remove('arrasta', 'arrasta-ok');
    if (!calmo()) g.el.animate([{ transform: `translateX(${g.dx}px)` }, { transform: 'none' }], { duration: 260, easing: token('--mola', 'ease-out') });
    g.el.style.transform = '';
    if (concluir) g.el.querySelector('.check').click();
  };
  document.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'touch') return;
    const el = ev.target.closest('#view li.tarefa:not(.feita)');
    if (!el || ev.target.closest('.alca, .detalhes, input, textarea')) return;
    gesto = { el, x: ev.clientX, y: ev.clientY, id: ev.pointerId, dx: 0, arrastando: false };
  }, { passive: true });
  document.addEventListener('pointermove', ev => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const dx = ev.clientX - gesto.x, dy = ev.clientY - gesto.y;
    if (!gesto.arrastando) {
      if (Math.abs(dy) > INICIO) { gesto = null; return; }
      if (dx < INICIO || dx < Math.abs(dy) * 1.5) return;
      gesto.arrastando = true;
      gesto.el.classList.add('arrasta');
    }
    gesto.dx = Math.max(0, dx < DISPARO ? dx : DISPARO + (dx - DISPARO) * .35);
    gesto.el.style.transform = `translateX(${gesto.dx}px)`;
    gesto.el.classList.toggle('arrasta-ok', gesto.dx > DISPARO);
  }, { passive: true });
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', () => { if (gesto) gesto.dx = 0; soltar(); });
  document.addEventListener('click', ev => {
    if (ev.isTrusted && Date.now() - engolir < 400 && ev.target.closest('li.tarefa')) { ev.preventDefault(); ev.stopPropagation(); }
  }, true);
})();
