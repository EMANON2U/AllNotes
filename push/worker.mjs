const MINUTO = 60000, HORA = 60 * MINUTO, DIA = 24 * HORA;
const JANELA_MIN = 10, PAGINA = 1000, VALIDADE_S = 4 * 3600, PRAZO_MS = 10000, SIMULTANEOS = 5, CHAMADAS_FINAIS = 3;
const SERVIDORES = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;
const DATA_OK = /^\d{4}-\d{2}-\d{2}$/;

const bytes = s => new TextEncoder().encode(s);
export const para64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
function juntar(...partes) {
  const saida = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { saida.set(p, i); i += p.length; }
  return saida;
}

export function endpointOk(texto) {
  if (typeof texto !== 'string' || texto.length > 1024) return false;
  let u;
  try { u = new URL(texto); } catch { return false; }
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && SERVIDORES.test(u.hostname) && u.pathname.length > 1;
}

const rotulo = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');

export function minutosLocais(agora, fuso) {
  const formato = new Intl.DateTimeFormat('en-US', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const parede = t => {
    const p = Object.fromEntries(formato.formatToParts(t).map(x => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  };
  const fim = Math.floor(agora / MINUTO) * MINUTO, saida = new Map();
  let antes = parede(fim - (JANELA_MIN + 1) * MINUTO);
  for (let i = JANELA_MIN; i >= 0; i--) {
    const real = fim - i * MINUTO, local = parede(real), saltou = local > antes && local - antes <= 3 * HORA;
    for (let m = saltou ? antes + MINUTO : local; m <= local; m += MINUTO) saida.set(rotulo(m), real);
    antes = local;
  }
  return saida;
}

export function caiEm(item, dia) {
  if (item.data === dia) return true;
  if (item.tipo !== 'compromisso' || !item.freq || dia < item.data) return false;
  const [, mesBase, diaBase] = item.data.split('-').map(Number), [ano, mes, d] = dia.split('-').map(Number);
  if (d !== Math.min(diaBase, new Date(Date.UTC(ano, mes, 0)).getUTCDate())) return false;
  return item.freq === 'mensal' || (item.freq === 'anual' && mes === mesBase);
}

export function relogios(inscricoes, agora) {
  const mapa = new Map();
  for (const { fuso } of inscricoes) {
    if (mapa.has(fuso)) continue;
    try { mapa.set(fuso, minutosLocais(agora, fuso)); } catch { mapa.set(fuso, new Map()); }
  }
  return mapa;
}

const identidade = (inscricao, item, chave) => `${inscricao}|${chave}|${item}`;

export function devidos(inscricoes, itens, relogio) {
  const porPessoa = new Map();
  for (const it of itens) {
    if (!DATA_OK.test(it.data || '')) continue;
    if (!porPessoa.has(it.user_id)) porPessoa.set(it.user_id, []);
    porPessoa.get(it.user_id).push(it);
  }
  const lista = [], vez = new Map();
  for (const inscricao of inscricoes) {
    if (!endpointOk(inscricao.endpoint)) continue;
    const daPessoa = porPessoa.get(inscricao.user_id);
    if (!daPessoa) continue;
    for (const [chave, quando] of relogio.get(inscricao.fuso)) {
      const dia = chave.slice(0, 10), hora = chave.slice(11);
      for (const item of daPessoa) {
        if (item.lembrete !== hora || !caiEm(item, dia)) continue;
        if (item.tipo === 'compromisso' && quando < Date.parse(item.atualizado_em)) continue;
        if (quando < Date.parse(inscricao.criado_em)) continue;
        const n = vez.get(inscricao.user_id) || 0;
        vez.set(inscricao.user_id, n + 1);
        lista.push({ inscricao, item, chave, n, id: identidade(inscricao.id, item.id, chave) });
      }
    }
  }
  return lista.sort((a, b) => a.n - b.n);
}

const curto = (texto, n) => [...String(texto || '')].slice(0, n).join('');
export function mensagem(item) {
  const hora = item.tipo !== 'compromisso' ? item.lembrete
    : item.hora ? item.hora + (item.hora_fim && !item.data_fim ? ` - ${item.hora_fim}` : '') : '';
  return { id: item.id, titulo: curto(item.titulo, 120), corpo: [hora, curto(item.lugar, 80)].filter(Boolean).join(' · ') };
}

async function hkdf(sal, segredo, info, tamanho) {
  const chave = await crypto.subtle.importKey('raw', segredo, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, chave, tamanho * 8));
}

export async function cifrar(texto, p256dh, auth, fixo = {}) {
  const curva = { name: 'ECDH', namedCurve: 'P-256' };
  const par = fixo.par || await crypto.subtle.generateKey(curva, true, ['deriveBits']);
  const sal = fixo.sal || crypto.getRandomValues(new Uint8Array(16));
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const doAparelho = de64(p256dh);
  const segredo = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', doAparelho, curva, false, []) }, par.privateKey, 256);
  const base = await hkdf(de64(auth), segredo, juntar(bytes('WebPush: info\0'), doAparelho, publica), 32);
  const chave = await crypto.subtle.importKey('raw', await hkdf(sal, base, bytes('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(sal, base, bytes('Content-Encoding: nonce\0'), 12);
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, juntar(bytes(texto), [2]));
  return juntar(sal, [0, 0, 16, 0, publica.length], publica, new Uint8Array(cifrado));
}

export async function vapid(textoJwk, contato, agora) {
  const { x, y, d } = JSON.parse(textoJwk);
  const chave = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const publica = para64(juntar([4], de64(x), de64(y))), prontos = new Map();
  const assinar = async aud => {
    const parte = o => para64(bytes(JSON.stringify(o)));
    const corpo = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud, exp: Math.floor(agora / 1000) + 12 * 3600, sub: contato })}`;
    return `vapid t=${corpo}.${para64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, bytes(corpo)))}, k=${publica}`;
  };
  return endpoint => {
    const aud = new URL(endpoint).origin;
    if (!prontos.has(aud)) prontos.set(aud, assinar(aud));
    return prontos.get(aud);
  };
}

function banco(env) {
  const chave = env.SUPABASE_SERVICE_ROLE, base = `${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/`;
  const cabecalhos = { apikey: chave, 'content-type': 'application/json', ...(chave.startsWith('eyJ') ? { authorization: `Bearer ${chave}` } : {}) };
  const api = {
    chamadas: 0,
    async pedir(method, caminho, corpo, prefer) {
      api.chamadas++;
      const r = await fetch(base + caminho, { method, headers: { ...cabecalhos, ...(prefer ? { prefer } : {}) }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(PRAZO_MS) });
      if (!r.ok) throw new Error(`banco: ${method} ${caminho.split('?')[0]} respondeu ${r.status}`);
      const texto = await r.text();
      return texto ? JSON.parse(texto) : null;
    },
    async tudo(method, caminho, corpo) {
      const linhas = [];
      for (;;) {
        const parte = await api.pedir(method, `${caminho}&limit=${PAGINA}&offset=${linhas.length}`, corpo);
        linhas.push(...parte);
        if (parte.length < PAGINA) return linhas;
      }
    }
  };
  return api;
}

async function enviar({ inscricao, item }, assinatura) {
  let pedido;
  try {
    const topico = para64(await crypto.subtle.digest('SHA-256', bytes(`${inscricao.id}|${item.id}`))).slice(0, 32);
    pedido = {
      method: 'POST', redirect: 'manual', body: await cifrar(JSON.stringify(mensagem(item)), inscricao.p256dh, inscricao.auth),
      headers: { authorization: await assinatura(inscricao.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(VALIDADE_S), urgency: 'high', topic: topico }
    };
  } catch { return 'recusados'; }
  try {
    const r = await fetch(inscricao.endpoint, { ...pedido, signal: AbortSignal.timeout(PRAZO_MS) });
    if (r.body) await r.body.cancel();
    if (r.ok) return 'enviados';
    if (r.status === 404 || r.status === 410) return 'mortos';
    return r.status === 429 || r.status >= 500 ? 'adiados' : 'recusados';
  } catch { return 'incertos'; }
}

export async function rodar(env, agora = Date.now()) {
  const resumo = { devidos: 0, enviados: 0, mortos: 0, adiados: 0, recusados: 0, incertos: 0 };
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE || !env.VAPID_JWK) return { ...resumo, semConfiguracao: true };
  const assinatura = await vapid(env.VAPID_JWK, env.VAPID_CONTATO, agora), db = banco(env);
  const inscricoes = await db.tudo('GET', 'push_inscricoes?select=id,user_id,endpoint,p256dh,auth,fuso,criado_em&order=id');
  if (!inscricoes.length) return resumo;
  const relogio = relogios(inscricoes, agora), chaves = [...relogio.values()].flatMap(m => [...m.keys()]);
  const dias = chaves.map(c => c.slice(0, 10)).sort(), horas = [...new Set(chaves.map(c => c.slice(11)))];
  const itens = horas.length ? await db.tudo('POST', 'rpc/push_lembretes?order=user_id,id', { p_horas: horas, p_dia_min: dias[0], p_dia_max: dias[dias.length - 1] }) : [];
  let fila = devidos(inscricoes, itens, relogio);
  if (fila.length) {
    const desde = new Date(agora - (JANELA_MIN + 5) * MINUTO).toISOString();
    const feitos = await db.tudo('GET', `push_enviados?select=inscricao_id,item_id,chave&criado_em=gte.${desde}&order=id`);
    const ja = new Set(feitos.map(f => identidade(f.inscricao_id, f.item_id, f.chave)));
    fila = fila.filter(f => !ja.has(f.id));
  }
  resumo.devidos = fila.length;
  fila = fila.slice(0, Math.max(0, Number(env.LIMITE_CHAMADAS || 50) - db.chamadas - 1 - CHAMADAS_FINAIS));
  const mortos = new Set(), soltar = [];
  if (fila.length) {
    const reservas = await db.pedir('POST', 'push_enviados?on_conflict=inscricao_id,item_id,chave&select=id,inscricao_id,item_id,chave',
      fila.map(f => ({ inscricao_id: f.inscricao.id, item_id: f.item.id, chave: f.chave })), 'resolution=ignore-duplicates,return=representation');
    const minhas = new Map(reservas.map(r => [identidade(r.inscricao_id, r.item_id, r.chave), r.id]));
    fila = fila.filter(f => minhas.has(f.id));
    const pendentes = [...fila];
    await Promise.all(Array.from({ length: SIMULTANEOS }, async () => {
      for (let f = pendentes.shift(); f; f = pendentes.shift()) {
        const fim = await enviar(f, assinatura);
        resumo[fim]++;
        if (fim === 'mortos') mortos.add(f.inscricao.id);
        if (fim === 'adiados') soltar.push(minhas.get(f.id));
      }
    }));
  }
  if (soltar.length) await db.pedir('DELETE', `push_enviados?id=in.(${soltar.join(',')})`);
  if (mortos.size) await db.pedir('DELETE', `push_inscricoes?id=in.(${[...mortos].join(',')})`);
  if (new Date(agora).getUTCMinutes() === 0) await db.pedir('DELETE', `push_enviados?criado_em=lt.${new Date(agora - 2 * DIA).toISOString()}`);
  return resumo;
}

export default {
  async scheduled(evento, env) {
    console.log(JSON.stringify(await rodar(env)));
  }
};
