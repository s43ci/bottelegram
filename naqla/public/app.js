// واجهة «نقلة»
import qrcode from './qrcode.js';
import { Link, rid, newSecret, goodSecret } from './link.js';
import { Xfer } from './xfer.js';
const $ = (q, r = document) => r.querySelector(q), app = $('#app');
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* وضع خاص */ } } };
const ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1;
const KIND = /iPhone|iPod/.test(ua) ? 'iphone' : /iPad/.test(ua) || /Macintosh/.test(ua) && touch ? 'ipad' : /Android/.test(ua) ? 'android' : /Windows/.test(ua) ? 'windows' : /Mac/.test(ua) ? 'mac' : 'linux';
const IOS = KIND === 'iphone' || KIND === 'ipad', PHONE = IOS || KIND === 'android';
const NAME = { iphone: 'الآيفون', ipad: 'الآيباد', android: 'الهاتف', windows: 'اللابتوب', mac: 'اللابتوب', linux: 'اللابتوب' };
const P = {
  plus: 'M12 5v14M5 12h14', send: 'M12 19V5M5.5 11.5 12 5l6.500 6.500', down: 'M12 4v11M7 10.500l5 5 5-5M5 20h14', copy: 'M9 9h10v11H9zM15 9V4H5v11h4', x: 'M6 6l12 12M18 6 6 18', again: 'M20 12a8 8 0 1 1-2.500-5.800M20 4v4.500h-4.500', check: 'M5 12.500l4.500 4.500L19 7.500', more: 'M5 7h14M5 12h14M5 17h14',
  file: 'M13.500 3H6.500v18h11V7zM13.500 3v4h4', video: 'M3.500 6h12v12h-12zM15.500 10.500 20.500 8v8l-5-2.500', audio: 'M9 17.500V6l10-2v11.500M9 17.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M19 15.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0', image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01', zip: 'M4 5h16v14H4zM12 5v2M12 9v2M10.500 13h3v3h-3z', link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700L12 17',
};
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${P[n]}"/>`; return s; };
const el = (tag, a = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(a)) if (v === false || v == null) continue; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'class') n.className = v; else n.setAttribute(k, v === true ? '' : v); n.append(...kids.flat().filter(x => x !== false && x != null)); return n; };
const bytes = n => { const u = ['بايت', 'ك.ب', 'م.ب', 'غ.ب', 'ت.ب']; let i = 0; while (n >= 1000 && i < 4) { n /= 1000; i++; } return `${i < 2 || n >= 100 ? Math.round(n) : n.toFixed(1).replace('.0', '')} ${u[i]}`; };
const left = s => s < 60 ? `باقي ${Math.max(1, Math.round(s))} ث` : s < 3600 ? `باقي ${Math.round(s / 60)} د` : `باقي ${(s / 3600).toFixed(1)} س`;
const toast = (t, bad) => { const n = $('#toast'); n.textContent = t; n.className = bad ? 'on bad' : 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => n.className = '', bad ? 5000 : 2400); };
const sort = it => { const t = it.type, x = it.name.split('.').pop().toLowerCase(); return t.startsWith('image/') || /^(jpe?g|png|gif|webp|heic|heif|bmp|svg)$/.test(x) ? 'image' : t.startsWith('video/') || /^(mp4|mov|m4v|mkv|avi|webm)$/.test(x) ? 'video' : t.startsWith('audio/') || /^(mp3|m4a|wav|ogg|flac|opus)$/.test(x) ? 'audio' : /^(zip|rar|7z|tar|gz)$/.test(x) ? 'zip' : 'file'; };
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', pdf: 'application/pdf', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', txt: 'text/plain', zip: 'application/zip' };
const mime = it => it.type || MIME[it.name.split('.').pop().toLowerCase()] || 'application/octet-stream';

