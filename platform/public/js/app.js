import { kashida } from './kashida.js';
import { html, icon, solid, rateLive, keepPhotos, mark, photo, field, toast, modal, closeModal, confirmBox, $ } from './ui.js';
import { S, api, loadPriv, savePriv, applyFonts } from './state.js';
import { DEMO, store, resetDemo } from './api.js';
import { WEEKS, THERAPIES } from './content.js';
import { userNav, gate, userView, userActs, currentTool } from './user.js';
import { adminNav, adminView, adminActs, adminHas, loadAdmin } from './admin.js';
import { syncPush, leavePush, nudge, notifyActs, remindAt, watchPush } from './notify.js';
import { toolAct, stopTimer, refreshLetter } from './tools.js';

const app = $('#app'), staff = () => S.user && S.user.role !== 'user', parse = () => { const h = location.hash.slice(1), i = h.indexOf('-'); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; };
import { TAGLINE } from './core.js';
const wordmark = () => html`<span class="wm"><b>${S.info.settings.platformName}</b><small>${TAGLINE}</small></span>`;
const logo = () => mark('logo');
S.zoom = store.get('zoom') || '1';
const look = () => { document.documentElement.style.setProperty('--zoom', S.zoom); }; look();

function landing() {
  const s = S.info.settings, start = DEMO ? html`<button class="btn big light" data-act="demo" data-v="sara">جرّب كمراجع</button><button class="btn big glass" data-act="demo" data-v="admin">جرّب كمدير</button>` : html`<button class="btn big light" data-act="auth" data-v="register">ابدأ الاختبار</button>`;
  return html`<div class="land"><section class="lhero">${photo('session', '26% 40%', 'cover')}<nav>${logo()}${wordmark()}<button class="btn sm glass" data-act="auth" data-v="login">دخول</button></nav><div class="lh"><h1 data-raw>رحلة علاجية لتنظيم مشاعـرك في ثمانية أسابيع</h1><p>تبدأ باختبار يفهم حالتك، ثم 24 جلسة قصيرة و32 تمرينًا من أربعة علاجات نفسية معروفة.${!s.requirePrepay && ' مجانية حاليًا.'}</p><div class="lcta">${start}</div>${DEMO && html`<p class="fine">نسخة تجريبية ببيانات خيالية تبقى في متصفحك. لا تُدخل بيانات مرضى.</p>`}</div></section>
<section class="lsec"><h2 data-raw>كيف تسيـر الرحلة</h2><ol class="path4">${[['تعرّف حالتك', 'بيانات أساسية بسرية تامة، وأنت تقرر من يراها.'], ['اختبار تنظيم المشاعر', 'ست عبارات تعطيك صورة واضحة عن نقطة البداية.'], ['ثلاث جلسات في الأسبوع', 'جلسة قصيرة ثم تمرين يطبّقها، في الأيام التي تختارها.'], ['قياس الفرق', 'نعيد الاختبار في منتصف الرحلة وعند نهايتها.']].map(([t, d], i) => html`<li><i class="num">${i + 1}</i><h3>${t}</h3><p>${d}</p></li>`)}</ol></section>
<section class="lsec tone"><div class="lsplit">${photo('journal', '50% 50%')}<div><h2 data-raw>أربعة علاجات في برنامج واحـد</h2><dl class="ther">${Object.values(THERAPIES).map(t => html`<dt>${t.name}</dt><dd>${t.about}</dd>`)}</dl></div></div></section>
<section class="lsec"><h2 data-raw>ثمانية أسابيـع، أسبوعًا بأسبوع</h2><ol class="weekl two2">${WEEKS.map((w, i) => html`<li><div><i>${i + 1}</i><span><b>${w.title}</b><small>${w.goal}</small></span></div></li>`)}</ol></section>
<section class="lsec tone"><div class="lsplit rev">${photo('breathe', '14% 30%')}<div><h2 data-raw>خصوصيتك قرارك</h2><p>لا يرى المختص أي نتيجة إلا إذا وافقت، وتستطيع إيقاف ذلك متى شئت. مفكرتك وإجاباتك المكتوبة تبقى على جهازك دائمًا.</p>${s.specialist && html`<p><b>${s.specialist}</b>${s.contact && html`<br>${s.contact}`}</p>`}${DEMO ? '' : html`<button class="btn big" data-act="auth" data-v="register">أنشئ حسابًا</button>`}</div></div></section>
<footer><p>أداة تدريب علاجي ومتابعة، ولا تغني عن الطبيب أو المختص. إذا كنت في خطر فاتصل بالطوارئ${s.emergency && html`: <b dir="ltr">${s.emergency}</b>`} أو توجه إلى أقرب مستشفى.</p>${DEMO && html`<button class="btn text" data-act="resetdemo">أعد ضبط التجربة</button>`}</footer></div>`;
}
const authBox = m => modal(html`<div class="auth">${photo('login', '72% 66%')}<div>${m === 'login' ? html`<form data-form="login"><h2>أهلًا بعودتك</h2>${field('username', 'البريد الإلكتروني', '', { dir: 'ltr', auto: 'username' })}${field('password', 'كلمة المرور', '', { type: 'password', auto: 'current-password' })}<button class="btn big">دخول</button><p>ليس لديك حساب؟ <button type="button" class="link" data-act="auth" data-v="register">أنشئ حسابًا</button></p>${DEMO && html`<p class="fine">للتجربة: <span dir="ltr">admin / demo1234</span></p>`}</form>` : html`<form data-form="register"><h2>أنشئ حسابك</h2>${field('name', 'الاسم أو الرمز المستعار', '', { max: 60, hint: 'لا يلزم اسمك الحقيقي' })}${field('email', 'البريد الإلكتروني', '', { dir: 'ltr', type: 'email', auto: 'email', hint: 'بريدك الحقيقي، للدخول إلى حسابك' })}${field('password', 'كلمة المرور', '', { type: 'password', auto: 'new-password', hint: '8 أحرف على الأقل' })}<button class="btn big">أنشئ الحساب</button><p>لديك حساب؟ <button type="button" class="link" data-act="auth" data-v="login">ادخل</button></p></form>`}</div></div>`, true);
const codeBox = (email, ticket) => modal(html`<form class="center codebox" data-form="verify">${mark('lg')}<h2>أدخل الرمز</h2><p>أرسلناه إلى <b dir="ltr">${email}</b>. إذا لم تجده فابحث في الرسائل غير المرغوبة.</p><input type="hidden" name="ticket" value="${ticket}"><label class="sr" for="code">الرمز من 6 أرقام</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" placeholder="000000"><button class="btn big">تأكيد</button><button type="button" class="btn text" data-act="resend" data-v="${ticket}">أرسل رمزًا جديدًا</button></form>`);
let seq = 0;
function draw(top) {
  if (!S.user) { stopTimer(); keepPhotos(app, () => app.innerHTML = landing()); kashida(app); new Image().src = 'img/login.webp'; return; }
  const [n, a] = S.route, nav = staff() ? adminNav() : userNav, unread = (S.user.messages || []).filter(m => !m.read).length, wait = S.user.role === 'admin' ? (S.adm.users || []).filter(u => u.pay.status === 'pending').length : 0;
  const act = n === 'person' ? 'people' : ['ex', 'session'].includes(n) ? 'program' : n === 'scale' ? 'scales' : n, y = scrollY;
  const body = n === 'prefs' ? userView('prefs') : staff() ? adminView(n) : userView(n, a);
  const focus = String(body).includes('<section class="focus');
  const link = ([h, i, t]) => html`<a href="#${h}" ${act === h ? html`class="on" aria-current="page"` : ''}>${icon(i)}<span class="k">${t}</span>${h === 'inbox' && unread ? html`<em>${unread}</em>` : h === 'finance' && wait ? html`<em>${wait}</em>` : ''}</a>`;
  const tabs = staff() ? [...nav.slice(0, 4).map(([h, i, t]) => [h, i, { overview: 'الرئيسية' }[h] || t]), ['menu', 'more', 'المزيد']] : [userNav[0], userNav[1], ['now', 'pulse', 'الآن'], userNav[4], ['more', 'more', 'المزيد']];
  const tab = ([h, i, t]) => { const on = act === h || (h === 'more' && !tabs.some(x => x[0] === act)), b = html`<i>${on ? solid(i) : icon(i)}${h === 'finance' && wait ? html`<em>${wait}</em>` : ''}</i><span>${t}</span>`; return h === 'menu' ? html`<button data-act="menu">${b}</button>` : html`<a href="#${h}" class="${on ? 'on' : ''}">${b}</a>`; };
  const hs = {}; app.querySelectorAll('[data-hs]').forEach(e => { hs[e.dataset.hs] = e.scrollLeft; });
  keepPhotos(app, () => app.innerHTML = html`${DEMO && html`<div class="demobar"><span>نسخة تجريبية</span><button data-act="demo" data-v="${staff() ? 'sara' : 'admin'}">${icon('swap')}${staff() ? 'واجهة المراجع' : 'لوحة المدير'}</button></div>`}<div class="shell ${staff() ? 'adm' : ''} ${focus ? 'focusing' : ''} ${n === 'home' ? 'ishome' : ''}"><aside><a class="brand" href="#${staff() ? 'overview' : 'home'}">${logo()}${wordmark()}</a><nav>${nav.map(link)}</nav><div class="asidefoot">${!staff() && html`<a class="btn sosb" href="#sos">${icon('wind')} هدّئني</a>`}${link(['prefs', 'user', S.user.name])}</div></aside><div class="col"><header class="topbar"><a href="#${staff() ? 'overview' : 'home'}">${logo()}${wordmark()}</a>${staff() ? html`<a class="iconbtn" href="#prefs" aria-label="حسابي">${icon('user')}</a>` : html`<a class="iconbtn" href="#inbox" aria-label="الرسائل">${icon('bell')}${unread ? html`<em></em>` : ''}</a><a class="sosmini" href="#sos">${icon('wind')} هدّئني</a>`}</header><main id="main" tabindex="-1">${S.user.mustChange && n !== 'prefs' ? html`<a class="note warm" href="#prefs">${icon('key')}<p><b>غيّر كلمة المرور المؤقتة</b>لحماية حسابك.</p>${icon('next')}</a>` : ''}${body}</main></div></div><nav class="tabs">${tabs.map(tab)}</nav>`);
  app.classList.toggle('enter', top === true); kashida(app); app.querySelectorAll('[data-hs]').forEach(e => { if (hs[e.dataset.hs]) e.scrollLeft = hs[e.dataset.hs]; });
  if (top) { scrollTo(0, top === true ? 0 : top); $('#main').focus({ preventScroll: true }); } else if (scrollY !== y) scrollTo(0, y);
}
const render = top => draw(top);
// زر الرجوع يعيدك إلى موضع التمرير نفسه
let here = null, kn = 0; const seen = {}; try { history.scrollRestoration = 'manual'; } catch { /* لا شيء */ }
addEventListener('scroll', () => { if (here && history.state?.k === here) seen[here] = scrollY; }, { passive: true });
async function route() {
  const my = ++seq; stopTimer(); if (!S.keep) closeModal(); S.keep = false; if (!S.user) return draw(true);
  let [n, a] = parse(); const ok = n === 'prefs' || (staff() ? adminHas(n) : n); if (!ok) { n = staff() ? 'overview' : 'home'; a = ''; }
  if (n !== 'calm') S.free = null; if (!staff() && n === 'inbox') { S.user = await api('me.get').catch(() => S.user); }
  if (!staff()) { const g = gate(n); if (g !== n) { n = g; a = ''; } }
  if (staff() && S.user.mustChange) { n = 'prefs'; a = ''; }
  if (staff() && n !== 'prefs') await loadAdmin(n, a);
  if (my !== seq) return; S.route = [n, a]; let k = history.state?.k; const back = k && seen[k]; if (!k) { k = Date.now() + '-' + ++kn; try { history.replaceState({ k }, ''); } catch { /* لا شيء */ } } here = k; draw(back || true);
}
const reload = async () => { await loadAdmin(...S.route); closeModal(); draw(); };
function fail(e) { if (e?.code === 401 && S.user) { S.user = null; location.hash = ''; draw(true); authBox('login'); } if (!e?.code && !(e instanceof Error)) e = new Error('أُلغيت العملية'); console.warn(e); toast(e.message || 'حدث خطأ غير متوقع', 1); }
async function enter(u) { S.user = u; if (!staff()) loadPriv(); S.adm = {}; S.now = null; closeModal(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); await route(); greet(); }
async function greet() { await syncPush(); if (['prefs', 'home', 'overview'].includes(S.route[0])) draw(); setTimeout(nudge, 1200); }
async function toolRedraw() { savePriv(); draw(); }

