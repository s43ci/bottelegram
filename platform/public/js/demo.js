// بيانات عينة للنسخة التجريبية فقط. الأسماء والأرقام خيالية.
import { DAYS, SCALES } from './content.js';
const DAY = 864e5, weekdayOf = t => new Date(t).getDay();
export async function seed(db, core, store) {
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, I = (a, b) => a + Math.floor(R() * (b - a + 1)), now = Date.now();
  const s0 = core.settings(); db.put('kv', 'settings', { ...s0, specialist: 'د. ليان الهاشمي', contact: 'عيادة الأفق، من 4 إلى 9 مساءً', requirePrepay: false, payInfo: 'حوّل المبلغ عبر المحفظة الإلكترونية للعيادة، ثم اكتب رقم العملية هنا.' });
  await core.newUser('المدير', 'admin', 'demo1234', 'admin'); await core.newUser('د. ليان الهاشمي', 'layan', 'demo1234', 'therapist');
  // [الاسم, الدخول, أيام منذ البداية, أيام علاجية منجزة, نسبة التحسن, مشاركة, دفع]
  const P = [['سارة', 'sara', 18, 7, .3, 1, 'active'], ['حالة 014', 'case014', 62, 24, .62, 1, 'active'], ['نور', 'noor', 55, 21, .5, 1, 'active'], ['أبو مريم', 'abumaryam', 40, 13, .28, 1, 'active'], ['حالة 022', 'case022', 33, 9, .1, 1, 'active'], ['ريم', 'reem', 26, 11, .35, 1, 'active'], ['ليث', 'laith', 21, 3, .02, 1, 'active'], ['حالة 031', 'case031', 9, 4, .12, 1, 'active'], ['هدى', 'huda', 48, 18, .45, 0, 'active'], ['زين', 'zain', 4, 1, 0, 1, 'active'], ['حالة 035', 'case035', 2, 0, 0, 0, 'pending'], ['مصطفى', 'mustafa', 1, 0, 0, 1, 'pending']];
  const jobs = ['مهندسة', 'موظف', 'طالبة', 'سائق', 'معلمة', 'ممرضة', 'طالب', 'محاسب'], why = ['قلق مستمر وصعوبة في النوم', 'نوبات غضب تؤثر على الأسرة', 'حزن بعد فقدان', 'ضغط العمل'];
  for (const [i, [name, un, days, done, gain, share, pay]] of P.entries()) {
    const u = await core.newUser(name, un, 'demo1234', 'user'), start = now - days * DAY; u.sample = true; u.createdAt = start; u.lastSeen = now - (i === 6 ? 9 * DAY : I(0, 40) * 36e5);
    u.progress.startedAt = days > 1 ? start : null;
    if (days > 1) SCALES.slice(0, i === 0 ? 6 : 8).forEach(sc => {
      const base = sc.positive ? I(25, 45) : I(42, 82), n = days > 20 ? 3 : days > 12 ? 2 : 1;
      u.progress.scales[sc.id] = Array.from({ length: n }, (_, k) => ({ at: start + (n > 1 ? k * (days - 1) * DAY / (n - 1) : 0) + 36e5, pct: Math.min(96, Math.max(6, Math.round(sc.positive ? base + (gain * 70) * k / Math.max(1, n - 1) : base * (1 - gain * (1 + R() * .25) * k / Math.max(1, n - 1))))) }));
    });
    if (days > 1) u.plan = { days: i === 0 ? [weekdayOf(now), (weekdayOf(now) + 2) % 7, (weekdayOf(now) + 4) % 7].sort() : [0, 2, 4], tz: Intl.DateTimeFormat().resolvedOptions().timeZone, at: start };
    DAYS.slice(0, done).forEach((d, k) => { const at = start + (k + .5) * (days - 1.6) / done * DAY; u.progress.sessions[d.n] = at; d.ex.forEach((e, m) => { const pre = I(5, 8), t = at + (m + 1) * 9e5; u.progress.exercises[e.id] = { pre, post: Math.max(0, pre - (gain > .25 ? I(2, 4) : I(0, 2))), at: t, lastAt: t, times: 1 }; }); });
    if (i === 0) u.progress.sessions[done + 1] = now - 36e5; u.asked = true;
    for (let d = 1; d <= Math.min(56, days); d++) if (R() < .6) u.progress.daily[d] = start + d * DAY;
    if (i === 6) u.progress.risk = { at: now - 2 * DAY };
    u.share = !!share; if (share) u.caseData = { code: name, age: String(I(20, 47)), gender: ['أنثى', 'ذكر'][/سارة|نور|ريم|هدى/.test(name) ? 0 : I(0, 1)], education: 'جامعي', job: jobs[i % 8], marital: i % 2 ? 'متزوج/ة' : 'أعزب/عزباء', reason: why[i % 4], therapy: i % 3 ? 'لا' : 'جلسات سابقة', meds: i % 4 ? 'لا' : 'نعم، بوصفة طبيب' };
    if (!core.settings().requirePrepay) u.pay = { status: 'none' }; else if (pay === 'active') { const at = start; u.pay = { status: 'active', activatedAt: at, until: at + 70 * DAY, amount: 50000, method: i % 3 ? 'محفظة إلكترونية' : 'نقدًا', ref: String(I(10000, 99999)) }; db.put('payments', 'p' + i, { id: 'p' + i, uid: u.id, name, amount: 50000, method: u.pay.method, ref: u.pay.ref, at, sample: true }); }
    else u.pay = { status: 'pending', method: 'محفظة إلكترونية', ref: String(I(10000, 99999)), requestedAt: now - I(2, 20) * 36e5 };
    if (i === 0) { u.messages = [{ id: 'm1', from: 'د. ليان الهاشمي', text: 'أهلًا سارة، التزامك هذا الأسبوع ممتاز. جرّبي طقس النوم الهادئ الليلة.', at: now - 20 * 36e5, read: false }]; seedPrivate(store, u.id, now); }
    db.put('users', u.id, u);
  }
  if (core.settings().requirePrepay) ['K7MPR2XQ4T', 'N3VWH8YB6C'].forEach(code => db.put('codes', code, { code, days: 70, amount: 50000, at: now - DAY }));
}
function seedPrivate(store, id, now) {
  const at = (d, h) => { const x = new Date(now - d * DAY); x.setHours(h, 15, 0, 0); return Math.min(x.getTime(), now - 6e5); };
  const J = [[1, 21, 'anxiety', 'توجس', 7, 'رسالة عمل وصلت متأخرة', 'سأُحاسب غدًا'], [2, 20, 'anger', 'إحباط', 6, 'زحام طويل ثم تأخير', 'اليوم ضاع'], [3, 22, 'anxiety', 'توتر', 6, 'تفكير باجتماع الغد', 'سأنسى كل شيء'], [4, 10, 'joy', 'امتنان', 6, 'فطور مع أختي', 'لحظة تستحق أن تتكرر'], [5, 21, 'sadness', 'خيبة أمل', 5, 'أُلغي لقاء الأصدقاء', 'لا أحد مهتم'], [6, 15, 'guilt', 'ندم', 4, 'رددت بحدة على أمي', 'كان يجب أن أهدأ'], [9, 21, 'anxiety', 'توجس', 8, 'خبر عن تقليص الفريق', 'سأخسر عملي'], [11, 14, 'anger', 'استياء', 5, 'مقاطعة في الاجتماع', 'رأيي غير مهم']];
  store.set('pv:' + id, JSON.stringify({ journal: J.map(([d, h, e, w, n, s, t], i) => ({ id: 'j' + i, at: at(d, h), emotion: e, word: w, level: n, situation: s, thought: t })),
    checkins: [[1, 21, 8, 3, 25], [3, 22, 7, 3, 40], [9, 21, 9, 3, 65], [12, 20, 8, 4, 80]].map(([d, h, a, b, m], i) => ({ id: 'c' + i, at: at(d, h), emotion: 'anxiety', word: 'توتر', before: a, after: b, recovery: m })),
    reflect: { camera: 'الذي حدث أن الرسالة لم تُقرأ بعد، وعقلي قال إنهم غاضبون مني.' }, worry: [{ id: 'w0', at: at(1, 13), text: 'ماذا لو لم أنهِ التقرير بوقته؟', when: 'اليوم 6 مساءً', done: false }] }));
}
