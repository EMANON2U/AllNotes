// Organizador: widget do iPhone para o app Scriptable.
// Cole este arquivo inteiro em um script novo do Scriptable e rode uma vez dentro do app. Passo a passo em iphone/LEIA-ME.md.
// Guarda URL, chave pública e código no Keychain do iPhone (nada fica escrito aqui) e chama só a função widget_resumo do Supabase.
// Scriptable globais usados: Request, ListWidget, Keychain, FileManager, Alert, config, Script, Device, Color, Font, LinearGradient.

const CHAVES = { url: 'organizador.url', chave: 'organizador.chave', codigo: 'organizador.codigo', site: 'organizador.site' };
const ARQUIVO_CACHE = 'organizador-widget.json';
const ATUALIZAR_MIN = 30;  // o iOS decide a hora real; isto é só o pedido
const ERRO_MIN = 15;
const PRAZO_S = 15;
const LIMITE_TAREFAS = { small: 2, medium: 3, large: 8 };

const IDIOMA = (() => {
  try { return String(Device.language()).slice(0, 2) === 'en' ? 'en' : 'pt'; } catch (e) { return 'pt'; }
})();
const LOCALE = (() => {
  try { return String(Device.locale()).replace('_', '-'); } catch (e) { return IDIOMA === 'en' ? 'en-US' : 'pt-BR'; }
})();

const TEXTOS = {
  pt: {
    nome: 'Organizador', hoje: 'Hoje', atrasadas: 'Atrasadas', amanha: 'Amanhã', semTitulo: '(sem título)',
    vazio: 'Nada atrasado nem para os próximos 7 dias.', offline: 'Offline', atualizado: 'atualizado',
    semConfig: 'Abra o script no app Scriptable para configurar.',
    codigo: 'O código ou a chave foram recusados (o código pode ter sido revogado). Gere outro no Organizador, em Ajustes, Conta, iPhone, e configure de novo.',
    rede: 'Sem conexão e ainda sem dados salvos.',
    servidor: 'O servidor não respondeu direito. Tentamos de novo em breve.',
    relogio: 'A data do iPhone parece errada. Confira em Ajustes, Geral, Data e Hora.',
    cfgTitulo: 'Organizador: configurar',
    cfgMsg: 'Copie estes dados do Organizador e do painel do Supabase. O código fica só no Keychain do iPhone.',
    campoUrl: 'URL do projeto (https://….supabase.co)', campoChave: 'Chave pública (anon / publishable)',
    campoCodigo: 'Código do iPhone (ow_…)', campoCodigoManter: 'Código (vazio = manter o atual)', campoSite: 'Endereço do site do Organizador (opcional)',
    salvar: 'Salvar', cancelar: 'Cancelar',
    erroUrl: 'A URL do projeto precisa começar com https:// e ser só o endereço.',
    erroChave: 'A chave pública não parece válida.',
    erroSecreta: 'Essa é uma chave secreta. Nunca coloque no iPhone: use só a chave pública (anon / publishable).',
    erroCodigo: 'O código precisa ter o formato ow_ seguido de 64 letras e números.',
    erroSite: 'O endereço do site precisa começar com https://.',
    menuMsg: 'Configurado. Veja como o widget fica:', pequeno: 'Prévia: pequeno', medio: 'Prévia: médio', grande: 'Prévia: grande',
    reconfigurar: 'Mudar configuração', apagar: 'Apagar dados salvos', fechar: 'Fechar'
  },
  en: {
    nome: 'Organizer', hoje: 'Today', atrasadas: 'Overdue', amanha: 'Tomorrow', semTitulo: '(untitled)',
    vazio: 'Nothing overdue or due in the next 7 days.', offline: 'Offline', atualizado: 'updated',
    semConfig: 'Open the script in the Scriptable app to set it up.',
    codigo: 'The code or key was refused (the code may have been revoked). Generate a new one in Organizer, under Settings, Account, iPhone, and set up again.',
    rede: 'No connection and no saved data yet.',
    servidor: 'The server did not answer properly. We will try again soon.',
    relogio: 'The iPhone date looks wrong. Check Settings, General, Date & Time.',
    cfgTitulo: 'Organizer: set up',
    cfgMsg: 'Copy these from Organizer and from the Supabase dashboard. The code stays only in the iPhone Keychain.',
    campoUrl: 'Project URL (https://….supabase.co)', campoChave: 'Public key (anon / publishable)',
    campoCodigo: 'iPhone code (ow_…)', campoCodigoManter: 'Code (empty = keep the current one)', campoSite: 'Organizer site address (optional)',
    salvar: 'Save', cancelar: 'Cancel',
    erroUrl: 'The project URL must start with https:// and be only the address.',
    erroChave: 'The public key does not look valid.',
    erroSecreta: 'That is a secret key. Never put it on the iPhone: use only the public key (anon / publishable).',
    erroCodigo: 'The code must look like ow_ followed by 64 letters and digits.',
    erroSite: 'The site address must start with https://.',
    menuMsg: 'Set up. See how the widget looks:', pequeno: 'Preview: small', medio: 'Preview: medium', grande: 'Preview: large',
    reconfigurar: 'Change setup', apagar: 'Delete saved data', fechar: 'Close'
  }
};
const t = k => TEXTOS[IDIOMA][k];

