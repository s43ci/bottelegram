// نسخة Cloudflare Workers: الملفات من Static Assets، والبيانات كلها في Durable Object واحد (SQLite).
import { DurableObject } from 'cloudflare:workers';
import { createCore } from './public/js/core.js';
import { connect } from 'cloudflare:sockets';
import { makeMailCheck, makeMailer } from './mail.mjs';
import { makePush } from './push.mjs';
import { secure } from './secure.mjs';
import { HEAD, SCHEMA, foreign, indexHtml, manifest, sid, setSid } from './web.mjs';

const json = (code, o, h) => new Response(JSON.stringify(o), { status: code, headers: { ...HEAD, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
const MIN = 60e3;
// عنوان الزائر. في IPv6 يملك البيت الواحد ملايين العناوين، فنعدّها عنوانًا واحدًا
const net = req => { const ip = req.headers.get('cf-connecting-ip') || ''; if (!ip.includes(':') || ip.includes('.')) return ip; const [a, b = ''] = ip.split('::'), h = a.split(':').filter(Boolean), t = b.split(':').filter(Boolean); return [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t].slice(0, 4).join(':'); };
async function gate(req, env) { // يُرفض السيئ هنا قبل أن يصل إلى قاعدة البيانات
  if (req.method !== 'POST' || !(req.headers.get('content-type') || '').startsWith('application/json')) return json(405, { error: 'طلب غير صالح' });
  if (foreign(k => req.headers.get(k), new URL(req.url).host)) return json(403, { error: 'طلب من موقع آخر' });
  if (env.API_LIMIT && !(await env.API_LIMIT.limit({ key: net(req) })).success) return json(429, { error: 'طلبات كثيرة. انتظر دقيقة ثم حاول' });
  const parts = []; let size = 0; for await (const c of req.body || []) { if ((size += c.length) > 6e4) return json(413, { error: 'الطلب كبير جدًا' }); parts.push(c); }
  return new Request(req.url, { method: 'POST', headers: req.headers, body: Buffer.concat(parts) });
}

export class Platform extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); const sql = ctx.storage.sql, q = (s, ...a) => sql.exec(s, ...a).toArray(); q(SCHEMA);
    const db = this.db = {
      get: (c, i) => { const r = q('SELECT json FROM docs WHERE coll=? AND id=?', c, i)[0]; return r ? JSON.parse(r.json) : null; }, put: (c, i, v) => { q('INSERT INTO docs VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET json=excluded.json', c, i, JSON.stringify(v)); }, del: (c, i) => { q('DELETE FROM docs WHERE coll=? AND id=?', c, i); },
      all: c => q('SELECT json FROM docs WHERE coll=?', c).map(r => JSON.parse(r.json)), allEntries: c => q('SELECT id,json FROM docs WHERE coll=?', c).map(r => [r.id, JSON.parse(r.json)]),
    };
    this.site = env.PUBLIC_URL || db.get('kv', 'site') || '';
    const dial = (hostname, port) => { const s = connect({ hostname, port: +port }, { secureTransport: env.MAIL_TEST_PORT ? 'off' : 'on' }), w = s.writable.getWriter(), r = s.readable.getReader(), enc = new TextEncoder(), dec = new TextDecoder(); s.closed.catch(() => {}); return { write: x => w.write(enc.encode(x)), read: async () => { const { value, done } = await r.read(); return done ? null : dec.decode(value, { stream: true }); }, close: () => s.close() }; };
    const mail = makeMailer(dial, ...(env.MAIL_TEST_PORT ? ['127.0.0.1', env.MAIL_TEST_PORT] : [])), mailCheck = makeMailCheck(async () => (await env.ASSETS.fetch('https://x/data/mail-block.txt')).text(), (u, o) => fetch(u, o));
    this.core = createCore(db, { ...secure(), mail, mailCheck, push: makePush(db, () => this.site || 'https://example.com', env.PUSH_TEST_HOST) });
    ctx.blockConcurrencyWhile(async () => {
      this.ready = db.all('users').some(u => u.role === 'admin');
      if (!this.ready && env.ADMIN_PASSWORD) { const u = await this.core.newUser('المدير', (env.ADMIN_USER || 'admin').toLowerCase(), env.ADMIN_PASSWORD, 'admin'); if (env.ADMIN_TEMP) db.put('users', u.id, { ...u, mustChange: true }); this.ready = true; }
      if (await ctx.storage.getAlarm() === null) await ctx.storage.setAlarm(Date.now() + MIN);
    }).catch(e => { this.fault = e.public ? e.message : ''; console.error(e); });
  }
  // كل دقيقة: التذكير اليومي وإعادة إرسال الإشعارات المتعثرة
  async alarm() {
    try { await this.core.tick(); if (new Date().getUTCMinutes() % 30 === 0) this.core.sweep(); } catch (e) { console.error('الإشعارات:', e.message); }
    await this.wake();
  }
  // المنبه بعد دقيقة، أو أقرب إذا كان إشعار ينتظر إعادة المحاولة
  async wake() { const t = Math.max(Date.now() + 1000, Math.min(Date.now() + MIN, this.core.nextPush())), was = await this.ctx.storage.getAlarm(); if (was === null || was > t + 2000) await this.ctx.storage.setAlarm(t); }
  title() { return this.core.settings().platformName; }
  async fetch(req) {
    const url = new URL(req.url), https = url.protocol === 'https:';
    if (!this.site && https) { this.site = url.origin; this.db.put('kv', 'site', this.site); }
    if (!this.ready) return json(503, { error: 'المنصة تحتاج كلمة مرور المدير. أضف ADMIN_PASSWORD (10 أحرف على الأقل) من Settings ثم Variables and Secrets' });
    const text = await req.text();
    let b; try { b = JSON.parse(text); } catch { return json(400, { error: 'طلب غير صالح' }); }
    try {
      const out = await this.core.call(String(b?.action), b?.payload || {}, sid(req.headers.get('cookie'), https), net(req));
      this.ctx.waitUntil(this.core.flush().then(() => this.wake()).catch(e => console.error(e)));
      if (out?.token) { const { token, ...rest } = out; return json(200, rest, setSid(token, 2592000, https)); }
      return json(200, out, b.action === 'auth.logout' || b.action === 'me.delete' ? setSid('', 0, https) : {});
    } catch (e) { if (!e.public) console.error(e); return json(e.public ? e.code : 500, { error: e.public ? e.message : 'حدث خطأ في الخادم' }); }
  }
}

export default {
  async fetch(req, env) {
    const { pathname: path } = new URL(req.url), stub = () => env.PLATFORM.get(env.PLATFORM.idFromName('main'), { locationHint: 'me' });
    if (path === '/healthz') return new Response('ok');
    if (path === '/api') { const r = await gate(req, env); return r instanceof Response ? r : stub().fetch(r); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('', { status: 405, headers: HEAD });
    const r = await env.ASSETS.fetch(new Request(new URL(path === '/index.html' ? '/' : path, req.url))), page = path === '/' || path === '/index.html', man = path === '/manifest.webmanifest';
    if (!r.ok || (!page && !man)) return r;
    const body = page ? indexHtml(await r.text()) : manifest(await r.text(), await stub().title());
    return new Response(body, { headers: { ...HEAD, 'Content-Type': page ? 'text/html; charset=utf-8' : 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' } });
  },
};
