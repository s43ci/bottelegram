import { store, call } from './api.js';
import { EXERCISES, SCALES } from './content.js';
export const S = { user: null, info: null, priv: null, now: null, adm: {} };
const EMPTY = () => ({ journal: [], checkins: [], reflect: {}, tools: {}, worry: [], kit: [], caseData: {}, drafts: {}, ics: 0 });
export function loadPriv() { let d; try { d = JSON.parse(store.get('pv:' + S.user.id)); } catch { d = null; } S.priv = { ...EMPTY(), ...(d || {}) }; }
export const savePriv = () => store.set('pv:' + S.user.id, JSON.stringify(S.priv));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export async function api(a, p) { return call(a, p); }
export const ex = id => { const e = EXERCISES.find(x => x.id === id); return e && { ...e, ...(S.info.content[id] || {}) }; };
export const sc = id => { const s = SCALES.find(x => x.id === id); return s && { ...s, ...(S.info.content[id] || {}) }; };
export const FONTS = ['Almarai', 'Alexandria', 'IBM Plex Sans Arabic', 'Readex Pro', 'Tajawal', 'Cairo', 'Zain', 'Rubik', 'Noto Kufi Arabic', 'El Messiri'];
export function applyFonts(h, b) {
  const l = document.getElementById('gf'), fam = [...new Set([h, b])].filter(f => FONTS.includes(f)).map(f => 'family=' + f.replace(/ /g, '+') + ({ Zain: ':wght@400;700;800', Almarai: ':wght@400;700;800', Tajawal: ':wght@400;500;700;800', 'IBM Plex Sans Arabic': ':wght@400;500;600;700' }[f] || ':wght@400..700')).join('&');
  if (fam) { const u = `https://fonts.googleapis.com/css2?${fam}&display=swap`; if (l.getAttribute('href') !== u) l.href = u; }
  document.documentElement.style.setProperty('--head', `"${h.replace(/["\\]/g, '')}"`); document.documentElement.style.setProperty('--body', `"${b.replace(/["\\]/g, '')}"`);
}