// ---------- Datas ----------
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const hojeIso = () => iso(new Date());
const amanhaIso = () => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)); };

function rotuloData(data) {
  if (!data) return '';
  if (data === hojeIso()) return t('hoje');
  if (data === amanhaIso()) return t('amanha');
  const [a, m, d] = data.split('-').map(Number);
  try { return new Date(a, m - 1, d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }); } catch (e) { return data; }
}

// ---------- Keychain ----------
const lerChaveiro = k => (Keychain.contains(k) ? String(Keychain.get(k)) : '');
const configuracao = () => ({ url: lerChaveiro(CHAVES.url), chave: lerChaveiro(CHAVES.chave), codigo: lerChaveiro(CHAVES.codigo), site: lerChaveiro(CHAVES.site) });
const configurado = c => !!(c.url && c.chave && c.codigo);

const normalizarUrl = txt => {
  const s = String(txt || '').trim().replace(/\/+$/, '');
  return /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(s) ? s : '';
};
const normalizarSite = txt => {
  const s = String(txt || '').trim();
  return s === '' || /^https:\/\/[^\s"'<>]+$/.test(s) ? s : null; // null = inválido; vazio é permitido
};

function decodificarBase64Url(s) {
  const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let bits = 0, acc = 0, saida = '';
  for (const ch of s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')) {
    const v = alfabeto.indexOf(ch);
    if (v < 0) continue;
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      saida += String.fromCharCode((acc >> bits) & 255);
      acc &= (1 << bits) - 1;
    }
  }
  return saida;
}
// Chave secreta no iPhone abriria todas as contas do projeto: recusa.
function chaveSecreta(k) {
  if (/^sb_secret_/i.test(k)) return true;
  const miolo = k.split('.')[1];
  if (!miolo) return false;
  try { return /"role"\s*:\s*"service_role"/.test(decodificarBase64Url(miolo)); } catch (e) { return false; }
}

