/* Ajustes: página com menu de seções, aparência livre, categorias, seletor de ícone e cor livre. Carrega antes de app.js. */
(function () {
  'use strict';
  const { esc, icone, hoje, T } = App.u;

  Object.assign(App.I18N.en, {
    'Notas do Vault': 'Vault notes',
    '{n} notas do Vault daqui serão removidas e o arquivo não as tem. Só voltam por “Restaurar cópia”, que guarda uma posição neste navegador.': '{n} Vault notes here will be removed and the file does not have them. They only come back through “Restore copy”, which keeps one slot in this browser.',
    'Imediatamente': 'Immediately',
    'Com “Imediatamente”, o Vault trava assim que você sai desta tela, troca de aba ou de janela.': 'With “Immediately”, the Vault locks as soon as you leave the screen, switch tab or switch window.',
    'Aparência': 'Appearance', 'Automático': 'Automatic', 'Claro': 'Light', 'Escuro': 'Dark',
    'Seções de Ajustes': 'Settings sections', 'Workspace': 'Workspace',
    'Atalhos': 'Shortcuts', 'Legal': 'Legal',
    'Sem conta: seus dados ficam só neste navegador.': 'No account: your data stays only in this browser.',
    // Aparência
    'Tema': 'Theme', 'Cor de destaque': 'Accent color', 'Cor de fundo': 'Background color', 'Cor de superfície': 'Surface color',
    'Escolher cor': 'Pick color',
    'Cantos': 'Corners', 'Densidade': 'Density', 'Compacta': 'Compact', 'Ampla': 'Roomy', 'Intensidade do vidro': 'Glass intensity',
    'Fonte': 'Font', 'Fonte do sistema': 'System font', 'Serifada': 'Serif', 'Monoespaçada': 'Monospace', 'Arredondada': 'Rounded', 'Humanista': 'Humanist',
    'Restaurar padrão': 'Restore defaults', 'Aparência restaurada': 'Appearance restored',
    'Texto com contraste abaixo de AA (4,5:1):': 'Text contrast below AA (4.5:1):',
    'texto principal sobre o fundo': 'main text on the background', 'texto principal sobre a superfície': 'main text on the surface',
    'texto secundário sobre a superfície': 'secondary text on the surface', 'cor de destaque sobre a superfície': 'accent color on the surface',
    'texto sobre a cor de destaque': 'text on the accent color',
    // Categorias
    'Crie, renomeie, mude a cor e o ícone, reordene ou exclua. Vale para todas as janelas.': 'Create, rename, change color and icon, reorder or delete. Applies to every window.',
    'Editar categoria': 'Edit category',
    'Subir': 'Move up', 'Descer': 'Move down', 'Excluir categoria': 'Delete category',
    'Nenhuma categoria ainda.': 'No categories yet.',
    'Já existe uma categoria com esse nome.': 'A category with that name already exists.',
    'Excluir a categoria “{nome}”?': 'Delete the category “{nome}”?',
    'Nenhuma tarefa usa esta categoria.': 'No task uses this category.',
    '{n} tarefa ficará Sem categoria.': '{n} task will become Uncategorized.', '{n} tarefas ficarão Sem categoria.': '{n} tasks will become Uncategorized.',
    'Categoria excluída': 'Category deleted',
    'Redefinir categorias': 'Reset categories', 'Voltar às categorias padrão?': 'Go back to the default categories?',
    '{n} categoria será removida.': '{n} category will be removed.', '{n} categorias serão removidas.': '{n} categories will be removed.',
    'Categorias redefinidas': 'Categories reset',
    // Seletor de ícone e cor
    'Ícone da biblioteca': 'Library icon', 'Emoji': 'Emoji', 'Imagem PNG ou JPEG': 'PNG or JPEG image', 'Sem ícone próprio': 'No custom icon',
    'Emoji inválido.': 'Invalid emoji.', 'Só imagens PNG ou JPEG.': 'Only PNG or JPEG images.', 'A imagem é grande demais.': 'The image is too large.',
    'Não foi possível ler a imagem.': 'Could not read the image.',
    'Lista': 'List',
    'Carro': 'Car', 'Pessoas': 'People', 'Saúde': 'Health', 'Chip': 'Chip', 'Etiqueta': 'Tag', 'Sino': 'Bell', 'Marcador': 'Marker', 'Sol': 'Sun', 'Dinheiro': 'Money',
    // Workspace, Atalhos, Legal
    'Barra lateral': 'Sidebar', 'Flexível: aparece ao chegar na borda': 'Flexible: appears at the edge', 'Fixa: sempre visível': 'Fixed: always visible',
    'Travas do workspace': 'Workspace locks', 'Atalhos de teclado': 'Keyboard shortcuts',
    'Os atalhos não funcionam enquanto você digita num campo.': 'Shortcuts do not work while you are typing in a field.',
    'Abre em outra aba.': 'Opens in another tab.',
    // Formulário de janela
    'Habilitar Kanban': 'Enable Kanban',
    'Desligado, a janela some do Kanban e da alternância entre Lista e Kanban. Nada é apagado.': 'When off, the window loses its Kanban and the List/Kanban switch. Nothing is deleted.'
  });

  // ---------- Aparência livre: tudo por variáveis CSS no <html>, guardado em prefs (ap*) ----------
  const FONTES = [
    ['sistema', 'Fonte do sistema', null],
    ['serifa', 'Serifada', 'Georgia, "Times New Roman", serif'],
    ['mono', 'Monoespaçada', 'ui-monospace, "SF Mono", Consolas, monospace'],
    ['arredondada', 'Arredondada', 'ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif'],
    ['humanista', 'Humanista', 'Optima, Candara, "Segoe UI", sans-serif']
  ];
  const CHAVES_AP = ['apCor', 'apFundo', 'apSuperficie', 'apCantos', 'apDensidade', 'apVidro', 'apFonte'];
  const ESPACOS = { compacta: .8, ampla: 1.2 };
  const aplicadas = new Set();
  let assinatura = null;

  const canal = h => { const v = parseInt(h, 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const luz = hex => .2126 * canal(hex.slice(1, 3)) + .7152 * canal(hex.slice(3, 5)) + .0722 * canal(hex.slice(5, 7));
  const razao = (a, b) => { const x = luz(a), y = luz(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mistura = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');
  const lerToken = nome => App.u.hex(getComputedStyle(document.documentElement).getPropertyValue(nome));

  // Dos dois tokens de texto sobre destaque (--ap-claro e --ap-escuro), o de maior contraste com a cor.
  const melhorTexto = cor => {
    const claro = lerToken('--ap-claro'), escuro = lerToken('--ap-escuro');
    return !claro || !escuro ? claro || escuro : razao(cor, claro) >= razao(cor, escuro) ? claro : escuro;
  };
  // Opacidade de cada superfície de vidro = a0 + (.5 - g) * k, entre o piso e 1 (g = intensidade/100). Mesma conta dos tokens em base.css;
  // menus e folhas têm o piso alto para o texto continuar legível. [token, a0 (g = .5), k, piso]
  const VIDRO = [['--card', .68, .6, .3], ['--card-hover', .92, .12, .45], ['--card-forte', .84, .28, .4], ['--menu', .9, .16, .75],
    ['--folha', .88, .2, .72], ['--folha-topo', .76, .44, .6], ['--vidro', .72, .52, .3], ['--vidro-suave', .42, 1.12, .15]];
  const alfaVidro = (g, a0, k, piso) => Math.min(1, Math.max(piso, a0 + (.5 - g) * k));
  const glassG = p => (Number.isFinite(p.apVidro) && p.apVidro >= 0 && p.apVidro <= 100 ? p.apVidro / 100 : .5);
  const vidroOk = !!(window.CSS && CSS.supports && (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)')));
  let metaMexida = false; // o theme-color está com a cor de fundo livre
  // aplicarTema (tema-inicial.js) regrava o theme-color com o --bg padrão: depois dele, a cor de fundo livre volta ao meta.
  function metaFundo() {
    const fundo = App.u.hex(((App.estado && App.estado.prefs) || {}).apFundo);
    const meta = document.querySelector('meta[name=theme-color]');
    if (fundo && meta) meta.setAttribute('content', fundo);
  }
  function aplicarAparencia() {
    const p = (App.estado && App.estado.prefs) || {};
    const sig = JSON.stringify(CHAVES_AP.map(k => p[k]));
    if (sig === assinatura) return;
    assinatura = sig;
    const raiz = document.documentElement;
    const def = (nome, valor) => { raiz.style.setProperty(nome, valor); aplicadas.add(nome); };
    for (const n of aplicadas) raiz.style.removeProperty(n);
    aplicadas.clear();
    const cor = App.u.hex(p.apCor), fundo = App.u.hex(p.apFundo), sup = App.u.hex(p.apSuperficie);
    if (cor) { // cada valor passou por App.u.hex: só #rrggbb entra em CSS
      const sobre = melhorTexto(cor) === lerToken('--ap-claro') ? 'var(--ap-claro)' : 'var(--ap-escuro)';
      def('--acento', cor); def('--acento-texto', cor);
      def('--acento-suave', `color-mix(in srgb, ${cor} 16%, transparent)`);
      def('--realce', `color-mix(in srgb, ${cor} 8%, transparent)`);
      def('--selecao', `color-mix(in srgb, ${cor} 26%, transparent)`);
      def('--acento-rail', `color-mix(in srgb, ${cor} 55%, var(--card-solido))`);
      def('--sobre-acento', sobre); def('--sobre-furta', sobre);
      def('--furta', `linear-gradient(120deg, color-mix(in srgb, ${cor} 75%, var(--pink)) 0%, ${cor} 45%, color-mix(in srgb, ${cor} 75%, var(--blue)) 100%)`);
    }
    if (fundo) { def('--bg', fundo); metaFundo(); metaMexida = true; }
    else if (metaMexida) { metaMexida = false; if (window.aplicarTema) window.aplicarTema(p.tema); } // fundo livre saiu: o theme-color volta ao do tema
    const g = glassG(p);
    if (sup) { // sem backdrop-filter, as superfícies ficam sólidas (como no CSS base); com ele, a opacidade segue a intensidade do vidro
      for (const [nome, a0, k, piso] of VIDRO) def(nome, vidroOk ? `color-mix(in srgb, ${sup} ${Math.round(alfaVidro(g, a0, k, piso) * 100)}%, transparent)` : sup);
      def('--card-solido', sup); def('--chip', sup); def('--vidro-solido', sup);
    }
    if (Number.isFinite(p.apCantos) && p.apCantos >= 0 && p.apCantos <= 200 && p.apCantos !== 100) {
      for (const [n, px] of [['xs', 8], ['s', 12], ['m', 16], ['l', 24]]) def(`--raio-${n}`, `${Math.round(px * p.apCantos) / 100}px`);
    }
    if (Object.hasOwn(ESPACOS, p.apDensidade)) [4, 8, 12, 16, 24, 32].forEach((px, i) => def(`--esp-${i + 1}`, `${Math.round(px * ESPACOS[p.apDensidade])}px`));
    if (Number.isFinite(p.apVidro) && p.apVidro >= 0 && p.apVidro <= 100 && p.apVidro !== 50) {
      // Uma só intensidade (0 a 100) move opacidade (--vidro-g, lida pelos tokens do CSS), desfoque e saturação; 50 = visual padrão.
      def('--vidro-g', String(g));
      def('--vidro-blur', `saturate(${Math.round(100 + g * 140)}%) blur(${Math.round(p.apVidro * .48)}px)`);
      def('--vidro-blur-leve', `saturate(${Math.round(100 + g * 100)}%) blur(${Math.round(p.apVidro * .28)}px)`);
    }
    const fonte = FONTES.find(f => f[0] === p.apFonte);
    if (fonte && fonte[2]) def('--fonte', fonte[2]);
  }

  // Pares de texto que ficam abaixo de AA (4,5:1) com as cores de agora. Lê os tokens já resolvidos do tema.
  function avisosContraste() {
    const p = App.estado.prefs, ruins = [];
    const bg = lerToken('--bg'), fg = lerToken('--fg'), fg2 = lerToken('--fg2'), solido = lerToken('--card-solido');
    if (!bg || !fg || !solido) return ruins;
    const sup = vidroOk ? mistura(solido, bg, alfaVidro(glassG(p), .68, .6, .3)) : solido; // o vidro deixa passar parte do fundo: cartão, o pior caso
    const pares = [['texto principal sobre o fundo', fg, bg], ['texto principal sobre a superfície', fg, sup]];
    if (fg2) pares.push(['texto secundário sobre a superfície', fg2, sup]);
    if (App.u.hex(p.apCor)) {
      pares.push(['cor de destaque sobre a superfície', App.u.hex(p.apCor), sup]);
      const sobre = melhorTexto(App.u.hex(p.apCor));
      if (sobre) pares.push(['texto sobre a cor de destaque', sobre, App.u.hex(p.apCor)]);
    }
    for (const [rotulo, a, b] of pares) { const r = razao(a, b); if (r < 4.5) ruins.push({ rotulo, r }); }
    return ruins;
  }
  App.aparencia = { aplicar: aplicarAparencia, avisos: avisosContraste, chaves: CHAVES_AP, meta: metaFundo };
  aplicarAparencia();
  App.on('mudou', aplicarAparencia);

  // ---------- Seletor de ícone (categorias e janelas): biblioteca, emoji ou imagem PNG/JPEG reduzida; nunca SVG ----------
  const NOME_ICONE = { janela: 'Janela', lista: 'Lista', estrela: 'Estrela', casa: 'Casa', livro: 'Livro', coracao: 'Coração', carrinho: 'Carrinho', maleta: 'Maleta', raio: 'Raio',
    carro: 'Carro', pessoas: 'Pessoas', saude: 'Saúde', chip: 'Chip', tag: 'Etiqueta', sino: 'Sino', pin: 'Marcador', sol: 'Sol', gastos: 'Dinheiro' };
  const nomeIcone = n => App.t(App.u.tem(NOME_ICONE, n) ? NOME_ICONE[n] : n);
  const personalizado = v => typeof v === 'string' && (v.startsWith('emoji:') || v.startsWith('img:'));
  const nomeAtual = v => (!v ? App.t('Sem ícone') : v.startsWith('emoji:') ? App.t('Emoji') : v.startsWith('img:') ? App.t('Imagem') : nomeIcone(v));
  Object.assign(App.I18N.en, { 'Ícone atual': 'Current icon', 'Enviar imagem': 'Upload image', 'Remover ícone': 'Remove icon', 'Sem ícone': 'No icon', 'Imagem': 'Image' });
  const LADOS_IMG = [128, 96, 64, 48]; // máximo 128 x 128; se a data URL não couber no limite do registro, tenta menor

  async function reduzirImagem(arquivo) {
    if (arquivo.type !== 'image/png' && arquivo.type !== 'image/jpeg') throw new Error('tipo');
    if (arquivo.size > 8 * 1024 * 1024) throw new Error('grande');
    const b = new Uint8Array(await arquivo.slice(0, 4).arrayBuffer());
    const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47, jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (!(png || jpg) || png !== (arquivo.type === 'image/png')) throw new Error('tipo'); // SVG ou outro arquivo disfarçado não passa
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('leitura')); r.readAsDataURL(arquivo); });
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('leitura')); i.src = url; });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('leitura');
    for (const lado of LADOS_IMG) {
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const saida = 'img:' + (png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .85));
      if (App.u.iconeOk(saida)) return saida;
    }
    throw new Error('grande');
  }

  App.seletorIcone = {
    // valor: nome da biblioteca, 'emoji:…', 'img:data:…' ou ''. padrao: o valor de "Sem ícone próprio".
    html(valor, padrao = 'janela') {
      const lib = App.ICONES_JANELA;
      const emoji = typeof valor === 'string' && valor.startsWith('emoji:') && App.u.iconeOk(valor) ? valor.slice(6) : '';
      const efetivo = App.u.iconeOk(valor) ? valor : padrao;
      const previa = valor && App.u.iconeOk(valor) ? App.u.iconeHtml(valor) : '';
      return `<div class="seletor-ic" data-seletor-ic data-padrao="${esc(padrao)}">
        <input type="hidden" name="icone" value="${esc(efetivo)}">
        <div class="seletor-ic-atual"><span class="ic-prev" data-ic-previa aria-hidden="true">${previa}</span>
          <span class="seletor-ic-nome"><small>${T('Ícone atual')}</small><b data-ic-nome>${esc(nomeAtual(efetivo))}</b></span></div>
        <div class="icones" role="radiogroup" aria-label="${T('Ícone da biblioteca')}">${lib.map(n =>
          `<label title="${esc(nomeIcone(n))}"><input type="radio" name="ic-lib" value="${n}"${n === valor ? ' checked' : ''}><span>${icone(n)}</span><span class="visually-hidden">${esc(nomeIcone(n))}</span></label>`).join('')}</div>
        <div class="seletor-ic-linha">
          <label class="seletor-ic-emoji"><span>${T('Emoji')}</span><input type="text" data-ic-emoji maxlength="16" value="${esc(emoji)}" autocomplete="off"></label>
          <label class="botao seletor-ic-envio">${icone('plus')}<span>${T('Enviar imagem')}</span><input type="file" class="visually-hidden" data-ic-img accept="image/png,image/jpeg" aria-label="${T('Imagem PNG ou JPEG')}"></label>
          <button type="button" class="link perigo" data-ic-limpar${personalizado(efetivo) ? '' : ' hidden'}>${T('Remover ícone')}</button>
        </div>
        <p class="seletor-ic-msg" role="status" data-ic-msg></p>
      </div>`;
    },
    ligar(raiz) {
      const box = raiz.querySelector('[data-seletor-ic]');
      if (!box) return;
      const oculto = box.querySelector('input[name=icone]'), previa = box.querySelector('[data-ic-previa]'), msg = box.querySelector('[data-ic-msg]');
      const marcar = (valor, manter) => {
        oculto.value = valor;
        previa.innerHTML = valor && App.u.iconeOk(valor) ? App.u.iconeHtml(valor) : '';
        box.querySelector('[data-ic-nome]').textContent = nomeAtual(valor);
        box.querySelector('[data-ic-limpar]').hidden = !personalizado(valor);
        if (manter !== 'lib') box.querySelectorAll('input[name=ic-lib]').forEach(r => { r.checked = r.value === valor; });
        if (manter !== 'emoji') box.querySelector('[data-ic-emoji]').value = valor.startsWith('emoji:') ? valor.slice(6) : '';
        oculto.dispatchEvent(new Event('change', { bubbles: true }));
      };
      box.addEventListener('change', async ev => {
        const t = ev.target;
        if (t.matches('input[name=ic-lib]')) { msg.textContent = ''; marcar(t.value, 'lib'); }
        else if (t.matches('[data-ic-img]')) {
          const f = t.files && t.files[0];
          if (!f) return;
          try { marcar(await reduzirImagem(f)); msg.textContent = ''; }
          catch (err) { msg.textContent = App.t(err.message === 'tipo' ? 'Só imagens PNG ou JPEG.' : err.message === 'grande' ? 'A imagem é grande demais.' : 'Não foi possível ler a imagem.'); }
          t.value = '';
        }
      });
      box.addEventListener('input', ev => {
        if (!ev.target.matches('[data-ic-emoji]')) return;
        const v = ev.target.value.trim();
        if (!v) { msg.textContent = ''; return; }
        if (!App.u.iconeOk('emoji:' + v)) { msg.textContent = App.t('Emoji inválido.'); return; }
        msg.textContent = '';
        marcar('emoji:' + v, 'emoji');
      });
      box.addEventListener('click', ev => {
        if (!ev.target.closest('[data-ic-limpar]')) return;
        msg.textContent = '';
        marcar(box.dataset.padrao);
      });
    }
  };

  // ---------- Categorias ----------
  let confirmandoCat = null; // nome da categoria à espera da confirmação de excluir
  let confirmandoPadrao = false; // confirmação de "Redefinir categorias"
  function abrirCategoria(nome) {
    const cat = nome !== null && App.estado.categorias[nome];
    const cor = cat ? cat.cor : App.CORES[Object.keys(App.estado.categorias).length % App.CORES.length];
    const html = `<div class="grupo"><label class="campo pilha"><input name="nome" placeholder="${T('Nome da categoria')}" aria-label="${T('Nome da categoria')}" required maxlength="60" autocomplete="off" value="${esc(nome || '')}"></label></div>
      <div><p class="ghead">${T('Cor')}</p><div class="grupo">${App.corCampo.html(cor)}</div></div>
      <div><p class="ghead">${T('Ícone')}</p><div class="grupo">${App.seletorIcone.html(cat ? cat.icone || '' : '', '')}</div></div>`;
    App.folha({
      titulo: App.t(cat ? 'Editar categoria' : 'Nova categoria'), html, classe: 'folha-edicao',
      aoMontar(dlg, f) {
        App.corCampo.ligar(dlg);
        App.seletorIcone.ligar(dlg);
        f.nome.addEventListener('input', () => f.nome.setCustomValidity(''));
        if (!cat && !matchMedia('(max-width: 720px)').matches) f.nome.focus(); // sem teclado automático no celular
      },
      aoSalvar(f) {
        const novo = f.nome.value.trim();
        const c = App.corCampo.ler(f);
        if (c === false) return false;
        const recusa = () => { f.nome.setCustomValidity(App.t('Já existe uma categoria com esse nome.')); f.nome.reportValidity(); return false; };
        if (cat) {
          if (!App.categorias.renomear(nome, novo)) return recusa();
          App.categorias.atualizar(novo, { cor: c, icone: f.icone.value });
        } else {
          const criada = App.categorias.criar(novo, { cor: c, icone: f.icone.value });
          if (!criada) return recusa();
        }
        if (App.rota && App.rota.visao === 'ajustes') App.ir('#/ajustes');
      }
    });
  }

  function blocoCategorias() {
    const nomes = App.categorias.nomes(), cats = App.estado.categorias;
    const linha = (nome, i) => {
      const c = cats[nome], n = App.categorias.uso(nome), q = esc(nome);
      const confirma = confirmandoCat === nome ? `<div class="ct-confirma aj-cat-confirma" role="alertdialog" aria-label="${T('Excluir a categoria “{nome}”?', { nome })}">
        <p><strong>${T('Excluir a categoria “{nome}”?', { nome })}</strong></p>
        <p>${n ? T(n === 1 ? '{n} tarefa ficará Sem categoria.' : '{n} tarefas ficarão Sem categoria.', { n }) : T('Nenhuma tarefa usa esta categoria.')}</p>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-cat-acao="excluir-sim" data-cat="${q}">${T('Excluir categoria')}</button>
          <button type="button" class="botao" data-cat-acao="excluir-nao" data-cat="${q}">${T('Cancelar')}</button></div></div>` : '';
      return `<li data-cat-linha="${q}"><div class="aj-cat" style="--c:${App.u.cv(c.cor)}">
        <span class="aj-cat-ic" aria-hidden="true">${c.icone ? App.u.iconeHtml(c.icone) : '<i></i>'}</span>
        <span class="aj-cat-nome">${q}</span><span class="aj-cat-n">${n}</span>
        <span class="aj-cat-acoes">
          <button type="button" class="botao-icone" data-cat-acao="sobe" data-cat="${q}" aria-label="${T('Subir')}: ${q}" title="${T('Subir')}"${i === 0 ? ' disabled' : ''}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 5-5 5 5"/></svg></button>
          <button type="button" class="botao-icone" data-cat-acao="desce" data-cat="${q}" aria-label="${T('Descer')}: ${q}" title="${T('Descer')}"${i === nomes.length - 1 ? ' disabled' : ''}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg></button>
          <button type="button" class="botao-icone" data-cat-acao="editar" data-cat="${q}" aria-label="${T('Editar')}: ${q}" title="${T('Editar')}">${icone('ajustes')}</button>
          <button type="button" class="botao-icone perigo" data-cat-acao="excluir" data-cat="${q}" aria-label="${T('Excluir')}: ${q}" title="${T('Excluir')}">${icone('lixeira')}</button>
        </span></div>${confirma}</li>`;
    };
    return `<section class="cartao"><h2>${T('Categorias')}</h2>
      <p class="subtitulo">${T('Crie, renomeie, mude a cor e o ícone, reordene ou exclua. Vale para todas as janelas.')}</p>
      ${nomes.length ? `<ul class="aj-cats">${nomes.map(linha).join('')}</ul>` : `<p class="subtitulo">${T('Nenhuma categoria ainda.')}</p>`}
      <div class="ajustes-acoes"><button type="button" class="botao" data-cat-acao="nova">${icone('plus')} ${T('Nova categoria')}</button>
        <button type="button" class="botao" data-cat-acao="padrao">${T('Redefinir categorias')}</button></div>
      ${confirmandoPadrao ? blocoRedefinir() : ''}</section>`;
  }
  function blocoRedefinir() {
    const r = App.categorias.resumoPadrao();
    return `<div class="ct-confirma aj-cat-confirma" role="alertdialog" aria-label="${T('Redefinir categorias')}">
      <p><strong>${T('Voltar às categorias padrão?')}</strong></p>
      <p>${T(r.categorias === 1 ? '{n} categoria será removida.' : '{n} categorias serão removidas.', { n: r.categorias })} ${T(r.tarefas === 1 ? '{n} tarefa ficará Sem categoria.' : '{n} tarefas ficarão Sem categoria.', { n: r.tarefas })}</p>
      <div class="ajustes-acoes"><button type="button" class="botao perigo" data-cat-acao="padrao-sim">${T('Redefinir categorias')}</button>
        <button type="button" class="botao" data-cat-acao="padrao-nao">${T('Cancelar')}</button></div></div>`;
  }

  // ---------- Página ----------
  const TEMAS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  const DESTINOS = [['lista', 'Só na Lista'], ['kanban', 'Só no Kanban'], ['ambos', 'Na Lista e no Kanban']];
  const MODOS_LEMBRETE = [['popup', 'Pop-up'], ['sutil', 'Sutil']];
  const SECOES = [['conta', 'Conta'], ['aparencia', 'Aparência'], ['categorias', 'Categorias'], ['workspace', 'Workspace'], ['tarefas', 'Tarefas e lembretes'],
    ['atalhos', 'Atalhos'], ['idioma', 'Idioma e região'], ['dados', 'Dados'], ['vault', 'Vault'], ['gcal', 'Google Calendar'], ['legal', 'Legal']];
  const ICONE_SECAO = { conta: 'pessoa', aparencia: 'paleta', categorias: 'tag', workspace: 'janela', tarefas: 'tarefas', atalhos: 'teclado',
    idioma: 'globo', dados: 'dados', vault: 'cadeado', gcal: 'cal', legal: 'doc' };
  let secao = 'conta';
  let secaoAberta = false; // celular: false = lista de seções, true = a seção escolhida
  let confirmando = false;
  let importacao = null; // { pronto, origem: 'arquivo' | 'copia', em }: importação validada, à espera da confirmação com as contagens
  const LIMITE_IMPORTACAO = 25 * 1024 * 1024;
  const EXEMPLO_DATA = '2026-12-25';
  // Idioma e região: [pref, rótulo do campo, opções [valor, texto]]. Os nomes dos idiomas ficam na própria língua.
  const camposRegiao = () => {
    const u = App.u, auto = App.t('Automático');
    return [
      ['idioma', 'Idioma', [['auto', auto], ['pt', 'Português'], ['en', 'English']]],
      ['formatoData', 'Formato de data', [['auto', `${auto} (${u.fmtData(EXEMPLO_DATA, 'auto')})`],
        ...['dmy', 'mdy', 'ymd'].map(o => [o, `${u.modeloData(false, o)} (${u.fmtData(EXEMPLO_DATA, o)})`])]],
      ['formatoHora', 'Relógio', [['auto', `${auto} (${u.fmtHora('14:30', { forma: 'auto' })})`],
        ['24', `${App.t('24 horas')} (${u.fmtHora('14:30', { forma: '24' })})`], ['12', `${App.t('12 horas')} (${u.fmtHora('14:30', { forma: '12' })})`]]]
    ];
  };
  // Tela de confirmação antes de trocar os dados (arquivo ou cópia guardada): mostra o que sai, o que fica e o que entra.
  function blocoImportacao() {
    if (!importacao) return '';
    const { pronto, origem, em } = importacao, r = pronto.resumo, copia = origem === 'copia';
    const linha = (rotulo, c) => `<li><strong>${T(rotulo)}</strong>: ${T('apaga {a}, mantém {m}, novos {n}', { a: c.apaga, m: c.mantem, n: c.novos })}</li>`;
    const quando = em ? App.u.fmtData(App.u.iso(new Date(em))) : App.t('data desconhecida');
    return `<div class="ct-confirma" role="alertdialog" aria-label="${T(copia ? 'Restaurar a cópia guardada?' : 'Substituir seus dados pelo arquivo?')}">
      <p><strong>${T(copia ? 'Restaurar a cópia guardada?' : 'Substituir seus dados pelo arquivo?')}</strong></p>
      <p>${T(copia ? 'Isto troca tudo o que há aqui pela cópia de {data}. O estado de agora passa a ser a nova cópia.' : 'Isto troca tudo o que há aqui pelo conteúdo do arquivo. O estado de agora fica guardado e pode voltar em “Restaurar cópia”.', { data: quando })}${App.contaAtiva ? ' ' + T('A troca vale em todos os seus aparelhos.') : ''}</p>
      <ul class="aj-contagem">${linha('Itens', r.itens)}${linha('Projetos', r.projetos)}${linha('Janelas', r.janelas)}${r.vault && (r.vault.apaga || r.vault.mantem || r.vault.novos) ? linha('Notas do Vault', r.vault) : ''}</ul>
      ${r.vault && r.vault.apaga ? `<p>${T('{n} notas do Vault daqui serão removidas e o arquivo não as tem. Só voltam por “Restaurar cópia”, que guarda uma posição neste navegador.', { n: r.vault.apaga })}</p>` : ''}
      ${r.descartados ? `<p>${T('{n} registros do arquivo estão com problema e serão ignorados.', { n: r.descartados })}</p>` : ''}
      ${r.trocaVault ? `<p>${T('O Vault daqui também será trocado pelo do arquivo, e a senha dele passa a valer.')}</p>` : ''}
      <div class="ajustes-acoes"><button type="button" class="botao perigo" data-aj="importar-sim">${T(copia ? 'Restaurar cópia' : 'Substituir')}</button>
        <button type="button" class="botao" data-aj="importar-nao">${T('Cancelar')}</button></div></div>`;
  }

  // Campo de cor: o mesmo swatch "Mais cores" das folhas (seletor nativo, sem digitar hexadecimal). Só #rrggbb validado é aplicado.
  // Sem valor guardado, o swatch mostra a cor do tema (não selecionado) e o texto ao lado diz "Padrão".
  function campoCor(chave, rotulo, valor) {
    const h = App.u.hex(App.estado.prefs[chave]);
    return `<div class="aj-campo"><span id="ap-r-${chave}">${T(rotulo)}</span>
      <div class="ap-cor">${App.corCampo.maisSwatch(h, valor, `data-ap-cor="${chave}"`, `${App.t('Escolher cor')}: ${App.t(rotulo)}`)}
        <output class="ap-cor-val" data-ap-val="${chave}" for="ap-r-${chave}">${h ? esc(h) : T('Padrão')}</output></div></div>`;
  }
  function faixa(chave, rotulo, min, max, padrao) {
    const v = Number.isFinite(App.estado.prefs[chave]) ? App.estado.prefs[chave] : padrao;
    return `<label class="aj-campo"><span>${T(rotulo)}</span><span class="ap-faixa"><input type="range" data-ap-num="${chave}" min="${min}" max="${max}" step="${max === 100 ? 5 : 10}" value="${v}"><output>${v}%</output></span></label>`;
  }
  function blocoAparencia() {
    const e = App.estado, p = e.prefs;
    const atual = nome => lerToken(nome) || '#ffffff';
    const dens = Object.hasOwn(ESPACOS, p.apDensidade) ? p.apDensidade : 'padrao';
    return `<section class="cartao"><h2>${T('Aparência')}</h2>
        <fieldset class="aj-radios"><legend>${T('Tema')}</legend>
          ${TEMAS.map(([v, rotulo]) => `<label class="aj-radio"><input type="radio" name="aj-tema" value="${v}" ${p.tema === v ? 'checked' : ''}><span>${T(rotulo)}</span></label>`).join('')}
        </fieldset></section>
      <section class="cartao"><h2>${T('Personalizar')}</h2>
        <div class="ap-grade">${campoCor('apCor', 'Cor de destaque', App.u.hex(p.apCor) || atual('--acento'))}${campoCor('apFundo', 'Cor de fundo', App.u.hex(p.apFundo) || atual('--bg'))}
          ${campoCor('apSuperficie', 'Cor de superfície', App.u.hex(p.apSuperficie) || atual('--card-solido'))}
          <label class="aj-campo"><span>${T('Fonte')}</span><select data-ap-sel="apFonte">${FONTES.map(([v, nome]) => `<option value="${v}"${(p.apFonte || 'sistema') === v ? ' selected' : ''}>${T(nome)}</option>`).join('')}</select></label>
          <label class="aj-campo"><span>${T('Densidade')}</span><select data-ap-sel="apDensidade">${[['compacta', 'Compacta'], ['padrao', 'Padrão'], ['ampla', 'Ampla']].map(([v, nome]) => `<option value="${v}"${dens === v ? ' selected' : ''}>${T(nome)}</option>`).join('')}</select></label>
          ${faixa('apCantos', 'Cantos', 0, 200, 100)}${faixa('apVidro', 'Intensidade do vidro', 0, 100, 50)}
        </div>
        <div class="ap-aviso" role="alert" data-ap-aviso hidden></div>
        <div class="ajustes-acoes"><button type="button" class="botao" data-ap-restaurar>${T('Restaurar padrão')}</button></div></section>`;
  }
  function atualizarAviso(raiz) {
    const box = raiz.querySelector('[data-ap-aviso]');
    if (!box) return;
    const ruins = avisosContraste();
    box.hidden = !ruins.length;
    box.innerHTML = ruins.length ? `${T('Texto com contraste abaixo de AA (4,5:1):')}<ul>${ruins.map(x => `<li>${T(x.rotulo)}: ${x.r.toFixed(1)}:1</li>`).join('')}</ul>` : '';
  }

  function desenharAjustes(el) {
    const e = App.estado;
    const temCopia = !!App.copiaAnterior();
    const secoes = SECOES;
    if (!secoes.some(([id]) => id === secao)) secao = 'conta';
    // Cada seção é montada à parte: se uma falhar, o resto da página continua.
    const painel = (id, montar) => {
      let html;
      try { html = typeof montar === 'function' ? montar() : montar; } catch (err) {
        console.error(err);
        html = `<section class="cartao"><p class="aviso" role="alert">${esc(App.t('Esta seção falhou: {msg}', { msg: String((err && err.message) || err) }))}</p></section>`;
      }
      return `<div class="aj-painel" data-painel="${id}"${id === secao ? '' : ' hidden'}>${html}</div>`;
    };
    const atalhos = (App.atalhos && App.atalhos.lista()) || [];
    el.dataset.ajNivel = secaoAberta ? 'secao' : 'lista'; // celular: lista de seções ou uma seção aberta (no desktop não tem efeito)
    el.innerHTML = `
      <div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Ajustes')}</h1>
        <p class="subtitulo">${App.u.pl(App.ativos(e.itens).length, 'item', 'itens')} · ${App.u.pl(App.ativos(e.projetos).length, 'projeto', 'projetos')} · ${App.u.pl(App.janelas().length, 'janela', 'janelas')}</p></div></div>
      <div class="ajustes">
        <button type="button" class="aj-voltar" data-aj-voltar aria-label="${T('Ajustes')}"><span aria-hidden="true">‹</span><span>${T('Ajustes')}</span></button>
        <nav class="aj-menu" aria-label="${T('Seções de Ajustes')}">${secoes.map(([id, nome]) =>
          `<button type="button" data-aj-sec="${id}"${id === secao ? ' aria-current="true"' : ''}><span class="aj-menu-ic" aria-hidden="true">${icone(ICONE_SECAO[id])}</span><span>${T(nome)}</span></button>`).join('')}</nav>
        <div class="aj-paineis">
          ${painel('conta', () => `${App.contaAtiva ? '<section class="cartao" data-aj-conta></section>' : ''}
            <section class="cartao">
              <h2>${T('Perfil')}</h2>
              ${App.contaAtiva ? '' : `<p class="subtitulo">${T('Sem conta: seus dados ficam só neste navegador.')}</p>`}
              <label class="aj-campo">${T('Seu nome')}
                <input type="text" data-aj-nome value="${esc(e.perfil.nome)}" autocomplete="name" maxlength="60"></label>
            </section>`)}
          ${painel('aparencia', () => blocoAparencia())}
          ${painel('categorias', () => blocoCategorias())}
          ${painel('workspace', () => `<section class="cartao">
              <h2>${T('Ao trocar de janela')}</h2>
              <fieldset class="aj-radios">
                <legend class="visually-hidden">${T('Ao trocar de janela')}</legend>
                <label class="aj-radio"><input type="radio" name="aj-troca" value="manter" ${e.prefs.trocarLista === 'lista' ? '' : 'checked'}><span>${T('Manter a visualização atual')}</span></label>
                <label class="aj-radio"><input type="radio" name="aj-troca" value="lista" ${e.prefs.trocarLista === 'lista' ? 'checked' : ''}><span>${T('Sempre abrir em Lista')}</span></label>
              </fieldset>
            </section>
            <section class="cartao">
              <h2>${T('Barra lateral')}</h2>
              <fieldset class="aj-radios">
                <legend class="visually-hidden">${T('Barra lateral')}</legend>
                <label class="aj-radio"><input type="radio" name="aj-barra" value="flexivel" ${e.prefs.barraLateral === 'fixa' ? '' : 'checked'}><span>${T('Flexível: aparece ao chegar na borda')}</span></label>
                <label class="aj-radio"><input type="radio" name="aj-barra" value="fixa" ${e.prefs.barraLateral === 'fixa' ? 'checked' : ''}><span>${T('Fixa: sempre visível')}</span></label>
              </fieldset>
            </section>
            <section class="cartao">
              <h2>${T('Travas do workspace')}</h2>
              <p class="subtitulo">${T('Cada janela tem as suas travas.')}</p>
              <div class="aj-travas" role="group" aria-label="${T('Travas por área')}">${App.travas.escopos().map(a => `
                <div class="aj-trava-linha"><span class="aj-trava-nome">${esc(a.nome)}</span>${a.aplica.map(k =>
    `<label class="aj-radio"><input type="checkbox" data-aj-trava="${k}" data-aj-escopo="${esc(a.id)}"${App.travas[k](a.id) ? ' checked' : ''}><span>${T(k === 'layout' ? 'Travar layout' : 'Travar cards')}</span></label>`).join('')}</div>`).join('')}
              </div>
            </section>`)}
          ${painel('tarefas', () => `<section class="cartao">
              <h2>${T('Tarefas e lembretes')}</h2>
              <label class="aj-campo">${T('Onde criar')}
                <select data-aj-novo="destinoNovo">${DESTINOS.map(([v, rotulo]) => `<option value="${v}"${e.prefs.destinoNovo === v ? ' selected' : ''}>${T(rotulo)}</option>`).join('')}</select></label>
              <label class="aj-campo">${T('Horário padrão')}
                <input type="time" data-aj-novo="horaPadrao" value="${esc(e.prefs.horaPadrao)}"></label>
              <label class="aj-campo">${T('Aviso de lembrete')}
                <select data-aj-novo="lembreteModo">${MODOS_LEMBRETE.map(([v, rotulo]) => `<option value="${v}"${e.prefs.lembreteModo === v ? ' selected' : ''}>${T(rotulo)}</option>`).join('')}</select></label>
            </section>`)}
          ${painel('atalhos', () => `<section class="cartao">
              <h2>${T('Atalhos de teclado')}</h2>
              <p class="subtitulo">${T('Os atalhos não funcionam enquanto você digita num campo.')}</p>
              <dl class="aj-atalhos">${atalhos.map(([tecla, desc]) => `<dt><kbd class="tecla">${esc(tecla)}</kbd></dt><dd>${T(desc)}</dd>`).join('')}</dl>
            </section>`)}
          ${painel('idioma', () => `<section class="cartao">
              <h2>${T('Idioma e região')}</h2>
              ${camposRegiao().map(([pref, rotulo, opcoes]) => `<label class="aj-campo">${T(rotulo)}
                <select data-aj-pref="${pref}">${opcoes.map(([v, txt]) => `<option value="${v}"${e.prefs[pref] === v ? ' selected' : ''}>${esc(txt)}</option>`).join('')}</select></label>`).join('')}
            </section>`)}
          ${painel('dados', () => `<section class="cartao">
              <h2>${T('Dados')}</h2>
              <p class="subtitulo">${T(App.contaAtiva ? 'Seus dados ficam neste navegador e sincronizam com a sua conta. Restaurar um backup substitui tudo, em todos os seus aparelhos.' : 'Tudo fica salvo neste navegador. Exporte um arquivo para guardar ou levar para outro lugar.')}</p>
              ${importacao ? blocoImportacao() : `<div class="ajustes-acoes">
                <button type="button" class="botao" data-aj="exportar">${T('Exportar')}</button>
                <button type="button" class="botao" data-aj="importar-outro">${T('Importar de outro app')}</button>
                <button type="button" class="botao" data-aj="importar">${T('Restaurar backup')}</button>
                ${temCopia ? `<button type="button" class="botao" data-aj="restaurar-copia">${T('Restaurar cópia')}</button>` : ''}
                ${App.contaAtiva ? '' : confirmando
                  ? `<span class="confirma">${T('Voltar aos dados de exemplo?')} <button type="button" class="botao perigo" data-aj="sim">${T('Restaurar')}</button><button type="button" class="botao" data-aj="nao">${T('Cancelar')}</button></span>`
                  : `<button type="button" class="botao perigo" data-aj="restaurar">${T('Restaurar exemplo')}</button>`}
              </div>`}
              <input type="file" accept="application/json,.json" hidden data-aj-arquivo>
              <p class="aviso" role="status" data-aj-msg></p>
              <p class="subtitulo">${T('As notas do Vault entram no arquivo exportado só como texto cifrado: sem a senha, ninguém as lê.')}</p>
            </section>`)}
          ${painel('vault', () => `<section class="cartao">
              <h2>${T('Vault')}</h2>
              <p class="subtitulo">${T('O Vault trava sozinho depois deste tempo sem uso. Sair e recarregar a página travam na hora.')} ${T('Com “Imediatamente”, o Vault trava assim que você sai desta tela, troca de aba ou de janela.')}</p>
              <label class="aj-campo">${T('Travar depois de')}
                <select data-aj-vault>${App.vault.MINUTOS.map(m => `<option value="${m}"${App.vault.minutos() === m ? ' selected' : ''}>${m === 0 ? T('Imediatamente') : T('{n} min', { n: m })}</option>`).join('')}</select></label>
            </section>`)}
          ${painel('gcal', '<section class="cartao" data-aj-gcal></section>')}
          ${painel('legal', () => `<section class="cartao">
              <h2>${T('Legal')}</h2>
              <ul class="aj-links">
                <li><a href="termos.html" target="_blank" rel="noopener noreferrer">${T('Termos de Uso')}</a></li>
                <li><a href="privacidade.html" target="_blank" rel="noopener noreferrer">${T('Política de Privacidade')}</a></li>
              </ul>
              <p class="subtitulo">${T('Abre em outra aba.')}</p>
            </section>`)}
        </div>
      </div>`;
    const falhou = (alvo, err) => {
      console.error(err);
      alvo.innerHTML = `<p class="aviso" role="alert">${esc(App.t('Esta seção falhou: {msg}', { msg: String((err && err.message) || err) }))}</p>`;
    };
    const conta = el.querySelector('[data-aj-conta]');
    if (conta) { try { App.conta.montarAjustes(conta); } catch (err) { falhou(conta, err); } }
    const gc = el.querySelector('[data-aj-gcal]');
    if (gc && App.gcal) { try { App.gcal.montarAjustes(gc); } catch (err) { falhou(gc, err); } }
    try { atualizarAviso(el); } catch (err) { console.error(err); }
  }

  App.registrarVisao('ajustes', {
    titulo: 'Ajustes',
    render(el) {
      secaoAberta = false;
      confirmando = false;
      importacao = null;
      confirmandoCat = null;
      confirmandoPadrao = false;
      const raiz = document.createElement('div');
      el.append(raiz);
      desenharAjustes(raiz);
      const msg = t => { const m = raiz.querySelector('[data-aj-msg]'); if (m) m.textContent = t; };
      const salvarDepois = (() => { let t = null; return () => { clearTimeout(t); t = setTimeout(() => App.salvar(), 200); }; })();
      const focarCat = (acao, nome) => {
        const alvo = [...raiz.querySelectorAll(`[data-cat-acao="${acao}"]`)].find(b => b.dataset.cat === nome);
        if (alvo && !alvo.disabled) alvo.focus();
        else { const outro = raiz.querySelector(`[data-cat-acao="${acao === 'sobe' ? 'desce' : 'sobe'}"]:not(:disabled)`); if (outro && alvo) outro.focus(); }
      };
      const redesenhar = () => {
        desenharAjustes(raiz);
        const nav = raiz.querySelector(`[data-aj-sec="${secao}"]`);
        if (nav && document.activeElement === document.body) nav.focus();
      };

      raiz.addEventListener('click', ev => {
        const nav = ev.target.closest('[data-aj-sec]');
        if (ev.target.closest('[data-aj-voltar]')) {
          secaoAberta = false;
          raiz.dataset.ajNivel = 'lista';
          window.scrollTo(0, 0);
          const atual = raiz.querySelector(`[data-aj-sec="${secao}"]`);
          if (atual) atual.focus({ preventScroll: true });
          return;
        }
        if (nav) {
          secao = nav.dataset.ajSec;
          secaoAberta = true;
          raiz.dataset.ajNivel = 'secao';
          window.scrollTo(0, 0);
          raiz.querySelectorAll('[data-aj-sec]').forEach(b => { if (b === nav) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
          raiz.querySelectorAll('[data-painel]').forEach(p => { p.hidden = p.dataset.painel !== secao; });
          return;
        }
        if (ev.target.closest('[data-ap-restaurar]')) {
          for (const k of CHAVES_AP) delete App.estado.prefs[k];
          App.salvar();
          aplicarAparencia();
          redesenhar();
          const b = raiz.querySelector('[data-ap-restaurar]');
          if (b) b.focus();
          App.toast(App.t('Aparência restaurada'));
          return;
        }
        const cb = ev.target.closest('[data-cat-acao]');
        if (cb) {
          const a = cb.dataset.catAcao, nome = cb.dataset.cat;
          if (a === 'padrao') { confirmandoPadrao = true; confirmandoCat = null; redesenhar(); const s = raiz.querySelector('[data-cat-acao="padrao-nao"]'); if (s) s.focus(); }
          else if (a === 'padrao-nao') { confirmandoPadrao = false; redesenhar(); const s = raiz.querySelector('[data-cat-acao="padrao"]'); if (s) s.focus(); }
          else if (a === 'padrao-sim') {
            confirmandoPadrao = false;
            const foto = App.categorias.redefinirPadrao();
            redesenhar();
            App.toast(App.t('Categorias redefinidas'), { acao: { rotulo: App.t('Desfazer'), fn: () => { App.categorias.restaurar(foto); if (App.rota && App.rota.visao === 'ajustes') redesenhar(); } } });
          }
          else if (a === 'nova') abrirCategoria(null);
          else if (a === 'editar') abrirCategoria(nome);
          else if (a === 'sobe' || a === 'desce') {
            const i = App.categorias.nomes().indexOf(nome);
            App.categorias.mover(nome, a === 'sobe' ? i - 1 : i + 1);
            redesenhar();
            focarCat(a, nome);
          } else if (a === 'excluir') { confirmandoCat = nome; redesenhar(); const s = [...raiz.querySelectorAll('[data-cat-acao="excluir-nao"]')].find(b => b.dataset.cat === nome); if (s) s.focus(); }
          else if (a === 'excluir-nao') { confirmandoCat = null; redesenhar(); focarCat('excluir', nome); }
          else if (a === 'excluir-sim') {
            confirmandoCat = null;
            App.categorias.remover(nome);
            redesenhar();
            App.toast(App.t('Categoria excluída'));
          }
          return;
        }
        const b = ev.target.closest('[data-aj]');
        if (!b) return;
        const a = b.dataset.aj;
        if (a === 'exportar') {
          const blob = new Blob([JSON.stringify(App.exportar(), null, 2)], { type: 'application/json' });
          const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `organizador-${hoje()}.json` });
          document.body.append(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          App.toast(App.t('Arquivo exportado'));
        } else if (a === 'importar-outro') App.importador.abrir();
        else if (a === 'importar') raiz.querySelector('[data-aj-arquivo]').click();
        else if (a === 'restaurar-copia') { // a cópia passa pela mesma validação e pela mesma confirmação de um arquivo
          const c = App.copiaAnterior(), p = c && App.prepararImportacao(c.dados);
          if (!p || !p.ok) { msg(App.t('Não há cópia guardada para restaurar.')); return; }
          importacao = { pronto: p, origem: 'copia', em: c.em };
          redesenhar();
          raiz.querySelector('[data-aj="importar-nao"]').focus();
        } else if (a === 'importar-nao') { importacao = null; redesenhar(); raiz.querySelector('[data-aj="importar"]').focus(); }
        else if (a === 'importar-sim') {
          const { pronto, origem } = importacao || {};
          if (!pronto) return;
          const r = App.aplicarImportacao(pronto); // troca o estado e redesenha a rota: esta tela é refeita
          if (!r.ok) { // os dados mudaram desde que as contagens foram mostradas: mostra as novas e pede a confirmação de novo
            redesenhar();
            App.toast(App.t('Os dados mudaram. Confira as novas contagens e confirme de novo.'));
            return;
          }
          importacao = null;
          App.toast(App.t(!r.copia ? 'A troca foi feita, mas a cópia de segurança não coube no navegador' : origem === 'copia' ? 'Cópia restaurada' : 'Importado'), r.copia ? {} : { ms: 8000 });
        } else if (a === 'restaurar') { confirmando = true; redesenhar(); raiz.querySelector('[data-aj="nao"]').focus(); }
        else if (a === 'nao') { confirmando = false; redesenhar(); raiz.querySelector('[data-aj="restaurar"]').focus(); }
        else if (a === 'sim') { confirmando = false; App.restaurarExemplo(); App.toast(App.t('Exemplo restaurado')); }
      });

      // Aparência: aplica na hora (input) e grava com um pequeno atraso; ao soltar (change) grava já.
      raiz.addEventListener('input', ev => {
        const t = ev.target;
        const p = App.estado.prefs;
        if (t.matches('[data-ap-cor]')) {
          const k = t.dataset.apCor, h = App.u.hex(t.value);
          if (!h) return;
          p[k] = h;
          raiz.querySelector(`[data-ap-val="${k}"]`).textContent = h;
          const sw = t.closest('.sw-mais');
          sw.style.setProperty('--c', h); sw.classList.add('on');
        } else if (t.matches('[data-ap-num]')) {
          const k = t.dataset.apNum, n = Number(t.value);
          if (!Number.isFinite(n)) return;
          p[k] = n;
          t.parentElement.querySelector('output').textContent = n + '%';
        } else return;
        aplicarAparencia();
        atualizarAviso(raiz);
        salvarDepois();
      });

      raiz.addEventListener('change', async ev => {
        const t = ev.target;
        if (t.matches('[data-ap-cor], [data-ap-num]')) { App.salvar(); atualizarAviso(raiz); return; }
        if (t.matches('[data-ap-sel]')) {
          const k = t.dataset.apSel, v = t.value;
          if (k === 'apFonte') { if (v === 'sistema') delete App.estado.prefs[k]; else if (FONTES.some(f => f[0] === v)) App.estado.prefs[k] = v; }
          else if (v === 'padrao') delete App.estado.prefs[k]; else if (Object.hasOwn(ESPACOS, v)) App.estado.prefs[k] = v;
          aplicarAparencia();
          App.salvar();
          return;
        }
        if (t.matches('[data-aj-trava]')) { App.travas.definir(t.dataset.ajTrava, t.checked, t.dataset.ajEscopo); return; }
        if (t.matches('[data-aj-nome]')) {
          App.estado.perfil.nome = t.value.trim();
          App.salvar();
          return;
        }
        if (t.matches('input[name="aj-troca"]')) {
          App.estado.prefs.trocarLista = t.value === 'lista' ? 'lista' : 'manter';
          App.salvar();
          return;
        }
        if (t.matches('input[name="aj-barra"]')) {
          App.estado.prefs.barraLateral = t.value === 'fixa' ? 'fixa' : 'flexivel';
          App.salvar(); // app.js aplica a classe ao ouvir 'mudou'
          return;
        }
        if (t.matches('input[name="aj-tema"]')) {
          App.estado.prefs.tema = t.value;
          App.salvar();
          atualizarAviso(raiz);
          return;
        }
        if (t.matches('[data-aj-vault]')) {
          if (!App.vault.MINUTOS.includes(Number(t.value))) { t.value = String(App.vault.minutos()); return; }
          App.estado.prefs.vaultMinutos = Number(t.value);
          App.salvar();
          return;
        }
        if (t.matches('[data-aj-novo]')) {
          const pref = t.dataset.ajNovo, v = t.value;
          if (pref === 'destinoNovo' ? !DESTINOS.some(d => d[0] === v) : pref === 'lembreteModo' ? !MODOS_LEMBRETE.some(m => m[0] === v) : !App.u.horaOk(v)) { t.value = App.estado.prefs[pref]; return; }
          App.estado.prefs[pref] = v;
          App.salvar();
          return;
        }
        if (t.matches('[data-aj-pref]')) { // idioma, formato de data, relógio: aplica na hora (ver aplicarRegiao em app.js)
          const pref = t.dataset.ajPref;
          const campo = camposRegiao().find(c => c[0] === pref);
          if (!campo || !campo[2].some(o => o[0] === t.value)) return;
          App.estado.prefs[pref] = t.value;
          App.salvar();
          const novo = document.querySelector(`[data-aj-pref="${pref}"]`); // a tela foi refeita: devolve o foco
          if (novo) novo.focus();
          return;
        }
        if (!t.matches('[data-aj-arquivo]')) return;
        const f = t.files[0];
        if (!f) return;
        if (f.size > LIMITE_IMPORTACAO) { msg(App.t('Arquivo inválido.')); t.value = ''; return; }
        try {
          const p = App.prepararImportacao(JSON.parse(await f.text())); // só valida e conta; trocar os dados exige confirmar
          if (p.ok) {
            importacao = { pronto: p, origem: 'arquivo', em: null };
            redesenhar();
            raiz.querySelector('[data-aj="importar-nao"]').focus();
          } else msg(p.erro);
        } catch (err) { msg(App.t('Arquivo inválido.')); }
        t.value = '';
      });
    }
  });

  // O tema mudou (auto acompanha o sistema): o aviso de contraste da página aberta acompanha.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const v = document.querySelector('.ajustes');
    if (v) atualizarAviso(v.parentElement);
  });
})();
