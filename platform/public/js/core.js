// نواة المنصة: كل القواعد والصلاحيات هنا. تعمل نفسها على الخادم (SQLite) وفي النسخة التجريبية (المتصفح).
import { EXERCISES, SCALES, DAYS } from './content.js';

export const LEVEL = p => p < 25 ? 'low' : p < 60 ? 'mid' : 'high';
export const DEFAULTS = {
  platformName: 'وعي', specialist: '', contact: '', emergency: '',
  requirePrepay: false, pace: false, price: 50000, currency: 'د.ع', accessDays: 70, payInfo: '',
  headFont: 'IBM Plex Sans Arabic', bodyFont: 'IBM Plex Sans Arabic', announcement: '',
};
const DAY = 864e5;
const err = (msg, code = 400) => Object.assign(new Error(msg), { public: true, code });
// تُحذف محارف التحكم وقلب الاتجاه، لأنها تُستعمل لتزييف الأسماء
const str = (v, max = 300) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, max) : '';
const int = (v, lo, hi) => { const n = num(v, lo, hi); if (!Number.isInteger(n)) throw err('قيمة غير صالحة'); return n; };
const num = (v, lo, hi) => { const n = Number(v); if (v === null || v === '' || !Number.isFinite(n) || n < lo || n > hi) throw err('قيمة غير صالحة'); return n; };

