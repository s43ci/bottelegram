// فحص عناوين البريد وإرسال رمز التأكيد عبر Gmail أو Yahoo. يعمل على Node وعلى Cloudflare
const b64 = s => Buffer.from(s, 'utf8').toString('base64'), wrap = s => s.replace(/.{76}/g, '$&\r\n'), dns = async (name, type, get) => { const r = await get(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, { headers: { Accept: 'application/dns-json' }, signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error('dns ' + r.status); return r.json(); };
// blocklist: دالة ترجع نص القائمة، وكل نطاق في سطر. لا يخرج من العنوان إلا اسم النطاق
export function makeMailCheck(blocklist, get = fetch) {
  return async domain => {
    const list = await blocklist().catch(() => ''), p = domain.split('.');
    for (let i = 0; i < p.length - 1; i++) if (list.includes('\n' + p.slice(i).join('.') + '\n')) return 'temp';
    try {
      const m = await dns(domain, 'MX', get); if (m.Status === 3) return 'none'; if (m.Status !== 0) return 'ok';
      const mx = (m.Answer || []).filter(a => a.type === 15); if (mx.length) return mx.every(a => /^\d+\s+\.$/.test(a.data)) ? 'none' : 'ok';
      return (await dns(domain, 'A', get)).Answer?.some(a => a.type === 1) ? 'ok' : 'none';
    } catch { return 'ok'; } // تعطل الفحص لا يمنع التسجيل، والرمز يكمل التأكيد
  };
}
// dial(host, port) ترجع { write(نص), read() → نص أو null, close() }
export const YAHOO = /@(yahoo\.[a-z.]+|ymail\.com|rocketmail\.com)$/i;
export function makeMailer(dial, host, port = 465) {
  return async (cfg, { to, subject, text, html }) => {
    if ([to, cfg.user].some(x => /[\s<>]/.test(x))) throw new Error('عنوان غير صالح');
    const c = await dial(host || (YAHOO.test(cfg.user) ? 'smtp.mail.yahoo.com' : 'smtp.gmail.com'), port); let buf = '', timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('انتهت مهلة خادم البريد')), 20000); });
    const reply = async want => { for (;;) { const m = /^(?:\d{3}-[^\n]*\n)*(\d{3}) [^\n]*\n/.exec(buf); if (m) { const all = m[0]; buf = buf.slice(all.length); if (!want.includes(+m[1])) throw Object.assign(new Error(all.trim().slice(0, 200)), { smtp: +m[1] }); return; } const x = await c.read(); if (x === null) throw new Error('أغلق خادم البريد الاتصال'); buf += x; } };
    const say = async (s, ...want) => { await c.write(s + '\r\n'); await reply(want); };
    const run = async () => {
      await reply([220]); await say('EHLO mashaeri', 250); await say('AUTH PLAIN ' + b64(`\0${cfg.user}\0${cfg.pass}`), 235);
      await say(`MAIL FROM:<${cfg.user}>`, 250); await say(`RCPT TO:<${to}>`, 250, 251); await say('DATA', 354); const B = 'b' + crypto.randomUUID().replace(/-/g, '');
      const part = (t, s) => `--${B}\r\nContent-Type: ${t}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(b64(s))}\r\n`;
      await say([`From: =?UTF-8?B?${b64(cfg.name)}?= <${cfg.user}>`, `To: <${to}>`, `Subject: =?UTF-8?B?${b64(subject)}?=`, `Date: ${new Date().toUTCString()}`, `Message-ID: <${crypto.randomUUID()}@${cfg.user.split('@')[1]}>`, 'MIME-Version: 1.0', `Content-Type: multipart/alternative; boundary="${B}"`, '', part('text/plain', text) + part('text/html', html) + `--${B}--`, '.'].join('\r\n'), 250);
      await c.write('QUIT\r\n').catch(() => {});
    };
    try { await Promise.race([run(), late]); } finally { clearTimeout(timer); try { await c.close(); } catch { /* أُغلق */ } }
  };
}
