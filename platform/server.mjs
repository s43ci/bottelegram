// خادم المنصة: Node 22+ فقط، بلا أي حزم خارجية. التشغيل: node server.mjs
import http from 'node:http';
import { promisify } from 'node:util';
import { randomBytes, randomUUID, randomInt, scrypt as _s, timingSafeEqual, createHash } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createCore } from './public/js/core.js';
import { makePush } from './push.mjs';

const here = dirname(fileURLToPath(import.meta.url)), scrypt = promisify(_s);
const PORT = Number(process.env.PORT || 3000), PUB = join(here, 'public');
const FILE = process.env.DB_FILE || join(here, 'data', 'platform.db');
if (FILE !== ':memory:') await mkdir(dirname(FILE), { recursive: true });

const sql = new DatabaseSync(FILE);
sql.exec('PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS docs(coll TEXT, id TEXT, json TEXT NOT NULL, PRIMARY KEY(coll,id)) WITHOUT ROWID;');
const S = { get: sql.prepare('SELECT json FROM docs WHERE coll=? AND id=?'), put: sql.prepare('INSERT INTO docs VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET json=excluded.json'), del: sql.prepare('DELETE FROM docs WHERE coll=? AND id=?'), all: sql.prepare('SELECT id,json FROM docs WHERE coll=?') };
const db = {
  get: (c, i) => { const r = S.get.get(c, i); return r ? JSON.parse(r.json) : null; }, put: (c, i, v) => { S.put.run(c, i, JSON.stringify(v)); }, del: (c, i) => { S.del.run(c, i); },
  all: c => S.all.all(c).map(r => JSON.parse(r.json)), allEntries: c => S.all.all(c).map(r => [r.id, JSON.parse(r.json)]),
};
const AZ = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', DUMMY = '00'.repeat(16) + ':' + '00'.repeat(64);
const env = {
  id: () => randomUUID(), token: () => randomBytes(32).toString('base64url'), digest: async t => createHash('sha256').update(t).digest('hex'),
  code: () => Array.from({ length: 10 }, () => AZ[randomInt(AZ.length)]).join(''),
  hash: async p => { const s = randomBytes(16); return s.toString('hex') + ':' + (await scrypt(p, s, 64)).toString('hex'); },
  verify: async (p, h) => { const [s, k] = (h || DUMMY).split(':'); return timingSafeEqual(await scrypt(p, Buffer.from(s, 'hex'), 64), Buffer.from(k, 'hex')) && !!h; },
};
// عنوان المنصة يُطلب في توقيع الإشعارات. ضعه في PUBLIC_URL، وإلا يُؤخذ من أول طلب HTTPS
let site = process.env.PUBLIC_URL || db.get('kv', 'site') || '';
env.push = makePush(db, () => site || 'https://example.com');
const core = createCore(db, env);
const tick = () => core.tick().catch(e => console.error('الإشعارات:', e.message));
setInterval(tick, 20000).unref(); tick();
if (!db.all('users').some(u => u.role === 'admin')) {
  const pw = process.env.ADMIN_PASSWORD || env.code().toLowerCase(), name = (process.env.ADMIN_USER || 'admin').toLowerCase();
  const u = await core.newUser('المدير', name, pw, 'admin');
  if (!process.env.ADMIN_PASSWORD) { u.mustChange = true; db.put('users', u.id, u); console.log(`\nأول تشغيل — حساب المدير:\n  اسم الدخول: ${name}\n  كلمة المرور: ${pw}\n(غيّرها بعد الدخول)\n`); }
}
setInterval(() => db.allEntries('sessions').forEach(([k, s]) => { if (s.exp < Date.now()) db.del('sessions', k); }), 36e5).unref();

const MIME = { '.webmanifest': 'application/manifest+json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.otf': 'font/otf', '.ttf': 'font/ttf' };
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: blob: https://fonts.gstatic.com; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
const send = (res, code, body, h = {}) => { res.writeHead(code, { ...HEAD, ...h }); res.end(body); };
const json = (res, code, o, h) => send(res, code, JSON.stringify(o), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h });

export const server = http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!site && req.headers['x-forwarded-proto'] === 'https' && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(req.headers.host || '')) { site = 'https://' + req.headers.host; db.put('kv', 'site', site); }
    if (path === '/healthz') return send(res, 200, 'ok');
    if (path === '/api') {
      if (req.method !== 'POST' || !(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 405, { error: 'طلب غير صالح' });
      let size = 0; const parts = []; for await (const c of req) { if ((size += c.length) > 2e5) { json(res, 413, { error: 'الطلب كبير جدًا' }); return req.destroy(); } parts.push(c); }
      let b; try { b = JSON.parse(Buffer.concat(parts)); } catch { return json(res, 400, { error: 'طلب غير صالح' }); }
      const token = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
      const secure = process.env.SECURE_COOKIE === '1' || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      const cookie = (v, age) => ({ 'Set-Cookie': `sid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure}` });
      try {
        const out = await core.call(String(b?.action), b?.payload || {}, token, req.socket.remoteAddress);
        if (out?.token) { const { token: t, ...rest } = out; return json(res, 200, rest, cookie(t, 2592000)); }
        return json(res, 200, out, b.action === 'auth.logout' || b.action === 'me.delete' ? cookie('', 0) : {});
      } catch (e) { if (!e.public) console.error(e); return json(res, e.public ? e.code : 500, { error: e.public ? e.message : 'حدث خطأ في الخادم' }); }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '');
    const file = normalize(join(PUB, path === '/' ? 'index.html' : path)); if (!file.startsWith(PUB + sep)) return send(res, 404, '');
    let data; try { data = await readFile(file); } catch { return send(res, 404, 'غير موجود', { 'Content-Type': 'text/plain; charset=utf-8' }); }
    if (file.endsWith('index.html')) data = data.toString().replace('<meta name="mode" content="demo">', '<meta name="mode" content="server">\n<link rel="manifest" href="/manifest.webmanifest">\n<link rel="icon" href="/img/icon-192.png">\n<link rel="apple-touch-icon" href="/img/icon-180.png">\n<meta name="apple-mobile-web-app-title" content="مشاعري">');
    if (file.endsWith('.webmanifest')) data = JSON.stringify({ ...JSON.parse(data), name: core.settings().platformName });
    send(res, 200, req.method === 'HEAD' ? '' : data, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  } catch (e) { console.error(e); if (!res.headersSent) send(res, 400, ''); }
});
server.listen(PORT, () => console.log(`المنصة تعمل على http://localhost:${server.address().port}`));
