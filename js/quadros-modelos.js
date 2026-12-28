(function () {
  'use strict';
  const { esc, T } = App.u;
  const A = App.quadros, G = App.quadrosGeo, Q = App.u.QUADRO;

  Object.assign(App.I18N.en, {
    'Começar com': 'Start with', 'Em branco': 'Blank', 'Mapa mental': 'Mind map', 'Fluxo de projeto': 'Project flow', 'Prós e contras': 'Pros and cons', 'Trazer um arquivo .canvas do Obsidian': 'Bring a .canvas file from Obsidian',
    '# Escreva o tema aqui': '# Write the topic here', '**O que é**': '**What it is**', '**Por que fazer**': '**Why do it**', '**Quem participa**': '**Who takes part**', '**Quando**': '**When**', '**Quanto custa**': '**What it costs**', '**Próximo passo**': '**Next step**',
    '# Pedido\nO que foi combinado e com quem.': '# Request\nWhat was agreed and with whom.', '**Levantar o que falta**\n- [ ] Materiais\n- [ ] Informações\n- [ ] Prazo': '**Find out what is missing**\n- [ ] Materials\n- [ ] Information\n- [ ] Deadline', '**Fazer**\n- [ ] Primeira versão': '**Make it**\n- [ ] First version',
    '**Revisar**\nQuem confere e o que precisa estar certo.': '**Review**\nWho checks it and what has to be right.', '**Entregar**\n- [ ] Enviar\n- [ ] Guardar os arquivos': '**Deliver**\n- [ ] Send\n- [ ] Store the files', 'aprovado': 'approved', 'ajustar': 'adjust',
    'Pode ficar para depois': 'Can wait until later', '# O que estou decidindo?': '# What am I deciding?', 'Prós': 'Pros', 'Contras': 'Cons', 'O que ganho com isso': 'What I gain from it', 'O que melhora daqui a um ano': 'What gets better a year from now',
    'O que perco ou gasto': 'What I lose or spend', 'O que pode dar errado': 'What could go wrong', '**Decisão**\nEscreva aqui e coloque a data.': '**Decision**\nWrite it here and add the date.'
  });

  const texto = (txt, x, y, w, h, cor = '') => ({ t: 'texto', texto: App.t(txt), x, y, w, h, cor });
  const grupo = (nome, x, y, w, h, cor = '') => ({ t: 'grupo', texto: nome, x, y, w, h, cor });
  const diaDaSemana = i => { const n = App.u.parse('2026-01-04'); n.setDate(n.getDate() + i); const s = n.toLocaleDateString(App.u.locale, { weekday: 'long' }); return s[0].toUpperCase() + s.slice(1); };

  const MODELOS = [
    { id: 'mental', nome: 'Mapa mental', montar: () => ({
      cards: [texto('# Escreva o tema aqui', 340, 180, 260, 64, 'green'), texto('**O que é**', 0, 0, 220, 64), texto('**Por que fazer**', 0, 180, 220, 64), texto('**Quem participa**', 0, 360, 220, 64),
        texto('**Quando**', 720, 0, 220, 64), texto('**Quanto custa**', 720, 180, 220, 64), texto('**Próximo passo**', 720, 360, 220, 64, 'yellow')],
      setas: [1, 2, 3].map(i => ({ de: 0, para: i, ladoDe: 'esquerda', ladoPara: 'direita', pontas: 'nenhuma' })).concat([4, 5, 6].map(i => ({ de: 0, para: i, ladoDe: 'direita', ladoPara: 'esquerda', pontas: 'nenhuma' }))) }) },
    { id: 'fluxo', nome: 'Fluxo de projeto', montar: () => ({
      cards: [texto('# Pedido\nO que foi combinado e com quem.', 0, 20, 240, 120, 'green'), texto('**Levantar o que falta**\n- [ ] Materiais\n- [ ] Informações\n- [ ] Prazo', 340, 20, 240, 120), texto('**Fazer**\n- [ ] Primeira versão', 680, 20, 240, 120),
        texto('**Revisar**\nQuem confere e o que precisa estar certo.', 680, 260, 240, 120, 'yellow'), texto('**Entregar**\n- [ ] Enviar\n- [ ] Guardar os arquivos', 1060, 260, 240, 120, 'blue')],
      setas: [{ de: 0, para: 1 }, { de: 1, para: 2 }, { de: 2, para: 3 }, { de: 3, para: 2, ladoDe: 'direita', ladoPara: 'direita', rotulo: App.t('ajustar'), traco: 'tracejado' }, { de: 3, para: 4, rotulo: App.t('aprovado') }] }) },
    { id: 'semana', nome: 'Semana', montar: () => ({
      cards: [...Array.from({ length: 7 }, (_, i) => grupo(diaDaSemana((App.u.inicioSemana() + i) % 7), i * 288, 0, 264, 336)), grupo(App.t('Pode ficar para depois'), 0, 360, 1992, 216, 'gray')], setas: [] }) },
    { id: 'pros', nome: 'Prós e contras', montar: () => ({
      cards: [texto('# O que estou decidindo?', 180, 0, 312, 64), grupo(App.t('Prós'), 0, 120, 320, 260, 'green'), grupo(App.t('Contras'), 352, 120, 320, 260, 'red'), texto('O que ganho com isso', 24, 168, 272, 64), texto('O que melhora daqui a um ano', 24, 256, 272, 64),
        texto('O que perco ou gasto', 376, 168, 272, 64), texto('O que pode dar errado', 376, 256, 272, 64), texto('**Decisão**\nEscreva aqui e coloque a data.', 180, 440, 312, 88, 'yellow')],
      setas: [] }) }
  ];

  function previa(m) {
    const { cards, setas } = m.montar();
    return G.miniatura(cards.map((c, i) => ({ ...c, id: i })), setas);
  }
  function criar(nome, idModelo) {
    const m = MODELOS.find(x => x.id === idModelo), q = A.criar({ nome: nome || (m ? App.t(m.nome) : '') });
    if (m) { const { cards, setas } = m.montar(); A.criarConjunto(q.id, cards, setas); }
    App.salvarAgora();
    App.ir('#/quadros/' + encodeURIComponent(q.id));
  }
  function novo() {
    const opcao = (id, nome, desenho) => `<label class="qd-modelo"><input type="radio" name="modelo" value="${id}"${id ? '' : ' checked'}><span class="qd-mapa" aria-hidden="true">${desenho}</span><span class="qd-modelo-nome">${T(nome)}</span></label>`;
    App.folha({
      titulo: App.t('Novo quadro'), salvar: App.t('Criar'), classe: 'folha-edicao qd-novo',
      html: `<div class="grupo"><label class="campo"><span>${T('Nome')}</span><input type="text" name="valor" maxlength="${Q.NOME_MAX}" autocomplete="off"></label></div>
        <fieldset class="qd-modelos"><legend class="ghead">${T('Começar com')}</legend>${opcao('', 'Em branco', '')}${MODELOS.map(m => opcao(m.id, m.nome, previa(m))).join('')}</fieldset>
        <button type="button" class="link" data-qd-canvas>${T('Trazer um arquivo .canvas do Obsidian')}</button>`,
      aoMontar(dlg, f) {
        const campo = f.elements.valor, escolhido = () => f.elements.modelo.value;
        const validar = () => { const m = MODELOS.find(x => x.id === escolhido()); campo.placeholder = m ? App.t(m.nome) : ''; campo.setCustomValidity(m || campo.value.trim() ? '' : App.t('Escreva um nome.')); };
        f.addEventListener('input', validar);
        validar();
        dlg.querySelector('[data-qd-canvas]').addEventListener('click', () => { App.quadrosCanvas.escolher(); dlg.close(); });
        if (!App.u.movel()) campo.focus();
      },
      aoSalvar(f) { criar(f.elements.valor.value.trim(), f.elements.modelo.value); }
    });
  }

  App.quadrosModelos = { lista: () => MODELOS.map(({ id, nome }) => ({ id, nome: App.t(nome) })), criar, novo };
})();
