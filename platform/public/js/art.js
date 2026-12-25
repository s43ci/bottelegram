// الهوية البصرية: زهرة من منحنيات ناعمة. لكل شعور لون وعدد بتلات وحدّة، وتتغير مع الشدة.
const TAU = Math.PI * 2;
export function petal(n, amp, r, rot = 0, sharp = 1, c = 32) {
  const pts = Array.from({ length: 72 }, (_, i) => { const t = i / 72 * TAU, w = Math.cos(n * (t - rot)), k = r * (1 + amp * Math.sign(w) * Math.abs(w) ** sharp); return [c + k * Math.sin(t), c - k * Math.cos(t)]; });
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z';
}
// [لون, لون داخلي, بتلات, سعة, حدة]
const E = {
  joy: ['#dfe98c', '#b9c84e', 8, .13, 1], anxiety: ['#f0cf8a', '#cf9f42', 11, .1, .8], anger: ['#e8a07c', '#c2613a', 9, .2, 1.5], sadness: ['#a9b9cc', '#6f87a3', 3, .1, 1], fear: ['#c3bad8', '#8b7db0', 13, .08, .7],
  shame: ['#e6bfb8', '#bd8078', 4, .11, 1], guilt: ['#d6c6a6', '#a48d5e', 5, .1, 1], disgust: ['#bccb97', '#84985a', 6, .17, 1.3], surprise: ['#a9d5cd', '#5f9d92', 12, .16, 1.1],
};
export const FORMS = new Set(Object.keys(E));
export const form = (id, c = '') => { const [a, b, n, k, s] = E[id]; return `<svg class="form ${c}" viewBox="0 0 64 64" aria-hidden="true"><path fill="${a}" d="${petal(n, k, 25, 0, s)}"/><path fill="${b}" opacity=".55" d="${petal(n, k, 14, Math.PI / n, s)}"/></svg>`; };
// شكل الشدة: دائرة هادئة عند الصفر، وحواف كثيرة عند العشرة
const MIX = [[176, 208, 188], [240, 207, 138], [226, 126, 84]];
export const tone = v => { if (v === undefined) return 'rgb(214 222 215)'; const k = v < 5 ? 0 : 1, f = v / 5 - k; return `rgb(${MIX[k].map((c, i) => Math.round(c + (MIX[k + 1][i] - c) * f)).join(' ')})`; };
export const heatPath = (v = 0, r = 25, rot = 0) => petal(4 + Math.round(v), .02 + v * .019, r, rot, 1 + v * .05);
export const heat = v => `<svg class="heatf" viewBox="0 0 64 64" aria-hidden="true"><path class="o" d="${heatPath(v, 25)}"/><path class="n" d="${heatPath(v, 15, .3)}"/></svg>`;
// الشعار
export const mark = (c = '') => `<svg class="mark ${c}" viewBox="0 0 64 64" aria-hidden="true"><path class="m1" d="${petal(6, .13, 27)}"/><path class="m2" d="${petal(6, .13, 17, Math.PI / 6)}"/><circle class="m3" cx="32" cy="32" r="6.500"/></svg>`;
