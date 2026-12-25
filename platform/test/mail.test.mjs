import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { makeMailCheck, makeMailer } from '../mail.mjs';
import { createCore } from '../public/js/core.js';
const J = o => ({ ok: true, json: async () => o });
test('النطاق المؤقت والوهمي مرفوضان، والحقيقي مقبول', async () => {
  const asked = [], get = async u => { asked.push(u); const n = new URL(u).searchParams.get('name'); if (n === 'down.com') throw new Error('x'); return J(n === 'fake.com' ? { Status: 3 } : n === 'null.com' ? { Status: 0, Answer: [{ type: 15, data: '0 .' }] } : n === 'bare.com' ? { Status: 0 } : { Status: 0, Answer: [{ type: 15, data: '10 mx.' + n + '.' }] }); };
  const c = makeMailCheck(async () => '\ntemp.io\n', get); assert.deepEqual(await Promise.all(['temp.io', 'a.temp.io', 'nottemp.io', 'fake.com', 'null.com', 'bare.com', 'down.com', 'real.com'].map(c)), ['temp', 'temp', 'ok', 'none', 'none', 'none', 'ok', 'ok']);
  assert.ok(!asked.some(u => u.includes('@') || u.includes('%40')));
});
function smtp(o = {}) { // خادم بريد وهمي
  const got = [], srv = net.createServer(s => { s.setEncoding('utf8'); let data = false, buf = ''; s.write('220 hi\r\n'); s.on('error', () => {}); s.on('data', d => { buf += d; for (;;) { if (data) { const i = buf.indexOf('\r\n.\r\n'); if (i < 0) return; got.at(-1).body = buf.slice(0, i); buf = buf.slice(i + 5); data = false; s.write('250 ok\r\n'); continue; } const i = buf.indexOf('\r\n'); if (i < 0) return; const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (l.startsWith('EHLO')) { s.write('250-a\r\n250-'); setTimeout(() => s.write('AUTH PLAIN\r\n250 b\r\n'), 5); } else if (l.startsWith('AUTH')) s.write(Buffer.from(l.split(' ')[2], 'base64').toString().endsWith('\0' + 'a'.repeat(16)) ? '235 ok\r\n' : '535 bad\r\n'); else if (l.startsWith('MAIL')) { got.push({}); s.write('250 ok\r\n'); } else if (l.startsWith('RCPT')) { got.at(-1).to = l; s.write(l.includes('nobody') ? '550 no\r\n' : '250 ok\r\n'); } else if (l === 'DATA') { data = true; s.write('354 go\r\n'); } else if (l === 'QUIT') s.end('221 bye\r\n'); } }); });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => { srv.unref(); r({ got, port: srv.address().port }); }));
}
const dial = (h, p) => new Promise((ok, no) => { const s = net.connect(p, h, () => ok(io)); s.setEncoding('utf8'); const it = s[Symbol.asyncIterator](), io = { write: async x => { s.write(x); }, read: async () => { const r = await it.next(); return r.done ? null : r.value; }, close: () => s.destroy() }; s.once('error', no); });
async function make() {
  const { got, port } = await smtp(), d = {}, c = n => d[n] ||= {}, cp = v => v == null ? null : structuredClone(v); let n = 0, t = Date.UTC(2026, 0, 1);
  const db = { get: (a, i) => cp(c(a)[i]), put: (a, i, v) => { c(a)[i] = cp(v); }, del: (a, i) => { delete c(a)[i]; }, all: a => Object.values(c(a)).map(cp), allEntries: a => Object.entries(c(a)).map(([k, v]) => [k, cp(v)]) };
  const core = createCore(db, { now: () => t, id: () => 'i' + ++n, token: () => 't' + ++n, digest: async x => 'd' + x, code: () => 'C' + ++n, pin: () => String(111111 + n++), hash: async p => 'h' + p, verify: async (p, h) => h === 'h' + p, mailCheck: async x => x === 'temp.io' ? 'temp' : 'ok', mail: makeMailer(dial, '127.0.0.1', port) });
  await core.newUser('المدير', 'admin', 'Sham-river7', 'admin'); const A = (await core.call('auth.login', { username: 'admin', password: 'Sham-river7' })).token;
  const text = () => Buffer.from(got.at(-1).body.split('base64\r\n\r\n')[1].split('\r\n--')[0], 'base64').toString(), code = () => /رمزك: (\d{6})/.exec(text())?.[1];
  return { core, db, A, got, text, code, tick: x => { t += x; } };
}
const reg = (core, email, name = 'سارة') => core.call('auth.register', { name, email, password: 'Sham-river7' }, null, '1');
test('ربط Gmail: كلمة مرور خاطئة تُرفض ولا تُحفظ، ولا تخرج كلمة المرور أبدًا', async () => {
  const { core, db, A } = await make(); await assert.rejects(core.call('admin.mail', { user: 'a@gmail.com', pass: 'b'.repeat(16) }, A), /رُفض الدخول/); assert.equal(db.get('kv', 'mail'), null);
  const r = await core.call('admin.mail', { user: 'a@gmail.com', pass: 'aaaa aaaa aaaa aaaa' }, A); assert.equal(r.mail.user, 'a@gmail.com'); assert.ok(!JSON.stringify([r, await core.call('admin.staff', {}, A), await core.call('public.info')]).includes('aaaaaaaa'));
});
test('لا حساب قبل الرمز الصحيح', async () => {
  const { core, db, A, got, code, text, tick } = await make(); await core.call('admin.mail', { user: 'a@gmail.com', pass: 'a'.repeat(16) }, A);
  await assert.rejects(reg(core, 'x@temp.io'), /مؤقت/); await assert.rejects(reg(core, 'x@gmial.com'), /هل تقصد x@gmail.com/); for (const e of ['x', 'x@y', 'a b@gmail.com', 'x@gmail.com\r\nRCPT TO:<z@z.com>', '<x@gmail.com>', 'a..b@gmail.com']) await assert.rejects(reg(core, e), /بريدًا صحيحًا/); await assert.rejects(reg(core, 'nobody@gmail.com'), /لا يستقبل/);
  const r = await reg(core, ' Sara@Gmail.com '); assert.equal(r.verify, 'sara@gmail.com'); assert.ok(r.ticket); assert.match(got.at(-1).to, /<sara@gmail.com>/); assert.equal(db.all('users').length, 1);
  await assert.rejects(core.call('auth.verify', { ticket: r.ticket, code: '000000' }), /غير صحيح/); await assert.rejects(reg(core, 'sara@gmail.com'), /انتظر/);
  const v = await core.call('auth.verify', { ticket: r.ticket, code: code() }); assert.ok(v.token); assert.equal(v.user.username, 'sara@gmail.com'); assert.equal(db.all('signups').filter(s => s.email === 'sara@gmail.com').length, 0); await core.call('auth.login', { username: 'SARA@gmail.com', password: 'Sham-river7' });
  tick(6e4); await reg(core, 'sara@gmail.com'); assert.match(text(), /لديك حساب/); assert.equal(code(), undefined);
});
test('التخمين محدود، والرمز ينتهي، وإعادة الإرسال تبطل القديم', async () => {
  const { core, A, code, tick } = await make(); await core.call('admin.mail', { user: 'a@gmail.com', pass: 'a'.repeat(16) }, A); const { ticket } = await reg(core, 'n@gmail.com'), V = c => core.call('auth.verify', { ticket, code: c });
  const c1 = code(); for (let i = 0; i < 5; i++) await assert.rejects(V('999999'), /غير صحيح/); await assert.rejects(V(c1), /محاولات كثيرة/);
  tick(6e4); await core.call('auth.resend', { ticket }, null, '1'); const c2 = code(); assert.notEqual(c1, c2); await assert.rejects(V(c1), /غير صحيح/); tick(16 * 6e4); await assert.rejects(V(c2), /انتهت/);
  await core.call('auth.resend', { ticket }, null, '1'); assert.ok((await V(code())).token);
});
test('لا أحد يزرع كلمة مروره على بريد غيره', async () => {
  const { core, A, code, tick } = await make(); await core.call('admin.mail', { user: 'a@gmail.com', pass: 'a'.repeat(16) }, A);
  const evil = await core.call('auth.register', { name: 'x', email: 'v@gmail.com', password: 'evil-river9' }, null, '6'); tick(6e4); const mine = await reg(core, 'v@gmail.com'), c = code();
  await assert.rejects(core.call('auth.verify', { email: 'v@gmail.com', code: c }), /انتهت/); await assert.rejects(core.call('auth.verify', { ticket: evil.ticket, code: c }), /غير صحيح/);
  assert.ok((await core.call('auth.verify', { ticket: mine.ticket, code: c })).token); await core.call('auth.login', { username: 'v@gmail.com', password: 'Sham-river7' }); await assert.rejects(core.call('auth.login', { username: 'v@gmail.com', password: 'evil-river9' }), /غير صحيحة/);
});
test('خادم الإرسال حسب البريد، وHotmail يُرفض برسالة واضحة', async () => {
  const seen = [], mail = makeMailer(async h => { seen.push(h); throw new Error('x'); }), m = { to: 'a@b.com', subject: 's', text: 't', html: 'h' };
  for (const user of ['a@gmail.com', 'a@yahoo.com', 'a@yahoo.co.uk']) await assert.rejects(mail({ user, pass: 'p', name: 'n' }, m));
  assert.deepEqual(seen, ['smtp.gmail.com', 'smtp.mail.yahoo.com', 'smtp.mail.yahoo.com']);
  const { core, db, A } = await make(); await assert.rejects(core.call('admin.mail', { user: 'a@hotmail.com', pass: 'a'.repeat(16) }, A), /Hotmail/); assert.equal(db.get('kv', 'mail'), null);
  assert.equal((await reg(core, 'sara@hotmail.com')).error, undefined);
});
