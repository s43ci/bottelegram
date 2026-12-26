import { MAX, ord, partLabel, chapters, hasQ, newPart, isDone, stage, progress, shares, accounts, debt, required, names, setReq, setPct, fold } from './core.js';
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
// كل قيمة تُهرَّب قبل أن تدخل الصفحة
class Safe { constructor(s) { this.s = s; } }
const put = v => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : v == null || v === false ? '' : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const html = (t, ...v) => new Safe(t.reduce((a, s, i) => a + put(v[i - 1]) + s));
const I = { tasks: '<path d="M4 6.5l1.6 1.6L8.5 5M4 16.5l1.6 1.6 2.9-3.1M12.5 7H20M12.5 17H20"/>', side: '<path d="M12 3.500l2.500 5.300 5.800.700-4.300 4 1.200 5.700L12 16.400l-5.200 2.800L8 13.500l-4.300-4 5.800-.700z"/>', book: '<path d="M6 3.5h12.5v17H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM4 18.2a2 2 0 0 1 2-1.7h12.5M8.5 8H14"/>', cash: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 12h.01M17.500 12h.01"/>', gear: '<circle cx="12" cy="8" r="3.6"/><path d="M4.500 20c.7-4 3.700-6 7.500-6s6.800 2 7.500 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', next: '<path d="M15 5l-7 7 7 7"/>', back: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', edit: '<path d="M4 20l1-4.500L16 4.500a2.100 2.100 0 0 1 3 0l.5.5a2.100 2.100 0 0 1 0 3L8.500 19z"/>', trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>' };
const icon = n => new Safe(`<svg viewBox="0 0 24 24" aria-hidden="true"${n === 'dots' ? ' class="dots"' : ''}>${I[n]}</svg>`);
const uid = () => crypto.randomUUID(), num = n => n.toLocaleString('en-US'), money = n => html`<span class="m"><span class="num">${num(n)}</span> د.ع</span>`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', ...y !== new Date().getFullYear() && { year: 'numeric' } }); };
const dueTag = d => { if (!d) return ''; const t = today(); return html`<span class="due ${d < t ? 'late' : ''}">${d < t ? `تأخر، كان ${day(d)}` : d === t ? 'اليوم' : `حتى ${day(d)}`}</span>`; };
const many = (n, one, two, few, more) => n === 1 ? one : n === 2 ? two : n % 100 > 2 && n % 100 < 11 ? `${n} ${few}` : `${n} ${more}`;
const digits = s => s.replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6f0).replace(/\D/g, '').slice(0, 12);
const S = { ready: true, inside: false, list: [], side: [], sf: { text: '', paid: false, price: '' }, q: '', state: '', at: '', money: '', route: ['tasks'] };
const find = id => S.list.find(p => p.id === id), any = id => find(id) || S.side.find(p => p.id === id), nameOf = (p, sid) => p.students.find(s => s.id === sid)?.name;

// —— الاتصال والحفظ ——
async function api(action, data) {
  let r; try { r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, data }) }); } catch { throw Object.assign(new Error('لا يوجد اتصال بالإنترنت'), { code: 0 }); }
  const o = await r.json().catch(() => ({ error: 'الخادم لا يجيب. حاول بعد قليل' })); if (!r.ok) throw Object.assign(new Error(o.error), { code: r.status }); return o;
}
async function load() { const o = await api('state'); S.ready = o.ready; S.inside = o.inside; const mix = (mine, l) => l.filter(p => !gone.has(p.id)).map(p => dirty.has(p.id) && any(p.id) || p).concat(mine.filter(p => dirty.has(p.id) && !l.some(x => x.id === p.id))); if (o.projects) { S.list = mix(S.list, o.projects); S.side = mix(S.side, o.side); } }
// التعديل يظهر فورًا ثم يُحفظ. إذا انقطع الاتصال يبقى في الانتظار ويُعاد وحده
const dirty = new Set(), gone = new Map(); let busy = false, broken = '';
function save(p) { dirty.add(p.id); render(); flush(); }
async function flush() {
  if (busy) return; busy = true;
  try {
    for (const id of dirty) { const p = any(id); dirty.delete(id); if (!p) continue; try { p.rev = (await api('save', { project: p, side: S.side.includes(p), rev: p.rev || 0 })).rev; } catch (e) { if (e.code === 409) { await load(); render(); toast('تغيّر من جهاز آخر، فعرضنا آخر نسخة'); continue; } dirty.add(id); throw e; } }
    for (const [id, side] of gone) { await api('remove', { id, side }); gone.delete(id); } broken = '';
  } catch (e) { broken = e.message; if (e.code === 401) { S.inside = false; render(); toast(e.message); } } finally { busy = false; bar(); }
  if (!broken && (dirty.size || gone.size)) flush();
}
const bar = () => { const b = $('#bar'); if (b) { b.hidden = !broken; b.querySelector('span').textContent = `لم تُحفظ آخر التعديلات. ${broken}`; } };
setInterval(() => broken && S.inside && flush(), 15000); addEventListener('online', () => S.inside && flush());
addEventListener('beforeunload', e => { if (dirty.size || gone.size || busy) e.preventDefault(); });
document.addEventListener('visibilitychange', async () => { if (document.hidden || !S.inside || busy || dirty.size || dlg.open || document.activeElement?.matches('input,textarea,select')) return; try { await load(); render(); } catch { /* نبقي ما هو معروض */ } });
let tt; function toast(m, act, fn) { const t = $('#toast'); t.innerHTML = put(html`<span>${m}</span>${act && html`<button type="button">${act}</button>`}`); if (act) t.querySelector('button').onclick = () => { t.className = ''; fn(); }; t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, act ? 6000 : 3200); }

