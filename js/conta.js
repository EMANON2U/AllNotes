(function () {
  'use strict';
  window.App = window.App || {};
  const cfg = App.CONFIG || {};
  const url = String(cfg.supabaseUrl || '').trim(), chaveAnon = String(cfg.supabaseAnonKey || '').trim();
  const ativa = App.contaAtiva = !!(url && chaveAnon);

  document.write(ativa
    ? '<script src="js/vendor/supabase-2.117.3.js"><\/script><script src="js/sync.js"><\/script>'
    : '<script src="dados.exemplo.js"><\/script><script src="dados.local.js"><\/script>');
  if (!ativa) return;

  const VERSAO_TERMOS = '2026-12-10.2';
  const CHAVE_ACEITE = 'organizador-aceite-pendente', CHAVE_CONTA = 'organizador-conta', CHAVE_AVISO = 'organizador-aviso';
  const ESPERA_REENVIO = 60;
  const ROTULOS = { sincronizado: 'Sincronizado', sincronizando: 'Sincronizando…', offline: 'Offline', erro: 'Erro ao sincronizar' };

  let cliente = null, usuario = null, roteadorLigado = false, saindo = false, verificando = null, posPullEmCurso = null;
  let timerReenvio = null, secaoAjustes = null, modoAjustes = null, msgAjustes = '', timerVerificar = null, falhasVerificacao = 0;

  const T = (texto, vars) => App.u.T(texto, vars);
  const ler = k => { try { return localStorage.getItem(k); } catch (err) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (err) {} };
  const tirar = k => { try { localStorage.removeItem(k); } catch (err) {} };
  const pausa = n => new Promise(r => setTimeout(r, n));
  const PRAZO_USUARIO = 10000;
  const erroDeRede = e => navigator.onLine === false || !e || e.status === 0 || e.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|load failed/i.test(e.message || '');

  function chaveSecreta(k) {
    if (/^sb_secret_/i.test(k)) return true;
    try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (err) { return false; }
  }

  const CIFRA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const glifo = () => CIFRA[Math.floor(Math.random() * CIFRA.length)];
  const CADEADO = `<svg class="ct-cadeado" viewBox="0 0 64 80" focusable="false">
    <path class="ct-arco" pathLength="1" d="M21 40V25a11 11 0 0 1 22 0v15"/>
    <path class="ct-cad-fundo" d="M17 36h30a7 7 0 0 1 7 7v22a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7V43a7 7 0 0 1 7-7z"/>
    <path pathLength="1" d="M17 36h30a7 7 0 0 1 7 7v22a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7V43a7 7 0 0 1 7-7z"/>
    <path pathLength="1" d="M32 47.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7M32 54.5v6"/></svg>`;
  let cena = null, corAntes = null;

  function pararCena() {
    if (cena) cena.parar();
    cena = null;
  }

  function corDaBarra(cipreste) {
    const m = document.querySelector('meta[name="theme-color"]');
    if (!m) return;
    if (cipreste) {
      if (corAntes === null) corAntes = m.getAttribute('content');
      m.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--cip-fundo').trim() || corAntes);
    } else if (corAntes !== null) {
      m.setAttribute('content', corAntes);
      corAntes = null;
    }
  }

  function htmlCena(estado) {
    const hoje = new Intl.DateTimeFormat(App.u.locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).replace('-feira', '');
    const titulo = hoje.charAt(0).toLocaleUpperCase(App.u.locale) + hoje.slice(1);
    const itens = ['Pagar a conta de luz até sexta', 'Ligar para a contadora às 15h', 'Senha do Wi-Fi da casa da praia'];
    return `<div class="ct-cena" data-cena="${estado === 'aberto' ? 'aberto' : 'legivel'}"${estado === 'aberto' ? '' : ' data-entrada'} aria-hidden="true">
      <div class="ct-nota"><p class="ct-nota-tit"><span data-cifra>${App.u.esc(titulo)}</span></p>
        <ul class="ct-nota-lista">${itens.map(x => `<li><span data-cifra>${T(x)}</span></li>`).join('')}</ul>${CADEADO}</div></div>`;
  }

  function ligarCena(t) {
    const el = t.querySelector('.ct-cena');
    if (!el) return;
    const spans = [...el.querySelectorAll('[data-cifra]')];
    const claro = spans.map(s => Array.from(s.textContent));
    const cifrado = claro.map(cs => cs.map((_, j) => (j < Math.ceil(cs.length * .8) ? glifo() : '')));
    const reduz = App.u.reduzMovimento();
    let raf = 0, timers = [], atual = claro.map(cs => cs.slice());
    const mostrar = () => spans.forEach((s, i) => { s.textContent = atual[i].join(''); });
    const escrever = alvo => { atual = alvo.map(cs => cs.slice()); mostrar(); };
    const animar = (alvo, dur, fim) => {
      cancelAnimationFrame(raf);
      const de = atual.map(cs => cs.slice());
      const planos = alvo.map(cs => cs.map((_, j) => {
        const ini = (j / Math.max(1, cs.length)) * dur * .55 + Math.random() * dur * .3;
        return [ini, ini + dur * .15];
      }));
      const t0 = performance.now();
      let ultimo = -Infinity;
      const passo = agora => {
        const dt = agora - t0;
        if (dt >= dur) { escrever(alvo); if (fim) fim(); return; }
        if (agora - ultimo >= 45) {
          ultimo = agora;
          atual = alvo.map((cs, i) => cs.map((c, j) => {
            const [ini, fimC] = planos[i][j], antes = de[i][j];
            if (antes === c || dt >= fimC) return c;
            return dt < ini ? antes : glifo();
          }));
          mostrar();
        }
        raf = requestAnimationFrame(passo);
      };
      raf = requestAnimationFrame(passo);
    };
    const parar = () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; };
    const abrir = () => {
      if (el.dataset.cena === 'aberto') return;
      parar();
      el.dataset.cena = 'aberto';
      if (reduz) escrever(claro);
      else timers.push(setTimeout(() => animar(claro, 900), 250));
    };
    if (el.dataset.cena === 'legivel') {
      if (reduz) { el.removeAttribute('data-entrada'); escrever(cifrado); el.dataset.cena = 'trancado'; }
      else timers.push(setTimeout(() => { el.dataset.cena = 'cifrando'; animar(cifrado, 1000, () => { el.dataset.cena = 'trancado'; }); }, 700));
    }
    cena = { parar, abrir };
  }

  function tela(html, opc) {
    clearInterval(timerReenvio);
    pararCena();
    const comCena = !!(opc && opc.cena);
    let t = document.getElementById('contaTela');
    if (!t) {
      t = document.createElement('div');
      t.id = 'contaTela';
      t.className = 'ct-tela';
      document.body.append(t);
    }
    document.body.classList.add('ct-bloqueado');
    t.classList.toggle('ct-cipreste', comCena);
    corDaBarra(comCena);
    const marca = `<div class="ct-marca"><span class="ct-logo" aria-hidden="true"></span><span>${T('AllNotes')}</span></div>`;
    t.innerHTML = comCena
      ? `<main class="ct-cartao ct-login"><div class="ct-topo">${marca}<span class="ct-beta">${T('Beta por convite')}</span></div>
        ${htmlCena(opc.cena)}<div class="ct-lado">${html}</div></main>`
      : `<main class="ct-cartao">${marca}${html}</main>`;
    if (comCena) ligarCena(t);
    return t;
  }
  const telaErro = texto => { tela(`<h1>${T('Não foi possível abrir')}</h1><p class="ct-texto" role="alert">${T(texto)}</p>`); };
  const telaCarregando = () => { tela(`<p class="ct-texto ct-carregando" role="status">${T('Carregando seus dados…')}</p>`); };

  function fecharTela() {
    clearInterval(timerReenvio);
    pararCena();
    corDaBarra(false);
    const t = document.getElementById('contaTela');
    if (t) t.remove();
    document.body.classList.remove('ct-bloqueado');
  }

  function textoAceite() {
    const link = (arquivo, nome) => `<a href="${arquivo}" target="_blank" rel="noopener">${T(nome)}</a>`;
    return T('Li e aceito os {termos} e a {privacidade}')
      .replace('{termos}', link('termos.html', 'Termos de Uso'))
      .replace('{privacidade}', link('privacidade.html', 'Política de Privacidade'));
  }

  function mostrarLogin(aviso, aberto) {
    const t = tela(`<h1>${T('Entrar')}</h1>
      <form class="ct-form" novalidate>
        <label class="ct-campo">${T('E-mail')}
          <input type="email" name="email" required autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="${T('voce@exemplo.com')}" aria-describedby="ctDica"></label>
        <p class="ct-dica" id="ctDica">${T('Use o e-mail do convite. Enviamos um link de acesso, sem senha.')}</p>
        <label class="ct-aceite"><input type="checkbox" name="aceite" required><span>${textoAceite()}</span></label>
        <p class="ct-msg" role="alert" data-msg>${aviso ? T(aviso) : ''}</p>
        <button type="submit" class="ct-primario">${T('Enviar link de acesso')}</button>
        ${App.CONFIG.entrarComGoogle === true ? `<button type="button" class="ct-google" data-google>${T('Entrar com Google')}</button>` : ''}
      </form>`, { cena: aberto ? 'aberto' : 'entrada' });
    const f = t.querySelector('form'), msg = t.querySelector('[data-msg]');
    f.addEventListener('focusin', () => { if (cena) cena.abrir(); });
    if (aberto) f.email.focus();
    if (t.querySelector('[data-google]')) t.querySelector('[data-google]').addEventListener('click', async () => {
      if (!f.aceite.checked) { msg.textContent = App.t('Para continuar, aceite os Termos de Uso e a Política de Privacidade.'); f.aceite.focus(); return; }
      gravar(CHAVE_ACEITE, JSON.stringify({ em: new Date().toISOString(), versao: VERSAO_TERMOS }));
      let error = null;
      try {
        ({ error } = await cliente.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0] } }));
      } catch (err) { error = err; }
      if (error) msg.textContent = App.t(erroDeRede(error) ? 'Sem conexão. Verifique a internet e tente de novo.' : 'Não foi possível entrar com Google agora.');
    });
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      const email = f.email.value.trim();
      if (!email || !f.email.validity.valid) { msg.textContent = App.t('Digite um e-mail válido, como nome@exemplo.com.'); f.email.focus(); return; }
      if (!f.aceite.checked) { msg.textContent = App.t('Para continuar, aceite os Termos de Uso e a Política de Privacidade.'); f.aceite.focus(); return; }
      const b = f.querySelector('button');
      b.disabled = true;
      msg.textContent = '';
      gravar(CHAVE_ACEITE, JSON.stringify({ em: new Date().toISOString(), versao: VERSAO_TERMOS }));
      const falha = await enviarLink(email);
      b.disabled = false;
      if (falha) msg.textContent = App.t(falha);
      else mostrarEnviado(email);
    });
  }

  async function enviarLink(email) {
    let error = null;
    try {
      ({ error } = await cliente.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0], shouldCreateUser: false } }));
    } catch (err) { error = err; }
    if (!error) return null;
    const codigo = error.code || '';
    if (error.status === 429 || /rate_limit|too_many/i.test(codigo)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    if (['signup_disabled', 'otp_disabled', 'user_not_found', 'email_not_confirmed'].includes(codigo)) return null;
    if (codigo === 'email_address_invalid' || codigo === 'validation_failed') return 'Digite um e-mail válido, como nome@exemplo.com.';
    if (erroDeRede(error)) return 'Sem conexão. Verifique a internet e tente de novo.';
    return 'Não foi possível enviar agora. Tente de novo em instantes.';
  }

  function mostrarEnviado(email) {
    const t = tela(`<h1 tabindex="-1">${T('Confira seu e-mail')}</h1>
      <p class="ct-texto">${T('Se {email} puder entrar, o link chega em instantes. Abra-o neste mesmo navegador e confira também o spam.', { email })}</p>
      <div class="ct-acoes">
        <button type="button" class="botao" data-reenviar disabled></button>
        <button type="button" class="link" data-outro>${T('Usar outro e-mail')}</button>
      </div>
      <p class="ct-msg" role="alert" data-msg></p>`, { cena: 'aberto' });
    t.querySelector('h1').focus();
    const b = t.querySelector('[data-reenviar]'), msg = t.querySelector('[data-msg]');
    let resta = ESPERA_REENVIO;
    const passo = () => {
      b.disabled = resta > 0;
      b.textContent = resta > 0 ? App.t('Reenviar em {s}s', { s: resta }) : App.t('Reenviar link');
      if (resta <= 0) clearInterval(timerReenvio);
      resta--;
    };
    const contar = () => { clearInterval(timerReenvio); resta = ESPERA_REENVIO; passo(); timerReenvio = setInterval(passo, 1000); };
    contar();
    b.addEventListener('click', async () => {
      b.disabled = true;
      msg.textContent = '';
      const falha = await enviarLink(email);
      msg.textContent = falha ? App.t(falha) : App.t('Link reenviado.');
      contar();
    });
    t.querySelector('[data-outro]').addEventListener('click', () => mostrarLogin(null, true));
  }

  function lerRetorno() {
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
    return { erro: !!(q.get('error') || q.get('error_code') || h.get('error') || h.get('error_code')), codigo: q.has('code') };
  }
  function limparUrl() {
    const rota = location.hash.startsWith('#/') ? location.hash : '';
    if (location.search || location.hash !== rota) history.replaceState(null, '', location.pathname + rota);
  }

  async function iniciar() {
    if (chaveSecreta(chaveAnon)) return telaErro('Configuração insegura: js/config.js traz uma chave secreta. Use somente a chave pública.');
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return telaErro('Não foi possível carregar os arquivos do aplicativo. Recarregue a página.');
    telaCarregando();
    const retorno = lerRetorno();
    try {
      cliente = window.supabase.createClient(url, chaveAnon, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true, autoRefreshToken: true } });
    } catch (err) {
      return telaErro('A configuração do aplicativo está incompleta.');
    }
    let sessao = null, falhaSessao = null;
    try {
      const { data, error } = await cliente.auth.getSession();
      sessao = data && data.session;
      falhaSessao = error;
    } catch (err) { falhaSessao = err; }
    limparUrl();
    cliente.auth.onAuthStateChange(aoMudarSessao);
    App.on('sync:situacao', s => { mostrarSituacao(s); if (s === 'sincronizado') posPull().catch(console.error); });
    App.on('sync:cota', cheia => {
      if (cheia) App.toast(App.t('Limite da conta atingido: o que você criar agora fica só neste navegador, sem sincronizar.'), { ms: 12000 });
      if (secaoAjustes && secaoAjustes.isConnected && !modoAjustes) desenharConta();
    });
    if (sessao) {
      return abrirSessao(sessao.user);
    }
    const lembrada = (() => { try { return JSON.parse(ler(CHAVE_CONTA)); } catch (err) { return null; } })();
    if (falhaSessao && erroDeRede(falhaSessao) && lembrada && lembrada.id) return abrirSessao(lembrada);
    let aviso = null;
    try { aviso = sessionStorage.getItem(CHAVE_AVISO); sessionStorage.removeItem(CHAVE_AVISO); } catch (err) {}
    if (retorno.erro || retorno.codigo) aviso = 'Este link não vale mais: expirou, já foi usado ou foi aberto em outro navegador. Peça um novo.';
    return mostrarLogin(aviso);
  }

  function aoMudarSessao(evento, sessao) {
    if (saindo) return;
    if (evento === 'SIGNED_OUT' || (evento === 'SIGNED_IN' && sessao && (!usuario || sessao.user.id !== usuario.id))) setTimeout(() => location.reload(), 0);
  }

  async function abrirSessao(user) {
    usuario = { id: user.id, email: user.email || '' };
    App.registros.abrir(usuario.id);
    App.sync.preparar();
    mostrarSituacao(App.sync.situacao());
    if (App.sync.jaSincronizou() || navigator.onLine === false) mostrarApp();
    try { await verificarSessao(); } catch (err) { console.error(err); }
    if (!saindo) mostrarApp();
  }

  function verificarSessao() {
    if (!verificando) verificando = verificar().finally(() => { verificando = null; });
    return verificando;
  }
  const sessaoMorta = e => !!e && (e.status === 401 || e.status === 403 || e.status === 404 || e.name === 'AuthSessionMissingError' || e.code === 'session_not_found' || e.code === 'user_not_found');
  const contaInexistente = e => !!e && (e.code === 'user_not_found' || /user from sub claim in jwt does not exist|user not found/i.test(e.message || ''));
  async function verificar() {
    let data = null, error = null;
    const prazo = pausa(PRAZO_USUARIO).then(() => ({ data: null, error: { name: 'TimeoutError', message: 'Failed to fetch (tempo esgotado)', status: 0 } }));
    try { ({ data, error } = await Promise.race([cliente.auth.getUser(), prazo])); } catch (err) { error = err; }
    if (!error && !(data && data.user)) error = { name: 'AuthSessionMissingError' };
    if (error) {
      if (sessaoMorta(error)) return sessaoEncerrada(contaInexistente(error));
      if (!App.sync.ativo()) {
        const rede = erroDeRede(error);
        App.sync.definir(rede ? 'offline' : 'erro');
        window.addEventListener('online', verificarSessao, { once: true });
        clearTimeout(timerVerificar);
        falhasVerificacao++;
        timerVerificar = setTimeout(verificarSessao, rede ? 60000 : Math.min(300000, 5000 * 2 ** falhasVerificacao));
      }
      return;
    }
    falhasVerificacao = 0;
    if (data.user.id !== usuario.id) { location.reload(); return; }
    usuario.email = data.user.email || usuario.email;
    gravar(CHAVE_CONTA, JSON.stringify(usuario));
    if (App.sync.ativo()) return;
    await App.sync.iniciar(cliente, usuario.id);
    await posPull();
  }
  async function sessaoEncerrada(excluida) {
    App.vault.travar();
    saindo = true;
    App.sync.parar();
    await Promise.race([cliente.auth.signOut({ scope: 'local' }).catch(() => {}), pausa(5000)]);
    if (excluida) limparDaConta(); else tirar(CHAVE_CONTA);
    try { sessionStorage.setItem(CHAVE_AVISO, excluida ? 'Sua conta foi excluída.' : 'Sua sessão terminou. Entre de novo para continuar.'); } catch (err) {}
    location.reload();
  }

  function mostrarApp() {
    fecharTela();
    if (roteadorLigado) return;
    roteadorLigado = true;
    try { App.iniciarRoteador(); } catch (err) { console.error(err); }
    App.emit('mudou');
  }

  function posPull() {
    if (!App.sync.jaSincronizou()) return Promise.resolve();
    return posPullEmCurso || (posPullEmCurso = executarPosPull().catch(err => { posPullEmCurso = null; throw err; }));
  }
  function compararVersao(a, b) {
    const pa = a.split(/[-.]/).map(Number), pb = b.split(/[-.]/).map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  }
  async function executarPosPull() {
    const anon = App.sync.anonimoPendente();
    if (anon) await perguntarAnonimo(anon);
    const bruto = ler(CHAVE_ACEITE);
    if (bruto) {
      let pend = null;
      try { pend = JSON.parse(bruto); } catch (err) {}
      const atual = App.estado.perfil.aceite;
      if (pend && typeof pend.versao === 'string' && (!atual || typeof atual.versao !== 'string' || compararVersao(pend.versao, atual.versao) > 0)) { App.estado.perfil.aceite = pend; App.salvar(); App.salvarAgora(); }
      tirar(CHAVE_ACEITE);
    }
    try { if (App.lixeira) App.lixeira.purgar(); } catch (err) { console.error(err); }
    const aceite = App.estado.perfil.aceite;
    if (!aceite || aceite.versao !== VERSAO_TERMOS) await pedirAceite(!!aceite);
  }

  function pedirAceite(mudou) {
    return new Promise(fim => {
      const t = tela(`<h1 tabindex="-1">${T(mudou ? 'Os termos mudaram' : 'Aceite os termos')}</h1>
        <p class="ct-texto">${T(mudou ? 'Atualizamos os Termos de Uso e a Política de Privacidade. Leia e aceite para continuar usando o AllNotes.' : 'Para continuar usando o AllNotes, leia e aceite os Termos de Uso e a Política de Privacidade.')}</p>
        <form class="ct-form" novalidate>
          <label class="ct-aceite"><input type="checkbox" name="aceite" required><span>${textoAceite()}</span></label>
          <button type="submit" class="ct-primario">${T('Aceitar e continuar')}</button>
          <button type="button" class="link" data-sair>${T('Sair')}</button>
          <p class="ct-msg" role="alert" data-msg></p>
        </form>`);
      t.querySelector('h1').focus();
      const f = t.querySelector('form'), msg = t.querySelector('[data-msg]');
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        if (!f.aceite.checked) { msg.textContent = App.t('Para continuar, aceite os Termos de Uso e a Política de Privacidade.'); f.aceite.focus(); return; }
        App.estado.perfil.aceite = { em: new Date().toISOString(), versao: VERSAO_TERMOS };
        App.salvar();
        App.salvarAgora();
        fecharTela();
        fim();
      });
      t.querySelector('[data-sair]').addEventListener('click', async ev => {
        ev.target.disabled = true;
        msg.textContent = App.t('Enviando alterações…');
        await Promise.race([App.sync.enviarAgora(), pausa(8000)]);
        if (App.sync.temPendencias()) { ev.target.disabled = false; msg.textContent = App.t('Algumas alterações não foram enviadas. Aceite para continuar ou tente sair de novo quando houver conexão.'); return; }
        encerrar();
      });
    });
  }

  function amostraAnonima(anon) {
    const titulo = s => String(s || '').trim().slice(0, 60);
    return [...anon.itens.map(x => titulo(x.titulo)), ...anon.projetos.map(x => titulo(x.nome)),
      ...anon.janelas.filter(j => !j.id || !['tarefas', 'projetos'].includes(j.id)).map(x => titulo(x.nome))].filter(Boolean).slice(0, 3);
  }
  function exportarAnonimo(anon) {
    const blob = new Blob([JSON.stringify(anon.bruto, null, 2)], { type: 'application/json' });
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `organizador-anonimo-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function perguntarAnonimo(anon) {
    return new Promise(fim => {
      const amostra = amostraAnonima(anon);
      const notasPerdidas = anon.vault && App.estado.vault ? anon.vault.entradas.filter(x => !x.excluidoEm).length : 0;
      const t = tela(`<h1 tabindex="-1">${T('Levar estes dados para a sua conta?')}</h1>
        <p class="ct-texto">${T('Este navegador tem dados salvos antes do login ({n}). Uma cópia de segurança fica guardada aqui em qualquer caso.', { n: App.u.pl(anon.qtd, 'registro', 'registros') })}</p>
        ${amostra.length ? `<p class="ct-texto ct-amostra-tit">${T('Alguns deles:')}</p><ul class="ct-amostra">${amostra.map(x => `<li>${App.u.esc(x)}</li>`).join('')}</ul>` : ''}
        <p class="ct-texto">${T('Esta cópia não é apagada pelo app: fica neste navegador, sem prazo, até você remover os dados do site nas configurações do navegador. Quem usar este navegador pode vê-la.')}</p>
        ${notasPerdidas ? `<p class="ct-texto" role="alert"><strong>${T('Sua conta já tem um Vault. As {n} notas do Vault deste navegador não serão juntadas a ele: ficam só na cópia de segurança, que o app não consegue abrir. Exporte essa cópia agora se quiser guardá-las.', { n: notasPerdidas })}</strong></p>` : ''}
        <div class="ct-acoes">
          <button type="button" class="ct-primario" data-sim>${T('Sim')}</button>
          <button type="button" class="botao" data-nao>${T('Não')}</button>
          ${notasPerdidas ? `<button type="button" class="botao" data-exportar>${T('Exportar esta cópia')}</button>` : ''}
        </div>`);
      t.querySelector('h1').focus();
      const ex = t.querySelector('[data-exportar]');
      if (ex) ex.addEventListener('click', () => exportarAnonimo(anon));
      const responder = sim => { App.sync.responderAnonimo(anon, sim); App.sync.enviarAgora(); fecharTela(); fim(); };
      t.querySelector('[data-sim]').addEventListener('click', () => responder(true));
      t.querySelector('[data-nao]').addEventListener('click', () => responder(false));
    });
  }

  function mostrarSituacao(s) {
    const rotulo = App.t(ROTULOS[s] || ROTULOS.sincronizando);
    const p = document.getElementById('syncPonto');
    if (p) {
      p.hidden = s === 'sincronizado';
      p.dataset.situacao = s;
      p.title = rotulo;
      p.setAttribute('aria-label', rotulo);
    }
    const linha = secaoAjustes && secaoAjustes.querySelector('[data-conta-situacao]');
    if (linha) { linha.textContent = rotulo; linha.dataset.situacao = s; }
  }

  function desenharConta() {
    const sec = secaoAjustes;
    if (!sec || !usuario) return;
    const s = App.sync.situacao();
    let extra = '';
    if (modoAjustes === 'sair-aviso') {
      extra = `<div class="ct-confirma" role="alertdialog" aria-label="${T('Sair')}">
        <p>${T('Algumas alterações não foram enviadas. Se sair agora, elas se perdem neste navegador. Exporte um arquivo antes, se quiser guardá-las.')}</p>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-conta="sair-mesmo">${T('Sair mesmo assim')}</button>
          <button type="button" class="botao" data-aj="exportar">${T('Exportar meus dados')}</button>
          <button type="button" class="botao" data-conta="cancelar">${T('Cancelar')}</button></div></div>`;
    } else if (modoAjustes === 'excluir') {
      extra = `<div class="ct-confirma" role="alertdialog" aria-label="${T('Excluir minha conta')}">
        <p>${T('Isto apaga de vez a conta e todos os dados dela, em todos os aparelhos. Não dá para desfazer. Exporte seus dados antes, se quiser guardá-los.')}</p>
        <label class="aj-campo">${T('Digite {email} para confirmar', { email: usuario.email })}
          <input type="text" data-conta-confirma autocomplete="off" autocapitalize="none" spellcheck="false"></label>
        <div class="ajustes-acoes"><button type="button" class="botao perigo" data-conta="excluir-mesmo" disabled>${T('Excluir minha conta')}</button>
          <button type="button" class="botao" data-conta="cancelar">${T('Cancelar')}</button></div></div>`;
    }
    const fila = (rotulo, dica, botao) => `<div class="aj-linha"><span class="aj-linha-txt"><span class="aj-rotulo">${rotulo}</span>${dica ? `<span class="aj-dica">${dica}</span>` : ''}</span><span class="aj-ctl">${botao}</span></div>`;
    sec.innerHTML = `<h2 class="aj-grupo-tit">${T('Conta')}</h2>
      <div class="aj-lista">
        <div class="aj-linha"><span class="aj-rotulo">${T('E-mail')}</span><span class="aj-ctl ct-email">${App.u.esc(usuario.email)}</span></div>
        <div class="aj-linha"><span class="aj-rotulo">${T('Sincronização')}</span><span class="aj-ctl ct-situacao" role="status" data-conta-situacao data-situacao="${App.u.esc(s)}">${T(ROTULOS[s] || ROTULOS.sincronizando)}</span></div>
        ${modoAjustes ? '' : `${fila(T('Exportar meus dados'), T('Baixa um arquivo com tudo, inclusive o Vault cifrado.'), `<button type="button" class="botao" data-aj="exportar">${T('Exportar')}</button>`)}
        ${fila(T('Sair'), T('Seus dados continuam na conta.'), `<button type="button" class="botao" data-conta="sair">${T('Sair')}</button>`)}
        ${fila(T('Excluir minha conta'), T('Apaga a conta e todos os dados dela, em todos os aparelhos.'), `<button type="button" class="botao perigo" data-conta="excluir">${T('Excluir conta')}</button>`)}`}
        ${extra}
      </div>
      ${App.sync.cotaExcedida() ? `<p class="ct-cota" role="alert">${T('Limite da conta atingido (20 mil registros ou 50 MB). Seus dados continuam neste navegador, mas o que não coube não sobe. Apague itens e esvazie a Lixeira para liberar espaço; exportar uma cópia também ajuda.')}</p>` : ''}
      <p class="aviso" role="status" data-conta-msg>${App.u.esc(msgAjustes)}</p>`;
    const foco = sec.querySelector('[data-conta-confirma], [data-conta="sair-mesmo"]');
    if (foco) foco.focus();
  }

  function montarAjustes(sec) {
    secaoAjustes = sec;
    modoAjustes = null;
    msgAjustes = '';
    desenharConta();
    sec.addEventListener('input', ev => {
      if (!ev.target.matches('[data-conta-confirma]')) return;
      const b = sec.querySelector('[data-conta="excluir-mesmo"]');
      if (b) b.disabled = ev.target.value.trim().toLowerCase() !== usuario.email.toLowerCase();
    });
    sec.addEventListener('click', ev => {
      const b = ev.target.closest('[data-conta]');
      if (!b) return;
      const a = b.dataset.conta;
      msgAjustes = '';
      if (a === 'sair') { b.disabled = true; sair(false); }
      else if (a === 'sair-mesmo') { b.disabled = true; sair(true); }
      else if (a === 'excluir-mesmo') excluir();
      else { modoAjustes = a === 'excluir' ? 'excluir' : null; desenharConta(); }
    });
  }

  function avisoAjustes(texto) {
    const m = secaoAjustes && secaoAjustes.querySelector('[data-conta-msg]');
    if (m) m.textContent = texto;
  }

  async function sair(forcar) {
    App.vault.travar();
    if (!forcar) {
      avisoAjustes(App.t('Enviando alterações…'));
      await Promise.race([App.sync.enviarAgora(), pausa(8000)]);
      if (App.sync.temPendencias()) { modoAjustes = 'sair-aviso'; desenharConta(); return; }
    }
    await encerrar();
  }
  function limparDaConta() {
    try {
      const prefixo = cliente.auth.storageKey;
      if (prefixo) for (const k of Object.keys(localStorage)) if (k.startsWith(prefixo)) localStorage.removeItem(k);
    } catch (err) {}
    App.registros.apagarLocal(usuario.id);
    tirar(CHAVE_CONTA);
    tirar(CHAVE_ACEITE);
  }
  async function encerrar() {
    saindo = true;
    App.sync.parar();
    await Promise.race([cliente.auth.signOut({ scope: 'local' }).catch(() => {}), pausa(5000)]);
    limparDaConta();
    location.reload();
  }
  async function excluir() {
    App.vault.travar();
    const b = secaoAjustes && secaoAjustes.querySelector('[data-conta="excluir-mesmo"]');
    if (b) b.disabled = true;
    avisoAjustes(App.t('Excluindo…'));
    App.sync.parar();
    let error = null, fotosSairam = false;
    try { await App.fotos.removerTodasDaConta(cliente, usuario.id); fotosSairam = true; } catch (err) { error = err; }
    if (!error) { try { ({ error } = await cliente.rpc('excluir_minha_conta')); } catch (err) { error = err; } }
    if (error) {
      App.sync.iniciar(cliente, usuario.id);
      if (b) b.disabled = false;
      const rede = erroDeRede(error);
      avisoAjustes(App.t(fotosSairam
        ? (rede ? 'Sem conexão. Suas fotos já foram removidas e não voltam, mas a conta continua. Tente excluir de novo.' : 'Suas fotos já foram removidas e não voltam, mas a conta não foi excluída. Tente de novo em instantes.')
        : (rede ? 'Sem conexão. Verifique a internet e tente de novo.' : 'Não foi possível excluir agora. Nada foi apagado. Tente de novo em instantes.')));
      return;
    }
    try { sessionStorage.setItem(CHAVE_AVISO, 'Sua conta foi excluída.'); } catch (err) {}
    await encerrar();
  }

  App.conta = { iniciar, montarAjustes, verificarSessao, sessao: () => (cliente && usuario ? { cliente, uid: usuario.id } : null) };
})();
