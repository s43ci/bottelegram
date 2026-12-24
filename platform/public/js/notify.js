// التثبيت كتطبيق وإشعارات الجهاز
import { html, duo, icon, field, toggle, toast, modal, closeModal, $ } from './ui.js';
import { S, api } from './state.js';
import { DEMO, store } from './api.js';
const ua = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), DROID = /Android/.test(ua);
const INAPP = /Telegram|Instagram|FBAN|FBAV|; wv\)|Snapchat|TikTok/i.test(ua) || !!window.TelegramWebviewProxy;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
let ready, prompt = null; export const N = { state: 'load' };
if (!DEMO) {
  if ('serviceWorker' in navigator) ready = navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).catch(() => null);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (S.user) nudge(); });
  addEventListener('appinstalled', () => { prompt = null; store.set('installed', '1'); toast('ثُبّت التطبيق على جهازك'); });
}
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const same = (a, b) => a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
const flag = () => 'push:' + S.user.id, offKey = () => 'pushoff:' + S.user.id;
async function subscribe() {
  const reg = await ready; if (!reg) throw new Error('تعذر تجهيز الإشعارات. أعد تحميل الصفحة ثم حاول');
  const key = bytes(S.info.push); let sub = await reg.pushManager.getSubscription(), old;
  if (sub && !same(sub.options.applicationServerKey, key)) { old = sub.endpoint; await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => { throw new Error('المتصفح رفض تسجيل الإشعارات. جرّب Chrome أو Edge وتأكد من الإنترنت'); });
  let u = await api('me.pushOn', { sub: sub.toJSON(), old, tz: tz() });
  if (u.renew) { await sub.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); u = await api('me.pushOn', { sub: sub.toJSON(), tz: tz() }); }
  S.user = u; store.set(flag(), '1');
}
// تُستدعى عند كل دخول: تعرف الحالة، وتجدد التسجيل إذا كان مفعّلًا
export async function syncPush() {
  if (DEMO) { N.state = 'demo'; return; } if (!S.user) return;
  if (!isSecureContext) N.state = 'insecure'; else if (IOS && !standalone()) N.state = 'ios'; else if (!S.info.push || !('PushManager' in window) || !('Notification' in window)) N.state = INAPP ? 'inapp' : 'none';
  else if (Notification.permission === 'denied') N.state = 'denied';
  else if (Notification.permission === 'granted' && store.get(flag()) === '1') { try { await subscribe(); N.state = 'on'; } catch { N.state = 'off'; } } else N.state = 'off';
}
export async function leavePush() { // قبل الخروج، حتى لا تصل إشعارات الحساب لمن يستعمل الجهاز بعده
  if (DEMO || N.state !== 'on') return; const sub = await (await ready)?.pushManager.getSubscription(); if (sub) await api('me.pushOff', { endpoint: sub.endpoint }).catch(() => {});
}
const INSTALL = () => !DEMO && !standalone() && (prompt || IOS || INAPP);
const iosSteps = html`<ol class="steps"><li>افتح الرابط في Safari، ثم المس زر المشاركة أسفل الشاشة.</li><li>اختر «إضافة إلى الشاشة الرئيسية».</li><li>افتح المنصة من أيقونتها الجديدة، ثم فعّل الإشعارات.</li></ol>`;
const MSG = {
  demo: 'هذه نسخة تجربة داخل صفحة، والمتصفح لا يسمح لها بالإشعارات ولا بالتثبيت. تعمل عندما توضع المنصة على رابطها الخاص.', insecure: 'الإشعارات تحتاج رابطًا آمنًا يبدأ بـ https.', none: 'هذا المتصفح لا يدعم الإشعارات. افتح المنصة في Chrome أو Edge.',
  inapp: 'أنت داخل متصفح تطبيق آخر. افتح القائمة واختر «فتح في Chrome»، ثم فعّل الإشعارات.', denied: 'الإشعارات محظورة لهذا الموقع. المس القفل بجانب الرابط، ثم الأذونات، ثم اسمح بالإشعارات وأعد التحميل.',
};
export function notifyPanel() {
  const st = N.state, on = st === 'on', r = S.user.remind, user = S.user.role === 'user';
  return html`<section class="panel" id="npanel"><div class="row between"><h2>الإشعارات</h2>${on && html`<span class="tag low">تعمل</span>`}</div>${toggle('pushsw', on, on ? 'مفعّلة على هذا الجهاز' : 'موقوفة على هذا الجهاز', user ? 'رسائل المختص والتذكير اليومي، حتى والمنصة مغلقة.' : 'طلبات التفعيل والتنبيهات، حتى والمنصة مغلقة.')}
${on ? html`${user && html`<div class="remind">${toggle('remind', r.on, 'تذكير يومي', 'لا يصلك إذا أنجزت تمرين اليوم.')}${r.on && field('rat', 'وقت التذكير', r.at, { type: 'time' })}</div>`}<button class="btn ghost" data-act="pushtest">${icon('bell')} جرّب إشعارًا</button>`
    : st === 'ios' ? html`<p>على iPhone تعمل الإشعارات بعد إضافة المنصة إلى الشاشة الرئيسية:</p>${iosSteps}` : MSG[st] && html`<p class="muted">${MSG[st]}</p>`}</section>
${INSTALL() && !IOS && prompt && html`<section class="panel"><h2>التطبيق</h2><p>ثبّت المنصة على هذا الجهاز لتفتحها من أيقونتها بلا متصفح.</p><button class="btn" data-act="install">${icon('down')} ثبّت التطبيق</button></section>`}`;
}
// شريط ثابت في الرئيسية: يبقى حتى تُفعّل الإشعارات، ولا يختفي إلا إذا أوقفها صاحبها من الإعدادات
export function notifyBar() {
  const st = N.state; if (['on', 'load', 'none', 'insecure'].includes(st) || store.get(offKey()) === '1') return '';
  const t = { ios: ['فعّل الإشعارات على iPhone', 'أضف المنصة إلى شاشتك أولًا، خطوتان فقط.', 'أرني'], inapp: ['الإشعارات لا تعمل هنا', 'افتح المنصة في Chrome لتفعيلها.', 'كيف؟'], denied: ['الإشعارات محظورة', 'اسمح بها من إعدادات الموقع لتصلك الرسائل.', 'كيف؟'] }[st] || ['فعّل الإشعارات', S.user.role === 'user' ? 'لتصلك رسائل المختص وتذكير تمرينك.' : 'ليصلك كل طلب تفعيل فورًا.', 'فعّل'];
  return html`<section class="nbar">${duo('bell')}<p><b>${t[0]}</b>${t[1]}</p>${['off', 'demo'].includes(st) ? html`<button class="btn sm" data-act="pushon">${t[2]}</button>` : html`<a class="btn sm" href="#prefs">${t[2]}</a>`}</section>`;
}
const snooze = k => store.set('later:' + k, String(Date.now())), due = k => Date.now() - Number(store.get('later:' + k) || 0) > 3 * 864e5;
const sheet = (face, h, body, btn, k) => modal(html`<div class="center ask1"><span class="hey">${duo(face)}</span><h2>${h}</h2>${body}${btn}<button class="btn text" data-act="later" data-k="${k}">لاحقًا</button></div>`);
// يظهر وحده بعد الدخول: التثبيت أولًا ثم الإشعارات
export function nudge() {
  if (DEMO || !S.user || $('#dlg').open || document.querySelector('.focusing')) return;
  if (INSTALL() && due('install')) {
    if (prompt) return sheet('joy', DROID ? 'ثبّتها على هاتفك' : 'ثبّتها على جهازك', html`<p>تفتح بلمسة واحدة من الشاشة الرئيسية، مثل أي تطبيق.</p>`, html`<button class="btn big" data-act="install">ثبّت التطبيق</button>`, 'install');
    if (IOS) return sheet('joy', 'أضفها إلى شاشتك', iosSteps, html`<button class="btn big" data-act="later" data-k="install">فهمت</button>`, 'install');
    if (INAPP) return sheet('surprise', 'افتحها في Chrome', html`<p>${MSG.inapp}</p>`, html`<button class="btn big" data-act="later" data-k="install">فهمت</button>`, 'install');
  }
  if (N.state === 'off' && store.get(offKey()) !== '1' && due('push')) sheet('joy', 'نذكّرك كل يوم؟', html`<p>${S.user.role === 'user' ? 'تذكير واحد بوقت تختاره، ورسائل المختص عندما تصل. النص عام ولا يكشف شيئًا على شاشة القفل.' : 'يصلك كل طلب تفعيل وكل تنبيه عن مشارك فورًا.'}</p>`, html`<button class="btn big" data-act="pushon">فعّل الإشعارات</button>`, 'push');
}
export const notifyActs = render => ({
  async install() { if (!prompt) return; const p = prompt; prompt = null; closeModal(); await p.prompt(); const c = await p.userChoice; if (c.outcome !== 'accepted') snooze('install'); render(); setTimeout(nudge, 900); },
  async pushon() {
    if (N.state !== 'off') throw new Error(N.state === 'ios' ? 'أضف المنصة إلى الشاشة الرئيسية أولًا، والخطوات هنا' : N.state === 'demo' ? 'تعمل بعد رفع المنصة على رابطها الخاص' : MSG[N.state] || 'انتظر لحظة ثم حاول'); store.del(offKey());
    const ok = await Notification.requestPermission(); if (ok !== 'granted') { snooze('push'); closeModal(); await syncPush(); render(); throw new Error(ok === 'denied' ? 'حظر المتصفح الإشعارات. اسمح بها من إعدادات الموقع' : 'لم تُفعّل الإشعارات'); }
    await subscribe(); N.state = 'on'; closeModal(); render(); await api('me.pushTest'); toast('أرسلنا لك إشعارًا الآن');
  },
  async pushsw() { await (N.state === 'on' ? this.pushoff() : this.pushon()); },
  async pushtest() { await api('me.pushTest'); toast('أُرسل الإشعار'); },
  async pushoff() { await leavePush(); store.del(flag()); store.set(offKey(), '1'); N.state = 'off'; render(); toast('أُوقفت الإشعارات على هذا الجهاز'); },
  async remind() { S.user = await api('me.remind', { ...S.user.remind, on: !S.user.remind.on, tz: tz() }); render(); },
  later(el) { snooze(el.dataset.k); closeModal(); setTimeout(nudge, 700); },
});
// إذا سمح بها من إعدادات المتصفح أو منعها، تتحدث الحالة وحدها
export function watchPush(render) {
  if (DEMO || !navigator.permissions) return;
  navigator.permissions.query({ name: 'notifications' }).then(p => { p.onchange = async () => { if (!S.user) return; const was = N.state; if (p.state === 'granted' && was === 'denied' && store.get(offKey()) !== '1') store.set(flag(), '1'); await syncPush(); if (N.state !== was) { render(); if (was === 'denied' && N.state === 'on') toast('الإشعارات تعمل الآن'); } }; }).catch(() => {});
}
export async function remindAt(v) { if (!v) return; S.user = await api('me.remind', { on: true, at: v, tz: tz() }); toast('تغيّر وقت التذكير'); }
