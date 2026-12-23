(function () {
  'use strict';
  const semBucket = e => !!e && (/bucket not found|not found/i.test(e.message || '') || String(e.statusCode || e.status) === '404');

  async function removerTodasDaConta(cliente, uid) {
    const bk = cliente.storage.from('fotos');
    const r = await bk.list(uid, { limit: 100 });
    if (r.error) { if (semBucket(r.error)) return; throw r.error; }
    const caminhos = (r.data || []).filter(o => o.name && o.name !== '.emptyFolderPlaceholder').map(o => `${uid}/${o.name}`);
    if (!caminhos.length) return;
    const d = await bk.remove(caminhos);
    if (d.error) throw d.error;
  }

  App.fotos = { removerTodasDaConta };
})();
