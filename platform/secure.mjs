// المعرّفات والرموز وكلمات المرور. يعمل على Node وعلى Cloudflare (nodejs_compat)
import { randomBytes, randomUUID, randomInt, scrypt as _s, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(_s), AZ = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', DUMMY = '00'.repeat(16) + ':' + '00'.repeat(64);
export const secure = () => ({
  id: () => randomUUID(), token: () => randomBytes(32).toString('base64url'), digest: async t => createHash('sha256').update(t).digest('hex'),
  code: () => Array.from({ length: 10 }, () => AZ[randomInt(AZ.length)]).join(''),
  pin: () => String(randomInt(1e6)).padStart(6, '0'),
  hash: async p => { const s = randomBytes(16); return s.toString('hex') + ':' + Buffer.from(await scrypt(p, s, 64)).toString('hex'); },
  verify: async (p, h) => { const [s, k] = (h || DUMMY).split(':'); return timingSafeEqual(Buffer.from(await scrypt(p, Buffer.from(s, 'hex'), 64)), Buffer.from(k, 'hex')) && !!h; },
});
