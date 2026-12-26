// خادم المنصة: Node 22+ فقط، بلا أي حزم خارجية. التشغيل: node server.mjs
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createCore } from './public/js/core.js';
import { makePush } from './push.mjs';
import { connect } from 'node:tls';
import { connect as plain } from 'node:net';
import { makeMailCheck, makeMailer } from './mail.mjs';
import { secure } from './secure.mjs';
import { HEAD, SCHEMA, foreign, indexHtml, manifest, sid, setSid } from './web.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000), PUB = join(here, 'public');
const FILE = process.env.DB_FILE || join(here, 'data', 'platform.db');
if (FILE !== ':memory:') await mkdir(dirname(FILE), { recursive: true });

const sql = new DatabaseSync(FILE);
sql.exec('PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; ' + SCHEMA);
const S = { get: sql.prepare('SELECT json FROM docs WHERE coll=? AND id=?'), put: sql.prepare('INSERT INTO docs VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET json=excluded.json'), del: sql.prepare('DELETE FROM docs WHERE coll=? AND id=?'), all: sql.prepare('SELECT id,json FROM docs WHERE coll=?') };
const db = {
  get: (c, i) => { const r = S.get.get(c, i); return r ? JSON.parse(r.json) : null; }, put: (c, i, v) => { S.put.run(c, i, JSON.stringify(v)); }, del: (c, i) => { S.del.run(c, i); },
  all: c => S.all.all(c).map(r => JSON.parse(r.json)), allEntries: c => S.all.all(c).map(r => [r.id, JSON.parse(r.json)]),
};
const env = secure();
// عنوان المنصة يُطلب في توقيع الإشعارات. ضعه في PUBLIC_URL، وإلا يُؤخذ من أول طلب HTTPS
let site = process.env.PUBLIC_URL || db.get('kv', 'site') || '';
env.push = makePush(db, () => site || 'https://example.com');
env.mailCheck = makeMailCheck(() => readFile(join(PUB, 'data/mail-block.txt'), 'utf8'));
const TEST = process.env.MAIL_TEST_PORT; // خادم بريد وهمي للفحص فقط
env.mail = makeMailer((host, port) => new Promise((ok, no) => {
  const s = TEST ? plain(+port, host, () => ok(io)) : connect({ host, port, servername: host }, () => ok(io)); s.setEncoding('utf8'); const it = s[Symbol.asyncIterator]();
  const io = { write: x => new Promise((y, n) => s.write(x, e => e ? n(e) : y())), read: async () => { const r = await it.next(); return r.done ? null : r.value; }, close: () => s.destroy() }; s.once('error', no);
}), ...(TEST ? ['127.0.0.1', TEST] : []));
const core = createCore(db, env);
const tick = () => core.tick().catch(e => console.error('الإشعارات:', e.message));
setInterval(tick, 20000).unref(); tick();
if (!db.all('users').some(u => u.role === 'admin')) {
  const pw = process.env.ADMIN_PASSWORD || env.code().toLowerCase(), name = (process.env.ADMIN_USER || 'admin').toLowerCase();
  const u = await core.newUser('المدير', name, pw, 'admin');
  if (!process.env.ADMIN_PASSWORD) { u.mustChange = true; db.put('users', u.id, u); console.log(`\nأول تشغيل — حساب المدير:\n  اسم الدخول: ${name}\n  كلمة المرور: ${pw}\n(غيّرها بعد الدخول)\n`); }
}
setInterval(core.sweep, 18e5).unref();

const MIME = { '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.otf': 'font/otf', '.ttf': 'font/ttf' };
const send = (res, code, body, h = {}) => { res.writeHead(code, { ...HEAD, ...h }); res.end(body); };
const json = (res, code, o, h) => send(res, code, JSON.stringify(o), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h });

export const server = http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!site && req.headers['x-forwarded-proto'] === 'https' && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(req.headers.host || '')) { site = 'https://' + req.headers.host; db.put('kv', 'site', site); }
    if (path === '/healthz') return send(res, 200, 'ok');
    if (path === '/api') {
      if (req.method !== 'POST' || !(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 405, { error: 'طلب غير صالح' });
      if (foreign(k => req.headers[k], req.headers.host)) return json(res, 403, { error: 'طلب من موقع آخر' });
      let size = 0; const parts = []; for await (const c of req) { if ((size += c.length) > 6e4) { json(res, 413, { error: 'الطلب كبير جدًا' }); return req.destroy(); } parts.push(c); }
      let b; try { b = JSON.parse(Buffer.concat(parts)); } catch { return json(res, 400, { error: 'طلب غير صالح' }); }
      const secureOn = process.env.SECURE_COOKIE === '1' || req.headers['x-forwarded-proto'] === 'https', token = sid(req.headers.cookie, secureOn), cookie = (v, age) => setSid(v, age, secureOn);
      try {
        const out = await core.call(String(b?.action), b?.payload || {}, token, (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress); // خلف وسيط: TRUST_PROXY=1
        if (out?.token) { const { token: t, ...rest } = out; return json(res, 200, rest, cookie(t, 2592000)); }
        return json(res, 200, out, b.action === 'auth.logout' || b.action === 'me.delete' ? cookie('', 0) : {});
      } catch (e) { if (!e.public) console.error(e); return json(res, e.public ? e.code : 500, { error: e.public ? e.message : 'حدث خطأ في الخادم' }); }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '');
    const file = normalize(join(PUB, path === '/' ? 'index.html' : path)); if (!file.startsWith(PUB + sep)) return send(res, 404, '');
    let data; try { data = await readFile(file); } catch { return send(res, 404, 'غير موجود', { 'Content-Type': 'text/plain; charset=utf-8' }); }
    if (file.endsWith('index.html')) data = indexHtml(data.toString());
    if (file.endsWith('.webmanifest')) data = manifest(data.toString(), core.settings().platformName);
    send(res, 200, req.method === 'HEAD' ? '' : data, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  } catch (e) { console.error(e); if (!res.headersSent) send(res, 400, ''); }
});
server.listen(PORT, () => console.log(`المنصة تعمل على http://localhost:${server.address().port}`));
