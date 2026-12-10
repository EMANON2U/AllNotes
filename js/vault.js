/* Vault: notas privadas cifradas no navegador. O servidor e o localStorage só veem id, datas, iv e texto cifrado (base64).
   Web Crypto: PBKDF2-SHA-256 (600 mil iterações, salt de 16 bytes) deriva uma chave AES-GCM 256 não extraível; cada cifragem usa iv novo de 12 bytes.
   O id da nota entra como dado autenticado: texto cifrado trocado de uma nota para outra não abre.
   Chave, senha e texto aberto só ficam na memória deste arquivo, nunca em App.estado, armazenamento, URL, log ou fila. Formato validado em core.js. */
(function () {
  'use strict';
  const { esc, icone, T } = App.u;

  Object.assign(App.I18N.en, {
    'Vault': 'Vault',
    'Notas privadas, cifradas neste navegador.': 'Private notes, encrypted in this browser.',
    'O Vault precisa de https ou localhost': 'The Vault needs https or localhost',
    'Este navegador não libera a criptografia nesta página (por exemplo, aberta como arquivo). Abra o app por https ou localhost para usar o Vault.': 'This browser does not allow cryptography on this page (for example, when opened as a file). Open the app through https or localhost to use the Vault.',
    'Criar o Vault': 'Create the Vault',
    'Título e conteúdo são cifrados neste navegador antes de salvar ou sincronizar. O servidor guarda só texto cifrado. A proteção depende da força da senha e vale contra quem lê o banco, não contra quem altera o app publicado.': 'Title and content are encrypted in this browser before being saved or synced. The server keeps only ciphertext. The protection depends on the strength of the passphrase and holds against whoever reads the database, not against whoever changes the published app.',
    'Se você esquecer a senha, o conteúdo se perde para sempre. Ninguém consegue recuperá-lo, nem o dono do site.': 'If you forget the passphrase, the content is lost forever. Nobody can recover it, not even the site owner.',
    'Senha (mínimo de {n} caracteres)': 'Passphrase (at least {n} characters)',
    'Repita a senha': 'Repeat the passphrase',
    'Li e compreendi: se eu esquecer a senha, o conteúdo se perde para sempre e ninguém consegue recuperá-lo.': 'I have read and understood: if I forget the passphrase, the content is lost forever and nobody can recover it.',
    'Criar Vault': 'Create Vault',
    'A senha precisa de pelo menos {n} caracteres.': 'The passphrase needs at least {n} characters.',
    'A senha é repetitiva demais. Use uma frase ou misture caracteres.': 'The passphrase is too repetitive. Use a phrase or mix characters.',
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
    'Escreva em Markdown…': 'Write in Markdown…',
    'Nenhuma nota ainda.': 'No notes yet.',
    'Nada encontrado.': 'Nothing found.',
    'Nota ilegível': 'Unreadable note',
    'Não foi possível decifrar: os dados foram alterados ou corrompidos, ou a nota foi salva com outra senha. Nada foi apagado.': 'Could not decrypt: the data was changed or corrupted, or the note was saved with another passphrase. Nothing was deleted.',
    'A nota é grande demais para o Vault.': 'The note is too large for the Vault.',
    'Nota salva.': 'Note saved.',
    'Nota apagada.': 'Note deleted.',
    'Apagar esta nota para sempre? Ela não vai para a Lixeira.': 'Delete this note forever? It does not go to the Trash.',
    'Trocar senha': 'Change passphrase',
    'Senha atual': 'Current passphrase',
    'Nova senha (mínimo de {n} caracteres)': 'New passphrase (at least {n} characters)',
    'Repita a nova senha': 'Repeat the new passphrase',
    'Senha trocada. Arquivos exportados e cópias de antes continuam abrindo com a senha antiga.': 'Passphrase changed. Exported files and earlier copies still open with the old passphrase.',
    'Trocar a senha não recifra arquivos exportados, a cópia de “Restaurar cópia” nem aparelhos ainda sem sincronizar: eles continuam abrindo com a senha antiga.': 'Changing the passphrase does not re-encrypt exported files, the “Restore copy” copy or devices not yet synced: they still open with the old passphrase.',
    'Senha atual incorreta ou indisponível. Tente de novo em {n} s.': 'Current passphrase wrong or unavailable. Try again in {n} s.',
    'Senha trocada. Notas que ainda precisam da senha antiga: {n}. Arquivos exportados e cópias de antes continuam abrindo com a senha antiga.': 'Passphrase changed. Notes that still need the old passphrase: {n}. Exported files and earlier copies still open with the old passphrase.',
    'Nota com senha antiga': 'Note with old passphrase',
    'precisa da senha antiga': 'needs the old passphrase',
    'Esta nota foi salva com uma senha que já foi trocada e continua guardada, sem alteração. Informe a senha antiga para reabri-la: ela é recifrada com a senha atual.': 'This note was saved with a passphrase that has since been changed and is still kept, unchanged. Enter the old passphrase to reopen it: it is re-encrypted with the current one.',
    'Informar senha antiga': 'Enter old passphrase',
    'Senha antiga': 'Old passphrase',
    'Reabrir': 'Reopen',
    'Senha antiga incorreta. Tente de novo em {n} s.': 'Old passphrase incorrect. Try again in {n} s.',
    'Recifradas com a senha atual: {n}.': 'Re-encrypted with the current passphrase: {n}.',
    'A nota aberta foi salva antes de travar.': 'The open note was saved before locking.',
    'Não foi possível salvar a nota aberta antes de travar.': 'Could not save the open note before locking.',
    'O Vault mudou enquanto a senha era trocada. Nada foi alterado: tente de novo.': 'The Vault changed while the passphrase was being changed. Nothing was changed: try again.',
    'Segurança': 'Security',
    'Abrir o Vault': 'Open the Vault', 'Digite a senha para ler suas notas. Sem ela, quem lê o banco vê só texto cifrado.': 'Type the passphrase to read your notes. Without it, whoever reads the database sees only ciphertext.',
    'Travado. Título e conteúdo ficam cifrados.': 'Locked. Title and content stay encrypted.', 'Aberto. Trava ao sair desta tela.': 'Open. Locks when you leave this screen.', 'Aberto. Trava sozinho após {n} min sem uso.': 'Open. Locks by itself after {n} min without use.',
    'Cifrados: título e conteúdo de cada nota. Visíveis sem a senha: datas, quantidade e tamanho aproximado das notas, e quando a senha foi trocada. Exportações e backups levam só o texto cifrado. A proteção depende da força da senha e vale contra quem lê o banco, não contra quem altera o app publicado.': 'Encrypted: title and content of each note. Visible without the passphrase: dates, number and approximate size of the notes, and when the passphrase was changed. Exports and backups carry only ciphertext. The protection depends on the strength of the passphrase and holds against whoever reads the database, not against whoever changes the published app.',
    'Apagar Vault': 'Delete Vault',
    'Isto apaga todas as notas do Vault em todos os seus aparelhos. Nada vai para a Lixeira: só volta por “Restaurar cópia” em Ajustes, neste navegador, enquanto outra importação, restauração ou exclusão do Vault não trocar a cópia.': 'This deletes every Vault note on all your devices. Nothing goes to the Trash: it only comes back through “Restore copy” in Settings, in this browser, until another import, restore or Vault deletion replaces the copy.',
    'Com o Vault aberto, apagar também pede a senha, só para evitar engano: travado, o Vault apaga sem ela.': 'While the Vault is open, deleting also asks for the passphrase, only to avoid mistakes: when locked, the Vault is deleted without it.',
    'Com o Vault travado, apagar não pede a senha: é a única saída para quem a esqueceu.': 'While the Vault is locked, deleting does not ask for the passphrase: it is the only way out for someone who forgot it.',
    'Continuar': 'Continue',
    'Confirmar a exclusão': 'Confirm deletion',
    'Apagar o Vault inteiro, em todos os seus aparelhos? Antes, o app guarda uma cópia neste navegador, que “Restaurar cópia” em Ajustes devolve enquanto outra importação, restauração ou exclusão do Vault não a trocar.': 'Delete the whole Vault, on all your devices? First, the app keeps a copy in this browser, which “Restore copy” in Settings brings back until another import, restore or Vault deletion replaces it.',
    'Não foi possível guardar a cópia de segurança. Nada foi apagado.': 'Could not keep the backup copy. Nothing was deleted.',
    'Para confirmar, digite {p}': 'To confirm, type {p}',
    'APAGAR': 'DELETE',
    'Digite a palavra exatamente como aparece.': 'Type the word exactly as shown.',
    'Vault apagado.': 'Vault deleted.',
    'O banco ainda não aceita o Vault: as notas seguem neste navegador, mas não sincronizam. O dono do site precisa rodar de novo supabase/schema.sql (veja SEGURANCA.md) e recarregar a página.': 'The database does not accept the Vault yet: notes stay in this browser but do not sync. The site owner must run supabase/schema.sql again (see SEGURANCA.md) and reload the page.',
    'O Vault trava sozinho depois deste tempo sem uso da tela do Vault. Fora dela, trava em até 1 minuto. Sair e recarregar a página travam na hora.': 'The Vault locks by itself after this much time without using the Vault screen. Away from it, it locks within 1 minute. Signing out and reloading the page lock it at once.',
    'Vault travado em outra aba.': 'Vault locked in another tab.',
    'Travar depois de': 'Lock after',
    '{n} min': '{n} min',
    'O Vault daqui também será trocado pelo do arquivo, e a senha dele passa a valer.': 'The Vault here will also be replaced by the one in the file, and its passphrase becomes the valid one.',
    'Mostrar': 'Show', 'Ocultar': 'Hide', 'Mostrar senha': 'Show passphrase', 'Ocultar senha': 'Hide passphrase',
    'Dica: uma frase com 4 palavras soltas é forte e fácil de lembrar.': 'Tip: a phrase of 4 unrelated words is strong and easy to remember.',
    'Curta demais: faltam {n} caracteres.': 'Too short: {n} more characters needed.',
    'Repetitiva demais.': 'Too repetitive.',
    'Muito comum: está entre as senhas mais usadas.': 'Too common: it is among the most used passwords.',
    'Sequência de teclado ou de letras: fácil de adivinhar.': 'Keyboard or letter sequence: easy to guess.',
    'Aceitável. Uma frase com 4 palavras é mais forte.': 'Acceptable. A phrase of 4 words is stronger.',
    'Forte.': 'Strong.',
    'Esta senha é muito comum. Use uma frase com 4 palavras soltas.': 'This passphrase is too common. Use a phrase of 4 unrelated words.',
    'Esta senha é uma sequência de teclado ou de letras. Use uma frase com 4 palavras soltas.': 'This passphrase is a keyboard or letter sequence. Use a phrase of 4 unrelated words.',
    'Trocando a senha…': 'Changing the passphrase…',
    'O Vault mudou em outro lugar. A nota aberta foi guardada antes de travar.': 'The Vault changed somewhere else. The open note was kept before locking.',
    'O Vault travou antes de salvar. Nada foi alterado.': 'The Vault locked before saving. Nothing was changed.',
    'Parâmetro incomum: este Vault pede {n} iterações, mais que o padrão de {p}. Se você não mudou isso, os dados podem ter sido alterados. Destravar pode demorar.': 'Unusual parameter: this Vault asks for {n} iterations, more than the default of {p}. If you did not change this, the data may have been tampered with. Unlocking may take a while.'
  });

  const ITER = 600000, MIN_SENHA = 12, MAX_NOTA = 160000, FORA_MAX = 60000, PASSO = 256; // MAX_NOTA em bytes: cifrada em base64 ainda cabe em VAULT_CT_MAX (core.js)
  const MINUTOS = [0, 1, 5, 15, 30], MINUTOS_PADRAO = 5, ESPERA_MAX = 60; // 0 = Imediatamente: trava ao sair da tela, da aba ou da janela
  const TEXTO_VERIFICADOR = 'allnotes-vault-ok', CTX_VERIFICADOR = 'allnotes-vault:verificador';
  const ctxNota = id => `allnotes-vault:${id}`;

  // ---------- Só na memória ----------
  let chave = null, saltAtual = null, iterAtual = null, verifAtual = null, fora = false, geracao = 0; // geracao muda a cada travada: quem esperava um await desiste
  const cache = new Map(); // id -> { iv, ct, titulo, texto }, { iv, ct, erro: true } ou { iv, ct, antiga: true } (salva com outra senha)
  const folhas = new Map(); // dialog -> { id, titulo0, texto0, ler } da nota aberta; {} para a folha de trocar senha
  let raiz = null, busca = '', apagando = 0, apagandoNota = null, senhaAntigaPara = null, ocupado = false, seqLista = 0, sigLista = null, avisouRecusa = false; // apagando: 0 fechado, 1 palavra (e senha), 2 confirmação final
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
  function claroDe(nota) {
    const base = { t: nota.titulo, c: nota.texto, p: '' }, n = enc.encode(JSON.stringify(base)).length;
    return JSON.stringify({ ...base, p: ' '.repeat(Math.ceil(n / PASSO) * PASSO - n) });
  }
  const cabe = nota => enc.encode(claroDe(nota)).length <= MAX_NOTA;
  const fecharNota = (k, id, nota) => cifrar(k, claroDe(nota), ctxNota(id));
  async function abrirNota(k, n) {
    const o = JSON.parse(await decifrar(k, n, ctxNota(n.id)));
    if (!o || typeof o.t !== 'string' || typeof o.c !== 'string') throw new Error('formato');
    return { titulo: o.t, texto: o.c };
  }
  // Nota cifrada com salt/iter diferentes dos da meta (senha trocada depois): só a senha antiga a abre. Sem salt próprio vale o da meta.
  const daAntiga = (n, v) => !!(n.salt && (n.salt !== v.salt || n.iter !== v.iter));

  // ---------- Travar e tempo sem uso ----------
  const minutos = () => { const m = App.estado.prefs.vaultMinutos; return MINUTOS.includes(m) ? m : MINUTOS_PADRAO; };
  const limite = () => { const l = limiteTeste || minutos() * 60000; return fora ? Math.min(l, FORA_MAX) : l; };
  const naTela = () => !!(App.rota && App.rota.visao === 'vault');
  const imediato = () => !limiteTeste && minutos() === 0; // sem timer: trava por evento (rota, aba escondida, janela sem foco)
  function armar() {
    clearTimeout(timerTrava);
    if (!chave || imediato()) return;
    const falta = ultimoUso + limite() - Date.now();
    if (falta <= 0) { travar('tempo'); return; }
    timerTrava = setTimeout(armar, Math.min(falta, 1000));
  }
  const usou = () => { if (chave && naTela()) ultimoUso = Date.now(); };
  ['pointerdown', 'pointermove', 'keydown', 'input', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, usou, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { // timer de aba escondida atrasa, e o aparelho pode ter dormido
    document.documentElement.classList.toggle('vault-oculto', document.hidden);
    if (!chave) return;
    if (document.hidden && imediato()) travar('imediato'); else armar();
  });
  // Outra janela do navegador ganhou o foco. Foco que só mudou de lugar dentro da página (diálogo, iframe) deixa document.hasFocus() verdadeiro.
  window.addEventListener('blur', () => setTimeout(() => { if (chave && imediato() && !document.hasFocus()) travar('imediato'); }, 0));
  window.addEventListener('pagehide', () => travar());
  const AVISA_ABAS = ['pessoa', 'tempo', 'imediato'];
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel('allnotes-vault') : null;
  if (canal) {
    canal.addEventListener('message', ev => {
      const m = ev.data && ev.data.motivo;
      if (!chave || !AVISA_ABAS.includes(m)) return;
      if (m === 'pessoa' || document.hidden || !document.hasFocus()) travar('remoto');
    });
  }

  // Folhas de nota com alteração ainda não salva: o que seria perdido ao travar.
  function rascunhos() {
    const lista = [];
    for (const [d, f] of folhas) {
      if (!f.ler || !d.isConnected) continue;
      const { titulo, texto } = f.ler(), t = titulo.trim();
      if ((t === f.titulo0 && texto === f.texto0) || (!f.id && !t && !texto)) continue;
      lista.push({ id: f.id, nota: { titulo: t, texto } });
    }
    return lista;
  }
  // Cifra os rascunhos com a chave capturada antes de zerar a memória e grava. Se a nota existe com outra chave (outro aparelho a recifrou), o rascunho vira nota nova: nada é sobrescrito.
  async function salvarRascunhos({ lista, k, salt, iter }, motivo) {
    let salvas = 0;
    for (const r of lista) {
      try {
        if (!cabe(r.nota)) continue;
        let v = App.estado.vault;
        if (!v) break;
        const x = r.id && v.entradas.find(e => e.id === r.id);
        const id = x && (x.salt || v.salt) === salt && (x.iter || v.iter) === iter ? r.id : App.u.id('v');
        const { iv, ct } = await fecharNota(k, id, r.nota);
        v = App.estado.vault;
        if (!v) break;
        const agora = App.u.agora(), atual = v.entradas.find(e => e.id === id);
        if (atual) Object.assign(atual, { iv, ct, salt, iter, atualizadoEm: agora });
        else v.entradas.push({ id, iv, ct, salt, iter, criadoEm: agora, atualizadoEm: agora, excluidoEm: null });
        salvas++;
      } catch (err) { /* conta como não salva */ }
    }
    if (salvas) { App.salvar(); App.salvarAgora(); } // ao travar a tela o texto cifrado tem de estar em disco
    App.toast(App.t(salvas !== lista.length ? 'Não foi possível salvar a nota aberta antes de travar.' : motivo === 'mudou' ? 'O Vault mudou em outro lugar. A nota aberta foi guardada antes de travar.' : 'A nota aberta foi salva antes de travar.'));
  }

  function fecharFolhas() {
    for (const d of folhas.keys()) {
      d.innerHTML = ''; // apaga o texto antes de o evento 'close' chegar
      try { d.close(); } catch (err) { /* já fechada */ }
      d.remove();
    }
    folhas.clear();
  }
  // motivo: 'tempo' (inatividade), 'imediato', 'mudou' (Vault trocado em outro aparelho) ou 'remoto' (travado em outra aba) salvam a nota aberta e alterada antes de zerar; os outros não.
  function travar(motivo) {
    const estava = !!chave;
    const guardar = estava && ['tempo', 'imediato', 'mudou', 'remoto'].includes(motivo) ? { lista: rascunhos(), k: chave, salt: saltAtual, iter: iterAtual } : null;
    chave = null;
    saltAtual = null;
    iterAtual = null;
    verifAtual = null;
    fora = false;
    geracao++;
    cache.clear();
    busca = '';
    apagando = 0;
    apagandoNota = null;
    senhaAntigaPara = null;
    clearTimeout(timerTrava);
    fecharFolhas();
    desenhar();
    if (guardar && guardar.lista.length) salvarRascunhos(guardar, motivo);
    if (estava && canal && AVISA_ABAS.includes(motivo)) canal.postMessage({ motivo });
    if (estava && motivo === 'tempo') App.toast(App.t('Vault travado por inatividade.'));
    else if (estava && motivo === 'remoto') App.toast(App.t('Vault travado em outra aba.'));
  }
  function abrirCom(k, salt, iter, verificador) {
    chave = k;
    saltAtual = salt;
    iterAtual = iter;
    verifAtual = verificador.ct;
    fora = !naTela();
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
  // "aaaaaaaaaa", "abababababab", "1231231231": poucos símbolos distintos ou um bloco curto repetido. Quem tem salt e verificador do servidor ataca isso primeiro.
  const senhaRepetitiva = s => new Set(s).size < 4 || /^(.+?)\1+$/su.test(s);
  function avaliarSenha(s) {
    const n = [...s].length, lista = App.senhasComuns;
    if (n < MIN_SENHA) return { ok: false, motivo: 'curta', falta: MIN_SENHA - n };
    if (senhaRepetitiva(s)) return { ok: false, motivo: 'repetitiva' };
    if (lista && lista.tem(s)) return { ok: false, motivo: 'comum' };
    if (lista && lista.sequencia(s)) return { ok: false, motivo: 'sequencia' };
    const palavras = s.trim().split(/[\s._,;:-]+/u).filter(p => [...p].length >= 2).length;
    return { ok: true, motivo: n >= 16 || palavras >= 4 ? 'forte' : 'aceitavel' };
  }
  const erroSenha = a => (a.motivo === 'curta' ? App.t('A senha precisa de pelo menos {n} caracteres.', { n: MIN_SENHA })
    : a.motivo === 'repetitiva' ? App.t('A senha é repetitiva demais. Use uma frase ou misture caracteres.')
      : a.motivo === 'comum' ? App.t('Esta senha é muito comum. Use uma frase com 4 palavras soltas.')
        : App.t('Esta senha é uma sequência de teclado ou de letras. Use uma frase com 4 palavras soltas.'));
  const TEXTO_FORCA = { curta: 'Curta demais: faltam {n} caracteres.', repetitiva: 'Repetitiva demais.', comum: 'Muito comum: está entre as senhas mais usadas.',
    sequencia: 'Sequência de teclado ou de letras: fácil de adivinhar.', aceitavel: 'Aceitável. Uma frase com 4 palavras é mais forte.', forte: 'Forte.' };
  const NIVEL_FORCA = { curta: 1, repetitiva: 1, comum: 1, sequencia: 1, aceitavel: 2, forte: 3 };
  const medidor = () => `<div class="vault-forca" data-nivel="0"><span class="vault-forca-barra" aria-hidden="true"><i></i><i></i><i></i></span>
    <p class="vault-forca-txt" data-vault-forca aria-live="polite">${T('Dica: uma frase com 4 palavras soltas é forte e fácil de lembrar.')}</p></div>`;
  function medir(campo) {
    const box = campo.form && campo.form.querySelector('.vault-forca');
    if (!box) return;
    const a = campo.value ? avaliarSenha(campo.value) : null;
    const txt = a ? App.t(TEXTO_FORCA[a.motivo], { n: a.falta }) : App.t('Dica: uma frase com 4 palavras soltas é forte e fácil de lembrar.');
    box.dataset.nivel = String(a ? NIVEL_FORCA[a.motivo] : 0);
    const p = box.querySelector('[data-vault-forca]');
    if (p.textContent !== txt) p.textContent = txt;
  }
  const USUARIO = 'AllNotes Vault';
  const campoUsuario = () => `<input type="text" name="usuario" value="${USUARIO}" autocomplete="username" hidden tabindex="-1" aria-hidden="true">`;
  const campoSenha = (nome, rotulo, auto) => {
    const id = App.u.id('vs');
    return `<div class="aj-campo"><label for="${id}">${esc(rotulo)}</label><span class="vault-senha"><input type="password" id="${id}" name="${nome}" autocomplete="${auto}" autocapitalize="off" autocorrect="off" spellcheck="false">`
      + `<button type="button" class="link vault-ver" data-vault-ver aria-pressed="false" aria-label="${T('Mostrar senha')}">${T('Mostrar')}</button></span></div>`;
  };
  function alternarVer(b) {
    const campo = b.parentNode.querySelector('input');
    if (!campo) return;
    const ver = campo.type === 'password';
    campo.type = ver ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(ver));
    b.setAttribute('aria-label', App.t(ver ? 'Ocultar senha' : 'Mostrar senha'));
    b.textContent = App.t(ver ? 'Ocultar' : 'Mostrar');
  }
  function ligarSenhas(el) {
    el.addEventListener('click', ev => { const b = ev.target.closest('[data-vault-ver]'); if (b) alternarVer(b); });
    el.addEventListener('input', ev => {
      const f = ev.target.form;
      if (!f || !f.querySelector('.vault-forca') || !ev.target.matches('input[name="senha"], input[name="nova"], input[name="confirma"]')) return;
      msgEm(f, '');
      if (ev.target.name !== 'confirma') medir(ev.target);
    });
  }
  const avisoIter = () => {
    const v = App.estado.vault, n = v && v.iter;
    if (!Number.isInteger(n) || n <= ITER) return '';
    const f = x => x.toLocaleString(App.u.locale);
    return `<p class="vault-aviso" role="note">${T('Parâmetro incomum: este Vault pede {n} iterações, mais que o padrão de {p}. Se você não mudou isso, os dados podem ter sido alterados. Destravar pode demorar.', { n: f(n), p: f(ITER) })}</p>`;
  };
  const aviso = () => `<div data-vault-recusado>${blocoRecusa()}</div>`;
  const blocoRecusa = () => (App.sync && App.sync.vaultRecusado() ? `<p class="vault-aviso" role="alert">${T('O banco ainda não aceita o Vault: as notas seguem neste navegador, mas não sincronizam. O dono do site precisa rodar de novo supabase/schema.sql (veja SEGURANCA.md) e recarregar a página.')}</p>` : '');
  const estadoVault = m => {
    if (m !== 'aberto' && m !== 'travado') return '';
    const min = minutos();
    const txt = m === 'travado' ? App.t('Travado. Título e conteúdo ficam cifrados.') : min === 0 ? App.t('Aberto. Trava ao sair desta tela.') : App.t('Aberto. Trava sozinho após {n} min sem uso.', { n: min });
    return `<p class="vault-estado" data-estado="${m}" role="status">${icone('cadeado')}<span>${txt}</span></p>`;
  };
  const cabeca = (subtitulo, ctl = '') => `<div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">${T('Vault')}</h1><p class="subtitulo">${T(subtitulo)}</p>${estadoVault(raiz && raiz.dataset.modo)}</div>${ctl ? `<div class="cabeca-ctl">${ctl}</div>` : ''}</div>`;
  // Apagar o Vault em duas confirmações: 1) a palavra (e a senha, com o Vault aberto); 2) o mesmo bloco de confirmação de apagar uma nota.
  function blocoApagar() {
    if (!apagando) return `<div class="ajustes-acoes"><button type="button" class="botao perigo" data-vault="apagar">${T('Apagar Vault')}</button></div>`;
    const aberto = !!chave;
    const sem = T('Com o Vault travado, apagar não pede a senha: é a única saída para quem a esqueceu.');
    if (apagando === 2) {
      return `<div class="ct-confirma" role="alertdialog" aria-label="${T('Confirmar a exclusão')}"><p><strong>${T('Confirmar a exclusão')}</strong></p>
        <p>${T('Apagar o Vault inteiro, em todos os seus aparelhos? Antes, o app guarda uma cópia neste navegador, que “Restaurar cópia” em Ajustes devolve enquanto outra importação, restauração ou exclusão do Vault não a trocar.')}</p>
        ${aberto ? '' : `<p>${sem}</p>`}
        <p class="aviso" role="alert" data-vault-msg></p>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-vault="apagar-sim">${T('Apagar Vault')}</button><button type="button" class="botao" data-vault="apagar-nao">${T('Cancelar')}</button></div></div>`;
    }
    const p = App.t('APAGAR');
    return `<form class="ct-confirma" data-vault-form="apagar" role="alertdialog" aria-label="${T('Apagar Vault')}" autocomplete="off" novalidate>
      <p>${aberto ? T('Com o Vault aberto, apagar também pede a senha, só para evitar engano: travado, o Vault apaga sem ela.') : sem}</p>
      <label class="aj-campo">${T('Para confirmar, digite {p}', { p })}<input type="text" name="palavra" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      ${aberto ? campoSenha('senha', App.t('Senha'), 'current-password') : ''}
      <p class="aviso" role="alert" data-vault-msg></p>
      <div class="ajustes-acoes"><button type="submit" class="botao perigo">${T('Continuar')}</button>
        <button type="button" class="botao" data-vault="apagar-nao">${T('Cancelar')}</button></div></form>`;
  }
  const secaoApagar = () => `<section class="vault-bloco vault-perigo"><h2>${T('Apagar Vault')}</h2>
    <p class="subtitulo">${T('Isto apaga todas as notas do Vault em todos os seus aparelhos. Nada vai para a Lixeira: só volta por “Restaurar cópia” em Ajustes, neste navegador, enquanto outra importação, restauração ou exclusão do Vault não trocar a cópia.')}</p>
    <div data-vault-apagar>${blocoApagar()}</div></section>`;

  function desenhar() {
    if (!raiz || !raiz.isConnected) return;
    const m = modo();
    raiz.dataset.modo = m;
    if (m === 'sem-cripto') {
      raiz.innerHTML = `${cabeca('Notas privadas, cifradas neste navegador.')}<section class="vault-bloco"><h2>${T('O Vault precisa de https ou localhost')}</h2>
        <p class="subtitulo">${T('Este navegador não libera a criptografia nesta página (por exemplo, aberta como arquivo). Abra o app por https ou localhost para usar o Vault.')}</p></section>`;
    } else if (m === 'criar') {
      raiz.innerHTML = `${cabeca('Notas privadas, cifradas neste navegador.')}${aviso()}<section class="vault-bloco"><h2>${T('Criar o Vault')}</h2>
        <p class="subtitulo">${T('Título e conteúdo são cifrados neste navegador antes de salvar ou sincronizar. O servidor guarda só texto cifrado. A proteção depende da força da senha e vale contra quem lê o banco, não contra quem altera o app publicado.')}</p>
        <form class="vault-form" data-vault-form="criar" novalidate>
          ${campoUsuario()}
          ${campoSenha('senha', App.t('Senha (mínimo de {n} caracteres)', { n: MIN_SENHA }), 'new-password')}
          ${medidor()}
          ${campoSenha('confirma', App.t('Repita a senha'), 'new-password')}
          <label class="vault-ciente"><input type="checkbox" name="ciente" required aria-required="true"><span>${T('Li e compreendi: se eu esquecer a senha, o conteúdo se perde para sempre e ninguém consegue recuperá-lo.')}</span></label>
          <p class="aviso" role="alert" data-vault-msg></p>
          <div class="ajustes-acoes"><button type="submit" class="botao primario">${T('Criar Vault')}</button></div>
        </form></section>`;
    } else if (m === 'travado') {
      raiz.innerHTML = `${cabeca('Notas privadas, cifradas neste navegador.')}${aviso()}<section class="vault-bloco"><h2>${T('Abrir o Vault')}</h2>
        <p class="subtitulo">${T('Digite a senha para ler suas notas. Sem ela, quem lê o banco vê só texto cifrado.')}</p>
        ${avisoIter()}
        <form class="vault-form" data-vault-form="destravar" novalidate>
          ${campoUsuario()}
          ${campoSenha('senha', App.t('Senha'), 'current-password')}
          <p class="aviso" role="alert" data-vault-msg></p>
          <div class="ajustes-acoes"><button type="submit" class="botao primario">${T('Destravar')}</button></div>
        </form></section>
        ${secaoApagar()}`;
    } else {
      raiz.innerHTML = `${cabeca('Notas privadas, cifradas neste navegador.', `<button type="button" class="botao" data-vault="nova">${T('Nova nota')}</button><button type="button" class="botao" data-vault="travar">${icone('cadeado')}${T('Travar')}</button>`)}
        ${aviso()}
        <input type="search" class="vault-busca" data-vault-busca value="${esc(busca)}" placeholder="${T('Buscar nas notas')}" aria-label="${T('Buscar nas notas')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
        <ul class="vault-lista" data-vault-lista></ul>
        <section class="vault-bloco"><h2>${T('Segurança')}</h2>
          <p class="subtitulo">${T('Cifrados: título e conteúdo de cada nota. Visíveis sem a senha: datas, quantidade e tamanho aproximado das notas, e quando a senha foi trocada. Exportações e backups levam só o texto cifrado. A proteção depende da força da senha e vale contra quem lê o banco, não contra quem altera o app publicado.')}</p>
          <div class="ajustes-acoes"><button type="button" class="botao" data-vault="trocar">${T('Trocar senha')}</button></div></section>
        ${secaoApagar()}`;
      sigLista = null; // <ul> novo e vazio: tem de desenhar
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
      if (daAntiga(n, v)) { cache.set(n.id, { iv: n.iv, ct: n.ct, antiga: true }); continue; } // não tenta a chave atual e não reescreve nada
      let nota;
      try { nota = await abrirNota(k, n); } catch (err) { nota = { erro: true }; }
      if (g !== geracao || seq !== seqLista) return;
      cache.set(n.id, { iv: n.iv, ct: n.ct, ...nota });
    }
    const vivas = new Set(ativas.map(n => n.id));
    for (const id of cache.keys()) if (!vivas.has(id)) cache.delete(id);
    // Todo 'mudou' (pull, lembrete, Google Calendar) passa por aqui: sem mudança nas notas, na busca ou nos avisos, não recria a lista (e não tira o foco de Apagar/Cancelar).
    if (assinatura(ativas) === sigLista) return;
    desenharLista();
  }
  const assinatura = ativas => JSON.stringify([ativas.map(n => [n.id, n.iv, n.ct, n.atualizadoEm]), busca, apagandoNota, senhaAntigaPara]);
  function desenharLista() {
    const ul = raiz && raiz.querySelector('[data-vault-lista]'), v = App.estado.vault;
    if (!ul || !v || !chave) return;
    sigLista = assinatura(v.entradas.filter(x => { const c = !x.excluidoEm && cache.get(x.id); return !!c && c.iv === x.iv && c.ct === x.ct; }));
    const q = App.u.norm(busca.trim());
    const notas = v.entradas.filter(x => !x.excluidoEm && cache.has(x.id)).map(x => ({ e: x, n: cache.get(x.id) }))
      .filter(({ n }) => !q || (!n.erro && !n.antiga && App.u.norm(`${n.titulo}\n${n.texto}`).includes(q)))
      .sort((a, b) => Date.parse(b.e.atualizadoEm) - Date.parse(a.e.atualizadoEm));
    if (!notas.length) { ul.innerHTML = `<li class="vazio">${T(q ? 'Nada encontrado.' : 'Nenhuma nota ainda.')}</li>`; return; }
    // A senha antiga em digitação sobrevive a um redesenho (sincronização, busca).
    const campoAntigo = ul.querySelector('input[name="antiga"]'), digitado = campoAntigo ? campoAntigo.value : '', tinhaFoco = !!campoAntigo && document.activeElement === campoAntigo;
    ul.innerHTML = notas.map(({ e, n }) => {
      const id = esc(e.id), quando = esc(App.u.fmtData(App.u.iso(new Date(e.atualizadoEm))));
      const confirma = apagandoNota === e.id ? `<div class="vault-nota-confirma" role="alertdialog" aria-label="${T('Apagar')}"><p>${T('Apagar esta nota para sempre? Ela não vai para a Lixeira.')}</p>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-vault="nota-apagar-sim" data-id="${id}">${T('Apagar')}</button><button type="button" class="botao" data-vault="nota-apagar-nao">${T('Cancelar')}</button></div></div>` : '';
      const antiga = n.antiga && senhaAntigaPara === e.id ? `<form class="vault-nota-confirma" data-vault-form="antiga" data-id="${id}" autocomplete="off" novalidate>
        <p>${T('Esta nota foi salva com uma senha que já foi trocada e continua guardada, sem alteração. Informe a senha antiga para reabri-la: ela é recifrada com a senha atual.')}</p>
        ${campoSenha('antiga', App.t('Senha antiga'), 'current-password')}
        <p class="aviso" role="alert" data-vault-msg></p>
        <div class="ajustes-acoes"><button type="submit" class="botao">${T('Reabrir')}</button><button type="button" class="botao" data-vault="antiga-nao">${T('Cancelar')}</button></div></form>` : '';
      const corpo = n.erro
        ? `<div class="vault-nota-abrir vault-nota-erro"><span class="vault-nota-titulo">${T('Nota ilegível')}</span><span class="vault-nota-data">${T('Não foi possível decifrar: os dados foram alterados ou corrompidos, ou a nota foi salva com outra senha. Nada foi apagado.')}</span></div>`
        : n.antiga
          ? `<button type="button" class="vault-nota-abrir vault-nota-erro" data-vault="antiga-abrir" data-id="${id}"><span class="vault-nota-titulo">${T('Nota com senha antiga')}</span><span class="vault-nota-data">${T('precisa da senha antiga')} · ${quando} · ${T('Informar senha antiga')}</span></button>`
          : `<button type="button" class="vault-nota-abrir" data-vault="nota-abrir" data-id="${id}"><span class="vault-nota-titulo">${esc(n.titulo || App.t('Sem título'))}</span><span class="vault-nota-data">${quando}</span></button>`;
      return `<li class="vault-nota"><div class="vault-nota-linha">${corpo}<button type="button" class="link perigo" data-vault="nota-apagar" data-id="${id}">${T('Apagar')}</button></div>${antiga}${confirma}</li>`;
    }).join('');
    const novo = ul.querySelector('input[name="antiga"]');
    if (novo && digitado) novo.value = digitado;
    if (novo && tinhaFoco) novo.focus({ preventScroll: true });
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
    const senha = form.elements.senha.value, forca = avaliarSenha(senha);
    if (!forca.ok) return msgEm(form, erroSenha(forca));
    if (senha !== form.elements.confirma.value) return msgEm(form, App.t('As senhas não são iguais.'));
    if (!form.elements.ciente.checked) return msgEm(form, App.t('Marque a caixa para confirmar que entendeu.'));
    // Dois aparelhos criando cada um o seu: um verificador venceria o outro e as notas do perdedor nunca mais abririam.
    if (App.sync && !App.sync.jaSincronizou()) return msgEm(form, App.t('Aguarde a primeira sincronização: este Vault pode já existir em outro aparelho.'));
    return ocupar(form, async () => {
      try {
        const salt = paraB64(aleatorio(16)), k = await derivar(senha, salt, ITER), verificador = await cifrar(k, TEXTO_VERIFICADOR, CTX_VERIFICADOR);
        if (App.estado.vault) { desenhar(); return; } // chegou um Vault enquanto derivava
        abrirCom(k, salt, ITER, verificador);
        App.estado.vault = { salt, iter: ITER, verificador, atualizadoEm: App.u.agora(), entradas: [] };
        App.salvar();
        App.salvarAgora();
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
      const vAtual = App.estado.vault;
      if (!vAtual || vAtual.salt !== meta.salt || vAtual.iter !== meta.iter || !vAtual.verificador || vAtual.verificador.ct !== meta.verificador.ct) { desenhar(); return; } // o Vault mudou enquanto derivava
      if (!k) { msgEm(form, App.t('Não foi possível destravar. Tente de novo em {n} s.', { n: errou() })); return; }
      abrirCom(k, meta.salt, meta.iter, meta.verificador);
      desenhar();
    });
  }

  const redesenharApagar = () => {
    const box = raiz && raiz.querySelector('[data-vault-apagar]');
    if (box) box.innerHTML = blocoApagar();
    const c = box && box.querySelector('input[name="palavra"], [data-vault="apagar-sim"]');
    if (c) c.focus();
  };
  // Passo 1: a palavra e, com o Vault aberto, a senha (verificada aqui, sem tocar no estado). O passo 2 é o clique em apagar-sim.
  async function aoApagarVault(form) {
    if (form.elements.palavra.value.trim() !== App.t('APAGAR')) return msgEm(form, App.t('Digite a palavra exatamente como aparece.'));
    if (!chave) { apagando = 2; redesenharApagar(); return undefined; }
    const senha = form.elements.senha.value, s = espera(), g = geracao, v = App.estado.vault;
    if (s) return msgEm(form, App.t('Aguarde {n} s para tentar de novo.', { n: s }));
    if (!senha) return msgEm(form, App.t('Digite a senha.'));
    return ocupar(form, async () => {
      let ok = false;
      try { ok = await confere(await derivar(senha, v.salt, v.iter), v.verificador); } catch (err) { ok = false; }
      form.elements.senha.value = '';
      if (g !== geracao || App.estado.vault !== v) return; // travou ou o Vault mudou enquanto derivava
      if (!ok) { msgEm(form, App.t('Senha atual incorreta ou indisponível. Tente de novo em {n} s.', { n: errou() })); return; }
      apagando = 2;
      redesenharApagar();
    });
  }
  function apagarVault() {
    const box = raiz && raiz.querySelector('[data-vault-apagar]');
    if (!App.backup()) return msgEm(box, App.t('Não foi possível guardar a cópia de segurança. Nada foi apagado.')); // a cópia é o que permite voltar atrás
    apagando = 0;
    App.estado.vault = null; // o rastreio de core.js transforma meta e notas em lápides
    travar();
    App.salvar();
    App.salvarAgora();
    App.toast(App.t('Vault apagado.'));
    return undefined;
  }

  // Nota salva com a chave de antes de uma troca de senha: a senha antiga abre todas as notas do mesmo salt e iter, e cada uma é recifrada com a chave atual.
  async function aoSenhaAntiga(form) {
    const id = form.dataset.id, senha = form.elements.antiga.value, s = espera();
    if (s) return msgEm(form, App.t('Aguarde {n} s para tentar de novo.', { n: s }));
    if (!senha) return msgEm(form, App.t('Digite a senha.'));
    const v = App.estado.vault, alvo = v && v.entradas.find(x => x.id === id);
    if (!naMemoria() || !alvo || !daAntiga(alvo, v)) return undefined;
    const g = geracao, kAtual = chave, { salt, iter } = alvo, salAtual = saltAtual, iterNova = iterAtual;
    return ocupar(form, async () => {
      const refeitas = [];
      try {
        const kAntiga = await derivar(senha, salt, iter);
        for (const n of [...v.entradas]) {
          if (n.excluidoEm || n.salt !== salt || n.iter !== iter) continue;
          let claro;
          try { claro = await abrirNota(kAntiga, n); } catch (err) { continue; }
          refeitas.push({ id: n.id, iv0: n.iv, ct0: n.ct, claro, ...(await fecharNota(kAtual, n.id, claro)) });
        }
      } catch (err) { msgEm(form, App.t('Não foi possível concluir. Nada foi alterado.')); return; }
      if (form.isConnected) form.elements.antiga.value = '';
      if (g !== geracao || !naMemoria()) return;
      if (!refeitas.length) { msgEm(form, App.t('Senha antiga incorreta. Tente de novo em {n} s.', { n: errou() })); return; }
      const agora = App.u.agora();
      let feitas = 0;
      for (const r of refeitas) {
        const atual = App.estado.vault.entradas.find(x => x.id === r.id);
        if (!atual || atual.iv !== r.iv0 || atual.ct !== r.ct0) continue; // mudou enquanto a senha era derivada
        Object.assign(atual, { iv: r.iv, ct: r.ct, salt: salAtual, iter: iterNova, atualizadoEm: agora });
        cache.set(r.id, { iv: r.iv, ct: r.ct, titulo: r.claro.titulo, texto: r.claro.texto });
        feitas++;
      }
      senhaAntigaPara = null;
      if (feitas) { App.salvar(); App.salvarAgora(); App.toast(App.t('Recifradas com a senha atual: {n}.', { n: feitas })); }
      desenharLista();
    });
  }

  // ---------- Folha da nota ----------
  const naMemoria = () => { // chave ainda vale para o Vault que está no estado
    const v = App.estado.vault;
    return !!(chave && v && v.salt === saltAtual && v.iter === iterAtual && v.verificador && v.verificador.ct === verifAtual);
  };
  async function salvarNota(id, nota) {
    const g = geracao, k = chave;
    if (!cabe(nota)) return 'grande';
    const novoId = id || App.u.id('v');
    const { iv, ct } = await fecharNota(k, novoId, nota);
    if (g !== geracao || !naMemoria()) return 'travado';
    const v = App.estado.vault, agora = App.u.agora(), atual = v.entradas.find(x => x.id === novoId);
    // salt e iter vão em cada nota: se a senha for trocada em outro aparelho, esta nota continua achando a chave que a cifrou.
    if (atual) Object.assign(atual, { iv, ct, salt: saltAtual, iter: iterAtual, atualizadoEm: agora });
    else v.entradas.push({ id: novoId, iv, ct, salt: saltAtual, iter: iterAtual, criadoEm: agora, atualizadoEm: agora, excluidoEm: null });
    cache.set(novoId, { iv, ct, ...nota });
    App.salvar();
    App.salvarAgora();
    return 'ok';
  }
  function abrirFolhaNota(id) {
    const n = id ? cache.get(id) : null;
    if (id && (!n || n.erro)) return;
    let salvando = false;
    let esta = null;
    App.folha({
      titulo: App.t(id ? 'Editar nota' : 'Nova nota'), classe: 'folha-edicao vault-folha vault-folha-nota',
      html: `<div class="grupo"><label class="campo pilha"><input type="text" name="titulo" value="${esc(n ? n.titulo : '')}" placeholder="${T('Título')}" aria-label="${T('Título')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></label></div>
        <div class="grupo"><div class="md-troca" role="group" aria-label="${T('Notas')}"><button type="button" class="pilula on" data-md="editar" aria-pressed="true">${T('Editar')}</button><button type="button" class="pilula" data-md="previa" aria-pressed="false">${T('Prévia')}</button></div>
          <label class="campo pilha"><textarea name="texto" placeholder="${T('Escreva em Markdown…')}" aria-label="${T('Notas')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">${esc(n ? n.texto : '')}</textarea></label>
          <div class="notas md md-previa" data-md-previa hidden></div></div>
        <p class="aviso" role="alert" data-vault-msg></p>`,
      aoMontar(dlg) {
        esta = dlg;
        const troca = dlg.querySelector('.md-troca'), ta = dlg.querySelector('textarea[name="texto"]'), box = dlg.querySelector('[data-md-previa]'), campoTitulo = dlg.querySelector('input[name="titulo"]');
        folhas.set(dlg, { id, titulo0: n ? n.titulo : '', texto0: n ? n.texto : '', ler: () => ({ titulo: campoTitulo.value, texto: ta.value }) });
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
        campoTitulo.focus();
      },
      aoFechar() { folhas.delete(esta); },
      aoSalvar(form, dlg) {
        if (salvando) return false;
        salvando = true;
        salvarNota(id, { titulo: form.elements.titulo.value.trim(), texto: form.elements.texto.value }).then(r => {
          salvando = false;
          if (r === 'grande') msgEm(dlg, App.t('A nota é grande demais para o Vault.'));
          else if (r === 'ok') { dlg.close(); App.toast(App.t('Nota salva.')); }
          else if (r === 'travado' && dlg.isConnected) {
            if (chave && !naMemoria()) travar('mudou');
            else msgEm(dlg, App.t('O Vault travou antes de salvar. Nada foi alterado.'));
          }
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
      // Nota de uma senha ainda mais antiga (ou ilegível): continua como está, sem tocar. Ela nunca bloqueia a troca nem é apagada.
      if (daAntiga(n, antes)) { entradas.push({ ...n }); continue; }
      let claro;
      try { claro = await abrirNota(kAtual, n); } catch (err) { entradas.push(n.salt ? { ...n } : { ...n, salt: antes.salt, iter: antes.iter, atualizadoEm: agora }); continue; }
      entradas.push({ ...n, ...(await fecharNota(kNova, n.id, claro)), salt, iter: ITER, atualizadoEm: agora });
    }
    if (g !== geracao) return 'travado';
    if (JSON.stringify(App.estado.vault) !== foto) return 'mudou';
    cache.clear();
    abrirCom(kNova, salt, ITER, verificador);
    App.estado.vault = { salt, iter: ITER, verificador, atualizadoEm: agora, entradas };
    App.salvar();
    App.salvarAgora();
    return 'ok';
  }
  function abrirFolhaTroca() {
    let esta = null;
    const bloquear = ev => {
      if (ev.type === 'keydown' && ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
    };
    const ocupada = sim => {
      if (!esta) return;
      esta.setAttribute('aria-busy', String(sim));
      esta.querySelectorAll('.folha-topo button, [data-vault-ver]').forEach(b => { b.disabled = sim; });
      esta.querySelectorAll('input').forEach(c => { c.readOnly = sim; });
      const f = sim ? 'addEventListener' : 'removeEventListener';
      document[f]('keydown', bloquear, true);
      ['cancel', 'pointerdown', 'mousedown'].forEach(t => esta[f](t, bloquear, true));
    };
    App.folha({
      titulo: App.t('Trocar senha'), salvar: App.t('Trocar senha'), classe: 'vault-folha',
      html: `<div class="vault-folha-senhas">${campoUsuario()}${campoSenha('atual', App.t('Senha atual'), 'current-password')}${campoSenha('nova', App.t('Nova senha (mínimo de {n} caracteres)', { n: MIN_SENHA }), 'new-password')}${medidor()}${campoSenha('confirma', App.t('Repita a nova senha'), 'new-password')}</div>
        <p class="vault-aviso">${T('Se você esquecer a senha, o conteúdo se perde para sempre. Ninguém consegue recuperá-lo, nem o dono do site.')}</p>
        <p class="vault-aviso">${T('Trocar a senha não recifra arquivos exportados, a cópia de “Restaurar cópia” nem aparelhos ainda sem sincronizar: eles continuam abrindo com a senha antiga.')}</p>
        <p class="aviso" role="alert" data-vault-msg></p>`,
      aoMontar(dlg) { esta = dlg; folhas.set(dlg, {}); ligarSenhas(dlg); dlg.querySelector('input[name="atual"]').focus(); },
      aoFechar() { ocupada(false); folhas.delete(esta); },
      aoSalvar(form, dlg) {
        const { atual, nova, confirma } = form.elements, s = espera();
        if (s) { msgEm(dlg, App.t('Aguarde {n} s para tentar de novo.', { n: s })); return false; }
        const forca = avaliarSenha(nova.value);
        if (!forca.ok) { msgEm(dlg, erroSenha(forca)); return false; }
        if (nova.value !== confirma.value) { msgEm(dlg, App.t('As senhas não são iguais.')); return false; }
        if (ocupado) return false;
        ocupado = true;
        ocupada(true);
        msgEm(dlg, App.t('Trocando a senha…'));
        trocarSenha(atual.value, nova.value).catch(() => 'erro').then(r => {
          ocupado = false;
          ocupada(false);
          if (r === 'travado') return;
          if (r === 'ok') {
            const v = App.estado.vault, pendentes = v ? v.entradas.filter(x => daAntiga(x, v)).length : 0;
            dlg.close();
            App.toast(pendentes ? App.t('Senha trocada. Notas que ainda precisam da senha antiga: {n}. Arquivos exportados e cópias de antes continuam abrindo com a senha antiga.', { n: pendentes }) : App.t('Senha trocada. Arquivos exportados e cópias de antes continuam abrindo com a senha antiga.'), { ms: 10000 });
            return;
          }
          const texto = r === 'senha' ? App.t('Senha atual incorreta ou indisponível. Tente de novo em {n} s.', { n: errou() })
            : r === 'mudou' ? App.t('O Vault mudou enquanto a senha era trocada. Nada foi alterado: tente de novo.')
              : App.t('Não foi possível concluir. Nada foi alterado.');
          msgEm(dlg, texto);
        });
        return false;
      }
    });
  }

  // ---------- Ligações ----------
  const focarNaLista = (sel, id) => {
    const ul = raiz && raiz.querySelector('[data-vault-lista]');
    const b = ul && [...ul.querySelectorAll(sel)].find(x => !id || x.dataset.id === id);
    if (b) b.focus();
  };
  function ligar(el) {
    ligarSenhas(el);
    el.addEventListener('submit', ev => {
      const form = ev.target.closest('[data-vault-form]');
      if (!form) return;
      ev.preventDefault();
      const f = form.dataset.vaultForm;
      if (f === 'criar') aoCriar(form);
      else if (f === 'destravar') aoDestravar(form);
      else if (f === 'apagar') aoApagarVault(form);
      else if (f === 'antiga') aoSenhaAntiga(form);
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
      if (a === 'travar') travar('pessoa');
      else if (a === 'nova' && chave) abrirFolhaNota(null);
      else if (a === 'nota-abrir' && chave) abrirFolhaNota(id);
      else if (a === 'trocar' && chave) abrirFolhaTroca();
      else if (a === 'apagar') { apagando = 1; redesenharApagar(); }
      else if (a === 'apagar-nao') { apagando = 0; redesenharApagar(); }
      else if (a === 'apagar-sim' && apagando === 2) apagarVault();
      else if (a === 'antiga-abrir' && chave) { senhaAntigaPara = id; desenharLista(); const c = el.querySelector('input[name="antiga"]'); if (c) c.focus(); }
      else if (a === 'antiga-nao') { const era = senhaAntigaPara; senhaAntigaPara = null; desenharLista(); focarNaLista('[data-vault="antiga-abrir"]', era); }
      else if (a === 'nota-apagar') { apagandoNota = id; desenharLista(); focarNaLista('[data-vault="nota-apagar-sim"]'); }
      else if (a === 'nota-apagar-nao') { const era = apagandoNota; apagandoNota = null; desenharLista(); focarNaLista('[data-vault="nota-apagar"]', era); }
      else if (a === 'nota-apagar-sim' && naMemoria()) { // sem Lixeira: a Lixeira não consegue ler a nota. A lápide vem do rastreio de core.js
        App.estado.vault.entradas = App.estado.vault.entradas.filter(x => x.id !== id);
        cache.delete(id);
        apagandoNota = null;
        App.salvar();
        App.salvarAgora();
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
      apagando = 0;
      apagandoNota = null;
      senhaAntigaPara = null;
      ligar(raiz);
      desenhar();
    }
  });
  App.on('rota', ({ rota }) => { // texto aberto só existe na tela do Vault
    if (rota.visao === 'vault') {
      if (chave && fora) { fora = false; ultimoUso = Date.now(); armar(); }
      return;
    }
    if (chave && imediato()) travar('imediato');
    else {
      const guardar = chave ? { lista: rascunhos(), k: chave, salt: saltAtual, iter: iterAtual } : null;
      fecharFolhas();
      if (guardar && guardar.lista.length) salvarRascunhos(guardar);
      if (chave && !fora) {
        fora = true;
        seqLista++;
        cache.clear();
        sigLista = null;
        busca = '';
        apagandoNota = null;
        senhaAntigaPara = null;
        ultimoUso = Date.now();
        armar();
      }
    }
    raiz = null;
  });
  App.on('mudou', () => {
    if (chave && !naMemoria()) { travar('mudou'); return; } // Vault trocado por importação, outra aba ou outro aparelho: esta chave não serve mais
    if (chave && imediato() && !(raiz && raiz.isConnected)) { travar('imediato'); return; } // a opção virou Imediatamente com o Vault aberto fora da tela dele
    if (chave) armar(); // a opção de tempo pode ter mudado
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
  App.vault = { MINUTOS, minutos, disponivel, aberto: () => !!chave, travar: () => travar(), _inatividadeTeste(ms) { limiteTeste = ms; if (chave) { ultimoUso = Date.now(); armar(); } },
    _faltaTeste: () => (chave && !imediato() ? Math.max(0, ultimoUso + limite() - Date.now()) : null) };
})();
