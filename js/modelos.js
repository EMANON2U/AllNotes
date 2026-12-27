(function () {
  'use strict';
  const { esc, icone, T } = App.u;

  Object.assign(App.I18N.en, {
    'Modelos': 'Templates', 'Modelo': 'Template', 'Modelos de nota': 'Note templates', 'Modelos de tarefa': 'Task templates',
    'Seus modelos': 'Your templates', 'Ver todos os modelos': 'See all templates', 'Salvar como modelo': 'Save as template',
    'Modelo salvo': 'Template saved', 'Editar modelo': 'Edit template', 'Excluir modelo': 'Delete template', 'Nome do modelo': 'Template name',
    'Editar modelo {nome}': 'Edit template {nome}', 'Excluir modelo {nome}': 'Delete template {nome}', 'Modelo “{titulo}” excluído': 'Template “{titulo}” deleted',
    'Escreva algo na nota antes de salvar como modelo.': 'Write something in the note before saving it as a template.',
    'Escreva um título antes de salvar como modelo.': 'Enter a title before saving it as a template.',
    'Este modelo é grande demais. Apague parte do texto.': 'This template is too large. Delete part of the text.',
    'Para criar o seu, abra uma nota e toque em Salvar como modelo.': 'To create your own, open a note and tap Save as template.',
    'Para criar o seu, abra uma tarefa e toque em Salvar como modelo.': 'To create your own, open a task and tap Save as template.',
    'Viagem': 'Trip', 'Reunião': 'Meeting', 'Hortifrúti': 'Fresh produce', 'Mercearia': 'Pantry', 'Limpeza': 'Cleaning',
    'Datas e lugar': 'Dates and place', 'Mala': 'Luggage', 'Documento com foto': 'Photo ID', 'Passagens': 'Tickets', 'Reserva': 'Booking',
    'Roupas': 'Clothes', 'Carregador': 'Charger', 'Remédios': 'Medicine', 'Participantes': 'Attendees', 'Pauta': 'Agenda', 'Decisões': 'Decisions',
    'Próximos passos': 'Next steps', 'Arroz e feijão': 'Rice and beans', 'Frutas e verduras': 'Fruit and vegetables', 'Leite': 'Milk', 'Pão': 'Bread',
    'Café': 'Coffee', 'Produtos de limpeza': 'Cleaning supplies', 'Separar documentos': 'Gather documents', 'Comprar passagens': 'Buy tickets',
    'Reservar hospedagem': 'Book a place to stay', 'Fazer a mala': 'Pack', 'Levar carregador e remédios': 'Bring charger and medicine',
    'Definir a pauta': 'Set the agenda', 'Confirmar horário e participantes': 'Confirm time and attendees', 'Anotar decisões': 'Write down decisions',
    'Enviar o resumo': 'Send the summary',
    'Saúde e documentos': 'Health and paperwork', 'Trabalho e estudo': 'Work and study', 'Viagem e festa': 'Trips and parties', 'Contas do mês': 'Monthly bills',
    'Faxina': 'House cleaning', 'Mudança de casa': 'Moving house', 'Receita de cozinha': 'Cooking recipe', 'Consulta médica': "Doctor's appointment",
    'Treino da semana': 'Weekly workout', 'Imposto de renda': 'Income tax', 'Plano da semana': 'Weekly plan', 'Estudar para prova': 'Study for an exam',
    'Entrevista de emprego': 'Job interview', 'Churrasco': 'Barbecue', 'Festa de aniversário': 'Birthday party', 'Aluguel ou financiamento': 'Rent or mortgage',
    'Luz': 'Electricity', 'Água': 'Water', 'Internet e celular': 'Internet and phone', 'Cartão de crédito': 'Credit card', 'Já pagas': 'Already paid',
    'Observações': 'Remarks', 'Guardar os comprovantes': 'Keep the receipts', 'Cozinha': 'Kitchen', 'Limpar o fogão': 'Clean the stove',
    'Limpar a geladeira': 'Clean the fridge', 'Banheiro': 'Bathroom', 'Lavar o box e o vaso': 'Wash the shower and toilet', 'Trocar as toalhas': 'Change the towels',
    'Quartos e sala': 'Bedrooms and living room', 'Trocar a roupa de cama': 'Change the bed linen', 'Varrer e passar pano': 'Sweep and mop',
    'Tirar o lixo': 'Take out the trash', 'Antes da mudança': 'Before the move', 'Depois da mudança': 'After the move', 'Contratar o frete': 'Hire a moving truck', 'Juntar caixas e fita': 'Get boxes and tape',
    'Pedir a troca de titularidade de luz e água': 'Transfer the electricity and water accounts', 'Agendar a internet': 'Schedule the internet setup',
    'No dia': 'On the day', 'Separar documentos e remédios': 'Set aside documents and medicine', 'Conferir os cômodos vazios': 'Check the empty rooms',
    'Atualizar o endereço nos cadastros': 'Update your address everywhere', 'Ingredientes': 'Ingredients', 'Modo de preparo': 'Method',
    'Tempo e rendimento': 'Time and servings', 'O que estou sentindo': 'What I am feeling', 'Remédios que tomo': 'Medicine I take',
    'Perguntas para o médico': 'Questions for the doctor', 'O que o médico disse': 'What the doctor said',
    'Separar a carteirinha ou o cartão do SUS': 'Get your health insurance card', 'Levar exames anteriores': 'Bring previous test results',
    'Anotar as perguntas': 'Write down your questions', 'Marcar o retorno': 'Book the follow-up', 'Cargas e observações': 'Weights and remarks',
    'Separar a roupa na véspera': 'Lay out clothes the night before', 'Aquecer': 'Warm up', 'Fazer o treino': 'Do the workout', 'Alongar': 'Stretch',
    'Informe de rendimentos': 'Income statement', 'Informe dos bancos': 'Bank statements', 'Recibos médicos': 'Medical receipts',
    'Gastos com educação': 'Education expenses', 'Recibo do ano anterior': "Last year's receipt", 'Dúvidas': 'Questions',
    'Baixar os informes de rendimentos': 'Download the income statements', 'Juntar recibos médicos e de educação': 'Gather medical and education receipts',
    'Preencher a declaração': 'Fill in the return', 'Conferir e enviar': 'Check and submit', 'Guardar o recibo de entrega': 'Keep the submission receipt',
    'Prioridades': 'Priorities', 'Pode esperar': 'Can wait', 'Segunda': 'Monday', 'Quarta': 'Wednesday', 'Sexta': 'Friday', 'Documentos': 'Documents', 'Data e matéria': 'Date and subject', 'O que cai': 'Topics covered',
    'Dúvidas para tirar': 'Questions to ask', 'Listar o que cai na prova': 'List the topics covered', 'Fazer um resumo': 'Write a summary',
    'Resolver exercícios': 'Do practice exercises', 'Tirar dúvidas': 'Ask your questions', 'Revisar na véspera': 'Review the day before',
    'Empresa e vaga': 'Company and position', 'O que contar sobre mim': 'What to say about myself', 'Perguntas que quero fazer': 'Questions I want to ask',
    'Como foi': 'How it went', 'Pesquisar a empresa': 'Research the company', 'Atualizar o currículo': 'Update your résumé',
    'Treinar as respostas': 'Practice your answers', 'Conferir endereço ou link': 'Check the address or link', 'Agradecer por mensagem': 'Send a thank-you message',
    'Quem vem': 'Who is coming', 'Comprar': 'Buy', 'Carne e linguiça': 'Meat and sausages', 'Pão de alho': 'Garlic bread',
    'Carvão e sal grosso': 'Charcoal and coarse salt', 'Bebidas e gelo': 'Drinks and ice', 'Quem leva o quê': 'Who brings what', 'Chamar o pessoal': 'Invite everyone',
    'Comprar carne e linguiça': 'Buy meat and sausages', 'Comprar carvão e sal grosso': 'Buy charcoal and coarse salt', 'Gelar as bebidas': 'Chill the drinks',
    'Dividir a conta': 'Split the bill', 'Data e lugar': 'Date and place', 'Convidados': 'Guests', 'Bolo': 'Cake', 'Salgados e doces': 'Snacks and sweets',
    'Pratos e copos': 'Plates and cups', 'Escolher data e lugar': 'Choose a date and place', 'Mandar os convites': 'Send the invitations',
    'Encomendar bolo e salgados': 'Order the cake and snacks', 'Comprar a decoração': 'Buy decorations', 'Comprar bebidas e gelo': 'Buy drinks and ice'
  });

  const PRONTOS = [
    { grupo: 'Casa', modelos: [
      { id: 'p-mercado', nome: 'Mercado',
        nota: [['Hortifrúti', ['']], ['Mercearia', ['']], ['Limpeza', ['']]],
        tarefa: ['Arroz e feijão', 'Frutas e verduras', 'Leite', 'Pão', 'Café', 'Produtos de limpeza'] },
      { id: 'p-contas', nome: 'Contas do mês',
        nota: [['A pagar', ['Aluguel ou financiamento', 'Luz', 'Água', 'Internet e celular', 'Cartão de crédito']], ['Já pagas', ['']], ['Observações', []]],
        tarefa: ['Aluguel ou financiamento', 'Luz', 'Água', 'Internet e celular', 'Cartão de crédito', 'Guardar os comprovantes'] },
      { id: 'p-faxina', nome: 'Faxina',
        nota: [['Cozinha', ['Limpar o fogão', 'Limpar a geladeira']], ['Banheiro', ['Lavar o box e o vaso', 'Trocar as toalhas']], ['Quartos e sala', ['Trocar a roupa de cama', 'Varrer e passar pano']]],
        tarefa: ['Limpar o fogão', 'Limpar a geladeira', 'Lavar o box e o vaso', 'Trocar a roupa de cama', 'Varrer e passar pano', 'Tirar o lixo'] },
      { id: 'p-mudanca', nome: 'Mudança de casa',
        nota: [['Antes da mudança', ['Contratar o frete', 'Juntar caixas e fita', 'Pedir a troca de titularidade de luz e água', 'Agendar a internet']], ['No dia', ['Separar documentos e remédios', 'Conferir os cômodos vazios']], ['Depois da mudança', ['Atualizar o endereço nos cadastros']]],
        tarefa: ['Contratar o frete', 'Juntar caixas e fita', 'Pedir a troca de titularidade de luz e água', 'Agendar a internet', 'Conferir os cômodos vazios', 'Atualizar o endereço nos cadastros'] },
      { id: 'p-receita', nome: 'Receita de cozinha', nota: [['Ingredientes', ['']], ['Modo de preparo', [], '1. '], ['Tempo e rendimento', []]] }
    ] },
    { grupo: 'Saúde e documentos', modelos: [
      { id: 'p-consulta', nome: 'Consulta médica',
        nota: [['O que estou sentindo', []], ['Remédios que tomo', [], '- '], ['Perguntas para o médico', ['']], ['O que o médico disse', []]],
        tarefa: ['Separar a carteirinha ou o cartão do SUS', 'Levar exames anteriores', 'Anotar as perguntas', 'Marcar o retorno'] },
      { id: 'p-treino', nome: 'Treino da semana',
        nota: [['Segunda', ['']], ['Quarta', ['']], ['Sexta', ['']], ['Cargas e observações', []]],
        tarefa: ['Separar a roupa na véspera', 'Aquecer', 'Fazer o treino', 'Alongar'] },
      { id: 'p-imposto', nome: 'Imposto de renda',
        nota: [['Documentos', ['Informe de rendimentos', 'Informe dos bancos', 'Recibos médicos', 'Gastos com educação', 'Recibo do ano anterior']], ['Dúvidas', []]],
        tarefa: ['Baixar os informes de rendimentos', 'Juntar recibos médicos e de educação', 'Preencher a declaração', 'Conferir e enviar', 'Guardar o recibo de entrega'] }
    ] },
    { grupo: 'Trabalho e estudo', modelos: [
      { id: 'p-reuniao', nome: 'Reunião',
        nota: [['Participantes', []], ['Pauta', []], ['Decisões', []], ['Próximos passos', ['']]],
        tarefa: ['Definir a pauta', 'Confirmar horário e participantes', 'Anotar decisões', 'Enviar o resumo'] },
      { id: 'p-semana', nome: 'Plano da semana', nota: [['Prioridades', ['']], ['Compromissos', [], '- '], ['Pode esperar', ['']]] },
      { id: 'p-prova', nome: 'Estudar para prova',
        nota: [['Data e matéria', []], ['O que cai', ['']], ['Dúvidas para tirar', ['']], ['Resumo', []]],
        tarefa: ['Listar o que cai na prova', 'Fazer um resumo', 'Resolver exercícios', 'Tirar dúvidas', 'Revisar na véspera'] },
      { id: 'p-entrevista', nome: 'Entrevista de emprego',
        nota: [['Empresa e vaga', []], ['O que contar sobre mim', [], '- '], ['Perguntas que quero fazer', ['']], ['Como foi', []]],
        tarefa: ['Pesquisar a empresa', 'Atualizar o currículo', 'Treinar as respostas', 'Conferir endereço ou link', 'Agradecer por mensagem'] }
    ] },
    { grupo: 'Viagem e festa', modelos: [
      { id: 'p-viagem', nome: 'Viagem',
        nota: [['Datas e lugar', []], ['Documentos', ['Documento com foto', 'Passagens', 'Reserva']], ['Mala', ['Roupas', 'Carregador', 'Remédios']]],
        tarefa: ['Separar documentos', 'Comprar passagens', 'Reservar hospedagem', 'Fazer a mala', 'Levar carregador e remédios'] },
      { id: 'p-churrasco', nome: 'Churrasco',
        nota: [['Quem vem', ['']], ['Comprar', ['Carne e linguiça', 'Pão de alho', 'Carvão e sal grosso', 'Bebidas e gelo']], ['Quem leva o quê', [], '- ']],
        tarefa: ['Chamar o pessoal', 'Comprar carne e linguiça', 'Comprar carvão e sal grosso', 'Gelar as bebidas', 'Dividir a conta'] },
      { id: 'p-aniversario', nome: 'Festa de aniversário',
        nota: [['Data e lugar', []], ['Convidados', ['']], ['Comprar', ['Bolo', 'Salgados e doces', 'Bebidas e gelo', 'Pratos e copos']]],
        tarefa: ['Escolher data e lugar', 'Mandar os convites', 'Encomendar bolo e salgados', 'Comprar a decoração', 'Comprar bebidas e gelo'] }
    ] }
  ];
  const textoPronto = secoes => secoes.map(([titulo, itens, inicio = '']) => [`## ${App.t(titulo)}`, ...(itens.length ? itens.map(i => `- [ ] ${i && App.t(i)}`) : [inicio])].join('\n')).join('\n\n');
  const pronto = (p, tipo) => (tipo === 'nota'
    ? { id: p.id, titulo: App.t(p.nome), texto: textoPronto(p.nota), modelo: { tipo } }
    : { id: p.id, titulo: App.t(p.nome), texto: '', modelo: { tipo, subtarefas: p.tarefa.map(s => App.t(s)), categoria: '', subcategoria: '', prioridade: 'nenhuma' } });

  const meus = tipo => App.ativos(App.estado.notas).filter(n => n.modelo && n.modelo.tipo === tipo).sort((a, b) => App.u.alfa(a.titulo, b.titulo));
  const grupos = tipo => PRONTOS.map(g => ({ nome: g.grupo, modelos: g.modelos.filter(p => p[tipo]).map(p => pronto(p, tipo)) }));
  const prontos = tipo => grupos(tipo).flatMap(g => g.modelos);
  const pegar = (tipo, id) => meus(tipo).find(m => m.id === id) || prontos(tipo).find(m => m.id === id) || null;
  const nomeDe = m => m.titulo || App.t('Sem título');
  const cabe = dados => new TextEncoder().encode(JSON.stringify(dados)).length <= App.u.NOTA_MAX;

  function salvar(dados, id) {
    const limpos = { titulo: dados.titulo.trim().slice(0, 200), texto: dados.texto, modelo: App.u.modeloLimpo(dados.modelo) };
    if (!cabe(limpos)) { App.toast(App.t('Este modelo é grande demais. Apague parte do texto.')); return null; }
    return id ? App.notas.atualizar(id, limpos) : App.notas.criar(limpos);
  }

  function deNota(id) {
    const n = id && App.estado.notas.find(x => x.id === id);
    if (!n || (!n.titulo && !n.texto.trim())) { App.toast(App.t('Escreva algo na nota antes de salvar como modelo.')); return; }
    if (salvar({ titulo: n.titulo || App.t('Sem título'), texto: n.texto, modelo: { tipo: 'nota' } })) App.toast(App.t('Modelo salvo'));
  }

  function novaNota(id, pastaId) {
    const m = pegar('nota', id);
    if (!m) return;
    const n = App.notas.criar({ titulo: m.titulo, texto: m.texto, pastaId });
    App.ir(App.u.rotaNota(n.id));
  }

  function editarTarefa(m, depois) {
    const nomeCampo = (nome, ph, v) => `<div class="grupo"><label class="campo pilha"><textarea name="${nome}" placeholder="${T(ph)}" aria-label="${T(ph)}">${esc(v)}</textarea></label></div>`;
    App.folha({
      titulo: App.t('Editar modelo'), classe: 'folha-edicao',
      html: `<div class="grupo"><label class="campo pilha"><input name="nome" required maxlength="200" autocomplete="off" placeholder="${T('Nome do modelo')}" aria-label="${T('Nome do modelo')}" value="${esc(m.titulo)}"></label></div>
        <div><p class="ghead">${T('Subtarefas')}</p>${nomeCampo('subtarefas', 'Uma por linha', m.modelo.subtarefas.join('\n'))}</div>
        <div><p class="ghead">${T('Notas')}</p>${nomeCampo('notas', 'Notas', m.texto)}</div>`,
      aoMontar(dlg, f) {
        const validar = () => f.nome.setCustomValidity(f.nome.value.trim() ? '' : App.t('Escreva um nome.'));
        f.nome.addEventListener('input', validar);
        validar();
      },
      aoSalvar(f) {
        const ok = salvar({ titulo: f.nome.value, texto: f.notas.value.trim(), modelo: { ...m.modelo, subtarefas: f.subtarefas.value.split('\n').map(s => s.trim()).filter(Boolean) } }, m.id);
        if (!ok) return false;
        App.toast(App.t('Alterações salvas'));
        depois();
      }
    });
  }

  let redesenharAberta = null;
  App.on('mudou', () => { if (redesenharAberta) redesenharAberta(); });

  function abrir(tipo, usar, aoSair) {
    const linha = (m, meu) => {
      const id = esc(m.id), nome = nomeDe(m);
      return `<li class="mo-linha" data-id="${id}"><button type="button" class="mo-usar" data-mo="usar" data-foco="mo:${id}">${esc(nome)}</button>${meu ? `
        <button type="button" class="mo-acao" data-mo="editar" aria-label="${T('Editar modelo {nome}', { nome })}" title="${T('Editar modelo')}">${icone('lapis')}</button>
        <button type="button" class="mo-acao perigo" data-mo="excluir" aria-label="${T('Excluir modelo {nome}', { nome })}" title="${T('Excluir modelo')}">${icone('lixeira')}</button>` : ''}</li>`;
    };
    const corpo = () => {
      const proprios = meus(tipo);
      return `<div><p class="ghead">${T('Seus modelos')}</p>${proprios.length ? `<ul class="grupo mo-lista">${proprios.map(m => linha(m, true)).join('')}</ul>`
        : `<p class="mo-dica">${T(tipo === 'nota' ? 'Para criar o seu, abra uma nota e toque em Salvar como modelo.' : 'Para criar o seu, abra uma tarefa e toque em Salvar como modelo.')}</p>`}</div>
        ${grupos(tipo).map(g => `<div><p class="ghead">${T(g.nome)}</p><ul class="grupo mo-lista">${g.modelos.map(m => linha(m, false)).join('')}</ul></div>`).join('')}`;
    };
    App.folha({
      titulo: App.t(tipo === 'nota' ? 'Modelos de nota' : 'Modelos de tarefa'), salvar: null, classe: 'folha-edicao folha-modelos', html: corpo(),
      aoMontar(dlg) {
        const desenhar = () => { dlg.corpo.innerHTML = corpo(); };
        redesenharAberta = desenhar;
        dlg.corpo.addEventListener('click', ev => {
          const b = ev.target.closest('[data-mo]');
          if (!b) return;
          const { id } = b.closest('[data-id]').dataset, m = pegar(tipo, id);
          if (!m) return desenhar();
          if (b.dataset.mo === 'usar') { dlg.close(); usar(id); }
          else if (b.dataset.mo === 'excluir') {
            App.notas.excluir(id);
            desenhar();
            const prox = dlg.corpo.querySelector('.mo-usar');
            if (prox) prox.focus({ preventScroll: true });
          } else if (tipo === 'nota') { dlg.close(); App.ir(App.u.rotaNota(id)); }
          else editarTarefa(m, desenhar);
        });
      },
      aoFechar() { redesenharAberta = null; if (aoSair) aoSair(); }
    });
  }

  const miolo = () => `<span class="mo-rotulo">${T('Modelos')}</span>${fichas()}`;
  const fileira = () => `<div class="mo-fileira" data-so="tarefa" role="group" aria-label="${T('Modelos')}">${miolo()}</div>`;
  const FICHAS = 4, FICHAS_MINHAS = 3;
  const PRIMEIRAS = ['p-mercado', 'p-viagem', 'p-reuniao', 'p-contas'];
  const naFileira = () => {
    const proprias = meus('tarefa').slice(0, FICHAS_MINHAS), todas = prontos('tarefa');
    return [...proprias, ...PRIMEIRAS.slice(0, FICHAS - proprias.length).map(id => todas.find(m => m.id === id))];
  };
  const fichas = () => naFileira().map(m => `<button type="button" class="pilula" data-modelo="${esc(m.id)}">${esc(nomeDe(m))}</button>`).join('')
    + `<button type="button" class="link" data-modelos-gerir>${T('Ver todos os modelos')}</button>`;

  function ligarTarefa(dlg, f, mostrar) {
    const caixa = dlg.querySelector('.mo-fileira');
    if (!caixa) return;
    const posto = {};
    const por = (campo, valor, vazio = '') => {
      if (campo.value !== vazio && campo.value !== posto[campo.name]) return false;
      campo.value = valor || vazio;
      posto[campo.name] = campo.value;
      return true;
    };
    const aplicar = id => {
      const m = pegar('tarefa', id);
      if (!m) return;
      const x = m.modelo, lista = x.subtarefas.join('\n');
      por(f.titulo, m.titulo);
      if (!por(f.subtarefas, lista)) {
        const ja = f.subtarefas.value.split('\n').map(s => s.trim());
        f.subtarefas.value = [f.subtarefas.value.trimEnd(), ...x.subtarefas.filter(s => !ja.includes(s))].join('\n');
      }
      por(f.notas, m.texto);
      por(f.categoria, [...f.categoria.options].some(o => o.value === x.categoria) ? x.categoria : '');
      por(f.subcategoria, x.subcategoria);
      por(f.prioridade, x.prioridade, 'nenhuma');
      mostrar('subtarefas', !!f.subtarefas.value, false);
      mostrar('notas', !!f.notas.value, false);
      mostrar('lista', !!f.categoria.value, false);
      mostrar('subcategoria', !!f.subcategoria.value, false);
      mostrar('prioridade', f.prioridade.value !== 'nenhuma', false);
      f.categoria.dispatchEvent(new Event('change', { bubbles: true }));
      f.titulo.dispatchEvent(new Event('input', { bubbles: true }));
    };
    caixa.addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.modelo) aplicar(b.dataset.modelo);
      else abrir('tarefa', aplicar, () => { caixa.innerHTML = miolo(); });
    });
  }

  function deTarefa(f) {
    const titulo = f.titulo.value.trim();
    if (!titulo) { App.toast(App.t('Escreva um título antes de salvar como modelo.')); f.titulo.focus(); return; }
    const categoria = f.categoria.value === '__nova' ? f.novaLista.value.trim() : f.categoria.value;
    const modelo = { tipo: 'tarefa', subtarefas: f.subtarefas.value.split('\n').map(s => s.trim()).filter(Boolean), categoria, subcategoria: f.subcategoria.value.trim(), prioridade: f.prioridade.value };
    if (salvar({ titulo, texto: f.notas.value.trim(), modelo })) App.toast(App.t('Modelo salvo'));
  }

  App.modelos = { abrir, deNota, deTarefa, novaNota, fileira, ligarTarefa };
})();