// ——— السجل على الجهاز
const db = await new Promise(r => { try { const q = indexedDB.open('naqla', 1); q.onupgradeneeded = () => q.result.createObjectStore('items', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = q.onblocked = () => r(null); } catch { r(null); } });
const store = (mode, f) => new Promise(r => { if (!db) return r(null); try { const t = db.transaction('items', mode), q = f(t.objectStore('items')); t.oncomplete = () => r(q?.result ?? null); t.onerror = t.onabort = () => r(null); } catch { r(null); } });
const KEEP = ['id', 'dir', 'kind', 'text', 'name', 'size', 'type', 'mod', 'at', 'state', 'why', 'n', 'saved'];
const plain = it => Object.fromEntries(KEEP.filter(k => it[k] !== undefined).map(k => [k, it[k]]));

// ——— القرص
const disk = (() => { const w = new Worker('disk.js'), wait = new Map(); let q = 0; w.onmessage = e => { const { q: k, err, msg, ...r } = e.data, p = wait.get(k); wait.delete(k); err ? p?.[1](Object.assign(Error(msg), { name: err })) : p?.[0](r); }; w.onerror = e => { for (const p of wait.values()) p[1](Error(e.message || 'worker')); wait.clear(); }; return new Proxy({}, { get: (_, op) => (a = {}) => new Promise((ok, no) => { wait.set(++q, [ok, no]); w.postMessage({ ...a, q, op }, a.buf ? [a.buf] : []); }) }); })();

const items = new Map(), rows = new Map(); let link, pair = {}, view = '', pipe = null, net = true, peer = ls.get('peer') || (PHONE ? 'windows' : 'iphone'), other = false;
const me = { id: ls.get('me') || rid(), kind: KIND }; ls.set('me', me.id);
const x = new Xfer(disk, { change, space: async () => { try { const e = await navigator.storage.estimate(); return e.quota ? e.quota - e.usage : undefined; } catch { return undefined; } } });

function change(it, fresh) {
  const isNew = !items.has(it.id); if (isNew) items.set(it.id, it); const s = it.state + (it.saved ? 1 : 0); if (it._s !== s) { Object.defineProperty(it, '_s', { value: s, enumerable: false, configurable: true, writable: true }); store('readwrite', o => o.put(plain(it))); awake(); extras(); } else if (it.dir === 'in' && it.kind === 'file' && Date.now() - (it._p || 0) > 2000) { Object.defineProperty(it, '_p', { value: Date.now(), enumerable: false, configurable: true, writable: true }); store('readwrite', o => o.put(plain(it))); }
  if (isNew && it.dir === 'in') bell(it); paint(it, isNew); if (fresh && !IOS) autosave(it);
}
let lock; async function awake() { try { if (x.busy && !document.hidden) { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } else if (lock && !x.busy) { const l = lock; lock = null; await l.release(); } } catch { /* لا يدعمها الجهاز */ } }
let unread = 0; const title = () => { document.title = unread ? `(${unread}) نقلة` : 'نقلة'; }; const bell = () => { if (document.hidden) { unread++; title(); } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; title(); awake(); } });

