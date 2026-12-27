import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import test from 'node:test';
import { caiEm, cifrar, endpointOk, minutosLocais, rodar } from '../push/worker.mjs';

const SP = 'America/Sao_Paulo', AGORA = Date.parse('2026-12-28T13:00:20Z');
const jwkDe = async () => {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const { x, y, d } = await crypto.subtle.exportKey('jwk', par.privateKey);
  return { x, y, d };
};
const VAPID = await jwkDe();
const env = { SUPABASE_URL: 'https://banco.exemplo', SUPABASE_SERVICE_ROLE: 'sb_secret_teste', VAPID_JWK: JSON.stringify(VAPID), VAPID_CONTATO: 'https://app.exemplo' };

function aparelho(id, user_id = 'ana', mais = {}) {
  const ecdh = createECDH('prime256v1'), auth = randomBytes(16);
  ecdh.generateKeys();
  return { ecdh, segredo: auth, linha: { id, user_id, endpoint: `https://fcm.googleapis.com/fcm/send/${id}`, p256dh: ecdh.getPublicKey('base64url'), auth: auth.toString('base64url'), fuso: SP, ...mais } };
}
function decifrar(corpo, ecdh, auth) {
  const c = Buffer.from(corpo), sal = c.subarray(0, 16), tam = c[20], publica = c.subarray(21, 21 + tam), cifrado = c.subarray(21 + tam);
  const hkdf = (chave, s, info, n) => Buffer.from(hkdfSync('sha256', chave, s, info, n));
  const base = hkdf(ecdh.computeSecret(publica), auth, Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), publica]), 32);
  const d = createDecipheriv('aes-128-gcm', hkdf(base, sal, 'Content-Encoding: aes128gcm\0', 16), hkdf(base, sal, 'Content-Encoding: nonce\0', 12));
  d.setAuthTag(cifrado.subarray(-16));
  const aberto = Buffer.concat([d.update(cifrado.subarray(0, -16)), d.final()]);
  assert.equal(c.readUInt32BE(16), 4096);
  assert.equal(aberto.at(-1), 2);
  return aberto.subarray(0, -1).toString();
}
const tarefa = (id, mais = {}) => ({ user_id: 'ana', id, tipo: 'tarefa', titulo: `Título ${id}`, data: '2026-12-28', lembrete: '10:00', atualizado_em: '2026-12-01T00:00:00Z', ...mais });

function mundo(t, { inscricoes = [], itens = [], status = () => 201 } = {}) {
  const m = { inscricoes, itens, enviados: [], envios: [], pedidos: [], n: 0 };
  const json = (dados, s = 200) => new Response(dados === null ? null : JSON.stringify(dados), { status: s });
  t.mock.method(globalThis, 'fetch', async (url, opc) => {
    const u = new URL(url), corpo = opc.body && typeof opc.body === 'string' ? JSON.parse(opc.body) : null;
    m.pedidos.push({ metodo: opc.method, url: String(url), corpo, cabecalhos: opc.headers });
    if (u.origin !== env.SUPABASE_URL) {
      m.envios.push({ url: String(url), corpo: opc.body, cabecalhos: opc.headers, redirect: opc.redirect });
      const s = status(String(url), m.envios.length);
      if (s === 'queda') throw new TypeError('rede');
      return new Response(null, { status: s });
    }
    const rota = u.pathname.replace('/rest/v1/', ''), de = Number(u.searchParams.get('offset') || 0);
    const ids = (u.searchParams.get('id') || '').replace(/^in\.\(|\)$/g, '').split(',');
    if (rota === 'rpc/push_lembretes') return json(m.itens.filter(i => corpo.p_horas.includes(i.lembrete)).slice(de, de + 1000));
    if (opc.method === 'GET') return json((rota === 'push_inscricoes' ? m.inscricoes : m.enviados).slice(de, de + 1000));
    if (opc.method === 'POST') {
      const novos = corpo.filter(c => !m.enviados.some(e => e.inscricao_id === c.inscricao_id && e.item_id === c.item_id && e.chave === c.chave)).map(c => ({ ...c, id: `r${++m.n}` }));
      m.enviados.push(...novos);
      return json(novos, 201);
    }
    if (u.searchParams.has('id')) m[rota === 'push_inscricoes' ? 'inscricoes' : 'enviados'] = (rota === 'push_inscricoes' ? m.inscricoes : m.enviados).filter(x => !ids.includes(x.id));
    return json(null, 204);
  });
  return m;
}

