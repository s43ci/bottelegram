import { html, icon, art, scene, field, toast, modal, closeModal, confirmBox, $ } from './ui.js';
import { S, api, loadPriv, savePriv, applyFonts } from './state.js';
import { DEMO, store, resetDemo } from './api.js';
import { userNav, userView, userActs, currentTool } from './user.js';
import { adminNav, adminView, adminActs, adminHas, loadAdmin } from './admin.js';
import { toolAct, stopTimer, refreshLetter } from './tools.js';
import { IMAGES } from './images.js';

const app = $('#app'), staff = () => S.user && S.user.role !== 'user', parse = () => { const h = location.hash.slice(1), i = h.indexOf('-'); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; };
const logo = (c = '') => html`<svg class="logo ${c}" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12"/><circle cx="26" cy="15" r="6"/><path d="M7 25c5 0 5-4 9-4s5 4 9 4 4-2 8-2M9 31c4 0 4-3 8-3s4 3 8 3 3-1 6-1"/></svg>`;
S.theme = store.get('theme') || ''; S.zoom = store.get('zoom') || '1';
const look = () => { const r = document.documentElement; if (S.theme) r.dataset.theme = S.theme; r.style.setProperty('--zoom', S.zoom); }; look();

function landing() {
  const s = S.info.settings, W = [['storm', 'صعوبة تنظيم الانفعالات', 'حين يقودك الشعور قبل أن تفكر'], ['wave', 'القلق', 'موج يرتفع قبل أن يحدث شيء'], ['flame', 'الغضب', 'شرارة صغيرة تكبر بسرعة'], ['rain', 'المزاج الحزين', 'غيمة ثقيلة تطول']];
  return html`<div class="land"><nav>${logo()}<b>${s.platformName}</b><button class="btn ghost" data-act="auth" data-v="login">دخول</button></nav>
<section class="lhero">${art('hero', scene(.4))}<div><h1>العاصفة تمر، وأنت تتعلم كيف تعبرها</h1><p>قِس انفعالك، ثم تدرّب على 24 تمرينًا من العلاج المعرفي السلوكي والجدلي السلوكي، خلال 8 أسابيع.</p><div class="row">${DEMO ? html`<button class="btn big" data-act="demo" data-v="sara">جرّب كمشارك</button><button class="btn big light" data-act="demo" data-v="admin">جرّب كمدير</button>` : html`<button class="btn big" data-act="auth" data-v="register">ابدأ الآن</button>`}</div>${DEMO && html`<p class="fine">نسخة تجريبية ببيانات خيالية، تُحفظ في متصفحك فقط. لا تُدخل بيانات مرضى حقيقية.</p>`}</div></section>
<section class="lsec"><h2>أي طقس يشبهك اليوم؟</h2><div class="weather">${W.map(([k, t, d]) => html`<figure>${art(k, icon(k))}<figcaption><b>${t}</b><span>${d}</span></figcaption></figure>`)}</div></section>
<section class="lsec split">${art('journal', '')}<div><h2>ثلاث خطوات واضحة</h2><ol class="steps"><li><b>قِس.</b> ست عبارات لكل مقياس، والنتيجة فورية.</li><li><b>تدرّب.</b> ثلاثة تمارين كل أسبوع، تفتح واحدًا بعد الآخر.</li><li><b>قارن.</b> تقرير يبيّن القبلي والبعدي وكم هبطت شدتك.</li></ol></div></section>
<section class="lsec split rev">${art('session', '')}<div><h2>المختص معك، بإذنك فقط</h2><p>لا يرى المختص أي نتيجة إلا إذا وافقت. مفكرتك وإجاباتك المكتوبة تبقى على جهازك دائمًا.</p>${s.specialist && html`<p><b>${s.specialist}</b>${s.contact && html`، ${s.contact}`}</p>`}<button class="btn" data-act="auth" data-v="register">أنشئ حسابًا</button></div></section>
<footer><p>أداة تدريب ومتابعة، ولا تغني عن المختص. إذا كنت في خطر فاتصل بالطوارئ${s.emergency && html`: <b dir="ltr">${s.emergency}</b>`} أو توجه إلى أقرب مستشفى.</p>${DEMO && html`<button class="btn ghost sm" data-act="resetdemo">أعد ضبط التجربة</button>`}</footer></div>`;
}
const authBox = m => modal(html`<div class="auth">${IMAGES.login && html`<img src="${IMAGES.login}" alt="">`}<div>${m === 'login' ? html`<form data-form="login"><h2>أهلًا بعودتك</h2>${field('username', 'اسم الدخول', '', { dir: 'ltr', auto: 'username' })}${field('password', 'كلمة المرور', '', { type: 'password', auto: 'current-password' })}<button class="btn big">دخول</button><p>ليس لديك حساب؟ <button type="button" class="link" data-act="auth" data-v="register">أنشئ حسابًا</button></p>${DEMO && html`<p class="fine">للتجربة: <span dir="ltr">admin / demo1234</span></p>`}</form>` : html`<form data-form="register"><h2>ابدأ بخطوة صغيرة</h2>${field('name', 'الاسم أو الرمز المستعار', '', { max: 60, hint: 'لا يلزم اسمك الحقيقي' })}${field('username', 'اسم الدخول', '', { dir: 'ltr', auto: 'username', hint: 'أحرف إنكليزية أو أرقام' })}${field('password', 'كلمة المرور', '', { type: 'password', auto: 'new-password', hint: '8 أحرف على الأقل' })}<button class="btn big">أنشئ الحساب</button><p>لديك حساب؟ <button type="button" class="link" data-act="auth" data-v="login">ادخل</button></p></form>`}</div></div>`, true);

