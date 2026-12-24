// «شمس»: شخصية المنصة. رسم واحد بتعابير مختلفة، بلا ملفات.
let n = 0;
const K = '#5b3412';
const star = (o, i, k = 12) => Array.from({ length: k * 2 }, (_, j) => { const r = j % 2 ? i : o, a = j * Math.PI / k; return `${(60 + r * Math.sin(a)).toFixed(1)} ${(60 - r * Math.cos(a)).toFixed(1)}`; }).join('L');
const RAYS = `<path class="rays" d="M${star(52, 45.5)}Z" fill="#ffb020" stroke="#ffb020" stroke-width="8" stroke-linejoin="round"/>`;
const ln = (d, w = 3.200) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eye = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="4.600" ry="5.900" fill="${K}"/><circle cx="${x + 1.600}" cy="${y - 2.200}" r="1.700" fill="#fff"/>`;
const eyes = (y = 59, dx = 0) => `<g class="eyes">${eye(45.5 + dx, y)}${eye(74.5 + dx, y)}</g>`;
const open = `<path d="M50.500 68h19c0 7.500-4.300 11.500-9.500 11.500s-9.500-4-9.500-11.500z" fill="${K}"/><path d="M54.200 76.500c1.600-2.400 10-2.400 11.600 0-1.400 1.900-3.400 3-5.800 3s-4.400-1.100-5.800-3z" fill="#ff7d5c"/>`;
const arcs = up => ln(`M40.500 ${up ? 61 : 58}q5 ${up ? -7 : 5.500} 10 0M69.500 ${up ? 61 : 58}q5 ${up ? -7 : 5.500} 10 0`, 3.600);
const M = { // العينان والفم
  happy: eyes() + ln('M53.500 69q6.500 6 13 0', 3.400), wave: eyes() + open, cheer: arcs(1) + open, calm: arcs(0) + ln('M54.500 70q5.500 4 11 0', 3.400),
  think: eyes(57, 2) + ln('M57 72h8', 3.400) + ln('M40 45.500q5-3 9-1M71 43q5-1.500 9 1.500', 2.800),
  care: eyes(60) + ln('M54 72q6 3.500 12 0', 3.400) + ln('M39 50q5-.500 8.500-3.500M81 50q-5-.500-8.500-3.500', 2.800),
};
const hand = d => `<path d="${d}" fill="none" stroke="#f59a0c" stroke-width="9" stroke-linecap="round"/>`;
const A = { wave: hand('M104 72q13-5 14-22'), cheer: hand('M16 72q-13-5-14-22') + hand('M104 72q13-5 14-22') };
export const sunG = (k, u) => `<defs><radialGradient id="${u}" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#ffe88a"/><stop offset=".55" stop-color="#ffd046"/><stop offset="1" stop-color="#ffbd2b"/></radialGradient></defs>${RAYS}<g class="arms">${A[k] || ''}</g><circle cx="60" cy="60" r="41" fill="url(#${u})"/><g fill="#ff8f5e" opacity=".5"><ellipse cx="35" cy="70" rx="5.500" ry="3.700"/><ellipse cx="85" cy="70" rx="5.500" ry="3.700"/></g>${M[k]}`;
export const sunSvg = (k = 'happy', c = '') => `<svg class="sun ${c}" viewBox="0 0 120 120" overflow="visible" aria-hidden="true">${sunG(k, 'u' + ++n)}</svg>`;