// ——— الحفظ
const getFile = async it => { if (!it.file) Object.defineProperty(it, 'file', { value: (await disk.file({ id: it.id })).file, enumerable: false, configurable: true, writable: true }); return new File([it.file], it.name, { type: mime(it), lastModified: it.at }); };
const saved = it => { it.saved = Date.now(); change(it); };
const down = f => { const u = URL.createObjectURL(f), a = el('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9e5); };
let line = Promise.resolve(); const autosave = it => { line = line.then(async () => { try { down(await getFile(it)); saved(it); await new Promise(r => setTimeout(r, 350)); } catch (e) { console.warn('save', e.message); toast(`تعذر حفظ ${it.name}. اضغط «حفظ».`, 1); } }); };
const BIG = 3e8;
async function keep(list) { // آيفون: ورقة المشاركة تعرض «حفظ في الصور» و«حفظ في الملفات»
  try {
    if (IOS && list.length > 1) { let sum = 0; list = list.filter((it, i) => (sum += it.size) <= BIG && i < 60 || i === 0); } const files = []; for (const it of list) files.push(await getFile(it)); const total = files.reduce((a, f) => a + f.size, 0);
    if (IOS && total <= BIG && navigator.canShare?.({ files })) { await navigator.share({ files }); list.forEach(saved); return; }
    if (IOS && list.length > 1) return toast('هذه الأنواع لا تُحفظ معًا. احفظ كل ملف وحده.', 1); for (const f of files) down(f); list.forEach(saved);
  } catch (e) { if (e.name === 'AbortError') return; console.warn('save', e.name, e.message); toast(e.name === 'NotAllowedError' ? 'اضغط «حفظ» مرة ثانية' : e.name === 'NotFoundError' ? 'الملف لم يعد على هذا الجهاز. أرسله من جديد.' : 'تعذر الحفظ. جرّب مرة ثانية.', 1); }
}
async function copy(t, b) { try { await navigator.clipboard.writeText(t); } catch { const a = el('textarea', { style: 'position:fixed;opacity:0', readonly: true }); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) return toast('تعذر النسخ', 1); } b.replaceChildren(icon('check'), 'نُسخ'); setTimeout(() => b.replaceChildren(icon('copy'), 'نسخ'), 1500); }

// ——— الإرسال
function sendFiles(list) { const fs = [...list].filter(Boolean); if (!fs.length) return; for (const f of fs) { const old = [...items.values()].find(i => i.dir === 'out' && i.state === 'lost' && i.name === f.name && i.size === f.size && i.mod === f.lastModified); x.send(f, old); } down1(true); if (!pipe) toast(`تنتقل عندما يفتح ${NAME[peer]} التطبيق`); }
async function fromDrop(dt) { const ent = [...dt.items || []].filter(i => i.kind === 'file').map(i => i.webkitGetAsEntry?.()), files = [...dt.files]; if (!ent.some(e => e?.isDirectory)) return files; const out = [], walk = async e => { if (e.isFile) out.push(await new Promise((a, b) => e.file(a, b))); else { const r = e.createReader(); for (;;) { const k = await new Promise((a, b) => r.readEntries(a, b)); if (!k.length) break; for (const c of k) await walk(c); } } }; for (const e of ent) if (e) try { await walk(e); } catch (er) { console.warn('folder', er.message); toast('تعذرت قراءة بعض الملفات', 1); } return out.filter(f => f.name !== '.DS_Store'); }
function sendText() { const t = $('#txt'), v = t.value.trim(); if (!v) return; if (v.length > 2e6) return toast('النص طويل جدًا. أرسله كملف.', 1); x.message(v); t.value = ''; ls.set('draft', ''); grow(); down1(true); if (!PHONE) t.focus(); }
const grow = () => { const t = $('#txt'); if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, innerHeight * .38) + 'px'; $('#go').disabled = !t.value.trim(); };
const near = () => { const f = $('#feed'); return !f || f.scrollHeight - f.scrollTop - f.clientHeight < 140; }; const down1 = force => { const f = $('#feed'); if (f && (force || near())) f.scrollTop = f.scrollHeight; };