let seq = 0;
function draw(top) {
  if (!S.user) { stopTimer(); app.innerHTML = landing(); return; }
  const [n, a] = S.route, nav = staff() ? adminNav() : userNav, focus = !staff() && ['ex', 'calm', 'session', 'now', 'sos'].includes(n), unread = (S.user.messages || []).filter(m => !m.read).length;
  const act = n === 'person' ? 'people' : ['ex', 'session'].includes(n) ? 'program' : n === 'scale' ? 'scales' : n, y = scrollY;
  const body = n === 'prefs' ? userView('prefs') : staff() ? adminView(n) : userView(n, a);
  const link = ([h, i, t]) => html`<a href="#${h}" ${act === h ? html`class="on" aria-current="page"` : ''}>${icon(i)}<span>${t}</span>${h === 'inbox' && unread ? html`<em>${unread}</em>` : ''}</a>`;
  const tabs = staff() ? [...nav.slice(0, 4).map(([h, i, t]) => [h, i, t.split(' ')[0]]), ['menu', 'more', 'المزيد']] : [userNav[0], userNav[3], ['now', 'pulse', 'الآن'], userNav[4], ['more', 'more', 'المزيد']];
  app.innerHTML = html`${DEMO && html`<div class="demobar"><span>نسخة تجريبية</span><button data-act="demo" data-v="${staff() ? 'sara' : 'admin'}">${staff() ? 'انتقل إلى واجهة المشارك' : 'انتقل إلى لوحة المدير'}</button></div>`}<div class="shell ${staff() ? 'adm' : ''} ${focus ? 'focusing' : ''}"><aside><a class="brand" href="#${staff() ? 'overview' : 'home'}">${logo()}<b>${S.info.settings.platformName}</b></a><nav>${nav.map(link)}</nav><div class="asidefoot">${link(['prefs', 'user', S.user.name])}</div></aside><main id="main" tabindex="-1">${S.user.mustChange && n !== 'prefs' ? html`<a class="note warm" href="#prefs">${icon('key')}<p><b>غيّر كلمة المرور المؤقتة</b> لحماية حسابك.</p></a>` : ''}${body}</main></div>${!staff() && !['sos', 'calm'].includes(n) ? html`<a class="sos" href="#sos">${icon('wind')}<span>هدّئني</span></a>` : ''}<nav class="tabs">${tabs.map(([h, i, t]) => h === 'menu' ? html`<button data-act="menu">${icon(i)}<span>${t}</span></button>` : html`<a href="#${h}" class="${act === h ? 'on' : ''} ${h === 'now' ? 'mid' : ''}">${icon(i)}<span>${t}</span></a>`)}</nav>`;
  if (top) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); } else scrollTo(0, y);
}
const render = top => draw(top);
async function route() {
  const my = ++seq; stopTimer(); if (!S.keep) closeModal(); S.keep = false; if (!S.user) return draw(true);
  let [n, a] = parse(); const ok = n === 'prefs' || (staff() ? adminHas(n) : n); if (!ok) { n = staff() ? 'overview' : 'home'; a = ''; }
  if (n !== 'calm') S.free = null; if (!staff() && n === 'inbox') { S.user = await api('me.get').catch(() => S.user); }
  if (staff() && n !== 'prefs') await loadAdmin(n, a);
  if (my !== seq) return; S.route = [n, a]; draw(true);
}
const reload = async () => { await loadAdmin(...S.route); closeModal(); draw(); };
function fail(e) { if (e?.code === 401 && S.user) { S.user = null; location.hash = ''; draw(true); authBox('login'); } if (!e?.code && !(e instanceof Error)) e = new Error('أُلغيت العملية'); console.warn(e); toast(e.message || 'حدث خطأ غير متوقع', 1); }
async function enter(u) { S.user = u; if (!staff()) loadPriv(); S.adm = {}; S.now = null; closeModal(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); await route(); }
async function toolRedraw() { savePriv(); draw(); }

