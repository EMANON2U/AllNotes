/* Stub da fase 0: o kanban entra na fase 1. Rota: #/janela/<id>/kanban */
(function () {
  'use strict';
  App.registrarVisao('kanban', {
    titulo: 'Kanban',
    render(el, params) {
      const j = params.janela;
      const migalhas = App.migalhas ? App.migalhas(j, 'Kanban', '#/janela/' + j.id) : '';
      el.innerHTML = migalhas + '<div class="em-breve cartao"><div class="chip-icone">' + App.u.icone('kanban') + '</div><h1>Kanban</h1><p>Em breve</p>' +
        '<a class="pilula on" href="#/janela/' + j.id + '">Voltar para ' + (j.tipo === 'projetos' ? 'a grade' : 'a lista') + '</a></div>';
    }
  });
})();