// ——— الصفوف
const WHY = { space: 'لا توجد مساحة كافية على الجهاز المستقبل', private: 'المتصفح الخاص لا يستقبل ملفات بهذا الحجم. افتح نافذة عادية.', read: 'تعذرت قراءة الملف. اختره من جديد.', disk: 'تعذرت الكتابة على الجهاز المستقبل', changed: 'تغيّر الملف. أرسله من جديد.' };
const rate = it => { const t = performance.now(), r = it._r; if (!r || it.n < r.n) { Object.defineProperty(it, '_r', { value: { t, n: it.n, v: 0 }, enumerable: false, configurable: true, writable: true }); return ''; } if (t - r.t > 700) { const v = (it.n - r.n) / (t - r.t) * 1000; r.v = r.v ? r.v * .6 + v * .4 : v; r.t = t; r.n = it.n; } return r.v ? `${bytes(r.v)}/ث، ${left((it.size - it.n) / r.v)}` : ''; };
const SHOW = 3000;
const btn = (ic, t, f, c = '') => el('button', { type: 'button', class: 'act ' + c, onclick: f }, icon(ic), t);
function body(text) { const p = el('p', { class: 'text', dir: 'auto' }); let i = 0; for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/g)) { p.append(text.slice(i, m.index), el('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' }, m[0])); i = m.index + m[0].length; } p.append(text.slice(i)); return p; }
function make(it) {
  const li = el('li', { class: `row ${it.dir}`, 'data-id': it.id }); if (it.kind === 'msg') { const c = el('button', { type: 'button', class: 'act', onclick: () => copy(it.text, c) }, icon('copy'), 'نسخ'); const cut = it.text.length > SHOW; li.append(body(cut ? it.text.slice(0, SHOW) + '…' : it.text), cut && el('small', {}, 'نص طويل. النسخ يأخذه كاملًا.') || '', el('div', { class: 'foot' }, c, el('small'))); return li; }
  li.append(el('div', { class: 'thumb' }, icon(sort(it))), el('div', { class: 'info' }, el('b', { dir: 'auto', title: it.name }, it.name), el('small'), el('i', { class: 'bar' }, el('u'))), el('div', { class: 'acts' })); return li;
}
async function thumb(it, li) { if (sort(it) !== 'image' || it._t || it.size > 4e7) return; if (it.dir === 'in' && it.state !== 'done') return; const f = it.dir === 'in' ? it.file : it.x?.file; if (!f) return; Object.defineProperty(it, '_t', { value: 1, enumerable: false, configurable: true }); const u = URL.createObjectURL(new Blob([f], { type: mime(it) })), im = el('img', { alt: '', decoding: 'async' }); im.onload = () => { const c = el('canvas'), k = 112 / Math.min(im.naturalWidth || 112, im.naturalHeight || 112); c.width = c.height = 112; const w = (im.naturalWidth || 112) * k, h = (im.naturalHeight || 112) * k; c.getContext('2d').drawImage(im, (112 - w) / 2, (112 - h) / 2, w, h); $('.thumb', li).replaceChildren(c); URL.revokeObjectURL(u); }; im.onerror = () => URL.revokeObjectURL(u); im.src = u; }
const dirty = new Set(); let frame;
function paint(it, isNew) { if (view !== 'main') return; if (isNew || !rows.has(it.id)) { const stick = near(), li = make(it); rows.set(it.id, li); $('#feed ol').append(li); fill(it, li); $('#empty')?.remove(); if (stick) down1(true); return; } dirty.add(it); frame ||= setTimeout(() => { frame = 0; for (const i of dirty) { const li = rows.get(i.id); if (li) fill(i, li); } dirty.clear(); }, 100); }
function fill(it, li) {
  const sm = $('.foot small', li) || $('.info small', li); if (it.kind === 'msg') { sm.textContent = it.dir === 'out' ? it.state === 'done' ? 'وصلت' : 'بالانتظار' : ''; return; }
  const s = it.state, mine = it.dir === 'out', pct = it.size ? it.n / it.size * 100 : 0, moving = s === 'send' || s === 'get'; li.dataset.s = s; $('u', li).style.width = pct + '%';
  sm.textContent = s === 'done' ? `${bytes(it.size)}، ${mine ? 'وصل' : it.saved ? IOS ? 'محفوظ' : 'في التنزيلات' : 'جاهز للحفظ'}` : moving ? `${Math.floor(pct)}% من ${bytes(it.size)}${(r => r && '، ' + r)(rate(it))}` : s === 'pause' ? `توقف عند ${Math.floor(pct)}%، يكمل عند الاتصال` : s === 'wait' ? it.n ? `توقف عند ${Math.floor(pct)}%، يكمل عند الاتصال` : `${bytes(it.size)}، بالدور` : s === 'cancel' ? 'أُلغي' : s === 'lost' ? 'أُغلقت الصفحة قبل اكتماله. اختر الملف نفسه ليكمل.' : WHY[it.why] || 'لم يكتمل';
  const key = s + !!it.saved + !!it.x?.file; if (li.dataset.k !== key) { li.dataset.k = key; $('.acts', li).replaceChildren(...[!mine && s === 'done' && (it.saved ? el('button', { type: 'button', class: 'ico', 'aria-label': `احفظ ${it.name} مرة ثانية`, title: 'احفظ مرة ثانية', onclick: () => keep([it]) }, icon('down')) : btn('down', 'حفظ', () => keep([it]), 'main')), (moving || s === 'wait' || s === 'pause') && el('button', { type: 'button', class: 'ico', 'aria-label': `إلغاء ${it.name}`, onclick: () => x.cancel(it) }, icon('x')), mine && s === 'fail' && it.x?.file && btn('again', 'أعد', () => x.retry(it))].filter(Boolean)); } thumb(it, li);
}
function extras() { const b = $('#all'); if (!b) return; const l = [...items.values()].filter(i => i.kind === 'file' && i.dir === 'in' && i.state === 'done' && !i.saved); b.hidden = l.length < 2; b.replaceChildren(icon('down'), `احفظ الكل (${l.length})`); b.onclick = () => keep(l); }

