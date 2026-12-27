const CACHE = 'allnotes-v2';
const PRAZO = 3000;
const PAGINAS = { './': './', './termos': './termos.html', './privacidade': './privacidade.html' };
const RAIZ = new URL('./', self.location).pathname;
const abertosDoCache = new Set();

function chaveDaPagina(url) {
  if (!url.pathname.startsWith(RAIZ)) return null;
  const nome = url.pathname.slice(RAIZ.length).replace(/\.html$/, '');
  const chave = './' + (nome === 'index' ? '' : nome);
  return Object.hasOwn(PAGINAS, chave) ? chave : null;
}

async function guardar(cache, pedido, resposta) {
  const alvo = new URL(pedido.url || pedido, self.location);
  await cache.put(pedido, resposta);
  for (const antigo of await cache.keys()) {
    const u = new URL(antigo.url);
    if (u.pathname === alvo.pathname && u.search !== alvo.search) await cache.delete(antigo);
  }
}

async function baixar(caminho, opcoes) {
  const r = await fetch(caminho, opcoes);
  if (!r.ok) throw new Error(`${caminho}: ${r.status}`);
  return new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers });
}

self.addEventListener('install', evento => {
  evento.waitUntil((async () => {
    const prontos = new Map(), arquivos = new Set();
    const listar = async (resposta, padrao) => {
      for (const m of (await resposta.clone().text()).matchAll(padrao)) arquivos.add(m[1]);
    };
    await Promise.all(Object.entries(PAGINAS).map(async ([chave, caminho]) => {
      const pagina = await baixar(caminho, { cache: 'no-cache' });
      await listar(pagina, /(?:src|href)="((?:js|css|fonts)\/[^"]+)"/g);
      prontos.set(chave, pagina);
    }));
    const conta = [...arquivos].find(a => /^js\/conta\.js(\?|$)/.test(a));
    if (!conta) throw new Error('js/conta.js');
    prontos.set(conta, await baixar(conta));
    await listar(prontos.get(conta), /<script src="(js\/[^"]+)"/g);
    await Promise.all([...arquivos].filter(a => a !== conta).map(async a => prontos.set(a, await baixar(a))));
    const cache = await caches.open(CACHE);
    for (const [caminho, resposta] of prontos) await guardar(cache, caminho, resposta);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', evento => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome !== CACHE) await caches.delete(nome);
    await self.clients.claim();
  })());
});

async function responder(evento) {
  const pedido = evento.request, url = new URL(pedido.url), navega = pedido.mode === 'navigate';
  const cache = await caches.open(CACHE);
  if (navega && ['titulo', 'texto', 'url'].some(k => url.searchParams.has(k))) {
    const semTexto = fetch(url.pathname).catch(() => null), copia = await cache.match('./');
    const r = await (copia ? Promise.race([semTexto, new Promise(ok => setTimeout(ok, PRAZO))]) : semTexto);
    return r && r.status < 500 ? r : copia || Response.error();
  }
  const pagina = navega ? chaveDaPagina(url) : null;
  if (!navega && (url.searchParams.has('v') || abertosDoCache.has(evento.clientId))) {
    const exato = await cache.match(pedido);
    if (exato) return exato;
  }
  const destino = navega ? (url.search ? null : pagina) : pedido;
  const rede = fetch(pedido);
  evento.waitUntil(rede.then(r => (destino && r.ok && r.type === 'basic' ? guardar(cache, destino, r.clone()) : null)).catch(() => {}));
  const salvo = navega ? pagina && await cache.match(pagina) : await cache.match(pedido, { ignoreSearch: true });
  if (!salvo) return rede;
  const resposta = await Promise.race([rede.catch(() => null), new Promise(ok => setTimeout(ok, PRAZO))]);
  if (resposta && resposta.status < 500) return resposta;
  if (navega) abertosDoCache.add(evento.resultingClientId);
  return salvo;
}

self.addEventListener('fetch', evento => {
  if (evento.request.method !== 'GET' || new URL(evento.request.url).origin !== self.location.origin) return;
  evento.respondWith(responder(evento));
});

self.addEventListener('push', evento => {
  let d = null;
  try { d = evento.data.json(); } catch (err) {}
  const texto = k => (d && typeof d[k] === 'string' ? d[k] : ''), id = texto('id');
  evento.waitUntil(self.registration.showNotification(texto('titulo') || 'AllNotes', {
    body: texto('corpo'), tag: id || 'allnotes', icon: 'assets/icon-192.png', data: { id }
  }));
});

self.addEventListener('notificationclick', evento => {
  evento.notification.close();
  const id = (evento.notification.data || {}).id || '';
  evento.waitUntil((async () => {
    const abas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = abas.find(c => chaveDaPagina(new URL(c.url)) === './');
    if (!app) return self.clients.openWindow(id ? `./#lembrete=${encodeURIComponent(id)}` : './');
    if (id) app.postMessage({ tipo: 'abrir-lembrete', id });
    return app.focus();
  })());
});
