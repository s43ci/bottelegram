import { IMAGES } from './images.js';
import { ICONS } from './icons.js';
import { kashida } from './kashida.js';
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const val = v => v === null || v === undefined || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Raw ? v.s : esc(v);
export const html = (s, ...v) => raw(s.reduce((a, x, i) => a + x + (i < v.length ? val(v[i]) : ''), ''));
export const $ = (q, r = document) => r.querySelector(q);

export const icon = (n, c = '', k = 0) => raw(`<svg class="i ${c}" viewBox="0 0 256 256" aria-hidden="true">${(ICONS[n] || ICONS.accept)[k]}</svg>`);
export const duo = (n, c = '') => icon(n, c, 1), solid = (n, c = '') => icon(n, c, 2);

// مشهد الطقس: p من 0 (عاصفة) إلى 1 (صفاء)
let sid = 0;
export function scene(p = 0) {
  const u = 's' + ++sid, storm = 1 - p, cloud = (x, y, s, o, c) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o.toFixed(2)}" fill="${c}"><ellipse cx="0" cy="0" rx="120" ry="38"/><circle cx="-48" cy="-24" r="44"/><circle cx="18" cy="-40" r="58"/><circle cx="72" cy="-16" r="38"/></g>`;
  return raw(`<svg class="scene" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${u}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d4a4d"/><stop offset=".55" stop-color="${p > .6 ? '#5f9c98' : '#2f6f70'}"/><stop offset="1" stop-color="#ffc6a0"/></linearGradient><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb58c"/><stop offset="1" stop-color="#12585b"/></linearGradient></defs>
<rect width="1200" height="520" fill="url(#${u}a)"/><circle cx="330" cy="${380 - p * 210}" r="150" fill="#ffd9b8" opacity=".22"/><circle cx="330" cy="${380 - p * 210}" r="88" fill="#ffe3c4"/><circle cx="330" cy="${380 - p * 210}" r="70" fill="#fff0dc"/>
${cloud(180, 120, 1.300, .25 + storm * .7, '#0a3b3e')}${cloud(520, 80, 1.600, .15 + storm * .7, '#114f52')}${cloud(60, 230, 1, .1 + storm * .6, '#1c6466')}${cloud(960, 150, .7, .18, '#ffe9d6')}
${storm > .35 ? `<g stroke="#bfe0dd" stroke-width="2.500" opacity="${(storm * .5).toFixed(2)}">${Array.from({ length: 26 }, (_, i) => `<path d="M${60 + i * 23} ${190 + (i * 53) % 90}l-9 34"/>`).join('')}</g>` : ''}
<path d="M0 360C160 290 300 330 430 350S720 270 880 320s220 40 320 10v190H0z" fill="#e9906c" opacity=".55"/><path d="M0 390c180-50 320-20 480-5s300-60 460-30 180 25 260 10v155H0z" fill="#1b6466"/>
<path d="M0 425h1200v95H0z" fill="url(#${u}b)"/><path d="M200 446h260M240 466h180M270 488h120" stroke="#ffe9d2" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M700 520c60-70 220-95 500-88v88z" fill="#0a3437"/><g fill="#0a2a2c"><circle cx="905" cy="392" r="10"/><path d="M893 446c0-32 4-42 12-42s12 10 12 42z"/></g></svg>`);
}
export const art = (name, fallback, alt = '') => IMAGES[name] ? html`<img class="scene" src="${IMAGES[name]}" alt="${alt}">` : fallback;

