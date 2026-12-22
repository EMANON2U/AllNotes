(function () {
  'use strict';

  const MB = 1024 * 1024;
  const MAX_ENTRADAS = 60000, MAX_TOTAL = 400 * MB, MAX_INDICE = 48 * MB, FIM = 22, COMENTARIO_MAX = 65535;
  const CP850 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0';

  class Recusa extends Error {
    constructor(motivo) { super(motivo); this.name = 'Recusa'; this.motivo = motivo; }
  }

  const TABELA = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = TABELA[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  const suportado = () => {
    try { return !!new DecompressionStream('deflate-raw'); } catch (err) { return false; }
  };
  const orcamento = (total = MAX_TOTAL, entradas = MAX_ENTRADAS) => ({
    gastar(n) { total -= n; if (total < 0) throw new Recusa('bomba'); },
    contar() { if (--entradas < 0) throw new Recusa('entradas'); }
  });

  async function fatia(blob, ini, fim) {
    if (ini < 0 || fim > blob.size || fim < ini) throw new Recusa('corrompido');
    return new Uint8Array(await blob.slice(ini, fim).arrayBuffer());
  }

  function nomeDe(bytes, utf8) {
    try { return new TextDecoder('utf-8', { fatal: !utf8 }).decode(bytes); } catch (err) {}
    let s = '';
    for (const b of bytes) s += b < 128 ? String.fromCharCode(b) : CP850[b - 128];
    return s;
  }
  function limparCaminho(nome) {
    const partes = nome.replace(/\\/g, '/').split('/').filter(p => p && p !== '.' && p !== '..');
    return partes.join('/').normalize('NFC');
  }

  async function juntar(fluxo, limite, orc) {
    const leitor = fluxo.getReader(), pedacos = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        total += value.length;
        if (total > limite) throw new Recusa('grande');
        orc.gastar(value.length);
        pedacos.push(value);
      }
    } catch (err) {
      leitor.cancel().catch(() => {});
      throw err instanceof Recusa ? err : new Recusa('corrompido');
    }
    return { pedacos, total };
  }
  function colar({ pedacos, total }) {
    const r = new Uint8Array(total);
    let i = 0;
    for (const p of pedacos) { r.set(p, i); i += p.length; }
    return r;
  }

  async function dadosDe(blob, e) {
    if (e.senha) throw new Recusa('senha');
    if (e.metodo !== 0 && e.metodo !== 8) throw new Recusa('metodo');
    const c = await fatia(blob, e.inicio, e.inicio + 30), v = new DataView(c.buffer);
    if (v.getUint32(0, true) !== 0x04034b50) throw new Recusa('corrompido');
    const ini = e.inicio + 30 + v.getUint16(26, true) + v.getUint16(28, true);
    if (ini + e.compacto > blob.size) throw new Recusa('corrompido');
    return blob.slice(ini, ini + e.compacto);
  }
  const inflar = dados => dados.stream().pipeThrough(new DecompressionStream('deflate-raw'));

  function dataDos(d, h) {
    const r = new Date((d >> 9) + 1980, ((d >> 5) & 15) - 1, d & 31, h >> 11, (h >> 5) & 63, (h & 31) * 2);
    return d > 33 && !isNaN(r) && r <= new Date() ? r : null;
  }
  async function abrir(blob, orc) {
    const base = Math.max(0, blob.size - FIM - COMENTARIO_MAX), cauda = await fatia(blob, base, blob.size), vc = new DataView(cauda.buffer);
    let p = -1;
    for (let i = cauda.length - FIM; i >= 0; i--) {
      if (vc.getUint32(i, true) === 0x06054b50 && i + FIM + vc.getUint16(i + 20, true) <= cauda.length) { p = i; break; }
    }
    if (p < 0) throw new Recusa('corrompido');
    const n = vc.getUint16(p + 10, true), tam = vc.getUint32(p + 12, true), onde = vc.getUint32(p + 16, true);
    if (n === 0xffff || tam === 0xffffffff || onde === 0xffffffff) throw new Recusa('zip64');
    if (vc.getUint16(p + 4, true) !== 0) throw new Recusa('partes');
    if (tam > MAX_INDICE) throw new Recusa('entradas');
    const ind = await fatia(blob, onde, onde + tam), v = new DataView(ind.buffer), entradas = [];
    let i = 0;
    for (let k = 0; k < n; k++) {
      if (i + 46 > ind.length || v.getUint32(i, true) !== 0x02014b50) throw new Recusa('corrompido');
      const flags = v.getUint16(i + 8, true), tn = v.getUint16(i + 28, true), te = v.getUint16(i + 30, true), tc = v.getUint16(i + 32, true);
      const e = { senha: !!(flags & 1), metodo: v.getUint16(i + 10, true), crc: v.getUint32(i + 16, true), compacto: v.getUint32(i + 20, true), tam: v.getUint32(i + 24, true), inicio: v.getUint32(i + 42, true),
        modificado: dataDos(v.getUint16(i + 14, true), v.getUint16(i + 12, true)) };
      const bruto = nomeDe(ind.subarray(i + 46, i + 46 + tn), !!(flags & 0x800));
      i += 46 + tn + te + tc;
      orc.contar();
      if (/[/\\]$/.test(bruto)) continue;
      if (e.compacto === 0xffffffff || e.tam === 0xffffffff || e.inicio === 0xffffffff) throw new Recusa('zip64');
      e.caminho = limparCaminho(bruto);
      if (!e.caminho || /(?:^|\/)(?:__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i.test(e.caminho)) continue;
      e.bytes = async limite => {
        const dados = await dadosDe(blob, e);
        if (e.tam > limite || (e.metodo === 0 && dados.size > limite)) throw new Recusa('grande');
        const r = colar(await juntar(e.metodo === 0 ? dados.stream() : inflar(dados), limite, orc));
        if (crc32(r) !== e.crc) throw new Recusa('corrompido');
        return r;
      };
      e.blob = async limite => {
        const dados = await dadosDe(blob, e);
        if (e.metodo === 0) return dados;
        return new Blob((await juntar(inflar(dados), limite, orc)).pedacos);
      };
      entradas.push(e);
    }
    return entradas;
  }

  function texto(bytes) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (err) { return new TextDecoder('windows-1252').decode(bytes); }
  }

  App.zip = { abrir, orcamento, suportado, texto, Recusa };
})();
