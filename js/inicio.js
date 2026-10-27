/* Stub da fase 0: o dashboard entra na fase 1. */
(function () {
  'use strict';
  App.registrarVisao('inicio', {
    titulo: 'Início',
    render(el) {
      el.innerHTML = '<div class="em-breve cartao"><div class="chip-icone">' + App.u.icone('inicio') + '</div><h1>Início</h1><p>Em breve</p></div>';
    }
  });
})();
