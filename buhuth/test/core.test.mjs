import test from 'node:test'; import assert from 'node:assert/strict';
import { clean, cleanSide, shares, accounts, debt, newPart, setReq, setPct, required, progress, stage, label, fold } from '../public/core.js';
const mk = o => ({ id: 'p1', title: 'ع', price: 100000, kind: 'f', students: [{ id: 'a', name: 'علي', share: null }, { id: 'b', name: 'زينب', share: null }, { id: 'c', name: 'حسن', share: null }], parts: Array.from({ length: 5 }, newPart), payments: [], notes: [], ...o });
test('الحصص والديون', () => {
  const p = mk({}); assert.deepEqual(Object.values(shares(p)), [33334, 33333, 33333]); p.students[1].share = 50000; assert.deepEqual(Object.values(shares(p)), [25000, 50000, 25000]);
  p.payments = [{ id: 'x', sid: 'a', amount: 30000, date: '2026-01-01' }, { id: 'y', sid: 'b', amount: 20000, date: '2026-01-02' }]; assert.deepEqual(accounts(p).map(x => x.left), [-5000, 30000, 25000]); assert.equal(debt(p), 55000); // زيادة طالب لا تنقص دين غيره
});
test('مطلوب ثم كامل', () => { const p = mk({}), x = p.parts[0]; setReq(x, true); assert.ok(x.hot); assert.equal(required(p).length, 1); setReq(x, true, false); assert.ok(x.req && !x.hot); assert.equal(clean(p).parts[0].req, true); setPct(x, 40); setPct(x, 100); assert.equal(required(p).length, 0); assert.equal(x.prev, 40); assert.equal(stage(p), 1); assert.equal(progress(p), 20); setReq(x, true); assert.equal(x.pct, 40); p.parts.forEach(y => setPct(y, 100)); assert.equal(stage(p), -1); assert.equal(label('m', 4), 'المبحث الخامس'); });
test('الخادم يرفض البيانات الخاطئة', () => {
  assert.equal(clean(mk({ hack: 1 })).hack, undefined); for (const o of [{ price: -1 }, { price: 1.5 }, { price: '5' }, { students: [] }, { parts: [] }, { parts: Array(21).fill(newPart()) }, { parts: [{ pct: 101 }] }, { id: '../x' }, { students: [{ id: 'a', name: ' ' }] }, { students: [{ id: 'a', name: 'س', share: 5 }] }, { payments: [{ id: 'x', sid: 'zz', amount: 5, date: '2026-01-01' }] }, { payments: [{ id: 'x', sid: 'a', amount: 0, date: '2026-01-01' }] }, null]) assert.throws(() => clean(o && mk(o)), e => e.public, JSON.stringify(o));
});
test('البحث لا يتأثر بالهمزة والتاء', () => assert.equal(fold('أحمد فاطمة'), fold('احمد فاطمه')));
test('المهام الجانبية', () => { assert.deepEqual(cleanSide({ id: 's', text: ' طباعة ', price: 0, got: true, x: 1 }), { id: 's', text: 'طباعة', price: 0, got: false, done: false, doneAt: 0, created: 0 }); for (const o of [{ id: 's', text: ' ', price: 0 }, { id: 's', text: 'س', price: -5 }, { text: 'س', price: 0 }, null]) assert.throws(() => cleanSide(o), e => e.public); });
