// رسوم المنصة: وجوه المشاعر، ومشاهد الطبيعة، وشخصيات المقاييس. كلها SVG بلا ملفات.
import { sunG } from './sun.js';
let n = 0;
const INK = '#3b2b45', e2 = (x1, x2, y, r = 3.100) => `<circle cx="${x1}" cy="${y}" r="${r}"/><circle cx="${x2}" cy="${y}" r="${r}"/>`, ln = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>`;
const F = {
  joy: ['#ffe88f', '#ffc328', ln('M19 30q4-5 8 0M37 30q4-5 8 0') + '<path d="M21 38h22a11 10 0 0 1-22 0z"/>'],
  sadness: ['#a9d2ff', '#5b9bf8', e2(23, 41, 32) + ln('M24 46q8-7 16 0M18 24q4-1 7-4M46 24q-4-1-7-4')],
  anger: ['#ffab97', '#f8654a', e2(23, 41, 33) + ln('M25 46q7-5 14 0M17 24l9 4M47 24l-9 4')],
  anxiety: ['#ffd6a0', '#ff9f45', e2(23, 41, 31) + ln('M20 44q3-4 6 0t6 0t6 0t6 0M18 23q4-3 8-2M46 23q-4-3-8-2')],
  fear: ['#cfc2ff', '#9680f5', '<circle cx="23" cy="30" r="5.500" fill="#fff"/><circle cx="41" cy="30" r="5.500" fill="#fff"/>' + e2(23, 41, 30, 2.300) + '<ellipse cx="32" cy="45" rx="4.500" ry="5"/>'],
  shame: ['#ffc6d9', '#f986ac', ln('M19 31q4 4 8 0M37 31q4 4 8 0M27 44q5 3 10 0') + '<g fill="#f0557f" opacity=".45"><ellipse cx="17" cy="39" rx="5" ry="3"/><ellipse cx="47" cy="39" rx="5" ry="3"/></g>'],
  guilt: ['#9fe6da', '#43c0b0', e2(25, 43, 34) + ln('M27 46h11M19 27q4-1 7-3M47 27q-3-3-6-3')],
  disgust: ['#cdea92', '#8dc63f', ln('M19 29l7 3-7 3M45 29l-7 3 7 3M23 46q4-5 8-1t9-2')],
  surprise: ['#a8ecff', '#3cc2ee', e2(23, 41, 29, 3.600) + ln('M18 21q4-4 8-1M46 21q-4-4-8-1') + '<circle cx="32" cy="44" r="5.500"/>'],
};
export const FACES = new Set(Object.keys(F));
const faceG = (id, u) => `<defs><radialGradient id="${u}" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="${F[id][0]}"/><stop offset="1" stop-color="${F[id][1]}"/></radialGradient></defs><circle cx="32" cy="32" r="29" fill="url(#${u})"/><ellipse cx="23" cy="13" rx="9" ry="4" fill="#fff" opacity=".45" transform="rotate(-22 23 13)"/><g fill="${INK}">${F[id][2]}</g>`;
export const face = (id, c = '') => `<svg class="face ${c}" viewBox="0 0 64 64" aria-hidden="true">${faceG(id, 'f' + ++n)}</svg>`;

const C = {
  storm: ['#d5ccff', '#9b87f5', 'M27 64a19 19 0 0 1-1-38 24 24 0 0 1 45-3 21 21 0 0 1 0 41z', '<path d="M52 60L36 78h11l-5 14 19-21H50l7-11z" fill="#ffc93d"/>', 38, 42, 'M41 54q3.500-4 7 0t7 0'],
  wave: ['#a5e4ff', '#3fb4ee', 'M8 74c0-32 20-56 48-56 19 0 31 11 31 24 0 9-7 15-14 15-6 0-10-3-11-8-6 5-3 17 6 20 6 2 13 2 20 2v5a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8z', '<path d="M24 40c6-9 15-13 25-13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>', 25, 58, 'M28 70q5-4 9 0'],
  flame: ['#ffc36b', '#fb6d4b', 'M48 6c3 15 30 24 30 51a30 30 0 0 1-60 0c0-14 7-22 13-28 1 7 4 10 8 11-2-13 2-26 9-34z', '', 38, 58, 'M42 71q6-5 12 0'],
  rain: ['#d3e7ff', '#7fb2f7', 'M27 66a19 19 0 0 1-1-38 24 24 0 0 1 45-3 21 21 0 0 1 0 41z', '<g fill="#5b9bf8"><path d="M30 74q5 8 0 11-6-3 0-11zM49 76q5 8 0 11-6-3 0-11zM68 74q5 8 0 11-6-3 0-11z"/></g>', 38, 44, 'M43 57q5-4 10 0'],
};
export const character = k => { const c = C[k], u = 'c' + ++n; return `<svg class="char" viewBox="0 0 96 96" aria-hidden="true"><defs><linearGradient id="${u}" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs>${c[3]}<path d="${c[2]}" fill="url(#${u})"/><g fill="${INK}"><circle cx="${c[4]}" cy="${c[5]}" r="3.200"/><circle cx="${c[4] + (k === 'wave' ? 15 : 20)}" cy="${c[5]}" r="3.200"/><path d="${c[6]}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g></svg>`; };