test('cifra igual ao exemplo da RFC 8291', async () => {
  const b = s => Buffer.from(s, 'base64url');
  const publica = b('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
  const jwk = { kty: 'EC', crv: 'P-256', x: publica.subarray(1, 33).toString('base64url'), y: publica.subarray(33).toString('base64url') };
  const curva = { name: 'ECDH', namedCurve: 'P-256' };
  const par = {
    publicKey: await crypto.subtle.importKey('jwk', jwk, curva, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, curva, false, ['deriveBits'])
  };
  const corpo = await cifrar('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { par, sal: b('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(Buffer.from(corpo).toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('envia uma vez, cifrado e assinado', async t => {
  const a = aparelho('i1'), m = mundo(t, { inscricoes: [a.linha], itens: [tarefa('t1')] });
  assert.equal((await rodar(env, AGORA)).enviados, 1);
  const [e] = m.envios;
  assert.deepEqual(JSON.parse(decifrar(e.corpo, a.ecdh, a.segredo)), { id: 't1', titulo: 'Título t1', corpo: '10:00' });
  assert.equal(e.redirect, 'manual');
  assert.match(e.cabecalhos.topic, /^[A-Za-z0-9_-]{32}$/);
  const [, jwt, k] = /^vapid t=(.+), k=(.+)$/.exec(e.cabecalhos.authorization), [topo, dados, assinatura] = jwt.split('.');
  assert.equal(k, Buffer.concat([Buffer.from([4]), Buffer.from(VAPID.x, 'base64url'), Buffer.from(VAPID.y, 'base64url')]).toString('base64url'));
  const publica = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: VAPID.x, y: VAPID.y } });
  assert.ok(verify('sha256', Buffer.from(`${topo}.${dados}`), { key: publica, dsaEncoding: 'ieee-p1363' }, Buffer.from(assinatura, 'base64url')));
  const claims = JSON.parse(Buffer.from(dados, 'base64url'));
  assert.equal(claims.aud, 'https://fcm.googleapis.com');
  assert.ok(claims.exp - AGORA / 1000 <= 24 * 3600);
  for (const minuto of [1, 2, 9]) assert.equal((await rodar(env, AGORA + minuto * 60000)).enviados, 0);
  assert.equal(m.envios.length, 1);
});

test('aparelho ligado agora não recebe lembrete de antes', async t => {
  const m = mundo(t, { inscricoes: [aparelho('i1', { criado_em: new Date(AGORA + 60000).toISOString() }).linha], itens: [tarefa('t1')] });
  assert.equal((await rodar(env, AGORA + 5 * 60000)).enviados, 0);
  assert.equal(m.envios.length, 0);
});

test('duas execuções ao mesmo tempo não repetem', async t => {
  const m = mundo(t, { inscricoes: [aparelho('i1').linha, aparelho('i2').linha], itens: [tarefa('t1')] });
  await Promise.all([rodar(env, AGORA), rodar(env, AGORA)]);
  assert.equal(m.envios.length, 2);
  assert.equal(new Set(m.envios.map(e => e.url)).size, 2);
});

test('cada pessoa recebe só o que é dela e no próprio fuso', async t => {
  const a = aparelho('i1'), b = aparelho('i2', 'bia', { fuso: 'Europe/Lisbon' }), torto = aparelho('i3', 'ana', { fuso: 'Marte/Base' });
  const m = mundo(t, { inscricoes: [a.linha, b.linha, torto.linha], itens: [tarefa('t1'), tarefa('t2', { lembrete: '13:00' }), tarefa('b1', { user_id: 'bia', lembrete: '13:00' }), tarefa('b2', { user_id: 'bia' })] });
  await rodar(env, AGORA);
  assert.deepEqual(m.envios.map(e => e.url.split('/').pop()).sort(), ['i1', 'i2']);
  assert.equal(JSON.parse(decifrar(m.envios.find(e => e.url.endsWith('i1')).corpo, a.ecdh, a.segredo)).id, 't1');
  assert.equal(JSON.parse(decifrar(m.envios.find(e => e.url.endsWith('i2')).corpo, b.ecdh, b.segredo)).id, 'b1');
});

test('inscrição morta sai e recusa temporária tenta de novo', async t => {
  let ocupado = true;
  const m = mundo(t, {
    inscricoes: ['i404', 'i410', 'i429', 'i500', 'i403', 'iqueda'].map(id => aparelho(id).linha), itens: [tarefa('t1')],
    status: url => (url.endsWith('queda') ? 'queda' : url.endsWith('i429') || url.endsWith('i500') ? (ocupado ? Number(url.slice(-3)) : 201) : Number(url.slice(-3)))
  });
  const r = await rodar(env, AGORA);
  assert.deepEqual([r.mortos, r.adiados, r.recusados, r.incertos, r.enviados], [2, 2, 1, 1, 0]);
  assert.deepEqual(m.inscricoes.map(i => i.id), ['i429', 'i500', 'i403', 'iqueda']);
  ocupado = false;
  assert.equal((await rodar(env, AGORA + 60000)).enviados, 2);
  assert.equal((await rodar(env, AGORA + 120000)).devidos, 0);
});

test('respeita o limite de chamadas e reveza entre pessoas', async t => {
  const m = mundo(t, { inscricoes: [aparelho('i1').linha, aparelho('i2', 'bia').linha], itens: [...Array.from({ length: 100 }, (_, i) => tarefa(`t${i}`)), tarefa('b1', { user_id: 'bia' })] });
  await rodar(env, AGORA);
  assert.ok(m.pedidos.length <= 50, String(m.pedidos.length));
  assert.ok(m.envios.some(e => e.url.endsWith('i2')));
  for (let i = 1; i < 4; i++) await rodar(env, AGORA + i * 60000);
  assert.equal(m.envios.length, 101);
});

test('endereço fora dos serviços conhecidos nunca é chamado', async t => {
  const ruins = ['http://fcm.googleapis.com/a', 'https://fcm.googleapis.com.mal.exemplo/a', 'https://malfcm.googleapis.com/a', 'https://169.254.169.254/a', 'https://localhost/a', 'https://fcm.googleapis.com:8443/a',
    'https://x@fcm.googleapis.com/a', 'https://mal.exemplo/https://fcm.googleapis.com/a', 'https://malpush.apple.com/a', 'https://mal.exemplo#.push.apple.com/a', '', null];
  for (const u of ruins) assert.equal(endpointOk(u), false, String(u));
  for (const u of ['https://fcm.googleapis.com/fcm/send/a', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://web.push.apple.com/Qa', 'https://db5p.notify.windows.com/w/?token=a']) assert.ok(endpointOk(u), u);
  const m = mundo(t, { inscricoes: ruins.slice(0, 5).map((endpoint, i) => aparelho(`i${i}`, 'ana', { endpoint }).linha), itens: [tarefa('t1')] });
  await rodar(env, AGORA);
  assert.equal(m.envios.length, 0);
});

test('compromisso repete no dia certo e não avisa o que já passou ao ser salvo', async t => {
  const c = (data, freq) => ({ tipo: 'compromisso', data, freq });
  assert.ok(caiEm(c('2026-01-31', 'mensal'), '2026-02-28'));
  assert.ok(!caiEm(c('2026-01-31', 'mensal'), '2026-03-30'));
  assert.ok(caiEm(c('2024-02-29', 'anual'), '2026-02-28'));
  assert.ok(!caiEm(c('2024-02-29', 'anual'), '2026-03-28'));
  assert.ok(!caiEm(c('2027-01-28', 'mensal'), '2026-12-28'));
  assert.ok(!caiEm({ tipo: 'tarefa', data: '2026-11-28', freq: 'mensal' }, '2026-12-28'));
  const a = aparelho('i1');
  const m = mundo(t, { inscricoes: [a.linha], itens: [
    tarefa('c1', { ...c('1990-12-28', 'anual'), hora: '15:00', hora_fim: '16:00', lugar: 'Clínica' }),
    tarefa('c2', { ...c('2026-12-28', null), atualizado_em: '2026-12-28T13:00:10Z' }), tarefa('ruim', { data: 'x' })] });
  await rodar(env, AGORA);
  assert.equal(m.envios.length, 1);
  assert.equal(JSON.parse(decifrar(m.envios[0].corpo, a.ecdh, a.segredo)).corpo, '15:00 - 16:00 · Clínica');
});

test('meia-noite e horário de verão', () => {
  assert.ok(minutosLocais(Date.parse('2026-12-28T03:02:00Z'), SP).has('2026-12-27 23:58'));
  assert.ok(minutosLocais(Date.parse('2026-12-28T03:02:00Z'), SP).has('2026-12-28 00:02'));
  const salto = minutosLocais(Date.parse('2026-03-08T07:01:00Z'), 'America/New_York');
  assert.ok(salto.has('2026-03-08 02:30') && salto.has('2026-03-08 03:01'));
  assert.equal(minutosLocais(Date.parse('2026-11-01T06:01:00Z'), 'America/New_York').size, 11);
});

test('sem segredos não chama ninguém; chave nova não vai como Bearer', async t => {
  const m = mundo(t, { inscricoes: [aparelho('i1').linha] });
  assert.ok((await rodar({ ...env, VAPID_JWK: '' }, AGORA)).semConfiguracao);
  assert.equal(m.pedidos.length, 0);
  await rodar(env, AGORA);
  assert.equal(m.pedidos[0].cabecalhos.apikey, 'sb_secret_teste');
  assert.equal(m.pedidos[0].cabecalhos.authorization, undefined);
  await rodar({ ...env, SUPABASE_SERVICE_ROLE: 'eyJ.x.y' }, AGORA);
  assert.equal(m.pedidos.at(-1).cabecalhos.authorization, 'Bearer eyJ.x.y');
});

test('título longo cabe na mensagem', async () => {
  const { mensagem } = await import('../push/worker.mjs');
  const a = aparelho('i1'), corpo = await cifrar(JSON.stringify(mensagem(tarefa('t1', { titulo: '😀'.repeat(200), lugar: 'ç'.repeat(300) }))), a.linha.p256dh, a.linha.auth);
  assert.ok(corpo.length < 4096);
  assert.equal([...JSON.parse(decifrar(corpo, a.ecdh, a.segredo)).titulo].length, 120);
});
