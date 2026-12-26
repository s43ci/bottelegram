// موسيقى خفيفة وصوت مرشد لتمارين التنفس والاسترخاء. لا يعمل شيء قبل أن يضغط المراجع «ابدأ».
import { store } from './api.js';
import { html, icon, $ } from './ui.js';
const LEVEL = .5; // المستوى العام: ناصٍ عمدًا
const TUNE = 1.4; // الموسيقى أعلى بقليل من ملفها، والصوت كما هو
const LOOP = [1, 73], files = new Map(); // المقطع أطول من دورته بثلاث ثوانٍ حتى لا يُسمع القطع
let ctx, music, voice, bed, said, run = 0, turn = 0, lock;
export const wants = k => store.get('snd:' + k) !== '0';
const load = n => { if (!files.has(n)) { const p = fetch(`audio/${n}.mp3`).then(r => { if (!r.ok) throw Error('audio ' + r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)); p.catch(() => files.delete(n)); files.set(n, p); } return files.get(n); };
const fade = (g, to, s) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(to, t, s / 3); };
const awake = async on => { try { if (!on) { const l = lock; lock = null; await l?.release(); } else if (!document.hidden) { const id = run, l = await navigator.wakeLock?.request('screen'); if (id === run && bed !== undefined) lock = l; else l?.release(); } } catch { /* الشاشة تنطفئ كالمعتاد */ } };

export async function begin(names) { // تُستدعى من الضغطة نفسها، وإلا منع المتصفح الصوت
  const id = ++run; turn++; bed = null; awake(true);
  try {
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* آيفون قديم */ }
      ctx = new (window.AudioContext || window.webkitAudioContext)(); music = ctx.createGain(); voice = ctx.createGain(); const out = ctx.createGain(); out.gain.value = LEVEL; out.connect(ctx.destination); music.connect(out); voice.connect(out);
    }
    ctx.resume(); music.gain.cancelScheduledValues(ctx.currentTime); music.gain.value = 0; voice.gain.cancelScheduledValues(ctx.currentTime); voice.gain.value = wants('voice') ? 1 : 0;
    names.forEach(n => load(n).catch(() => {}));
    const buffer = await load('calm'); if (id !== run) return;
    bed = Object.assign(ctx.createBufferSource(), { buffer, loop: true, loopStart: LOOP[0], loopEnd: LOOP[1] }); bed.connect(music); bed.start(0, LOOP[0]); if (wants('music')) fade(music, TUNE, 4);
  } catch (e) { console.warn(e); } // التمرين يكمل بلا صوت
}
export async function say(n) {
  if (!n || !ctx) return; const id = turn, at = performance.now();
  try { const buffer = await load(n); if (id !== turn || performance.now() - at > 1500) return; try { said?.stop(); } catch { /* انتهى */ } said = Object.assign(ctx.createBufferSource(), { buffer }); said.connect(voice); said.start(); } catch (e) { console.warn(e); }
}
export function finish(last) { // last: جملة الختام، ومعها تنسحب الموسيقى ببطء
  if (bed === undefined) return; if (last) { say(last); close(7); } else close(.6);
}
function close(s) {
  const b = bed, v = said, id = ++run; bed = undefined; awake(false); if (s < 1) turn++; if (!ctx) return; fade(music, 0, s); if (s < 1) fade(voice, 0, .3);
  setTimeout(() => { try { b?.stop(); if (s < 1) v?.stop(); } catch { /* انتهى */ } if (id === run) ctx.suspend(); }, s * 1000 + 600);
}
export function flip(k) { const on = !wants(k); store.set('snd:' + k, on ? '1' : '0'); if (ctx && bed !== undefined) fade(k === 'music' ? music : voice, !on ? 0 : k === 'music' ? TUNE : 1, k === 'music' ? 1.5 : .3); const b = $(`[data-act=t-snd][data-k=${k}]`); if (b) b.setAttribute('aria-pressed', String(on)); }
export const switches = () => html`<div class="snd" role="group" aria-label="صوت التمرين">${[['music', 'موسيقى'], ['voice', 'صوت المرشد']].map(([k, t]) => html`<button type="button" class="chip" data-act="t-snd" data-k="${k}" aria-pressed="${String(wants(k))}">${icon(k)}<span>${t}</span></button>`)}</div>`;
document.addEventListener('visibilitychange', () => { if (!ctx || bed === undefined) return; if (document.hidden) ctx.suspend(); else { ctx.resume(); awake(true); } });
