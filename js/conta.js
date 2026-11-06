/* Conta: decide o modo do app, login por link de e-mail, sessão e seção Conta de Ajustes.
   Carrega ANTES de core.js: a parte de cima escolhe os scripts seguintes; o resto só usa App.t, App.u etc. dentro de funções. */
(function () {
  'use strict';
  window.App = window.App || {};
  const cfg = App.CONFIG || {};
  const url = String(cfg.supabaseUrl || '').trim(), chaveAnon = String(cfg.supabaseAnonKey || '').trim();
  const ativa = App.contaAtiva = !!(url && chaveAnon);

  // Sem conta: como sempre, com os dados de exemplo e locais. Com conta: nunca pede dados.*.js, e a biblioteca só vem aqui.
  // document.write é o que mantém a ordem síncrona, sem script inline, inclusive em file://.
  document.write(ativa
    ? '<script src="js/vendor/supabase-2.117.3.js"><\/script><script src="js/sync.js"><\/script>'
    : '<script src="dados.exemplo.js"><\/script><script src="dados.local.js"><\/script>');
  if (!ativa) return;

  const CHAVE_GOOGLE = 'organizador-login-google';
  const GCAL_ESCOPO = 'https://www.googleapis.com/auth/calendar.app.created';
  const VERSAO_TERMOS = '2026-11-02.4'; // suba ao mudar termos.html ou privacidade.html
  const CHAVE_ACEITE = 'organizador-aceite-pendente', CHAVE_CONTA = 'organizador-conta', CHAVE_AVISO = 'organizador-aviso';
  const ESPERA_REENVIO = 60;
  const ROTULOS = { sincronizado: 'Sincronizado', sincronizando: 'Sincronizando…', offline: 'Offline', erro: 'Erro ao sincronizar' };

  let cliente = null, usuario = null, roteadorLigado = false, saindo = false, verificando = null, posPullEmCurso = null;
  let timerReenvio = null, secaoAjustes = null, secaoIphone = null, modoAjustes = null, msgAjustes = '', timerVerificar = null, falhasVerificacao = 0;
  // Código do iPhone (widget e atalho): só o estado da tela. O código em si fica na memória até a pessoa copiar; nunca em localStorage.
  const widget = { estado: 'vazio', tem: false, criadoEm: null, usadoEm: null, ocupado: false, msg: '' };
  let tokenNovo = null, modoWidget = null, timerToken = null, seqWidget = 0;
  const PRAZO_TOKEN_NOVO = 10 * 60 * 1000; // ms que o código recém-gerado fica na tela

  const T = (texto, vars) => App.u.T(texto, vars); // App.u vem de core.js, que carrega depois: só dentro de função
  const ler = k => { try { return localStorage.getItem(k); } catch (err) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (err) { /* sem armazenamento */ } };
  const tirar = k => { try { localStorage.removeItem(k); } catch (err) { /* sem armazenamento */ } };
  const pausa = n => new Promise(r => setTimeout(r, n));
  const PRAZO_USUARIO = 10000; // ms que getUser pode levar antes de o app abrir como offline
  const erroDeRede = e => navigator.onLine === false || !e || e.status === 0 || e.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|load failed/i.test(e.message || '');

  // A chave do cliente é pública. Secreta aqui daria a qualquer visitante acesso a todas as contas: recusa em vez de usar.
  function chaveSecreta(k) {
    if (/^sb_secret_/i.test(k)) return true;
    try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (err) { return false; }
  }

  // ---------- Telas de tela cheia ----------
  function tela(html) {
    clearInterval(timerReenvio);
    let t = document.getElementById('contaTela');
    if (!t) {
      t = document.createElement('div');
      t.id = 'contaTela';
      t.className = 'ct-tela';
      document.body.append(t);
    }
    document.body.classList.add('ct-bloqueado');
    t.innerHTML = `<main class="ct-cartao">
      <div class="ct-marca"><span class="ct-logo" aria-hidden="true">${App.u.icone('check')}</span><span>${T('AllNotes')}</span></div>
      ${html}</main>`;
    return t;
  }
  const telaErro = texto => { tela(`<h1>${T('Não foi possível abrir')}</h1><p class="ct-texto" role="alert">${T(texto)}</p>`); };
  const telaCarregando = () => { tela(`<p class="ct-texto ct-carregando" role="status">${T('Carregando seus dados…')}</p>`); };

  function fecharTela() {
    clearInterval(timerReenvio);
    const t = document.getElementById('contaTela');
    if (t) t.remove();
    document.body.classList.remove('ct-bloqueado');
  }

  // ---------- Login ----------
  function textoAceite() {
    const link = (arquivo, nome) => `<a href="${arquivo}" target="_blank" rel="noopener">${T(nome)}</a>`;
    return T('Li e aceito os {termos} e a {privacidade}')
      .replace('{termos}', link('termos.html', 'Termos de Uso'))
      .replace('{privacidade}', link('privacidade.html', 'Política de Privacidade'));
  }

  function mostrarLogin(aviso) {
    const t = tela(`<h1>${T('Entrar')}</h1>
      <p class="ct-texto">${T('Enviamos um link de acesso para o seu e-mail. Sem senha.')}</p>
      <form class="ct-form" novalidate>
        <label class="ct-campo">${T('E-mail')}
          <input type="email" name="email" required autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="${T('voce@exemplo.com')}"></label>
        <label class="ct-aceite"><input type="checkbox" name="aceite" required><span>${textoAceite()}</span></label>
        <button type="submit" class="ct-primario">${T('Enviar link de acesso')}</button>
        <button type="button" class="ct-google" data-google>${T('Entrar com Google')}</button>
        <p class="ct-msg" role="alert" data-msg>${aviso ? T(aviso) : ''}</p>
      </form>`);
    const f = t.querySelector('form'), msg = t.querySelector('[data-msg]');
    f.email.focus();
    // Entrar com Google: o mesmo login já traz a permissão do Google Calendar (escopo calendar.app.created), que App.gcal usa ao voltar.
    t.querySelector('[data-google]').addEventListener('click', async () => {
      if (!f.aceite.checked) { msg.textContent = App.t('Para continuar, aceite os Termos de Uso e a Política de Privacidade.'); f.aceite.focus(); return; }
      gravar(CHAVE_ACEITE, JSON.stringify({ em: new Date().toISOString(), versao: VERSAO_TERMOS }));
      try { sessionStorage.setItem(CHAVE_GOOGLE, '1'); } catch (err) { /* sem a marca, o token do login não liga o Calendar */ }
      let error = null;
      try {
        ({ error } = await cliente.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0], scopes: GCAL_ESCOPO, queryParams: { prompt: 'consent' } } }));
      } catch (err) { error = err; }
      if (error) msg.textContent = App.t(erroDeRede(error) ? 'Sem conexão. Verifique a internet e tente de novo.' : 'Não foi possível entrar com Google agora.');
    });
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      const email = f.email.value.trim();
      if (!email || !f.email.validity.valid) { msg.textContent = App.t('Digite um e-mail válido.'); f.email.focus(); return; }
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

  // Devolve a mensagem de erro, ou null. Nenhuma diz se o e-mail tem conta: o que depende disso cai no mesmo estado de "enviado".
  async function enviarLink(email) {
    let error = null;
    try {
      ({ error } = await cliente.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0], shouldCreateUser: true } }));
    } catch (err) { error = err; }
    if (!error) return null;
    const codigo = error.code || '';
    if (error.status === 429 || /rate_limit|too_many/i.test(codigo)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    if (['signup_disabled', 'otp_disabled', 'user_not_found', 'email_not_confirmed'].includes(codigo)) return null;
    if (codigo === 'email_address_invalid' || codigo === 'validation_failed') return 'Digite um e-mail válido.';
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
      <p class="ct-msg" role="alert" data-msg></p>`);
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
    t.querySelector('[data-outro]').addEventListener('click', () => mostrarLogin());
  }

  // ---------- Volta do e-mail ----------
  function lerRetorno() {
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
    return { erro: !!(q.get('error') || q.get('error_code') || h.get('error') || h.get('error_code')), codigo: q.has('code') };
  }
  // Tira código e erros do endereço: não ficam no histórico nem em link copiado.
  function limparUrl() {
    const rota = location.hash.startsWith('#/') ? location.hash : '';
    if (location.search || location.hash !== rota) history.replaceState(null, '', location.pathname + rota);
  }

  // ---------- Sessão ----------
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
      const { data, error } = await cliente.auth.getSession(); // espera a troca do código do link, se houver
      sessao = data && data.session;
      falhaSessao = error;
    } catch (err) { falhaSessao = err; }
    limparUrl();
    cliente.auth.onAuthStateChange(aoMudarSessao);
    App.on('sync:situacao', s => { mostrarSituacao(s); if (s === 'sincronizado') posPull().catch(console.error); });
    App.on('sync:cota', cheia => { // limite de registros ou de tamanho da conta: os dados seguem neste navegador, só não sobem
      if (cheia) App.toast(App.t('Limite da conta atingido: o que você criar agora fica só neste navegador, sem sincronizar.'), { ms: 12000 });
      if (secaoAjustes && secaoAjustes.isConnected && !modoAjustes) desenharConta();
    });
    // Saiu de Ajustes: o código recém-gerado some da tela (redesenhar Ajustes por troca de idioma não conta como sair).
    App.on('rota', ev => { if (!(ev && ev.rota && ev.rota.visao === 'ajustes')) { limparTokenNovo(); modoWidget = null; } });
    if (sessao) {
      let doGoogle = false;
      try { doGoogle = sessionStorage.getItem(CHAVE_GOOGLE) === '1'; sessionStorage.removeItem(CHAVE_GOOGLE); } catch (err) { /* sem marca */ }
      const r = abrirSessao(sessao.user);
      // Só o retorno do "Entrar com Google" liga o Calendar; o token que a biblioteca guarda na sessão não é reaproveitado depois.
      if (doGoogle && sessao.provider_token && App.gcal) App.gcal.usarToken(sessao.provider_token, 3600);
      return r;
    }
    // Sem rede e com token vencido a biblioteca não devolve sessão, mas a pessoa continua dentro: abre o local, e nada sobe até o servidor confirmar.
    const lembrada = (() => { try { return JSON.parse(ler(CHAVE_CONTA)); } catch (err) { return null; } })();
    if (falhaSessao && erroDeRede(falhaSessao) && lembrada && lembrada.id) return abrirSessao(lembrada);
    let aviso = null;
    try { aviso = sessionStorage.getItem(CHAVE_AVISO); sessionStorage.removeItem(CHAVE_AVISO); } catch (err) { /* sem aviso */ }
    if (retorno.erro || retorno.codigo) aviso = 'Este link não vale mais: expirou, já foi usado ou foi aberto em outro navegador. Peça um novo.';
    return mostrarLogin(aviso);
  }

  // Sair ou entrar em outra aba: recarrega para esta aba não ficar com dados da sessão anterior. Sem chamar a biblioteca aqui dentro (ela pode travar).
  function aoMudarSessao(evento, sessao) {
    if (saindo) return;
    if (evento === 'SIGNED_OUT' || (evento === 'SIGNED_IN' && sessao && (!usuario || sessao.user.id !== usuario.id))) setTimeout(() => location.reload(), 0);
  }

  async function abrirSessao(user) {
    usuario = { id: user.id, email: user.email || '' };
    App.registros.abrir(usuario.id);
    App.sync.preparar();
    mostrarSituacao(App.sync.situacao());
    // Aparelho novo espera o primeiro pull, para não mostrar conta vazia. Os demais abrem na hora e sincronizam atrás.
    if (App.sync.jaSincronizou() || navigator.onLine === false) mostrarApp();
    try { await verificarSessao(); } catch (err) { console.error(err); } // falha daqui não pode deixar o app sem tela
    if (!saindo) mostrarApp();
  }

  // Confirma a sessão no servidor. Só depois disso a sincronização liga.
  function verificarSessao() {
    if (!verificando) verificando = verificar().finally(() => { verificando = null; });
    return verificando;
  }
  // O servidor disse que esta sessão não vale: sem sessão, token recusado, usuário que não existe mais. Qualquer outro erro (429, 5xx, formato novo) é do servidor, não da sessão.
  const sessaoMorta = e => !!e && (e.status === 401 || e.status === 403 || e.status === 404 || e.name === 'AuthSessionMissingError' || e.code === 'session_not_found' || e.code === 'user_not_found');
  // Só o código ou a mensagem do Auth para "usuário não existe" apaga dados locais. Um 404 qualquer (proxy, URL errada) só encerra a sessão.
  const contaInexistente = e => !!e && (e.code === 'user_not_found' || /user from sub claim in jwt does not exist|user not found/i.test(e.message || ''));
  async function verificar() {
    let data = null, error = null;
    // Sem prazo, um pedido pendurado deixaria "Carregando seus dados…" para sempre num aparelho novo: passou o prazo, segue como offline.
    const prazo = pausa(PRAZO_USUARIO).then(() => ({ data: null, error: { name: 'TimeoutError', message: 'Failed to fetch (tempo esgotado)', status: 0 } }));
    try { ({ data, error } = await Promise.race([cliente.auth.getUser(), prazo])); } catch (err) { error = err; }
    if (!error && !(data && data.user)) error = { name: 'AuthSessionMissingError' };
    if (error) {
      if (sessaoMorta(error)) return sessaoEncerrada(contaInexistente(error));
      if (!App.sync.ativo()) { // ainda sem confirmação: nada sobe; tenta de novo ao voltar a rede, ou mais tarde (com espera crescente se for erro do servidor)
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
    if (App.sync.ativo()) return; // sessão válida e sincronização já ligada: quem chamou segue com a própria espera
    await App.sync.iniciar(cliente, usuario.id);
    await posPull();
  }
  // Sessão recusada pelo servidor (vencida, revogada). Os dados locais ficam para quando a mesma pessoa voltar.
  // Conta que não existe mais (apagada em outro aparelho): os dados dela saem deste navegador, como a tela de exclusão promete.
  // A cópia de antes do login não é da conta e fica onde está.
  async function sessaoEncerrada(excluida) {
    App.vault.travar();
    saindo = true;
    App.sync.parar();
    await Promise.race([cliente.auth.signOut({ scope: 'local' }).catch(() => {}), pausa(5000)]);
    if (excluida) limparDaConta(); else tirar(CHAVE_CONTA);
    try { sessionStorage.setItem(CHAVE_AVISO, excluida ? 'Sua conta foi excluída.' : 'Sua sessão terminou. Entre de novo para continuar.'); } catch (err) { /* sem aviso */ }
    location.reload();
  }

  // Um erro ao desenhar a primeira tela não pode impedir a verificação da sessão e a sincronização que vêm depois (abrirSessao).
  function mostrarApp() {
    fecharTela();
    if (roteadorLigado) return;
    roteadorLigado = true;
    try { App.iniciarRoteador(); } catch (err) { console.error(err); }
    App.emit('mudou'); // rail, navbar, tema e idioma passam a refletir o estado do usuário
  }

  // Depois do primeiro pull, para o mais novo vencer de verdade: dados de antes do login e registro do aceite.
  // Quem chamar enquanto a pergunta está aberta espera a resposta.
  function posPull() {
    if (!App.sync.jaSincronizou()) return Promise.resolve();
    return posPullEmCurso || (posPullEmCurso = executarPosPull().catch(err => { posPullEmCurso = null; throw err; })); // falhou: a próxima chamada tenta de novo
  }
  // Compara versões '2026-11-02.4' parte a partir de números ('.10' vem depois de '.4'). Devolve <0, 0 ou >0.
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
      try { pend = JSON.parse(bruto); } catch (err) { /* ignora */ }
      const atual = App.estado.perfil.aceite;
      // versões são 'AAAA-MM-DD.n': só um aceite pendente mais novo que o da conta o substitui
      if (pend && typeof pend.versao === 'string' && (!atual || typeof atual.versao !== 'string' || compararVersao(pend.versao, atual.versao) > 0)) { App.estado.perfil.aceite = pend; App.salvar(); }
      tirar(CHAVE_ACEITE);
    }
    // Só agora o estado da conta está completo: itens da Lixeira com mais de 30 dias saem do servidor, não só da tela.
    try { if (App.lixeira) App.lixeira.purgar(); } catch (err) { console.error(err); }
    // Termos mudaram desde o último aceite desta conta (ou nunca houve registro): pede de novo antes de seguir.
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

  // Até 3 títulos do que está guardado, para a pessoa reconhecer se os dados são dela antes de levá-los para a própria conta.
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
      // Notas do Vault anônimo só entram numa conta sem Vault; com Vault na conta elas ficam fora (ver registros.trazer).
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

  // ---------- Situação da sincronização ----------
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

  // ---------- Ajustes: seção Conta ----------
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
    sec.innerHTML = `<h2>${T('Conta')}</h2>
      <p class="subtitulo ct-email">${App.u.esc(usuario.email)}</p>
      <p class="ct-situacao" role="status" data-conta-situacao data-situacao="${App.u.esc(s)}">${T(ROTULOS[s] || ROTULOS.sincronizando)}</p>
      ${App.sync.cotaExcedida() ? `<p class="ct-cota" role="alert">${T('Limite da conta atingido (20 mil registros ou 50 MB). Seus dados continuam neste navegador, mas o que não coube não sobe. Apague itens e esvazie a Lixeira para liberar espaço; exportar uma cópia também ajuda.')}</p>` : ''}
      ${modoAjustes ? '' : `<div class="ajustes-acoes">
        <button type="button" class="botao" data-aj="exportar">${T('Exportar meus dados')}</button>
        <button type="button" class="botao" data-conta="sair">${T('Sair')}</button>
        <button type="button" class="botao perigo" data-conta="excluir">${T('Excluir minha conta')}</button></div>`}
      ${extra}
      <p class="aviso" role="status" data-conta-msg>${App.u.esc(msgAjustes)}</p>`;
    const foco = sec.querySelector('[data-conta-confirma], [data-conta="sair-mesmo"]');
    if (foco) foco.focus();
  }

  // ---------- Ajustes: código do iPhone ----------
  const limparTokenNovo = () => { tokenNovo = null; clearTimeout(timerToken); };
  const quando = iso => {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${App.u.fmtData(App.u.iso(d))} ${App.u.fmtHora(d)}`;
  };

  function blocoIphone() {
    const ocupado = widget.ocupado ? ' disabled' : '';
    let estado = '';
    if (widget.estado === 'carregando') estado = `<p class="ct-situacao" role="status">${T('Verificando…')}</p>`;
    else if (widget.estado === 'pronto') {
      estado = `<p class="ct-situacao" role="status">${widget.tem
        ? T('Código ativo desde {criado}. Último uso: {usado}.', { criado: quando(widget.criadoEm), usado: widget.usadoEm ? quando(widget.usadoEm) : App.t('nunca') })
        : T('Nenhum código criado.')}</p>`;
    }
    const novo = tokenNovo ? `<div class="ct-codigo" role="group" aria-label="${T('Seu código')}">
        <p class="ct-aviso-codigo">${T('Copie agora. Este código aparece só esta vez e substitui o anterior. Trate-o como uma chave: quem o tiver pode ler suas próximas tarefas e adicionar tarefas.')}</p>
        <code class="ct-token" data-widget-token>${App.u.esc(tokenNovo)}</code>
        <div class="ajustes-acoes"><button type="button" class="botao" data-widget="copiar">${T('Copiar')}</button>
          <button type="button" class="botao" data-widget="pronto">${T('Pronto, já copiei')}</button></div></div>` : '';
    const acoes = modoWidget === 'revogar'
      ? `<div class="ct-confirma" role="alertdialog" aria-label="${T('Revogar o código do iPhone?')}">
          <p><strong>${T('Revogar o código do iPhone?')}</strong></p>
          <p>${T('O widget e o atalho deixam de funcionar até você gerar outro código. As tarefas já criadas continuam.')}</p>
          <div class="ajustes-acoes"><button type="button" class="botao perigo" data-widget="revogar-mesmo"${ocupado}>${T('Revogar')}</button>
            <button type="button" class="botao" data-widget="cancelar"${ocupado}>${T('Cancelar')}</button></div></div>`
      : `<div class="ajustes-acoes">
          <button type="button" class="botao" data-widget="gerar"${ocupado}>${T(widget.tem ? 'Gerar outro código' : 'Gerar código')}</button>
          ${widget.tem ? `<button type="button" class="botao perigo" data-widget="revogar"${ocupado}>${T('Revogar')}</button>` : ''}</div>
        ${widget.tem ? `<p class="ct-nota">${T('Gerar um novo código substitui o anterior: o widget e o atalho que usam o código antigo param de funcionar.')}</p>` : ''}`;
    return `<div class="ct-iphone" data-widget-bloco>
      <h3>${T('iPhone')}</h3>
      <p class="subtitulo">${T('Um código só seu, separado do login, para o widget e o atalho do iPhone. Ele só lê as próximas tarefas e adiciona tarefas; nada mais.')}</p>
      ${estado}${novo}${acoes}
      <p class="aviso" role="status" data-widget-msg>${widget.msg ? T(widget.msg) : ''}</p></div>`;
  }

  // Troca só o bloco do iPhone, sem refazer a seção: não apaga o que se digita na confirmação de excluir conta.
  function redesenharWidget(foco) {
    const bloco = secaoIphone && secaoIphone.isConnected && secaoIphone.querySelector('[data-widget-bloco]');
    if (!bloco) return;
    bloco.outerHTML = blocoIphone();
    const el = foco && secaoIphone.querySelector(foco);
    if (el) el.focus();
  }

  async function chamarWidget(funcao) {
    let data = null, error = null;
    try { ({ data, error } = await cliente.rpc(funcao)); } catch (err) { error = err; }
    return { data, error };
  }
  const erroWidget = (error, padrao) => (error && erroDeRede(error) ? 'Sem conexão. Verifique a internet e tente de novo.' : padrao);

  async function carregarWidget() {
    const minha = ++seqWidget;
    if (widget.estado === 'vazio') { widget.estado = 'carregando'; redesenharWidget(); }
    const { data, error } = await chamarWidget('widget_tem_token');
    if (minha !== seqWidget) return; // gerar ou revogar chegou depois e já sabe o estado
    const linha = Array.isArray(data) ? data[0] : data;
    if (error || !linha) {
      widget.estado = widget.estado === 'carregando' ? 'erro' : widget.estado;
      widget.msg = 'Não foi possível consultar o código agora.';
    } else {
      widget.estado = 'pronto';
      widget.tem = !!linha.tem;
      widget.criadoEm = linha.criado_em || null;
      widget.usadoEm = linha.usado_em || null;
      widget.msg = '';
    }
    redesenharWidget();
  }

  async function gerarWidget() {
    if (widget.ocupado) return;
    seqWidget++;
    widget.ocupado = true;
    widget.msg = 'Gerando…';
    modoWidget = null;
    limparTokenNovo();
    redesenharWidget();
    const { data, error } = await chamarWidget('widget_gerar_token');
    widget.ocupado = false;
    if (error || typeof data !== 'string' || !data) {
      widget.msg = erroWidget(error, 'Não foi possível gerar o código agora. Tente de novo em instantes.');
      redesenharWidget('[data-widget="gerar"]');
      return;
    }
    tokenNovo = data;
    widget.estado = 'pronto';
    widget.tem = true;
    widget.criadoEm = new Date().toISOString();
    widget.usadoEm = null;
    widget.msg = '';
    clearTimeout(timerToken);
    timerToken = setTimeout(() => { limparTokenNovo(); redesenharWidget(); }, PRAZO_TOKEN_NOVO);
    redesenharWidget('[data-widget="copiar"]');
  }

  async function revogarWidget() {
    if (widget.ocupado) return;
    seqWidget++;
    widget.ocupado = true;
    widget.msg = 'Revogando…';
    redesenharWidget();
    const { error } = await chamarWidget('widget_revogar_token');
    widget.ocupado = false;
    if (error) {
      widget.msg = erroWidget(error, 'Não foi possível revogar agora. Tente de novo em instantes.');
      redesenharWidget('[data-widget="cancelar"]');
      return;
    }
    modoWidget = null;
    limparTokenNovo();
    widget.estado = 'pronto';
    widget.tem = false;
    widget.criadoEm = widget.usadoEm = null;
    widget.msg = 'Código revogado.';
    redesenharWidget('[data-widget="gerar"]');
  }

  // sec = seção Conta; iph = seção iPhone (própria, para o menu de Ajustes mostrar cada uma sozinha)
  function montarAjustes(sec, iph) {
    secaoAjustes = sec;
    secaoIphone = iph;
    iph.innerHTML = blocoIphone();
    modoAjustes = null;
    msgAjustes = '';
    desenharConta();
    carregarWidget();
    iph.addEventListener('click', ev => {
      const b = ev.target.closest('[data-widget]');
      if (!b || b.disabled) return;
      const a = b.dataset.widget;
      if (a === 'gerar') gerarWidget();
      else if (a === 'copiar') { if (tokenNovo) App.copiar(tokenNovo); }
      else if (a === 'pronto') { limparTokenNovo(); widget.msg = ''; redesenharWidget('[data-widget="gerar"]'); }
      else if (a === 'revogar') { limparTokenNovo(); widget.msg = ''; modoWidget = 'revogar'; redesenharWidget('[data-widget="cancelar"]'); }
      else if (a === 'cancelar') { modoWidget = null; widget.msg = ''; redesenharWidget('[data-widget="revogar"]'); }
      else if (a === 'revogar-mesmo') revogarWidget();
    });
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
  // Tira deste navegador tudo que é da conta: token, estado, fila de sincronização, cópia de segurança.
  function limparDaConta() {
    try {
      const prefixo = cliente.auth.storageKey;
      if (prefixo) for (const k of Object.keys(localStorage)) if (k.startsWith(prefixo)) localStorage.removeItem(k);
    } catch (err) { /* sem armazenamento */ }
    App.registros.apagarLocal(usuario.id);
    tirar(CHAVE_CONTA);
    tirar(CHAVE_ACEITE);
  }
  // Fecha a sessão e tira deste navegador tudo que é da conta.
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
    App.sync.parar(); // nada mais sobe enquanto a conta some
    let error = null, fotosSairam = false;
    // As fotos saem primeiro: o Storage não some junto com a conta.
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
    try { sessionStorage.setItem(CHAVE_AVISO, 'Sua conta foi excluída.'); } catch (err) { /* sem aviso */ }
    await encerrar();
  }

  App.conta = { iniciar, montarAjustes, verificarSessao, sessao: () => (cliente && usuario ? { cliente, uid: usuario.id } : null) };
})();
