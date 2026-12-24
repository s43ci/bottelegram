// إشعارات Web Push بلا حزم: تشفير RFC 8291 وتوقيع VAPID وفق RFC 8292.
import { createECDH, createCipheriv, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from 'node:crypto';
const b64 = b => Buffer.from(b).toString('base64url'), un = s => Buffer.from(s, 'base64url');
// خدمات الدفع المعروفة فقط، حتى لا يستعمل أحد الخادم للاتصال بعناوين أخرى
const HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /\.notify\.windows\.com$/];

export function encrypt(sub, data, as = randomBytes(32), salt = randomBytes(16)) {
  const e = createECDH('prime256v1'), ua = un(sub.p256dh); e.setPrivateKey(as);
  const pub = e.getPublicKey(), hk = (ikm, s, info, n) => Buffer.from(hkdfSync('sha256', ikm, s, info, n));
  const ikm = hk(e.computeSecret(ua), un(sub.auth), Buffer.concat([Buffer.from('WebPush: info\0'), ua, pub]), 32);
  const c = createCipheriv('aes-128-gcm', hk(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hk(ikm, salt, 'Content-Encoding: nonce\0', 12));
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([65]), pub, c.update(Buffer.concat([Buffer.from(data), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
export function makePush(db, subject, test = process.env.PUSH_TEST_HOST) {
  let jwk = db.get('kv', 'vapid'); if (!jwk) { jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }); db.put('kv', 'vapid', jwk); }
  const priv = createPrivateKey({ key: jwk, format: 'jwk' }), key = b64(Buffer.concat([Buffer.from([4]), un(jwk.x), un(jwk.y)])), cache = new Map();
  const auth = aud => {
    const c = cache.get(aud); if (c && c.exp - Date.now() / 1000 > 3600) return c.v;
    const exp = Math.floor(Date.now() / 1000) + 12 * 3600, body = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud, exp, sub: subject() }));
    const v = `vapid t=${body}.${b64(sign('sha256', Buffer.from(body), { key: priv, dsaEncoding: 'ieee-p1363' }))}, k=${key}`; cache.set(aud, { v, exp }); return v;
  };
  return {
    key,
    valid(s) {
      try { const u = new URL(s.endpoint), e = createECDH('prime256v1'); e.generateKeys(); e.computeSecret(un(s.p256dh)); return un(s.p256dh).length === 65 && un(s.auth).length === 16 && s.endpoint.length < 1200 && ((u.protocol === 'https:' && !u.port && HOSTS.some(h => h.test(u.hostname))) || (!!test && u.host === test)); } catch { return false; }
    },
    async send(s, msg) {
      const r = await fetch(s.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), body: encrypt(s, JSON.stringify(msg)), headers: { Authorization: auth(new URL(s.endpoint).origin), 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: String(msg.ttl || 86400), Urgency: 'high' } });
      await r.arrayBuffer().catch(() => {}); return r.status;
    },
  };
}
