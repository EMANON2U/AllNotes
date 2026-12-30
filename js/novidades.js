(function () {
  'use strict';
  const { esc, icone, T } = App.u;

  Object.assign(App.I18N.en, {
    'Novidades': 'What’s new',
    'Ver novidades': 'See what’s new',
    'Abrir {nome}': 'Open {nome}',
    'Agora não': 'Not now',
    'Menu em pílula': 'Pill menu',
    'Embaixo, com a busca no alto e um botão de visão.': 'At the bottom, with search on top and a view button.',
    'Categoria opcional': 'Optional category',
    'O gasto pode ficar sem categoria.': 'An expense can have no category.',
    'Alerta com a sua porcentagem': 'Alert at your percentage',
    'Escolha o número e a intensidade.': 'Pick the number and the intensity.',
    'Seleção em massa': 'Bulk selection',
    'Categoria, data, valor e mais, de uma vez.': 'Category, date, amount and more, at once.',
    'Interface e menus': 'Interface and menus',
    'No computador, o menu é uma pílula embaixo, ao centro, e Planejar, Anotar e Dinheiro abrem para cima.': 'On desktop the menu is a pill at the bottom center, and Plan, Capture and Money open upwards.',
    'A busca é um ícone no alto à esquerda, com o botão de voltar logo abaixo.': 'Search is an icon at the top left, with the back button right below it.',
    'Um botão quadrado troca a visão: Lista e Kanban, Grade e Kanban, Por pastas e Só notas.': 'A square button switches views: List and Kanban, Grid and Kanban, By folder and Notes only.',
    'As telas usam a largura e a altura do monitor, sem rolagem lateral.': 'Screens use the full width and height of the monitor, with no sideways scrolling.',
    'Os botões reagem na hora ao toque.': 'Buttons react at once to a tap.',
    'Tarefas e calendário': 'Tasks and calendar',
    'Datas em negrito nas linhas e cartões, e item concluído esmaecido por inteiro.': 'Dates in bold on rows and cards, and finished items fade as a whole.',
    'A ordem das tarefas virou um ícone ao lado dos filtros.': 'Task sorting is now an icon next to the filters.',
    'Na seleção em massa, o menu “Mais” move, muda prioridade, duplica, copia e muda valor.': 'In bulk selection, the “More” menu moves, changes priority, duplicates, copies and changes amounts.',
    'No calendário, mês e ano são seletores separados e o botão “Hoje” é maior.': 'In the calendar, month and year are separate pickers and the “Today” button is larger.',
    '“dia 3 às 14:00” vira data e hora.': '“dia 3 às 14:00” becomes a date and a time.',
    'O arquivo .ics mantém repetição diária, semanal e o intervalo.': 'The .ics file keeps daily and weekly repetition and the interval.',
    'Notas, quadros e hábitos': 'Notes, boards and habits',
    'No computador, a barra de formatação acompanha a linha em que você digita.': 'On desktop, the format bar follows the line you are typing on.',
    'No Vault, “Esqueci a senha” aparece depois da primeira senha errada.': 'In the Vault, “Forgot password” shows after the first wrong password.',
    'Os modelos ficam atrás de um ícone e “Nova pasta” aparece junto das pastas.': 'Templates sit behind an icon and “New folder” shows next to the folders.',
    'O tamanho do hábito muda por um botão no próprio item ou pelo menu.': 'Habit size changes with a button on the item or from the menu.',
    'A anotação rápida não perde o texto ao desfazer ou recarregar.': 'Quick notes keep their text after undo or reload.',
    'Categoria opcional: nenhuma vem marcada, tocar de novo desmarca e “Mais” lista as outras.': 'Category is optional: none is preselected, tapping again clears it and “More” lists the rest.',
    'Botão “Novo gasto”, e Excluir na mesma linha de Cancelar e Salvar.': 'A “New expense” button, and Delete on the same row as Cancel and Save.',
    'Mês e ano abrem um seletor ao toque.': 'Month and year open a picker on tap.',
    '“Ritmo do mês” em barras, linha ou área, e a escolha fica guardada.': '“Month pace” as bars, line or area, and the choice is saved.',
    'Alerta de 1 a 100% do limite, em três intensidades. Acima de 100% é sempre o forte.': 'Alert from 1 to 100% of the limit, in three intensities. Past 100% it is always the strong one.',
    'A seleção em massa muda categoria, data e valor, duplica e copia.': 'Bulk selection changes category, date and amount, duplicates and copies.',
    'Tarefa paga sem data entra no mês do pagamento.': 'A paid task with no date counts in the month it was paid.',
    '“Selecionar vários” e “Esvaziar lixeira” ficam em cima da lista.': '“Select several” and “Empty Trash” sit above the list.',
    'Sincronização': 'Sync',
    'Depois de 6 segundos sincronizando, o app avisa que está demorando e que nada se perdeu.': 'After 6 seconds of syncing, the app says it is taking long and that nothing was lost.',
    'Nos projetos, a seleção em massa muda coluna e cor, duplica e copia.': 'In projects, bulk selection changes column and color, duplicates and copies.',
    'A seleção em massa move, fixa, copia e duplica notas, marca hábitos e exporta quadros.': 'Bulk selection moves, pins, copies and duplicates notes, marks habits and exports boards.',
    'Categorias, preferências e perfil são juntados campo a campo entre aparelhos.': 'Categories, preferences and profile are merged field by field across devices.',
    'Duas abas abertas não apagam o trabalho uma da outra.': 'Two open tabs no longer erase each other’s work.',
    'Restaurar um backup não mexe no Google Agenda nem no tempo do Vault.': 'Restoring a backup leaves Google Calendar and the Vault timer alone.',
    'Sair numa aba impede que as outras regravem os dados.': 'Signing out in one tab stops the others from writing data back.',
    'Excluir a conta apaga também a cópia feita antes do login.': 'Deleting the account also erases the copy made before sign-in.',
    'A senha do Vault recusa nome ou palavra seguida de número.': 'The Vault password rejects a name or word followed by a number.',
    'Um arquivo ZIP malformado não trava a importação.': 'A malformed ZIP file no longer freezes the import.',
    'Novidades da versão {n}': 'What’s new in version {n}',
    'O que mudou para você, em quatro itens. Os detalhes técnicos ficam em Ajustes, Novidades.': 'What changed for you, in four items. The technical details are in Settings, What’s new.',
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
    { id: '2026-12-30', numero: '1.3', destaques: [
      ['janela', 'Menu em pílula', 'Embaixo, com a busca no alto e um botão de visão.'],
      ['gastos', 'Categoria opcional', 'O gasto pode ficar sem categoria.'],
      ['alerta', 'Alerta com a sua porcentagem', 'Escolha o número e a intensidade.'],
      ['check', 'Seleção em massa', 'Categoria, data, valor e mais, de uma vez.']
    ], grupos: [
      ['Interface e menus', '', '', [
        'No computador, o menu é uma pílula embaixo, ao centro, e Planejar, Anotar e Dinheiro abrem para cima.',
        'A busca é um ícone no alto à esquerda, com o botão de voltar logo abaixo.',
        'Um botão quadrado troca a visão: Lista e Kanban, Grade e Kanban, Por pastas e Só notas.',
        'As telas usam a largura e a altura do monitor, sem rolagem lateral.',
        'Os botões reagem na hora ao toque.'
      ]],
      ['Tarefas e calendário', '', '', [
        'Datas em negrito nas linhas e cartões, e item concluído esmaecido por inteiro.',
        'A ordem das tarefas virou um ícone ao lado dos filtros.',
        'Na seleção em massa, o menu “Mais” move, muda prioridade, duplica, copia e muda valor.',
        'Nos projetos, a seleção em massa muda coluna e cor, duplica e copia.',
        'No calendário, mês e ano são seletores separados e o botão “Hoje” é maior.',
        '“dia 3 às 14:00” vira data e hora.',
        'O arquivo .ics mantém repetição diária, semanal e o intervalo.'
      ]],
      ['Notas, quadros e hábitos', '', '', [
        'No computador, a barra de formatação acompanha a linha em que você digita.',
        'No Vault, “Esqueci a senha” aparece depois da primeira senha errada.',
        'Os modelos ficam atrás de um ícone e “Nova pasta” aparece junto das pastas.',
        'O tamanho do hábito muda por um botão no próprio item ou pelo menu.',
        'A anotação rápida não perde o texto ao desfazer ou recarregar.',
        'A seleção em massa move, fixa, copia e duplica notas, marca hábitos e exporta quadros.'
      ]],
      ['Gastos', 'gastos', 'gastos', [
        'Categoria opcional: nenhuma vem marcada, tocar de novo desmarca e “Mais” lista as outras.',
        'Botão “Novo gasto”, e Excluir na mesma linha de Cancelar e Salvar.',
        'Mês e ano abrem um seletor ao toque.',
        '“Ritmo do mês” em barras, linha ou área, e a escolha fica guardada.',
        'Alerta de 1 a 100% do limite, em três intensidades. Acima de 100% é sempre o forte.',
        'A seleção em massa muda categoria, data e valor, duplica e copia.',
        'Tarefa paga sem data entra no mês do pagamento.'
      ]],
      ['Lixeira', '', 'lixeira', [
        '“Selecionar vários” e “Esvaziar lixeira” ficam em cima da lista.'
      ]],
      ['Sincronização', '', '', [
        'Depois de 6 segundos sincronizando, o app avisa que está demorando e que nada se perdeu.',
        'Categorias, preferências e perfil são juntados campo a campo entre aparelhos.',
        'Duas abas abertas não apagam o trabalho uma da outra.',
        'Restaurar um backup não mexe no Google Agenda nem no tempo do Vault.'
      ]],
      ['Segurança', '', '', [
        'Sair numa aba impede que as outras regravem os dados.',
        'Excluir a conta apaga também a cópia feita antes do login.',
        'A senha do Vault recusa nome ou palavra seguida de número.',
        'Um arquivo ZIP malformado não trava a importação.'
      ]]
    ] },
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
  const titulo = v => `${T('Versão {n}', { n: v.numero })} <small>${esc(data(v.id))}</small>`;
  const versao = (v, k) => k ? `<details class="nov-versao antiga"><summary><h2>${titulo(v)}</h2></summary><div class="nov-grade">${v.grupos.map(grupo).join('')}</div></details>`
    : `<section class="nov-versao"><h2>${titulo(v)}</h2><div class="nov-grade">${v.grupos.map(grupo).join('')}</div></section>`;
  const html = () => VERSOES.map(versao).join('');

  let aberta = false, espera = 0;
  const livre = () => !aberta && pendente() && !!App.rota && App.rota.visao === 'inicio' && !document.getElementById('contaTela')
    && !document.querySelector('dialog[open]') && !App.menu.aberto() && !App.u.editando(document.activeElement);

  function mostrar() {
    if (!livre()) return;
    let ver = false;
    aberta = true;
    App.folha({
      titulo: App.t('Novidades da versão {n}', { n: ULTIMA.numero }), salvar: App.t('Ver novidades'), classe: 'folha-novidades', sujo: () => false,
      html: `<p class="nov-mais">${T('O que mudou para você, em quatro itens. Os detalhes técnicos ficam em Ajustes, Novidades.')}</p><ul class="nov-destaques">${ULTIMA.destaques.map(([ico, nome, texto]) => `<li>${icone(ico)}<div><strong>${T(nome)}</strong><span>${T(texto)}</span></div></li>`).join('')}</ul>`,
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