// —— الأجزاء المتكررة ——
// شريط الإنجاز: قطعة لكل فصل، تمتلئ بنسبته، والمطلوب بلون قلم التحديد
const spine = p => html`<span class="spine" role="img" aria-label="الإنجاز ${progress(p)}%">${p.parts.map(x => html`<i class="${x.pct === 100 ? 'ok' : x.req ? x.hot ? 'rq' : 'rq lt' : ''}"><b style="width:${x.pct}%"></b></i>`)}</span>`;
const where = p => { const i = stage(p); return i < 0 ? 'مكتمل' : `وصل إلى ${partLabel(p, i)}`; };
const head = (t, extra) => html`<header class="top"><h1>${t}</h1>${extra}</header>`;
const add = html`<a class="btn add" href="#new">${icon('plus')}<span>مشروع جديد</span></a>`;
const empty = (t, s, b) => html`<section class="empty"><h2>${t}</h2><p>${s}</p>${b}</section>`;
const field = (id, l, v = '', o = {}) => html`<div class="field"><label for="${id}">${l}</label>${o.area ? html`<textarea id="${id}" name="${id}" rows="${o.rows || 2}" maxlength="${o.max || 400}" placeholder="${o.ph || ''}">${v}</textarea>` : html`<input id="${id}" name="${id}" value="${v}" type="${o.type || 'text'}" maxlength="${o.max || 120}" placeholder="${o.ph || ''}" ${o.cash && new Safe('inputmode="numeric" data-cash dir="ltr"')} ${o.ac && html`autocomplete="${o.ac}"`} ${o.req && 'required'}>`}</div>`;

