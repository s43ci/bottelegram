// «نقلة»: الخادم يعرّف الجهازين على بعضهما فقط. لا يحفظ ملفًا ولا رسالة، وما يمر منه عند تعذر الاتصال المباشر مشفّر بمفتاح لا يعرفه.
import { DurableObject } from 'cloudflare:workers';
const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const ROOM = /^[0-9a-f]{64}$/, ID = /^[0-9a-f]{16}$/, KINDS = ['iphone', 'ipad', 'android', 'windows', 'mac', 'linux'];

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.headers.get('Origin') !== url.origin) return json({ error: 'origin' }, 403); // موقع آخر لا يستعمل خادمك
    if (p.startsWith('/api/ws/')) {
      const room = p.slice(8); if (!ROOM.test(room) || req.headers.get('Upgrade') !== 'websocket') return json({ error: 'bad' }, 400);
      return env.ROOM.get(env.ROOM.idFromName(room)).fetch(req);
    }
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    if (!(await env.CODE_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'x' })).success) return json({ error: 'slow' }, 429);
    const b = await req.text().then(t => t.length < 500 ? JSON.parse(t) : null).catch(() => null), codes = env.CODES.get(env.CODES.idFromName('codes'));
    if (p === '/api/code' && /^[\w-]{43}$/.test(b?.secret)) return json(await codes.make(b.secret));
    if (p === '/api/claim' && /^\d{6}$/.test(b?.code)) { const r = await codes.claim(b.code); return json(r, r.secret ? 200 : r.error === 'slow' ? 429 : 404); }
    return json({ error: 'bad' }, 400);
  },
};

export class Room extends DurableObject { // غرفة لجهازين
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  live(not) { return this.ctx.getWebSockets().filter(w => w !== not && w.readyState === 1 && !w.deserializeAttachment()?.out); }
  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id'), kind = q.get('kind'); if (!ID.test(id) || !KINDS.includes(kind)) return json({ error: 'bad' }, 400);
    const phone = k => ['iphone', 'ipad', 'android'].includes(k), others = this.live();
    let old = others.filter(w => w.deserializeAttachment().id === id); const rest = others.filter(w => !old.includes(w));
    if (rest.length > 1) old = [...old, rest.find(w => phone(w.deserializeAttachment().kind) === phone(kind)) || rest[0]]; // الأحدث يحل محل جهاز من نوعه
    for (const w of old) { w.serializeAttachment({ ...w.deserializeAttachment(), out: true }); try { w.send('{"s":"replaced"}'); w.close(4001, 'replaced'); } catch { /* أُغلق */ } }
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server); server.serializeAttachment({ id, kind }); this.meet();
    return new Response(null, { status: 101, webSocket: client });
  }
  meet(not) { // كل لقاء له رقم، حتى تُهمل رسائل اللقاء السابق
    const l = this.live(not), n = crypto.randomUUID().slice(0, 8);
    l.forEach((w, i) => { const o = l.length === 2 ? l[1 - i].deserializeAttachment() : null; try { w.send(JSON.stringify({ s: 'peer', n, first: i === 0, peer: o && { id: o.id, kind: o.kind } })); } catch { /* أُغلق */ } });
  }
  webSocketMessage(ws, m) { if (typeof m === 'string' || ws.deserializeAttachment()?.out) return; for (const w of this.live(ws)) try { w.send(m); } catch { /* أُغلق */ } }
  webSocketClose(ws, code) { const out = ws.deserializeAttachment()?.out; try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* مغلق */ } if (!out) this.meet(ws); }
  webSocketError(ws) { if (!ws.deserializeAttachment()?.out) this.meet(ws); }
}

export class Codes extends DurableObject { // رموز الربط: ستة أرقام، تعيش خمس دقائق وتُستعمل مرة
  live = new Map(); wrong = [];
  sweep() { const t = Date.now(); for (const [c, v] of this.live) if (v.exp < t) this.live.delete(c); this.wrong = this.wrong.filter(x => x > t - 3e5); }
  make(secret) {
    this.sweep(); for (const [c, v] of this.live) if (v.secret === secret) this.live.delete(c); if (this.live.size > 200) return { error: 'slow' };
    let code; do code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'); while (this.live.has(code));
    this.live.set(code, { secret, exp: Date.now() + 3e5 }); return { code, ttl: 300 };
  }
  claim(code) { this.sweep(); if (this.wrong.length > 60) return { error: 'slow' }; const v = this.live.get(code); if (!v) { this.wrong.push(Date.now()); return { error: 'code' }; } this.live.delete(code); return { secret: v.secret }; }
}
