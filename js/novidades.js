(function () {
  'use strict';
  const { esc, icone, T } = App.u;

  Object.assign(App.I18N.en, {
    'Novidades': 'What’s new', 'Ver novidades': 'See what’s new', 'Abrir {nome}': 'Open {nome}',
    'O que mudou em cada atualização e como testar.': 'What changed in each update and how to try it.',
    'Ligue {nome} em Módulos para testar.': 'Turn on {nome} in Modules to try it.',
    'Novo: quadros, hábitos e limite de gasto.': 'New: boards, habits and spending limits.',
    'Data e hora escritas na frase': 'Date and time written in the sentence',
    'Crie uma tarefa com o título “dentista amanhã 15h”. A data e a hora saem da frase quando você salva.': 'Create a task titled “dentist tomorrow 3pm”. The date and time come from the sentence when you save.',
    'Tarefa na caixa do Início': 'Tasks in the box on Home',
    'No Início, toque em Tarefa, escreva “pagar luz amanhã 10h” e toque em Anotar.': 'On Home, tap Task, type “pay electricity tomorrow 10am” and tap Add.',
    'Tarefa pelo ícone do app': 'New task from the app icon',
    'No Android, com o AllNotes instalado, segure o ícone dele e toque em Nova tarefa.': 'On Android, with AllNotes installed, hold its icon and tap Nova tarefa.',
    'Compartilhar com o AllNotes': 'Share to AllNotes',
    'No Android, com o AllNotes instalado, abra um link, toque em Compartilhar e escolha AllNotes. A tarefa abre preenchida.': 'On Android, with AllNotes installed, open a link, tap Share and pick AllNotes. The task opens filled in.',
    'Crie uma tarefa e toque em Mercado: o título e as subtarefas se preenchem. Em “Ver todos os modelos” há outros.': 'Create a task and tap Groceries: the title and subtasks are filled in. There are more under “See all templates”.',
    'Crie um compromisso com data futura e ligue Contagem regressiva. O Início mostra quantos dias faltam.': 'Create an appointment with a future date and turn on Countdown. Home shows how many days are left.',
    'Compromisso sem data de início': 'Appointment without a start date',
    'Crie um compromisso, preencha só o título e a Data final e salve. Ele começa hoje.': 'Create an appointment, fill in only the title and the End date, and save. It starts today.',
    'Semana a partir de domingo': 'Weeks start on Sunday',
    'Abra o Calendário e veja a primeira coluna. O Início e Hábitos seguem a mesma ordem.': 'Open the Calendar and look at the first column. Home and Habits follow the same order.',
    'Limite por mês em cada categoria': 'Monthly limit for each category',
    'Lance um gasto, toque em Definir limites e escreva um valor. A categoria mostra quanto resta e avisa a partir de 80%.': 'Add an expense, tap Set limits and enter an amount. The category shows what is left and warns you from 80%.',
    'Gasto futuro em “A pagar”': 'Future expenses under “To pay”',
    'Em Gastos, escreva “80 dentista amanhã” e toque em Adicionar. Ele fica em “A pagar” até você marcar como pago.': 'In Spending, type “80 dentist tomorrow” and tap Add. It stays under “To pay” until you mark it as paid.',
    'Resumo do gasto lançado': 'Summary of the expense you added',
    'Em Gastos, lance “25 mercado”. Uma mensagem mostra o que foi salvo e tem Desfazer. Dá para desligar em Ajustes, Gastos.': 'In Spending, add “25 groceries”. A message shows what was saved and has Undo. You can turn it off in Settings, Spending.',
    'Nota formatada enquanto você escreve': 'Notes formatted as you write',
    'Abra uma nota, selecione uma palavra e toque em Negrito na barra. “Editar como texto” mostra os símbolos do Markdown.': 'Open a note, select a word and tap Bold on the bar. “Edit as text” shows the Markdown symbols.',
    'Em Notas, toque em Modelos e escolha Viagem. Para criar o seu, abra uma nota e toque em Salvar como modelo.': 'In Notes, tap Templates and pick Trip. To create your own, open a note and tap Save as template.',
    'Quadro com cards e setas': 'Board with cards and arrows',
    'Em Quadros, toque em Novo quadro, escolha Mapa mental e toque em Criar. Selecione um card, toque em Ligar e depois em outro card.': 'In Boards, tap New board, pick Mind map and tap Create. Select a card, tap Link and then another card.',
    'Notas, tarefas e projetos no quadro': 'Notes, tasks and projects on the board',
    'Com um quadro aberto, toque em Nota ou Tarefa e escolha uma. O que você mudar nela aparece no card.': 'With a board open, tap Note or Task and pick one. What you change in it shows on the card.',
    'Grupos no quadro': 'Groups on the board',
    'No quadro, toque em Selecionar vários, marque dois cards, toque em Agrupar e dê um nome. Arraste esse nome: os cards vão junto.': 'On the board, tap Select several, pick two cards, tap Group and give it a name. Drag that name: the cards go with it.',
    'Apresentar o quadro': 'Present the board',
    'No quadro, toque em Apresentar. No celular ele fica em Mais opções, junto com Exportar imagem PNG.': 'On the board, tap Present. On a phone it is under More options, next to Export PNG image.',
    'Quadros do Obsidian': 'Boards from Obsidian',
    'Em Quadros, toque em Importar .canvas e escolha o arquivo. O AllNotes diz o que ficou de fora.': 'In Boards, tap Import .canvas and choose the file. AllNotes says what was left out.',
    'Hábitos com sequência': 'Habits with streaks',
    'Crie um hábito, escolha os dias e toque em Marcar hoje. Os hábitos do dia aparecem também no Início.': 'Create a habit, choose the days and tap Mark today. The habits of the day also show up on Home.',
    'Hábitos em visão compacta': 'Compact view for habits',
    'Com um hábito criado, toque em Ver compacto. Fica só a semana atual de cada um.': 'With a habit created, tap Compact view. Only the current week of each one stays.',
    'De onde veio cada item da Lixeira': 'Where each item in the Trash came from',
    'Exclua uma tarefa e abra a Lixeira. A linha diz que era uma tarefa e de qual janela saiu.': 'Delete a task and open the Trash. The line says it was a task and which window it left.'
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
    modulos: tela('Módulos', '#/ajustes?secao=modulos'),
    tarefa: { nome: () => App.t('Nova tarefa'), abrir: () => App.abrirItem(null, App.opcNovo('tarefas')) },
    compromisso: { nome: () => App.t('Novo compromisso'), abrir: () => App.abrirItem(null, { janelaId: 'tarefas', tipo: 'compromisso' }) },
    nota: { nome: () => App.t('Nova nota'), rota: '#/notas/nova' }
  };

  const VERSOES = [
    { id: '2026-12-27', resumo: 'Novo: quadros, hábitos e limite de gasto.', grupos: [
      ['Quadros', 'quadros', [
        ['Quadro com cards e setas', 'Em Quadros, toque em Novo quadro, escolha Mapa mental e toque em Criar. Selecione um card, toque em Ligar e depois em outro card.', 'quadros'],
        ['Notas, tarefas e projetos no quadro', 'Com um quadro aberto, toque em Nota ou Tarefa e escolha uma. O que você mudar nela aparece no card.', 'quadros'],
        ['Grupos no quadro', 'No quadro, toque em Selecionar vários, marque dois cards, toque em Agrupar e dê um nome. Arraste esse nome: os cards vão junto.', 'quadros'],
        ['Apresentar o quadro', 'No quadro, toque em Apresentar. No celular ele fica em Mais opções, junto com Exportar imagem PNG.', 'quadros'],
        ['Quadros do Obsidian', 'Em Quadros, toque em Importar .canvas e escolha o arquivo. O AllNotes diz o que ficou de fora.', 'quadros']
      ]],
      ['Hábitos', 'habitos', [
        ['Hábitos com sequência', 'Crie um hábito, escolha os dias e toque em Marcar hoje. Os hábitos do dia aparecem também no Início.', 'habitos'],
        ['Hábitos em visão compacta', 'Com um hábito criado, toque em Ver compacto. Fica só a semana atual de cada um.', 'habitos']
      ]],
      ['Gastos', 'gastos', [
        ['Limite por mês em cada categoria', 'Lance um gasto, toque em Definir limites e escreva um valor. A categoria mostra quanto resta e avisa a partir de 80%.', 'gastos'],
        ['Gasto futuro em “A pagar”', 'Em Gastos, escreva “80 dentista amanhã” e toque em Adicionar. Ele fica em “A pagar” até você marcar como pago.', 'gastos'],
        ['Resumo do gasto lançado', 'Em Gastos, lance “25 mercado”. Uma mensagem mostra o que foi salvo e tem Desfazer. Dá para desligar em Ajustes, Gastos.', 'gastos']
      ]],
      ['Notas', 'notas', [
        ['Nota formatada enquanto você escreve', 'Abra uma nota, selecione uma palavra e toque em Negrito na barra. “Editar como texto” mostra os símbolos do Markdown.', 'nota'],
        ['Modelos de nota', 'Em Notas, toque em Modelos e escolha Viagem. Para criar o seu, abra uma nota e toque em Salvar como modelo.', 'notas']
      ]],
      ['Tarefas', '', [
        ['Data e hora escritas na frase', 'Crie uma tarefa com o título “dentista amanhã 15h”. A data e a hora saem da frase quando você salva.', 'tarefa'],
        ['Tarefa na caixa do Início', 'No Início, toque em Tarefa, escreva “pagar luz amanhã 10h” e toque em Anotar.', 'inicio'],
        ['Modelos de tarefa', 'Crie uma tarefa e toque em Mercado: o título e as subtarefas se preenchem. Em “Ver todos os modelos” há outros.', 'tarefa'],
        ['Tarefa pelo ícone do app', 'No Android, com o AllNotes instalado, segure o ícone dele e toque em Nova tarefa.'],
        ['Compartilhar com o AllNotes', 'No Android, com o AllNotes instalado, abra um link, toque em Compartilhar e escolha AllNotes. A tarefa abre preenchida.']
      ]],
      ['Calendário', 'calendario', [
        ['Contagem regressiva', 'Crie um compromisso com data futura e ligue Contagem regressiva. O Início mostra quantos dias faltam.', 'compromisso'],
        ['Compromisso sem data de início', 'Crie um compromisso, preencha só o título e a Data final e salve. Ele começa hoje.', 'compromisso'],
        ['Semana a partir de domingo', 'Abra o Calendário e veja a primeira coluna. O Início e Hábitos seguem a mesma ordem.', 'calendario']
      ]],
      ['Lixeira', '', [
        ['De onde veio cada item da Lixeira', 'Exclua uma tarefa e abra a Lixeira. A linha diz que era uma tarefa e de qual janela saiu.', 'lixeira']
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
  const item = ([titulo, passo, destino], ligado) => `<li class="nov-item"><h4>${T(titulo)}</h4><p>${T(passo)}</p>${destino && ligado ? botao(destino, titulo) : ''}</li>`;
  function grupo([nome, modulo, itens]) {
    const ligado = !modulo || App.modulos.ligado(modulo);
    return `<section class="aj-grupo"><h3 class="aj-grupo-tit">${T(nome)}</h3><ul class="aj-lista">${itens.map(i => item(i, ligado)).join('')}
      ${ligado ? '' : `<li class="nov-item"><p>${T('Ligue {nome} em Módulos para testar.', { nome: App.t(nome) })}</p>${botao('modulos', nome)}</li>`}</ul></section>`;
  }
  const versao = v => `<section class="nov-versao"><h2>${esc(App.u.parse(v.id.slice(0, 10)).toLocaleDateString(App.u.locale, { day: 'numeric', month: 'long', year: 'numeric' }))}</h2>
    ${v.grupos.map(grupo).join('')}</section>`;
  const html = () => `<p class="aj-grupo-desc nov-intro">${T('O que mudou em cada atualização e como testar.')}</p>${VERSOES.map(versao).join('')}`;

  const faixa = document.createElement('div');
  faixa.className = 'nov-aviso';
  faixa.setAttribute('role', 'status');
  faixa.hidden = true;
  document.getElementById('view').before(faixa);
  let desenhada = '';

  function conferir() {
    const mostrar = pendente() && !!App.rota && App.rota.visao === 'inicio' && !document.getElementById('contaTela');
    if (!mostrar) { faixa.hidden = true; return; }
    if (faixa.hidden && App.u.editando(document.activeElement)) return;
    if (desenhada !== App.idioma()) {
      desenhada = App.idioma();
      faixa.innerHTML = `<p>${T(ULTIMA.resumo)}</p><button type="button" class="link" data-nov-ver>${T('Ver novidades')}</button><button type="button" class="botao-icone" data-nov-fechar aria-label="${T('Fechar aviso')}" title="${T('Fechar aviso')}">${icone('x')}</button>`;
    }
    faixa.hidden = false;
  }

  function marcar() {
    if ((prefs().novidadesVista || '') < ULTIMA.id) {
      prefs().novidadesVista = ULTIMA.id;
      App.salvar();
    }
    conferir();
  }

  function abrir(id) {
    const d = App.u.tem(DESTINOS, id) && DESTINOS[id];
    if (d) { if (d.abrir) d.abrir(); else App.ir(d.rota); }
  }

  faixa.addEventListener('click', ev => {
    if (ev.target.closest('[data-nov-ver]')) App.ir('#/ajustes?secao=novidades');
    else if (ev.target.closest('[data-nov-fechar]')) {
      marcar();
      document.getElementById('view').focus({ preventScroll: true });
    }
  });

  if (App.primeiraVisita) prefs().novidadesVista = ULTIMA.id;
  App.on('rota', conferir);
  App.on('mudou', conferir);

  App.novidades = { html, marcar, conferir, abrir };
})();
