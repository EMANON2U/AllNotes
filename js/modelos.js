(function () {
  'use strict';
  const { esc, icone, T } = App.u;

  Object.assign(App.I18N.en, {
    'Modelos': 'Templates', 'Modelo': 'Template', 'Modelos de nota': 'Note templates', 'Modelos de tarefa': 'Task templates',
    'Seus modelos': 'Your templates', 'Prontos': 'Built-in', 'Gerenciar': 'Manage', 'Salvar como modelo': 'Save as template',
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
    'Enviar o resumo': 'Send the summary'
  });

  const PRONTOS = [
    { id: 'p-mercado', nome: 'Mercado',
      nota: [['Hortifrúti', ['']], ['Mercearia', ['']], ['Limpeza', ['']]],
      tarefa: ['Arroz e feijão', 'Frutas e verduras', 'Leite', 'Pão', 'Café', 'Produtos de limpeza'] },
    { id: 'p-viagem', nome: 'Viagem',
      nota: [['Datas e lugar', []], ['Documentos', ['Documento com foto', 'Passagens', 'Reserva']], ['Mala', ['Roupas', 'Carregador', 'Remédios']]],
      tarefa: ['Separar documentos', 'Comprar passagens', 'Reservar hospedagem', 'Fazer a mala', 'Levar carregador e remédios'] },
    { id: 'p-reuniao', nome: 'Reunião',
      nota: [['Participantes', []], ['Pauta', []], ['Decisões', []], ['Próximos passos', ['']]],
      tarefa: ['Definir a pauta', 'Confirmar horário e participantes', 'Anotar decisões', 'Enviar o resumo'] }
  ];
  const textoPronto = secoes => secoes.map(([titulo, itens]) => [`## ${App.t(titulo)}`, ...(itens.length ? itens.map(i => `- [ ] ${i && App.t(i)}`) : [''])].join('\n')).join('\n\n');
  const pronto = (p, tipo) => (tipo === 'nota'
    ? { id: p.id, titulo: App.t(p.nome), texto: textoPronto(p.nota), modelo: { tipo } }
    : { id: p.id, titulo: App.t(p.nome), texto: '', modelo: { tipo, subtarefas: p.tarefa.map(s => App.t(s)), categoria: '', subcategoria: '', prioridade: 'nenhuma' } });

  const meus = tipo => App.ativos(App.estado.notas).filter(n => n.modelo && n.modelo.tipo === tipo).sort((a, b) => App.u.alfa(a.titulo, b.titulo));
  const prontos = tipo => PRONTOS.map(p => pronto(p, tipo));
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
        <div><p class="ghead">${T('Prontos')}</p><ul class="grupo mo-lista">${prontos(tipo).map(m => linha(m, false)).join('')}</ul></div>`;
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
  const fichas = () => [...meus('tarefa'), ...prontos('tarefa')].map(m => `<button type="button" class="pilula" data-modelo="${esc(m.id)}">${esc(nomeDe(m))}</button>`).join('')
    + `<button type="button" class="link" data-modelos-gerir>${T('Gerenciar')}</button>`;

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
