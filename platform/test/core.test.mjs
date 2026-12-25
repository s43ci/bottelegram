import test from 'node:test';
import assert from 'node:assert/strict';
import { createCore, report, journey } from '../public/js/core.js';
import { EXERCISES, SCALES, SESSIONS, DAYS, DAILY, THERAPIES } from '../public/js/content.js';
import { xlsx } from '../public/js/xlsx.js';
const DAY = 864e5;
async function make(free) {
  const d = {}, c = n => d[n] ||= {}, cp = v => v == null ? null : structuredClone(v); let n = 0, t = Date.UTC(2026, 0, 1);
  const db = { get: (a, i) => cp(c(a)[i]), put: (a, i, v) => { c(a)[i] = cp(v); }, del: (a, i) => { delete c(a)[i]; }, all: a => Object.values(c(a)).map(cp), allEntries: a => Object.entries(c(a)).map(([k, v]) => [k, cp(v)]) };
  const env = { now: () => t, id: () => 'i' + ++n, token: () => 't' + ++n, digest: async x => 'd' + x, code: () => 'CODE' + ++n + 'XYZ', hash: async p => 'h' + p, verify: async (p, h) => h === 'h' + p };
  if (!free) db.put('kv', 'v2', {}), db.put('kv', 'settings', { requirePrepay: true, pace: false }); const core = createCore(db, env); await core.newUser('المدير', 'admin', 'Sham-river7', 'admin'); await core.newUser('مختص', 'doc', 'Sham-river7', 'therapist');
  const A = (await core.call('auth.login', { username: 'admin', password: 'Sham-river7' })).token, T = (await core.call('auth.login', { username: 'doc', password: 'Sham-river7' })).token, r = await core.call('auth.register', { name: 'سارة', email: 'sara@gmail.com', password: 'Sham-river7' });
  return { core, db, A, T, U: r.token, id: r.user.id, tick: x => { t += x; } };
}
const ready = async (core, U) => { await core.call('me.scale', { id: 'reg', answers: [3, 3, 3, 3, 3, 3] }, U); await core.call('me.plan', { days: [0, 2, 4], tz: 'Asia/Baghdad' }, U); };
const no = (p, re) => assert.rejects(p, e => e.public && re.test(e.message));
test('القفل المتتابع والدفع المسبق', async () => {
  const { core, A, U, id, tick } = await make(), [a, b] = EXERCISES; await core.call('admin.settings', { pace: true }, A);
  await no(core.call('me.exercise', { id: a.id, pre: 5, post: 3 }, U), /تفعيل/);
  await core.call('admin.activate', { id, days: 70, amount: 100 }, A);
  await no(core.call('me.exercise', { id: a.id, pre: 5, post: 3 }, U), /الاختبار|باختبار/); await no(core.call('me.plan', { days: [0, 2, 4] }, U), /باختبار/); await ready(core, U);
  await no(core.call('me.exercise', { id: a.id, pre: 5, post: 3 }, U), /أولًا/); await core.call('me.session', { n: 1 }, U); await no(core.call('me.exercise', { id: b.id, pre: 5, post: 3 }, U), /أولًا/);
  await core.call('me.exercise', { id: a.id, pre: 5, post: 3 }, U); await no(core.call('me.session', { n: 3 }, U), /السابق/); tick(3 * DAY); await core.call('me.session', { n: 2 }, U); await core.call('me.exercise', { id: b.id, pre: 5, post: 3 }, U);
  await no(core.call('me.exercise', { id: a.id, pre: 11, post: 3 }, U), /صالحة/);
  assert.equal((await core.call('admin.finance', {}, A)).payments.length, 1);
  tick(29 * DAY); const u2 = (await core.call('auth.login', { username: 'sara@gmail.com', password: 'Sham-river7' })).token; tick(42 * DAY); const u3 = (await core.call('auth.login', { username: 'sara@gmail.com', password: 'Sham-river7' })).token;
  assert.equal((await core.call('me.get', {}, u3)).pay.status, 'expired'); await no(core.call('me.get', {}, u2), /الجلسة/);
});
test('الخصوصية: لا نتائج للمختص بلا موافقة، وتُحذف بيانات الحالة عند الإيقاف', async () => {
  const { core, db, T, U, id } = await make(); await core.call('me.scale', { id: 'sad', answers: [4, 4, 4, 4, 4, 4] }, U);
  let v = await core.call('admin.get', { id }, T); for (const k of ['progress', 'risk', 'verdict', 'caseData', 'done']) assert.equal(k in v, false, k);
  await core.call('me.share', { on: true, caseData: { age: 30, hack: 1 } }, U); v = await core.call('admin.get', { id }, T); assert.ok(v.risk); assert.equal(v.caseData.age, '30'); assert.equal('hack' in v.caseData, false);
  await core.call('me.share', { on: false }, U); assert.equal(db.get('users', id).caseData, null); assert.equal('progress' in await core.call('admin.get', { id }, T), false);
});
test('الصلاحيات', async () => {
  const { core, A, T, U, id } = await make();
  for (const a of ['admin.list', 'admin.settings', 'admin.finance']) await no(core.call(a, {}, U), /صلاحية/);
  for (const a of ['admin.settings', 'admin.finance', 'admin.activate', 'admin.delete', 'admin.staffAdd', 'admin.resetPassword']) await no(core.call(a, { id }, T), /صلاحية/);
  await no(core.call('constructor', {}, A), /صلاحية/); await no(core.call('me.get', {}, 'x'), /الجلسة/);
  await core.call('admin.clinic', { id, diagnosis: 'سري', notes: 'ملاحظة' }, T); let u = await core.call('me.get', {}, U); assert.equal(u.diagnosis, null); assert.equal(JSON.stringify(u).includes('ملاحظة'), false);
  await core.call('admin.clinic', { id, diagnosis: 'ظاهر', notes: 'ملاحظة', show: true }, T); u = await core.call('me.get', {}, U); assert.equal(u.diagnosis, 'ظاهر'); assert.equal(JSON.stringify(u).includes('ملاحظة'), false);
});
test('رمز التفعيل يعمل مرة واحدة', async () => {
  const { core, A, U } = await make(), { codes: [c] } = await core.call('admin.codes', { count: 1, days: 30, amount: 0 }, A);
  assert.equal((await core.call('me.redeem', { code: c.toLowerCase() }, U)).active, true); await no(core.call('me.redeem', { code: c }, U), /مستخدم/); await no(core.call('admin.codeDelete', { code: c }, A), /مستخدم/);
});
test('قفل الدخول بعد محاولات خاطئة وإغلاق الجلسات', async () => {
  const { core, A, U, id } = await make(); for (let i = 0; i < 6; i++) await no(core.call('auth.login', { username: 'sara@gmail.com', password: 'x' }, null, '1'), /غير صحيحة/); await no(core.call('auth.login', { username: 'sara@gmail.com', password: 'Sham-river7' }, null, '1'), /انتظر/);
  await core.call('admin.resetPassword', { id }, A); await no(core.call('me.get', {}, U), /الجلسة/);
});
test('معايير التعافي', () => {
  const mk = (n, drop, sc) => ({ scales: sc, exercises: Object.fromEntries(EXERCISES.slice(0, n).map(e => [e.id, { pre: 8, post: 8 - drop }])) }), s = (...p) => p.map(pct => ({ pct, at: 1 }));
  assert.equal(report(mk(24, 2, { anx: s(60, 36) })).verdict, 'recovery'); assert.equal(report(mk(24, 2, { anx: s(60, 37) })).verdict, 'partial'); assert.equal(report(mk(23, 2, { anx: s(60, 20) })).verdict, 'partial'); assert.equal(report(mk(24, 1, { anx: s(60, 20) })).verdict, 'partial');
  assert.equal(report(mk(24, 2, { anx: s(60) })).verdict, 'partial'); assert.equal(report(mk(32, 3, {})).verdict, 'partial'); assert.equal(report(mk(0, 0, {})).verdict, 'start'); assert.equal(report(mk(24, 2, { anx: s(26, 24), ang: s(70, 60) })).verdict, 'partial');
});
test('سلامة المحتوى', () => {
  assert.equal(EXERCISES.length, 32); assert.equal(new Set(EXERCISES.map(e => e.id)).size, 32); assert.equal(SCALES.length, 8); assert.equal(SESSIONS.length, 24); assert.equal(DAILY.length, 56);
  for (let w = 1; w < 9; w++) { assert.equal(EXERCISES.filter(e => e.week === w).length, 4); assert.deepEqual(DAYS.filter(d => d.week === w).map(d => d.ex.length), [1, 2, 1]); }
  for (const x of [...EXERCISES, ...SESSIONS]) assert.ok(THERAPIES[x.type], x.id || x.title); for (const s of SESSIONS) { assert.ok(s.screens.length > 1 && s.quiz.o[s.quiz.a] && s.quiz.why, s.title); }
  for (const e of EXERCISES) for (const s of e.scales) assert.ok(SCALES.some(x => x.id === s)); for (const s of SCALES) assert.ok(EXERCISES.some(e => e.scales.includes(s.id)), s.id);
});
test('الرحلة كاملة: مجانية، وتفتح كل جلسة في يومها', async () => {
  const { core, A, T, U, id, tick } = await make(1), day = async d => { await core.call('me.session', { n: d.n }, U); for (const e of d.ex) await core.call('me.exercise', { id: e.id, pre: 7, post: 4 }, U); };
  assert.equal((await core.call('public.info', {})).settings.pace, false); await core.call('admin.settings', { pace: true }, A);
  assert.equal((await core.call('public.info', {})).settings.requirePrepay, false); assert.equal((await core.call('me.get', {}, U)).stage, 'new'); await no(core.call('me.session', { n: 1 }, U), /باختبار/);
  for (const days of [[0, 2], [0, 0, 2], [0, 2, 9], 'x', null]) await no(core.call('me.plan', { days }, U), /./); await ready(core, U); assert.equal((await core.call('me.get', {}, U)).stage, 'active');
  await day(DAYS[0]); await no(core.call('me.session', { n: 2 }, U), /القادم/); // الخميس 1 كانون الثاني، والقادم الأحد
  tick(2 * DAY); await no(core.call('me.session', { n: 2 }, U), /القادم/); tick(DAY); await day(DAYS[1]); let v = await core.call('admin.get', { id }, T); assert.equal(v.stage, 'active'); for (const k of ['days', 'plan', 'sess']) assert.equal(k in v, false, k);
  await core.call('admin.settings', { pace: false }, A); for (const d of DAYS.slice(2, 12)) await day(d); await core.call('me.share', { on: true, caseData: {} }, U); v = await core.call('admin.get', { id }, T); assert.equal(v.retest, 'mid'); assert.equal(v.days, 12);
  tick(1000); await core.call('me.scale', { id: 'reg', answers: [1, 1, 1, 1, 1, 1] }, U); tick(1000); assert.equal((await core.call('admin.get', { id }, T)).retest, null); for (const d of DAYS.slice(12)) await day(d); v = await core.call('admin.get', { id }, T); assert.equal(v.stage, 'done'); assert.equal(v.retest, 'end'); assert.equal(v.verdict, 'recovery'); assert.equal(v.done, 32);
});
test('كل الجلسات مفتوحة: أي ترتيب، بعد الاختبار فقط', async () => {
  const { core, U } = await make(1), last = EXERCISES.at(-1).id; await no(core.call('me.session', { n: 20 }, U), /باختبار/); await no(core.call('me.exercise', { id: last, pre: 5, post: 3 }, U), /باختبار/); await ready(core, U);
  await core.call('me.exercise', { id: last, pre: 5, post: 3 }, U); const u = await core.call('me.session', { n: 20 }, U); assert.ok(u.progress.sessions[20] && u.progress.exercises[last]); assert.equal(u.stage, 'active');
});
test('أيام العلاج: توقيت محلي وتأخر بلا عقوبة', () => {
  const p = { sessions: { 1: Date.UTC(2026, 0, 4, 20) }, exercises: { [DAYS[0].ex[0].id]: { at: Date.UTC(2026, 0, 4, 22) } } }, j = t => journey(p, { days: [0, 1, 4], tz: 'Asia/Baghdad' }, t).open; // 1 صباح الاثنين في بغداد
  assert.equal(j(Date.UTC(2026, 0, 5, 12)), false); assert.equal(j(Date.UTC(2026, 0, 7, 20)), false); assert.equal(j(Date.UTC(2026, 0, 7, 22)), true); assert.equal(j(Date.UTC(2026, 1, 20)), true);
});
test('انتقال البيانات القديمة', async () => {
  const { core, db, id } = await make(), u = db.get('users', id); u.progress.sessions = { 1: 5, 3: 9 }; db.put('users', id, u); db.put('kv', 'v2', null); db.put('kv', 'v3', null); db.put('kv', 'settings', { requirePrepay: true, pace: true, headFont: 'Almarai', contact: 'س' });
  createCore(db, { now: () => 1, id: () => 'z' }); assert.deepEqual(db.get('users', id).progress.sessions, { 1: 5, 7: 9 }); const s = core.settings(); assert.equal(s.requirePrepay, false); assert.equal(s.pace, false); assert.equal(s.headFont, 'IBM Plex Sans Arabic'); assert.equal(s.contact, 'س');
});
test('ملف Excel يبدأ بتوقيع ZIP', async () => { const b = new Uint8Array(await xlsx([{ name: 'أ', rows: [['س'], ['<&">'], [5]] }]).arrayBuffer()); assert.deepEqual([...b.slice(0, 4)], [80, 75, 3, 4]); });
test('الكشيدة لا تغيّر الكلمة ولا تأتي بعد حرف لا يتصل', async () => {
  const { PLAIN, stretch } = await import('../public/js/kashida.js');
  for (const [p, k] of PLAIN) { assert.equal(k.replace(/ـ/g, ''), p); assert.equal(k.split('ـ').length, 2, k); assert.doesNotMatch(k, /[اأإآدذرزوؤةىء\u064b-\u0652]ـ|لـا|لـ[أإآ]|ـ$/, k); }
  assert.equal(stretch('القلق'), 'القلـق'); assert.equal(stretch('سارة'), 'سارة');
});
test('طلب التفعيل: إرسال وإلغاء ورفض وقبول بضغطة', async () => {
  const { core, A, T, U, id } = await make(), st = async () => (await core.call('me.get', {}, U)).pay, paid = async () => (await core.call('admin.finance', {}, A)).payments.length;
  await no(core.call('admin.approve', { id }, A), /عولج/); await core.call('me.payRequest', {}, U); assert.equal((await st()).status, 'pending');
  await no(core.call('admin.approve', { id }, T), /صلاحية/); await no(core.call('admin.approve', { id }, U), /./); await no(core.call('admin.reject', { id }, T), /صلاحية/);
  await core.call('me.payCancel', {}, U); await no(core.call('admin.approve', { id }, A), /عولج/); await no(core.call('me.payCancel', {}, U), /لا يوجد/);
  await core.call('me.payRequest', { ref: '55' }, U); await core.call('admin.reject', { id, reason: 'لم يصل' }, A); assert.equal((await st()).rejected.reason, 'لم يصل'); assert.equal((await st()).status, 'none'); assert.equal(await paid(), 0);
  await core.call('me.payRequest', {}, U); assert.equal((await st()).rejected, null); await core.call('admin.approve', { id }, A); const me = await core.call('me.get', {}, U); assert.equal(me.active, true);
  await no(core.call('admin.approve', { id }, A), /عولج/); assert.equal(await paid(), 1); await no(core.call('me.payRequest', {}, U), /مفعّل/);
});
test('كلمات المرور السهلة مرفوضة، وللإدارة 10 أحرف', async () => {
  const { core, A, U } = await make(); for (const password of ['12345678', 'password1', 'aaaaaaaa', 'qwerty123', 'noora2026', 'short']) await no(core.call('auth.register', { name: 'x', email: 'noora@gmail.com', password }, null, '9'), /سهلة|8 أحرف/);
  await no(core.call('me.password', { old: 'Sham-river7', new: 'river-77' }, A), /10 أحرف/); await core.call('me.password', { old: 'Sham-river7', new: 'river-77' }, U);
});
test('التخمين الموزّع والتخمين من داخل الحساب', async () => {
  const { core, U, A, tick } = await make(), bad = (username, ip) => core.call('auth.login', { username, password: 'x' }, null, ip);
  for (let i = 0; i < 40; i++) await no(bad('u' + i, 'one'), /غير صحيحة/); await no(bad('new', 'one'), /محاولات كثيرة/);
  for (let i = 0; i < 60; i++) await no(bad('admin', 'ip' + i), /غير صحيحة/); await no(core.call('auth.login', { username: 'admin', password: 'Sham-river7' }, null, 'z'), /محاولات كثيرة/);
  assert.ok((await core.call('admin.staff', {}, A)).log.some(l => /فاشلة/.test(l.text))); tick(16 * 6e4); await core.call('auth.login', { username: 'admin', password: 'Sham-river7' }, null, 'z');
  for (let i = 0; i < 6; i++) await no(core.call('me.delete', { password: 'x' + i }, U), /غير صحيحة/); await no(core.call('me.delete', { password: 'Sham-river7' }, U), /محاولات كثيرة/);
});
test('كلمة المرور المؤقتة لا تفتح لوحة الإدارة، واسم الدخول يتغير', async () => {
  const { core, A, U } = await make(); await core.call('admin.staffAdd', { name: 'م', username: 'second', password: 'moon-stone-4', role: 'admin' }, A);
  const B = (await core.call('auth.login', { username: 'second', password: 'moon-stone-4' })).token; await no(core.call('admin.list', {}, B), /المؤقتة/); await core.call('me.password', { old: 'moon-stone-4', new: 'moon-stone-5' }, B); await core.call('admin.list', {}, B);
  await no(core.call('me.username', { username: 'admin', password: 'moon-stone-5' }, B), /مستخدم/); await no(core.call('me.username', { username: 'layla', password: 'Sham-river7' }, U), /غير متاح/);
  await core.call('me.username', { username: 'nasma77', password: 'moon-stone-5' }, B); await no(core.call('auth.login', { username: 'second', password: 'moon-stone-5' }), /غير صحيحة/); await core.call('auth.login', { username: 'nasma77', password: 'moon-stone-5' });
});
test('المدخلات الخبيثة', async () => {
  const { core, db, A, U, id } = await make(); for (const p of [null, [], 'x', 5]) await core.call('me.get', p, U);
  await core.call('me.exercise', { id: '__proto__', pre: 1, post: 1 }, U).catch(() => {}); await no(core.call('me.session', { n: 1.5 }, U), /صالحة/); await no(core.call('me.daily', { day: '__proto__', on: true }, U), /صالحة/); assert.equal({}.pre, undefined);
  await no(core.call('admin.get', { id: { a: 1 } }, A), /غير موجود/); for (const role of ['admin', 'user']) await core.call('me.share', { on: true, role, pay: { status: 'active' } }, U); const u = db.get('users', id); assert.equal(u.role, 'user'); assert.equal(u.pay.status, 'none');
  for (let i = 0; i < 350; i++) { await core.call('me.payRequest', { method: 'x' }, U); await core.call('me.payCancel', {}, U); } assert.ok((await core.call('admin.staff', {}, A)).log.some(l => l.who === 'المدير'));
});
test('الاسم القديم المحفوظ يصير وعي، والاسم الذي يختاره المدير يبقى', async () => { const { core, db } = await make(1); for (const [a, b] of [['مشاعري', 'وعي'], ['عيادتي', 'عيادتي']]) { db.put('kv', 'settings', { platformName: a }); assert.equal(core.settings().platformName, b); } });
