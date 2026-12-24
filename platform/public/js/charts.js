// الرسوم البيانية: كلها HTML وSVG بلا مكتبات، والاتجاه من اليمين إلى اليسار.
import { html, raw } from './ui.js';
const cl = v => Math.max(0, Math.min(100, v)), tipA = t => t ? html`data-tip="${t}"` : '';
// قبل ← بعد: نقطتان على خط واحد، والرقم خارج كل نقطة فلا يتداخلان
export function dumbbell(pre, post, tip) {
  const lab = (v, up) => html`<b style="${up ? `inset-inline-start:calc(${cl(v)}% + 13px)` : `inset-inline-end:calc(${100 - cl(v)}% + 13px)`}">${v}%</b>`;
  if (post === undefined) return html`<div class="db" ${tipA(tip)}><div><i class="pre" style="inset-inline-start:${cl(pre)}%"></i>${lab(pre, 1)}</div></div>`;
  const lo = Math.min(pre, post), hi = Math.max(pre, post);
  return html`<div class="db" ${tipA(tip)}><div><u style="inset-inline-start:${cl(lo)}%;width:${cl(hi) - cl(lo)}%"></u><i class="pre" style="inset-inline-start:${cl(pre)}%"></i><i class="post" style="inset-inline-start:${cl(post)}%"></i>${lab(hi, 1)}${lo !== hi && lab(lo, 0)}</div></div>`;
}
// أعمدة كبسولية: الأعلى بارز. items: [{ v, label, tip, show }]
export function caps(items, { all = true } = {}) {
  const mx = Math.max(1, ...items.map(x => x.v)), top = items.findIndex(x => x.v === mx);
  return html`<div class="caps" role="img" aria-label="${items.map(x => x.tip).join('، ')}">${items.map((x, i) => html`<div class="${i === top ? 'top' : ''}" ${tipA(x.tip)}><b>${x.v && (all || i === top) ? x.show ?? x.v : ''}</b><s><i style="height:${x.v ? Math.max(12, x.v / mx * 100) : 0}%"></i></s><span>${x.label}</span></div>`)}</div>`;
}
// شريط واحد مقسوم مع قائمة. parts: [{ k, name, v }]
export function split(parts) {
  const sum = parts.reduce((a, p) => a + p.v, 0) || 1;
  return html`<div class="dsplit"><div class="dbar" aria-hidden="true">${parts.filter(p => p.v).map(p => html`<i class="${p.k}" style="flex:${p.v}" data-tip="${p.name}: ${p.v} من ${sum}"></i>`)}</div><ul>${parts.map(p => html`<li><i class="${p.k}"></i><span>${p.name}</span><small>${Math.round(p.v / sum * 100)}%</small><b class="num">${p.v}</b></li>`)}</ul></div>`;
}
// خط ناعم. points: [{ v, label, tip, mark }]، والقيمة الفارغة تُترك بلا نقطة
export function trend(points, { max = 100, unit = '%', ticks = [0, 50, 100], cls = '' } = {}) {
  const n = points.length, X = i => (i + .5) / n * 100, P = points.map((p, i) => ({ ...p, i })).filter(p => p.v !== undefined && p.v !== null), pt = p => [100 - X(p.i), 100 - p.v / max * 100].map(x => +x.toFixed(2));
  const d = P.map((p, k) => { const [x, y] = pt(p); if (!k) return `M${x} ${y}`; const [a, b] = pt(P[k - 1]), m = (a + x) / 2; return `C${m} ${b} ${m} ${y} ${x} ${y}`; }).join('');
  const area = P.length > 1 ? `${d}L${pt(P.at(-1))[0]} 100L${pt(P[0])[0]} 100Z` : '';
  return html`<div class="trend ${cls}" role="img" aria-label="${P.map(p => p.tip).join('، ')}"><div class="ty">${ticks.map(t => html`<span style="bottom:${t / max * 100}%">${t}${unit}</span>`)}</div><div class="tp">${ticks.map(t => html`<hr style="bottom:${t / max * 100}%">`)}${raw(P.length > 1 ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="${area}"/><path class="ln" d="${d}"/></svg>` : '')}${P.map(p => html`<div class="tpt ${p.k || ''}" style="inset-inline-start:${X(p.i)}%;bottom:${p.v / max * 100}%" ${tipA(p.tip)}>${p.mark || html`<i></i><b>${p.v}${unit}</b>`}</div>`)}</div><div class="tx">${points.map(p => html`<span>${p.label}</span>`)}</div></div>`;
}
