(function () {
  'use strict';
  const { esc, T } = App.u;
  const movel = App.u.movel;

  Object.assign(App.I18N.en, {
    'Passo {n} de {total}': 'Step {n} of {total}', 'Este botão abre a lista do que dá para criar.': 'This button opens the list of what you can create.', 'Pular': 'Skip', 'Voltar': 'Back', 'Começar': 'Start',
    'Boas-vindas ao AllNotes': 'Welcome to AllNotes', 'Três ajustes rápidos e um passeio pelas telas. Dá para pular e mudar tudo depois.': 'Three quick settings and a walk through the screens. You can skip and change everything later.',
    'Tema e idioma': 'Theme and language', 'Português': 'Portuguese', 'Inglês': 'English',
    'Lembretes': 'Reminders', 'O horário padrão vale para lembretes que você criar sem escolher a hora.': 'The default time applies to reminders you create without picking one.',
    'Os avisos mostram o lembrete mesmo com o AllNotes em outra aba.': 'Notifications show the reminder even when AllNotes is in another tab.',
    'Avisos ativados.': 'Notifications are on.', 'Avisos bloqueados. Libere nas permissões do site no navegador.': 'Notifications are blocked. Allow them in the site permissions of your browser.',
    'O que você quer usar?': 'What do you want to use?', 'Tarefas ficam sempre ligadas. Desligar um item só o tira das telas: nada é apagado.': 'Tasks are always on. Turning an item off only removes it from the screens: nothing is deleted.',
    'Mês e dia, com compromissos com hora e a ligação com o Google Calendar.': 'Month and day views, timed appointments and the Google Calendar link.',
    'Anote o que gastou, veja o total do mês e separe por categoria.': 'Log what you spent, see the month total and split it by category.',
    'Junte tarefas num projeto e acompanhe quanto falta.': 'Group tasks into a project and follow what is left.',
    'Textos em pastas e uma nota rápida no Início.': 'Text notes in folders and a quick note on Home.',
    'Notas cifradas com uma senha só sua.': 'Notes encrypted with a password only you know.',
    'O menu': 'The menu', 'Por aqui você troca de tela.': 'Switch screens from here.',
    'Criar': 'Create', 'Este botão cria uma tarefa. Em Notas e Projetos, cria uma nota ou um projeto.': 'This button creates a task. In Notes and Projects, it creates a note or a project.',
    'Mudou de ideia?': 'Changed your mind?', 'Tema, idioma e módulos ficam em Ajustes. No celular, toque em Mais.': 'Theme, language and modules live in Settings. On a phone, tap More.',
    'Tema, idioma e módulos ficam em Ajustes.': 'Theme, language and modules live in Settings.',
    'Ver o tour de novo': 'Show the tour again'
  });

  const FRASES = {
    calendario: ['Calendário', 'Mês e dia, com compromissos com hora e a ligação com o Google Calendar.'],
    gastos: ['Gastos', 'Anote o que gastou, veja o total do mês e separe por categoria.'],
    projetos: ['Projetos', 'Junte tarefas num projeto e acompanhe quanto falta.'],
    notas: ['Notas', 'Textos em pastas e uma nota rápida no Início.'],
    quadros: ['Quadros', 'Espalhe notas, tarefas e textos num espaço livre e ligue um no outro com setas.'],
    habitos: ['Hábitos', 'Marque o que quer repetir e veja quantos dias seguidos fez.'],
    vault: ['Vault', 'Notas cifradas com uma senha só sua.']
  };
  const TEMAS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  const IDIOMAS = [['auto', 'Automático'], ['pt', 'Português'], ['en', 'Inglês']];
  let dlg = null, n = 0, espera = 0, tentativas = 0, volta = '';

  const prefs = () => App.estado.prefs;
  const visto = () => prefs().tourVisto === true;
  const marcar = () => { if (visto()) return; prefs().tourVisto = true; App.novidades.marcar(); App.salvar(); };

  const segmento = (nome, rotulo, ops, valor) => `<div class="aj-seg" role="radiogroup" aria-label="${T(rotulo)}">${ops.map(([v, r]) => `<label class="aj-seg-op"><input type="radio" name="${nome}" value="${v}"${valor === v ? ' checked' : ''}><span>${T(r)}</span></label>`).join('')}</div>`;

  function avisos() {
    if (typeof Notification === 'undefined') return '';
    if (Notification.permission === 'granted') return `<p class="tour-nota">${T('Avisos ativados.')}</p>`;
    if (Notification.permission === 'denied') return `<p class="tour-nota">${T('Avisos bloqueados. Libere nas permissões do site no navegador.')}</p>`;
    return `<button type="button" class="botao" data-avisar>${T('Ativar avisos')}</button><p class="tour-nota">${T('Os avisos mostram o lembrete mesmo com o AllNotes em outra aba.')}</p>`;
  }

  const TELAS = [
    { titulo: 'Boas-vindas ao AllNotes', html: () => `<p>${T('Três ajustes rápidos e um passeio pelas telas. Dá para pular e mudar tudo depois.')}</p>
` },
    { titulo: 'Tema e idioma', html: () => `<div class="tour-campo"><span>${T('Tema')}</span>${segmento('tour-tema', 'Tema', TEMAS, prefs().tema)}</div>
      <div class="tour-campo"><span>${T('Idioma')}</span>${segmento('tour-idioma', 'Idioma', IDIOMAS, prefs().idioma)}</div>` },
    { titulo: 'Lembretes', html: () => `<label class="tour-campo tour-linha"><span>${T('Horário padrão')}</span><input type="time" data-hora value="${esc(prefs().horaPadrao)}"></label>
      <p class="tour-nota">${T('O horário padrão vale para lembretes que você criar sem escolher a hora.')}</p>${avisos()}` },
    { titulo: 'O que você quer usar?', html: () => `<p>${T('Tarefas ficam sempre ligadas. Desligar um item só o tira das telas: nada é apagado.')}</p>
      <ul class="tour-modulos">${App.modulos.lista.map(id => `<li><label><span><strong>${T(FRASES[id][0])}</strong><small>${T(FRASES[id][1])}</small></span><input type="checkbox" class="chave" data-modulo="${id}"${App.modulos.ligado(id) ? ' checked' : ''}></label></li>`).join('')}</ul>` },
    { titulo: 'O menu', alvo: () => (movel() ? '#abas' : '#rail'), html: () => `<p>${T('Por aqui você troca de tela.')}</p>` },
    { titulo: 'Criar', alvo: () => (movel() ? '#btnFab' : '#rail [data-nova-item]'), html: () => `<p>${T(movel() ? 'Este botão cria uma tarefa. Em Notas e Projetos, cria uma nota ou um projeto.' : 'Este botão abre a lista do que dá para criar.')}</p>` },
    { titulo: 'Mudou de ideia?', alvo: () => (movel() ? '#abas [data-aba-mais]' : '#rail a[data-chave="ajustes"]'),
      html: () => `<p>${T(movel() ? 'Tema, idioma e módulos ficam em Ajustes. No celular, toque em Mais.' : 'Tema, idioma e módulos ficam em Ajustes.')}</p>` }
  ];

  const medir = sel => {
    const el = document.querySelector(sel);
    if (!el) return null;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = el.getBoundingClientRect();
    return r.width && r.height && r.top < window.innerHeight && r.bottom > 0 ? r : null;
  };

  function posicionar() {
    if (!dlg) return;
    const passo = TELAS[n], foco = dlg.querySelector('.tour-foco'), caixa = dlg.querySelector('.tour-caixa');
    const r = passo.alvo ? medir(passo.alvo()) : null;
    dlg.classList.toggle('focando', !!r);
    foco.hidden = !r;
    caixa.style.left = caixa.style.top = '';
    if (!r) return;
    const W = document.documentElement.clientWidth, H = window.innerHeight, folga = 6, vao = 16;
    const x = Math.max(2, r.left - folga), y = Math.max(2, r.top - folga);
    Object.assign(foco.style, { left: x + 'px', top: y + 'px', width: Math.min(W - 2, r.right + folga) - x + 'px', height: Math.min(H - 2, r.bottom + folga) - y + 'px' });
    const w = caixa.offsetWidth, h = caixa.offsetHeight;
    const lado = W - r.right >= w + vao * 2;
    let left = lado ? r.right + vao + folga : r.left + r.width / 2 - w / 2;
    let top = lado ? r.top + r.height / 2 - h / 2 : (r.top >= h + vao * 2 ? r.top - h - vao - folga : r.bottom + vao + folga);
    left = Math.min(Math.max(vao, left), W - w - vao);
    top = Math.min(Math.max(vao, top), H - h - vao);
    caixa.style.left = left + 'px';
    caixa.style.top = top + 'px';
  }

  function desenhar() {
    const passo = TELAS[n], fim = n === TELAS.length - 1;
    dlg.querySelector('.tour-passo').textContent = App.t('Passo {n} de {total}', { n: n + 1, total: TELAS.length });
    dlg.querySelector('h2').textContent = App.t(passo.titulo);
    dlg.querySelector('.tour-corpo').innerHTML = passo.html();
    dlg.querySelector('[data-pular]').textContent = App.t('Pular');
    dlg.querySelector('[data-pular]').hidden = fim;
    dlg.querySelector('[data-voltar]').innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 4.5-5.5 5.5 5.5 5.5"/></svg>`;
    dlg.querySelector('[data-voltar]').setAttribute('aria-label', App.t('Voltar'));
    dlg.querySelector('[data-voltar]').title = App.t('Voltar');
    dlg.querySelector('[data-voltar]').hidden = n === 0;
    dlg.querySelector('[type=submit]').textContent = App.t(fim ? 'Começar' : 'Continuar');
    posicionar();
  }

  function guardarCampos() {
    const hora = dlg.querySelector('[data-hora]');
    if (hora && App.u.horaOk(hora.value) && hora.value !== prefs().horaPadrao) { prefs().horaPadrao = hora.value; App.salvar(); }
  }

  function ir(i) {
    guardarCampos();
    n = i;
    if (TELAS[n].alvo) { App.ir('#/inicio'); window.scrollTo(0, 0); }
    desenhar();
    requestAnimationFrame(posicionar);
    dlg.querySelector('h2').focus({ preventScroll: true });
  }

  function fechar() {
    if (!dlg) return;
    guardarCampos();
    marcar();
    window.removeEventListener('resize', posicionar);
    const d = dlg;
    dlg = null;
    d.close();
    d.remove();
    if (location.hash !== volta || (App.rota && App.rota.visao === 'ajustes')) App.ir(volta || '#/inicio');
  }

  function abrir() {
    if (dlg) return;
    n = 0;
    volta = location.hash;
    dlg = document.createElement('dialog');
    dlg.className = 'tour';
    dlg.setAttribute('aria-labelledby', 'tourTitulo');
    dlg.innerHTML = `<div class="tour-foco" aria-hidden="true" hidden></div><form class="tour-caixa" novalidate>
      <p class="tour-passo" aria-live="polite"></p><h2 id="tourTitulo" tabindex="-1"></h2><div class="tour-corpo"></div>
      <div class="tour-pe"><button type="button" class="link" data-pular></button><button type="button" class="botao" data-voltar></button><button type="submit" class="botao tour-seguir"></button></div></form>`;
    dlg.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
    dlg.addEventListener('close', () => { if (dlg) fechar(); });
    dlg.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      if (n === TELAS.length - 1) fechar(); else ir(n + 1);
    });
    dlg.addEventListener('click', async e => {
      if (e.target.closest('[data-pular]')) return fechar();
      if (e.target.closest('[data-voltar]')) return ir(n - 1);
      if (e.target.closest('[data-avisar]')) {
        prefs().avisosPerguntado = true;
        App.salvar();
        try { await Notification.requestPermission(); } catch (err) {}
        if (dlg) desenhar();
      }
    });
    dlg.addEventListener('change', e => {
      const t = e.target;
      if (t.matches('input[name="tour-tema"]')) { prefs().tema = t.value; App.salvar(); }
      else if (t.matches('input[name="tour-idioma"]')) {
        guardarCampos();
        prefs().idioma = t.value;
        App.salvar();
        App.salvarAgora();
        desenhar();
        dlg.querySelector(`input[name="tour-idioma"][value="${t.value}"]`).focus();
      } else if (t.matches('[data-modulo]')) App.modulos.definir(t.dataset.modulo, t.checked);
    });
    document.body.append(dlg);
    dlg.showModal();
    window.addEventListener('resize', posicionar);
    desenhar();
    dlg.querySelector('h2').focus({ preventScroll: true });
  }

  function talvez() {
    clearTimeout(espera);
    if (dlg || visto()) return;
    const digitando = document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable="true"]');
    const livre = App.sync.situacao() === 'sincronizado' && !digitando && !document.getElementById('contaTela') && !document.querySelector('dialog[open]') && document.getElementById('view').childElementCount;
    if (livre) { tentativas = 0; abrir(); return; }
    if (tentativas++ < 200) espera = setTimeout(talvez, 300);
  }

  App.tour = { abrir, talvez };
})();