// Pergunta os dados e grava no Keychain. Devolve true se salvou.
async function configurar() {
  const atual = configuracao();
  let erro = '';
  while (true) {
    const a = new Alert();
    a.title = t('cfgTitulo');
    a.message = (erro ? erro + '\n\n' : '') + t('cfgMsg');
    a.addTextField(t('campoUrl'), atual.url);
    a.addTextField(t('campoChave'), atual.chave);
    a.addSecureTextField(atual.codigo ? t('campoCodigoManter') : t('campoCodigo'), '');
    a.addTextField(t('campoSite'), atual.site);
    a.addAction(t('salvar'));
    a.addCancelAction(t('cancelar'));
    if ((await a.presentAlert()) === -1) return false;

    const url = normalizarUrl(a.textFieldValue(0));
    const chave = String(a.textFieldValue(1) || '').trim();
    const codigo = String(a.textFieldValue(2) || '').trim() || atual.codigo;
    const site = normalizarSite(a.textFieldValue(3));
    atual.url = String(a.textFieldValue(0) || '').trim();
    atual.chave = chave;
    atual.site = String(a.textFieldValue(3) || '').trim();

    if (!url) erro = t('erroUrl');
    else if (!/^[A-Za-z0-9._-]{20,}$/.test(chave)) erro = t('erroChave');
    else if (chaveSecreta(chave)) erro = t('erroSecreta');
    else if (!/^ow_[0-9a-f]{64}$/.test(codigo)) erro = t('erroCodigo');
    else if (site === null) erro = t('erroSite');
    else {
      Keychain.set(CHAVES.url, url);
      Keychain.set(CHAVES.chave, chave);
      Keychain.set(CHAVES.codigo, codigo);
      Keychain.set(CHAVES.site, site);
      apagarCache(); // dados de outro código ou projeto não devem aparecer
      return true;
    }
  }
}

function apagarDados() {
  for (const k of Object.values(CHAVES)) if (Keychain.contains(k)) Keychain.remove(k);
  apagarCache();
}

// ---------- Cache local (para quando estiver sem rede) ----------
function caminhoCache() {
  const fm = FileManager.local();
  return { fm, caminho: fm.joinPath(fm.documentsDirectory(), ARQUIVO_CACHE) };
}
function gravarCache(dados) {
  try {
    const { fm, caminho } = caminhoCache();
    fm.writeString(caminho, JSON.stringify({ salvoEm: new Date().toISOString(), dados }));
  } catch (e) { /* sem cache; segue */ }
}
function lerCache() {
  try {
    const { fm, caminho } = caminhoCache();
    if (!fm.fileExists(caminho)) return null;
    const j = JSON.parse(fm.readString(caminho));
    const salvoEm = new Date(j && j.salvoEm);
    if (!j || isNaN(salvoEm) || !ehResumo(j.dados)) return null;
    return { dados: limparResumo(j.dados), salvoEm };
  } catch (e) { return null; }
}
function apagarCache() {
  try {
    const { fm, caminho } = caminhoCache();
    if (fm.fileExists(caminho)) fm.remove(caminho);
  } catch (e) { /* ok */ }
}

// ---------- Servidor ----------
const ehResumo = j => !!j && typeof j === 'object' && Number.isFinite(j.hoje) && Number.isFinite(j.atrasadas) && Array.isArray(j.tarefas);
function limparResumo(j) {
  return {
    hoje: Math.max(0, Math.trunc(j.hoje)),
    atrasadas: Math.max(0, Math.trunc(j.atrasadas)),
    tarefas: j.tarefas.filter(x => x && typeof x === 'object').slice(0, 8).map(x => ({
      titulo: String(x.titulo || '').slice(0, 200),
      data: /^\d{4}-\d{2}-\d{2}$/.test(String(x.data)) ? String(x.data) : '',
      prioridade: ['alta', 'media', 'baixa'].includes(x.prioridade) ? x.prioridade : 'nenhuma'
    }))
  };
}

// Chaves antigas (JWT, começam com eyJ) também vão em Authorization; a chave publishable vai só em apikey.
function cabecalhos(chave) {
  const h = { apikey: chave, 'Content-Type': 'application/json', Accept: 'application/json' };
  if (chave.startsWith('eyJ')) h.Authorization = 'Bearer ' + chave;
  return h;
}

// { ok: true, dados } ou { ok: false, tipo: 'rede' | 'servidor' | 'codigo' | 'relogio' }
async function buscarResumo(c) {
  const req = new Request(`${c.url}/rest/v1/rpc/widget_resumo`);
  req.method = 'POST';
  req.timeoutInterval = PRAZO_S;
  req.headers = cabecalhos(c.chave);
  req.body = JSON.stringify({ p_token: c.codigo, p_hoje: hojeIso() });
  let texto;
  try { texto = await req.loadString(); } catch (e) { return { ok: false, tipo: 'rede' }; }
  const status = req.response ? req.response.statusCode : 0;
  let json = null;
  try { json = JSON.parse(texto); } catch (e) { json = null; }
  if (status >= 200 && status < 300 && ehResumo(json)) return { ok: true, dados: limparResumo(json) };
  if (status === 401 || status === 403 || (json && json.message === 'token_invalido')) return { ok: false, tipo: 'codigo' };
  if (json && json.message === 'data_invalida') return { ok: false, tipo: 'relogio' };
  return { ok: false, tipo: 'servidor' };
}

