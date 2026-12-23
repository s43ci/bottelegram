// الاتصال بالنواة: عبر الخادم، أو داخل المتصفح في النسخة التجريبية
import { createCore } from './core.js';
import { seed } from './demo.js';
export const DEMO = document.querySelector('meta[name=mode]').content === 'demo';

const mem = new Map();
export const store = {
  get(k) { try { const v = localStorage.getItem(k); return v === null ? (mem.get(k) ?? null) : v; } catch { return mem.get(k) ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); mem.delete(k); return true; } catch { mem.set(k, v); return false; } },
  del(k) { mem.delete(k); try { localStorage.removeItem(k); } catch { /* الذاكرة تكفي */ } },
};
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
let core, token = store.get('demo:token');
async function demoCore() {
  const K = 'demo:db:v2'; let d; try { d = JSON.parse(store.get(K)); } catch { d = null; }
  const fresh = !d; d ||= {};
  let t; const flush = () => { clearTimeout(t); t = 0; store.set(K, JSON.stringify(d)); }, save = () => { t ||= setTimeout(flush, 60); };
  addEventListener('pagehide', () => t && flush());
  const c = n => d[n] ||= {}, cp = v => v == null ? null : structuredClone(v);
  const db = { get: (n, i) => Object.hasOwn(c(n), i) ? cp(c(n)[i]) : null, put: (n, i, v) => { c(n)[i] = cp(v); save(); }, del: (n, i) => { delete c(n)[i]; save(); }, all: n => Object.values(c(n)).map(cp), allEntries: n => Object.entries(c(n)).map(([k, v]) => [k, cp(v)]) };
  const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n))), dig = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const env = { id: () => rnd(8), token: () => rnd(24), digest: dig, code: () => rnd(5).toUpperCase(), hash: async p => { const s = rnd(8); return s + ':' + await dig(s + p); }, verify: async (p, h) => { if (!h) return false; const [s, k] = h.split(':'); return await dig(s + p) === k; } };
  const k = createCore(db, env); if (fresh) { await seed(db, k, store); flush(); } return k;
}
export async function call(action, payload = {}) {
  if (DEMO) {
    const out = await (await (core ||= demoCore())).call(action, payload, token);
    if (out?.token) { token = out.token; store.set('demo:token', token); }
    if (action === 'auth.logout' || action === 'me.delete') { token = null; store.del('demo:token'); }
    return structuredClone(out);
  }
  let r; try { r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload }) }); } catch { throw Object.assign(new Error('لا يوجد اتصال بالخادم. تحقق من الإنترنت ثم حاول'), { code: 0 }); }
  const o = await r.json().catch(() => ({ error: 'رد غير مفهوم من الخادم' })); if (!r.ok) throw Object.assign(new Error(o.error), { code: r.status }); return o;
}
export function resetDemo() { ['demo:db:v2', 'demo:token'].forEach(store.del); try { Object.keys(localStorage).filter(k => k.startsWith('pv:')).forEach(k => localStorage.removeItem(k)); } catch { /* لا شيء */ } location.hash = ''; location.reload(); }

export async function saveFile(name, blob) {
  if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) throw new Error('التنزيل غير متاح في هذا العرض'); return d.save({ filename: name, data: blob }); }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 30000);
}
