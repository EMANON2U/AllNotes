(function () {
  'use strict';
  const { esc, icone, cv, pastel, pl, T, norm } = App.u;

  Object.assign(App.I18N.en, {
    'Pastas': 'Folders', 'nota': 'note', 'pasta': 'folder', 'pastas': 'folders',
    'Nota': 'Note', 'Nova pasta': 'New folder', 'Editar pasta': 'Edit folder', 'Excluir pasta': 'Delete folder',
    'Nome da pasta': 'Folder name', 'Sem pasta': 'No folder', 'Filtrar notas': 'Filter notes',
    'Escreva a primeira nota ou crie uma pasta para começar organizado.': 'Write your first note, or create a folder to start organized.',
    'Nenhuma nota nesta pasta.': 'No notes in this folder.', 'O que você escrever aqui fica guardado nesta pasta.': 'Whatever you write here is kept in this folder.',
    'Nenhuma nota sem pasta.': 'No notes without a folder.', 'Ver todas': 'See all',
    'Confira a grafia ou busque em todas as notas.': 'Check the spelling or search all notes.', 'Buscar em todas as notas': 'Search all notes',
    'Confira a grafia ou tente outra palavra.': 'Check the spelling or try another word.',
    'Mostrar mais {n}': 'Show {n} more', 'Fixada': 'Pinned', 'Fixar': 'Pin', 'Desafixar': 'Unpin',
    'Opções da pasta {nome}': 'Options for folder {nome}', 'Opções da nota {nome}': 'Options for note {nome}',
    'Nova nota nesta pasta': 'New note in this folder', 'Mover para antes': 'Move earlier', 'Mover para depois': 'Move later',
    'Pasta criada': 'Folder created', 'Pasta “{titulo}” excluída': 'Folder “{titulo}” deleted', 'Nota “{titulo}” excluída': 'Note “{titulo}” deleted',
    'Excluir a pasta “{nome}”?': 'Delete the folder “{nome}”?', 'A pasta está vazia.': 'The folder is empty.',
    'A nota dela não é apagada: fica em “Sem pasta”.': 'Its note is not deleted: it stays under “No folder”.',
    'As {n} notas dela não são apagadas: ficam em “Sem pasta”.': 'Its {n} notes are not deleted: they stay under “No folder”.',
    'A pasta fica 30 dias na Lixeira. Restaurar a pasta devolve as notas a ela.': 'The folder stays in the Trash for 30 days. Restoring it puts the notes back in it.',
    'A pasta fica 30 dias na Lixeira.': 'The folder stays in the Trash for 30 days.',
    'Excluir nota': 'Delete note', 'Texto da nota': 'Note text', 'Modo de edição': 'Editing mode',
    'Salvo': 'Saved', 'Salvando…': 'Saving…', 'Não coube neste navegador': 'Did not fit in this browser', 'Editada em {data}, {hora}': 'Edited on {data}, {hora}',
    'O texto não coube: cada nota guarda até 200 KB. Continue em outra nota.': 'The text did not fit: each note holds up to 200 KB. Continue in another note.',
    'Pasta não encontrada': 'Folder not found', 'Nota não encontrada': 'Note not found',
    'O banco ainda não aceita notas e pastas: elas ficam neste navegador e não sincronizam. O dono do site precisa rodar de novo supabase/schema.sql e recarregar a página.': 'The database does not accept notes and folders yet: they stay in this browser and do not sync. The site owner must run supabase/schema.sql again and reload the page.'
  });

  const MAX_BYTES = App.u.NOTA_MAX, FOLGA_TITULO = 1500, SEM_CONTAR = 30000, MAX_TITULO = 200, MAX_NOME = 60, POR_PAGINA = 60, ESPERA = 600;
  const codif = new TextEncoder();
  const { achar, toque } = App.u;
  const limpo = s => { const t = String(s ?? '').replace(/\u0000/g, ''); return typeof t.toWellFormed === 'function' ? t.toWellFormed() : t; };
  const tituloDe = n => n.titulo || App.t('Sem título');

  App.pastas = {
    ativas: () => App.ativos(App.estado.pastas).sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || App.u.alfa(a.nome, b.nome)),
    ativa: id => { const p = id ? achar(App.estado.pastas, id) : null; return p && !p.excluidoEm ? p : null; },
    notas: id => App.ativos(App.estado.notas).filter(n => !n.modelo && n.pastaId === id),
    criar({ nome, cor, icone: ic } = {}) {
      const agora = App.u.agora();
      const p = { id: App.u.id('pa'), nome: limpo(nome).trim().slice(0, MAX_NOME), cor: cor || 'blue', icone: App.u.iconeOk(ic) ? ic : 'pasta',
        ordem: App.estado.pastas.reduce((m, x) => Math.max(m, x.ordem || 0), 0) + 1, criadoEm: agora, atualizadoEm: agora, excluidoEm: null };
      App.estado.pastas.push(p);
      App.salvar();
      return p;
    },
    atualizar(id, patch) {
      const p = achar(App.estado.pastas, id);
      if (!p) return null;
      toque(Object.assign(p, patch));
      App.salvar();
      return p;
    },
    mover(id, passo) {
      const lista = App.pastas.ativas(), de = lista.findIndex(p => p.id === id), para = de + passo;
      if (de < 0 || para < 0 || para >= lista.length) return false;
      [lista[de], lista[para]] = [lista[para], lista[de]];
      lista.forEach((p, i) => { if (p.ordem !== i + 1) { p.ordem = i + 1; toque(p); } });
      App.salvar();
      return true;
    },
    excluir(id) {
      const p = App.pastas.ativa(id);
      if (!p) return;
      p.excluidoEm = App.u.agora();
      toque(p);
      App.salvar();
      App.toastDesfazer(App.t('Pasta “{titulo}” excluída', { titulo: App.u.curto(p.nome) }), () => { App.pastas.restaurar(id); App.realcar(id, { rolar: false }); });
    },
    restaurar: id => { App.pastas.atualizar(id, { excluidoEm: null }); }
  };

  App.notas = {
    ativas: () => App.ativos(App.estado.notas).filter(n => !n.modelo).sort((a, b) => Number(!!b.fixada) - Number(!!a.fixada) || App.u.ms(b.atualizadoEm) - App.u.ms(a.atualizadoEm)),
    pastaDe: n => App.pastas.ativa(n.pastaId),
    criar(dados = {}) {
      const agora = App.u.agora();
      const n = { id: App.u.id('n'), pastaId: dados.pastaId || null, titulo: limpo(dados.titulo).trim().slice(0, MAX_TITULO), texto: limpo(dados.texto), fixada: !!dados.fixada,
        ligacoes: App.u.ligacoesLimpas(dados.ligacoes), criadoEm: agora, atualizadoEm: agora, excluidoEm: null };
      if (dados.modelo) n.modelo = dados.modelo;
      App.estado.notas.push(n);
      App.salvar();
      return n;
    },
    atualizar(id, patch) {
      const n = achar(App.estado.notas, id);
      if (!n) return null;
      toque(Object.assign(n, patch));
      App.salvar();
      return n;
    },
    excluir(id) {
      const n = achar(App.estado.notas, id);
      if (!n || n.excluidoEm) return;
      App.notas.atualizar(id, { excluidoEm: App.u.agora() });
      App.toastDesfazer(App.t(n.modelo ? 'Modelo “{titulo}” excluído' : 'Nota “{titulo}” excluída', { titulo: App.u.curto(tituloDe(n)) }), () => { App.notas.restaurar(id); App.realcar(id, { rolar: false }); });
    },
    restaurar: id => { App.notas.atualizar(id, { excluidoEm: null }); },
    ligar(id, t, alvoId, on = true) {
      const n = achar(App.estado.notas, id);
      const nova = n && App.ligacoes.trocar(n.ligacoes, t, alvoId, on);
      if (!nova) return false;
      if (nova.length !== n.ligacoes.length) App.notas.atualizar(id, { ligacoes: nova });
      return true;
    },
    apagar(id) {
      App.estado.notas = App.estado.notas.filter(n => n.id !== id);
      App.salvar();
    },
    nova() {
      const p = App.rota ? App.rota.params : {};
      const n = p.notaId ? achar(App.estado.notas, p.notaId) : null;
      const pasta = App.pastas.ativa(p.pastaId || (n && n.pastaId));
      App.ir('#/notas/nova' + (pasta ? '/' + encodeURIComponent(pasta.id) : ''));
    },
    menuPasta, menuNota
  };

  let atual = null;

  const procurados = new WeakMap();
  function textoDeBusca(n) {
    const c = procurados.get(n);
    if (c && c.titulo === n.titulo && c.texto === n.texto) return c.junto;
    const junto = norm(`${n.titulo}\n${n.texto}`);
    procurados.set(n, { titulo: n.titulo, texto: n.texto, junto });
    return junto;
  }
  const ANTES_DO_TERMO = 24;
  function resumoAchado(texto, termo) {
    const normal = resumoDe(texto);
    if (!termo || normal.length <= ANTES_DO_TERMO) return normal;
    const q = norm(termo), cedo = norm(normal).indexOf(q);
    if ((cedo >= 0 && cedo <= ANTES_DO_TERMO) || !norm(texto).includes(q)) return normal;
    for (const [p, f] of App.u.acharTermo(texto, termo).slice(0, 5)) {
      let ini = Math.max(0, p - ANTES_DO_TERMO);
      const espaco = ini ? texto.slice(ini, p).search(/\s/) : -1;
      if (espaco >= 0) ini += espaco + 1;
      const trecho = resumoDe(texto.slice(ini, f + 400));
      if (norm(trecho).includes(q)) return (ini ? '…' : '') + trecho;
    }
    return normal;
  }
  function resumoDe(texto) {
    return texto.slice(0, 600)
      .replace(/^\s*(?:```|~~~).*$/gm, '').replace(/^\s*([-*_])\1{2,}\s*$/gm, '')
      .replace(/^\s*(?:#{1,6}\s+|(?:>\s?)+|(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)/gm, '')
      .replace(/\[([^\]\n]+)\]\([^)\s]*\)/g, '$1').replace(/\*\*|__|~~|`/g, '').replace(/(^|\s)[*_](?=\S)|(\S)[*_](?=\s|$)/g, '$1$2')
      .replace(/\s+/g, ' ').trim().slice(0, 180);
  }
  const quando = iso => App.u.rotuloData(App.u.iso(new Date(iso)));

  const focarDepois = chave => setTimeout(() => { if (atual && atual.raiz.isConnected) App.u.focarChave(atual.raiz, chave, { preventScroll: true }); }, 0);
  function menuPasta(id) {
    const p = App.pastas.ativa(id);
    if (!p) return null;
    const lista = App.pastas.ativas(), i = lista.findIndex(x => x.id === id);
    const mover = passo => () => { App.pastas.mover(id, passo); focarDepois('pm:' + id); };
    return [
      { rotulo: App.t('Abrir'), fn: () => App.ir(App.u.rotaPasta(id)) },
      { rotulo: App.t('Editar pasta'), fn: () => abrirPasta(p) },
      { rotulo: App.t('Nova nota nesta pasta'), fn: () => App.ir(`#/notas/nova/${encodeURIComponent(id)}`) },
      i > 0 ? { rotulo: App.t('Mover para antes'), fn: mover(-1) } : null,
      i < lista.length - 1 ? { rotulo: App.t('Mover para depois'), fn: mover(1) } : null,
      'sep',
      { rotulo: App.t('Excluir pasta'), perigo: true, fn: () => confirmarPasta(id) }
    ];
  }
  function menuNota(id) {
    const n = achar(App.estado.notas, id);
    if (!n || n.excluidoEm) return null;
    return [
      { rotulo: App.t('Abrir'), fn: () => App.ir(App.u.rotaNota(id)) },
      { rotulo: App.t(n.fixada ? 'Desafixar' : 'Fixar'), fn: () => { App.notas.atualizar(id, { fixada: !n.fixada }); focarDepois('nm:' + id); } },
      { rotulo: App.t('Salvar como modelo'), fn: () => App.modelos.deNota(id) },
      'sep',
      { rotulo: App.t('Excluir'), perigo: true, fn: () => App.notas.excluir(id) }
    ];
  }

  function abrirPasta(pasta) {
    const cor = pasta ? pasta.cor : App.CORES[App.pastas.ativas().length % App.CORES.length];
    App.folha({
      titulo: App.t(pasta ? 'Editar pasta' : 'Nova pasta'), classe: 'folha-edicao',
      html: `<div class="grupo"><label class="campo pilha"><input name="nome" placeholder="${T('Nome da pasta')}" aria-label="${T('Nome da pasta')}" required maxlength="${MAX_NOME}" autocomplete="off" value="${esc(pasta ? pasta.nome : '')}"></label></div>
        <div><p class="ghead">${T('Cor')}</p><div class="grupo">${App.corCampo.html(cor)}</div></div>
        <div><p class="ghead">${T('Ícone')}</p><div class="grupo">${App.seletorIcone.html(pasta ? pasta.icone : 'pasta', 'pasta')}</div></div>
        ${pasta ? `<div class="rodape-acoes"><button type="button" class="link perigo" data-excluir>${T('Excluir pasta')}</button></div>` : ''}`,
      aoMontar(dlg, f) {
        const validar = () => f.nome.setCustomValidity(f.nome.value.trim() ? '' : App.t('Escreva um nome.'));
        f.nome.addEventListener('input', validar);
        validar();
        App.corCampo.ligar(dlg);
        App.seletorIcone.ligar(dlg);
        const ex = dlg.querySelector('[data-excluir]');
        if (ex) ex.addEventListener('click', () => { dlg.close(); confirmarPasta(pasta.id); });
        if (!pasta && !App.u.movel()) f.nome.focus();
      },
      aoSalvar(f) {
        const nome = limpo(f.nome.value).trim(), c = App.corCampo.ler(f);
        if (!nome || c === false) return false;
        const dados = { nome, cor: c || 'blue', icone: App.u.iconeOk(f.icone.value) ? f.icone.value : 'pasta' };
        const salva = pasta ? App.pastas.atualizar(pasta.id, dados) : App.pastas.criar(dados);
        App.toast(App.t(pasta ? 'Alterações salvas' : 'Pasta criada'));
        if (salva) App.realcar(salva.id);
      }
    });
  }
  function confirmarPasta(id) {
    const p = App.pastas.ativa(id);
    if (!p) return;
    const n = App.pastas.notas(id).length;
    App.folha({
      titulo: App.t('Excluir pasta'), salvar: App.t('Excluir'), classe: 'folha-edicao nt-folha-excluir',
      html: `<div class="nt-confirma"><p><strong>${T('Excluir a pasta “{nome}”?', { nome: p.nome })}</strong></p>
        <p>${T(n === 0 ? 'A pasta está vazia.' : n === 1 ? 'A nota dela não é apagada: fica em “Sem pasta”.' : 'As {n} notas dela não são apagadas: ficam em “Sem pasta”.', { n })}</p>
        <p>${T(n ? 'A pasta fica 30 dias na Lixeira. Restaurar a pasta devolve as notas a ela.' : 'A pasta fica 30 dias na Lixeira.')}</p></div>`,
      aoSalvar() {
        if (App.rota && App.rota.params.pastaId === id) App.ir('#/notas');
        App.pastas.excluir(id);
      }
    });
  }

  const MAIS = icone('mais');
  function cartaoPasta(p, contagem) {
    const id = esc(p.id);
    return `<li class="nt-pasta" data-id="${id}" style="--c:${cv(p.cor)};--p:${pastel(p.cor)}">
      <a class="nt-pasta-a nt-link" href="${esc(App.u.rotaPasta(p.id))}" data-foco="pa:${id}"><span class="nt-pasta-ic" aria-hidden="true">${App.u.iconeHtml(p.icone)}</span>
        <span class="nt-pasta-nome">${App.u.marcar(p.nome, App.busca)}</span><span class="nt-pasta-n">${pl(contagem.get(p.id) || 0, 'nota', 'notas')}</span></a>
      <button type="button" class="nt-mais" data-acao="menu-pasta" data-foco="pm:${id}" aria-haspopup="menu" aria-label="${T('Opções da pasta {nome}', { nome: p.nome })}">${MAIS}</button></li>`;
  }
  function linhaNota(n, comPasta) {
    const id = esc(n.id), p = comPasta ? App.notas.pastaDe(n) : null, resumo = resumoAchado(n.texto, App.busca);
    return `<li class="nt-linha" data-id="${id}">
      <a class="nt-abrir nt-link" href="${esc(App.u.rotaNota(n.id))}" data-foco="na:${id}">
        <span class="nt-tit">${n.fixada ? `<span class="nt-pino">${icone('fixar')}<span class="visually-hidden">${T('Fixada')}: </span></span>` : ''}<span class="nt-tit-txt">${n.titulo ? App.u.marcar(n.titulo, App.busca) : esc(tituloDe(n))}</span></span>
        ${resumo ? `<span class="nt-resumo">${App.u.marcar(resumo, App.busca)}</span>` : ''}
        <span class="nt-meta">${p ? `<span class="nt-onde" style="--c:${cv(p.cor)}"><i aria-hidden="true"></i><span>${esc(p.nome)}</span></span>` : ''}<span>${esc(quando(n.atualizadoEm))}</span></span></a>
      <button type="button" class="nt-mais" data-acao="menu-nota" data-foco="nm:${id}" aria-haspopup="menu" aria-label="${T('Opções da nota {nome}', { nome: tituloDe(n) })}">${MAIS}</button></li>`;
  }
  const recusado = () => !!App.sync && App.sync.tiposRecusados().some(t => t === 'nota' || t === 'pasta');
  const blocoRecusa = () => (recusado() ? `<p class="nt-aviso" role="status">${T('O banco ainda não aceita notas e pastas: elas ficam neste navegador e não sincronizam. O dono do site precisa rodar de novo supabase/schema.sql e recarregar a página.')}</p>` : '');

  function vazio(pasta, total) {
    const nova = `<button type="button" class="botao primario" data-acao="nova" data-foco="v:nova">${icone('plus')}${T('Nova nota')}</button>`;
    if (App.busca) return `<div class="vazio">${icone('search')}<p class="vazio-tit">${T('Nada encontrado para “{termo}”.', { termo: App.busca })}</p>
      <p class="vazio-txt">${T(pasta ? 'Confira a grafia ou busque em todas as notas.' : 'Confira a grafia ou tente outra palavra.')}</p>
      ${pasta ? `<button type="button" class="botao" data-acao="buscar-todas">${T('Buscar em todas as notas')}</button>` : ''}<button type="button" class="botao" data-acao="limpar-busca" data-foco="v:limpar">${T('Limpar busca')}</button></div>`;
    if (pasta) return `<div class="vazio">${App.u.iconeHtml(pasta.icone)}<p class="vazio-tit">${T('Nenhuma nota nesta pasta.')}</p><p class="vazio-txt">${T('O que você escrever aqui fica guardado nesta pasta.')}</p>${nova}</div>`;
    if (total) return `<div class="vazio-mini"><p>${T('Nenhuma nota sem pasta.')}</p><button type="button" class="link forte" data-acao="filtro" data-f="">${T('Ver todas')}</button></div>`;
    return `<div class="vazio">${icone('doc')}<p class="vazio-tit">${T('Nenhuma nota ainda.')}</p><p class="vazio-txt">${T('Escreva a primeira nota ou crie uma pasta para começar organizado.')}</p>${nova}<button type="button" class="botao" data-acao="importar" data-foco="v:importar">${T('Importar de outro app')}</button></div>`;
  }

  function desenhar() {
    const { raiz, pastaId } = atual;
    const pasta = pastaId ? App.pastas.ativa(pastaId) : null;
    if (pastaId && !pasta) return;
    atual.busca = App.busca;
    const q = norm(App.busca), todas = App.notas.ativas(), pastas = App.pastas.ativas();
    const contagem = new Map();
    for (const n of todas) contagem.set(n.pastaId, (contagem.get(n.pastaId) || 0) + 1);
    const escopo = pasta ? todas.filter(n => n.pastaId === pasta.id) : todas;
    const achadas = q ? escopo.filter(n => textoDeBusca(n).includes(q)) : escopo;
    const soltas = achadas.filter(n => !App.notas.pastaDe(n));
    if (!pastas.length || pasta) atual.filtro = '';
    const lista = atual.filtro ? soltas : achadas;
    const visiveis = lista.slice(0, atual.limite), resto = lista.length - visiveis.length;
    const pastasVistas = q ? pastas.filter(p => norm(p.nome).includes(q)) : pastas;

    const foco = App.u.chaveFoco(raiz);
    const botaoModelos = `<button type="button" class="botao nt-modelos" data-acao="modelos" data-foco="mod">${icone('copy')}${T('Modelos')}</button>`;
    const cabeca = pasta
      ? `<div class="cabeca"><div class="cabeca-txt">
          <nav class="migalhas" aria-label="${T('Você está em')}"><a href="#/notas" data-foco="mig">${T('Notas')}</a><span class="sep" aria-hidden="true">/</span><span aria-current="page">${esc(pasta.nome)}</span></nav>
          <div class="nt-pasta-topo" style="--c:${cv(pasta.cor)};--p:${pastel(pasta.cor)}"><span class="nt-pasta-ic" aria-hidden="true">${App.u.iconeHtml(pasta.icone)}</span><h1 class="titulo-pagina">${esc(pasta.nome)}</h1></div>
          <p class="subtitulo">${q ? pl(achadas.length, 'resultado', 'resultados') : pl(escopo.length, 'nota', 'notas')}</p></div>
          <div class="cabeca-ctl">${botaoModelos}<button type="button" class="botao-icone" data-acao="editar-pasta" data-foco="pe" aria-label="${T('Editar pasta')}" title="${T('Editar pasta')}">${icone('lapis')}</button></div></div>`
      : `<div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Notas')}</h1>
          <p class="subtitulo">${q ? pl(achadas.length + pastasVistas.length, 'resultado', 'resultados') : `${pl(todas.length, 'nota', 'notas')} · ${pl(pastas.length, 'pasta', 'pastas')}`}</p></div>
          <div class="cabeca-ctl">${botaoModelos}</div></div>`;
    const secaoPastas = pasta || (q && !pastasVistas.length) ? '' : `<section class="nt-secao" data-mov="s:pastas" aria-labelledby="nt-h-pastas"><h2 id="nt-h-pastas">${T('Pastas')}</h2>
        <ul class="nt-grade">${pastasVistas.map(p => cartaoPasta(p, contagem)).join('')}${q ? '' : `<li class="nt-nova-li" data-mov="nova"><button type="button" class="nt-nova" data-acao="nova-pasta" data-foco="np">${icone('plus')}<span>${T('Nova pasta')}</span></button></li>`}</ul></section>`;
    const pilula = (f, rotulo, n) => `<button type="button" class="pilula ${atual.filtro === f ? 'on' : ''}" data-acao="filtro" data-f="${f}" data-foco="f:${f}" aria-pressed="${atual.filtro === f}">${T(rotulo)}<span class="n">${n}</span></button>`;
    const topoNotas = pasta ? '' : `<div class="nt-secao-topo"><h2 id="nt-h-notas">${T('Notas')}</h2>
        ${pastas.length && achadas.length ? `<div class="pilulas" role="group" aria-label="${T('Filtrar notas')}">${pilula('', 'Todas', achadas.length)}${pilula('soltas', 'Sem pasta', soltas.length)}</div>` : ''}</div>`;
    const corpo = lista.length
      ? `<ul class="nt-lista">${visiveis.map(n => linhaNota(n, !pasta)).join('')}</ul>${resto ? `<div class="nt-resto"><button type="button" class="botao" data-acao="mais" data-foco="mais">${T('Mostrar mais {n}', { n: Math.min(resto, POR_PAGINA) })}</button></div>` : ''}`
      : q && pastasVistas.length && !pasta ? '' : vazio(pasta, todas.length);
    const secaoNotas = !corpo ? '' : `<section class="nt-secao" data-mov="s:notas" ${pasta ? `aria-label="${T('Notas')}"` : 'aria-labelledby="nt-h-notas"'}>${topoNotas}${corpo}</section>`;
    raiz.innerHTML = `${cabeca}${blocoRecusa()}${secaoPastas}${secaoNotas}`;
    App.u.focarChave(raiz, foco, { preventScroll: true });
  }

  function clicar(ev) {
    const b = ev.target.closest('[data-acao]');
    if (!b || !atual) return;
    const { acao } = b.dataset, li = b.closest('[data-id]');
    if (acao === 'importar') App.importador.abrir();
    else if (acao === 'menu-pasta' || acao === 'menu-nota') {
      const r = b.getBoundingClientRect();
      App.menu.abrir(r.right - 200, r.bottom + 4, acao === 'menu-pasta' ? menuPasta(li.dataset.id) : menuNota(li.dataset.id), b);
    } else if (acao === 'nova') App.notas.nova();
    else if (acao === 'nova-pasta') abrirPasta(null);
    else if (acao === 'modelos') { const { pastaId } = atual; App.modelos.abrir('nota', id => App.modelos.novaNota(id, pastaId)); }
    else if (acao === 'editar-pasta') abrirPasta(App.pastas.ativa(atual.pastaId));
    else if (acao === 'filtro') { atual.filtro = b.dataset.f; atual.limite = POR_PAGINA; desenhar(); if (!atual.raiz.contains(document.activeElement)) App.u.focarChave(atual.raiz, 'f:' + atual.filtro); }
    else if (acao === 'mais') {
      const antes = atual.limite;
      atual.limite += POR_PAGINA;
      desenhar();
      const prox = atual.raiz.querySelectorAll('.nt-linha .nt-abrir')[antes];
      if (prox) prox.focus({ preventScroll: true });
    } else if (acao === 'buscar-todas') App.ir('#/notas');
    else if (acao === 'limpar-busca') { App.limparBusca(); App.emit('mudou'); }
  }

  App.registrarVisao('notas', {
    titulo: 'Notas',
    render(el, params) {
      const raiz = document.createElement('div');
      raiz.className = 'visao-notas';
      el.append(raiz);
      atual = { raiz, pastaId: params.pastaId || null, filtro: '', limite: POR_PAGINA };
      raiz.addEventListener('click', clicar);
      desenhar();
    }
  });

  let ed = null;
  const ligacoesEd = () => { const n = ed.id && achar(App.estado.notas, ed.id); return n ? n.ligacoes : ed.ligacoes; };
  function ligarNaNota(meu, t, id, on) {
    if (meu.id && achar(App.estado.notas, meu.id)) {
      const certo = App.notas.ligar(meu.id, t, id, on);
      if (certo && ed === meu) estadoEd(App.t('Salvo'));
      return certo;
    }
    const nova = ed === meu && App.ligacoes.trocar(meu.ligacoes, t, id, on);
    if (!nova) return false;
    meu.ligacoes = nova;
    pintarEd();
    return true;
  }
  function emTodas(mudar) {
    for (const n of App.estado.notas) { const nova = mudar(n.ligacoes); if (nova) App.notas.atualizar(n.id, { ligacoes: nova }); }
    const nova = ed && !ed.id && mudar(ed.ligacoes);
    if (nova) { ed.ligacoes = nova; pintarEd(); }
  }
  App.on('recorrencia:criada', ({ item, prox }) => { const serie = App.ligacoes.anteriores(item); emTodas(l => App.ligacoes.avancar(l, item, prox.id, serie)); });
  App.on('recorrencia:desfeita', ({ item, proxId }) => emTodas(l => App.ligacoes.voltar(l, item, proxId)));
  const cabe = (texto, teto) => texto.length <= SEM_CONTAR || codif.encode(JSON.stringify(texto)).length + FOLGA_TITULO <= teto;
  const estadoEd = texto => { ed.estado.textContent = texto; };
  const erroEd = texto => { ed.erro.textContent = texto; };
  const editadaEm = n => { const d = new Date(n.atualizadoEm); return App.t('Editada em {data}, {hora}', { data: App.u.fmtData(App.u.iso(d)), hora: App.u.fmtHora(d) }); };

  function salvarEd() {
    if (!ed) return;
    clearTimeout(ed.timer);
    if (!ed.sujo) return;
    const titulo = limpo(ed.titulo.value).trim(), texto = limpo(ed.texto.value);
    const existe = ed.id ? achar(App.estado.notas, ed.id) : null;
    ed.sujo = false;
    ed.base = { titulo, texto };
    if (existe) App.notas.atualizar(ed.id, existe.excluidoEm ? { titulo, texto, excluidoEm: null } : { titulo, texto });
    else {
      if (!titulo && !texto.trim()) { estadoEd(''); return; }
      ed.id = App.notas.criar({ titulo, texto, pastaId: ed.pastaId, fixada: ed.fixada, ligacoes: ed.ligacoes }).id;
      ed.nasceu = true;
      if (ed.raiz.isConnected) {
        App.rota = { visao: 'nota', params: { notaId: ed.id }, hash: App.u.rotaNota(ed.id) };
        history.replaceState(null, '', App.rota.hash);
      }
    }
    App.salvarAgora();
    estadoEd(App.t(App.registros.gravacaoFalhou() ? 'Não coube neste navegador' : 'Salvo'));
    pintarEd();
  }
  function encerrarEd() {
    if (!ed) return;
    salvarEd();
    const n = ed.nasceu ? achar(App.estado.notas, ed.id) : null;
    ed = null;
    if (n && !n.titulo && !n.texto.trim()) App.notas.apagar(n.id);
  }
  function mudouEd() {
    ed.sujo = true;
    estadoEd(App.t('Salvando…'));
    clearTimeout(ed.timer);
    ed.timer = setTimeout(salvarEd, ESPERA);
  }
  function previaEd() {
    ed.previa.innerHTML = ed.texto.value.trim() ? App.md.html(ed.texto.value, { marcar: true }) : `<p class="md-previa-vazio">${T('Nada para mostrar.')}</p>`;
  }
  function modoEd(prev) {
    ed.raiz.querySelectorAll('[data-md]').forEach(x => { const on = (x.dataset.md === 'previa') === prev; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    if (prev) previaEd(); else ed.previa.innerHTML = '';
    ed.previa.hidden = !prev;
    ed.texto.hidden = prev;
  }
  const nomearEd = () => { const n = ed.id && achar(App.estado.notas, ed.id); ed.h1.textContent = ed.titulo.value.trim() || App.t(n && n.modelo ? 'Modelo' : ed.id ? 'Nota' : 'Nova nota'); };
  function pintarEd() {
    const n = ed.id ? achar(App.estado.notas, ed.id) : null;
    nomearEd();
    const fixada = n ? n.fixada : ed.fixada, pasta = App.pastas.ativa(n ? n.pastaId : ed.pastaId), pastas = App.pastas.ativas();
    ed.fixar.setAttribute('aria-pressed', String(!!fixada));
    ed.fixar.title = App.t(fixada ? 'Desafixar' : 'Fixar');
    ed.excluir.hidden = !n;
    ed.migalha.innerHTML = pasta ? `<a href="${esc(App.u.rotaPasta(pasta.id))}">${esc(pasta.nome)}</a><span class="sep" aria-hidden="true">/</span>` : '';
    const sig = JSON.stringify([App.idioma(), pastas.map(p => [p.id, p.nome])]);
    if (sig !== ed.sigPastas) {
      ed.sigPastas = sig;
      ed.pasta.innerHTML = `<option value="">${T('Sem pasta')}</option>${pastas.map(p => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}`;
    }
    ed.pasta.value = pasta ? pasta.id : '';
    ed.chips.pintar(ligacoesEd());
  }
  function sincronizarEd() {
    const n = ed.id ? achar(App.estado.notas, ed.id) : null;
    if (n && !ed.sujo && (n.titulo !== ed.base.titulo || n.texto !== ed.base.texto)) {
      const ta = ed.texto, ini = ta.selectionStart, fim = ta.selectionEnd, focado = document.activeElement === ta;
      ed.base = { titulo: n.titulo, texto: n.texto };
      ed.titulo.value = n.titulo;
      ta.value = ed.aceito = n.texto;
      if (focado) ta.setSelectionRange(ini, fim);
      if (!ed.previa.hidden) previaEd();
      estadoEd(editadaEm(n));
    }
    pintarEd();
  }

  App.registrarVisao('nota', {
    titulo: 'Nota',
    render(el, params) {
      const manterPrevia = !!ed && !!ed.id && ed.id === params.notaId && !ed.previa.hidden;
      encerrarEd();
      const n = params.notaId ? achar(App.estado.notas, params.notaId) : null;
      const modelo = !!(n && n.modelo), nome = modelo ? 'Modelo' : n ? 'Nota' : 'Nova nota';
      const raiz = document.createElement('div');
      raiz.className = 'visao-nota';
      raiz.innerHTML = `<h1 class="visually-hidden">${T(nome)}</h1>
        <nav class="migalhas" aria-label="${T('Você está em')}"><a href="#/notas">${T('Notas')}</a><span class="sep" aria-hidden="true">/</span><span class="nt-mig" data-mig></span><span aria-current="page">${T(nome)}</span></nav>
        <div class="nt-cabeca"><input type="text" class="nt-titulo" name="titulo" maxlength="${MAX_TITULO}" placeholder="${T('Título')}" aria-label="${T('Título')}" autocomplete="off" enterkeyhint="next" value="${esc(n ? n.titulo : '')}">
          <div class="nt-ctl">${modelo ? '' : `<button type="button" class="botao-icone" data-ed="modelo" aria-label="${T('Salvar como modelo')}" title="${T('Salvar como modelo')}">${icone('copy')}</button>`}<button type="button" class="botao-icone" data-ed="fixar" aria-label="${T('Fixar')}"${modelo ? ' hidden' : ''}>${icone('fixar')}</button><button type="button" class="botao-icone nt-excluir" data-ed="excluir" aria-label="${T(modelo ? 'Excluir modelo' : 'Excluir nota')}" title="${T(modelo ? 'Excluir modelo' : 'Excluir nota')}">${icone('lixeira')}</button></div></div>
        <div class="nt-barra"><div class="md-troca" role="group" aria-label="${T('Modo de edição')}"><button type="button" class="pilula on" data-md="editar" aria-pressed="true">${T('Editar')}</button><button type="button" class="pilula" data-md="previa" aria-pressed="false">${T('Prévia')}</button></div>
          <label class="nt-onde-campo"${modelo ? ' hidden' : ''}><span>${T('Pasta')}</span><select name="pasta"></select></label><span class="nt-estado" data-estado></span></div>
        <div class="lg-chips" role="group" aria-label="${T('Tarefas e projetos ligados')}" data-ligacoes${modelo ? ' hidden' : ''}></div>
        <p class="aviso nt-erro" role="alert" data-erro></p>
        <textarea class="nt-texto" name="texto" placeholder="${T('Escreva em Markdown…')}" aria-label="${T('Texto da nota')}"></textarea>
        <div class="notas md nt-previa" data-previa hidden></div>`;
      const q = s => raiz.querySelector(s);
      ed = { raiz, h1: q('h1'), id: n ? n.id : null, pastaId: params.pastaId || null, fixada: false, ligacoes: params.ligar ? [params.ligar] : [], sujo: false, nasceu: false, timer: 0, base: { titulo: n ? n.titulo : '', texto: n ? n.texto : '' },
        aceito: n ? n.texto : '', teto: MAX_BYTES, titulo: q('.nt-titulo'), texto: q('.nt-texto'), previa: q('[data-previa]'), pasta: q('select'), fixar: q('[data-ed=fixar]'),
        excluir: q('[data-ed=excluir]'), estado: q('[data-estado]'), erro: q('[data-erro]'), migalha: q('[data-mig]'), sigPastas: null };
      const meu = ed;
      ed.chips = App.ligacoes.chips(q('[data-ligacoes]'), { ler: () => (ed === meu ? ligacoesEd() : []), mudar: (t, id, on) => ligarNaNota(meu, t, id, on) });
      ed.texto.value = ed.aceito;
      if (!cabe(ed.aceito, MAX_BYTES)) ed.teto = codif.encode(JSON.stringify(ed.aceito)).length + FOLGA_TITULO;
      if (n) estadoEd(editadaEm(n));
      pintarEd();
      ligarEd(raiz);
      el.append(raiz);
      if (n && manterPrevia) modoEd(true);
      if (!n && !App.u.movel()) ed.titulo.focus({ preventScroll: true });
    }
  });

  function ligarEd(raiz) {
    const meu = ed, vivo = () => ed === meu;
    const recusar = () => erroEd(App.t('O texto não coube: cada nota guarda até 200 KB. Continue em outra nota.'));
    meu.titulo.addEventListener('input', () => { if (vivo()) { nomearEd(); mudouEd(); } });
    meu.titulo.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); if (!meu.texto.hidden) meu.texto.focus(); } });
    meu.texto.addEventListener('beforeinput', ev => {
      if (!vivo() || ev.isComposing || !/^insert/.test(ev.inputType)) return;
      const ta = meu.texto, entra = ev.data != null ? ev.data : ev.dataTransfer ? ev.dataTransfer.getData('text/plain') : '\n';
      if (cabe(ta.value.slice(0, ta.selectionStart) + entra + ta.value.slice(ta.selectionEnd), meu.teto)) return;
      ev.preventDefault();
      recusar();
    });
    meu.texto.addEventListener('input', () => {
      if (!vivo()) return;
      if (!cabe(meu.texto.value, meu.teto)) { meu.texto.value = meu.aceito; recusar(); return; }
      meu.aceito = meu.texto.value;
      erroEd('');
      mudouEd();
    });
    meu.texto.addEventListener('keydown', ev => {
      const ta = meu.texto;
      if (!vivo() || ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229 || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey || ta.selectionStart !== ta.selectionEnd) return;
      const pos = ta.selectionStart, passo = App.md.continuar(ta.value, pos);
      if (!passo) return;
      if (passo.apagar) {
        ta.setSelectionRange(...passo.apagar);
        if (document.execCommand('delete')) ev.preventDefault(); else ta.setSelectionRange(pos, pos);
        return;
      }
      if (!cabe(ta.value.slice(0, pos) + passo.inserir + ta.value.slice(pos), meu.teto)) { ev.preventDefault(); recusar(); return; }
      if (document.execCommand('insertText', false, passo.inserir)) ev.preventDefault();
    });
    meu.previa.addEventListener('click', ev => {
      const li = ev.target.closest('li'), caixa = li && li.querySelector(':scope > [data-md-linha]');
      if (!vivo() || !caixa || ev.target.closest('a, button')) return;
      if (ev.target !== caixa) {
        if (String(window.getSelection())) return;
        caixa.checked = !caixa.checked;
      }
      const texto = App.md.alternar(meu.texto.value, Number(caixa.dataset.mdLinha), caixa.checked);
      if (texto == null) { caixa.checked = !caixa.checked; return; }
      meu.texto.value = meu.aceito = texto;
      mudouEd();
    });
    meu.pasta.addEventListener('change', () => {
      if (!vivo()) return;
      const pastaId = meu.pasta.value || null;
      if (meu.id && achar(App.estado.notas, meu.id)) { App.notas.atualizar(meu.id, { pastaId }); estadoEd(App.t('Salvo')); } else { meu.pastaId = pastaId; pintarEd(); }
    });
    raiz.addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b || !vivo()) return;
      if (b.dataset.md) {
        modoEd(b.dataset.md === 'previa');
      } else if (b.dataset.ed === 'modelo') {
        salvarEd();
        App.modelos.deNota(meu.id);
      } else if (b.dataset.ed === 'fixar') {
        const n = meu.id ? achar(App.estado.notas, meu.id) : null;
        if (n) App.notas.atualizar(n.id, { fixada: !n.fixada }); else { meu.fixada = !meu.fixada; pintarEd(); }
      } else if (b.dataset.ed === 'excluir') {
        salvarEd();
        const { id } = meu, n = achar(App.estado.notas, id), pasta = n && App.notas.pastaDe(n);
        App.ir(pasta ? App.u.rotaPasta(pasta.id) : '#/notas');
        App.notas.excluir(id);
      }
    });
  }

  function tituloDaAba() {
    const { visao, params } = App.rota || {};
    const p = visao === 'notas' ? App.pastas.ativa(params.pastaId) : null, n = visao === 'nota' && params.notaId ? achar(App.estado.notas, params.notaId) : null;
    if (p || n) document.title = `${p ? p.nome : tituloDe(n)} · ${App.t('AllNotes')}`;
  }
  App.on('rota', () => {
    if (ed && !ed.raiz.isConnected) encerrarEd();
    tituloDaAba();
  });
  App.on('mudou', () => {
    if (atual && atual.raiz.isConnected) App.mov.assentar(atual.raiz, '.nt-secao, .nt-pasta, .nt-linha, .nt-nova-li', desenhar, atual.busca === App.busca);
    if (ed && ed.raiz.isConnected) { sincronizarEd(); tituloDaAba(); }
  });
  App.on('sync:tipoRecusado', () => { if (atual && atual.raiz.isConnected) desenhar(); });
  addEventListener('pagehide', salvarEd);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') salvarEd(); });
})();
