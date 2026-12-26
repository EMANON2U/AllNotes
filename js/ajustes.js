(function () {
  'use strict';
  const { esc, icone, hoje, T } = App.u;

  Object.assign(App.I18N.en, {
    'Notas do Vault': 'Vault notes', 'Este arquivo não traz notas nem pastas: as daqui continuam.': 'This file has no notes or folders: the ones here stay.',
    '{n} notas do Vault daqui serão removidas e o arquivo não as tem. Só voltam por “Restaurar cópia”, que guarda uma posição neste navegador.': '{n} Vault notes here will be removed and the file does not have them. They only come back through “Restore copy”, which keeps one slot in this browser.',
    'Imediatamente': 'Immediately',
    'Com “Imediatamente”, o Vault trava assim que você sai desta tela, troca de aba ou de janela.': 'With “Immediately”, the Vault locks as soon as you leave the screen, switch tab or switch window.',
    'Aparência': 'Appearance', 'Automático': 'Automatic', 'Claro': 'Light', 'Escuro': 'Dark',
    'Seções de Ajustes': 'Settings sections', 'Workspace': 'Workspace',
    'Atalhos': 'Shortcuts', 'Legal': 'Legal',
    'Sem conta: seus dados ficam só neste navegador.': 'No account: your data stays only in this browser.',
    'Tema': 'Theme',
    'Cantos': 'Corners', 'Densidade': 'Density', 'Compacta': 'Compact', 'Ampla': 'Roomy', 'Padrão': 'Default',
    'Fonte': 'Font', 'Padrão (Geist)': 'Default (Geist)', 'Serifada': 'Serif', 'Monoespaçada': 'Monospace', 'Arredondada': 'Rounded', 'Humanista': 'Humanist',
    'Restaurar padrão': 'Restore defaults', 'Aparência restaurada': 'Appearance restored',
    'Digite um e-mail válido, como nome@exemplo.com.': 'Type a valid email, like name@example.com.',
    'Sincronização': 'Sync', 'Baixa um arquivo com tudo, inclusive o Vault cifrado.': 'Downloads a file with everything, including the encrypted Vault.',
    'Seus dados continuam na conta.': 'Your data stays in the account.', 'Apaga a conta e todos os dados dela, em todos os aparelhos.': 'Deletes the account and all its data, on every device.',
    'Excluir conta': 'Delete account', 'Sair dos outros aparelhos': 'Sign out of other devices', 'Sair dos outros': 'Sign out others', 'Encerra a sessão em outros celulares e computadores. O que já foi baixado neles continua lá.': 'Ends the session on other phones and computers. What they already downloaded stays there.', 'As outras sessões foram encerradas.': 'The other sessions were ended.', 'Não foi possível encerrar agora. Tente de novo em instantes.': 'Could not end them now. Try again in a moment.',
    'Restaurar': 'Restore', 'O tema Automático segue o claro ou escuro do seu aparelho.': 'Automatic follows the light or dark setting of your device.',
    'Densidade, fonte e cantos voltam ao original. O tema não muda.': 'Density, font and corners go back to the original. The theme does not change.',
    'Exportar dados': 'Export data', 'Baixa um arquivo com tudo. As notas do Vault vão só como texto cifrado.': 'Downloads a file with everything. Vault notes go only as ciphertext.',
    'Notion, Obsidian, Google Keep, Trello, ClickUp, Todoist e outros. Só adiciona: nada daqui é trocado.': 'Notion, Obsidian, Google Keep, Trello, ClickUp, Todoist and others. Only adds: nothing here is replaced.',
    'Desfazer a importação?': 'Undo the import?', 'Saem daqui {n} registros que vieram de {app}. O que você alterou depois continua.': '{n} records from {app} leave here. What you changed later stays.',
    'Vale em todos os seus aparelhos.': 'It applies to all your devices.', '{app}, {data}: {n} registros.': '{app}, {data}: {n} records.',
    'Troca tudo o que há aqui pelo conteúdo de um arquivo exportado. Você vê as contagens antes de confirmar.': 'Replaces everything here with the contents of an exported file. You see the counts before confirming.',
    'Escolher arquivo': 'Choose file', 'Importar': 'Import',
    'Volta ao estado guardado antes da última troca de dados.': 'Goes back to the state saved before the last data swap.',
    'Isto troca tudo o que há aqui pelos dados de exemplo. O estado de agora fica guardado em “Restaurar cópia”.': 'This replaces everything here with the sample data. The current state is kept under “Restore copy”.',
    'Dados de exemplo': 'Sample data', 'Substitui seus dados pelos de exemplo. A cópia anterior fica guardada.': 'Replaces your data with the sample data. The previous copy is kept.',
    'As tarefas não são apagadas.': 'The tasks are not deleted.',
    '{n} gasto ficará Sem categoria.': '{n} expense will become Uncategorized.', '{n} gastos ficarão Sem categoria.': '{n} expenses will become Uncategorized.',
    'gasto': 'expense', 'gastos': 'expenses',
    '{n} compromisso ficará Sem categoria.': '{n} appointment will become Uncategorized.', '{n} compromissos ficarão Sem categoria.': '{n} appointments will become Uncategorized.',
    'Crie, renomeie, mude a cor e o ícone, reordene ou exclua. Vale para todas as janelas.': 'Create, rename, change color and icon, reorder or delete. Applies to every window.',
    'Editar categoria': 'Edit category',
    'Subir': 'Move up', 'Descer': 'Move down', 'Excluir categoria': 'Delete category',
    'Nenhuma categoria ainda.': 'No categories yet.',
    'Já existe uma categoria com esse nome.': 'A category with that name already exists.',
    'Excluir a categoria “{nome}”?': 'Delete the category “{nome}”?',
    'Nenhuma tarefa usa esta categoria.': 'No task uses this category.',
    '{n} tarefa ficará Sem categoria.': '{n} task will become Uncategorized.', '{n} tarefas ficarão Sem categoria.': '{n} tasks will become Uncategorized.',
    'Redefinir categorias': 'Reset categories', 'Voltar às categorias padrão?': 'Go back to the default categories?',
    '{n} categoria será removida.': '{n} category will be removed.', '{n} categorias serão removidas.': '{n} categories will be removed.',
    'Categorias redefinidas': 'Categories reset',
    'Ícone da biblioteca': 'Library icon', 'Emoji': 'Emoji', 'Imagem PNG ou JPEG': 'PNG or JPEG image', 
    'Emoji inválido.': 'Invalid emoji.', 'Só imagens PNG ou JPEG.': 'Only PNG or JPEG images.', 'A imagem é grande demais.': 'The image is too large.',
    'Não foi possível ler a imagem.': 'Could not read the image.',
    'Lista': 'List',
    'Carro': 'Car', 'Pessoas': 'People', 'Saúde': 'Health', 'Chip': 'Chip', 'Etiqueta': 'Tag', 'Sino': 'Bell', 'Marcador': 'Marker', 'Sol': 'Sun', 'Dinheiro': 'Money',
    'Atalhos de teclado': 'Keyboard shortcuts', 'Atalhos de uma tecla': 'Single-key shortcuts', 'Desligado, só Esc e Ctrl + Z continuam valendo.': 'When off, only Esc and Ctrl + Z keep working.',
    'Os atalhos não funcionam enquanto você digita num campo.': 'Shortcuts do not work while you are typing in a field.',
    'Abre em outra aba.': 'Opens in another tab.',
    'Habilitar Kanban': 'Enable Kanban',
    'Desligado, a janela some do Kanban e da alternância entre Lista e Kanban. Nada é apagado.': 'When off, the window loses its Kanban and the List/Kanban switch. Nothing is deleted.'
  });

  const FONTES = [
    ['sistema', 'Padrão (Geist)', null],
    ['serifa', 'Serifada', 'Georgia, "Times New Roman", serif'],
    ['mono', 'Monoespaçada', 'ui-monospace, "SF Mono", Consolas, monospace'],
    ['arredondada', 'Arredondada', 'ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif'],
    ['humanista', 'Humanista', 'Optima, Candara, "Segoe UI", sans-serif']
  ];
  const CHAVES_AP = ['apCantos', 'apDensidade', 'apFonte'];
  const CHAVES_ANTIGAS = ['apCor', 'apFundo', 'apSuperficie', 'apVidro'];
  const ESPACOS = { compacta: .8, ampla: 1.2 };
  const aplicadas = new Set();
  let assinatura = null;

  function limparAntigas() {
    const p = (App.estado && App.estado.prefs) || null;
    if (p) for (const k of CHAVES_ANTIGAS) if (k in p) delete p[k];
  }
  function aplicarAparencia() {
    const p = (App.estado && App.estado.prefs) || {};
    limparAntigas();
    const sig = JSON.stringify(CHAVES_AP.map(k => p[k]));
    if (sig === assinatura) return;
    assinatura = sig;
    const raiz = document.documentElement;
    const def = (nome, valor) => { raiz.style.setProperty(nome, valor); aplicadas.add(nome); };
    for (const n of aplicadas) raiz.style.removeProperty(n);
    aplicadas.clear();
    if (Number.isFinite(p.apCantos) && p.apCantos >= 0 && p.apCantos <= 200 && p.apCantos !== 100) {
      for (const [n, px] of [['xs', 6], ['s', 10], ['m', 14], ['l', 20]]) def(`--raio-${n}`, `${Math.round(px * p.apCantos) / 100}px`);
    }
    if (Object.hasOwn(ESPACOS, p.apDensidade)) [4, 8, 12, 16, 24, 32].forEach((px, i) => def(`--esp-${i + 1}`, `${Math.round(px * ESPACOS[p.apDensidade])}px`));
    const fonte = FONTES.find(f => f[0] === p.apFonte);
    if (fonte && fonte[2]) def('--fonte', fonte[2]);
  }
  aplicarAparencia();
  App.on('mudou', aplicarAparencia);

  const NOME_ICONE = { janela: 'Janela', lista: 'Lista', estrela: 'Estrela', casa: 'Casa', livro: 'Livro', coracao: 'Coração', carrinho: 'Carrinho', maleta: 'Maleta', raio: 'Raio',
    carro: 'Carro', pessoas: 'Pessoas', saude: 'Saúde', chip: 'Chip', tag: 'Etiqueta', sino: 'Sino', pin: 'Marcador', sol: 'Sol', gastos: 'Dinheiro', pasta: 'Pasta' };
  const nomeIcone = n => App.t(App.u.tem(NOME_ICONE, n) ? NOME_ICONE[n] : n);
  const personalizado = v => typeof v === 'string' && (v.startsWith('emoji:') || v.startsWith('img:'));
  const nomeAtual = v => (!v ? App.t('Sem ícone') : v.startsWith('emoji:') ? App.t('Emoji') : v.startsWith('img:') ? App.t('Imagem') : nomeIcone(v));
  Object.assign(App.I18N.en, { 'Ícone atual': 'Current icon', 'Enviar imagem': 'Upload image', 'Remover ícone': 'Remove icon', 'Sem ícone': 'No icon', 'Imagem': 'Image' });
  const LADOS_IMG = [128, 96, 64, 48];

  async function reduzirImagem(arquivo) {
    if (arquivo.type !== 'image/png' && arquivo.type !== 'image/jpeg') throw new Error('tipo');
    if (arquivo.size > 8 * 1024 * 1024) throw new Error('grande');
    const b = new Uint8Array(await arquivo.slice(0, 4).arrayBuffer());
    const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47, jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (!(png || jpg) || png !== (arquivo.type === 'image/png')) throw new Error('tipo');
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

  let confirmandoCat = null;
  let confirmandoPadrao = false;
  const apiDe = tipo => tipo === 'gasto' ? App.categoriasGasto : App.categorias;
  function abrirCategoria(nome, tipo) {
    const api = apiDe(tipo);
    const cat = nome !== null && (tipo === 'gasto' ? App.categoriasGasto.mapa() : App.estado.categorias)[nome];
    const cor = cat ? cat.cor : App.CORES[api.nomes().length % App.CORES.length];
    const html = `<div class="grupo"><label class="campo pilha"><input name="nome" placeholder="${T('Nome da categoria')}" aria-label="${T('Nome da categoria')}" required maxlength="60" autocomplete="off" value="${esc(nome || '')}"></label></div>
      <div><p class="ghead">${T('Cor')}</p><div class="grupo">${App.corCampo.html(cor)}</div></div>
      <div><p class="ghead">${T('Ícone')}</p><div class="grupo">${App.seletorIcone.html(cat ? cat.icone || '' : '', '')}</div></div>`;
    App.folha({
      titulo: App.t(cat ? 'Editar categoria' : 'Nova categoria'), html, classe: 'folha-edicao',
      aoMontar(dlg, f) {
        App.corCampo.ligar(dlg);
        App.seletorIcone.ligar(dlg);
        f.nome.addEventListener('input', () => f.nome.setCustomValidity(''));
        if (!cat && !App.u.movel()) f.nome.focus();
      },
      aoSalvar(f) {
        const novo = f.nome.value.trim();
        const c = App.corCampo.ler(f);
        if (c === false) return false;
        const recusa = () => { f.nome.setCustomValidity(App.t('Já existe uma categoria com esse nome.')); f.nome.reportValidity(); return false; };
        if (cat) {
          if (!api.renomear(nome, novo)) return recusa();
          api.atualizar(novo, { cor: c, icone: f.icone.value });
        } else {
          const criada = api.criar(novo, { cor: c, icone: f.icone.value });
          if (!criada) return recusa();
        }
        if (App.rota && App.rota.visao === 'ajustes') App.ir('#/ajustes');
      }
    });
  }

  const compromissosSemCategoria = n => (n ? ' ' + T(n === 1 ? '{n} compromisso ficará Sem categoria.' : '{n} compromissos ficarão Sem categoria.', { n }) : '');
  function blocoCategorias() {
    const nomes = App.categorias.nomes(), cats = App.estado.categorias;
    const linha = (nome, i) => {
      const c = cats[nome], n = App.categorias.uso(nome), q = esc(nome);
      const confirma = confirmandoCat === nome ? `<div class="ct-confirma aj-cat-confirma" role="alertdialog" aria-label="${T('Excluir a categoria “{nome}”?', { nome })}">
        <p><strong>${T('Excluir a categoria “{nome}”?', { nome })}</strong></p>
        <p>${n ? T(n === 1 ? '{n} tarefa ficará Sem categoria.' : '{n} tarefas ficarão Sem categoria.', { n }) : T('Nenhuma tarefa usa esta categoria.')}${compromissosSemCategoria(App.categorias.usoCompromissos(nome))} ${T('As tarefas não são apagadas.')}</p>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-cat-acao="excluir-sim" data-cat="${q}">${T('Excluir categoria')}</button>
          <button type="button" class="botao" data-cat-acao="excluir-nao" data-cat="${q}">${T('Cancelar')}</button></div></div>` : '';
      return `<li><div class="aj-cat" style="--c:${App.u.cv(c.cor)}">
        ${c.icone ? `<span class="aj-cat-ic" aria-hidden="true">${App.u.iconeHtml(c.icone)}</span>` : ''}
        <span class="aj-cat-nome"><i class="aj-ponto" aria-hidden="true"></i><span>${q}</span></span><span class="aj-cat-n">${n}</span>
        <span class="aj-cat-acoes">
          <button type="button" class="botao-icone" data-cat-acao="sobe" data-cat="${q}" aria-label="${T('Subir')}: ${q}" title="${T('Subir')}"${i === 0 ? ' disabled' : ''}>${SETA('m5 12.5 5-5 5 5')}</button>
          <button type="button" class="botao-icone" data-cat-acao="desce" data-cat="${q}" aria-label="${T('Descer')}: ${q}" title="${T('Descer')}"${i === nomes.length - 1 ? ' disabled' : ''}>${SETA('m5 7.5 5 5 5-5')}</button>
          <button type="button" class="botao-icone" data-cat-acao="editar" data-cat="${q}" aria-label="${T('Editar')}: ${q}" title="${T('Editar')}">${icone('lapis')}</button>
          <button type="button" class="botao-icone perigo" data-cat-acao="excluir" data-cat="${q}" aria-label="${T('Excluir')}: ${q}" title="${T('Excluir')}">${icone('lixeira')}</button>
        </span></div>${confirma}</li>`;
    };
    return `<section class="aj-grupo"><h2 class="aj-grupo-tit">${T('Categorias')}</h2>
      ${nomes.length ? `<ul class="aj-lista aj-cats">${nomes.map(linha).join('')}</ul>` : `<div class="aj-lista"><p class="aj-vazio">${T('Nenhuma categoria ainda.')}</p></div>`}
      <p class="aj-grupo-desc">${T('Crie, renomeie, mude a cor e o ícone, reordene ou exclua. Vale para todas as janelas.')}</p>
      <div class="ajustes-acoes"><button type="button" class="botao" data-cat-acao="nova">${icone('plus')} ${T('Nova categoria')}</button>
        <button type="button" class="botao" data-cat-acao="padrao">${T('Redefinir categorias')}</button></div>
      ${confirmandoPadrao ? blocoRedefinir() : ''}</section>`;
  }
  const avisoFalha = err => `<p class="aviso" role="alert">${esc(App.t('Esta seção falhou: {msg}', { msg: String((err && err.message) || err) }))}</p>`;
  let confirmandoGasto = null;
  const SETA = d => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  function blocoCategoriasGasto() {
    const cats = App.categoriasGasto.mapa(), nomes = Object.keys(cats);
    const linha = (nome, i) => {
      const c = cats[nome], n = App.categoriasGasto.uso(nome), q = esc(nome);
      const botao = (a, rotulo, corpo, extra = '') => `<button type="button" class="botao-icone${extra}" data-gcat-acao="${a}" data-cat="${q}" aria-label="${T(rotulo)}: ${q}" title="${T(rotulo)}"${(a === 'sobe' && i === 0) || (a === 'desce' && i === nomes.length - 1) ? ' disabled' : ''}>${corpo}</button>`;
      const confirma = confirmandoGasto === nome ? `<div class="ct-confirma aj-cat-confirma" role="alertdialog" aria-label="${T('Excluir a categoria “{nome}”?', { nome })}">
        <p><strong>${T('Excluir a categoria “{nome}”?', { nome })}</strong></p>
        <p>${n ? T(n === 1 ? '{n} gasto ficará Sem categoria.' : '{n} gastos ficarão Sem categoria.', { n }) : T('Nenhum gasto usa esta categoria.')} ${T('Os gastos não são apagados.')}</p>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-gcat-acao="excluir-sim" data-cat="${q}">${T('Excluir categoria')}</button>
          <button type="button" class="botao" data-gcat-acao="excluir-nao" data-cat="${q}">${T('Cancelar')}</button></div></div>` : '';
      return `<li><div class="aj-cat" style="--c:${App.u.cv(c.cor)}">
        ${c.icone ? `<span class="aj-cat-ic" aria-hidden="true">${App.u.iconeHtml(c.icone)}</span>` : ''}
        <span class="aj-cat-nome"><i class="aj-ponto" aria-hidden="true"></i><span>${q}</span></span><span class="aj-cat-n">${n}</span>
        <span class="aj-cat-acoes">${botao('sobe', 'Subir', SETA('m5 12.5 5-5 5 5'))}${botao('desce', 'Descer', SETA('m5 7.5 5 5 5-5'))}${botao('editar', 'Editar', icone('lapis'))}${botao('excluir', 'Excluir', icone('lixeira'), ' perigo')}</span></div>${confirma}</li>`;
    };
    return `<section class="aj-grupo"><h2 class="aj-grupo-tit">${T('Categorias de gastos')}</h2>
      ${nomes.length ? `<ul class="aj-lista aj-cats">${nomes.map(linha).join('')}</ul>` : `<div class="aj-lista"><p class="aj-vazio">${T('Nenhuma categoria ainda.')}</p></div>`}
      <p class="aj-grupo-desc">${T('Usadas só na aba Gastos. Mudar aqui não muda as categorias de tarefas e notas.')}</p>
      <div class="ajustes-acoes"><button type="button" class="botao" data-gcat-acao="nova">${icone('plus')} ${T('Nova categoria de gasto')}</button>
        <button type="button" class="botao" data-gcat-acao="padrao">${T('Restaurar padrão')}</button></div></section>`;
  }
  Object.assign(App.I18N.en, { 'Categorias de gastos': 'Expense categories', 'Nova categoria de gasto': 'New expense category', 'Todas as categorias padrão já estão aqui': 'All default categories are already here', 'Categorias padrão restauradas': 'Default categories restored', 'Nenhum gasto usa esta categoria.': 'No expense uses this category.',
    'Os gastos não são apagados.': 'Expenses are not deleted.', 'Usadas só na aba Gastos. Mudar aqui não muda as categorias de tarefas e notas.': 'Used only on the Expenses tab. Changes here do not affect task and note categories.' });
  function blocoRedefinir() {
    const r = App.categorias.resumoPadrao();
    return `<div class="ct-confirma aj-cat-confirma" role="alertdialog" aria-label="${T('Redefinir categorias')}">
      <p><strong>${T('Voltar às categorias padrão?')}</strong></p>
      <p>${T(r.categorias === 1 ? '{n} categoria será removida.' : '{n} categorias serão removidas.', { n: r.categorias })} ${T(r.tarefas === 1 ? '{n} tarefa ficará Sem categoria.' : '{n} tarefas ficarão Sem categoria.', { n: r.tarefas })}${compromissosSemCategoria(r.compromissos)}</p>
      <div class="ajustes-acoes"><button type="button" class="botao perigo" data-cat-acao="padrao-sim">${T('Redefinir categorias')}</button>
        <button type="button" class="botao" data-cat-acao="padrao-nao">${T('Cancelar')}</button></div></div>`;
  }

  const TEMAS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  const DESTINOS = [['lista', 'Só na Lista'], ['kanban', 'Só no Kanban'], ['ambos', 'Na Lista e no Kanban']];
  const MODOS_LEMBRETE = [['popup', 'Pop-up'], ['sutil', 'Sutil']];
  const SECOES = [['conta', 'Conta'], ['aparencia', 'Aparência'], ['categorias', 'Categorias'], ['workspace', 'Workspace'], ['tarefas', 'Tarefas e lembretes'],
    ['modulos', 'Módulos'], ['atalhos', 'Atalhos'], ['idioma', 'Idioma e região'], ['dados', 'Dados'], ['vault', 'Vault'], ['gcal', 'Google Calendar'], ['legal', 'Legal']];
  const ICONE_SECAO = { conta: 'pessoa', aparencia: 'paleta', categorias: 'tag', workspace: 'janela', tarefas: 'tarefas', atalhos: 'teclado',
    idioma: 'globo', dados: 'dados', vault: 'cadeado', gcal: 'cal', legal: 'doc', modulos: 'janela' };
  const MODULO_DA_SECAO = { vault: 'vault', gcal: 'calendario' };
  Object.assign(App.I18N.en, {
    'Módulos': 'Modules', 'Desativar': 'Turn off', 'Desativar {nome}?': 'Turn off {nome}?', 'Nada é apagado. Ligando de novo, volta como estava.': 'Nothing is deleted. Turn it on again and it comes back as before.', 'Desligado, o módulo some das telas. Nada é apagado. Tarefas ficam sempre ligadas.': 'When off, a module leaves every screen. Nothing is deleted. Tasks are always on.', 'As telas de mês e dia saem do menu.': 'The month and day screens leave the menu.', 'Os compromissos ficam desativados: somem do Início e das buscas e não tocam lembrete.': 'Appointments are turned off: they leave Home and search and no reminder fires.', 'A sincronização com o Google Calendar para.': 'Google Calendar sync stops.', 'As tarefas continuam, com a data delas.': 'Tasks stay, with their dates.', 'A tela de Gastos e o lançamento no Início saem.': 'The Spending screen and quick entry on Home go away.', 'Valor previsto e pagamento saem do formulário de tarefa.': 'Estimate and payment leave the task form.', 'A janela Projetos sai do menu.': 'The Projects window leaves the menu.', 'O campo Projeto sai do formulário de tarefa.': 'The Project field leaves the task form.', 'A tela de Notas, a nota rápida e as notas ligadas saem.': 'The Notes screen, quick note and linked notes go away.', 'O campo de notas dentro da tarefa continua.': 'The notes field inside a task stays.', 'O Vault sai do menu e trava agora.': 'The Vault leaves the menu and locks now.', 'Calendário desligado': 'Calendar is off', 'Gastos desligado': 'Spending is off', 'Projetos desligado': 'Projects is off', 'Notas desligadas': 'Notes are off', 'Vault desligado': 'Vault is off'
  });
  const INFO_MODULO = {
    calendario: ['Calendário', 'Mês, dia e compromissos.', ['As telas de mês e dia saem do menu.', 'Os compromissos ficam desativados: somem do Início e das buscas e não tocam lembrete.', 'A sincronização com o Google Calendar para.', 'As tarefas continuam, com a data delas.']],
    gastos: ['Gastos', 'Lançamentos e valores.', ['A tela de Gastos e o lançamento no Início saem.', 'Valor previsto e pagamento saem do formulário de tarefa.']],
    projetos: ['Projetos', 'Quadro de projetos.', ['A janela Projetos sai do menu.', 'O campo Projeto sai do formulário de tarefa.']],
    notas: ['Notas', 'Pastas, notas e nota rápida.', ['A tela de Notas, a nota rápida e as notas ligadas saem.', 'O campo de notas dentro da tarefa continua.']],
    vault: ['Vault', 'Notas cifradas.', ['O Vault sai do menu e trava agora.']]
  };
  let secao = 'conta';
  let secaoAberta = false;
  let confirmando = false;
  let importacao = null, desfazendo = false;
  const LIMITE_IMPORTACAO = 25 * 1024 * 1024;
  const EXEMPLO_DATA = '2026-12-25';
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
  function blocoImportacao() {
    if (!importacao) return '';
    const { pronto, origem, em } = importacao, r = pronto.resumo, copia = origem === 'copia';
    const linha = (rotulo, c) => `<li><strong>${T(rotulo)}</strong>: ${T('apaga {a}, mantém {m}, novos {n}', { a: c.apaga, m: c.mantem, n: c.novos })}</li>`;
    const temNovidade = c => !!(c.apaga || c.mantem || c.novos);
    const quando = em ? App.u.fmtData(App.u.iso(new Date(em))) : App.t('data desconhecida');
    return `<div class="ct-confirma" role="alertdialog" aria-label="${T(copia ? 'Restaurar a cópia guardada?' : 'Substituir seus dados pelo arquivo?')}">
      <p><strong>${T(copia ? 'Restaurar a cópia guardada?' : 'Substituir seus dados pelo arquivo?')}</strong></p>
      <p>${T(copia ? 'Isto troca tudo o que há aqui pela cópia de {data}. O estado de agora passa a ser a nova cópia.' : 'Isto troca tudo o que há aqui pelo conteúdo do arquivo. O estado de agora fica guardado e pode voltar em “Restaurar cópia”.', { data: quando })}${App.contaAtiva ? ' ' + T('A troca vale em todos os seus aparelhos.') : ''}</p>
      <ul class="aj-contagem">${linha('Itens', r.itens)}${linha('Projetos', r.projetos)}${linha('Janelas', r.janelas)}${temNovidade(r.notas) ? linha('Notas', r.notas) : ''}${temNovidade(r.pastas) ? linha('Pastas', r.pastas) : ''}${r.vault && (r.vault.apaga || r.vault.mantem || r.vault.novos) ? linha('Notas do Vault', r.vault) : ''}</ul>
      ${r.vault && r.vault.apaga ? `<p>${T('{n} notas do Vault daqui serão removidas e o arquivo não as tem. Só voltam por “Restaurar cópia”, que guarda uma posição neste navegador.', { n: r.vault.apaga })}</p>` : ''}
      ${r.semNotas ? `<p>${T('Este arquivo não traz notas nem pastas: as daqui continuam.')}</p>` : ''}
      ${r.descartados ? `<p>${T('{n} registros do arquivo estão com problema e serão ignorados.', { n: r.descartados })}</p>` : ''}
      ${r.trocaVault ? `<p>${T('O Vault daqui também será trocado pelo do arquivo, e a senha dele passa a valer.')}</p>` : ''}
      <div class="ajustes-acoes"><button type="button" class="botao perigo" data-aj="importar-sim">${T(copia ? 'Restaurar cópia' : 'Substituir')}</button>
        <button type="button" class="botao" data-aj="importar-nao">${T('Cancelar')}</button></div></div>`;
  }

  const grupo = (titulo, corpo, desc = '', extra = '') => `<section class="aj-grupo"${extra}>${titulo ? `<h2 class="aj-grupo-tit">${titulo}</h2>` : ''}<div class="aj-lista">${corpo}</div>${desc ? `<p class="aj-grupo-desc">${desc}</p>` : ''}</section>`;
  const linha = (rotulo, controle, dica = '', tag = 'label') => `<${tag} class="aj-linha"><span class="aj-linha-txt"><span class="aj-rotulo">${rotulo}</span>${dica ? `<span class="aj-dica">${dica}</span>` : ''}</span><span class="aj-ctl">${controle}</span></${tag}>`;
  const opcao = (nome, valor, rotulo, marcado) => `<label class="aj-linha aj-opcao"><span class="aj-rotulo">${T(rotulo)}</span><input type="radio" class="aj-marca" name="${nome}" value="${valor}"${marcado ? ' checked' : ''}></label>`;
  const seletor = (attr, opcoes, atual) => `<select class="aj-select" ${attr}>${opcoes.map(([v, txt]) => `<option value="${esc(v)}"${atual === v ? ' selected' : ''}>${esc(txt)}</option>`).join('')}</select>`;
  const acaoLinha = (rotulo, dica, botao) => linha(rotulo, botao, dica, 'div');

  function blocoAparencia() {
    const p = App.estado.prefs;
    const dens = Object.hasOwn(ESPACOS, p.apDensidade) ? p.apDensidade : 'padrao';
    const cantos = Number.isFinite(p.apCantos) ? p.apCantos : 100;
    const tema = `<div class="aj-seg" role="radiogroup" aria-label="${T('Tema')}">${TEMAS.map(([v, r]) => `<label class="aj-seg-op"><input type="radio" name="aj-tema" value="${v}"${p.tema === v ? ' checked' : ''}><span>${T(r)}</span></label>`).join('')}</div>`;
    const corpo = `<div class="aj-linha aj-linha-seg"><span class="aj-rotulo">${T('Tema')}</span>${tema}</div>
      ${linha(T('Densidade'), seletor('data-ap-sel="apDensidade"', [['compacta', App.t('Compacta')], ['padrao', App.t('Padrão')], ['ampla', App.t('Ampla')]], dens))}
      ${linha(T('Fonte'), seletor('data-ap-sel="apFonte"', FONTES.map(([v, nome]) => [v, App.t(nome)]), p.apFonte || 'sistema'))}
      <label class="aj-linha"><span class="aj-rotulo">${T('Cantos')}</span><span class="aj-ctl ap-faixa"><input type="range" data-ap-num="apCantos" min="0" max="200" step="10" value="${cantos}"><output>${cantos}%</output></span></label>
      ${acaoLinha(T('Restaurar padrão'), T('Densidade, fonte e cantos voltam ao original. O tema não muda.'), `<button type="button" class="botao" data-ap-restaurar>${T('Restaurar')}</button>`)}`;
    return grupo(T('Aparência'), corpo, T('O tema Automático segue o claro ou escuro do seu aparelho.'));
  }

  function desenharAjustes(el) {
    const e = App.estado;
    const temCopia = !!App.copiaAnterior();
    if (!SECOES.some(([id]) => id === secao)) secao = 'conta';
    const painel = (id, montar) => {
      let html;
      try { html = typeof montar === 'function' ? montar() : montar; } catch (err) {
        console.error(err);
        html = avisoFalha(err);
      }
      return `<div class="aj-painel" data-painel="${id}"${id === secao ? '' : ' hidden'}>${html}</div>`;
    };
    const atalhos = (App.atalhos && App.atalhos.lista()) || [];
    el.dataset.ajNivel = secaoAberta ? 'secao' : 'lista';
    const dadosBotoes = () => {
      if (importacao) return blocoImportacao();
      const l = [
        acaoLinha(T('Exportar dados'), T('Baixa um arquivo com tudo. As notas do Vault vão só como texto cifrado.'), `<button type="button" class="botao" data-aj="exportar">${T('Exportar')}</button>`),
        acaoLinha(T('Importar de outro app'), T('Notion, Obsidian, Google Keep, Trello, ClickUp, Todoist e outros. Só adiciona: nada daqui é trocado.'), `<button type="button" class="botao" data-aj="importar-outro">${T('Importar')}</button>`),
        acaoLinha(T('Restaurar backup'), T('Troca tudo o que há aqui pelo conteúdo de um arquivo exportado. Você vê as contagens antes de confirmar.'), `<button type="button" class="botao" data-aj="importar">${T('Escolher arquivo')}</button>`)
      ];
      const ultima = App.importador.ultima();
      if (ultima) l.splice(2, 0, desfazendo
        ? `<div class="aj-linha aj-confirma" role="alertdialog" aria-label="${T('Desfazer a importação?')}"><span class="aj-linha-txt"><span class="aj-rotulo">${T('Desfazer a importação?')}</span><span class="aj-dica">${T('Saem daqui {n} registros que vieram de {app}. O que você alterou depois continua.', { n: ultima.restam, app: ultima.app })}${App.contaAtiva ? ' ' + T('Vale em todos os seus aparelhos.') : ''}</span></span><span class="aj-ctl"><button type="button" class="botao perigo" data-aj="desimportar-sim">${T('Desfazer')}</button><button type="button" class="botao" data-aj="desimportar-nao">${T('Cancelar')}</button></span></div>`
        : acaoLinha(T('Desfazer importação'), T('{app}, {data}: {n} registros.', { app: ultima.app, data: App.u.fmtData(App.u.iso(new Date(ultima.em))), n: ultima.restam }), `<button type="button" class="botao" data-aj="desimportar">${T('Desfazer')}</button>`));
      if (temCopia) l.push(acaoLinha(T('Restaurar cópia'), T('Volta ao estado guardado antes da última troca de dados.'), `<button type="button" class="botao" data-aj="restaurar-copia">${T('Restaurar')}</button>`));
      if (!App.contaAtiva) {
        l.push(confirmando
          ? `<div class="aj-linha aj-confirma" role="alertdialog" aria-label="${T('Voltar aos dados de exemplo?')}"><span class="aj-linha-txt"><span class="aj-rotulo">${T('Voltar aos dados de exemplo?')}</span><span class="aj-dica">${T('Isto troca tudo o que há aqui pelos dados de exemplo. O estado de agora fica guardado em “Restaurar cópia”.')}</span></span><span class="aj-ctl"><button type="button" class="botao perigo" data-aj="sim">${T('Restaurar exemplo')}</button><button type="button" class="botao" data-aj="nao">${T('Cancelar')}</button></span></div>`
          : acaoLinha(T('Dados de exemplo'), T('Substitui seus dados pelos de exemplo. A cópia anterior fica guardada.'), `<button type="button" class="botao perigo" data-aj="restaurar">${T('Restaurar exemplo')}</button>`));
      }
      return l.join('');
    };
    el.innerHTML = `
      <div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Ajustes')}</h1>
        <p class="subtitulo">${App.u.pl(App.ativos(e.itens).filter(i => !App.u.ehGasto(i)).length, 'item', 'itens')}${App.ativos(e.itens).some(App.u.ehGasto) ? ' · ' + App.u.pl(App.ativos(e.itens).filter(App.u.ehGasto).length, 'gasto', 'gastos') : ''} · ${App.u.pl(App.ativos(e.projetos).length, 'projeto', 'projetos')} · ${App.u.pl(App.janelas().length, 'janela', 'janelas')}</p></div></div>
      <div class="ajustes">
        <button type="button" class="aj-voltar" data-aj-voltar aria-label="${T('Ajustes')}"><span class="aj-voltar-seta" aria-hidden="true"></span><span>${T('Ajustes')}</span></button>
        <nav class="aj-menu" aria-label="${T('Seções de Ajustes')}">${SECOES.filter(([id]) => !MODULO_DA_SECAO[id] || App.modulos.ligado(MODULO_DA_SECAO[id])).map(([id, nome]) =>
          `<button type="button" data-aj-sec="${id}"${id === secao ? ' aria-current="true"' : ''}><span class="aj-menu-ic" aria-hidden="true">${icone(ICONE_SECAO[id])}</span><span class="aj-menu-nome">${T(nome)}</span></button>`).join('')}</nav>
        <div class="aj-paineis">
          ${painel('conta', () => `${App.contaAtiva ? '<section class="aj-grupo" data-aj-conta></section>' : ''}
            ${grupo(T('Perfil'), linha(T('Seu nome'), `<input type="text" class="aj-texto" data-aj-nome value="${esc(e.perfil.nome)}" autocomplete="name" maxlength="60">`), App.contaAtiva ? '' : T('Sem conta: seus dados ficam só neste navegador.'))}`)}
          ${painel('aparencia', () => blocoAparencia())}
          ${painel('categorias', () => blocoCategorias() + (App.modulos.ligado('gastos') ? blocoCategoriasGasto() : ''))}
          ${painel('modulos', () => grupo(T('Módulos'), linha(T('Tarefas'), `<input type="checkbox" class="chave" checked disabled aria-label="${T('Tarefas')}">`) +
              App.modulos.lista.map(id => linha(T(INFO_MODULO[id][0]), `<input type="checkbox" class="chave" data-aj-modulo="${id}" aria-label="${T(INFO_MODULO[id][0])}"${App.modulos.ligado(id) ? ' checked' : ''}>`)).join(''),
              T('Desligado, o módulo some das telas. Nada é apagado. Tarefas ficam sempre ligadas.')))}
          ${painel('workspace', () => `${grupo(T('Ao trocar de janela'), opcao('aj-troca', 'manter', 'Manter a visualização atual', e.prefs.trocarLista !== 'lista') + opcao('aj-troca', 'lista', 'Sempre abrir em Lista', e.prefs.trocarLista === 'lista'))}
            ${App.travas.escopos().map(a => grupo(esc(a.nome), a.aplica.map(k =>
              linha(T(k === 'layout' ? 'Travar layout' : 'Travar cards'), `<input type="checkbox" class="chave" data-aj-trava="${k}" data-aj-escopo="${esc(a.id)}"${App.travas[k](a.id) ? ' checked' : ''}>`)).join(''))).join('')}
            <p class="aj-grupo-desc aj-solta">${T('Cada janela tem as suas travas.')}</p>`)}
          ${painel('tarefas', () => grupo(T('Tarefas e lembretes'),
              linha(T('Onde criar'), seletor('data-aj-novo="destinoNovo"', DESTINOS.map(([v, r]) => [v, App.t(r)]), e.prefs.destinoNovo)) +
              linha(T('Horário padrão'), `<input type="time" class="aj-texto aj-hora" data-aj-novo="horaPadrao" value="${esc(e.prefs.horaPadrao)}">`) +
              linha(T('Aviso de lembrete'), seletor('data-aj-novo="lembreteModo"', MODOS_LEMBRETE.map(([v, r]) => [v, App.t(r)]), e.prefs.lembreteModo))))}
          ${painel('atalhos', () => grupo('', linha(T('Atalhos de uma tecla'), `<input type="checkbox" class="chave" role="switch" data-aj-atalhos${App.atalhos.ligados() ? ' checked' : ''}>`), T('Desligado, só Esc e Ctrl + Z continuam valendo.')) + grupo(T('Atalhos de teclado'), atalhos.map(([tecla, desc]) => `<div class="aj-linha"><span class="aj-rotulo">${T(desc)}</span><span class="aj-ctl"><kbd class="tecla">${esc(tecla)}</kbd></span></div>`).join(''), T('Os atalhos não funcionam enquanto você digita num campo.')))}
          ${painel('idioma', () => grupo(T('Idioma e região'), camposRegiao().map(([pref, rotulo, opcoes]) =>
              linha(T(rotulo), seletor(`data-aj-pref="${pref}"`, opcoes, e.prefs[pref]))).join('')))}
          ${painel('dados', () => grupo(T('Dados'), `${dadosBotoes()}<input type="file" accept="application/json,.json" hidden data-aj-arquivo>`,
              T(App.contaAtiva ? 'Seus dados ficam neste navegador e sincronizam com a sua conta. Restaurar um backup substitui tudo, em todos os seus aparelhos.' : 'Tudo fica salvo neste navegador. Exporte um arquivo para guardar ou levar para outro lugar.')) + `<p class="aviso" role="status" data-aj-msg></p>`)}
          ${painel('vault', () => grupo(T('Vault'), linha(T('Travar depois de'), `<select class="aj-select" data-aj-vault>${App.vault.MINUTOS.map(m => `<option value="${m}"${App.vault.minutos() === m ? ' selected' : ''}>${m === 0 ? T('Imediatamente') : T('{n} min', { n: m })}</option>`).join('')}</select>`),
              `${T('O Vault trava sozinho depois deste tempo sem uso da tela do Vault. Fora dela, trava em até 1 minuto. Sair e recarregar a página travam na hora.')} ${T('Com “Imediatamente”, o Vault trava assim que você sai desta tela, troca de aba ou de janela.')}`))}
          ${painel('gcal', '<section class="aj-grupo aj-livre" data-aj-gcal></section>')}
          ${painel('legal', () => grupo(T('Legal'),
              `<a class="aj-linha aj-link" href="termos.html" target="_blank" rel="noopener noreferrer"><span class="aj-rotulo">${T('Termos de Uso')}</span><span class="aj-ext" aria-hidden="true"></span></a>
               <a class="aj-linha aj-link" href="privacidade.html" target="_blank" rel="noopener noreferrer"><span class="aj-rotulo">${T('Política de Privacidade')}</span><span class="aj-ext" aria-hidden="true"></span></a>`, T('Abre em outra aba.')))}
        </div>
      </div>`;
    const falhou = (alvo, err) => {
      console.error(err);
      alvo.innerHTML = avisoFalha(err);
    };
    const conta = el.querySelector('[data-aj-conta]');
    if (conta) { try { App.conta.montarAjustes(conta); } catch (err) { falhou(conta, err); } }
    const gc = el.querySelector('[data-aj-gcal]');
    if (gc && App.gcal) { try { App.gcal.montarAjustes(gc); } catch (err) { falhou(gc, err); } }
  }

  App.registrarVisao('ajustes', {
    titulo: 'Ajustes',
    render(el, params) {
      secaoAberta = !!(params && params.secao);
      if (secaoAberta) secao = params.secao;
      confirmando = false;
      importacao = null;
      desfazendo = false;
      confirmandoCat = null;
      confirmandoGasto = null;
      confirmandoPadrao = false;
      const raiz = document.createElement('div');
      el.append(raiz);
      desenharAjustes(raiz);
      if (secaoAberta) raiz.dataset.ajNivel = 'secao';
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

      const comDesfazer = foto => ({ acao: { rotulo: App.t('Desfazer'), fn: () => { App.categorias.restaurar(foto); if (App.rota && App.rota.visao === 'ajustes') redesenhar(); } } });

      const trocarModulo = (id, on) => {
        App.modulos.definir(id, on);
        redesenhar();
        const c = raiz.querySelector(`[data-aj-modulo="${id}"]`);
        if (!c) return;
        c.focus();
        if (App.u.reduzMovimento()) return;
        c.checked = !on;
        void c.offsetWidth;
        c.checked = on;
      };
      const confirmarModulo = id => {
        const [nome, , itens] = INFO_MODULO[id];
        App.folha({
          titulo: App.t('Desativar {nome}?', { nome: App.t(nome) }), salvar: App.t('Desativar'),
          html: `<ul class="aj-avisos">${itens.map(i => `<li>${T(i)}</li>`).join('')}</ul><p class="aj-grupo-desc">${T('Nada é apagado. Ligando de novo, volta como estava.')}</p>`,
          aoSalvar() {
            trocarModulo(id, false);
          }
        });
      };
      raiz.addEventListener('change', ev => {
        const c = ev.target.closest('[data-aj-modulo]');
        if (!c) return;
        const id = c.dataset.ajModulo;
        if (c.checked) return trocarModulo(id, true);
        c.checked = true;
        return confirmarModulo(id);
      });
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
          for (const k of [...CHAVES_AP, ...CHAVES_ANTIGAS]) delete App.estado.prefs[k];
          App.salvar();
          aplicarAparencia();
          redesenhar();
          const b = raiz.querySelector('[data-ap-restaurar]');
          if (b) b.focus();
          App.toast(App.t('Aparência restaurada'));
          return;
        }
        const gb = ev.target.closest('[data-gcat-acao]');
        if (gb) {
          const a = gb.dataset.gcatAcao, nome = gb.dataset.cat;
          const focarG = (acao, n) => { const b = [...raiz.querySelectorAll(`[data-gcat-acao="${acao}"]`)].find(x => x.dataset.cat === n && !x.disabled) || raiz.querySelector('[data-gcat-acao="nova"]'); if (b) b.focus(); };
          if (a === 'padrao') {
            const foto = App.categorias.foto(), n = App.categoriasGasto.restaurarPadrao();
            redesenhar();
            const b = raiz.querySelector('[data-gcat-acao="padrao"]');
            if (b) b.focus();
            if (!n) App.toast(App.t('Todas as categorias padrão já estão aqui'));
            else App.toast(App.t('Categorias padrão restauradas'), comDesfazer(foto));
          }
          else if (a === 'nova') abrirCategoria(null, 'gasto');
          else if (a === 'editar') abrirCategoria(nome, 'gasto');
          else if (a === 'sobe' || a === 'desce') {
            App.categoriasGasto.mover(nome, App.categoriasGasto.nomes().indexOf(nome) + (a === 'sobe' ? -1 : 1));
            redesenhar();
            focarG(a, nome);
          } else if (a === 'excluir') { confirmandoGasto = nome; redesenhar(); focarG('excluir-nao', nome); }
          else if (a === 'excluir-nao') { confirmandoGasto = null; redesenhar(); focarG('excluir', nome); }
          else if (a === 'excluir-sim') {
            confirmandoGasto = null;
            const foto = App.categorias.foto();
            App.categoriasGasto.remover(nome);
            redesenhar();
            App.toast(App.t('Categoria “{titulo}” excluída', { titulo: App.u.curto(nome) }), comDesfazer(foto));
          }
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
            App.toast(App.t('Categorias redefinidas'), comDesfazer(foto));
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
            const foto = App.categorias.foto();
            App.categorias.remover(nome);
            redesenhar();
            App.toast(App.t('Categoria “{titulo}” excluída', { titulo: App.u.curto(nome) }), comDesfazer(foto));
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
        else if (a === 'desimportar') { desfazendo = true; redesenhar(); raiz.querySelector('[data-aj="desimportar-nao"]').focus(); }
        else if (a === 'desimportar-nao') { desfazendo = false; redesenhar(); raiz.querySelector('[data-aj="desimportar"]').focus(); }
        else if (a === 'desimportar-sim') {
          desfazendo = false;
          const lote = App.importador.ultima();
          if (lote) App.importador.desfazer(lote, { copiar: true });
          redesenhar();
          raiz.querySelector('[data-aj="importar-outro"]').focus();
        }
        else if (a === 'importar') raiz.querySelector('[data-aj-arquivo]').click();
        else if (a === 'restaurar-copia') {
          const c = App.copiaAnterior(), p = c && App.prepararImportacao(c.dados);
          if (!p || !p.ok) { msg(App.t('Não há cópia guardada para restaurar.')); return; }
          importacao = { pronto: p, origem: 'copia', em: c.em };
          redesenhar();
          raiz.querySelector('[data-aj="importar-nao"]').focus();
        } else if (a === 'importar-nao') { importacao = null; redesenhar(); raiz.querySelector('[data-aj="importar"]').focus(); }
        else if (a === 'importar-sim') {
          const { pronto, origem } = importacao || {};
          if (!pronto) return;
          const r = App.aplicarImportacao(pronto);
          if (!r.ok) {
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

      raiz.addEventListener('input', ev => {
        const t = ev.target;
        const p = App.estado.prefs;
        if (t.matches('[data-ap-num]')) {
          const k = t.dataset.apNum, n = Number(t.value);
          if (!Number.isFinite(n)) return;
          p[k] = n;
          t.parentElement.querySelector('output').textContent = n + '%';
        } else return;
        aplicarAparencia();
        salvarDepois();
      });

      const salva = () => App.toast(App.t('Preferência salva'), { ms: 1600 });
      raiz.addEventListener('change', async ev => {
        const t = ev.target;
        if (t.matches('[data-ap-num]')) { App.salvar(); return; }
        if (t.matches('[data-ap-sel]')) {
          const k = t.dataset.apSel, v = t.value;
          if (k === 'apFonte') { if (v === 'sistema') delete App.estado.prefs[k]; else if (FONTES.some(f => f[0] === v)) App.estado.prefs[k] = v; }
          else if (v === 'padrao') delete App.estado.prefs[k]; else if (Object.hasOwn(ESPACOS, v)) App.estado.prefs[k] = v;
          aplicarAparencia();
          App.salvar();
          return;
        }
        if (t.matches('[data-aj-trava]')) { App.travas.definir(t.dataset.ajTrava, t.checked, t.dataset.ajEscopo); salva(); return; }
        if (t.matches('[data-aj-atalhos]')) {
          if (t.checked) delete App.estado.prefs.atalhosTecla; else App.estado.prefs.atalhosTecla = false;
          App.salvar();
          redesenhar();
          raiz.querySelector('[data-aj-atalhos]').focus();
          salva();
          return;
        }
        if (t.matches('[data-aj-nome]')) {
          App.estado.perfil.nome = t.value.trim();
          App.salvar();
          salva();
          return;
        }
        if (t.matches('input[name="aj-troca"]')) {
          App.estado.prefs.trocarLista = t.value === 'lista' ? 'lista' : 'manter';
          App.salvar();
          salva();
          return;
        }
        if (t.matches('input[name="aj-tema"]')) {
          App.estado.prefs.tema = t.value;
          App.salvar();
          return;
        }
        if (t.matches('[data-aj-vault]')) {
          if (!App.vault.MINUTOS.includes(Number(t.value))) { t.value = String(App.vault.minutos()); return; }
          App.estado.prefs.vaultMinutos = Number(t.value);
          App.salvar();
          salva();
          return;
        }
        if (t.matches('[data-aj-novo]')) {
          const pref = t.dataset.ajNovo, v = t.value;
          if (pref === 'destinoNovo' ? !DESTINOS.some(d => d[0] === v) : pref === 'lembreteModo' ? !MODOS_LEMBRETE.some(m => m[0] === v) : !App.u.horaOk(v)) { t.value = App.estado.prefs[pref]; return; }
          App.estado.prefs[pref] = v;
          App.salvar();
          salva();
          return;
        }
        if (t.matches('[data-aj-pref]')) {
          const pref = t.dataset.ajPref;
          const campo = camposRegiao().find(c => c[0] === pref);
          if (!campo || !campo[2].some(o => o[0] === t.value)) return;
          App.estado.prefs[pref] = t.value;
          App.salvar();
          const novo = document.querySelector(`[data-aj-pref="${pref}"]`);
          if (novo) novo.focus();
          return;
        }
        if (!t.matches('[data-aj-arquivo]')) return;
        const f = t.files[0];
        if (!f) return;
        if (f.size > LIMITE_IMPORTACAO) { msg(App.t('Arquivo inválido.')); t.value = ''; return; }
        try {
          const p = App.prepararImportacao(JSON.parse(await f.text()));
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
})();
