/* Vault: notas privadas cifradas no navegador. O servidor e o localStorage só veem id, datas, iv e texto cifrado (base64).
   Web Crypto: PBKDF2-SHA-256 (600 mil iterações, salt de 16 bytes) deriva uma chave AES-GCM 256 não extraível; cada cifragem usa iv novo de 12 bytes.
   O id da nota entra como dado autenticado: texto cifrado trocado de uma nota para outra não abre.
   Chave, senha e texto aberto só ficam na memória deste arquivo, nunca em App.estado, armazenamento, URL, log ou fila. Formato validado em core.js. */
(function () {
  'use strict';
  const { esc, icone } = App.u;
  const T = (texto, vars) => esc(App.t(texto, vars));

  Object.assign(App.I18N.en, {
    'Vault': 'Vault',
    'Notas privadas, cifradas neste navegador.': 'Private notes, encrypted in this browser.',
    'O Vault precisa de https ou localhost': 'The Vault needs https or localhost',
    'Este navegador não libera a criptografia nesta página (por exemplo, aberta como arquivo). Abra o app por https ou localhost para usar o Vault.': 'This browser does not allow cryptography on this page (for example, when opened as a file). Open the app through https or localhost to use the Vault.',
    'Criar o Vault': 'Create the Vault',
    'Título e conteúdo são cifrados neste navegador antes de salvar ou sincronizar. O servidor guarda só texto cifrado e não consegue ler nada disso.': 'Title and content are encrypted in this browser before being saved or synced. The server keeps only ciphertext and cannot read any of it.',
    'Se você esquecer a senha, o conteúdo se perde para sempre. Ninguém consegue recuperá-lo, nem o dono do site.': 'If you forget the passphrase, the content is lost forever. Nobody can recover it, not even the site owner.',
    'Senha (mínimo de {n} caracteres)': 'Passphrase (at least {n} characters)',
    'Repita a senha': 'Repeat the passphrase',
    'Entendo que, se eu esquecer a senha, o conteúdo se perde para sempre, sem recuperação por ninguém.': 'I understand that if I forget the passphrase the content is lost forever, with no recovery by anyone.',
    'Criar Vault': 'Create Vault',
    'A senha precisa de pelo menos {n} caracteres.': 'The passphrase needs at least {n} characters.',
    'As senhas não são iguais.': 'The passphrases do not match.',
    'Marque a caixa para confirmar que entendeu.': 'Tick the box to confirm you understand.',
    'Aguarde a primeira sincronização: este Vault pode já existir em outro aparelho.': 'Wait for the first sync: this Vault may already exist on another device.',
    'Não foi possível concluir. Nada foi alterado.': 'Could not finish. Nothing was changed.',
    'Vault travado': 'Vault locked',
    'Senha': 'Passphrase',
    'Destravar': 'Unlock',
    'Abrindo…': 'Opening…',
    'Digite a senha.': 'Type the passphrase.',
    'Não foi possível destravar. Tente de novo em {n} s.': 'Could not unlock. Try again in {n} s.',
    'Aguarde {n} s para tentar de novo.': 'Wait {n} s to try again.',
    'Os dados do Vault neste navegador estão danificados e não podem ser abertos.': 'The Vault data in this browser is damaged and cannot be opened.',
    'Vault travado por inatividade.': 'Vault locked after inactivity.',
    'Travar': 'Lock',
    'Nova nota': 'New note',
    'Editar nota': 'Edit note',
    'Buscar nas notas': 'Search notes',
    'Título': 'Title',
    'Sem título': 'Untitled',
    'Escreva em Markdown…': 'Write in Markdown…',
    'Nenhuma nota ainda.': 'No notes yet.',
    'Nada encontrado.': 'Nothing found.',
    'Nota ilegível': 'Unreadable note',
    'Não foi possível decifrar: os dados foram alterados ou corrompidos, ou a nota foi salva com outra senha. Nada foi apagado.': 'Could not decrypt: the data was changed or corrupted, or the note was saved with another passphrase. Nothing was deleted.',
    'A nota é grande demais para o Vault.': 'The note is too large for the Vault.',
    'Nota salva.': 'Note saved.',
    'Nota apagada.': 'Note deleted.',
    'Apagar': 'Delete',
    'Apagar esta nota para sempre? Ela não vai para a Lixeira.': 'Delete this note forever? It does not go to the Trash.',
    'Exportações e backups levam só o texto cifrado destas notas.': 'Exports and backups carry only the ciphertext of these notes.',
    'Trocar senha': 'Change passphrase',
    'Senha atual': 'Current passphrase',
    'Nova senha (mínimo de {n} caracteres)': 'New passphrase (at least {n} characters)',
    'Repita a nova senha': 'Repeat the new passphrase',
    'Senha trocada.': 'Passphrase changed.',
    'Senha atual incorreta ou indisponível. Tente de novo em {n} s.': 'Current passphrase wrong or unavailable. Try again in {n} s.',
    'Há notas ilegíveis. Apague-as antes de trocar a senha: nada foi alterado.': 'There are unreadable notes. Delete them before changing the passphrase: nothing was changed.',
    'O Vault mudou enquanto a senha era trocada. Nada foi alterado: tente de novo.': 'The Vault changed while the passphrase was being changed. Nothing was changed: try again.',
    'Apagar Vault': 'Delete Vault',
    'Isto apaga todas as notas do Vault em todos os seus aparelhos, para sempre. Não há como desfazer e nada vai para a Lixeira.': 'This deletes every Vault note on all your devices, forever. It cannot be undone and nothing goes to the Trash.',
    'Para confirmar, digite {p}': 'To confirm, type {p}',
    'APAGAR': 'DELETE',
    'Digite a palavra exatamente como aparece.': 'Type the word exactly as shown.',
    'Vault apagado.': 'Vault deleted.',
    'O banco ainda não aceita o Vault: as notas seguem neste navegador, mas não sincronizam. O dono do site precisa rodar de novo supabase/schema.sql (veja SEGURANCA.md) e recarregar a página.': 'The database does not accept the Vault yet: notes stay in this browser but do not sync. The site owner must run supabase/schema.sql again (see SEGURANCA.md) and reload the page.',
    'As notas do Vault entram no arquivo exportado só como texto cifrado: sem a senha, ninguém as lê.': 'Vault notes go into the exported file only as ciphertext: without the passphrase nobody can read them.',
    'O Vault trava sozinho depois deste tempo sem uso. Sair e recarregar a página travam na hora.': 'The Vault locks by itself after this much time without use. Signing out and reloading the page lock it at once.',
    'Travar depois de': 'Lock after',
    '{n} min': '{n} min',
    'O Vault daqui também será trocado pelo do arquivo, e a senha dele passa a valer.': 'The Vault here will also be replaced by the one in the file, and its passphrase becomes the valid one.'
  });

  const ITER = 600000, MIN_SENHA = 10, MAX_NOTA = 160000; // MAX_NOTA em bytes: cifrada em base64 ainda cabe em VAULT_CT_MAX (core.js)
  const MINUTOS = [1, 5, 15, 30], MINUTOS_PADRAO = 5, ESPERA_MAX = 60;
  const TEXTO_VERIFICADOR = 'allnotes-vault-ok', CTX_VERIFICADOR = 'allnotes-vault:verificador';
  const ctxNota = id => `allnotes-vault:${id}`;

  // ---------- Só na memória ----------
  let chave = null, saltAtual = null, geracao = 0; // geracao muda a cada travada: quem esperava um await desiste
  const cache = new Map(); // id -> { iv, ct, titulo, texto } ou { iv, ct, erro: true }
  const folhas = new Set();
  let raiz = null, busca = '', apagando = false, apagandoNota = null, ocupado = false, seqLista = 0, avisouRecusa = false;
  let tentativas = 0, esperaAte = 0, ultimoUso = 0, timerTrava = null, limiteTeste = 0;

  // ---------- Criptografia ----------
  const enc = new TextEncoder();
  const paraB64 = buf => {
    const b = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const aleatorio = n => crypto.getRandomValues(new Uint8Array(n));
  const disponivel = () => !!(window.crypto && crypto.subtle && crypto.getRandomValues);

  async function derivar(senha, salt, iter) {
    const base = await crypto.subtle.importKey('raw', enc.encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: deB64(salt), iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function cifrar(k, texto, contexto) {
    const iv = aleatorio(12);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(contexto) }, k, enc.encode(texto));
    return { iv: paraB64(iv), ct: paraB64(ct) };
  }
  async function decifrar(k, { iv, ct }, contexto) {
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv), additionalData: enc.encode(contexto) }, k, deB64(ct));
    return new TextDecoder('utf-8', { fatal: true }).decode(claro);
  }
  const confere = async (k, verificador) => {
    try { return (await decifrar(k, verificador, CTX_VERIFICADOR)) === TEXTO_VERIFICADOR; } catch (err) { return false; }
  };
  const fecharNota = (k, id, nota) => cifrar(k, JSON.stringify({ t: nota.titulo, c: nota.texto }), ctxNota(id));
  async function abrirNota(k, n) {
    const o = JSON.parse(await decifrar(k, n, ctxNota(n.id)));
    if (!o || typeof o.t !== 'string' || typeof o.c !== 'string') throw new Error('formato');
    return { titulo: o.t, texto: o.c };
  }

  // ---------- Travar e tempo sem uso ----------
  const minutos = () => { const m = App.estado.prefs.vaultMinutos; return MINUTOS.includes(m) ? m : MINUTOS_PADRAO; };
  const limite = () => limiteTeste || minutos() * 60000;
  function armar() {
    clearTimeout(timerTrava);
    if (!chave) return;
    const falta = ultimoUso + limite() - Date.now();
    if (falta <= 0) { travar(true); return; }
    timerTrava = setTimeout(armar, Math.min(falta, 1000));
  }
  const usou = () => { if (chave) ultimoUso = Date.now(); };
  ['pointerdown', 'pointermove', 'keydown', 'input', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, usou, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (chave) armar(); }); // timer de aba escondida atrasa, e o aparelho pode ter dormido
  window.addEventListener('pagehide', () => travar());

  function fecharFolhas() {
    for (const d of folhas) {
      d.innerHTML = ''; // apaga o texto antes de o evento 'close' chegar
      try { d.close(); } catch (err) { /* já fechada */ }
      d.remove();
    }
    folhas.clear();
  }
  function travar(porTempo) {
    const estava = !!chave;
    chave = null;
    saltAtual = null;
    geracao++;
    cache.clear();
    busca = '';
    apagando = false;
    apagandoNota = null;
    clearTimeout(timerTrava);
    fecharFolhas();
    desenhar();
    if (estava && porTempo === true) App.toast(App.t('Vault travado por inatividade.'));
  }
  function abrirCom(k, salt) {
    chave = k;
    saltAtual = salt;
    tentativas = 0;
    esperaAte = 0;
    ultimoUso = Date.now();
    armar();
  }

  // Espera crescente entre tentativas erradas, só na memória: 1, 2, 4… até 60 s.
  const espera = () => Math.max(0, Math.ceil((esperaAte - Date.now()) / 1000));
  function errou() {
    tentativas++;
    const s = Math.min(ESPERA_MAX, 2 ** (tentativas - 1));
    esperaAte = Date.now() + s * 1000;
    return s;
  }

  // ---------- Tela ----------
  const modo = () => (!disponivel() ? 'sem-cripto' : !App.estado.vault ? 'criar' : chave ? 'aberto' : 'travado');
  const senhaOk = s => [...s].length >= MIN_SENHA;
  const campoSenha = (nome, rotulo) => `<label class="aj-campo">${esc(rotulo)}<input type="password" name="${nome}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  const aviso = () => `<div data-vault-recusado>${blocoRecusa()}</div>`;
  const blocoRecusa = () => (App.sync && App.sync.vaultRecusado() ? `<p class="vault-aviso" role="alert">${T('O banco ainda não aceita o Vault: as notas seguem neste navegador, mas não sincronizam. O dono do site precisa rodar de novo supabase/schema.sql (veja SEGURANCA.md) e recarregar a página.')}</p>` : '');
  const cabeca = (subtitulo, ctl = '') => `<div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Vault')}</h1><p class="subtitulo">${T(subtitulo)}</p></div>${ctl ? `<div class="cabeca-ctl">${ctl}</div>` : ''}</div>`;
  function blocoApagar() {
    if (!apagando) return `<div class="ajustes-acoes"><button type="button" class="botao perigo" data-vault="apagar">${T('Apagar Vault')}</button></div>`;
    const p = App.t('APAGAR');
    return `<form class="ct-confirma" data-vault-form="apagar" role="alertdialog" aria-label="${T('Apagar Vault')}" autocomplete="off" novalidate>
      <p><strong>${T('Apagar Vault')}</strong></p>
      <p>${T('Isto apaga todas as notas do Vault em todos os seus aparelhos, para sempre. Não há como desfazer e nada vai para a Lixeira.')}</p>
      <label class="aj-campo">${T('Para confirmar, digite {p}', { p })}<input type="text" name="palavra" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <p class="aviso" role="alert" data-vault-msg></p>
      <div class="ajustes-acoes"><button type="submit" class="botao perigo">${T('Apagar Vault')}</button>
        <button type="button" class="botao" data-vault="apagar-nao">${T('Cancelar')}</button></div></form>`;
  }
  const secaoApagar = () => `<div data-vault-apagar>${blocoApagar()}</div>`;

  function desenhar() {
    if (!raiz || !raiz.isConnected) return;
    const m = modo();
    raiz.dataset.modo = m;
    if (m === 'sem-cripto') {
      raiz.innerHTML = `${cabeca('Notas privadas, cifradas neste navegador.')}<section class="cartao"><h2>${T('O Vault precisa de https ou localhost')}</h2>
        <p class="subtitulo">${T('Este navegador não libera a criptografia nesta página (por exemplo, aberta como arquivo). Abra o app por https ou localhost para usar o Vault.')}</p></section>`;
    } else if (m === 'criar') {
      raiz.innerHTML = `${cabeca('Notas privadas, cifradas neste navegador.')}${aviso()}<section class="cartao"><h2>${T('Criar o Vault')}</h2>
        <p class="subtitulo">${T('Título e conteúdo são cifrados neste navegador antes de salvar ou sincronizar. O servidor guarda só texto cifrado e não consegue ler nada disso.')}</p>
        <p class="vault-aviso">${T('Se você esquecer a senha, o conteúdo se perde para sempre. Ninguém consegue recuperá-lo, nem o dono do site.')}</p>
        <form data-vault-form="criar" autocomplete="off" novalidate>
          ${campoSenha('senha', App.t('Senha (mínimo de {n} caracteres)', { n: MIN_SENHA }))}
          ${campoSenha('confirma', App.t('Repita a senha'))}
          <label class="vault-ciente"><input type="checkbox" name="ciente"><span>${T('Entendo que, se eu esquecer a senha, o conteúdo se perde para sempre, sem recuperação por ninguém.')}</span></label>
          <p class="aviso" role="alert" data-vault-msg></p>
          <div class="ajustes-acoes"><button type="submit" class="botao">${T('Criar Vault')}</button></div>
        </form></section>`;
    } else if (m === 'travado') {
      raiz.innerHTML = `${cabeca('Vault travado')}${aviso()}<section class="cartao">
        <form data-vault-form="destravar" autocomplete="off" novalidate>
          ${campoSenha('senha', App.t('Senha'))}
          <p class="aviso" role="alert" data-vault-msg></p>
          <div class="ajustes-acoes"><button type="submit" class="botao">${T('Destravar')}</button></div>
        </form></section>
        <section class="cartao">${secaoApagar()}</section>`;
    } else {
      raiz.innerHTML = `${cabeca('Notas privadas, cifradas neste navegador.', `<button type="button" class="botao" data-vault="nova">${T('Nova nota')}</button><button type="button" class="botao" data-vault="travar">${icone('cadeado')}${T('Travar')}</button>`)}
        ${aviso()}
        <input type="search" class="vault-busca" data-vault-busca value="${esc(busca)}" placeholder="${T('Buscar nas notas')}" aria-label="${T('Buscar nas notas')}" autocomplete="off" spellcheck="false">
        <ul class="vault-lista" data-vault-lista></ul>
        <p class="subtitulo vault-nota-rodape">${T('Exportações e backups levam só o texto cifrado destas notas.')}</p>
        <section class="cartao"><div class="ajustes-acoes"><button type="button" class="botao" data-vault="trocar">${T('Trocar senha')}</button></div>${secaoApagar()}</section>`;
      atualizarLista();
      return;
    }
    const campo = raiz.querySelector('form input[type=password]');
    if (campo) campo.focus({ preventScroll: true });
  }

  // Decifra só o que mudou desde a última vez. Nota que não abre fica na lista como ilegível: nunca derruba a tela nem some.
  async function atualizarLista() {
    const seq = ++seqLista, g = geracao, k = chave, v = App.estado.vault;
    if (!k || !v) return;
    const ativas = v.entradas.filter(x => !x.excluidoEm);
    for (const n of ativas) {
      const c = cache.get(n.id);
      if (c && c.iv === n.iv && c.ct === n.ct) continue;
      let nota;
      try { nota = await abrirNota(k, n); } catch (err) { nota = { erro: true }; }
      if (g !== geracao || seq !== seqLista) return;
      cache.set(n.id, { iv: n.iv, ct: n.ct, ...nota });
    }
    const vivas = new Set(ativas.map(n => n.id));
    for (const id of cache.keys()) if (!vivas.has(id)) cache.delete(id);
    desenharLista();
  }
  function desenharLista() {
    const ul = raiz && raiz.querySelector('[data-vault-lista]'), v = App.estado.vault;
    if (!ul || !v || !chave) return;
    const q = App.u.norm(busca.trim());
    const notas = v.entradas.filter(x => !x.excluidoEm && cache.has(x.id)).map(x => ({ e: x, n: cache.get(x.id) }))
      .filter(({ n }) => !q || (!n.erro && App.u.norm(`${n.titulo}\n${n.texto}`).includes(q)))
      .sort((a, b) => Date.parse(b.e.atualizadoEm) - Date.parse(a.e.atualizadoEm));
    if (!notas.length) { ul.innerHTML = `<li class="vazio">${T(q ? 'Nada encontrado.' : 'Nenhuma nota ainda.')}</li>`; return; }
    ul.innerHTML = notas.map(({ e, n }) => {
      const id = esc(e.id), quando = esc(App.u.fmtData(App.u.iso(new Date(e.atualizadoEm))));
      const confirma = apagandoNota === e.id ? `<div class="vault-nota-confirma" role="alertdialog" aria-label="${T('Apagar')}"><p>${T('Apagar esta nota para sempre? Ela não vai para a Lixeira.')}</p>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-vault="nota-apagar-sim" data-id="${id}">${T('Apagar')}</button><button type="button" class="botao" data-vault="nota-apagar-nao">${T('Cancelar')}</button></div></div>` : '';
      const corpo = n.erro
        ? `<div class="vault-nota-abrir vault-nota-erro"><span class="vault-nota-titulo">${T('Nota ilegível')}</span><span class="vault-nota-data">${T('Não foi possível decifrar: os dados foram alterados ou corrompidos, ou a nota foi salva com outra senha. Nada foi apagado.')}</span></div>`
        : `<button type="button" class="vault-nota-abrir" data-vault="nota-abrir" data-id="${id}"><span class="vault-nota-titulo">${esc(n.titulo || App.t('Sem título'))}</span><span class="vault-nota-data">${quando}</span></button>`;
      return `<li class="vault-nota"><div class="vault-nota-linha">${corpo}<button type="button" class="link perigo" data-vault="nota-apagar" data-id="${id}">${T('Apagar')}</button></div>${confirma}</li>`;
    }).join('');
  }

  // ---------- Formulários da tela ----------
  const msgEm = (el, texto) => { const m = el && el.querySelector('[data-vault-msg]'); if (m) m.textContent = texto; };
  // Roda fn com o botão de enviar parado; PBKDF2 demora de propósito.
  async function ocupar(form, fn) {
    if (ocupado) return;
    ocupado = true;
    const b = form.querySelector('[type=submit]'), rotulo = b && b.textContent;
    if (b) { b.disabled = true; b.textContent = App.t('Abrindo…'); }
    try { await fn(); } finally {
      ocupado = false;
      if (b && b.isConnected) { b.disabled = false; b.textContent = rotulo; }
    }
  }

  async function aoCriar(form) {
    const senha = form.elements.senha.value;
    if (!senhaOk(senha)) return msgEm(form, App.t('A senha precisa de pelo menos {n} caracteres.', { n: MIN_SENHA }));
    if (senha !== form.elements.confirma.value) return msgEm(form, App.t('As senhas não são iguais.'));
    if (!form.elements.ciente.checked) return msgEm(form, App.t('Marque a caixa para confirmar que entendeu.'));
    // Dois aparelhos criando cada um o seu: um verificador venceria o outro e as notas do perdedor nunca mais abririam.
    if (App.sync && !App.sync.jaSincronizou()) return msgEm(form, App.t('Aguarde a primeira sincronização: este Vault pode já existir em outro aparelho.'));
    return ocupar(form, async () => {
      try {
        const salt = paraB64(aleatorio(16)), k = await derivar(senha, salt, ITER), verificador = await cifrar(k, TEXTO_VERIFICADOR, CTX_VERIFICADOR);
        if (App.estado.vault) { desenhar(); return; } // chegou um Vault enquanto derivava
        abrirCom(k, salt);
        App.estado.vault = { salt, iter: ITER, verificador, atualizadoEm: App.u.agora(), entradas: [] };
        App.salvar();
      } catch (err) { msgEm(form, App.t('Não foi possível concluir. Nada foi alterado.')); }
    });
  }

  async function aoDestravar(form) {
    const senha = form.elements.senha.value, s = espera();
    if (s) return msgEm(form, App.t('Aguarde {n} s para tentar de novo.', { n: s }));
    if (!senha) return msgEm(form, App.t('Digite a senha.'));
    const v = App.estado.vault, meta = v && App.registros.validar('vaultmeta', v, true);
    if (!meta) return msgEm(form, App.t('Os dados do Vault neste navegador estão danificados e não podem ser abertos.'));
    return ocupar(form, async () => {
      let k = null;
      try {
        k = await derivar(senha, meta.salt, meta.iter);
        if (!(await confere(k, meta.verificador))) k = null;
      } catch (err) { k = null; }
      form.elements.senha.value = '';
      if (!App.estado.vault || App.estado.vault.salt !== meta.salt) { desenhar(); return; } // o Vault mudou enquanto derivava
      if (!k) { msgEm(form, App.t('Não foi possível destravar. Tente de novo em {n} s.', { n: errou() })); return; }
      abrirCom(k, meta.salt);
      desenhar();
    });
  }

  function aoApagarVault(form) {
    if (form.elements.palavra.value.trim() !== App.t('APAGAR')) return msgEm(form, App.t('Digite a palavra exatamente como aparece.'));
    apagando = false;
    App.estado.vault = null; // o rastreio de core.js transforma meta e notas em lápides
    travar();
    App.salvar();
    App.toast(App.t('Vault apagado.'));
    return undefined;
  }

  // ---------- Folha da nota ----------
  const naMemoria = () => { // chave ainda vale para o Vault que está no estado
    const v = App.estado.vault;
    return !!(chave && v && v.salt === saltAtual);
  };
  async function salvarNota(id, nota) {
    const g = geracao, k = chave;
    if (enc.encode(JSON.stringify(nota)).length > MAX_NOTA) return 'grande';
    const novoId = id || App.u.id('v');
    const { iv, ct } = await fecharNota(k, novoId, nota);
    if (g !== geracao || !naMemoria()) return 'travado';
    const v = App.estado.vault, agora = App.u.agora(), atual = v.entradas.find(x => x.id === novoId);
    if (atual) Object.assign(atual, { iv, ct, atualizadoEm: agora });
    else v.entradas.push({ id: novoId, iv, ct, criadoEm: agora, atualizadoEm: agora, excluidoEm: null });
    cache.set(novoId, { iv, ct, ...nota });
    App.salvar();
    return 'ok';
  }
  function abrirFolhaNota(id) {
    const n = id ? cache.get(id) : null;
    if (id && (!n || n.erro)) return;
    let salvando = false;
    let esta = null;
    App.folha({
      titulo: App.t(id ? 'Editar nota' : 'Nova nota'), classe: 'folha-edicao vault-folha',
      html: `<div class="grupo"><label class="campo pilha"><input type="text" name="titulo" value="${esc(n ? n.titulo : '')}" placeholder="${T('Título')}" aria-label="${T('Título')}" autocomplete="off" spellcheck="false"></label></div>
        <div class="grupo"><div class="md-troca" role="group" aria-label="${T('Notas')}"><button type="button" class="pilula on" data-md="editar" aria-pressed="true">${T('Editar')}</button><button type="button" class="pilula" data-md="previa" aria-pressed="false">${T('Prévia')}</button></div>
          <label class="campo pilha"><textarea name="texto" placeholder="${T('Escreva em Markdown…')}" aria-label="${T('Notas')}" autocomplete="off" spellcheck="false">${esc(n ? n.texto : '')}</textarea></label>
          <div class="notas md md-previa" data-md-previa hidden></div></div>
        <p class="aviso" role="alert" data-vault-msg></p>`,
      aoMontar(dlg) {
        esta = dlg;
        folhas.add(dlg);
        const troca = dlg.querySelector('.md-troca'), ta = dlg.querySelector('textarea[name="texto"]'), box = dlg.querySelector('[data-md-previa]');
        troca.addEventListener('click', ev => {
          const b = ev.target.closest('[data-md]');
          if (!b) return;
          const prev = b.dataset.md === 'previa';
          troca.querySelectorAll('[data-md]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
          // videos: false: nada no Vault cria conexão com terceiros, nem cartão de vídeo.
          box.innerHTML = !prev ? '' : ta.value.trim() ? App.md.html(ta.value, { videos: false }) : `<p class="md-previa-vazio">${T('Nada para mostrar.')}</p>`;
          box.hidden = !prev;
          ta.closest('label').hidden = prev;
        });
        dlg.querySelector('input[name="titulo"]').focus();
      },
      aoFechar() { folhas.delete(esta); },
      aoSalvar(form, dlg) {
        if (salvando) return false;
        salvando = true;
        salvarNota(id, { titulo: form.elements.titulo.value.trim(), texto: form.elements.texto.value }).then(r => {
          salvando = false;
          if (r === 'grande') msgEm(dlg, App.t('A nota é grande demais para o Vault.'));
          else if (r === 'ok') { dlg.close(); App.toast(App.t('Nota salva.')); }
        }, () => {
          salvando = false;
          msgEm(dlg, App.t('Não foi possível concluir. Nada foi alterado.'));
        });
        return false;
      }
    });
  }

  // ---------- Trocar senha ----------
  // Decifra tudo com a senha digitada, cifra tudo com a nova e só então troca o estado, numa atribuição só. Qualquer falha antes disso não muda nada.
  async function trocarSenha(atual, nova) {
    const g = geracao, antes = App.estado.vault, foto = JSON.stringify(antes);
    const kAtual = await derivar(atual, antes.salt, antes.iter);
    if (!(await confere(kAtual, antes.verificador))) return 'senha';
    const salt = paraB64(aleatorio(16)), kNova = await derivar(nova, salt, ITER), agora = App.u.agora();
    const verificador = await cifrar(kNova, TEXTO_VERIFICADOR, CTX_VERIFICADOR), entradas = [];
    for (const n of antes.entradas) {
      let claro;
      try { claro = await abrirNota(kAtual, n); } catch (err) { return 'ilegivel'; }
      entradas.push({ ...n, ...(await fecharNota(kNova, n.id, claro)), atualizadoEm: agora });
    }
    if (g !== geracao) return 'travado';
    if (JSON.stringify(App.estado.vault) !== foto) return 'mudou';
    cache.clear();
    abrirCom(kNova, salt);
    App.estado.vault = { salt, iter: ITER, verificador, atualizadoEm: agora, entradas };
    App.salvar();
    return 'ok';
  }
  function abrirFolhaTroca() {
    let esta = null;
    App.folha({
      titulo: App.t('Trocar senha'), salvar: App.t('Trocar senha'), classe: 'vault-folha',
      html: `<div class="vault-folha-senhas">${campoSenha('atual', App.t('Senha atual'))}${campoSenha('nova', App.t('Nova senha (mínimo de {n} caracteres)', { n: MIN_SENHA }))}${campoSenha('confirma', App.t('Repita a nova senha'))}</div>
        <p class="vault-aviso">${T('Se você esquecer a senha, o conteúdo se perde para sempre. Ninguém consegue recuperá-lo, nem o dono do site.')}</p>
        <p class="aviso" role="alert" data-vault-msg></p>`,
      aoMontar(dlg) { esta = dlg; folhas.add(dlg); dlg.querySelector('input[name="atual"]').focus(); },
      aoFechar() { folhas.delete(esta); },
      aoSalvar(form, dlg) {
        const { atual, nova, confirma } = form.elements, s = espera();
        if (s) { msgEm(dlg, App.t('Aguarde {n} s para tentar de novo.', { n: s })); return false; }
        if (!senhaOk(nova.value)) { msgEm(dlg, App.t('A senha precisa de pelo menos {n} caracteres.', { n: MIN_SENHA })); return false; }
        if (nova.value !== confirma.value) { msgEm(dlg, App.t('As senhas não são iguais.')); return false; }
        if (ocupado) return false;
        ocupado = true;
        msgEm(dlg, App.t('Abrindo…'));
        trocarSenha(atual.value, nova.value).catch(() => 'erro').then(r => {
          ocupado = false;
          if (r === 'travado') return;
          if (r === 'ok') { dlg.close(); App.toast(App.t('Senha trocada.')); return; }
          const texto = r === 'senha' ? App.t('Senha atual incorreta ou indisponível. Tente de novo em {n} s.', { n: errou() })
            : r === 'ilegivel' ? App.t('Há notas ilegíveis. Apague-as antes de trocar a senha: nada foi alterado.')
              : r === 'mudou' ? App.t('O Vault mudou enquanto a senha era trocada. Nada foi alterado: tente de novo.')
                : App.t('Não foi possível concluir. Nada foi alterado.');
          msgEm(dlg, texto);
        });
        return false;
      }
    });
  }

  // ---------- Ligações ----------
  function ligar(el) {
    el.addEventListener('submit', ev => {
      const form = ev.target.closest('[data-vault-form]');
      if (!form) return;
      ev.preventDefault();
      const f = form.dataset.vaultForm;
      if (f === 'criar') aoCriar(form);
      else if (f === 'destravar') aoDestravar(form);
      else if (f === 'apagar') aoApagarVault(form);
    });
    el.addEventListener('input', ev => {
      if (!ev.target.matches('[data-vault-busca]')) return;
      busca = ev.target.value;
      desenharLista();
    });
    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-vault]');
      if (!b) return;
      const a = b.dataset.vault, id = b.dataset.id;
      const redesenharApagar = () => {
        const box = el.querySelector('[data-vault-apagar]');
        if (box) box.innerHTML = blocoApagar();
        const c = box && box.querySelector('input[name="palavra"]');
        if (c) c.focus();
      };
      if (a === 'travar') travar();
      else if (a === 'nova' && chave) abrirFolhaNota(null);
      else if (a === 'nota-abrir' && chave) abrirFolhaNota(id);
      else if (a === 'trocar' && chave) abrirFolhaTroca();
      else if (a === 'apagar') { apagando = true; redesenharApagar(); }
      else if (a === 'apagar-nao') { apagando = false; redesenharApagar(); }
      else if (a === 'nota-apagar') { apagandoNota = id; desenharLista(); }
      else if (a === 'nota-apagar-nao') { apagandoNota = null; desenharLista(); }
      else if (a === 'nota-apagar-sim' && naMemoria()) { // sem Lixeira: a Lixeira não consegue ler a nota. A lápide vem do rastreio de core.js
        App.estado.vault.entradas = App.estado.vault.entradas.filter(x => x.id !== id);
        cache.delete(id);
        apagandoNota = null;
        App.salvar();
        App.toast(App.t('Nota apagada.'));
      }
    });
  }

  App.registrarVisao('vault', {
    titulo: 'Vault',
    render(el) {
      raiz = document.createElement('div');
      raiz.className = 'vault';
      el.append(raiz);
      apagando = false;
      apagandoNota = null;
      ligar(raiz);
      desenhar();
    }
  });
  App.on('rota', ({ rota }) => { if (rota.visao !== 'vault') { fecharFolhas(); raiz = null; } }); // texto aberto só existe na tela do Vault
  App.on('mudou', () => {
    if (chave && !naMemoria()) { travar(); return; } // Vault trocado por importação, outra aba ou outro aparelho: esta chave não serve mais
    if (!raiz || !raiz.isConnected) return;
    if (raiz.dataset.modo !== modo()) desenhar();
    else if (chave) atualizarLista();
  });
  App.on('sync:vaultRecusado', () => {
    const box = raiz && raiz.isConnected && raiz.querySelector('[data-vault-recusado]');
    if (box) box.innerHTML = blocoRecusa();
    if (avisouRecusa) return;
    avisouRecusa = true;
    App.toast(App.t('O banco ainda não aceita o Vault: as notas seguem neste navegador, mas não sincronizam. O dono do site precisa rodar de novo supabase/schema.sql (veja SEGURANCA.md) e recarregar a página.'), { ms: 12000 });
  });

  // _inatividadeTeste: só para .alethe/extra-vault.mjs encurtar o tempo sem uso (ms; 0 volta ao valor de Ajustes). Não dá acesso a chave nem a texto.
  App.vault = { MINUTOS, minutos, disponivel, aberto: () => !!chave, travar: () => travar(), _inatividadeTeste(ms) { limiteTeste = ms; if (chave) { ultimoUso = Date.now(); armar(); } } };
})();