const PAL = { // سماء عليا، سماء سفلى، شمس، ثلاث طبقات أرض، ورق الشجر
  morning: ['#cbe8ff', '#fff4d4', '#ffcb3d', '#c9efc8', '#98dea6', '#62c98b', '#3fae76'], sea: ['#cdeeff', '#f2fcff', '#ffd354', '#b5e6fb', '#7ccff5', '#4bb2ee', '#f7f0d8'],
  night: ['#ddd6ff', '#fff0f0', '#ffe08a', '#d2c8ff', '#b2a4f8', '#a596f3', '#7667d9'], mint: ['#d0f5e8', '#fdfbe0', '#ffd045', '#b9ecd6', '#83dabb', '#4fc49d', '#36a783'],
  peach: ['#ffe2cf', '#fffbe9', '#ff9f68', '#ffdcae', '#ffc27d', '#ffa65c', '#f0874a'], rose: ['#ffdfea', '#fff8ec', '#ffbf52', '#ffcfde', '#ffacc6', '#f98bae', '#ea6d96'],
};
export const cloud = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".9" d="M14 30a13 13 0 0 1 0-26 18 18 0 0 1 33-3 15 15 0 0 1 6 29z"/>`;
export const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1.500 0h3v-14h-3z" fill="#a8765a"/><ellipse cy="-22" rx="10" ry="14" fill="${c}"/><ellipse cx="-3" cy="-26" rx="5" ry="7" fill="#fff" opacity=".22"/></g>`;
export function scene(k = 'morning', faces) { // العناصر على اليسار، واليمين فارغ للنص
  const p = PAL[k] || PAL.morning, u = 's' + ++n, sea = k === 'sea';
  const pop = (id, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${faceG(id, 'p' + ++n)}</g>`;
  return `<svg class="scene" viewBox="0 0 400 200" preserveAspectRatio="xMinYMid slice" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><path fill="url(#${u})" d="M0 0h400v200H0z"/>
${k === 'night' ? `<path d="M108 34a27 27 0 1 0 24 40 22 22 0 0 1-24-40z" fill="${p[2]}"/><g fill="#fff"><circle cx="60" cy="40" r="2.500"/><circle cx="150" cy="28" r="2"/><circle cx="34" cy="78" r="2"/><circle cx="176" cy="66" r="2.500"/></g>` : faces ? '' : `<circle cx="104" cy="72" r="50" fill="${p[2]}" opacity=".2"/><g transform="translate(66 34) scale(.63)">${sunG('happy', 'q' + ++n)}</g>`}${cloud(22, 34, .8)}${cloud(158, 22, .62)}
${faces ? `<g transform="translate(66 14) scale(.8)">${sunG('wave', 'q' + ++n)}</g>` + pop('anxiety', 26, 78, .75) : ''}<path d="M0 132c50-34 100-36 160-8s140 30 240-2v78H0z" fill="${p[3]}"/>${faces ? pop('sadness', 134, 92, .8) : ''}
<path d="M0 158c60-28 120-22 190-4s140 12 210-12v58H0z" fill="${p[4]}"/>${faces ? pop('anger', 74, 124, .68) + pop('surprise', 188, 122, .62) : sea ? '<path d="M118 146h44l-7 12h-30z" fill="#ff8a6b"/><path d="M138 144v-34l22 30z" fill="#fff"/><path d="M135 144v-26l-14 24z" fill="#ffe7c2"/>' : tree(48, 152, 1, p[6]) + tree(68, 150, .75, p[6])}
<path d="M0 182c70-20 150-16 220-6s120 4 180-6v30H0z" fill="${p[5]}"/>${sea || faces ? '' : `<g fill="#fff"><circle cx="26" cy="186" r="2.500"/><circle cx="96" cy="184" r="2"/><circle cx="142" cy="190" r="2.500"/></g>`}</svg>`;
}
