/* Stub da fase 0: os gastos entram na fase 1. */
(function () {
  'use strict';
  App.registrarVisao('gastos', {
    titulo: 'Gastos',
    render(el) {
      el.innerHTML = '<div class="em-breve cartao"><div class="chip-icone">' + App.u.icone('gastos') + '</div><h1>Gastos</h1><p>Em breve</p></div>';
    }
  });
})();
