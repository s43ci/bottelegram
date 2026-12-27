// الوصلة بين الجهازين: مباشرة عبر WebRTC، وإن تعذرت فعبر الخادم مشفّرة. ما فوقها لا يعرف أيهما يعمل.
const te = new TextEncoder(), td = new TextDecoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const rid = (n = 8) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const newSecret = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export const goodSecret = s => /^[\w-]{43}$/.test(s || '');
export async function derive(secret) { // الخادم يرى رقم الغرفة فقط، ولا يُستخرج منه المفتاح
  const base = await crypto.subtle.importKey('raw', te.encode(secret), 'HKDF', false, ['deriveBits', 'deriveKey']), o = i => ({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('naqla'), info: te.encode(i) });
  return { room: hex(await crypto.subtle.deriveBits(o('room'), base, 256)), key: await crypto.subtle.deriveKey(o('key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }], SIGNAL = 0, TEXT = 1, BIN = 2;

export class Link { // on: pipe(نوع أو null، الجهاز الآخر)، text، bin، replaced، net(هل الخادم متصل)
  constructor(secret, me, on) { Object.assign(this, { me, on, tries: 0, seq: 0, out: Promise.resolve(), inn: Promise.resolve(), queued: 0, pipe: null, dead: false }); this.ready = derive(secret).then(d => { this.d = d; this.dial(); }); this.wake = () => { if (document.hidden || this.dead) return; if (!this.ws || this.ws.readyState > 1) this.dial(); else this.ping(3000); }; addEventListener('online', this.wake); addEventListener('pageshow', this.wake); document.addEventListener('visibilitychange', this.wake); this.beat = setInterval(() => this.ping(), 12e3); }
  // ——— الخادم
  dial() {
    if (this.dead || !this.d) return; clearTimeout(this.redial); const old = this.ws; if (old) { old.onclose = old.onmessage = null; try { old.close(); } catch { /* مغلق */ } }
    const ws = this.ws = new WebSocket(`${location.origin.replace('http', 'ws')}/api/ws/${this.d.room}?id=${this.me.id}&kind=${this.me.kind}`); ws.binaryType = 'arraybuffer';
    const slow = setTimeout(() => ws.readyState === 0 && this.lost(ws), 1e4);
    ws.onopen = () => { clearTimeout(slow); this.tries = 0; this.on.net(true); }; ws.onclose = () => { clearTimeout(slow); this.lost(ws); };
    ws.onmessage = e => { clearTimeout(this.pong); this.pong = 0; if (e.data === 'pong') return; if (typeof e.data === 'string') { const m = JSON.parse(e.data); if (m.s === 'replaced') { this.stop(); this.on.replaced(); } else if (m.s === 'peer') this.meet(m); } else { const s = this.met; this.inn = this.inn.then(() => this.open(e.data, s)).catch(x => console.warn('frame', x.message)); } };
  }
  lost(ws) { if (ws !== this.ws || this.dead) return; ws.onclose = ws.onmessage = null; try { ws.close(); } catch { /* مغلق */ } this.ws = null; clearTimeout(this.pong); this.pong = 0; this.on.net(false); this.met = null; this.pick(); clearTimeout(this.redial); this.redial = setTimeout(() => this.dial(), Math.min(6000, 400 * 1.7 ** this.tries++)); }
  ping(wait = 8000) { const ws = this.ws; if (ws?.readyState !== 1 || this.pong) return; try { ws.send('ping'); } catch { /* يُكشف بالمهلة */ } this.pong = setTimeout(() => { this.pong = 0; this.lost(ws); }, wait); }
  async open(buf, met) { const u = new Uint8Array(buf), p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(1, 13), additionalData: u.subarray(0, 1) }, this.d.key, u.subarray(13)); if (this.dead) return; if (u[0] === SIGNAL) { const m = JSON.parse(td.decode(p)); if (met && m.n === met.n) await this.signal(m); } else if (u[0] === TEXT) this.on.text(td.decode(p)); else this.on.bin(p); }
  seal(kind, data) { // الترتيب محفوظ: كل إطار ينتظر الذي قبله
    const ws = this.ws, size = data.byteLength; this.queued += size;
    this.out = this.out.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), head = new Uint8Array([kind]), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, this.d.key, data), u = new Uint8Array(13 + c.byteLength); u[0] = kind; u.set(iv, 1); u.set(new Uint8Array(c), 13); if (ws && ws === this.ws && ws.readyState === 1) ws.send(u); }).catch(x => console.warn('seal', x.message)).finally(() => { this.queued -= size; });
  }
  // ——— اللقاء والاتصال المباشر
  meet(m) { this.peer = m.peer || this.peer; clearTimeout(this.again); if (!m.peer) { this.met = null; this.grace = false; return this.pick(); } this.met = m; this.fails = 0; this.grace = false; this.hang(); clearTimeout(this.late); this.late = setTimeout(() => { this.grace = true; this.pick(); }, 5000); if (m.first) this.call(); this.pick(); }
  hang() { const { pc, dc } = this; this.pc = this.dc = null; clearTimeout(this.shaky); clearTimeout(this.slowrtc); if (dc) dc.onopen = dc.onclose = dc.onmessage = dc.onerror = null; if (pc) { pc.onicecandidate = pc.onconnectionstatechange = pc.ondatachannel = null; try { pc.close(); } catch { /* مغلق */ } } }
  tell(m) { if (this.met) this.seal(SIGNAL, te.encode(JSON.stringify({ ...m, n: this.met.n }))); }
  build(a) {
    this.hang(); if (typeof RTCPeerConnection === 'undefined') { this.grace = true; this.pick(); return null; } this.a = a; this.ice = []; const pc = this.pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = e => e.candidate && this.tell({ c: e.candidate.toJSON(), a });
    pc.onconnectionstatechange = () => { const s = pc.connectionState; clearTimeout(this.shaky); if (s === 'failed' || s === 'closed') this.broken(pc); else if (s === 'disconnected') this.shaky = setTimeout(() => this.broken(pc), 4000); };
    this.slowrtc = setTimeout(() => this.dc?.readyState !== 'open' && this.broken(pc), 2e4); return pc;
  }
  wire(dc, pc) { this.dc = dc; dc.binaryType = 'arraybuffer'; dc.bufferedAmountLowThreshold = 1 << 20; const up = () => { if (this.dc !== dc) return; clearTimeout(this.slowrtc); this.fails = 0; this.pick(); }; dc.onopen = up; dc.onclose = () => this.broken(pc); dc.onmessage = e => typeof e.data === 'string' ? this.on.text(e.data) : this.on.bin(e.data); if (dc.readyState === 'open') up(); }
  async call() { const met = this.met; try { const pc = this.build((this.a || 0) + 1); if (!pc) return; const a = this.a; this.wire(pc.createDataChannel('d'), pc); await pc.setLocalDescription(await pc.createOffer()); if (this.pc === pc) this.tell({ o: pc.localDescription.sdp, a }); } catch (x) { console.warn('call', x.message); if (this.met === met) this.broken(this.pc); } }
  async signal(m) {
    try {
      if (m.again) { if (this.met.first) this.call(); return; }
      if (m.o) { const pc = this.build(m.a); if (!pc) return; pc.ondatachannel = e => this.wire(e.channel, pc); await pc.setRemoteDescription({ type: 'offer', sdp: m.o }); await pc.setLocalDescription(await pc.createAnswer()); if (this.pc === pc) { this.tell({ r: pc.localDescription.sdp, a: m.a }); this.flush(pc); } return; }
      const pc = this.pc; if (!pc || m.a !== this.a) return;
      if (m.r) { await pc.setRemoteDescription({ type: 'answer', sdp: m.r }); this.flush(pc); } else if (m.c) { if (pc.remoteDescription) await pc.addIceCandidate(m.c).catch(() => {}); else this.ice.push(m.c); }
    } catch (x) { console.warn('signal', x.message); this.broken(this.pc); }
  }
  flush(pc) { for (const c of this.ice.splice(0)) pc.addIceCandidate(c).catch(() => {}); }
  broken(pc) { if (pc !== this.pc) return; this.hang(); this.grace = true; this.pick(); if (!this.met || typeof RTCPeerConnection === 'undefined') return; clearTimeout(this.again); this.again = setTimeout(() => { if (!this.met || this.dc?.readyState === 'open') return; if (this.met.first) this.call(); else this.tell({ again: 1 }); }, [1000, 1e4, 3e4, 6e4][Math.min(3, this.fails++)]); }
  // ——— الواجهة لما فوقها
  pick() { const p = this.dc?.readyState === 'open' ? 'direct' : this.met && this.grace ? 'relay' : null, key = p && p + (p === 'direct' ? this.a : '') + (this.met?.n || ''); if (p === this.pipe && (p === null || key === this.key || p === 'direct' && this.key?.startsWith('direct' + this.a))) return; this.pipe = p; this.key = key; this.seq++; this.on.pipe(p, this.peer); }
  get chunk() { return this.pipe === 'direct' ? Math.min(this.pc?.sctp?.maxMessageSize || 65536, 262144) - 16 : 262144; }
  get busy() { return this.pipe === 'direct' ? this.dc.bufferedAmount > 4 << 20 : this.queued + (this.ws?.bufferedAmount || 0) > 2 << 20; }
  room() { const d = this.dc; return new Promise(r => { const t = setTimeout(r, this.pipe === 'direct' ? 60 : 15); if (this.pipe === 'direct') d.onbufferedamountlow = () => { clearTimeout(t); r(); }; }); }
  text(o) { const s = JSON.stringify(o); try { if (this.pipe === 'direct') this.dc.send(s); else if (this.pipe) this.seal(TEXT, te.encode(s)); } catch (x) { console.warn('send', x.message); this.broken(this.pc); } }
  bin(u) { try { if (this.pipe === 'direct') this.dc.send(u); else if (this.pipe) this.seal(BIN, u); } catch (x) { console.warn('send', x.message); this.broken(this.pc); } }
  reset() { if (this.pipe === 'direct') this.broken(this.pc); else if (this.ws) this.lost(this.ws); }
  stop() { this.dead = true; clearInterval(this.beat); for (const k of ['redial', 'pong', 'late', 'again']) clearTimeout(this[k]); removeEventListener('online', this.wake); removeEventListener('pageshow', this.wake); document.removeEventListener('visibilitychange', this.wake); this.hang(); if (this.ws) { this.ws.onclose = this.ws.onmessage = null; try { this.ws.close(); } catch { /* مغلق */ } } this.ws = this.met = null; if (this.pipe) { this.pipe = null; this.on.pipe(null, this.peer); } }
}