// —— حسابات التقرير ——
export const scaleOf = id => SCALES.find(s => s.id === id);
export function prePost(progress, id) {
  const r = progress.scales?.[id] || [];
  return r.length ? { pre: r[0], post: r.length > 1 ? r.at(-1) : null, n: r.length } : null;
}
// —— الرحلة: 24 يومًا علاجيًا، في كل يوم جلسة ثم تمارينها ——
const fmts = {}; const fmtOf = tz => fmts[tz] ||= new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
export const TAGLINE = 'للتنظيم الانفعالي';
export const dayKey = (t, tz = 'Asia/Baghdad') => { const [y, m, d] = fmtOf(tz).format(t).split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
export const weekday = k => (k + 4) % 7; // 0 = الأحد
export const PLAN_DAYS = [0, 2, 4];
export function journey(p, plan, now = Date.now(), pace = true) {
  const days = DAYS.map(d => {
    const at = [p.sessions?.[d.n], ...d.ex.map(e => p.exercises?.[e.id]?.at)], done = at.every(Boolean);
    return { ...d, sess: !!at[0], done, at: done ? Math.max(...at) : null };
  });
  const cur = days.find(d => !d.done) || null, prev = cur && days[cur.n - 2], pick = plan?.days?.length ? plan.days : PLAN_DAYS; let opens = null;
  if (prev && pace && !cur.sess) { opens = dayKey(prev.at, plan?.tz) + 1; while (!pick.includes(weekday(opens))) opens++; }
  return { days, cur, free: !pace, open: !!cur && (opens === null || dayKey(now, plan?.tz) >= opens), opens, done: days.filter(d => d.done).length };
}
export const currentWeek = p => journey(p).cur?.week || 8;
export const canExercise = (p, j, id) => { if (p.exercises?.[id] || j.free) return true; const d = j.cur; if (!d || !j.open || !d.sess) return false; const next = d.ex.find(e => !p.exercises?.[e.id]); return next?.id === id; };
export const stageOf = (p, plan) => !p.scales?.reg?.length ? 'new' : !plan ? 'plan' : journey(p).cur ? 'active' : 'done';
// إعادة اختبار تنظيم المشاعر: بعد الأسبوع الرابع، وبعد الختام
export function retest(p) { const j = journey(p), last = p.scales?.reg?.at(-1)?.at || 0; for (const [n, k] of [[24, 'end'], [12, 'mid']]) if (j.days[n - 1].done) return last < j.days[n - 1].at ? k : null; return null; }
export function report(progress) {
  const done = EXERCISES.filter(e => progress.exercises?.[e.id]);
  const sess = DAYS.filter(d => progress.sessions?.[d.n]).length;
  const drops = done.map(e => progress.exercises[e.id].pre - progress.exercises[e.id].post);
  const avgDrop = drops.length ? drops.reduce((a, b) => a + b, 0) / drops.length : 0;
  const elevated = SCALES.filter(s => !s.positive).map(s => ({ s, r: prePost(progress, s.id) })).filter(x => x.r && x.r.pre.pct >= 25);
  const retested = elevated.filter(x => x.r.post);
  const recovered = x => x.r.post && (x.r.post.pct < 25 || (x.r.pre.pct - x.r.post.pct) / x.r.pre.pct >= .4);
  const measured = SCALES.some(s => prePost(progress, s.id)?.post);
  const criteria = [
    { ok: done.length >= 24, text: 'إنجاز 24 تمرينًا على الأقل', now: `${done.length} من ${EXERCISES.length}` },
    { ok: measured && elevated.every(recovered), text: 'نزول كل مقياس كان مرتفعًا إلى أقل من 25%، أو انخفاضه 40% فأكثر عن البداية',
      now: elevated.length ? `${elevated.filter(recovered).length} من ${elevated.length} مقاييس` : measured ? 'لا مقاييس مرتفعة' : 'يحتاج قياسًا بعديًا' },
    { ok: drops.length > 0 && avgDrop >= 2, text: 'متوسط هبوط شدة الانفعال بعد التمرين نقطتان فأكثر', now: drops.length ? `${avgDrop.toFixed(1)} نقطة` : 'لا بيانات بعد' },
  ];
  const improving = retested.some(x => (x.r.pre.pct - x.r.post.pct) / x.r.pre.pct >= .15) || (done.length >= 6 && avgDrop >= 1);
  const verdict = criteria.every(c => c.ok) ? 'recovery' : improving ? 'partial' : 'start';
  return { done: done.length, sess, adherence: Math.round((done.length + sess) / (EXERCISES.length + DAYS.length) * 100), avgDrop, criteria, verdict, elevated: elevated.map(x => x.s.id) };
}
export const VERDICT = { recovery: 'مؤشرات تعافٍ', partial: 'تحسّن جزئي', start: 'في بداية الطريق' };

export function createCore(db, env) {
  // db: get(coll,id) put(coll,id,val) del(coll,id) all(coll)
  const now = () => env.now ? env.now() : Date.now();
  const settings = () => { const s = { ...DEFAULTS, ...(db.get('kv', 'settings') || {}) }; if (['تقنيات علاجية في تنظيم الانفعالات', 'مشاعري'].includes(s.platformName)) s.platformName = DEFAULTS.platformName; return s; };
  const content = () => db.get('kv', 'content') || {};
  // لأحداث المشاركين حصة منفصلة، حتى لا يمحو أحد سجل الإدارة بكثرة الطلبات
  const log = (who, text, me) => { const id = env.id(), k = me ? { me: 1 } : {}; db.put('log', id, { id, at: now(), who, text, ...k }); const all = db.all('log').filter(l => !!l.me === !!me); if (all.length > 400) all.sort((a, b) => a.at - b.at).slice(0, all.length - 300).forEach(l => db.del('log', l.id)); };
  // فهرس الأسماء: الدخول يقرأ صفًا واحدًا، لا كل الحسابات
  if (!db.get('kv', 'named')) { db.all('users').forEach(u => db.put('names', u.username, { id: u.id })); db.put('kv', 'named', { at: now() }); }
  const byName = n => { const r = n && db.get('names', n), u = r && db.get('users', r.id); return u?.username === n ? u : undefined; };
  // انتقال مرة واحدة: المنصة مجانية، والهوية الجديدة، والجلسات صارت 24 بدل 8
  if (!db.get('kv', 'v2')) {
    const o = db.get('kv', 'settings'); if (o) db.put('kv', 'settings', { ...o, requirePrepay: false, headFont: DEFAULTS.headFont, bodyFont: DEFAULTS.bodyFont });
    db.all('users').forEach(u => { if (u.progress && Object.keys(u.progress.sessions || {}).length) { u.progress.sessions = Object.fromEntries(Object.entries(u.progress.sessions).map(([w, at]) => [(w - 1) * 3 + 1, at])); db.put('users', u.id, u); } }); db.put('kv', 'v2', { at: now() });
  }
  // كل الجلسات مفتوحة للتجربة. من الإعدادات يعود فتح كل جلسة في يومها
  if (!db.get('kv', 'v3')) { const c = db.get('kv', 'settings'); if (c) db.put('kv', 'settings', { ...c, pace: false }); db.put('kv', 'v3', { at: now() }); }
  const drop = u => { endSessions(u.id); dropSubs(u.id); db.del('names', u.username); db.del('users', u.id); };
  const active = u => !settings().requirePrepay || (u.pay?.status === 'active' && (!u.pay.until || u.pay.until > now()));
  const payState = u => u.pay?.status === 'active' && u.pay.until && u.pay.until <= now() ? 'expired' : (u.pay?.status || 'none');
  const self = u => ({ id: u.id, name: u.name, username: u.username, role: u.role, createdAt: u.createdAt, progress: u.progress, plan: u.plan || null, stage: stageOf(u.progress, u.plan), asked: !!u.asked, share: !!u.share, active: active(u),
    pay: { ...u.pay, status: payState(u) }, diagnosis: u.clinic?.show ? u.clinic.diagnosis : null, messages: (u.messages || []).slice(-30), mustChange: !!u.mustChange, remind: u.remind || { on: false, at: '19:00' }, devices: env.push ? subsOf(u.id).length : 0, ...(u.role === 'admin' ? { mail: { can: !!env.mail, user: db.get('kv', 'mail')?.user || '' } } : {}) });
  // —— الإشعارات: كل إشعار يدخل طابورًا محفوظًا، ويُعاد إرساله حتى يصل أو يمر يوم ——
  const subsOf = uid => db.all('subs').filter(s => s.uid === uid), dropSubs = uid => subsOf(uid).forEach(s => db.del('subs', s.id));
  const WAIT = [15e3, 6e4, 3e5, 9e5, 18e5, 36e5]; let flushing = null;
  // خدمة Google قد ترد «غير موجود» بعد التفعيل مباشرة، فلا نحذف الجهاز الجديد إلا بعد تكرار المحاولة
  const gone = (s, n) => { if (n < 4 && now() - (s.born || 0) < 36e5) return false; db.del('subs', s.id); db.put('dead', s.id, { id: s.id, at: now() }); return true; };
  const flush = () => flushing ||= (async () => {
    for (;;) {
      const due = db.all('outbox').filter(m => m.next <= now()).slice(0, 25); if (!due.length) return;
      await Promise.all(due.map(async m => {
        const s = db.get('subs', m.sub); if (!s || s.uid !== m.uid || now() - m.at > DAY) return db.del('outbox', m.id);
        const code = await env.push.send(s, m.msg).catch(e => { console.error('تعذر إرسال إشعار:', e.message); return 0; });
        if ((code === 404 || code === 410) && gone(s, m.n)) return db.del('outbox', m.id);
        if ((code >= 200 && code < 300) || [400, 401, 403, 413].includes(code)) { if (code >= 300) console.error('رُفض إشعار:', code); return db.del('outbox', m.id); }
        db.put('outbox', m.id, { ...m, n: m.n + 1, next: now() + WAIT[Math.min(m.n, WAIT.length - 1)] });
      }));
    }
  })().finally(() => { flushing = null; });
  // نص الإشعار عام دائمًا، لأنه يظهر على شاشة القفل
  const notify = (uids, msg) => { if (!env.push) return 0; const to = db.all('subs').filter(s => uids.includes(s.uid)); to.forEach(s => { const id = env.id(); db.put('outbox', id, { id, uid: s.uid, sub: s.id, msg, n: 0, at: now(), next: now() }); }); if (to.length) (flushing || Promise.resolve()).then(flush).catch(e => console.error(e)); return new Set(to.map(s => s.uid)).size; };
  const team = roles => db.all('users').filter(u => roles.includes(u.role)).map(u => u.id);
  const local = (t, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }; };
  const tick = async () => {
    if (!env.push) return; const have = new Set(db.all('subs').map(s => s.uid));
    for (const id of have) {
      const u = db.get('users', id), r = u?.remind; if (!r?.on) continue;
      const t = local(now(), r.tz), [h, m] = r.at.split(':'), late = t.min - (+h * 60 + +m); if (r.last === t.day || late < 0 || late > 180) continue;
      u.remind = { ...r, last: t.day }; save(u);
      const did = [...Object.values(u.progress.exercises).map(e => e.lastAt || e.at), ...Object.values(u.progress.sessions)]; if (did.some(x => local(x, r.tz).day === t.day)) continue;
      const st = stageOf(u.progress, u.plan);
      notify([u.id], st === 'new' || st === 'plan' ? { title: 'خطوتك الأولى بانتظارك', body: 'دقائق قليلة وتبدأ رحلتك.', url: '#start', tag: 'daily' } : active(u) && journey(u.progress, u.plan, now(), settings().pace).open ? { title: 'خطوتك اليوم بانتظارك', body: 'دقائق قليلة تكفي. افتح خطة اليوم.', url: '#home', tag: 'daily' } : { title: 'كيف يومك؟', body: 'خذ دقيقة وسجّل شعورك.', url: '#now', tag: 'daily' });
    }
    await flush();
  };
  // ما يراه المختص: لا شيء سريري من دون موافقة المشارك
  const forStaff = (u, role, full) => {
    const o = { id: u.id, name: u.name, username: u.username, mailOk: u.mailOk, createdAt: u.createdAt, lastSeen: u.lastSeen, share: !!u.share, sample: !!u.sample, stage: stageOf(u.progress, u.plan) };
    if (role === 'admin') o.pay = { ...u.pay, status: payState(u) }; else o.pay = { status: payState(u) };
    if (u.share) {
      const r = report(u.progress);
      Object.assign(o, { progress: u.progress, plan: u.plan || null, week: currentWeek(u.progress), done: r.done, sess: r.sess, days: journey(u.progress).done, retest: retest(u.progress), avgDrop: r.avgDrop, verdict: r.verdict, risk: u.progress.risk || null });
      if (full) o.caseData = u.caseData || null;
    }
    if (full) { o.clinic = u.clinic || { diagnosis: '', notes: '', show: false }; o.messages = u.messages || []; }
    return o;
  };
  const WEAK = /^(?:(.)\1+|(?:0?123456789?0?|87654321|11223344|12341234|abcd1234|a?abc?123456?|1q2w3e4r5?t?|qwerty\w{0,6}|asdfghjk?l?|iloveyou\d*|pass?w0?o?rd\W?\d{0,4}\W?|admin\w{0,8}|iraq\d{1,4}|baghdad\d{0,4}|welcome\d{0,4}))$/i;
  const checkPw = (p, u) => {
    const min = u && u.role !== 'user' ? 10 : 8; if (typeof p !== 'string' || p.length < min || p.length > 200) throw err(`كلمة المرور ${min} أحرف على الأقل`);
    const l = p.toLowerCase(), n = u?.username?.split('@')[0]; if (WEAK.test(p) || (n && n.length > 2 && l.includes(n))) throw err('كلمة المرور سهلة التخمين. اختر غيرها'); return p;
  };
  const newUser = async (name, username, password, role, mail) => {
    username = str(username, 120).toLowerCase(); name = str(name, 60);
    if (!name) throw err('اكتب الاسم أو الرمز المستعار');
    if (!mail && !/^[a-z0-9._-]{3,40}$/.test(username)) throw err('اسم الدخول: 3 أحرف إنكليزية أو أرقام على الأقل، من دون فراغات');
    const pass = await env.hash(checkPw(password)); if (byName(username)) throw err(mail ? 'لديك حساب بهذا البريد. ادخل بكلمة مرورك' : 'اسم الدخول مستخدم، جرّب غيره');
    return addUser(name, username, pass, role);
  };
  const addUser = (name, username, pass, role) => {
    if (byName(username)) throw err('الحساب موجود');
    const u = { id: env.id(), name, username, role, pass, createdAt: now(), lastSeen: now(), progress: { scales: {}, exercises: {}, sessions: {}, daily: {}, startedAt: null }, share: false, pay: { status: 'none' }, messages: [] };
    db.put('users', u.id, u); db.put('names', username, { id: u.id }); return u;
  };
  // البريد: صيغة سليمة، ثم نطاق حقيقي غير مؤقت، ثم رمز يصل إلى صاحبه
  const TYPO = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmil.com': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'iclod.com': 'icloud.com', 'icloud.con': 'icloud.com' };
  const mailOf = async v => {
    const e = str(v, 121).toLowerCase(), d = e.split('@')[1]; if (e.length > 120 || !/^[a-z0-9_%+-]+(\.[a-z0-9_%+-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/.test(e)) throw err('اكتب بريدًا صحيحًا، مثل name@gmail.com');
    if (TYPO[d]) throw err(`هل تقصد ${e.split('@')[0]}@${TYPO[d]}؟ صحّح البريد ثم أكمل`);
    const r = env.mailCheck ? await env.mailCheck(d) : 'ok'; if (r === 'temp') throw err('هذا بريد مؤقت. استعمل بريدك الحقيقي'); if (r === 'none') throw err('هذا البريد غير موجود. تأكد من كتابته'); return e;
  };
  // العدّادات محفوظة في القاعدة، فلا تُصفّر بإعادة تشغيل الخادم
  const count = (k, ms) => { const f = db.get('limits', k); return f && now() - f.at < ms ? f : { n: 0, at: now() }; };
  const hit = (k, ms) => { const f = count(k, ms); db.put('limits', k, { n: f.n + 1, at: f.at, end: f.at + ms }); return f.n + 1; };
  const limit = (k, n, ms, msg = 'محاولات كثيرة. انتظر قليلًا ثم حاول') => { if (count(k, ms).n >= n) throw err(msg, 429); hit(k, ms); };
  const letter = (code, note) => ({ subject: code ? `رمز التأكيد ${code}` : 'محاولة تسجيل ببريدك', text: `${code ? `رمزك: ${code}\n` : ''}${note}`, html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:420px;margin:auto;padding:24px;color:#12241d;text-align:center"><h2 style="margin:0 0 12px">${settings().platformName.replace(/[<>&"]/g, '')}</h2>${code ? `<p style="font-size:34px;letter-spacing:8px;font-weight:bold;background:#eef2ea;color:#14382d;border-radius:14px;padding:16px;margin:16px 0" dir="ltr">${code}</p>` : ''}<p style="color:#5d7067;line-height:1.7">${note}</p></div>` });
  const post = async (to, m) => { const c = db.get('kv', 'mail'); try { await env.mail({ ...c, name: settings().platformName }, { to, ...m }); } catch (e) { console.error('البريد:', e.message); throw err(e.smtp >= 550 && e.smtp <= 553 ? 'هذا البريد لا يستقبل الرسائل. تأكد من كتابته' : 'تعذر إرسال الرمز الآن. حاول بعد قليل', 502); } };
  const sendCode = async s => {
    const h = await env.digest(s.email); limit('gap|' + h, 1, 45e3, 'أرسلنا رمزًا قبل لحظات. انتظر دقيقة ثم حاول'); limit('codes|' + h, 5, 36e5, 'طلبت رموزًا كثيرة. حاول بعد ساعة'); limit('mails', 400, DAY, 'التسجيل مزدحم الآن. حاول لاحقًا');
    const code = env.pin();
    s.pin = await env.digest(s.email + code); s.tries = 0; s.exp = now() + 15 * 6e4; db.put('signups', s.id, s);
    const taken = byName(s.email); await post(s.email, taken ? letter('', 'لديك حساب مسجل بهذا البريد. ادخل بكلمة مرورك. إذا لم تكن أنت من حاول التسجيل فتجاهل هذه الرسالة.') : letter(code, 'اكتب الرمز في الصفحة خلال 15 دقيقة. إذا لم تطلبه فتجاهل هذه الرسالة.'));
  };
  const session = async u => { const token = env.token(); db.put('sessions', await env.digest(token), { uid: u.id, exp: now() + (u.role === 'user' ? 30 : 7) * DAY }); return token; };
  const endSessions = (uid, except) => db.allEntries('sessions').forEach(([k, s]) => { if (s.uid === uid && k !== except) db.del('sessions', k); });
  const save = u => db.put('users', u.id, u);
  const touch = (id, map) => { const v = db.get('users', String(id)); if (!v || v.role !== 'user') throw err('الحالة غير موجودة', 404); return v; };
  const addMsg = (u, text, from) => { u.messages = [...(u.messages || []), { id: env.id(), text, from, at: now(), read: false }].slice(-60); };
  const grant = (u, days, amount, method, ref) => {
    const base = u.pay?.status === 'active' && u.pay.until > now() ? u.pay.until : now();
    u.pay = { ...u.pay, status: 'active', activatedAt: now(), until: base + days * DAY, amount, method, ref, rejected: null };
    if (amount > 0) { const id = env.id(); db.put('payments', id, { id, uid: u.id, name: u.name, amount, method, ref, at: now(), sample: !!u.sample }); }
  };

  const open = {
    'public.info': () => ({ settings: settings(), content: content(), push: env.push?.key || null }),
    'auth.register': async (p, _u, ip) => {
      const name = str(p.name, 60); if (!name) throw err('اكتب الاسم أو الرمز المستعار'); limit('reg|' + ip, 20, 6e5); const email = await mailOf(p.email); checkPw(p.password, { role: 'user', username: email });
      if (!env.mail || !db.get('kv', 'mail')) { limit('new', 300, 36e5, 'التسجيل مزدحم الآن. حاول لاحقًا'); const u = await newUser(name, email, p.password, 'user', true); return { token: await session(u), user: self(u) }; }
      // كل محاولة تسجيل مربوطة بمتصفح صاحبها عبر تذكرة سرية، فلا يستطيع أحد أن يضع كلمة مروره على بريد غيره
      const ticket = env.token(), id = await env.digest(ticket); db.allEntries('signups').forEach(([k, s]) => { if (s.exp < now() - 36e5) db.del('signups', k); });
      await sendCode({ id, email, name, pass: await env.hash(p.password) }); return { verify: email, ticket };
    },
    'auth.resend': async (p, _u, ip) => { limit('reg|' + ip, 20, 6e5); const s = db.get('signups', await env.digest(str(p.ticket, 100))); if (!s) throw err('ابدأ التسجيل من جديد'); await sendCode(s); return { ok: true }; },
    'auth.verify': async (p, _u, ip) => {
      limit('try|' + ip, 40, 6e5); const id = await env.digest(str(p.ticket, 100)), email = db.get('signups', id)?.email, pin = await env.digest(email + str(p.code, 12).replace(/\D/g, '')), s = db.get('signups', id); if (!s || s.exp < now()) throw err('انتهت صلاحية الرمز. اطلب رمزًا جديدًا');
      if (s.tries >= 5) throw err('محاولات كثيرة. اطلب رمزًا جديدًا', 429); if (s.pin !== pin || byName(email)) { s.tries++; db.put('signups', s.id, s); throw err('الرمز غير صحيح'); }
      const u = addUser(s.name, email, s.pass, 'user'); u.mailOk = true; save(u); db.del('signups', s.id); return { token: await session(u), user: self(u) };
    },
    'auth.login': async (p, _u, ip) => {
      const username = str(p.username, 120).toLowerCase(), key = `in|${username}|${ip}`, T = 9e5;
      if (count(key, T).n >= 6 || count('ip|' + ip, T).n >= 40 || count('to|' + username, T).n >= 60) throw err('محاولات كثيرة. انتظر ربع ساعة ثم حاول', 429);
      const was = byName(username), good = await env.verify(String(p.password || '').slice(0, 200), was?.pass), u = byName(username), ok = good && u?.pass === was.pass; // نقرأ الحساب من جديد، فقد يتغير أثناء الفحص
      if (!u || !ok) {
        hit(key, T); hit('ip|' + ip, T); if (hit('to|' + username, T) === 6 && u && u.role !== 'user') { log(u.name, 'محاولات دخول فاشلة متكررة على هذا الحساب'); notify(team(['admin']), { title: 'تنبيه أمني', body: 'محاولات دخول كثيرة فاشلة على حساب إدارة.', url: '#team' }); }
        throw err('البريد أو كلمة المرور غير صحيحة', 401);
      }
      db.del('limits', key); u.lastSeen = now(); save(u); if (u.role !== 'user') log(u.name, 'سجّل الدخول'); return { token: await session(u), user: self(u) };
    },
  };
  const way = u => { if (stageOf(u.progress, u.plan) === 'new' || !u.plan) throw err('ابدأ باختبار تنظيم المشاعر ثم اختر أيامك', 409); return journey(u.progress, u.plan, now(), settings().pace); };
  const me = {
    'me.pushOn': async (p, u) => {
      if (!env.push) throw err('الإشعارات غير متاحة في هذه النسخة');
      const s = { uid: u.id, endpoint: String(p.sub?.endpoint || ''), p256dh: String(p.sub?.keys?.p256dh || ''), auth: String(p.sub?.keys?.auth || ''), at: now() }; if (!env.push.valid(s)) throw err('هذا المتصفح لا يدعم الإشعارات. جرّب Chrome أو Edge');
      s.id = await env.digest(s.endpoint); if (db.get('dead', s.id)) { db.del('dead', s.id); return { ...self(u), renew: true }; } s.born = db.get('subs', s.id)?.born || now(); db.put('subs', s.id, s); if (p.old) { const o = await env.digest(String(p.old)); if (o !== s.id && db.get('subs', o)?.uid === u.id) db.del('subs', o); }
      subsOf(u.id).sort((a, b) => b.at - a.at).slice(8).forEach(x => db.del('subs', x.id)); const f = db.get('users', u.id); if (!f.remind && f.role === 'user') { f.remind = { on: true, at: '19:00', tz: zone(p.tz) }; save(f); } return self(f);
    },
    'me.pushOff': async (p, u) => { const id = await env.digest(String(p.endpoint || '')); if (db.get('subs', id)?.uid === u.id) db.del('subs', id); return self(u); },
    'me.pushTest': async (_p, u) => {
      const l = env.push ? subsOf(u.id) : []; if (!l.length) throw err('فعّل الإشعارات أولًا'); limit('test|' + u.id, 1, 4000, 'انتظر لحظة ثم جرّب');
      const msg = { title: 'الإشعارات تعمل', body: 'ستصلك التذكيرات والرسائل هنا.', url: '#prefs', tag: 'test' }, r = await Promise.all(l.map(async s => { const c = await env.push.send(s, msg).catch(() => 0); if ((c === 404 || c === 410) && !gone(s, 0)) { const id = env.id(); db.put('outbox', id, { id, uid: u.id, sub: s.id, msg, n: 1, at: now(), next: now() + WAIT[0] }); return true; } return c >= 200 && c < 300; }));
      if (!r.some(Boolean)) throw err('تعذر إرسال الإشعار الآن. أوقف الإشعارات ثم فعّلها من جديد', 502); return self(u);
    },
    'me.remind': (p, u) => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.at)) throw err('اختر وقتًا صحيحًا'); const tz = zone(p.tz), t = local(now(), tz), [h, m] = p.at.split(':'); u.remind = { on: !!p.on, at: p.at, tz, last: t.min > +h * 60 + +m ? t.day : null }; save(u); return self(u); },
    'me.get': (_p, u) => { if (now() - (u.lastSeen || 0) > 6e4) { u.lastSeen = now(); save(u); } return self(u); },
    'me.scale': (p, u) => {
      const s = scaleOf(p.id); if (!s) throw err('مقياس غير معروف');
      if (!Array.isArray(p.answers) || p.answers.length !== 6) throw err('أجب عن العبارات الست');
      const a = p.answers.map(x => int(x, 0, 4)).map((x, i) => s.reverse?.includes(i) ? 4 - x : x);
      const pct = Math.round(a.reduce((x, y) => x + y, 0) / 24 * 100), at = now();
      (u.progress.scales[s.id] ||= []).push({ pct, at });
      if (u.progress.scales[s.id].length > 40) u.progress.scales[s.id].splice(1, 1);
      if (s.riskItem !== undefined) u.progress.risk = a[s.riskItem] >= 2 ? { at } : null;
      u.progress.startedAt ||= at; save(u); if (u.share && u.progress.risk?.at === at) notify(team(['admin', 'therapist']), { title: 'حالة تحتاج انتباهك', body: 'ظهر تنبيه جديد. افتح لوحة الإدارة.', url: '#overview' });
      return { user: self(u), pct, risk: s.riskItem !== undefined && a[s.riskItem] >= 2 };
    },
    'me.exercise': (p, u) => {
      if (!active(u)) throw err('البرنامج يفتح بعد تفعيل الاشتراك', 402);
      const i = EXERCISES.findIndex(e => e.id === p.id); if (i < 0) throw err('تمرين غير معروف');
      if (!canExercise(u.progress, way(u), p.id)) throw err('أكمل جلسة اليوم وما قبله أولًا', 409);
      const pre = int(p.pre, 0, 10), post = int(p.post, 0, 10), old = u.progress.exercises[p.id], at = now();
      u.progress.exercises[p.id] = { pre, post, at: old?.at || at, lastAt: at, times: (old?.times || 0) + 1 };
      u.progress.startedAt ||= at; save(u); return self(u);
    },
    'me.session': (p, u) => {
      const n = int(p.n, 1, DAYS.length); if (!active(u)) throw err('البرنامج يفتح بعد تفعيل الاشتراك', 402); if (u.progress.sessions[n]) return self(u);
      const j = way(u); if (!j.free && j.cur?.n !== n) throw err('أكمل اليوم السابق أولًا', 409); if (!j.free && !j.open) throw err('تفتح هذه الجلسة في يومك العلاجي القادم', 409);
      u.progress.sessions[n] = now(); save(u); return self(u);
    },
    'me.plan': (p, u) => {
      if (!u.progress.scales.reg?.length) throw err('ابدأ باختبار تنظيم المشاعر أولًا', 409); const d = Array.isArray(p.days) ? [...new Set(p.days.map(x => int(x, 0, 6)))].sort() : []; if (d.length !== 3) throw err('اختر ثلاثة أيام في الأسبوع');
      const first = !u.plan; u.plan = { days: d, tz: zone(p.tz), at: u.plan?.at || now() }; save(u); if (first) { log(u.name, 'بدأ رحلة العلاج', 1); notify(team(['admin', 'therapist']), { title: 'حالة جديدة', body: 'أكملت الاختبار وبدأت الرحلة.', url: '#people' }); } return self(u);
    },
    'me.daily': (p, u) => { const d = int(p.day, 1, 56); if (p.on) u.progress.daily[d] = now(); else delete u.progress.daily[d]; save(u); return self(u); },
    'me.share': (p, u) => { u.share = !!p.on; u.asked = true; u.caseData = p.on ? cleanCase(p.caseData) : null; save(u); log(u.name, p.on ? 'وافق على مشاركة الملخص' : 'أوقف المشاركة', 1); return self(u); },
    'me.case': (p, u) => { if (!u.share) throw err('المشاركة غير مفعّلة'); u.caseData = cleanCase(p.caseData); save(u); return self(u); },
    'me.payRequest': (p, u) => { if (active(u)) throw err('اشتراكك مفعّل'); const again = u.pay?.status === 'pending'; u.pay = { ...u.pay, status: 'pending', method: str(p.method, 60), ref: str(p.ref, 80), requestedAt: again ? u.pay.requestedAt : now(), rejected: null }; save(u); if (!again) { log(u.name, 'أرسل طلب تفعيل', 1); if (count('ask|' + u.id, DAY).n < 3 && hit('ask|' + u.id, DAY)) notify(team(['admin']), { title: 'طلب تفعيل جديد', body: 'اقبله بضغطة من صفحة الدفع.', url: '#finance' }); } return self(u); },
    'me.payCancel': (p, u) => { if (u.pay?.status !== 'pending') throw err('لا يوجد طلب معلّق'); u.pay = { ...u.pay, status: 'none' }; save(u); log(u.name, 'ألغى طلب التفعيل', 1); return self(u); },
    'me.redeem': (p, u) => {
      const code = str(p.code, 20).toUpperCase(), c = code && db.get('codes', code);
      const k = 'code|' + u.id; if (count(k, 36e5).n >= 10) throw err('محاولات كثيرة. حاول بعد ساعة', 429);
      if (!c || c.usedBy) { hit(k, 36e5); throw err('الرمز غير صحيح أو مستخدم'); }
      c.usedBy = u.name; c.uid = u.id; c.usedAt = now(); db.put('codes', code, c);
      grant(u, c.days, c.amount || 0, 'رمز تفعيل', code); save(u); log(u.name, `فعّل الاشتراك بالرمز ${code}`, 1); return self(u);
    },
    'me.readMessages': (_p, u) => { (u.messages || []).forEach(m => m.read = true); save(u); return self(u); },
    'me.password': async (p, u0, _ip, key) => {
      await proof(u0, p.old, 'كلمة المرور الحالية غير صحيحة'); if (p.new === p.old) throw err('اختر كلمة مرور جديدة غير الحالية'); const pass = await env.hash(checkPw(p.new, u0)), u = db.get('users', u0.id); if (u?.pass !== u0.pass) throw err('تغيّر الحساب. سجّل الدخول من جديد', 401);
      u.pass = pass; u.mustChange = false; save(u); endSessions(u.id, key); if (u.role !== 'user') log(u.name, 'غيّر كلمة مروره'); return self(u);
    },
    // اسم الدخول «admin» أول ما يجربه المخترقون، لذلك يمكن للفريق تغييره
    'me.username': async (p, u0) => {
      if (u0.role === 'user') throw err('غير متاح', 403); const n = str(p.username, 40).toLowerCase(); if (!/^[a-z0-9._-]{5,40}$/.test(n)) throw err('اسم الدخول: 5 أحرف إنكليزية أو أرقام على الأقل'); await proof(u0, p.password, 'كلمة المرور غير صحيحة'); const u = db.get('users', u0.id); if (!u || byName(n)) throw err('اسم الدخول مستخدم، جرّب غيره');
      db.del('names', u.username); u.username = n; db.put('names', n, { id: u.id }); save(u); log(u.name, 'غيّر اسم دخوله'); return self(u);
    },
    'me.delete': async (p, u) => { if (u.role !== 'user') throw err('لا يمكن حذف حساب الإدارة من هنا'); await proof(u, p.password, 'كلمة المرور غير صحيحة'); drop(u); db.all('payments').filter(x => x.uid === u.id).forEach(x => db.put('payments', x.id, { ...x, uid: null, name: 'حساب محذوف' })); db.all('codes').filter(x => x.uid === u.id).forEach(x => db.put('codes', x.code, { ...x, uid: null, usedBy: 'حساب محذوف' })); db.all('log').filter(x => x.who === u.name).forEach(x => db.put('log', x.id, { ...x, who: 'حساب محذوف' })); return { ok: true }; },
    'auth.logout': (_p, _u, _ip, key) => { db.del('sessions', key); return { ok: true }; },
  };
  const proof = async (u, pw, msg) => { const k = 'proof|' + u.id; if (count(k, 9e5).n >= 6) throw err('محاولات كثيرة. انتظر ربع ساعة ثم حاول', 429); if (!await env.verify(String(pw || '').slice(0, 200), u.pass)) { hit(k, 9e5); throw err(msg); } db.del('limits', k); };
  const zone = z => { try { new Intl.DateTimeFormat('en', { timeZone: String(z) }); return String(z); } catch { return 'Asia/Baghdad'; } };
  const cleanCase = c => c ? Object.fromEntries(['code', 'age', 'gender', 'education', 'job', 'marital', 'reason', 'therapy', 'meds'].map(k => [k, str(String(c[k] ?? ''), 500)])) : null;
  const staff = { // المدير والمختص
    'admin.list': (_p, a) => ({ users: db.all('users').filter(u => u.role === 'user').map(u => forStaff(u, a.role)).sort((x, y) => y.createdAt - x.createdAt) }),
    'admin.get': (p, a) => { const u = touch(p.id); if (u.share && a.role !== 'admin') log(a.name, `فتح ملف ${u.name}`); return forStaff(u, a.role, true); },
    'admin.clinic': (p, a) => { const u = touch(p.id); u.clinic = { diagnosis: str(p.diagnosis, 2000), notes: str(p.notes, 8000), show: !!p.show, by: a.name, at: now() }; save(u); log(a.name, `حدّث ملف ${u.name}`); return forStaff(u, a.role, true); },
    'admin.message': (p, a) => { const text = str(p.text, 1000); if (!text) throw err('اكتب الرسالة'); const to = p.id === 'all' ? db.all('users').filter(u => u.role === 'user') : [touch(p.id)]; to.forEach(u => { addMsg(u, text, a.name); save(u); }); const pushed = notify(to.map(u => u.id), { title: 'رسالة جديدة', body: `من ${a.name}`, url: '#inbox' }); log(a.name, p.id === 'all' ? `أرسل رسالة إلى ${to.length} مشاركًا` : `أرسل رسالة إلى ${to[0].name}`); return { count: to.length, pushed }; },
  };
  const admin = {
    'admin.finance': () => ({ payments: db.all('payments').sort((a, b) => b.at - a.at), codes: db.all('codes').sort((a, b) => b.at - a.at) }),
    'admin.approve': (p, a) => { const u = touch(p.id), s = settings(); if (u.pay?.status !== 'pending') throw err('هذا الطلب عولج أو أُلغي'); grant(u, s.accessDays, s.price, u.pay.method || 'طلب من المنصة', u.pay.ref || ''); addMsg(u, 'قُبل طلبك. البرنامج مفتوح الآن، بالتوفيق.', s.platformName); save(u); notify([u.id], { title: 'تم التفعيل', body: 'البرنامج مفتوح لك الآن.', url: '#program' }); log(a.name, `قبل طلب ${u.name}`); return forStaff(u, a.role, true); },
    'admin.reject': (p, a) => { const u = touch(p.id), reason = str(p.reason, 200); if (u.pay?.status !== 'pending') throw err('هذا الطلب عولج أو أُلغي'); u.pay = { ...u.pay, status: 'none', rejected: { at: now(), reason } }; addMsg(u, `لم يُقبل طلب التفعيل.${reason ? ` السبب: ${reason}` : ' تواصل معنا للتفاصيل.'}`, settings().platformName); save(u); notify([u.id], { title: 'رد على طلبك', body: 'افتح المنصة لقراءة رد الإدارة.', url: '#activate' }); log(a.name, `رفض طلب ${u.name}`); return forStaff(u, a.role, true); },
    'admin.activate': (p, a) => { const u = touch(p.id); grant(u, num(p.days, 1, 730), num(p.amount || 0, 0, 1e9), str(p.method, 60) || 'يدوي', str(p.ref, 80)); addMsg(u, 'تم تفعيل اشتراكك. البرنامج مفتوح الآن، بالتوفيق.', settings().platformName); save(u); notify([u.id], { title: 'تم التفعيل', body: 'البرنامج مفتوح لك الآن.', url: '#program' }); log(a.name, `فعّل اشتراك ${u.name}`); return forStaff(u, a.role, true); },
    'admin.deactivate': (p, a) => { const u = touch(p.id); u.pay = { ...u.pay, status: 'none', until: null }; save(u); log(a.name, `أوقف اشتراك ${u.name}`); return forStaff(u, a.role, true); },
    'admin.codes': (p, a) => { const n = num(p.count, 1, 50), out = []; for (let i = 0; i < n; i++) { const code = env.code(); db.put('codes', code, { code, days: num(p.days, 1, 730), amount: num(p.amount || 0, 0, 1e9), at: now() }); out.push(code); } log(a.name, `أنشأ ${n} رموز تفعيل`); return { codes: out }; },
    'admin.codeDelete': (p, a) => { const c = db.get('codes', str(p.code, 20)); if (!c || c.usedBy) throw err('لا يمكن حذف رمز مستخدم'); db.del('codes', c.code); return { ok: true }; },
    'admin.resetPassword': async (p, a) => { let u = db.get('users', String(p.id)); if (!u || u.id === a.id) throw err('حساب غير صالح'); const pw = env.code().toLowerCase(), pass = await env.hash(pw); u = db.get('users', u.id); if (!u) throw err('حساب غير صالح'); u.pass = pass; u.mustChange = true; save(u); endSessions(u.id); log(a.name, `أعاد تعيين كلمة مرور ${u.name}`); return { password: pw }; },
    'admin.delete': (p, a) => { const u = db.get('users', String(p.id)); if (!u || u.id === a.id) throw err('لا يمكن حذف هذا الحساب'); drop(u); log(a.name, `حذف حساب ${u.name}`); return { ok: true }; },
    'admin.mail': async (p, a) => {
      if (p.off) { db.del('kv', 'mail'); log(a.name, 'أوقف رمز التأكيد'); return self(a); } if (!env.mail) throw err('غير متاح في هذه النسخة');
      const user = str(p.user, 120).toLowerCase(), pass = str(p.pass, 60).replace(/\s/g, ''); if (!/^[^\s<>@]+@[^\s<>@]+\.[a-z]{2,}$/.test(user)) throw err('اكتب البريد كاملًا'); if (/@(hotmail|outlook|live|msn)\./.test(user)) throw err('Hotmail وOutlook لا يسمحان بالإرسال بكلمة مرور تطبيق. استعمل Gmail أو Yahoo'); if (pass.length !== 16) throw err('كلمة مرور التطبيق 16 حرفًا، وهي غير كلمة مرور بريدك');
      try { await env.mail({ user, pass, name: settings().platformName }, { to: user, ...letter('123456', 'هذه رسالة تجربة. رمز التأكيد يعمل الآن.') }); } catch (e) { console.error('البريد:', e.message); throw err(e.smtp === 535 || e.smtp === 534 ? 'رُفض الدخول إلى البريد. تأكد من البريد وكلمة مرور التطبيق' : 'تعذر الاتصال بخادم البريد. حاول بعد قليل', 502); }
      db.put('kv', 'mail', { user, pass }); log(a.name, 'فعّل رمز التأكيد'); return self(a);
    },
    'admin.settings': (p, a) => {
      const s = settings(), o = { ...s };
      for (const k of ['platformName', 'specialist', 'contact', 'emergency', 'currency', 'headFont', 'bodyFont']) if (k in p) o[k] = str(p[k], 120);
      for (const k of ['payInfo', 'announcement']) if (k in p) o[k] = str(p[k], 1000);
      if ('requirePrepay' in p) o.requirePrepay = !!p.requirePrepay; if ('pace' in p) o.pace = !!p.pace; if ('price' in p) o.price = num(p.price, 0, 1e9); if ('accessDays' in p) o.accessDays = num(p.accessDays, 1, 730);
      if (!o.platformName) throw err('اسم المنصة مطلوب'); db.put('kv', 'settings', o); log(a.name, 'حدّث الإعدادات'); return o;
    },
    'admin.content': (p, a) => {
      const c = content(), ex = EXERCISES.find(e => e.id === p.id), sc = scaleOf(p.id); if (!ex && !sc) throw err('محتوى غير معروف');
      if (p.reset) delete c[p.id];
      else if (ex) { const steps = (Array.isArray(p.steps) ? p.steps : []).map(s => str(s, 500)).filter(Boolean).slice(0, 12); if (!str(p.name) || !str(p.question) || !steps.length) throw err('الاسم والخطوات وسؤال التأمل مطلوبة'); c[p.id] = { name: str(p.name, 80), why: str(p.why, 800), steps, question: str(p.question, 300) }; }
      else { const items = (Array.isArray(p.items) ? p.items : []).map(s => str(s, 250)); if (items.length !== 6 || items.some(x => !x)) throw err('المقياس يحتاج ست عبارات'); c[p.id] = { items }; }
      db.put('kv', 'content', c); log(a.name, `${p.reset ? 'استعاد النص الأصلي' : 'عدّل نص'} «${(ex || sc).name}»`); return c;
    },
    'admin.staff': () => ({ staff: db.all('users').filter(u => u.role !== 'user').map(u => ({ id: u.id, name: u.name, username: u.username, role: u.role, lastSeen: u.lastSeen })), log: db.all('log').sort((a, b) => b.at - a.at).slice(0, 60) }),
    'admin.staffAdd': async (p, a) => { checkPw(p.password, { role: 'therapist', username: str(p.username, 40).toLowerCase() }); const u = await newUser(p.name, p.username, p.password, p.role === 'admin' ? 'admin' : 'therapist'); u.mustChange = true; save(u); log(a.name, `أضاف ${u.name} إلى الفريق`); return { ok: true }; },
  };
  return {
    newUser, settings, tick, flush, nextPush: () => Math.min(...db.all('outbox').map(m => m.next)),
    sweep: () => { for (const [c, dead] of [['sessions', s => s.exp < now()], ['limits', l => l.end < now()], ['signups', s => s.exp < now() - 36e5], ['dead', d => d.at < now() - 30 * DAY]]) db.allEntries(c).forEach(([k, v]) => { if (dead(v)) db.del(c, k); }); },
    async call(action, payload, token, ip = '') {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) payload = {};
      if (Object.hasOwn(open, action)) return open[action](payload, null, ip);
      const key = token ? await env.digest(token) : '', s = key && db.get('sessions', key), u = s && s.exp > now() ? db.get('users', s.uid) : null;
      if (!u) throw err('انتهت الجلسة. سجّل الدخول من جديد', 401);
      const fn = Object.hasOwn(me, action) ? me[action] : u.role !== 'user' && Object.hasOwn(staff, action) ? staff[action] : u.role === 'admin' && Object.hasOwn(admin, action) ? admin[action] : null;
      if (!fn) throw err('لا تملك صلاحية لهذا الإجراء', 403);
      if (u.mustChange && u.role !== 'user' && !Object.hasOwn(me, action)) throw err('غيّر كلمة المرور المؤقتة أولًا', 403);
      return fn(payload, u, ip, key);
    },
  };
}
