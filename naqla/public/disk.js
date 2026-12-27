// يكتب الملفات الواردة على القرص مباشرة (OPFS) حتى لا يحدّها حجم الذاكرة، ويعرف كم وصل منها لو انقطع النقل.
let dir, chain = Promise.resolve(); const open = new Map(), mem = new Map();
const root = async () => { if (dir !== undefined) return dir; try { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('in', { create: true }); const t = await d.getFileHandle('.t', { create: true }), h = await t.createSyncAccessHandle(); await h.close(); dir = d; } catch { dir = null; } return dir; };
const shut = async id => { const h = open.get(id); if (h) { open.delete(id); await h.flush(); await h.close(); } };
const ops = {
  async open({ id, size }) {
    const d = await root(); if (!d) { let m = mem.get(id); if (!m) { if (size > 6e8) throw Object.assign(Error('private'), { name: 'Private' }); mem.set(id, m = { parts: [], n: 0 }); } return { have: m.n, mem: true }; }
    let h = open.get(id); if (!h) { const f = await d.getFileHandle(id, { create: true }); for (let i = 0; ; i++) try { h = await f.createSyncAccessHandle(); break; } catch (e) { if (i > 7) throw e; await new Promise(r => setTimeout(r, 250)); } open.set(id, h); }
    let have = await h.getSize(); if (have > size) { await h.truncate(0); have = 0; } return { have };
  },
  async write({ id, at, buf, skip }) { const u = new Uint8Array(buf, skip), m = mem.get(id); if (m) { if (at === m.n) { m.parts.push(new Blob([u])); m.n += u.length; } return { n: m.n }; } const h = open.get(id); if (!h) throw Error('closed'); let k = 0; while (k < u.length) { const w = h.write(u.subarray(k), { at: at + k }); if (!w) throw Object.assign(Error('full'), { name: 'QuotaExceededError' }); k += w; } return { n: at + k }; },
  async close({ id }) { await shut(id); return {}; },
  async file({ id }) { await shut(id); const m = mem.get(id); if (m) return { file: new File(m.parts, 'f') }; const d = await root(); return { file: await (await d.getFileHandle(id)).getFile() }; },
  async del({ id }) { mem.delete(id); const h = open.get(id); if (h) { open.delete(id); try { await h.close(); } catch { /* مغلق */ } } try { await (await root())?.removeEntry(id); } catch { /* محذوف */ } return {}; },
  async keep({ ids }) { const d = await root(), gone = []; if (d) for await (const n of d.keys()) if (n !== '.t' && !ids.includes(n) && !open.has(n)) gone.push(n); for (const n of gone) try { await d.removeEntry(n); } catch { /* قيد الاستعمال */ } return { gone: gone.length }; },
  async shut() { for (const id of [...open.keys()]) await shut(id); return {}; },
};
onmessage = e => { const { q, op, ...a } = e.data; chain = chain.then(async () => { try { postMessage({ q, ...await ops[op](a) }); } catch (x) { postMessage({ q, err: x.name || 'Error', msg: x.message }); } }); };