const acts = {
  close: closeModal, async confirmed() { closeModal(); await confirmBox.fn?.(); }, auth(el) { authBox(el.dataset.v); }, resetdemo: resetDemo,
  async demo(el) { const r = await api('auth.login', { username: el.dataset.v, password: 'demo1234' }); await enter(r.user); },
  async logout() { await api('auth.logout'); S.user = null; location.hash = ''; draw(true); },
  menu() { modal(html`<h2>القائمة</h2><div class="morelist">${[...adminNav().slice(4), ['prefs', 'user', 'حسابي']].map(([h, i, t]) => html`<a href="#${h}">${icon(i)}<b>${t}</b>${icon('next')}</a>`)}</div>`); },
  theme(el) { S.theme = el.dataset.v; store.set('theme', S.theme); if (!S.theme) delete document.documentElement.dataset.theme; look(); draw(); }, zoom(el) { S.zoom = el.dataset.v; store.set('zoom', S.zoom); look(); draw(); },
  rate(el) { const { id } = el.dataset, v = +el.dataset.v; if (id === 'jlevel') { S.jd.level = v; el.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); }); return; } if (id === 'before' || id === 'after') S.now[id] = v; else { S.priv.drafts['e' + S.route[1]][id] = v; savePriv(); } draw(); },
  ...userActs(render), ...adminActs(render, reload),
};
const forms = { ...userActs(render).forms, ...adminActs(render, reload).forms,
  async login(f) { await enter((await api('auth.login', f)).user); }, async register(f) { await enter((await api('auth.register', f)).user); toast('أهلًا بك'); },
  async password(f) { const u = await api('me.password', f); S.user = u; draw(); toast('تغيّرت كلمة المرور'); }, async delete(f) { const id = S.user.id; await api('me.delete', f); store.del('pv:' + id); S.user = null; location.hash = ''; draw(true); toast('حُذف حسابك'); },
};
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; const act = el.dataset.act; if (act === 'person' && ev.target.closest('a')) return;
  try {
    if (act.startsWith('t-')) { if ($('#dlg').open && S.jd) { toolAct(act, el, { kind: 'wheel' }, S.jd, async () => { const { wheelView } = await import('./tools.js'); $('#jw').innerHTML = wheelView(S.jd); }); return; } const { tool, st } = currentTool(); if (tool) toolAct(act, el, tool, st, toolRedraw); return; }
    if (Object.hasOwn(acts, act)) { if (el.dataset.busy) return; el.dataset.busy = 1; try { await acts[act](el, ev); } finally { delete el.dataset.busy; } }
  } catch (e) { fail(e); }
});
document.addEventListener('submit', async ev => { const f = ev.target.closest('[data-form]'); if (!f) return; ev.preventDefault(); const b = f.querySelector('button:not([type=button])'); if (b.disabled) return; b.disabled = true; try { await forms[f.dataset.form](Object.fromEntries(new FormData(f))); } catch (e) { fail(e); } finally { b.disabled = false; } });
let pq; document.addEventListener('input', ev => {
  const t = ev.target, d = t.dataset;
  if (d.tf) { const { tool, st } = currentTool(); st[d.tf] = t.value; if (tool.letter) refreshLetter(tool, st); savePriv(); } else if (d.draft) { S.priv.drafts['e' + S.route[1]][d.draft] = t.value; savePriv(); } else if (d.now) S.now[d.now] = t.value;
  else if (t.id === 'pq') { S.adm.f.q = t.value; clearTimeout(pq); pq = setTimeout(() => { draw(); const i = $('#pq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); }
});
document.addEventListener('change', async ev => {
  const t = ev.target; try {
    if (t.id === 'po') { S.adm.f.o = t.value; draw(); } else if (t.id === 'headFont' || t.id === 'bodyFont') applyFonts($('#headFont').value, $('#bodyFont').value);
    else if (t.id === 'fontfile' && t.files[0]) { const face = new FontFace('Trial', await t.files[0].arrayBuffer()); await face.load(); document.fonts.add(face); applyFonts('Trial', 'Trial'); toast('هذا شكل المنصة بخطك'); }
    else if (t.id === 'restore' && t.files[0]) { let o; try { o = JSON.parse(await t.files[0].text()); } catch { o = null; } if (!o || !Array.isArray(o.journal) || !Array.isArray(o.checkins)) throw new Error('هذا الملف ليس نسخة من بيانات المنصة'); t.value = ''; confirmBox('استرجاع النسخة؟', `تحل محل بياناتك الخاصة الحالية على هذا الجهاز. فيها ${o.journal.length} تسجيلًا.`, 'استرجع', () => { store.set('pv:' + S.user.id, JSON.stringify(o)); loadPriv(); draw(); toast('استُرجعت البيانات'); }, false); }
  } catch (e) { fail(t.id === 'fontfile' ? new Error('تعذر قراءة ملف الخط. جرّب OTF أو TTF أو WOFF2') : e); }
});
const tip = $('#tip'), show = e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip.className = ''; return; } tip.textContent = t.dataset.tip; tip.className = 'on'; const r = t.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (r.top > 50 ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + 'px'; };
document.addEventListener('pointerover', show); document.addEventListener('focusin', show); addEventListener('scroll', () => tip.className = '', { passive: true });
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') closeModal(); }); $('#dlg').addEventListener('close', () => { S.jd = null; });
addEventListener('hashchange', () => route().catch(fail));
(async () => {
  try { S.info = await api('public.info'); applyFonts(S.info.settings.headFont, S.info.settings.bodyFont); if (!DEMO) document.title = S.info.settings.platformName; try { S.user = await api('me.get'); } catch (e) { if (e.code !== 401) throw e; } if (S.user && !staff()) loadPriv(); await route(); }
  catch (e) { console.error(e); app.innerHTML = html`<div class="boot"><p>${e.message}</p><button class="btn" id="retry">حاول مجددًا</button></div>`; $('#retry').onclick = () => location.reload(); }
})();
