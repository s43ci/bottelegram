// النقل: المستقبل يقول من أي بايت يبدأ، والمرسل يكمل منه. لذلك لا يضيع شيء مهما انقطعت الوصلة.
import { rid } from './link.js';
const WINDOW = 8 << 20, READ = 2 << 20, PART = 8000, ACTIVE = 3, HEAD = 16;
// اسم من الجهاز الآخر: بلا مسارات ولا محارف تخفي الامتداد
const tidy = n => { const s = String(n || '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\\/:*?"<>|]/g, '-').replace(/^[.\s-]+/, ''); if (s.length <= 180) return s || 'ملف'; const e = s.slice(-20).match(/\.\w{1,8}$/)?.[0] || ''; return s.slice(0, 180 - e.length) + e; };
const over = o => ['done', 'fail', 'cancel', 'lost'].includes(o.state);
export function pack(id, at, data) { const u = new Uint8Array(HEAD + data.length), v = new DataView(u.buffer); for (let i = 0; i < 8; i++) u[i] = parseInt(id.substr(i * 2, 2), 16); v.setFloat64(8, at); u.set(data, HEAD); return u; }
export function unpack(buf) { const v = new DataView(buf); let id = ''; for (let i = 0; i < 8; i++) id += v.getUint8(i).toString(16).padStart(2, '0'); return { id, at: v.getFloat64(8), len: buf.byteLength - HEAD }; }

export class Xfer { // link: text/bin/busy/room/chunk/pipe/reset، disk: دوال disk.js، on: change(item)، message(id, text)، space(size)
  constructor(disk, on) { Object.assign(this, { disk, on, out: new Map(), inn: new Map(), msgs: new Map(), parts: new Map(), seen: new Set(), byes: new Set(), waits: [], last: Date.now() }); this.watch = setInterval(() => this.check(), 4000); }
  restore(items) { for (const it of items) { if (it.kind === 'msg') { if (it.dir === 'in') this.seen.add(it.id); else if (it.state === 'wait') this.msgs.set(it.id, it); } else if (it.dir === 'in') { if (it.state === 'get') it.state = 'pause'; this.inn.set(it.id, it); } else if (!over(it)) { it.state = 'lost'; this.on.change(it); } } }
  get busy() { return [...this.out.values(), ...this.inn.values()].some(o => o.state === 'send' || o.state === 'get'); }
  tell(o) { if (this.link?.pipe) this.link.text(o); }
  // ——— إرسال
  message(text) { const it = { id: rid(), dir: 'out', kind: 'msg', text, at: Date.now(), state: 'wait' }; this.msgs.set(it.id, it); this.on.change(it); this.post(it); return it; }
  post(it) { if (!this.link?.pipe) return; const n = Math.max(1, Math.ceil(it.text.length / PART)); for (let i = 0; i < n; i++) this.tell({ t: 'm', id: it.id, i, n, at: it.at, x: it.text.slice(i * PART, (i + 1) * PART) }); }
  send(file, old) { const it = old || { id: rid(), dir: 'out', kind: 'file', name: file.name || 'ملف', size: file.size, type: file.type || '', mod: file.lastModified, at: Date.now() }; Object.assign(it, { state: 'wait', n: 0, why: '' }); this.byes.delete(it.id); this.out.set(it.id, Object.defineProperty(it, 'x', { value: { file, gen: 0, pos: 0, offered: 0, miss: 0 }, enumerable: false, configurable: true, writable: true })); this.on.change(it); this.feed(); return it; }
  feed() { if (!this.link?.pipe) return; let k = 0; for (const o of this.out.values()) { if (over(o)) continue; if (!o.x.offered) this.offer(o); if (++k >= ACTIVE) break; } }
  offer(o) { o.x.offered = Date.now(); this.tell({ t: 'offer', id: o.id, name: o.name, size: o.size, type: o.type, at: o.at }); }
  flying() { let n = 0; for (const o of this.out.values()) if (o.state === 'send') n += Math.max(0, o.x.pos - o.n); return n; }
  nudge() { for (const f of this.waits.splice(0)) f(); }
  async pump(o) {
    const g = ++o.x.gen, link = this.link, seq = link.seq, live = () => o.x.gen === g && this.link === link && link.pipe && link.seq === seq && o.state === 'send';
    while (o.x.pos < o.size && live()) {
      let buf; const at = o.x.pos; try { buf = new Uint8Array(await o.x.file.slice(at, Math.min(o.size, at + READ)).arrayBuffer()); if (!buf.length) throw Error('empty'); o.x.miss = 0; }
      catch (e) { if (!live()) return; if (++o.x.miss < 4) { await new Promise(r => setTimeout(r, 400 * o.x.miss)); continue; } console.warn('read', e.message); this.end(o, 'fail', 'read'); this.tell({ t: 'cancel', id: o.id }); return; }
      for (let i = 0; i < buf.length;) {
        while (live() && link.busy) await link.room();
        while (live() && this.flying() >= WINDOW) await new Promise(r => { const t = setTimeout(r, 500); this.waits.push(() => { clearTimeout(t); r(); }); });
        if (!live()) return; const part = buf.subarray(i, i + link.chunk); link.bin(pack(o.id, at + i, part)); i += part.length; if (o.x.gen === g) o.x.pos = at + i;
      }
    }
  }
  end(o, state, why = '') { if (over(o) && o.state !== 'lost') return; o.state = state; o.why = why; o.x && (o.x.gen++, o.x.file = state === 'fail' ? o.x.file : null); this.on.change(o); this.nudge(); this.feed(); }
  // ——— أوامر المستخدم
  cancel(it) { this.byes.add(it.id); this.tell({ t: 'cancel', id: it.id }); if (it.dir === 'out') { if (it.state === 'lost') it.state = 'wait'; this.end(it, 'cancel'); } else this.drop(it, 'cancel'); }
  retry(it) { if (it.x?.file) this.send(it.x.file, it); }
  drop(it, state, why = '') { it.state = state; it.why = why; it.open = false; this.disk.del({ id: it.id }).catch(() => {}); this.on.change(it); }
  // ——— استقبال
  pipe(link) { this.link = link; this.last = Date.now(); for (const o of this.out.values()) if (!over(o)) { o.x.gen++; o.x.offered = 0; if (o.state === 'send') { o.state = 'wait'; this.on.change(o); } } this.nudge(); if (!link.pipe) { for (const i of this.inn.values()) if (i.state === 'get') { i.state = 'pause'; this.on.change(i); } return; } this.tell({ t: 'hi' }); for (const id of this.byes) this.tell({ t: 'cancel', id }); for (const m of this.msgs.values()) this.post(m); this.feed(); }
  text(s) {
    let m; try { m = JSON.parse(s); } catch { return; } if (!m || typeof m.id !== 'string' && m.t !== 'hi') return; const o = this.out.get(m.id), i = this.inn.get(m.id); if (m.t !== 'hi' && !/^[0-9a-f]{16}$/.test(m.id)) return;
    switch (m.t) {
      case 'm': return this.gotPart(m);
      case 'mk': { const it = this.msgs.get(m.id); if (it) { this.msgs.delete(m.id); it.state = 'done'; this.on.change(it); } return; }
      case 'offer': return void this.accept(m);
      case 'want': if (!o || over(o)) { if (!o) this.tell({ t: 'cancel', id: m.id }); return; } o.state = 'send'; o.x.pos = o.n = Math.min(o.size, Math.max(0, +m.at || 0)); this.last = Date.now(); this.on.change(o); return void this.pump(o);
      case 'ack': if (o && o.state === 'send' && m.n >= o.n) { o.n = Math.min(m.n, o.size); this.last = Date.now(); this.nudge(); this.on.change(o); } return;
      case 'done': if (o && !over(o)) { o.n = o.size; this.end(o, 'done'); } return;
      case 'cancel': if (o) { if (!over(o)) this.end(o, 'cancel'); } else if (i && !over(i)) this.drop(i, 'cancel'); this.byes.delete(m.id); return;
      case 'fail': if (o && !over(o)) this.end(o, 'fail', String(m.why)); return;
    }
  }
  gotPart(m) { if (this.seen.has(m.id)) return this.tell({ t: 'mk', id: m.id }); if (typeof m.x !== 'string' || !(m.n > 0 && m.n < 5000 && m.i >= 0 && m.i < m.n)) return; let p = this.parts.get(m.id); if (!p) this.parts.set(m.id, p = []); p[m.i] = m.x; for (let k = 0; k < m.n; k++) if (p[k] === undefined) return; this.parts.delete(m.id); this.seen.add(m.id); this.on.change({ id: m.id, dir: 'in', kind: 'msg', text: p.join(''), at: Date.now(), state: 'done' }); this.tell({ t: 'mk', id: m.id }); }
  async accept(m) {
    let it = this.inn.get(m.id); if (this.byes.has(m.id) || it?.state === 'cancel') return this.tell({ t: 'cancel', id: m.id }); if (it?.state === 'done') return this.tell({ t: 'done', id: m.id });
    if (!Number.isSafeInteger(m.size) || m.size < 0) return; if (it && it.size !== m.size) return this.tell({ t: 'fail', id: m.id, why: 'changed' });
    if (!it) { it = { id: m.id, dir: 'in', kind: 'file', name: tidy(m.name), size: m.size, type: String(m.type || '').slice(0, 100), at: Date.now(), n: 0, state: 'pause' }; this.inn.set(it.id, it); }
    if (it.opening) return; it.opening = true;
    try { const r = await this.disk.open({ id: it.id, size: it.size }); it.n = it.got = r.have; it.open = true; if (it.state === 'cancel') return; const free = await this.on.space?.(); if (!r.mem && free !== undefined && free < it.size - r.have) throw Object.assign(Error('space'), { name: 'QuotaExceededError' }); it.state = 'get'; it.why = ''; this.on.change(it); if (r.have >= it.size) await this.finish(it); else this.want(it); }
    catch (e) { this.stuck(it, e); } finally { it.opening = false; }
  }
  want(it) { it.asked = Date.now(); this.tell({ t: 'want', id: it.id, at: it.got }); }
  stuck(it, e) { console.warn('disk', e.name, e.message); if (over(it)) return; const why = e.name === 'QuotaExceededError' ? 'space' : e.name === 'Private' ? 'private' : 'disk'; this.tell({ t: 'fail', id: it.id, why }); this.drop(it, 'fail', why); }
  bin(buf) {
    if (buf.byteLength < HEAD) return; const { id, at, len } = unpack(buf), it = this.inn.get(id); if (!it || it.state !== 'get' || !it.open) return; if (at > it.got) { const t = Date.now(); if (t - (it.gap || 0) > 400) { it.gap = t; this.want(it); } return; } if (at + len <= it.got || at + len > it.size) return;
    const from = it.got; it.got = at + len; it.asked = Date.now(); this.disk.write({ id, at: from, buf, skip: HEAD + from - at }).then(r => { if (it.state !== 'get') return; it.n = r.n; if (it.n >= it.size) return this.finish(it); if (it.n - (it.told || 0) >= 262144 || it.n < it.told) { it.told = it.n; this.tell({ t: 'ack', id, n: it.n }); } this.on.change(it); }).catch(e => this.stuck(it, e));
  }
  async finish(it) { if (it.finishing) return; it.finishing = true; try { this.tell({ t: 'ack', id: it.id, n: it.size }); const { file } = await this.disk.file({ id: it.id }); if (file.size !== it.size) throw Error('size'); if (it.state === 'cancel') return; it.state = 'done'; it.n = it.size; it.open = false; Object.defineProperty(it, 'file', { value: file, enumerable: false, configurable: true, writable: true }); this.on.change(it, true); this.tell({ t: 'done', id: it.id }); } catch (e) { this.stuck(it, e); } finally { it.finishing = false; } }
  check() { // يفك أي تعليق بدل أن ينتظر المستخدم
    if (!this.link?.pipe) return; const t = Date.now(); this.feed(); for (const o of this.out.values()) if (o.state === 'wait' && o.x.offered && t - o.x.offered > 1e4) this.offer(o);
    for (const i of this.inn.values()) if (i.state === 'get' && i.open && i.got < i.size && t - i.asked > 6000) this.want(i); // سكت المرسل: نطلب ما بقي
    for (const m of this.msgs.values()) if (t - (m.asked || m.at) > 8000) { Object.defineProperty(m, 'asked', { value: t, enumerable: false, configurable: true, writable: true }); this.post(m); }
    if (this.flying() > 0 && t - this.last > 2e4) { this.last = t; this.link.reset(); } else if (!this.flying()) this.last = t;
  }
}