// ---------- Visual ----------
function paleta() {
  if (Device.isUsingDarkAppearance()) {
    return {
      fundo: ['#1E1B3A', '#17284A', '#14332F'], vidro: new Color('#FFFFFF', 0.09), borda: new Color('#FFFFFF', 0.16),
      texto: new Color('#F5F5F7'), suave: new Color('#B9B9C6'), erro: new Color('#FF7A7A'), acento: new Color('#8FB8FF'), alerta: new Color('#FFB454')
    };
  }
  return {
    fundo: ['#E9E4FF', '#DDEBFF', '#E1F6EC'], vidro: new Color('#FFFFFF', 0.62), borda: new Color('#FFFFFF', 0.9),
    texto: new Color('#1C1C1E'), suave: new Color('#575766'), erro: new Color('#C9141F'), acento: new Color('#0B5BD3'), alerta: new Color('#9A4A00')
  };
}

function base(P, site, minutos) {
  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = P.fundo.map(h => new Color(h));
  g.locations = [0, 0.5, 1];
  w.backgroundGradient = g;
  w.setPadding(12, 12, 10, 12);
  w.refreshAfterDate = new Date(Date.now() + minutos * 60000);
  if (site) w.url = site;
  return w;
}

function contagem(pai, n, rotulo, cor, P) {
  const col = pai.addStack();
  col.layoutVertically();
  const num = col.addText(String(n));
  num.font = Font.boldSystemFont(24);
  num.textColor = cor;
  const rot = col.addText(rotulo);
  rot.font = Font.mediumSystemFont(10);
  rot.textColor = P.suave;
  rot.lineLimit = 1;
}

function linhaTarefa(pai, tarefa, P) {
  const atrasada = !!tarefa.data && tarefa.data < hojeIso();
  const l = pai.addStack();
  l.layoutHorizontally();
  l.centerAlignContent();
  l.setPadding(4, 8, 4, 8);
  l.cornerRadius = 9;
  l.backgroundColor = P.vidro;
  l.borderWidth = 0.5;
  l.borderColor = P.borda;
  if (tarefa.prioridade === 'alta') {
    const pr = l.addText('!!!');
    pr.font = Font.boldSystemFont(10);
    pr.textColor = P.alerta;
    l.addSpacer(4);
  }
  const titulo = l.addText(tarefa.titulo || t('semTitulo'));
  titulo.font = Font.mediumSystemFont(13);
  titulo.textColor = P.texto;
  titulo.lineLimit = 1;
  titulo.minimumScaleFactor = 0.8;
  l.addSpacer();
  if (tarefa.data) {
    l.addSpacer(6);
    const d = l.addText(rotuloData(tarefa.data));
    d.font = atrasada ? Font.boldSystemFont(11) : Font.systemFont(11);
    d.textColor = atrasada ? P.erro : tarefa.data === hojeIso() ? P.acento : P.suave;
    d.lineLimit = 1;
  }
}

