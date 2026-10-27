/* Stub da fase 0: a lixeira entra na fase 1. */
(function () {
  'use strict';
  App.registrarVisao('lixeira', {
    titulo: 'Lixeira',
    render(el) {
      el.innerHTML = '<div class="em-breve cartao"><div class="chip-icone">' + App.u.icone('lixeira') + '</div><h1>Lixeira</h1><p>Em breve</p></div>';
    }
  });
})();
