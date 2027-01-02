// Envía los avisos de eventos (2 días y 1 día antes) como notificaciones Web Push. Sin dependencias.
// Lo ejecuta cada mañana el repositorio privado: node enviar.js datos.json [prueba]
const K = require('node:crypto'), C = require('./core.js');
const b = s => Buffer.from(s, 'base64url'), u = x => Buffer.from(x).toString('base64url');

// Cifrado aes128gcm (RFC 8291): solo el dispositivo suscrito puede leer el aviso.
function cifrar(txt, keys, eph, salt = K.randomBytes(16)) {
  const e = K.createECDH('prime256v1'); if (eph) e.setPrivateKey(eph); else e.generateKeys();
  const ua = b(keys.p256dh), pub = e.getPublicKey(), h = (k, s, i, n) => Buffer.from(K.hkdfSync('sha256', k, s, i, n));
  const ikm = h(e.computeSecret(ua), b(keys.auth), Buffer.concat([Buffer.from('WebPush: info\0'), ua, pub]), 32);
  const c = K.createCipheriv('aes-128-gcm', h(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), h(ikm, salt, 'Content-Encoding: nonce\0', 12));
  return Buffer.concat([salt, Buffer.from([0, 0, 16, 0, pub.length]), pub, c.update(Buffer.concat([Buffer.from(txt), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
// Firma VAPID (RFC 8292): identifica a la agenda ante el servicio de notificaciones.
function firma(endpoint, d, pub = C.VAPID, now = Date.now()) {
  const P = b(pub), jwk = { kty: 'EC', crv: 'P-256', x: u(P.subarray(1, 33)), y: u(P.subarray(33)) };
  const t = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: 'https://jgg-ia.github.io/agenda-jgg/' }].map(x => u(JSON.stringify(x))).join('.');
  const s = K.sign('sha256', Buffer.from(t), { key: K.createPrivateKey({ key: { ...jwk, d }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  if (!K.verify('sha256', Buffer.from(t), { key: K.createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, s)) throw Error('La llave secreta no corresponde a la pública de core.js');
  return `vapid t=${t}.${u(s)}, k=${pub}`;
}
const hoyCol = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const hora = t => { const [h, m] = t.split(':'); return `${h % 12 || 12}:${m} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const mensajes = (db, hoy) => C.avisos(db, hoy).map(({ it, d, n }) => ({
  t: `${n === 1 ? 'Mañana' : 'En 2 días'}: ${it.title}`.slice(0, 200), g: `${it.id}|${d}|${n}`,
  b: [C.parse(d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }), it.start ? hora(it.start) : 'todo el día', it.place].filter(Boolean).join(' · ').slice(0, 400)
}));
async function enviar(db, M, d, pub, red = fetch) {
  const S = Object.values(db.items).filter(i => i.t === 'push' && !i.del && /^https:\/\//.test(i.sub?.endpoint)), R = { equipos: S.length, avisos: M.length, ok: 0, vencidos: 0, fallos: 0 };
  for (const { sub } of S) for (const m of M) {
    try {
      const r = await red(sub.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000), body: cifrar(JSON.stringify(m), sub.keys), headers: { Authorization: firma(sub.endpoint, d, pub), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high' } });
      if (r.ok) R.ok++; else if (r.status === 404 || r.status === 410) { R.vencidos++; break; } else { R.fallos++; console.error('Respuesta', r.status, new URL(sub.endpoint).host); }
    } catch (e) { R.fallos++; console.error('Error de envío:', e.cause?.code || e.message); }
  }
  return R;
}
module.exports = { cifrar, firma, hoyCol, mensajes, enviar };
if (require.main === module) (async () => {
  const db = JSON.parse(require('node:fs').readFileSync(process.argv[2], 'utf8')), d = process.env.VAPID_PRIVATE; if (!d) throw Error('Falta el secreto VAPID_PRIVATE');
  firma('https://example.com', d);
  const M = process.argv[3] === 'prueba' ? [{ t: 'AGENDA JGG', b: 'Prueba: los avisos de eventos llegan bien a este dispositivo.', g: 'prueba' }] : mensajes(db, hoyCol());
  const R = await enviar(db, M, d); console.log(JSON.stringify(R)); if (R.fallos) process.exitCode = 1;
})();
