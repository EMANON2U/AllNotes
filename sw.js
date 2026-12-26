const CACHE = 'allnotes-v1';

async function guardar(cache, pedido, resposta) {
  const alvo = new URL(pedido.url || pedido, self.location);
  for (const antigo of await cache.keys()) {
    const u = new URL(antigo.url);
    if (u.pathname === alvo.pathname && u.search !== alvo.search) await cache.delete(antigo);
  }
  await cache.put(pedido, resposta);
}

self.addEventListener('install', evento => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const pagina = await fetch('./', { cache: 'no-cache' });
    const html = await pagina.clone().text();
    await cache.put('./', pagina);
    const arquivos = [...html.matchAll(/(?:src|href)="((?:js|css|fonts)\/[^"]+)"/g)].map(m => m[1]);
    await Promise.all(arquivos.map(a => fetch(a).then(r => r.ok && guardar(cache, new Request(a), r)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', evento => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome !== CACHE) await caches.delete(nome);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', evento => {
  const pedido = evento.request;
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const resposta = await fetch(pedido);
      if (resposta.ok && resposta.type === 'basic') evento.waitUntil(guardar(cache, pedido, resposta.clone()));
      return resposta;
    } catch (erro) {
      const salvo = await cache.match(pedido) || await cache.match(pedido, { ignoreSearch: true })
        || (pedido.mode === 'navigate' && await cache.match('./'));
      if (salvo) return salvo;
      throw erro;
    }
  })());
});
