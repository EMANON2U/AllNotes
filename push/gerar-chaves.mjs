const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const { x, y, d } = await crypto.subtle.exportKey('jwk', par.privateKey);
const publica = Buffer.from(await crypto.subtle.exportKey('raw', par.publicKey)).toString('base64url');
console.log(`Chave pública, para pushChavePublica em js/config.js:\n${publica}\n`);
console.log(`Chave privada, para o segredo VAPID_JWK do Worker. Não salve em arquivo do repositório:\n${JSON.stringify({ x, y, d })}`);
