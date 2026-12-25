import * as A from './art.js';
import { ICONS } from './icons.js';
import { kashida } from './kashida.js';
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const val = v => v === null || v === undefined || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Raw ? v.s : esc(v);
export const html = (s, ...v) => raw(s.reduce((a, x, i) => a + x + (i < v.length ? val(v[i]) : ''), ''));
export const $ = (q, r = document) => r.querySelector(q);

export const icon = (n, c = '', k = 0) => raw(`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${(ICONS[n] || ICONS.accept)[k]}</svg>`);
export const solid = (n, c = '') => icon(n, c, 1), form = (id, c) => raw(A.form(id, c)), mark = c => raw(A.mark(c));
// شكل الشعور إذا كان الاسم شعورًا، وإلا أيقونة خطية
export const duo = (n, c = '') => A.FORMS.has(n) ? form(n, c) : icon(n, c);
export const photo = (n, pos = '50% 50%', c = '') => html`<picture>${n === 'session' && html`<source media="(max-width:860px) and (orientation:portrait)" srcset="img/session-m.webp">`}<img class="photo ${c}" src="img/${n}.webp" alt="" decoding="${c.includes('cover') ? 'sync' : 'async'}" style="object-position:${pos}"></picture>`;

export const fmtDate = t => new Date(t).toLocaleDateString('ar-IQ-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' });
export const fmtShort = t => new Date(t).toLocaleDateString('ar-IQ-u-nu-latn-ca-gregory', { day: 'numeric', month: 'short' });
export const fmtTime = t => new Date(t).toLocaleTimeString('ar-IQ-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
export const ago = t => { if (!t) return '—'; const m = Math.round((Date.now() - t) / 6e4), r = new Intl.RelativeTimeFormat('ar-u-nu-latn', { numeric: 'auto' }); return m < 60 ? r.format(-m, 'minute') : m < 1440 ? r.format(-Math.round(m / 60), 'hour') : r.format(-Math.round(m / 1440), 'day'); };
export const money = (n, c) => `${Number(n || 0).toLocaleString('en-US')} ${c}`;
export const n1 = v => (Math.round(v * 10) / 10).toString();
export const plural = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;

export function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = bad ? 'on bad' : 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', bad ? 5000 : 3000); }
// إعادة الرسم تُبقي الصورة المعروضة نفسها، فلا ترمش
export function keepPhotos(root, draw) { const old = new Map([...root.querySelectorAll('img.photo')].map(i => [i.outerHTML, i])); draw(); root.querySelectorAll('img.photo').forEach(i => { const o = old.get(i.outerHTML); if (o) i.replaceWith(o); }); }
export function modal(content, wide) { const d = $('#dlg'); d.className = wide ? 'wide' : ''; keepPhotos(d, () => d.innerHTML = html`<button class="iconbtn close" data-act="close" aria-label="إغلاق">${icon('x')}</button>${content}`); kashida(d); if (!d.open) d.showModal(); d.scrollTop = 0; }
export const closeModal = () => { const d = $('#dlg'); if (d.open) d.close(); };
export function confirmBox(title, text, label, fn, danger = true) { confirmBox.fn = fn; modal(html`<h2>${title}</h2><p>${text}</p><div class="row end"><button class="btn ghost" data-act="close">رجوع</button><button class="btn ${danger ? 'danger' : ''}" data-act="confirmed">${label}</button></div>`); }

export const ring = (pct, label, sub, c = '') => html`<div class="ring ${c}" role="img" aria-label="${label} ${sub || ''}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50"/><circle class="v" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="${Math.max(0, Math.min(100, pct))} 100"/></svg><div><b>${label}</b>${sub && html`<span>${sub}</span>`}</div></div>`;
export const bar = (pct, c = '', tip = '') => html`<span class="track" ${tip ? html`data-tip="${tip}" tabindex="0"` : ''}><i class="${c}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>`;
export const legend = () => html`<div class="legend"><span><i class="pre"></i>قبلي</span><span><i class="post"></i>بعدي</span></div>`;
const FEEL = v => v === undefined ? 'حرّك المؤشر إلى شدتك' : v === 0 ? 'هادئ تمامًا' : v <= 3 ? 'خفيفة' : v <= 6 ? 'متوسطة' : v <= 9 ? 'مرتفعة' : 'أقصى شدة';
// مؤشر الشدة: شكل يزداد حدة مع الرقم
const ZN = v => v === undefined ? 0 : v < 4 ? 1 : v < 7 ? 2 : 3;
export const rateLive = (box, v) => {
  box.style.setProperty('--p', (v ?? 5) / 10); box.style.setProperty('--c', A.tone(v)); box.dataset.z = ZN(v);
  box.querySelector('.rnum b').textContent = v ?? '–'; box.querySelector('.rnum span').textContent = FEEL(v); box.querySelector('.heatf .o').setAttribute('d', A.heatPath(v, 25)); box.querySelector('.heatf .n').setAttribute('d', A.heatPath(v, 15, .3));
};
export const rate = (id, v) => html`<div class="rate" data-z="${ZN(v)}" style="--p:${(v ?? 5) / 10};--c:${A.tone(v)}"><div class="rtop">${raw(A.heat(v))}<div class="rnum"><b>${v ?? '–'}</b><span>${FEEL(v)}</span></div><button type="button" class="iconbtn" data-act="rstep" data-v="-1" aria-label="أقل">${icon('minus')}</button><button type="button" class="iconbtn" data-act="rstep" data-v="1" aria-label="أكثر">${icon('plus')}</button></div><div class="rs"><i class="rt"></i><input type="range" id="r-${id}" min="0" max="10" step="1" value="${v ?? 5}" data-rate="${id}" aria-label="الشدة من 0 إلى 10"><span class="rf" aria-hidden="true"></span></div><div class="rk" aria-hidden="true"><span>هادئ</span><span>شديد جدًا</span></div></div>`;
export const field = (id, label, value = '', o = {}) => html`<label class="field" for="${id}"><span>${label}</span>${o.area ? html`<textarea id="${id}" name="${id}" rows="${o.rows || 3}" placeholder="${o.ph || ''}" maxlength="${o.max || 2000}">${value}</textarea>` : o.options ? html`<select id="${id}" name="${id}">${o.options.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x || 'اختر']; return html`<option value="${k}" ${String(k) === String(value) ? 'selected' : ''}>${t}</option>`; })}</select>` : html`<input id="${id}" name="${id}" type="${o.type || 'text'}" value="${value}" placeholder="${o.ph || ''}" ${o.dir ? html`dir="${o.dir}"` : ''} ${o.auto ? html`autocomplete="${o.auto}"` : ''} ${o.type === 'number' ? html`min="${o.min ?? 0}" inputmode="numeric"` : html`maxlength="${o.max || 200}"`}>`}${o.hint && html`<small>${o.hint}</small>`}</label>`;
export const toggle = (act, on, label, hint) => html`<button type="button" class="toggle ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" data-act="${act}"><i></i><span><b>${label}</b>${hint && html`<small>${hint}</small>`}</span></button>`;
export const empty = (ic, title, text, btn) => html`<div class="empty"><span class="eic">${icon(ic)}</span><h3>${title}</h3><p>${text}</p>${btn}</div>`;
