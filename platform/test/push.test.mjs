import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createDecipheriv, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import http from 'node:http';
import { encrypt, makePush } from '../push.mjs';
import { createCore } from '../public/js/core.js';
const un = s => Buffer.from(s, 'base64url');
test('التشفير يطابق مثال RFC 8291 حرفيًا', () => {
  const b = encrypt({ p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, 'When I grow up, I want to be a watermelon', un('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), un('DGv6ra1nlYgDCS1FRnbzlw'));
  assert.equal(b.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
async function make() {
  const got = [], plan = [], srv = http.createServer(async (q, r) => { const p = []; for await (const c of q) p.push(c); const code = plan.shift() || 201; got.push({ code, h: q.headers, b: Buffer.concat(p) }); r.writeHead(code).end(); }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); srv.unref();
  const host = `127.0.0.1:${srv.address().port}`, d = {}, c = n => d[n] ||= {}, cp = v => v == null ? null : structuredClone(v); let n = 0, t = Date.UTC(2026, 0, 1, 10);
  const db = { get: (a, i) => cp(c(a)[i]), put: (a, i, v) => { c(a)[i] = cp(v); }, del: (a, i) => { delete c(a)[i]; }, all: a => Object.values(c(a)).map(cp), allEntries: a => Object.entries(c(a)).map(([k, v]) => [k, cp(v)]) };
  const env = { now: () => t, id: () => 'i' + ++n, token: () => 't' + ++n, digest: async x => 'd' + x, code: () => 'C' + ++n, hash: async p => 'h' + p, verify: async (p, h) => h === 'h' + p, push: makePush(db, () => 'https://x.test', host) };
  const core = createCore(db, env); await core.newUser('المدير', 'admin', 'Sham-river7', 'admin');
  const A = (await core.call('auth.login', { username: 'admin', password: 'Sham-river7' })).token, r = await core.call('auth.register', { name: 'سارة', email: 'sara@gmail.com', password: 'Sham-river7' });
  const e = createECDH('prime256v1'); e.generateKeys(); const auth = randomBytes(16), keys = { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') };
  const read = b => { const hk = (i, s, x, l) => Buffer.from(hkdfSync('sha256', i, s, x, l)), pub = b.subarray(21, 86), salt = b.subarray(0, 16), ikm = hk(e.computeSecret(pub), auth, Buffer.concat([Buffer.from('WebPush: info\0'), e.getPublicKey(), pub]), 32), x = createDecipheriv('aes-128-gcm', hk(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hk(ikm, salt, 'Content-Encoding: nonce\0', 12)); x.setAuthTag(b.subarray(-16)); const o = Buffer.concat([x.update(b.subarray(86, -16)), x.final()]); assert.equal(o.at(-1), 2); return JSON.parse(o.subarray(0, -1)); };
  return { core, db, env, A, U: r.token, id: r.user.id, got, plan, read, sub: { endpoint: `http://${host}/a`, keys }, tick: x => { t += x; } };
}
test('رسالة المدير تصل مشفرة وموقعة، ونصها لا يظهر في الإشعار', async () => {
  const { core, env, A, U, id, got, read, sub } = await make(); await core.call('me.pushOn', { sub, tz: 'Asia/Baghdad' }, U);
  const r = await core.call('admin.message', { id, text: 'موعد الجلسة سري' }, A); assert.equal(r.pushed, 1); await core.flush();
  assert.equal(got.length, 1); const m = read(got[0].b); assert.equal(m.title, 'رسالة جديدة'); assert.ok(!JSON.stringify(m).includes('سري'));
  const [, tk, k] = /^vapid t=(.+), k=(.+)$/.exec(got[0].h.authorization), [a, b, s] = tk.split('.'), raw = un(k); assert.equal(k, env.push.key);
  assert.ok(verify('sha256', Buffer.from(a + '.' + b), { key: createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } }), dsaEncoding: 'ieee-p1363' }, un(s)));
  assert.equal(JSON.parse(un(b)).aud, new URL(sub.endpoint).origin); assert.equal(got[0].h['content-encoding'], 'aes128gcm');
});
test('عند العطل يعيد المحاولة، والجهاز الملغى يُحذف', async () => {
  const { core, db, A, U, id, got, plan, sub, tick } = await make(); await core.call('me.pushOn', { sub }, U); plan.push(503, 429);
  await core.call('admin.message', { id, text: 'س' }, A); await core.flush(); assert.equal(got.length, 1); assert.equal(db.all('outbox').length, 1);
  tick(16e3); await core.tick(); assert.equal(got.length, 2); tick(61e3); await core.tick(); assert.deepEqual(got.map(x => x.code), [503, 429, 201]); assert.equal(db.all('outbox').length, 0);
  tick(36e5); plan.push(410); await core.call('admin.message', { id, text: 'س' }, A); await core.flush(); assert.equal(db.all('subs').length, 0);
  assert.equal((await core.call('me.pushOn', { sub }, U)).renew, true); assert.equal(db.all('subs').length, 0); await core.call('me.pushOn', { sub }, U); assert.equal(db.all('subs').length, 1);
});
test('رد «غير موجود» بعد التفعيل مباشرة لا يحذف الجهاز', async () => {
  const { core, db, U, got, plan, sub, tick } = await make(); await core.call('me.pushOn', { sub }, U); plan.push(410, 410);
  await core.call('me.pushTest', {}, U); assert.equal(db.all('subs').length, 1); tick(16e3); await core.tick(); assert.equal(db.all('subs').length, 1); tick(61e3); await core.tick(); assert.deepEqual(got.map(x => x.code), [410, 410, 201]); assert.equal(db.all('outbox').length, 0);
  plan.push(410, 410, 410, 410, 410); tick(5e3); await core.call('me.pushTest', {}, U); for (let i = 0; i < 6; i++) { tick(91e4); await core.tick(); } assert.equal(db.all('subs').length, 0);
});
test('عنوان jmt من Google يُحوّل إلى الخدمة الرسمية', async () => {
  const { env, sub } = await make(), of = globalThis.fetch; let to; globalThis.fetch = async (u, o) => { to = [String(u), o.headers.Authorization]; return new Response(null, { status: 201 }); };
  try { const s = { ...sub.keys, endpoint: 'https://jmt17.google.com/fcm/send/abc' }; assert.ok(env.push.valid(s)); assert.equal(await env.push.send(s, { title: 'س' }), 201); } finally { globalThis.fetch = of; }
  assert.equal(to[0], 'https://fcm.googleapis.com/fcm/send/abc'); assert.equal(JSON.parse(un(to[1].split('.')[1])).aud, 'https://fcm.googleapis.com');
});
test('التذكير اليومي مرة واحدة بتوقيت المستخدم', async () => {
  const { core, A, U, id, got, read, sub, tick } = await make(); await core.call('me.pushOn', { sub, tz: 'Asia/Baghdad' }, U); // الآن 13:00 في بغداد
  await core.call('me.remind', { on: true, at: '14:30', tz: 'Asia/Baghdad' }, U); await core.tick(); assert.equal(got.length, 0);
  tick(91 * 6e4); await core.tick(); await core.tick(); assert.equal(got.length, 1); assert.equal(read(got[0].b).tag, 'daily');
  tick(864e5); await core.tick(); assert.equal(got.length, 2);
  await core.call('me.remind', { on: false, at: '14:30', tz: 'Asia/Baghdad' }, U); tick(864e5); await core.tick(); assert.equal(got.length, 2);
  await core.call('admin.activate', { id, days: 70, amount: 0 }, A); await core.flush(); assert.equal(got.length, 3);
});
test('عناوين غير معروفة مرفوضة، والمفتاح الخاص لا يخرج', async () => {
  const { core, U, sub } = await make(); for (const endpoint of ['https://evil.test/x', 'http://169.254.169.254/', 'https://fcm.googleapis.com.evil.test/', 'https://fcm.googleapis.com:8443/x']) await assert.rejects(core.call('me.pushOn', { sub: { ...sub, endpoint } }, U), /لا يدعم/);
  const i = await core.call('public.info'); assert.equal(un(i.push).length, 65); assert.ok(!('d' in i)); await assert.rejects(core.call('me.pushTest', {}, U), /فعّل/);
});
