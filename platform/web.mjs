// المشترك بين خادم Node ونسخة Cloudflare
export const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: blob: https://fonts.gstatic.com; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Strict-Transport-Security': 'max-age=31536000', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin' };
export const indexHtml = s => s.replace('<meta name="mode" content="demo">', '<meta name="mode" content="server">\n<link rel="manifest" href="/manifest.webmanifest">\n<link rel="icon" href="/img/icon-192.png">\n<link rel="apple-touch-icon" href="/img/icon-180.png">\n<meta name="apple-mobile-web-app-title" content="وعي">');
export const manifest = (s, name) => JSON.stringify({ ...JSON.parse(s), name: `${name} للتنظيم الانفعالي`, short_name: name });
// على HTTPS يحمل الاسم ‎__Host-‎، فلا يستطيع موقع آخر أن يزرع جلسة
export const sid = (cookie, secure) => (secure ? /(?:^|;\s*)__Host-sid=([\w-]+)/ : /(?:^|;\s*)sid=([\w-]+)/).exec(cookie || '')?.[1];
// الطلب من صفحة المنصة نفسها فقط
export const foreign = (get, host) => { const o = get('origin'), f = get('sec-fetch-site'); if (f && f !== 'same-origin') return true; try { return !!o && new URL(o).host !== host; } catch { return true; } };
export const setSid = (v, age, secure) => ({ 'Set-Cookie': `${secure ? '__Host-' : ''}sid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure ? '; Secure' : ''}` });
export const SCHEMA = 'CREATE TABLE IF NOT EXISTS docs(coll TEXT, id TEXT, json TEXT NOT NULL, PRIMARY KEY(coll,id)) WITHOUT ROWID;';