// —— الشاشات ——
const V = {
  tasks() {
    const all = S.list.flatMap(required).sort((a, b) => (a.x.due || '9') < (b.x.due || '9') ? -1 : 1), hot = all.filter(t => t.x.hot), rest = all.filter(t => !t.x.hot);
    const row = t => html`<li><button class="tick" data-a="done" data-id="${t.p.id}" data-i="${t.i}" aria-label="اكتمل ${partLabel(t.p, t.i)}">${icon('check')}</button><a href="#p/${t.p.id}"><b>${partLabel(t.p, t.i)}</b><span>${nameOf(t.p, t.x.who) || names(t.p)}</span>${(t.x.title || t.p.title) && html`<small>${t.x.title || t.p.title}</small>`}${dueTag(t.x.due)}</a><button class="btn soft sm" data-a="hot" data-id="${t.p.id}" data-i="${t.i}">${t.x.hot ? 'أجّله' : 'الآن'}</button></li>`;
    if (!S.list.length) return html`${head('المهام')}${empty('ابدأ بأول مشروع', 'أضف اسم الطالب وعنوان البحث وعدد الفصول. بعدها حدد أي فصل مطلوب فيظهر هنا.', add)}`;
    return html`${head('المهام', add)}${!all.length ? empty('لا يوجد شيء مطلوب الآن', 'افتح أي مشروع وحدد الفصل المطلوب «الآن» أو «لاحقًا»، فيظهر هنا مباشرة.', html`<a class="btn soft" href="#list">افتح المشاريع</a>`) : html`${hot.length > 0 && html`<section class="tasks hot"><h2>مطلوب الآن <i class="num">${hot.length}</i></h2><ul>${hot.map(row)}</ul></section>`}${rest.length > 0 && html`<section class="tasks"><h2>مطلوب لاحقًا <i class="num">${rest.length}</i></h2><ul>${rest.map(row)}</ul></section>`}`}`;
  },
  list() {
    if (!S.list.length) return html`${head('المشاريع')}${empty('لا توجد مشاريع بعد', 'أضف أول طالب مع عنوان بحثه وسعره.', add)}`;
    const most = Math.max(...S.list.map(p => chapters(p).length)), opt = (v, t, c) => html`<option value="${v}" ${c === v && 'selected'}>${t}</option>`;
    return html`${head('المشاريع', add)}<div class="filters"><label class="search">${icon('find')}<input id="q" type="search" value="${S.q}" placeholder="اسم الطالب أو العنوان أو المشرف" aria-label="بحث"></label>
<select id="fstate" aria-label="الحالة">${[['', 'كل الحالات'], ['now', 'مطلوب الآن'], ['later', 'مطلوب لاحقًا'], ['open', 'قيد العمل'], ['done', 'مكتمل'], ['debt', 'عليه دين']].map(([v, t]) => opt(v, t, S.state))}</select>
<select id="fat" aria-label="وصل إلى">${opt('', 'كل المراحل', S.at)}${Array.from({ length: most }, (_, i) => opt(String(i), `وصل ${ord(i)}`, S.at))}${S.list.some(hasQ) && opt('q', 'وصل الاستبيان', S.at)}</select></div><div id="res">${results()}</div>`;
  },
  money() {
    if (!S.list.length) return html`${head('الحسابات')}${empty('لا توجد حسابات بعد', 'بعد إضافة مشروع بسعره يظهر هنا ما دفعه كل طالب وما بقي عليه.', add)}`;
    const all = S.list.flatMap(p => accounts(p).map(a => ({ ...a, p }))), sum = k => all.reduce((a, x) => a + (k === 'left' ? Math.max(0, x.left) : x[k]), 0), l = all.filter(x => S.money === 'debt' ? x.left > 0 : S.money === 'clear' ? x.left <= 0 : true).sort((a, b) => b.left - a.left);
    return html`${head('الحسابات')}<dl class="sums"><div class="big"><dt>المتبقي لك</dt><dd>${money(sum('left'))}</dd></div><div><dt>وصل</dt><dd>${money(sum('paid'))}</dd></div><div><dt>الإجمالي</dt><dd>${money(sum('share'))}</dd></div></dl>
<div class="seg" role="group" aria-label="عرض">${[['', 'الكل'], ['debt', 'عليهم دين'], ['clear', 'مسددون']].map(([v, t]) => html`<button data-a="fmoney" data-v="${v}" id="fm${v}" aria-pressed="${String(S.money === v)}">${t}</button>`)}</div>
${l.length ? html`<ul class="people">${l.map(x => html`<li><a href="#p/${x.p.id}"><b>${x.s.name}</b><small>${x.p.title || where(x.p)}</small></a>${owes(x)}<button class="btn soft sm" data-a="pay" data-id="${x.p.id}" data-s="${x.s.id}">دفعة</button></li>`)}</ul>` : html`<p class="none">لا يوجد أحد في هذا العرض.</p>`}`;
  },
  side() {
    const f = S.sf, open = S.side.filter(x => !x.done).sort((a, b) => b.created - a.created), done = S.side.filter(x => x.done).sort((a, b) => b.doneAt - a.doneAt), due = S.side.reduce((a, x) => a + (x.got ? 0 : x.price), 0);
    const row = x => html`<li class="${x.done ? 'ok' : ''}"><button class="tick" id="t${x.id}" data-a="${x.done ? 'sundone' : 'sdone'}" data-id="${x.id}" aria-pressed="${String(x.done)}" aria-label="اكتملت: ${x.text}">${icon('check')}</button><button class="stx" data-a="sedit" data-id="${x.id}"><b>${x.text}</b><small>${x.price ? money(x.price) : 'بلاش'}</small></button>${x.price > 0 && html`<button class="got" id="g${x.id}" data-a="got" data-id="${x.id}" aria-pressed="${String(x.got)}">${x.got ? 'وصل المبلغ' : 'لم يصل'}</button>`}</li>`;
    return html`${head('مهام جانبية')}<form class="quick" data-f="side"><input id="stext" name="text" value="${f.text}" maxlength="400" placeholder="اكتب المهمة" aria-label="المهمة" autocomplete="off">${kindSeg('sk', f.paid)}${f.paid && html`<input id="sprice" name="price" data-cash dir="ltr" inputmode="numeric" value="${f.price}" placeholder="المبلغ بالدينار" aria-label="المبلغ بالدينار">`}<p class="err" id="err" role="alert"></p><button class="btn">${icon('plus')} أضف المهمة</button></form>
${due > 0 && html`<p class="duesum"><span>لم يصل بعد</span><b>${money(due)}</b></p>`}${open.length > 0 && html`<ul class="sides">${open.map(row)}</ul>`}${!S.side.length ? html`<p class="none">أي عمل خارج المشاريع اكتبه هنا.</p>` : !open.length && html`<p class="none">أكملت كل المهام الجانبية.</p>`}${done.length > 0 && html`<section class="sdone"><h2>المكتملة <i class="num">${done.length}</i></h2><ul class="sides">${done.map(row)}</ul></section>`}`;
  },
  p(id) {
    const p = find(id); if (!p) return V.list(); const ac = accounts(p), full = isDone(p), many1 = p.students.length > 1;
    return html`<header class="top sub"><a class="ib" href="#list" aria-label="رجوع">${icon('back')}</a><h1>${names(p)}</h1><a class="ib" href="#edit/${id}" aria-label="تعديل البيانات">${icon('edit')}</a></header>
<section class="about">${p.title && html`<p class="ttl">${p.title}</p>`}${p.supervisor && html`<p class="mut">المشرف: ${p.supervisor}</p>`}<div class="prog">${spine(p)}<b class="num">${progress(p)}%</b></div><p class="mut">${where(p)}</p></section>
<div class="cols"><div><section class="block"><div class="bh"><h2>${p.kind === 'm' ? 'المباحث' : 'الفصول'}</h2>${!full && html`<span class="rqh">مطلوب</span>`}</div><ol class="parts">${p.parts.map((x, i) => html`<li class="${x.pct === 100 ? 'ok' : x.req ? x.hot ? 'rq' : 'rq lt' : ''}"><button class="tick" id="d${i}" data-a="${x.pct === 100 ? 'undone' : 'done'}" data-id="${id}" data-i="${i}" aria-pressed="${String(x.pct === 100)}" aria-label="${partLabel(p, i)} كامل">${icon('check')}</button>
<button class="pn" id="o${i}" data-a="part" data-id="${id}" data-i="${i}"><b><mark>${partLabel(p, i)}</mark></b>${x.title && html`<small>${x.title}</small>`}<span class="meter"><i><b style="width:${x.pct}%"></b></i><em class="num">${x.pct}%</em></span>${(x.who || x.due) && x.pct < 100 && html`<small>${nameOf(p, x.who)} ${dueTag(x.due)}</small>`}</button>
${x.pct === 100 ? html`<span class="okt">كامل</span>` : html`<span class="rqs" role="group" aria-label="${partLabel(p, i)} مطلوب"><button class="req" id="r${i}" data-a="req" data-v="now" data-id="${id}" data-i="${i}" aria-pressed="${String(x.req && x.hot)}">الآن</button><button class="req lt" id="l${i}" data-a="req" data-v="later" data-id="${id}" data-i="${i}" aria-pressed="${String(x.req && !x.hot)}">لاحقًا</button></span>`}</li>`)}</ol>${!hasQ(p) && html`<button class="btn text" data-a="addq" data-id="${id}">${icon('plus')} أضف الاستبيان</button>`}
${full ? html`<p class="fin">${icon('check')} المشروع كامل${debt(p) ? html`، وبقي ${money(debt(p))}` : ''}</p>` : html`<button class="btn soft wide" data-a="all" data-id="${id}">${icon('check')} ${many1 ? 'المشروع كامل' : 'الطالب كامل'}</button>`}</section>
${p.plan && html`<section class="block"><h2>الخطة</h2><p class="pre">${p.plan}</p></section>`}</div>
<div><section class="block"><div class="bh"><h2>الدفعات</h2><button class="btn sm" data-a="pay" data-id="${id}">${icon('plus')} دفعة</button></div><p class="mut">السعر الكلي ${money(p.price)}</p><ul class="people in">${ac.map(x => html`<li><div><b>${x.s.name}</b><small>${many1 && html`الحصة ${money(x.share)}، `}المدفوع ${money(x.paid)}</small></div>${owes(x)}</li>`)}</ul>
${p.payments.length > 0 && html`<ul class="log">${[...p.payments].sort((a, b) => a.date < b.date ? 1 : -1).map(x => html`<li><span><b>${money(x.amount)}</b><small>${many1 && nameOf(p, x.sid) + '، '}${day(x.date)}${x.note && `، ${x.note}`}</small></span><button class="ib" data-a="unpay" data-id="${id}" data-k="${x.id}" aria-label="حذف الدفعة">${icon('trash')}</button></li>`)}</ul>`}</section>
<section class="block"><h2>الملاحظات</h2><form data-f="note" data-id="${id}"><div class="field"><textarea id="note" name="note" rows="2" maxlength="4000" placeholder="اكتب ملاحظة عن الطالب أو البحث" aria-label="ملاحظة جديدة"></textarea></div><div class="nrow">${many1 && html`<select name="sid" id="nsid" aria-label="تخص"><option value="">عن البحث</option>${p.students.map(s => html`<option value="${s.id}">${s.name}</option>`)}</select>`}<button class="btn soft sm">أضف الملاحظة</button></div></form>
${p.notes.length > 0 && html`<ul class="log">${[...p.notes].reverse().map(x => html`<li><span><span class="pre">${x.text}</span><small>${x.sid && nameOf(p, x.sid) + '، '}${new Date(x.at).toLocaleDateString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' })}</small></span><button class="ib" data-a="unnote" data-id="${id}" data-k="${x.id}" aria-label="حذف الملاحظة">${icon('trash')}</button></li>`)}</ul>`}</section></div></div>`;
  },
  new() { return V.edit(); },
  edit(id) {
    const old = id && find(id); if (id && !old) return V.list(); if (S.form?.key !== (id || 'new')) S.form = { key: id || 'new', kind: old?.kind || 'f', n: old ? chapters(old).length : 5, q: !!old && hasQ(old), st: old ? old.students.map(s => ({ ...s })) : [{ id: uid(), name: '', share: null }], v: {} };
    const f = S.form, v = (k, d) => f.v[k] ?? d ?? '', w = f.kind === 'm' ? ['مبحث واحد', 'مبحثان', 'مباحث', 'مبحثًا'] : ['فصل واحد', 'فصلان', 'فصول', 'فصلًا'];
    return html`<header class="top sub"><a class="ib" href="#${id ? `p/${id}` : 'list'}" aria-label="رجوع">${icon('back')}</a><h1>${id ? 'تعديل البيانات' : 'مشروع جديد'}</h1></header><form class="form" data-f="project" data-id="${id || ''}" novalidate>
<fieldset><legend>${f.st.length > 1 ? 'أسماء الطلاب' : 'اسم الطالب'}</legend>${f.st.map((s, i) => html`<div class="stu"><input id="s${i}" data-st="${i}" value="${s.name}" maxlength="80" placeholder="الاسم" aria-label="اسم الطالب ${i + 1}" autocomplete="off">${f.st.length > 1 && html`<input id="h${i}" data-sh="${i}" data-cash dir="ltr" inputmode="numeric" value="${s.share == null ? '' : num(s.share)}" placeholder="حصته" aria-label="حصة الطالب ${i + 1}"><button type="button" class="ib" data-a="stdel" data-i="${i}" aria-label="حذف الطالب ${i + 1}">${icon('x')}</button>`}</div>`)}${f.st.length > 1 && html`<p class="mut">إذا تركت الحصة فارغة يُقسم السعر بالتساوي.</p>`}<button type="button" class="btn text" data-a="stadd" id="stadd">${icon('plus')} طالب آخر معه</button></fieldset>
${field('title', 'عنوان البحث', v('title', old?.title), { area: 1, rows: 1 })}
${field('price', 'السعر الكلي بالدينار', v('price', old ? num(old.price) : ''), { cash: 1, ph: '250,000' })}
${field('supervisor', 'اسم المشرف', v('supervisor', old?.supervisor), { ac: 'off' })}
<fieldset><legend>تقسيم العمل</legend><div class="split"><div class="seg" role="group" aria-label="نوع التقسيم">${[['f', 'فصول'], ['m', 'مباحث']].map(([k, t]) => html`<button type="button" id="k${k}" data-a="kind" data-v="${k}" aria-pressed="${String(f.kind === k)}">${t}</button>`)}</div><div class="step"><button type="button" class="ib" id="n-" data-a="count" data-v="-1" ${f.n < 2 && 'disabled'} aria-label="أقل">${icon('minus')}</button><output aria-live="polite">${many(f.n, ...w)}</output><button type="button" class="ib" id="n+" data-a="count" data-v="1" ${f.n >= MAX && 'disabled'} aria-label="أكثر">${icon('plus')}</button></div><label class="sw"><input type="checkbox" id="fq" ${f.q && 'checked'}><span>معه استبيان</span></label></div></fieldset>
${field('plan', 'الخطة', v('plan', old?.plan), { area: 1, rows: 4, max: 20000, ph: 'المقدمة، أهداف البحث، تفاصيل كل فصل' })}
<p class="err" id="err" role="alert"></p><button class="btn wide">${id ? 'احفظ التعديل' : 'أضف المشروع'}</button>${id && html`<button type="button" class="btn text danger" data-a="del" data-id="${id}">${icon('trash')} حذف المشروع</button>`}</form>`;
  },
  me() { return html`<header class="top sub"><a class="ib" href="#tasks" aria-label="رجوع">${icon('back')}</a><h1>الدخول والأمان</h1></header><form class="form" data-f="password"><h2>تغيير كلمة المرور</h2>${field('old', 'كلمة المرور الحالية', '', { type: 'password', ac: 'current-password', max: 200 })}${field('password', 'كلمة المرور الجديدة', '', { type: 'password', ac: 'new-password', max: 200 })}<p class="err" id="err" role="alert"></p><button class="btn wide">غيّرها</button><p class="mut">تغييرها يخرج كل الأجهزة الأخرى.</p><button type="button" class="btn text" data-a="logout">تسجيل الخروج</button></form>`; },
};
const kindSeg = (id, paid) => html`<div class="seg" role="group" aria-label="نوع المهمة"><button type="button" id="${id}0" data-a="${id}" data-v="" aria-pressed="${String(!paid)}">بلاش</button><button type="button" id="${id}1" data-a="${id}" data-v="1" aria-pressed="${String(!!paid)}">بفلوس</button></div>`;
const owes = x => html`<span class="owe ${x.left > 0 ? 'yes' : ''}">${x.left > 0 ? html`<small>باقي</small>${money(x.left)}` : x.left < 0 ? html`<small>زيادة</small>${money(-x.left)}` : 'مسدد'}</span>`;
function results() {
  const q = fold(S.q), l = S.list.filter(p => (!q || fold([names(p), p.title, p.supervisor].join(' ')).includes(q)) && (S.at === '' || (S.at === 'q' ? !!p.parts[stage(p)]?.q : stage(p) === +S.at && !p.parts[stage(p)].q)) && ({ now: () => required(p).some(t => t.x.hot), later: () => required(p).some(t => !t.x.hot), open: () => !isDone(p), done: () => isDone(p), debt: () => debt(p) }[S.state]?.() ?? true)).sort((a, b) => isDone(a) - isDone(b) || b.created - a.created), on = S.q || S.state || S.at;
  return html`<p class="mut cnt">${l.length ? many(l.length, 'مشروع واحد', 'مشروعان', 'مشاريع', 'مشروعًا') : ''}${on && html` <button class="link" data-a="clear">امسح الفلتر</button>`}</p>${l.length ? html`<ul class="projs">${l.map((p, i) => html`<li><a href="#p/${p.id}"><i class="no num">${i + 1}</i><span><b>${names(p)}</b><span class="t">${p.title || 'بلا عنوان'}</span>${spine(p)}</span>${icon('next')}</a></li>`)}</ul>` : html`<p class="none">لا يوجد مشروع بهذه المواصفات.</p>`}`;
}
const TABS = [['tasks', 'المهام', 'tasks'], ['list', 'المشاريع', 'book'], ['money', 'الحسابات', 'cash'], ['side', 'جانبية', 'side'], ['me', 'الدخول', 'gear']];
const gate = () => html`<main class="gate"><img src="/img/icon-192.png" alt="" width="72" height="72"><h1>بحوثي</h1><p>${S.ready ? 'اكتب كلمة المرور للدخول.' : 'أول مرة: اختر كلمة مرور لك وحدك. تحمي أسماء الطلاب وحساباتهم.'}</p><form data-f="${S.ready ? 'login' : 'setup'}"><input type="text" name="user" value="buhuthi" autocomplete="username" hidden>${field('password', 'كلمة المرور', '', { type: 'password', ac: S.ready ? 'current-password' : 'new-password', max: 200 })}${!S.ready && field('again', 'أعد كتابتها', '', { type: 'password', ac: 'new-password', max: 200 })}<p class="err" id="err" role="alert"></p><button class="btn wide">${S.ready ? 'دخول' : 'ابدأ'}</button></form></main>`;
let shown = '';
function render() {
  if (!S.inside) { shown = ''; app.innerHTML = put(gate()); return; }
  const [r, id] = S.route, n = S.list.reduce((a, p) => a + required(p).filter(t => t.x.hot).length, 0), here = { p: 'list', new: 'list', edit: 'list' }[r] || r, key = S.route.join('/'), f = document.activeElement?.id, note = key === shown && $('#note')?.value, y = scrollY;
  if (r !== 'new' && r !== 'edit') S.form = null;
  app.innerHTML = put(html`<nav aria-label="الأقسام"><b class="brand"><img src="/img/icon-192.png" alt="" width="34" height="34">بحوثي</b>${TABS.map(([k, t, i]) => html`<a href="#${k}" ${here === k && new Safe('aria-current="page"')}>${icon(i)}<span>${t}</span>${k === 'tasks' && n > 0 && html`<i class="num" aria-label="${n} مطلوب الآن">${n}</i>`}</a>`)}</nav><main><div id="bar" role="alert" hidden><span></span><button data-a="retry">أعد المحاولة</button></div>${(V[r] || V.tasks)(id)}</main>`);
  if (note) $('#note').value = note; if (key !== shown) scrollTo(0, 0); else { if (f) document.getElementById(f)?.focus({ preventScroll: true }); scrollTo(0, y); } shown = key; bar();
}
const go = h => { if (location.hash === '#' + h) render(); else location.hash = h; };
const nav = () => { S.route = (location.hash.slice(1) || 'tasks').split('/'); if (dlg.open) dlg.close(); $('#toast').className = ''; render(); };
addEventListener('hashchange', nav);

