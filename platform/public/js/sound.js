// موسيقى خفيفة وصوت مرشد لتمارين التنفس والاسترخاء. لا يعمل شيء قبل أن يضغط المراجع «ابدأ».
import { store } from './api.js';
import { html, icon, $ } from './ui.js';
import { LINES } from './lines.js';
const LEVEL = .5; // المستوى العام: ناصٍ عمدًا
const TUNE = 1.4; // الموسيقى أعلى بقليل من ملفها، والصوت كما هو
const LOOP = [1, 73], files = new Map(); // المقطع أطول من دورته بثلاث ثوانٍ حتى لا يُسمع القطع
let ctx, music, voice, bed, said, run = 0, turn = 0, lock;
export const wants = k => store.get('snd:' + k) !== '0';
const load = n => { if (!files.has(n)) { const p = fetch(`audio/${n}.mp3`).then(r => { if (!r.ok) throw Error('audio ' + r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)); p.catch(() => files.delete(n)); files.set(n, p); } return files.get(n); };
const fade = (g, to, s) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(to, t, s / 3); };
const awake = async on => { try { if (!on) { const l = lock; lock = null; await l?.release(); } else if (!document.hidden) { const id = run, l = await navigator.wakeLock?.request('screen'); if (id === run && bed !== undefined) lock = l; else l?.release(); } } catch { /* الشاشة تنطفئ كالمعتاد */ } };

function wake() { // من داخل الضغطة نفسها، وإلا منع المتصفح الصوت
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* آيفون قديم */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)(); music = ctx.createGain(); voice = ctx.createGain(); const out = ctx.createGain(); out.gain.value = LEVEL; out.connect(ctx.destination); music.connect(out); voice.connect(out);
  }
  ctx.resume(); for (const g of [music, voice]) g.gain.cancelScheduledValues(ctx.currentTime); music.gain.value = 0; voice.gain.value = wants('voice') ? 1 : 0;
}
const hush = () => { const s = said; said = null; if (s) try { fade(s.g, 0, .15); s.stop(ctx.currentTime + .3); } catch { /* انتهى */ } }; // يخفت ولا ينقطع
// كلمات الجملة تضيء مع نطقها. بلا صوت تظهر كاملة
export const line = (n, live) => { const [t, , at] = LINES[n]; return live ? html`<span class="say">${t.split(' ').map((w, i) => html`<span style="animation-delay:${at[i]}s">${w}</span> `)}</span>` : t; };
export async function begin(names) {
  const id = ++run; turn++; bed = null; awake(true);
  try {
    hush(); wake();
    names.forEach(n => load(n).catch(() => {}));
    const buffer = await load('calm'); if (id !== run) return;
    bed = Object.assign(ctx.createBufferSource(), { buffer, loop: true, loopStart: LOOP[0], loopEnd: LOOP[1] }); bed.connect(music); bed.start(0, LOOP[0]); if (wants('music')) fade(music, TUNE, 4);
  } catch (e) { console.warn(e); } // التمرين يكمل بلا صوت
}
let word = 0;
export async function say(n, q) { // q: أين تُكتب الجملة
  if (!n) return; const id = turn, mine = ++word, at = performance.now(), put = live => { const el = q && $(q); if (el && mine === word) el.innerHTML = line(n, live); };
  if (!ctx || !wants('voice')) { await null; return put(false); }
  try { const buffer = await load(n); if (id !== turn || mine !== word) return; if (performance.now() - at > 1500) return put(false); hush(); const g = ctx.createGain(); said = Object.assign(ctx.createBufferSource(), { buffer, g }); said.connect(g); g.connect(voice); said.start(); put(true); } catch (e) { console.warn(e); put(false); }
}
export const prime = names => { try { wake(); names.forEach(n => load(n).catch(() => {})); } catch (e) { console.warn(e); } };
export const quiet = () => { if (bed === undefined) ctx?.suspend(); };
export async function cheer(n, q) { // رسالة إنجاز وحدها بلا موسيقى، بعد prime
  const id = ++run; turn++; await say(n, q); setTimeout(() => { if (id === run) ctx?.suspend(); }, LINES[n][1] * 1000 + 800);
}
export function finish(last, q) { // last: جملة الختام، ومعها تنسحب الموسيقى ببطء
  if (bed === undefined) return; if (last) { say(last, q); close(7); } else close(.6);
}
function close(s) {
  const b = bed, v = said, id = ++run; bed = undefined; awake(false); if (s < 1) turn++; if (!ctx) return; fade(music, 0, s); if (s < 1) fade(voice, 0, .3);
  setTimeout(() => { try { b?.stop(); if (s < 1) v?.stop(); } catch { /* انتهى */ } if (id === run) ctx.suspend(); }, s * 1000 + 600);
}
export function flip(k) { const on = !wants(k); store.set('snd:' + k, on ? '1' : '0'); if (ctx && bed !== undefined) fade(k === 'music' ? music : voice, !on ? 0 : k === 'music' ? TUNE : 1, k === 'music' ? 1.5 : .3); const b = $(`[data-act=t-snd][data-k=${k}]`); if (b) b.setAttribute('aria-pressed', String(on)); }
export const switches = () => html`<div class="snd" role="group" aria-label="صوت التمرين">${[['music', 'موسيقى'], ['voice', 'صوت المرشد']].map(([k, t]) => html`<button type="button" class="chip" data-act="t-snd" data-k="${k}" aria-pressed="${String(wants(k))}">${icon(k)}<span>${t}</span></button>`)}</div>`;
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (bed === undefined) { if (document.hidden) ctx.suspend(); return; } if (document.hidden) ctx.suspend(); else { ctx.resume(); awake(true); } });
