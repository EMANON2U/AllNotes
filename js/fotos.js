/* Fotos do widget do Início: no máximo 4 por conta (ou por navegador, sem conta).
   Antes de guardar, tudo passa pelo navegador: só JPEG/PNG/WebP (confere o cabeçalho do arquivo e recusa acima de 50 megapixels
   lendo largura e altura do cabeçalho, sem decodificar), decodifica com createImageBitmap,
   reduz a 1600 px no lado maior e regrava como JPEG por canvas (isso apaga metadados como a localização). Nunca SVG.
   Com conta: bucket privado 'fotos' do Supabase, pasta '<uid>/'. Sem conta: IndexedDB do navegador. */
(function () {
  'use strict';

  Object.assign(App.I18N.en, {
    'Use uma foto JPEG, PNG ou WebP.': 'Use a JPEG, PNG or WebP photo.',
    'Não foi possível ler essa imagem.': 'Could not read that image.',
    'Não foi possível ler o tamanho dessa imagem. Escolha outra foto.': 'Could not read the size of that image. Pick another photo.',
    'A foto tem mais de 50 megapixels. Escolha uma menor.': 'The photo is over 50 megapixels. Pick a smaller one.',
    'A foto continua acima de 2 MB depois de reduzida. Escolha outra.': 'The photo is still over 2 MB after resizing. Pick another one.',
    'O limite é de {n} fotos. Remova uma para adicionar outra.': 'The limit is {n} photos. Remove one to add another.',
    'As fotos ainda não estão ativadas nesta conta.': 'Photos are not turned on for this account yet.',
    'Não foi possível acessar as fotos agora. Verifique a internet e tente de novo.': 'Could not reach the photos right now. Check your internet and try again.',
    'Este navegador não permite guardar fotos.': 'This browser cannot store photos.'
  });

  const MAX = 4;
  const LADO = 1600;
  const LIMITE = 2 * 1024 * 1024;     // bytes, depois de reduzida
  const ENTRADA_MAX = 30 * 1024 * 1024; // bytes: recusa arquivos absurdos antes de decodificar
  const CABECALHO = 1024 * 1024;        // bytes lidos para achar a largura e a altura (o quadro do JPEG pode vir depois de um EXIF grande)
  const PIXELS_MAX = 50e6;              // recusa antes de decodificar: uma foto assim gasta centenas de MB de memória
  const BUCKET = 'fotos';
  const MIMES = ['image/jpeg', 'image/png', 'image/webp'];

  const MSG = {
    tipo: 'Use uma foto JPEG, PNG ou WebP.',
    invalida: 'Não foi possível ler essa imagem.',
    cabecalho: 'Não foi possível ler o tamanho dessa imagem. Escolha outra foto.',
    pixels: 'A foto tem mais de 50 megapixels. Escolha uma menor.',
    grande: 'A foto continua acima de 2 MB depois de reduzida. Escolha outra.',
    limite: 'O limite é de {n} fotos. Remova uma para adicionar outra.',
    'sem-bucket': 'As fotos ainda não estão ativadas nesta conta.',
    rede: 'Não foi possível acessar as fotos agora. Verifique a internet e tente de novo.',
    armazenamento: 'Este navegador não permite guardar fotos.'
  };
  const erro = codigo => Object.assign(new Error(codigo), { codigo });
  const mensagem = e => App.t(MSG[e && e.codigo] || MSG.rede, { n: MAX });

  // ---------- Processamento (sempre no navegador) ----------
  function assinatura(b) {
    const eq = (o, bytes) => bytes.every((x, i) => b[o + i] === x);
    if (eq(0, [0xFF, 0xD8, 0xFF])) return 'image/jpeg';
    if (eq(0, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return 'image/png';
    if (eq(0, [0x52, 0x49, 0x46, 0x46]) && eq(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
    return null;
  }

  // Largura e altura lidas do cabeçalho, sem decodificar. null = formato ou cabeçalho que não sei ler.
  function dimensoes(b, tipo) {
    const u16 = o => (b[o] << 8) | b[o + 1], u32 = o => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
    const l16 = o => b[o] | (b[o + 1] << 8), l24 = o => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
    const txt = (o, s) => s.split('').every((c, i) => b[o + i] === c.charCodeAt(0));
    if (tipo === 'image/png') {
      if (b.length < 24 || !txt(12, 'IHDR')) return null;
      return { w: u32(16), h: u32(20) };
    }
    if (tipo === 'image/jpeg') {
      let o = 2;
      while (o + 4 <= b.length) {
        if (b[o] !== 0xFF) return null;
        const m = b[o + 1];
        if (m === 0xFF) { o++; continue; }                       // preenchimento
        if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { o += 2; continue; } // marcadores sem corpo
        if (m === 0xD9 || m === 0xDA) return null;               // fim ou dados da imagem sem achar o quadro
        const n = u16(o + 2);
        if (m === 0xC0 || m === 0xC1 || m === 0xC2) return o + 9 <= b.length ? { w: u16(o + 7), h: u16(o + 5) } : null; // SOF0/1/2
        if (n < 2) return null;
        o += 2 + n;
      }
      return null;
    }
    if (tipo === 'image/webp') {
      if (b.length < 30) return null;
      if (txt(12, 'VP8 ')) return b[23] === 0x9D && b[24] === 0x01 && b[25] === 0x2A ? { w: l16(26) & 0x3FFF, h: l16(28) & 0x3FFF } : null;
      if (txt(12, 'VP8L')) {
        if (b[20] !== 0x2F) return null;
        return { w: 1 + (b[21] | ((b[22] & 0x3F) << 8)), h: 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0x0F) << 10)) };
      }
      if (txt(12, 'VP8X')) return { w: 1 + l24(24), h: 1 + l24(27) };
    }
    return null;
  }

  async function processar(arquivo) {
    if (!arquivo || !MIMES.includes(arquivo.type)) throw erro('tipo');
    if (arquivo.size > ENTRADA_MAX) throw erro('grande');
    const cab = new Uint8Array(await arquivo.slice(0, CABECALHO).arrayBuffer());
    if (assinatura(cab) !== arquivo.type) throw erro('tipo');
    const dim = dimensoes(cab, arquivo.type);
    if (!dim || !(dim.w > 0) || !(dim.h > 0)) throw erro('cabecalho');
    if (dim.w * dim.h > PIXELS_MAX) throw erro('pixels');
    let bmp;
    try { bmp = await createImageBitmap(arquivo); } catch (err) { throw erro('invalida'); }
    try {
      const k = Math.min(1, LADO / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * k));
      cv.height = Math.max(1, Math.round(bmp.height * k));
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; // JPEG não tem transparência
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
      for (const q of [0.85, 0.7, 0.55]) {
        const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
        if (!blob || blob.type !== 'image/jpeg') throw erro('invalida');
        if (blob.size <= LIMITE) return blob;
      }
      throw erro('grande');
    } finally {
      if (bmp.close) bmp.close();
    }
  }

  // ---------- Onde guardar ----------
  const sessao = () => (App.contaAtiva && App.conta && typeof App.conta.sessao === 'function' ? App.conta.sessao() : null);
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const semBucket = e => !!e && (/bucket not found|not found/i.test(e.message || '') || String(e.statusCode || e.status) === '404');
  const classificar = e => erro(semBucket(e) ? 'sem-bucket' : 'rede');

  // IndexedDB (sem conta)
  function abrirBanco() {
    return new Promise((ok, falha) => {
      if (!window.indexedDB) return falha(erro('armazenamento'));
      let rq;
      try { rq = indexedDB.open('allnotes-fotos', 1); } catch (err) { return falha(erro('armazenamento')); }
      rq.onupgradeneeded = () => rq.result.createObjectStore('fotos', { keyPath: 'id' });
      rq.onsuccess = () => ok(rq.result);
      rq.onerror = () => falha(erro('armazenamento'));
    });
  }
  async function idb(modo, fn) {
    const db = await abrirBanco();
    try {
      return await new Promise((ok, falha) => {
        const tx = db.transaction('fotos', modo);
        const r = fn(tx.objectStore('fotos'));
        tx.oncomplete = () => ok(r && r.result);
        tx.onerror = tx.onabort = () => falha(erro('armazenamento'));
      });
    } finally { db.close(); }
  }

  const local = {
    async listar() { return (await idb('readonly', s => s.getAll())).sort((a, b) => a.em - b.em).map(r => ({ id: r.id, blob: r.blob })); },
    async gravar(blob) { await idb('readwrite', s => s.put({ id: novoId(), blob, em: Date.now() })); },
    async remover(id) { await idb('readwrite', s => s.delete(id)); }
  };

  // Supabase Storage (com conta)
  const remoto = {
    async listar(s) {
      const bk = s.cliente.storage.from(BUCKET);
      let r;
      try { r = await bk.list(s.uid, { limit: 20, sortBy: { column: 'created_at', order: 'asc' } }); } catch (err) { throw erro('rede'); }
      if (r.error) throw classificar(r.error);
      const nomes = (r.data || []).map(o => o.name).filter(n => /\.jpg$/.test(n));
      const saida = [];
      for (const n of nomes) {
        let d;
        try { d = await bk.download(`${s.uid}/${n}`); } catch (err) { throw erro('rede'); }
        if (d.error) throw classificar(d.error);
        saida.push({ id: n.replace(/\.jpg$/, ''), blob: new Blob([d.data], { type: 'image/jpeg' }) });
      }
      return saida;
    },
    async gravar(s, blob) {
      let r;
      try { r = await s.cliente.storage.from(BUCKET).upload(`${s.uid}/${novoId()}.jpg`, blob, { contentType: 'image/jpeg', upsert: false }); } catch (err) { throw erro('rede'); }
      if (r.error) {
        if (semBucket(r.error)) throw erro('sem-bucket');
        if (/row-level security|unauthorized|403/i.test(`${r.error.message} ${r.error.statusCode || r.error.status}`)) throw erro('limite');
        throw erro('rede');
      }
    },
    async remover(s, id) {
      let r;
      try { r = await s.cliente.storage.from(BUCKET).remove([`${s.uid}/${id}.jpg`]); } catch (err) { throw erro('rede'); }
      if (r.error) throw classificar(r.error);
    }
  };

  // ---------- Cache (URLs de blob vivem aqui e são revogadas ao sair) ----------
  let itens = [], carregado = false, falhou = null, emCurso = null, dono = null;
  const ouvintes = [];
  const avisar = () => ouvintes.forEach(fn => { try { fn(); } catch (err) { /* ouvinte não derruba o resto */ } });
  const chaveAtual = () => { const s = sessao(); return s ? s.uid : 'local'; };

  function liberar() {
    itens.forEach(f => URL.revokeObjectURL(f.url));
    itens = []; carregado = false; falhou = null; emCurso = null; dono = null;
  }

  function carregar() {
    if (dono !== null && dono !== chaveAtual()) liberar();
    if (carregado) return Promise.resolve();
    if (emCurso) return emCurso;
    const s = sessao(), chave = chaveAtual();
    dono = chave;
    emCurso = (async () => {
      try {
        const brutos = s ? await remoto.listar(s) : await local.listar();
        if (dono !== chave) return;
        itens.forEach(f => URL.revokeObjectURL(f.url));
        itens = brutos.map(f => ({ id: f.id, url: URL.createObjectURL(f.blob), tipo: f.blob.type, tamanho: f.blob.size }));
        falhou = null;
      } catch (e) {
        falhou = e.codigo || 'rede';
      }
      if (dono === chave) carregado = true;
      emCurso = null;
      avisar();
    })();
    return emCurso;
  }

  // Uma adição por vez: duas em paralelo leriam a mesma contagem e passariam juntas do limite.
  let fila = Promise.resolve();
  function adicionar(arquivo) {
    const vez = fila.then(() => adicionarUma(arquivo));
    fila = vez.catch(() => {});
    return vez;
  }

  async function adicionarUma(arquivo) {
    await carregar();
    if (falhou) throw erro(falhou);
    if (itens.length >= MAX) throw erro('limite');
    const blob = await processar(arquivo);
    const s = sessao();
    if (s) await remoto.gravar(s, blob); else await local.gravar(blob);
    carregado = false;
    await carregar();
    if (falhou) throw erro(falhou);
  }

  async function remover(id) {
    const s = sessao();
    if (s) await remoto.remover(s, id); else await local.remover(id);
    const i = itens.findIndex(f => f.id === id);
    if (i >= 0) { URL.revokeObjectURL(itens[i].url); itens.splice(i, 1); }
    avisar();
  }

  // Exclusão de conta: apaga as fotos da pasta da pessoa antes de apagar a conta. Sem bucket não há o que apagar.
  async function removerTodasDaConta(cliente, uid) {
    const bk = cliente.storage.from(BUCKET);
    const r = await bk.list(uid, { limit: 100 });
    if (r.error) { if (semBucket(r.error)) return; throw r.error; }
    const caminhos = (r.data || []).filter(o => o.name && o.name !== '.emptyFolderPlaceholder').map(o => `${uid}/${o.name}`);
    if (!caminhos.length) return;
    const d = await bk.remove(caminhos);
    if (d.error) throw d.error;
  }

  App.fotos = {
    MAX, processar, carregar, adicionar, remover, liberar, mensagem, removerTodasDaConta,
    lista: () => itens.slice(),
    carregado: () => carregado,
    falha: () => falhou,
    aoMudar: fn => { ouvintes.push(fn); }
  };
})();