// —— النوافذ ——
const sheet = (t, b) => { dlg.innerHTML = put(html`<div class="sheet"><header><h2 id="dt">${t}</h2><button class="ib" data-a="close" aria-label="إغلاق">${icon('x')}</button></header>${b}</div>`); if (!dlg.open) dlg.showModal(); };
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const ask = (t, m, ok, fn) => { sheet(t, html`<p>${m}</p><button class="btn wide red" id="yes">${ok}</button>`); $('#yes').onclick = () => { dlg.close(); fn(); }; };
function partBox(p, i) {
  const x = p.parts[i];
  sheet(partLabel(p, i), html`<form data-f="part" data-id="${p.id}" data-i="${i}"><div class="field"><label for="pct">نسبة الإنجاز <output class="num" id="pv">${x.pct}%</output></label><input type="range" id="pct" name="pct" min="0" max="100" step="5" value="${x.pct}" style="--v:${x.pct}%"></div>
${field('ptitle', 'عنوانه', x.title, { area: 1, rows: 1, max: 200 })}${p.students.length > 1 && html`<div class="field"><label for="who">مطلوب من</label><select id="who" name="who"><option value="">كل الطلاب</option>${p.students.map(s => html`<option value="${s.id}" ${s.id === x.who && 'selected'}>${s.name}</option>`)}</select></div>`}${field('due', 'آخر موعد', x.due, { type: 'date' })}<div class="field"><label for="preq">مطلوب؟</label><select id="preq" name="req">${[['', 'غير مطلوب'], ['now', 'مطلوب الآن'], ['later', 'مطلوب لاحقًا']].map(([v, t]) => html`<option value="${v}" ${(x.req ? x.hot ? 'now' : 'later' : '') === v && 'selected'}>${t}</option>`)}</select></div><button class="btn wide">احفظ</button></form>`);
}
function payBox(p, sid) {
  const ac = accounts(p), one = sid || (ac.find(a => a.left > 0) || ac[0]).s.id, left = id => Math.max(0, ac.find(a => a.s.id === id).left);
  sheet('دفعة جديدة', html`<form data-f="pay" data-id="${p.id}" novalidate>${p.students.length > 1 ? html`<div class="field"><label for="psid">من</label><select id="psid" name="sid">${ac.map(a => html`<option value="${a.s.id}" ${a.s.id === one && 'selected'}>${a.s.name}، باقي ${num(Math.max(0, a.left))}</option>`)}</select></div>` : html`<p class="mut">${p.students[0].name}</p><input type="hidden" name="sid" value="${one}">`}
${field('amount', 'المبلغ بالدينار', '', { cash: 1 })}<button type="button" class="link" id="fill">كل المتبقي: <span class="num">${num(left(one))}</span></button>${field('date', 'التاريخ', today(), { type: 'date' })}${field('pnote', 'ملاحظة', '', { max: 200, ph: 'اختياري' })}<p class="err" id="perr" role="alert"></p><button class="btn wide">سجّل الدفعة</button></form>`);
  const s = $('#psid'), fill = $('#fill'), cur = () => left(s ? s.value : one), upd = () => { fill.hidden = !cur(); fill.querySelector('span').textContent = num(cur()); }; s?.addEventListener('change', upd); upd(); fill.onclick = () => { $('#amount').value = num(cur()); };
}