// tela: { dados, contagens: boolean, aviso: string, site }
function widgetResumo(familia, tela) {
  const P = paleta();
  const w = base(P, tela.site, ATUALIZAR_MIN);
  const grande = familia === 'large' || familia === 'extraLarge';
  const padrao = grande ? LIMITE_TAREFAS.large : (LIMITE_TAREFAS[familia] || LIMITE_TAREFAS.medium);
  const limite = grande ? padrao : Math.max(1, padrao - (tela.aviso ? 1 : 0)); // o aviso de offline ocupa uma linha nos menores

  const topo = w.addStack();
  topo.layoutHorizontally();
  topo.centerAlignContent();
  if (tela.contagens) {
    contagem(topo, tela.dados.hoje, t('hoje'), P.acento, P);
    topo.addSpacer(16);
    contagem(topo, tela.dados.atrasadas, t('atrasadas'), tela.dados.atrasadas > 0 ? P.erro : P.suave, P);
    topo.addSpacer();
  } else {
    const nome = topo.addText(t('nome'));
    nome.font = Font.boldSystemFont(15);
    nome.textColor = P.texto;
    topo.addSpacer();
  }
  w.addSpacer(6);

  const tarefas = tela.dados.tarefas.slice(0, limite);
  if (!tarefas.length) {
    const vazio = w.addText(t('vazio'));
    vazio.font = Font.systemFont(12);
    vazio.textColor = P.suave;
  }
  tarefas.forEach((tarefa, i) => {
    if (i) w.addSpacer(4);
    linhaTarefa(w, tarefa, P);
  });

  w.addSpacer();
  if (tela.aviso) {
    const av = w.addText(tela.aviso);
    av.font = Font.systemFont(9);
    av.textColor = P.suave;
    av.lineLimit = 1;
  }
  return w;
}

function widgetMensagem(tipo, site) {
  const P = paleta();
  const w = base(P, site, ERRO_MIN);
  const nome = w.addText(t('nome'));
  nome.font = Font.boldSystemFont(15);
  nome.textColor = P.texto;
  w.addSpacer(6);
  const msg = w.addText(t(tipo));
  msg.font = Font.systemFont(12);
  msg.textColor = tipo === 'semConfig' ? P.suave : P.erro;
  w.addSpacer();
  return w;
}

// ---------- Montagem ----------
function textoOffline(salvoEm) {
  const mesmoDia = iso(salvoEm) === hojeIso();
  let quando = '';
  try {
    quando = mesmoDia
      ? salvoEm.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })
      : salvoEm.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  } catch (e) { quando = iso(salvoEm); }
  return `${t('offline')} · ${t('atualizado')} ${quando}`;
}

async function montar(familia) {
  const c = configuracao();
  if (!configurado(c)) return widgetMensagem('semConfig', c.site);
  const r = await buscarResumo(c);
  if (r.ok) {
    gravarCache(r.dados);
    return widgetResumo(familia, { dados: r.dados, contagens: true, aviso: '', site: c.site });
  }
  if (r.tipo === 'rede' || r.tipo === 'servidor') {
    const cache = lerCache();
    if (cache) {
      // As contagens de outro dia não valem hoje: mostra só a lista, com o aviso de quando foi atualizada.
      return widgetResumo(familia, { dados: cache.dados, contagens: iso(cache.salvoEm) === hojeIso(), aviso: textoOffline(cache.salvoEm), site: c.site });
    }
  }
  if (r.tipo === 'codigo') apagarCache(); // código revogado: não deixa tarefas antigas na tela
  return widgetMensagem(r.tipo, c.site);
}

// Dentro do app: configura na primeira vez e depois mostra um menu com a prévia.
async function noApp() {
  if (!configurado(configuracao()) && !(await configurar())) return;
  while (true) {
    const a = new Alert();
    a.title = t('nome');
    a.message = t('menuMsg');
    a.addAction(t('pequeno'));
    a.addAction(t('medio'));
    a.addAction(t('grande'));
    a.addAction(t('reconfigurar'));
    a.addDestructiveAction(t('apagar'));
    a.addCancelAction(t('fechar'));
    const i = await a.presentSheet();
    if (i === 0) { await (await montar('small')).presentSmall(); return; }
    else if (i === 1) { await (await montar('medium')).presentMedium(); return; }
    else if (i === 2) { await (await montar('large')).presentLarge(); return; }
    else if (i === 3) await configurar();
    else if (i === 4) { apagarDados(); return; }
    else return;
  }
}

async function principal() {
  if (config.runsInWidget) {
    Script.setWidget(await montar(config.widgetFamily || 'medium'));
  } else {
    await noApp();
  }
  Script.complete();
}

principal();