export const fmtDate = t => new Date(t).toLocaleDateString('ar-IQ-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' });
export const fmtShort = t => new Date(t).toLocaleDateString('ar-IQ-u-nu-latn-ca-gregory', { day: 'numeric', month: 'short' });
export const fmtTime = t => new Date(t).toLocaleTimeString('ar-IQ-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
export const ago = t => { if (!t) return '—'; const m = Math.round((Date.now() - t) / 6e4), r = new Intl.RelativeTimeFormat('ar-u-nu-latn', { numeric: 'auto' }); return m < 60 ? r.format(-m, 'minute') : m < 1440 ? r.format(-Math.round(m / 60), 'hour') : r.format(-Math.round(m / 1440), 'day'); };
export const money = (n, c) => `${Number(n || 0).toLocaleString('en-US')} ${c}`;
export const n1 = v => (Math.round(v * 10) / 10).toString();
export const plural = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;

export function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = bad ? 'on bad' : 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', bad ? 5000 : 3000); }
export function modal(content, wide) { const d = $('#dlg'); d.className = wide ? 'wide' : ''; d.innerHTML = html`<button class="iconbtn close" data-act="close" aria-label="إغلاق">${icon('x')}</button>${content}`; kashida(d); if (!d.open) d.showModal(); }
export const closeModal = () => { const d = $('#dlg'); if (d.open) d.close(); };
export function confirmBox(title, text, label, fn, danger = true) { confirmBox.fn = fn; modal(html`<h2>${title}</h2><p>${text}</p><div class="row end"><button class="btn ghost" data-act="close">رجوع</button><button class="btn ${danger ? 'danger' : ''}" data-act="confirmed">${label}</button></div>`); }

export const ring = (pct, label, sub, c = '') => html`<div class="ring ${c}" role="img" aria-label="${label} ${sub || ''}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50"/><circle class="v" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="${Math.max(0, Math.min(100, pct))} 100"/></svg><div><b>${label}</b>${sub && html`<span>${sub}</span>`}</div></div>`;
export const bar = (pct, c = '', tip = '') => html`<span class="track" ${tip ? html`data-tip="${tip}" tabindex="0"` : ''}><i class="${c}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>`;
export const legend = () => html`<div class="legend"><span><i class="pre"></i>قبلي</span><span><i class="post"></i>بعدي</span></div>`;
const FEEL = v => v === undefined ? 'حرّك المؤشر إلى شدتك' : v === 0 ? 'هادئ تمامًا' : v <= 3 ? 'خفيفة' : v <= 6 ? 'متوسطة' : v <= 9 ? 'مرتفعة' : 'أقصى شدة';
export const rateLive = (box, v) => { box.querySelector('b').textContent = v ?? '–'; box.querySelector('span').textContent = FEEL(v); box.dataset.z = v === undefined ? 0 : v < 4 ? 1 : v < 7 ? 2 : 3; };
export const rate = (id, v) => html`<div class="rate" data-z="${v === undefined ? 0 : v < 4 ? 1 : v < 7 ? 2 : 3}"><div class="rnum"><b>${v ?? '–'}</b><span>${FEEL(v)}</span></div><div class="rrow"><button type="button" class="iconbtn" data-act="rstep" data-id="${id}" data-v="-1" aria-label="أقل">${icon('minus')}</button><input type="range" id="r-${id}" min="0" max="10" step="1" value="${v ?? 5}" data-rate="${id}" aria-label="الشدة من 0 إلى 10"><button type="button" class="iconbtn" data-act="rstep" data-id="${id}" data-v="1" aria-label="أكثر">${icon('plus')}</button></div></div>`;
export const field = (id, label, value = '', o = {}) => html`<label class="field" for="${id}"><span>${label}</span>${o.area ? html`<textarea id="${id}" name="${id}" rows="${o.rows || 3}" placeholder="${o.ph || ''}" maxlength="${o.max || 2000}">${value}</textarea>` : o.options ? html`<select id="${id}" name="${id}">${o.options.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x || 'اختر']; return html`<option value="${k}" ${String(k) === String(value) ? 'selected' : ''}>${t}</option>`; })}</select>` : html`<input id="${id}" name="${id}" type="${o.type || 'text'}" value="${value}" placeholder="${o.ph || ''}" ${o.dir ? html`dir="${o.dir}"` : ''} ${o.auto ? html`autocomplete="${o.auto}"` : ''} ${o.type === 'number' ? html`min="${o.min ?? 0}" inputmode="numeric"` : html`maxlength="${o.max || 200}"`}>`}${o.hint && html`<small>${o.hint}</small>`}</label>`;
export const toggle = (act, on, label, hint) => html`<button type="button" class="toggle ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" data-act="${act}"><i></i><span><b>${label}</b>${hint && html`<small>${hint}</small>`}</span></button>`;
export const empty = (ic, title, text, btn) => html`<div class="empty">${duo(ic)}<h3>${title}</h3><p>${text}</p>${btn}</div>`;
