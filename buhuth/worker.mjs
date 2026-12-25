// خادم «بحوثي»: الملفات من Static Assets، والبيانات في Durable Object واحد (SQLite)
import { DurableObject } from 'cloudflare:workers';
import { randomBytes, scrypt as _s, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { clean, cleanSide } from './public/core.js';
const scrypt = promisify(_s), DAY = 864e5, KEEP = 90 * DAY, WAIT = 15 * 60e3;
const json = (code, o, h) => new Response(JSON.stringify(o), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...h } });
const err = (code, m) => Object.assign(new Error(m), { code, public: true });
const sha = t => createHash('sha256').update(t).digest('hex');
const hash = async p => { const s = randomBytes(16); return s.toString('hex') + ':' + Buffer.from(await scrypt(p, s, 64)).toString('hex'); };
const verify = async (p, h) => { const [s, k] = h.split(':'); return timingSafeEqual(Buffer.from(await scrypt(p, Buffer.from(s, 'hex'), 64)), Buffer.from(k, 'hex')); };
const strong = p => { if (typeof p !== 'string' || p.length < 8 || p.length > 200) throw err(400, 'كلمة المرور 8 أحرف على الأقل'); return p; };
const net = req => { const ip = req.headers.get('cf-connecting-ip') || ''; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };
const cookie = (v, age, https) => ({ 'Set-Cookie': `${https ? '__Host-' : ''}sid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${https ? '; Secure' : ''}` });
const OPEN = new Set(['state', 'setup', 'login']);

export class Book extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.fails = new Map();
    this.q = (s, ...a) => ctx.storage.sql.exec(s, ...a).toArray();
    this.q('CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL)'); this.q('CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, until INTEGER NOT NULL)');
    this.q('CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, rev INTEGER NOT NULL, json TEXT NOT NULL)'); this.q('CREATE TABLE IF NOT EXISTS side(id TEXT PRIMARY KEY, rev INTEGER NOT NULL, json TEXT NOT NULL)');
  }
  pass() { return this.q("SELECT v FROM kv WHERE k='pass'")[0]?.v; }
  setPass(h) { this.q("INSERT INTO kv VALUES('pass',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", h); }
  open() { const t = randomBytes(32).toString('base64url'); this.q('DELETE FROM sessions WHERE until<?', Date.now()); this.q('INSERT INTO sessions VALUES(?,?)', sha(t), Date.now() + KEEP); return t; }
  async check(p, ip) { // خمس محاولات خاطئة ثم انتظار ربع ساعة
    const now = Date.now(); if (this.fails.size > 5000) this.fails.clear(); let f = this.fails.get(ip); if (!f || now > f.until) this.fails.set(ip, f = { n: 0, until: now + WAIT });
    if (f.n >= 5) throw err(429, 'محاولات كثيرة. انتظر ربع ساعة ثم حاول'); f.n++;
    if (typeof p !== 'string' || p.length > 200 || !await verify(p, this.pass())) throw err(401, 'كلمة المرور غير صحيحة'); this.fails.delete(ip);
  }
  all(t) { return this.q(`SELECT rev,json FROM ${t}`).map(r => ({ ...JSON.parse(r.json), rev: r.rev })); }
  async act(a, d, sid, ip) {
    const T = d.side ? 'side' : 'projects';
    const s = sid && sha(sid), inside = !!s && !!this.q('SELECT 1 FROM sessions WHERE id=? AND until>?', s, Date.now()).length;
    if (!OPEN.has(a) && !inside) throw err(401, 'سجّل الدخول أولًا');
    switch (a) {
      case 'state': return { ready: !!this.pass(), inside, ...inside && { projects: this.all('projects'), side: this.all('side') } };
      case 'setup': { const h = await hash(strong(d.password)); if (this.pass()) throw err(409, 'التطبيق له كلمة مرور. سجّل الدخول'); this.setPass(h); return { token: this.open() }; }
      case 'login': if (!this.pass()) throw err(409, 'أنشئ كلمة المرور أولًا'); await this.check(d.password, ip); return { token: this.open() };
      case 'logout': this.q('DELETE FROM sessions WHERE id=?', s); return { token: '' };
      case 'password': { strong(d.password); await this.check(d.old, ip); this.setPass(await hash(d.password)); this.q('DELETE FROM sessions'); return { token: this.open() }; }
      case 'save': {
        const p = d.side ? cleanSide(d.project) : clean(d.project), old = this.q(`SELECT rev FROM ${T} WHERE id=?`, p.id)[0], rev = old?.rev || 0;
        if (rev !== d.rev) throw err(409, 'تغيّر من جهاز آخر'); if (!old && this.q(`SELECT count(*) n FROM ${T}`)[0].n >= 5000) throw err(400, 'وصلت إلى الحد الأعلى');
        this.q(`INSERT INTO ${T} VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET rev=excluded.rev, json=excluded.json`, p.id, rev + 1, JSON.stringify(p)); return { rev: rev + 1 };
      }
      case 'remove': this.q(`DELETE FROM ${T} WHERE id=?`, String(d.id)); return {};
    }
    throw err(404, 'طلب غير معروف');
  }
  async fetch(req) {
    const https = new URL(req.url).protocol === 'https:', sid = (https ? /(?:^|;\s*)__Host-sid=([\w-]+)/ : /(?:^|;\s*)sid=([\w-]+)/).exec(req.headers.get('cookie') || '')?.[1];
    try {
      let b; try { b = JSON.parse(await req.text()); } catch { throw err(400, 'طلب غير صالح'); }
      const { token, ...out } = await this.act(String(b?.action), b?.data || {}, sid, net(req));
      return json(200, out, token === undefined ? {} : cookie(token, token ? KEEP / 1000 : 0, https));
    } catch (e) { if (!e.public) console.error(e); return json(e.public ? e.code : 500, { error: e.public ? e.message : 'حدث خطأ في الخادم' }); }
  }
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url); if (url.pathname !== '/api') return env.ASSETS.fetch(req);
    if (req.method !== 'POST' || !(req.headers.get('content-type') || '').startsWith('application/json')) return json(405, { error: 'طلب غير صالح' });
    const o = req.headers.get('origin'), f = req.headers.get('sec-fetch-site'); if ((f && f !== 'same-origin') || (o && o !== url.origin)) return json(403, { error: 'طلب من موقع آخر' });
    if (!(await env.API_LIMIT.limit({ key: net(req) })).success) return json(429, { error: 'طلبات كثيرة. انتظر دقيقة ثم حاول' });
    const parts = []; let n = 0; for await (const c of req.body || []) { if ((n += c.length) > 1e6) return json(413, { error: 'البيانات كبيرة جدًا' }); parts.push(c); }
    return env.BOOK.get(env.BOOK.idFromName('main'), { locationHint: 'me' }).fetch(new Request(req.url, { method: 'POST', headers: req.headers, body: Buffer.concat(parts) }));
  },
};
