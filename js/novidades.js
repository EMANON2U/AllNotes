(function () {
  'use strict';
  const { esc, T } = App.u;

  Object.assign(App.I18N.en, {
    'Novidades': 'What’s new',
    'Ver novidades': 'See what’s new',
    'Abrir {nome}': 'Open {nome}',
    'Agora não': 'Not now',
    'Tem mais em Ajustes, Novidades.': 'There is more in Settings, What’s new.',
    'Ligue {nome} em Módulos para testar.': 'Turn on {nome} in Modules to try it.',
    'Quadro com cards e setas': 'Board with cards and arrows',
    'Hábitos com sequência': 'Habits with streaks',
    'Limite por mês em cada categoria': 'Monthly limit for each category',
    'Nota formatada enquanto você escreve': 'Notes formatted as you write',
    'Versão {n}': 'Version {n}',
    'Menus e seleção': 'Menus and selection',
    'Cards de texto, nota, tarefa, projeto e link, ligados por setas num espaço sem bordas.': 'Text, note, task, project and link cards, joined by arrows on an endless canvas.',
    'Grupos, seleção de vários, mapa, apresentação e modelos prontos.': 'Groups, multiple selection, map, presentation and ready-made templates.',
    'Botão direito no fundo, ou dedo segurado, muda fundo, cor e formato das setas.': 'Right-click or long-press the background to change pattern, color and arrow shape.',
    'Ao puxar o canto, Shift mantém a proporção, Alt cresce pelo centro e Ctrl solta da grade.': 'When dragging a corner, Shift keeps the ratio, Alt resizes from the center and Ctrl ignores the grid.',
    'Importa e exporta .canvas do Obsidian, e exporta imagem PNG.': 'Imports and exports Obsidian .canvas files, and exports a PNG image.',
    'Toque no dia para marcar e acompanhe a sequência.': 'Tap the day to mark it and follow your streak.',
    'Cada hábito fica compacto ou completo, pelo menu dele.': 'Each habit can be compact or full, from its own menu.',
    'Limite por mês em cada categoria, com alerta a partir de 80%.': 'Monthly limit for each category, with an alert from 80%.',
    'Anotar um gasto mostra só um aviso com Desfazer.': 'Adding an expense shows only a short notice with Undo.',
    'O texto aparece formatado enquanto você escreve, com uma barra de estilos.': 'Text shows formatted as you write, with a style bar.',
    'Os modelos aparecem na hora de criar a nota.': 'Templates show up when you create a note.',
    'Um botão alterna entre só as notas e por pastas.': 'One button switches between notes only and by folder.',
    'A semana começa no domingo.': 'Weeks start on Sunday.',
    'Importe e exporte tarefas em arquivo .ics.': 'Import and export tasks as .ics files.',
    'Botão direito ou dedo segurado abre as ações de tarefas, notas, projetos, hábitos, gastos, quadros e Lixeira.': 'Right-click or long-press opens the actions for tasks, notes, projects, habits, expenses, boards and Trash.',
    '“Selecionar vários” exclui em lote, com um só Desfazer.': '“Select several” deletes in bulk, with a single Undo.',
    'O menu lateral agora se divide em Planejar, Anotar e Dinheiro.': 'The side menu is now split into Plan, Write and Money.',
    'A Lixeira diz o que cada item era e de onde saiu.': 'The Trash says what each item was and where it came from.',
    'Data e hora escritas na frase, como “dentista amanhã 15h”.': 'Date and time written in the sentence, like “dentist tomorrow 3pm”.',
    'A caixa do Início anota nota, gasto ou tarefa.': 'The box on Home takes a note, an expense or a task.',
    'No Android, tarefa nova pelo ícone do app e por Compartilhar.': 'On Android, new tasks from the app icon and from Share.',
    'Contagem regressiva para compromissos.': 'Countdown for appointments.',
    'Compromisso pode ter só a data final.': 'Appointments can have only an end date.',
    'Gasto com data futura vai para “A pagar”.': 'Expenses dated in the future go to “To pay”.'
  });

  const tela = (nome, rota) => ({ nome: () => App.t('Abrir {nome}', { nome: App.t(nome) }), rota });
  const DESTINOS = {
    inicio: tela('Início', '#/inicio'),
    calendario: tela('Calendário', '#/calendario'),
    gastos: tela('Gastos', '#/gastos'),
    notas: tela('Notas', '#/notas'),
    habitos: tela('Hábitos', '#/habitos'),
    quadros: tela('Quadros', '#/quadros'),
    lixeira: tela('Lixeira', '#/lixeira'),
    modulos: tela('Módulos', '#/ajustes?secao=modulos')
  };

  const VERSOES = [
    { id: '2026-12-28', numero: '1.2', destaques: ['Quadro com cards e setas', 'Hábitos com sequência', 'Limite por mês em cada categoria', 'Nota formatada enquanto você escreve'], grupos: [
      ['Quadros', 'quadros', 'quadros', [
        'Cards de texto, nota, tarefa, projeto e link, ligados por setas num espaço sem bordas.',
        'Grupos, seleção de vários, mapa, apresentação e modelos prontos.',
        'Botão direito no fundo, ou dedo segurado, muda fundo, cor e formato das setas.',
        'Ao puxar o canto, Shift mantém a proporção, Alt cresce pelo centro e Ctrl solta da grade.',
        'Importa e exporta .canvas do Obsidian, e exporta imagem PNG.'
      ]],
      ['Hábitos', 'habitos', 'habitos', [
        'Toque no dia para marcar e acompanhe a sequência.',
        'Cada hábito fica compacto ou completo, pelo menu dele.'
      ]],
      ['Gastos', 'gastos', 'gastos', [
        'Limite por mês em cada categoria, com alerta a partir de 80%.',
        'Anotar um gasto mostra só um aviso com Desfazer.'
      ]],
      ['Notas', 'notas', 'notas', [
        'O texto aparece formatado enquanto você escreve, com uma barra de estilos.',
        'Os modelos aparecem na hora de criar a nota.',
        'Um botão alterna entre só as notas e por pastas.'
      ]],
      ['Calendário', 'calendario', 'calendario', [
        'A semana começa no domingo.',
        'Importe e exporte tarefas em arquivo .ics.'
      ]],
      ['Menus e seleção', '', '', [
        'Botão direito ou dedo segurado abre as ações de tarefas, notas, projetos, hábitos, gastos, quadros e Lixeira.',
        '“Selecionar vários” exclui em lote, com um só Desfazer.',
        'O menu lateral agora se divide em Planejar, Anotar e Dinheiro.',
        'A Lixeira diz o que cada item era e de onde saiu.'
      ]]
    ] },
    { id: '2026-12-27', numero: '1.1', grupos: [
      ['Tarefas', '', '', [
        'Data e hora escritas na frase, como “dentista amanhã 15h”.',
        'A caixa do Início anota nota, gasto ou tarefa.',
        'No Android, tarefa nova pelo ícone do app e por Compartilhar.'
      ]],
      ['Calendário', 'calendario', '', [
        'Contagem regressiva para compromissos.',
        'Compromisso pode ter só a data final.'
      ]],
      ['Gastos', 'gastos', '', [
        'Gasto com data futura vai para “A pagar”.'
      ]]
    ] }
  ];
  const ULTIMA = VERSOES[0];

  const prefs = () => App.estado.prefs;
  const pendente = () => (!App.contaAtiva || prefs().tourVisto === true) && (prefs().novidadesVista || '') < ULTIMA.id;

  const botao = (destino, titulo) => {
    const nome = DESTINOS[destino].nome();
    return `<button type="button" class="link" data-nov="${destino}" aria-label="${esc(nome)}: ${T(titulo)}">${esc(nome)}</button>`;
  };
  function grupo([nome, modulo, destino, itens]) {
    const ligado = !modulo || App.modulos.ligado(modulo);
    const atalho = !destino ? '' : ligado ? botao(destino, nome)
      : `<p class="nov-desligado">${T('Ligue {nome} em Módulos para testar.', { nome: App.t(nome) })}</p>${botao('modulos', nome)}`;
    return `<section class="nov-caixa"><h3>${T(nome)}</h3><ul>${itens.map(i => `<li>${T(i)}</li>`).join('')}</ul>${atalho}</section>`;
  }
  const data = id => App.u.parse(id.slice(0, 10)).toLocaleDateString(App.u.locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const versao = v => `<section class="nov-versao"><h2>${T('Versão {n}', { n: v.numero })} <small>${esc(data(v.id))}</small></h2>
    ${v.grupos.map(grupo).join('')}</section>`;
  const html = () => VERSOES.map(versao).join('');

  let aberta = false, espera = 0;
  const livre = () => !aberta && pendente() && !!App.rota && App.rota.visao === 'inicio' && !document.getElementById('contaTela')
    && !document.querySelector('dialog[open]') && !App.menu.aberto() && !App.u.editando(document.activeElement);

  function mostrar() {
    if (!livre()) return;
    let ver = false;
    aberta = true;
    App.folha({
      titulo: App.t('Novidades'), salvar: App.t('Ver novidades'), classe: 'folha-novidades', sujo: () => false,
      html: `<ul class="nov-destaques">${ULTIMA.destaques.map(d => `<li>${T(d)}</li>`).join('')}</ul><p class="nov-mais">${T('Tem mais em Ajustes, Novidades.')}</p>`,
      aoMontar(dlg, f) { f.querySelector('.folha-pe [data-fechar]').textContent = App.t('Agora não'); },
      aoSalvar: () => { ver = true; },
      aoFechar: () => {
        aberta = false;
        marcar();
        if (ver) App.ir('#/ajustes?secao=novidades');
      }
    });
  }

  function conferir() {
    clearTimeout(espera);
    if (livre()) espera = setTimeout(mostrar, 300);
  }

  function marcar() {
    if ((prefs().novidadesVista || '') < ULTIMA.id) {
      prefs().novidadesVista = ULTIMA.id;
      App.salvar();
    }
  }

  function abrir(id) {
    const d = App.u.tem(DESTINOS, id) && DESTINOS[id];
    if (d) App.ir(d.rota);
  }

  if (App.primeiraVisita) prefs().novidadesVista = ULTIMA.id;
  App.on('rota', conferir);
  App.on('mudou', conferir);

  App.novidades = { html, marcar, conferir, abrir };
})();