// ——— الشاشات
const mark = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('class', 'mark'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<circle cx="15" cy="24" r="11"/><circle cx="35" cy="24" r="7"/>'; return s; };
const status = () => { const n = $('#stat'); if (!n) return; const [c, t] = pipe === 'direct' ? ['on', `${NAME[peer]} متصل مباشرة`] : pipe ? ['on', `${NAME[peer]} متصل عبر الإنترنت`] : !net ? ['off', 'لا يوجد إنترنت، أعيد المحاولة'] : ['', `بانتظار ${NAME[peer]}`]; n.className = c; n.textContent = t; $('main')?.classList.toggle('live', !!pipe); const h = $('#hint'); if (h) h.textContent = pipe ? 'أول ملف أو رسالة تظهر هنا.' : `افتح نقلة على ${NAME[peer]} ويتصلان وحدهما.`; };
function show(v) { view = v; clearTimeout(coder.t); (v === 'main' ? mainView : v === 'other' ? otherView : pairView)(); }
function mainView() {
  rows.clear(); const pick = el('input', { type: 'file', multiple: true, id: 'pick', class: 'sr', tabindex: '-1', 'aria-label': 'اختر ملفات', onchange: e => { sendFiles(e.target.files); e.target.value = ''; } });
  const txt = el('textarea', { id: 'txt', rows: '1', placeholder: 'اكتب أو الصق رسالة', 'aria-label': 'رسالة', dir: 'auto', oninput: () => { grow(); ls.set('draft', $('#txt').value.slice(0, 5000)); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !PHONE) { e.preventDefault(); sendText(); } } });
  app.replaceChildren(el('main', {}, el('header', {}, mark(), el('div', {}, el('h1', {}, 'نقلة'), el('span', { id: 'stat', role: 'status' })), el('button', { type: 'button', class: 'ico', 'aria-label': 'خيارات', onclick: menu }, icon('more'))),
    el('div', { id: 'feed' }, !items.size && el('div', { id: 'empty' }, el('button', { type: 'button', class: 'pickbig', onclick: () => pick.click() }, icon('plus'), el('b', {}, PHONE ? 'اختر صورًا أو ملفات' : 'اسحب الملفات إلى هنا'), el('span', {}, PHONE ? 'أي نوع وأي حجم' : 'أو اضغط لاختيارها، أي نوع وأي حجم')), el('p', { id: 'hint' })), el('ol', { 'aria-label': 'ما انتقل' })),
    el('footer', {}, el('button', { type: 'button', id: 'all', class: 'wide', hidden: true }), el('div', { class: 'comp' }, pick, el('button', { type: 'button', class: 'ico plus', 'aria-label': 'اختر ملفات', onclick: () => pick.click() }, icon('plus')), txt, el('button', { type: 'button', id: 'go', class: 'ico go', 'aria-label': 'إرسال', disabled: true, onpointerdown: e => PHONE && e.preventDefault(), onclick: sendText }, icon('send'))))));
  txt.value = ls.get('draft') || ''; for (const it of [...items.values()].sort((a, b) => a.at - b.at)) paint(it, true); extras(); grow(); status(); down1(true);
}
function qr(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`; s.setAttribute('viewBox', `-2 -2 ${n + 4} ${n + 4}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'رمز الربط'); s.setAttribute('shape-rendering', 'crispEdges'); s.innerHTML = `<path d="${d}"/>`; return s; }
const api = async (p, b) => { const r = await fetch('/api/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return { ...await r.json().catch(() => ({})), ok: r.ok }; };
async function coder() { const n = $('#code'); if (!n) return; let r = {}; try { r = await api('code', { secret: pair.secret }); } catch { /* نعيد */ } if (!n.isConnected) return; n.textContent = r.code ? r.code.slice(0, 3) + ' ' + r.code.slice(3) : '··· ···'; clearTimeout(coder.t); coder.t = setTimeout(coder, r.code ? (r.ttl - 15) * 1000 : 15e3); }
function pairView() {
  const url = `${location.origin}/#k=${pair.secret}`, inp = el('input', { id: 'pin', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '7', placeholder: '000 000', dir: 'ltr', 'aria-label': 'رمز الربط من ستة أرقام' }), go = el('button', { type: 'submit', class: 'wide' }, 'اربط الجهازين');
  const form = el('form', { class: 'pin', onsubmit: async e => { e.preventDefault(); const code = inp.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (code.length !== 6) return toast('الرمز ستة أرقام', 1); go.disabled = true; try { const r = await api('claim', { code }); if (goodSecret(r.secret)) { use(r.secret); toast('جارٍ الربط'); } else toast(r.error === 'slow' ? 'محاولات كثيرة. انتظر دقيقة.' : 'الرمز غير صحيح أو انتهت مدته', 1); } catch { toast('لا يوجد إنترنت', 1); } go.disabled = false; } }, el('label', { for: 'pin' }, 'عندك رمز من الجهاز الثاني؟'), inp, go);
  const cast = el('section', { class: 'cast' }, el('div', { class: 'qr' }, qr(url)), el('div', {}, el('h2', {}, PHONE ? 'اربط جهازًا آخر من هنا' : 'وجّه كاميرا الآيفون على الرمز'), el('p', {}, PHONE ? 'افتح هذا الموقع على اللابتوب واكتب فيه الرمز:' : 'ثم اضغط الرابط الذي يظهر. أو افتح هذا الموقع على الآيفون واكتب:'), el('b', { id: 'code', dir: 'ltr' }, '··· ···'), el('small', {}, 'مرة واحدة فقط، وبعدها يتصلان وحدهما.')));
  app.replaceChildren(el('main', { class: 'pair' }, el('header', {}, mark(), el('div', {}, el('h1', {}, 'نقلة'), el('span', {}, 'من جهاز إلى جهاز، مباشرة')), pair.ok && el('button', { type: 'button', class: 'act', onclick: () => show('main') }, 'رجوع')), PHONE ? [el('p', { class: 'lead' }, 'افتح نقلة على اللابتوب ووجّه الكاميرا على الرمز، أو اكتب الأرقام التي تظهر تحته.'), form, cast] : [cast, form])); coder();
}
function otherView() { app.replaceChildren(el('main', { class: 'pair' }, el('section', { class: 'note' }, mark(), el('h2', {}, 'نقلة مفتوحة في مكان آخر'), el('p', {}, 'تعمل في نافذة واحدة على كل جهاز.'), el('button', { type: 'button', class: 'wide', onclick: () => location.reload() }, 'استخدمها هنا')))); }
const dlg = $('#dlg'); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
function ask(h, p, list) { dlg.replaceChildren(el('h2', {}, h), p && el('p', {}, p), ...list.map(([t, f, c]) => el('button', { type: 'button', class: 'wide ' + (c || 'soft'), onclick: () => { dlg.close(); f?.(); } }, t))); if (!dlg.open) dlg.showModal(); }
function menu() { ask('الخيارات', '', [['اربط جهازًا آخر', () => show('pair')], ['امسح السجل', () => ask('مسح السجل؟', 'تُحذف الرسائل والملفات غير المحفوظة من هذا الجهاز، ويتوقف أي نقل جارٍ.', [['امسح', wipe, 'red'], ['رجوع']])], ['افصل الجهازين', () => ask('فصل الجهازين؟', 'تحتاج إلى رمز جديد حتى يتصلا مرة ثانية.', [['افصل', () => { history.replaceState(null, '', '/'); use(newSecret()); show('pair'); }, 'red'], ['رجوع']])], ['إغلاق']]); }
function wipe() { for (const it of [...items.values()]) { if (['wait', 'send', 'get', 'pause', 'lost'].includes(it.state) && it.kind === 'file') x.cancel(it); else if (it.kind === 'file' && it.dir === 'in') disk.del({ id: it.id }).catch(() => {}); if (it.kind === 'msg') x.msgs.delete(it.id); items.delete(it.id); } store('readwrite', o => o.clear()); mainView(); }

// ——— الربط والاتصال
function use(secret, ok = false) {
  link?.stop(); pair = { secret, ok }; ls.set('pair', JSON.stringify(pair)); pipe = null; const l = link = new Link(secret, me, {
    net: v => { if (link === l) { net = v; status(); } }, text: s => link === l && x.text(s), bin: b => link === l && x.bin(b), replaced: () => { disk.shut().catch(() => {}); show('other'); },
    pipe: (p, who) => { if (link !== l) return; if (who && NAME[who.kind]) { peer = who.kind; ls.set('peer', peer); } pipe = p; x.pipe(l); if (p && !pair.ok) { pair.ok = true; ls.set('pair', JSON.stringify(pair)); navigator.storage?.persist?.().catch(() => {}); } if (p && view === 'pair') { show('main'); toast('تم الربط'); } status(); },
  }); l.ready.catch(e => { console.warn(e); toast('هذا المتصفح قديم. حدّثه ثم أعد المحاولة.', 1); });
}
const fromHash = () => { const k = new URLSearchParams(location.hash.slice(1)).get('k'); if (k) history.replaceState(null, '', '/'); return goodSecret(k) ? k : null; }; // لا يبقى المفتاح في العنوان، فقد يُشارك الرابط
const relink = k => { if (k === pair.secret) return; if (!pair.ok) { use(k); return show('pair'); } ask('ربط بجهاز جديد؟', 'هذا الرابط لجهاز غير الجهاز المرتبط الآن.', [['اربط بالجديد', () => { use(k); show('pair'); }, ''], ['ابقَ على الحالي']]); };
addEventListener('hashchange', () => { const k = fromHash(); if (k) relink(k); });
const over = $('#drop'); let deep = 0; const files = e => [...e.dataTransfer?.types || []].includes('Files'), hide = () => { deep = 0; over.className = ''; };
addEventListener('dragenter', e => { if (files(e) && view === 'main') { e.preventDefault(); deep++; over.className = 'on'; } }); addEventListener('dragleave', () => { if (--deep <= 0) hide(); }); addEventListener('dragover', e => { if (files(e)) { e.preventDefault(); e.dataTransfer.dropEffect = view === 'main' ? 'copy' : 'none'; } });
addEventListener('drop', async e => { if (!files(e)) return; e.preventDefault(); hide(); if (view === 'main') sendFiles(await fromDrop(e.dataTransfer)); });
addEventListener('paste', e => { if (view !== 'main' || dlg.open) return; const big = e.clipboardData?.getData('text/plain') || ''; if (big.length > 2e4) { e.preventDefault(); if (big.length > 2e6) return toast('النص طويل جدًا. أرسله كملف.', 1); return ask('نص طويل', `${big.length.toLocaleString('en-US')} حرف. يصل كاملًا ويُنسخ كاملًا.`, [['أرسله الآن', () => { x.message(big); down1(true); }, ''], ['إلغاء']]); } const f = [...e.clipboardData?.files || []]; if (f.length && !e.clipboardData.getData('text/plain')) { e.preventDefault(); sendFiles(f.map(v => /^image\.\w+$/.test(v.name) ? new File([v], `لقطة ${new Date().toLocaleTimeString('en-GB').replaceAll(':', '-')}.${v.name.split('.').pop()}`, { type: v.type }) : v)); } else if (!PHONE && document.activeElement !== $('#txt') && !dlg.open) $('#txt').focus(); });
addEventListener('beforeunload', e => { if (x.busy || [...x.out.values()].some(o => o.state === 'wait')) e.preventDefault(); });
addEventListener('unhandledrejection', e => console.warn('unhandled', e.reason?.message));

const old = (await store('readonly', o => o.getAll())) || []; old.sort((a, b) => a.at - b.at); const cut = old.splice(0, Math.max(0, old.length - 300)); if (cut.length) store('readwrite', o => { cut.forEach(i => o.delete(i.id)); });
for (const it of old) items.set(it.id, it); x.restore(old); disk.keep({ ids: old.filter(i => i.dir === 'in' && i.kind === 'file' && !i.saved && !['cancel', 'fail'].includes(i.state)).map(i => i.id) }).catch(() => {});
let had = {}; try { had = JSON.parse(ls.get('pair')) || {}; } catch { /* أول مرة */ } const k = fromHash();
if (goodSecret(had.secret)) { use(had.secret, !!had.ok); show(had.ok ? 'main' : 'pair'); if (k) relink(k); } else { use(k || newSecret()); show('pair'); }