const acts = {
  close: closeModal, async confirmed() { closeModal(); await confirmBox.fn?.(); }, auth(el) { authBox(el.dataset.v); }, resetdemo: resetDemo, async resend(el) { await api('auth.resend', { ticket: el.dataset.v }); toast('أرسلنا رمزًا جديدًا'); },
  async demo(el) { const r = await api('auth.login', { username: el.dataset.v, password: 'demo1234' }); await enter(r.user); },
  async logout() { await leavePush(); await api('auth.logout'); S.user = null; location.hash = ''; draw(true); },
  menu() { modal(html`<h2>المزيد</h2><div class="list">${[...adminNav().slice(4), ['prefs', 'user', 'حسابي']].map(([h, i, t]) => html`<a class="navrow" href="#${h}">${icon(i)}<span><b>${t}</b></span>${icon('next')}</a>`)}</div>`); },
  zoom(el) { S.zoom = el.dataset.v; store.set('zoom', S.zoom); look(); draw(); },
  rstep(el) { const i = el.closest('.rate').querySelector('input'), unset = el.closest('.rate').dataset.z === '0'; setRate(i, unset ? +i.value : Math.max(0, Math.min(10, +i.value + +el.dataset.v)), true); buzz(); $(`#${i.id}`)?.closest('.rate').querySelector(`[data-v="${el.dataset.v}"]`).focus({ preventScroll: true }); },
  ...userActs(render), ...adminActs(render, reload), ...notifyActs(render),
};
function setRate(i, v, done) {
  const id = i.dataset.rate; i.value = v; rateLive(i.closest('.rate'), v); if (id === 'jlevel') { S.jd.level = v; return; }
  if (id === 'before' || id === 'after') S.now[id] = v; else { S.priv.drafts['e' + S.route[1]][id] = v; savePriv(); } if (done) { const pop = document.activeElement === i; draw(); if (pop) $('#r-' + id)?.focus({ preventScroll: true }); }
}
const forms = { ...userActs(render).forms, ...adminActs(render, reload).forms,
  async login(f) { await enter((await api('auth.login', f)).user); }, async register(f) { const r = await api('auth.register', f); if (r.verify) return codeBox(r.verify, r.ticket); await enter(r.user); toast('أهلًا بك'); }, async verify(f) { await enter((await api('auth.verify', f)).user); toast('تأكد بريدك، أهلًا بك'); },
  async username(f) { S.user = await api('me.username', f); draw(); toast('تغيّر اسم الدخول'); }, async password(f) { const first = S.user.mustChange; S.user = await api('me.password', f); toast('تغيّرت كلمة المرور'); if (first && staff()) location.hash = 'overview'; else draw(); }, async delete(f) { const id = S.user.id; await api('me.delete', f); store.del('pv:' + id); S.user = null; location.hash = ''; draw(true); toast('حُذف حسابك'); },
};
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; const act = el.dataset.act; if (act === 'person' && ev.target.closest('a')) return;
  try {
    if (act.startsWith('t-')) { if ($('#dlg').open && S.jd) { toolAct(act, el, { kind: 'wheel' }, S.jd, async () => { const { wheelView } = await import('./tools.js'); $('#jw').innerHTML = wheelView(S.jd); }); return; } const { tool, st } = currentTool(); if (tool) toolAct(act, el, tool, st, toolRedraw); return; }
    if (Object.hasOwn(acts, act)) { if (el.dataset.busy) return; el.dataset.busy = 1; try { await acts[act](el, ev); } finally { delete el.dataset.busy; } }
  } catch (e) { fail(e); }
});
document.addEventListener('submit', async ev => { const f = ev.target.closest('[data-form]'); if (!f) return; ev.preventDefault(); const b = f.querySelector('button:not([type=button])'); if (b.disabled) return; b.disabled = true; try { await forms[f.dataset.form](Object.fromEntries(new FormData(f))); } catch (e) { fail(e); } finally { b.disabled = false; } });
// لا نسخ ولا حفظ للنصوص والصور. حقول الكتابة والرموز التي ينسخها المدير تبقى تعمل
for (const k of ['copy', 'cut', 'contextmenu', 'dragstart']) document.addEventListener(k, ev => { const n = ev.target.nodeType === 1 ? ev.target : ev.target.parentElement; if (!n?.closest('input, textarea, .sel, .codes, .bigcode')) ev.preventDefault(); });
// مربعات الكتابة تكبر مع النص. المتصفحات الحديثة تفعلها وحدها، وهذا للباقي
if (!CSS.supports('field-sizing', 'content')) {
  const fit = (t, len = t.value.length) => { if (!t.offsetParent) return; if (len < (t._n ?? 0)) { const y = scrollY; t.style.height = 'auto'; t.style.height = t.scrollHeight + 3 + 'px'; if (scrollY !== y) scrollTo(0, y); } else if (t.scrollHeight > t.clientHeight) t.style.height = t.scrollHeight + 3 + 'px'; t._n = len; };
  document.addEventListener('input', ev => ev.target.matches('textarea') && fit(ev.target));
  let q; new MutationObserver(() => { q ||= requestAnimationFrame(() => { q = 0; document.querySelectorAll('textarea').forEach(t => fit(t)); }); }).observe(document.body, { childList: true, subtree: true });
}
let pq; document.addEventListener('input', ev => {
  const t = ev.target, d = t.dataset;
  if (d.rate) setRate(t, +t.value); else if (d.tf) { const { tool, st } = currentTool(); st[d.tf] = t.value; if (tool.letter) refreshLetter(tool, st); savePriv(); } else if (d.draft) { S.priv.drafts['e' + S.route[1]][d.draft] = t.value; savePriv(); } else if (d.now) S.now[d.now] = t.value;
  else if (t.id === 'pq') { S.adm.f.q = t.value; clearTimeout(pq); pq = setTimeout(() => { draw(); const i = $('#pq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); }
});
// السحب بالإصبع: الوجه يتبع مكان اللمس، والتمرير العمودي يبقى للصفحة
let drag = null; const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* لا شيء */ } };
const slide = x => { const r = drag.box.getBoundingClientRect(), v = Math.max(0, Math.min(10, Math.round((r.right - 18 - x) / (r.width - 36) * 10))); if (v !== drag.v) { drag.v = v; setRate(drag.i, v); buzz(6); } };
document.addEventListener('pointerdown', ev => { document.documentElement.classList.remove('kb'); const box = ev.target.closest?.('.rs'); if (!box || ev.button) return; ev.preventDefault(); drag = { box, i: box.querySelector('input'), id: ev.pointerId, x: ev.clientX, on: false }; box.closest('.rate').classList.add('drag'); });
document.addEventListener('pointermove', ev => { if (drag?.id !== ev.pointerId) return; if (!drag.on && Math.abs(ev.clientX - drag.x) < 4) return; if (!drag.on) { drag.on = true; try { drag.box.setPointerCapture(ev.pointerId); } catch { /* لا شيء */ } } slide(ev.clientX); });
const drop = ev => { if (drag?.id !== ev.pointerId) return; const d = drag; if (ev.type === 'pointerup') slide(ev.clientX); drag = null; d.box.closest('.rate')?.classList.remove('drag'); if (d.v !== undefined) setRate(d.i, d.v, true); };
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
document.addEventListener('keydown', ev => { if (ev.key === 'Tab' || ev.key.startsWith('Arrow')) document.documentElement.classList.add('kb'); });
document.addEventListener('click', ev => { if (ev.target.closest?.('.btn,.iconbtn,.chip,.answer,.mood,.petal,.opt,.navrow,.plan button,.checkrow,.toggle,.tabs a,.tabs button')) buzz(); });
// متابعة طلب التفعيل وحدها: المشارك ينفتح له البرنامج، والمدير يصله الطلب بلا تحديث للصفحة
async function watch() {
  const u = S.user; if (document.hidden || !u) return;
  if (u.role === 'user' && u.pay.status === 'pending') { const me = await api('me.get'); if (S.user !== u || me.pay.status === 'pending') return; S.user = me; if (['activate', 'home', 'program'].includes(S.route[0]) && !$('#dlg').open) draw(); toast(me.active ? 'تم التفعيل. البرنامج مفتوح لك الآن' : 'وصل رد الإدارة على طلبك'); }
  else if (u.role === 'admin' && S.adm.users) { const old = new Set(S.adm.users.filter(x => x.pay.status === 'pending').map(x => x.id)), { users } = await api('admin.list'); if (S.user !== u) return; const fresh = users.filter(x => x.pay.status === 'pending' && !old.has(x.id)); if (!fresh.length) return; S.adm.users = users; if (['overview', 'finance'].includes(S.route[0]) && !$('#dlg').open && !document.activeElement?.matches('input,textarea,select')) draw(); toast(`طلب تفعيل جديد: ${fresh[0].name}`); }
}
setInterval(() => watch().catch(() => {}), 15000); document.addEventListener('visibilitychange', () => watch().catch(() => {}));
document.addEventListener('change', async ev => {
  const t = ev.target; try {
    if (t.dataset.rate) { setRate(t, +t.value, true); return; }
    if (t.id === 'rat') await remindAt(t.value); else if (t.id === 'po') { S.adm.f.o = t.value; draw(); } else if (t.id === 'headFont' || t.id === 'bodyFont') applyFonts($('#headFont').value, $('#bodyFont').value);
    else if (t.id === 'fontfile' && t.files[0]) { const face = new FontFace('Trial', await t.files[0].arrayBuffer()); await face.load(); document.fonts.add(face); applyFonts('Trial', 'Trial'); toast('هذا شكل المنصة بخطك'); }
    else if (t.id === 'restore' && t.files[0]) { let o; try { o = JSON.parse(await t.files[0].text()); } catch { o = null; } if (!o || !Array.isArray(o.journal) || !Array.isArray(o.checkins)) throw new Error('هذا الملف ليس نسخة من بيانات المنصة'); t.value = ''; confirmBox('استرجاع النسخة؟', `تحل محل بياناتك الخاصة الحالية على هذا الجهاز. فيها ${o.journal.length} تسجيلًا.`, 'استرجع', () => { store.set('pv:' + S.user.id, JSON.stringify(o)); loadPriv(); draw(); toast('استُرجعت البيانات'); }, false); }
  } catch (e) { fail(t.id === 'fontfile' ? new Error('تعذر قراءة ملف الخط. جرّب OTF أو TTF أو WOFF2') : e); }
});
const tip = $('#tip'), show = e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip.className = ''; return; } tip.textContent = t.dataset.tip; tip.className = 'on'; const r = t.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (r.top > 50 ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + 'px'; };
document.addEventListener('pointerover', show); document.addEventListener('focusin', show); addEventListener('scroll', () => tip.className = '', { passive: true });
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg' && !e.target.querySelector('.ask1')) closeModal(); }); $('#dlg').addEventListener('close', () => { S.jd = null; });
watchPush(render);
addEventListener('hashchange', () => route().catch(fail));
(async () => {
  try { S.info = await api('public.info'); applyFonts(S.info.settings.headFont, S.info.settings.bodyFont); if (!DEMO) document.title = `${S.info.settings.platformName} ${TAGLINE}`; try { S.user = await api('me.get'); } catch (e) { if (e.code !== 401) throw e; } if (S.user && !staff()) loadPriv(); await route(); if (S.user) greet(); }
  catch (e) { console.error(e); app.innerHTML = html`<div class="boot"><p>${e.message}</p><button class="btn" id="retry">حاول مجددًا</button></div>`; $('#retry').onclick = () => location.reload(); }
})();