function sideBox(x) {
  sheet('تعديل المهمة', html`<form data-f="sideEdit" data-id="${x.id}">${field('etext', 'المهمة', x.text, { area: 1, rows: 1 })}${kindSeg('ek', x.price > 0)}<div id="ebox" ${!x.price && 'hidden'}>${field('eprice', 'المبلغ بالدينار', x.price ? num(x.price) : '', { cash: 1 })}</div><p class="err" role="alert"></p><button class="btn wide">احفظ</button><button type="button" class="btn text danger" data-a="sdel" data-id="${x.id}">${icon('trash')} حذف المهمة</button></form>`);
}
const sideDone = (x, on) => { x.done = on; x.doneAt = on ? Date.now() : 0; save(x); };

// —— الأزرار ——
const A = {
  close: () => dlg.close(), retry: flush,
  done(p, d) { const x = p.parts[d.i], was = { ...x }; setPct(x, 100); save(p); toast(`اكتمل ${partLabel(p, +d.i)}`, 'تراجع', () => { Object.assign(x, was); const q = find(p.id); if (q) { q.parts[d.i] = x; save(q); } }); },
  undone(p, d) { const x = p.parts[d.i]; x.pct = x.prev; save(p); },
  req(p, d) { const x = p.parts[d.i], now = d.v === 'now', on = !(x.req && x.hot === now); setReq(x, on, now); save(p); on ? toast(now ? 'أُضيف إلى مطلوب الآن' : 'أُضيف إلى مطلوب لاحقًا', 'افتح المهام', () => go('tasks')) : toast('أُزيل من المهام'); },
  hot(p, d) { const x = p.parts[d.i]; x.hot = !x.hot; save(p); }, part: (p, d) => partBox(p, +d.i), pay: (p, d) => payBox(p, d.s),
  addq(p) { p.parts.push({ ...newPart(), q: true }); save(p); toast('أُضيف الاستبيان'); },
  all(p) { const was = p.parts.map(x => ({ ...x })); p.parts.forEach(x => setPct(x, 100)); save(p); toast('اكتمل المشروع', 'تراجع', () => { const q = find(p.id); if (q) { q.parts = was; save(q); } }); },
  unpay(p, d) { const x = p.payments.find(y => y.id === d.k); ask('حذف الدفعة؟', html`${money(x.amount)} من ${nameOf(p, x.sid)}. يرجع المبلغ إلى المتبقي عليه.`, 'احذف الدفعة', () => { p.payments = p.payments.filter(y => y !== x); save(p); }); },
  unnote(p, d) { const was = p.notes; p.notes = was.filter(y => y.id !== d.k); save(p); toast('حُذفت الملاحظة', 'تراجع', () => { p.notes = was; save(p); }); },
  del(p) { ask('حذف المشروع؟', `يُحذف مشروع ${names(p)} مع دفعاته وملاحظاته نهائيًا.`, 'احذف المشروع', () => { S.list = S.list.filter(x => x !== p); dirty.delete(p.id); if (p.rev || busy) gone.set(p.id, false); go('list'); flush(); }); },
  sk(_, d) { S.sf.paid = !!d.v; render(); if (d.v) $('#sprice').focus(); },
  ek(_, d) { const on = !!d.v; $('#ek0').ariaPressed = String(!on); $('#ek1').ariaPressed = String(on); $('#ebox').hidden = !on; if (on) $('#eprice').focus(); },
  sdone(x) { sideDone(x, true); toast('اكتملت المهمة', 'تراجع', () => { const y = any(x.id); if (y) sideDone(y, false); }); }, sundone: x => sideDone(x, false), sedit: x => sideBox(x),
  got(x) { x.got = !x.got; save(x); },
  sdel(x) { ask('حذف المهمة؟', x.text, 'احذف المهمة', () => { S.side = S.side.filter(y => y !== x); dirty.delete(x.id); if (x.rev || busy) gone.set(x.id, true); render(); flush(); }); },
  fmoney(_, d) { S.money = d.v; render(); }, clear() { S.q = S.state = S.at = ''; render(); },
  stadd() { S.form.st.push({ id: uid(), name: '', share: null }); render(); $(`#s${S.form.st.length - 1}`).focus(); },
  stdel(_, d) { const f = S.form, s = f.st[d.i], p = find(S.route[1]); if (p?.payments.some(x => x.sid === s.id)) { $('#err').textContent = `${s.name} له دفعات مسجلة. احذفها أولًا من صفحة المشروع.`; return; } f.st.splice(+d.i, 1); if (f.st.length === 1) f.st[0].share = null; render(); },
  kind(_, d) { S.form.kind = d.v; render(); }, count(_, d) { S.form.n = Math.min(MAX, Math.max(1, S.form.n + +d.v)); render(); },
  async logout() { if (dirty.size || busy) return toast('انتظر حتى تُحفظ التعديلات'); await api('logout'); S.list = []; S.side = []; S.inside = false; render(); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) Promise.resolve(A[b.dataset.a](any(b.dataset.id), b.dataset)).catch(x => toast(x.message)); });
