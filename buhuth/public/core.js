// قواعد البيانات المشتركة بين الصفحة والخادم
const ORD = 'الأول,الثاني,الثالث,الرابع,الخامس,السادس,السابع,الثامن,التاسع,العاشر,الحادي عشر,الثاني عشر,الثالث عشر,الرابع عشر,الخامس عشر,السادس عشر,السابع عشر,الثامن عشر,التاسع عشر,العشرون'.split(',');
export const MAX = 20;
export const ord = i => ORD[i];
export const label = (kind, i) => `${kind === 'm' ? 'المبحث' : 'الفصل'} ${ORD[i]}`;
// الاستبيان جزء إضافي بعد آخر فصل، علامته q
export const partLabel = (p, i) => p.parts[i].q ? 'الاستبيان' : label(p.kind, i);
export const chapters = p => p.parts.filter(x => !x.q);
export const hasQ = p => p.parts.some(x => x.q);
export const newPart = () => ({ pct: 0, req: false, hot: false, title: '', who: '', due: '', prev: 0 });
export const isDone = p => p.parts.every(x => x.pct === 100);
export const stage = p => p.parts.findIndex(x => x.pct < 100); // أول جزء لم يكتمل، و-1 إذا اكتمل الكل
export const progress = p => Math.floor(p.parts.reduce((a, x) => a + x.pct, 0) / p.parts.length);
// حصة كل طالب: المكتوبة له، والباقي يُقسم بالتساوي على من لم تُحدد حصته
export function shares(p) {
  const auto = p.students.filter(s => s.share == null), rest = Math.max(0, p.price - p.students.reduce((a, s) => a + (s.share ?? 0), 0));
  const each = auto.length ? Math.floor(rest / auto.length) : 0; let extra = auto.length ? rest - each * auto.length : 0;
  return Object.fromEntries(p.students.map(s => [s.id, s.share ?? each + (extra-- > 0 ? 1 : 0)]));
}
export const paidBy = (p, sid) => p.payments.reduce((a, x) => a + (x.sid === sid ? x.amount : 0), 0);
export function accounts(p) { const sh = shares(p); return p.students.map(s => { const paid = paidBy(p, s.id); return { s, share: sh[s.id], paid, left: sh[s.id] - paid }; }); }
export const debt = p => accounts(p).reduce((a, x) => a + Math.max(0, x.left), 0);
export const required = p => p.parts.flatMap((x, i) => x.req && x.pct < 100 ? [{ p, x, i }] : []);
export const names = p => p.students.map(s => s.name).join('، ');
// مطلوب الآن: hot. مطلوب لاحقًا: req وحدها
export function setReq(x, on, now = true) { x.req = on; x.hot = on && now; if (on && x.pct === 100) x.pct = x.prev || 0; }
export function setPct(x, v) { if (v === 100) { if (x.pct < 100) x.prev = x.pct; x.req = x.hot = false; } x.pct = v; }
// تبسيط الحروف حتى يجد البحث الاسم مهما كُتب
export const fold = s => s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();

const bad = m => { throw Object.assign(new Error(m), { code: 400, public: true }); };
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const money = v => Number.isSafeInteger(v) && v >= 0 && v <= 1e12 ? v : bad('المبلغ غير صحيح');
const date = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) ? v : '';
const ident = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : bad('بيانات غير صالحة');
const list = (v, n) => Array.isArray(v) && v.length <= n ? v : bad('العدد أكبر من المسموح');
const uniq = l => new Set(l.map(x => x.id)).size === l.length ? l : bad('بيانات مكررة');
// المهام الجانبية: وحدها، بلا مشروع ولا طالب. السعر صفر يعني بلاش
export function cleanSide(o) {
  if (!o || typeof o !== 'object') bad('بيانات غير صالحة'); const price = money(o.price), at = v => Number.isSafeInteger(v) ? v : 0;
  return { id: ident(o.id), text: str(o.text, 400) || bad('اكتب المهمة'), price, got: !!o.got && price > 0, done: !!o.done, doneAt: at(o.doneAt), created: at(o.created) };
}
export function clean(o) {
  if (!o || typeof o !== 'object') bad('بيانات غير صالحة');
  const students = uniq(list(o.students, 30).map(s => ({ id: ident(s?.id), name: str(s.name, 80) || bad('اكتب اسم كل طالب'), share: s.share == null ? null : money(s.share) }))); if (!students.length) bad('أضف اسم طالب واحد على الأقل');
  const has = id => students.some(s => s.id === id), price = money(o.price), sum = students.reduce((a, s) => a + (s.share ?? 0), 0);
  if (sum > price || (sum !== price && students.every(s => s.share != null))) bad('مجموع حصص الطلاب لا يساوي السعر الكلي');
  const parts = list(o.parts, MAX + 1).map(x => { const pct = Number.isInteger(x?.pct) && x.pct >= 0 && x.pct <= 100 ? x.pct : bad('نسبة غير صحيحة'), req = !!x.req && pct < 100; return { pct, req, hot: req && !!x.hot, title: str(x.title, 200), who: has(x.who) ? x.who : '', due: date(x.due), prev: Number.isInteger(x.prev) && x.prev >= 0 && x.prev < 100 ? x.prev : 0, ...x.q === true && { q: true } }; }), n = parts.filter(x => !x.q).length; if (!n || n > MAX) bad('حدد عدد الأجزاء'); if (parts.slice(0, n).some(x => x.q) || parts.length > n + 1) bad('بيانات غير صالحة');
  return { id: ident(o.id), title: str(o.title, 400), supervisor: str(o.supervisor, 120), plan: str(o.plan, 20000), kind: o.kind === 'm' ? 'm' : 'f', price, students, parts,
    payments: uniq(list(o.payments, 500).map(x => ({ id: ident(x?.id), sid: has(x.sid) ? x.sid : bad('لا يمكن حذف طالب له دفعات. احذف دفعاته أولًا'), amount: money(x.amount) || bad('اكتب المبلغ'), date: date(x.date) || bad('اختر تاريخ الدفعة'), note: str(x.note, 200) }))),
    notes: uniq(list(o.notes, 500).map(x => ({ id: ident(x?.id), sid: has(x.sid) ? x.sid : '', text: str(x.text, 4000) || bad('الملاحظة فارغة'), at: Number.isSafeInteger(x.at) ? x.at : 0 }))),
    created: Number.isSafeInteger(o.created) ? o.created : 0 };
}