const F = {
  async setup(d) { if (d.password !== d.again) throw Error('كلمتا المرور غير متطابقتين'); await api('setup', { password: d.password }); await load(); render(); },
  async login(d) { await api('login', { password: d.password }); await load(); render(); flush(); },
  async password(d) { await api('password', d); toast('تغيّرت كلمة المرور'); go('tasks'); },
  project(d, { id }) {
    const f = S.form, old = find(id), price = +digits(d.price), sum = f.st.reduce((a, s) => a + (s.share ?? 0), 0);
    f.st.forEach(s => { s.name = s.name.trim(); }); if (f.st.some(s => !s.name)) throw Error('اكتب اسم الطالب'); if (sum > price || (sum !== price && f.st.every(s => s.share != null))) throw Error(`مجموع الحصص ${num(sum)}، والسعر الكلي ${num(price)}. يجب أن يتساويا`);
    const ch = old ? chapters(old) : [], oq = old?.parts.find(x => x.q), parts = [...Array.from({ length: f.n }, (_, i) => ch[i] || newPart()), ...f.q ? [oq || { ...newPart(), q: true }] : []], next = { ...old || { id: uid(), payments: [], notes: [], created: Date.now() }, title: d.title.trim(), supervisor: d.supervisor.trim(), plan: d.plan.trim(), kind: f.kind, price, students: f.st, parts };
    const done = () => { S.form = null; if (old) Object.assign(old, next); else S.list.push(next); const p = old || next; p.notes.forEach(x => { if (!p.students.some(s => s.id === x.sid)) x.sid = ''; }); p.parts.forEach(x => { if (!p.students.some(s => s.id === x.who)) x.who = ''; }); dirty.add(p.id); location.replace('#p/' + p.id); flush(); };
    const lost = [...ch.slice(f.n), ...!f.q && oq ? [oq] : []].filter(x => x.pct || x.req || x.title).length; lost ? ask('حذف أجزاء؟', `${many(lost, 'جزء واحد فيه', 'جزءان فيهما', 'أجزاء فيها', 'جزءًا فيها')} عمل مسجل، وسيُحذف.`, 'احذفها واحفظ', done) : done();
  },
  side(d) { const text = d.text.trim(), f = S.sf, price = f.paid ? +digits(d.price) : 0; if (!text) throw Error('اكتب المهمة'); if (f.paid && !price) throw Error('اكتب المبلغ أو اختر بلاش'); const x = { id: uid(), text, price, got: false, done: false, doneAt: 0, created: Date.now() }; S.side.push(x); S.sf = { text: '', paid: false, price: '' }; save(x); },
  sideEdit(d, { id }) { const x = any(id), text = d.etext.trim(), paid = $('#ek1').ariaPressed === 'true', price = paid ? +digits(d.eprice) : 0; if (!text) throw Error('اكتب المهمة'); if (paid && !price) throw Error('اكتب المبلغ أو اختر بلاش'); Object.assign(x, { text, price, got: x.got && price > 0 }); dlg.close(); save(x); },
  part(d, { id, i }) { const p = find(id), x = p.parts[i]; x.title = d.ptitle.trim(); x.due = d.due; x.who = d.who || ''; if (+d.pct !== x.pct) setPct(x, +d.pct); if (x.pct < 100) setReq(x, !!d.req, d.req === 'now'); dlg.close(); save(p); },
  pay(d, { id }) { const p = find(id), amount = +digits(d.amount); if (!amount) throw Error('اكتب المبلغ'); if (!d.date) throw Error('اختر التاريخ'); p.payments.push({ id: uid(), sid: d.sid, amount, date: d.date, note: d.pnote.trim() }); dlg.close(); save(p); toast('سُجلت الدفعة'); },
  note(d, { id }) { const p = find(id), text = d.note.trim(); if (!text) return $('#note').focus(); p.notes.push({ id: uid(), sid: d.sid || '', text, at: Date.now() }); $('#note').value = ''; save(p); },
};
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = f.querySelector('.btn:not([type=button])'), er = f.querySelector('.err'); if (er) er.textContent = ''; b.disabled = true;
  try { await F[f.dataset.f](Object.fromEntries(new FormData(f)), f.dataset); } catch (x) { if (er) { er.textContent = x.message; er.scrollIntoView({ block: 'nearest' }); } else toast(x.message); } finally { b.disabled = false; }
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if ('cash' in d) { const back = t.value.length - t.selectionEnd, v = digits(t.value); t.value = v ? num(+v) : ''; const c = Math.max(0, t.value.length - back); t.setSelectionRange(c, c); }
  if (t.id === 'stext') S.sf.text = t.value; else if (t.id === 'sprice') S.sf.price = t.value; else if (d.st) S.form.st[d.st].name = t.value; else if (d.sh) S.form.st[d.sh].share = t.value ? +digits(t.value) : null; else if (S.form && t.closest('[data-f=project]')) S.form.v[t.name] = t.value;
  else if (t.id === 'q') { S.q = t.value; $('#res').innerHTML = put(results()); } else if (t.id === 'pct') { $('#pv').textContent = t.value + '%'; t.style.setProperty('--v', t.value + '%'); if (t.value === '100') $('#preq').value = ''; }
});
document.addEventListener('change', e => { const t = e.target; if (t.id === 'fq') { S.form.q = t.checked; return; } if (t.id === 'fstate') S.state = t.value; else if (t.id === 'fat') S.at = t.value; else return; $('#res').innerHTML = put(results()); });
if (!CSS.supports('field-sizing', 'content')) { const fit = t => { if (t.offsetParent && t.scrollHeight > t.clientHeight) t.style.height = t.scrollHeight + 3 + 'px'; }; document.addEventListener('input', e => e.target.matches('textarea') && fit(e.target)); new MutationObserver(() => document.querySelectorAll('textarea').forEach(fit)).observe(document.body, { childList: true, subtree: true }); }

(async function start() { try { await load(); nav(); } catch (e) { app.innerHTML = put(html`<main class="gate"><h1>بحوثي</h1><p>${e.message}</p><button class="btn wide" id="again">أعد المحاولة</button></main>`); $('#again').onclick = start; } })();
