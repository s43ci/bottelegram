// أدوات التمارين التفاعلية. كل أداة ترسم نفسها من حالتها st، وتقول هل اكتملت.
import { html, mark, icon, duo, solid, raw, $ } from './ui.js';
import { EMOTIONS, BODY } from './content.js';
import { begin, say, finish, flip, switches, line } from './sound.js';
const PAT = { sigh: [['شهيق', 3, 1.300], ['شهيق ثانٍ', 1.5, 1.500], ['زفير طويل', 7, .7]], box: [['شهيق', 4, 1.500], ['احبس', 4, 1.500], ['زفير', 4, .7], ['انتظر', 4, .7]] };
const GR = [['5', 'أشياء تراها'], ['4', 'أشياء تلمسها'], ['3', 'أصوات تسمعها'], ['2', 'رائحتان تشمهما'], ['1', 'شيء تتذوقه']];
let timer; export const stopTimer = last => { clearInterval(timer); timer = null; finish(typeof last === 'string' && last, '#endline'); };
const SAY = { شهيق: 'in', 'شهيق ثانٍ': 'in2', احبس: 'hold', انتظر: 'wait' }, OUT = ['o1', 'o2', 'o3', 'o4'], LEAD = 6; // ثوانٍ للاستعداد قبل أول نفس

export const wheelView = st => { const e = EMOTIONS.find(x => x.id === st.emotion); return html`<div class="wheel">${EMOTIONS.map(x => html`<button type="button" class="petal ${st.emotion === x.id ? 'on' : ''}" data-act="t-emo" data-id="${x.id}" aria-pressed="${st.emotion === x.id}">${duo(x.id)}<span>${x.name}</span></button>`)}</div>
${e && html`<h3>أي كلمة أدق؟</h3><div class="chips">${[...e.fine, `${e.name} بشكل عام`].map(w => html`<button type="button" class="chip ${st.word === w ? 'on' : ''}" data-act="t-word" data-w="${w}" aria-pressed="${st.word === w}">${w}</button>`)}</div>`}
${st.word && html`<div class="emocard ${e.color}"><h3>${st.word}</h3><dl><dt>رسالته</dt><dd>${e.msg}</dd><dt>في الجسد</dt><dd>${e.body}</dd><dt>محفزات شائعة</dt><dd>${e.trig}</dd></dl></div>`}`; };
const bodyMap = st => { const at = { head: [100, 34, 26, 26], jaw: [100, 62, 17, 9], throat: [100, 78, 12, 9], shoulders: [100, 100, 54, 14], chest: [100, 132, 34, 20], stomach: [100, 174, 28, 22], hands: [100, 204, 78, 11], legs: [100, 268, 32, 58] }, on = st.parts || [];
  return html`<div class="bodywrap"><svg viewBox="0 0 200 340" class="bodymap" aria-hidden="true"><path d="M100 8a26 28 0 0 1 14 52l2 20c26 4 40 10 44 30l14 88a9 9 0 0 1-17 4l-19-70v66l-10 126a12 12 0 0 1-24 0l-4-108-4 108a12 12 0 0 1-24 0L62 198v-66l-19 70a9 9 0 0 1-17-4l14-88c4-20 18-26 44-30l2-20a26 28 0 0 1 14-52z"/>${on.map(k => raw(k === 'hands' ? '<circle cx="34" cy="200" r="15"/><circle cx="166" cy="200" r="15"/>' : `<ellipse cx="${at[k][0]}" cy="${at[k][1]}" rx="${at[k][2]}" ry="${at[k][3]}"/>`))}</svg><div><h3>أين تشعر به؟</h3><div class="chips">${BODY.map(([k, n]) => html`<button type="button" class="chip ${on.includes(k) ? 'on' : ''}" aria-pressed="${on.includes(k)}" data-act="t-part" data-id="${k}">${n}</button>`)}</div><h3>ما الإحساس؟</h3><div class="chips">${['شد', 'حرارة', 'ثقل', 'وخز', 'برودة', 'فراغ'].map(w => html`<button type="button" class="chip ${st.sense === w ? 'on' : ''}" aria-pressed="${st.sense === w}" data-act="t-sense" data-w="${w}">${w}</button>`)}</div></div></div>`; };

export function toolView(tool, st, ctx = {}) {
  const k = tool.kind;
  if (k === 'form') return html`${tool.hints && html`<ul class="hints">${tool.hints.map(h => html`<li>${h}</li>`)}</ul>`}${tool.fields.map(f => html`<label class="field" for="tf-${f.id}"><span>${f.label}</span>${f.type === 'text' ? html`<textarea id="tf-${f.id}" data-tf="${f.id}" rows="1" placeholder="مثال: ${f.ph}" maxlength="300">${st[f.id] || ''}</textarea>` : html`<textarea id="tf-${f.id}" data-tf="${f.id}" rows="2" placeholder="مثال: ${f.ph}" maxlength="1500">${st[f.id] || ''}</textarea>`}</label>`)}${tool.letter && html`<div class="letter"><b>رسالتك</b><p id="letter">${letter(tool, st)}</p></div>`}`;
  if (k === 'wheel') return wheelView(st);
  if (k === 'body') return bodyMap(st);
  if (k === 'quiz') return html`<div class="quiz">${tool.items.map((q, i) => { const a = st['q' + i]; return html`<fieldset class="q ${a === undefined ? '' : a === q.a ? 'ok' : 'no'}"><legend>${q.q}</legend>${q.o.map((o, j) => html`<button type="button" class="opt ${a === j ? 'on' : ''}" aria-pressed="${a === j}" data-act="t-quiz" data-i="${i}" data-j="${j}">${o}</button>`)}${a !== undefined && html`<p class="fb">${a === q.a ? html`${icon('check')} صحيح. ${q.why}` : 'ليست الأقرب، جرّب خيارًا آخر.'}</p>`}</fieldset>`; })}</div>`;
  if (k === 'sort') return html`<div class="quiz">${tool.cards.map((c, i) => { const a = st['c' + i]; return html`<fieldset class="q sort ${a === undefined ? '' : a === c.b ? 'ok' : 'no'}"><legend>${c.t}</legend><div class="row">${tool.bins.map((b, j) => html`<button type="button" class="opt ${a === j ? 'on' : ''}" aria-pressed="${a === j}" data-act="t-sort" data-i="${i}" data-j="${j}">${b}</button>`)}</div>${a !== undefined && html`<p class="fb">${a === c.b ? html`${icon('check')} ${c.why}` : 'فكّر مرة أخرى.'}</p>`}</fieldset>`; })}</div>${tool.own && html`<label class="field" for="tf-own"><span>من مشكلتك الحالية: ما الذي بيدك وما الذي ليس بيدك؟</span><textarea id="tf-own" data-tf="own" rows="2" maxlength="1500">${st.own || ''}</textarea></label>`}`;
  if (k === 'check') return html`<div class="checks">${tool.items.map((x, i) => html`<button type="button" class="checkrow ${st.on?.includes(i) ? 'on' : ''}" role="checkbox" aria-checked="${!!st.on?.includes(i)}" data-act="t-check" data-i="${i}"><i>${icon('check')}</i>${x}</button>`)}</div><label class="field" for="tf-plan"><span>${tool.plan}</span><textarea id="tf-plan" data-tf="plan" rows="1" maxlength="300">${st.plan || ''}</textarea></label>`;
  if (k === 'ground') return html`<div class="ground">${GR.map(([n, t]) => html`<label for="tf-g${n}"><b>${n}</b><span>${t}</span><textarea id="tf-g${n}" data-tf="g${n}" rows="1" maxlength="300">${st['g' + n] || ''}</textarea></label>`)}</div>`;
  if (k === 'breath') return html`<div class="breath"><div class="orb" id="orb">${mark()}</div><b class="orbt" id="orbt">${st.done ? 'أحسنت' : 'جاهز؟'}</b><p id="orbn" class="cue" aria-live="off">${st.done ? html`<span id="endline">${line('end')}</span>` : html`${tool.rounds} دورات، نحو ${Math.round(tool.rounds * PAT[tool.pattern].reduce((a, x) => a + x[1], 0) / 60 * 10) / 10} دقيقة`}</p><button type="button" class="btn big" data-act="t-breath">${solid('play')} ${st.done ? 'أعد التمرين' : 'ابدأ'}</button>${switches()}</div>`;
  if (k === 'timer') return html`<div class="breath"><div class="clock ${tool.wave ? 'wavey' : ''}"><i id="fill"></i><b id="clk">${sec(tool.phases.reduce((a, p) => a + p.t, 0))}</b></div><h3 id="pht">${st.done ? 'اكتمل' : tool.phases[0].title}</h3><p id="phx" class="cue">${st.done ? html`<span id="endline">${line('end')}</span>` : line(tool.phases[0].v)}</p><button type="button" class="btn big" data-act="t-timer">${solid('play')} ${st.done ? 'أعد التمرين' : 'ابدأ'}</button>${switches()}</div>`;
  if (k === 'kit') return html`<p class="muted">اختر ثلاث أدوات. المرتبة أولًا هي التي خفضت شدتك أكثر.</p><div class="checks">${ctx.kitOptions.map(o => html`<button type="button" class="checkrow ${st.kit?.includes(o.id) ? 'on' : ''}" role="checkbox" aria-checked="${!!st.kit?.includes(o.id)}" data-act="t-kit" data-id="${o.id}"><i>${icon('check')}</i>${o.name}${o.drop > 0 && html`<small>خفضت ${o.drop}</small>`}</button>`)}</div>`;
}
const letter = (tool, st) => tool.fields.map(f => (st[f.id] || '').trim()).filter(Boolean).join('. ') || 'ستظهر هنا وأنت تكتب.';
export const refreshLetter = (tool, st) => { const l = $('#letter'); if (l) l.textContent = letter(tool, st); };
const sec = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function toolReady(tool, st) { // نص ما ينقص، أو فارغ
  const has = k => (st[k] || '').trim().length > 0;
  switch (tool.kind) {
    case 'form': return tool.fields.every(f => has(f.id)) ? '' : 'أكمل كل الحقول، ولو بكلمة واحدة.';
    case 'wheel': return st.word ? '' : 'اختر الشعور ثم الكلمة الأدق.';
    case 'body': return st.parts?.length && st.sense ? '' : 'اختر منطقة واحدة على الأقل والإحساس.';
    case 'quiz': return tool.items.every((q, i) => st['q' + i] === q.a) ? '' : 'أجب عن كل الأسئلة حتى تصل إلى الجواب الصحيح.';
    case 'sort': return tool.cards.every((c, i) => st['c' + i] === c.b) && (!tool.own || has('own')) ? '' : 'صنّف كل البطاقات أولًا' + (tool.own ? '، واكتب من مشكلتك.' : '.');
    case 'check': return st.on?.length && has('plan') ? '' : 'علّم خيارًا واحدًا على الأقل واكتب خطتك.';
    case 'ground': return ['g5', 'g4', 'g3', 'g2', 'g1'].every(has) ? '' : 'املأ الحواس الخمس. إذا لا توجد رائحة أو مذاق فاكتب «لا شيء».';
    case 'kit': return st.kit?.length === 3 ? '' : 'اختر ثلاث أدوات بالضبط.';
    default: return st.done ? '' : 'أكمل المؤقت مرة واحدة على الأقل.';
  }
}
export function toolAct(act, el, tool, st, redraw) { // يعيد true إذا تعامل مع الحدث
  const d = el.dataset, tog = (k, v, max) => { const a = st[k] || []; st[k] = a.includes(v) ? a.filter(x => x !== v) : max && a.length >= max ? a : [...a, v]; };
  switch (act) {
    case 't-emo': st.emotion = d.id; st.word = ''; break;
    case 't-word': st.word = d.w; break; case 't-sense': st.sense = d.w; break;
    case 't-part': tog('parts', d.id); break; case 't-check': tog('on', +d.i); break; case 't-kit': tog('kit', d.id, 3); break;
    case 't-quiz': st['q' + d.i] = +d.j; break; case 't-sort': st['c' + d.i] = +d.j; break;
    case 't-snd': flip(d.k); return true;
    case 't-breath': runBreath(tool, st, redraw); return true; case 't-timer': runTimer(tool, st, redraw); return true;
    default: return false;
  }
  redraw(); return true;
}
function runBreath(tool, st, redraw) {
  if (timer) { stopTimer(); redraw(); return; }
  const pat = PAT[tool.pattern], len = pat.reduce((a, x) => a + x[1], 0), t0 = performance.now() + LEAD * 1000; let last = -1; $('[data-act=t-breath]').textContent = 'إيقاف'; begin(['ready', ...pat.map(x => SAY[x[0]]).filter(Boolean), ...OUT, 'end']); say('ready', '#orbt');
  const tick = () => {
    const e = (performance.now() - t0) / 1000, r = Math.floor(e / len); if (!$('#orb')) return stopTimer(); if (e < 0) { $('#orbn').textContent = `نبدأ بعد ${Math.ceil(-e)}`; return; }
    if (r >= tool.rounds) { stopTimer('end'); st.done = true; redraw(); return; }
    let x = e % len, i = 0; while (x >= pat[i][1]) x -= pat[i++][1];
    const key = r * 10 + i; if (key !== last) { last = key; const o = $('#orb'); o.style.transitionDuration = pat[i][1] + 's'; o.style.transform = `scale(${pat[i][2]})`; say(SAY[pat[i][0]] || OUT[r % 4], '#orbt'); navigator.vibrate?.(20); }
    $('#orbn').textContent = `${pat[i][0]} ${Math.ceil(pat[i][1] - x)} — الدورة ${r + 1} من ${tool.rounds}`;
  };
  timer = setInterval(tick, 100); tick();
}
function runTimer(tool, st, redraw) {
  if (timer) { stopTimer(); redraw(); return; }
  const total = tool.phases.reduce((a, p) => a + p.t, 0), t0 = performance.now(); let last = -1; $('[data-act=t-timer]').textContent = 'إيقاف'; const cues = tool.phases.flatMap(p => [p.v, p.m]).filter(Boolean); begin([...cues, 'end']); let mid = -1;
  const tick = () => {
    const e = (performance.now() - t0) / 1000; if (!$('#clk')) return stopTimer(); if (e >= total) { stopTimer('end'); st.done = true; redraw(); return; }
    let x = e, i = 0; while (x >= tool.phases[i].t) x -= tool.phases[i++].t;
    if (i !== last) { last = i; $('#pht').textContent = tool.phases[i].title; say(tool.phases[i].v, '#phx'); navigator.vibrate?.(30); }
    if (tool.phases[i].m && mid !== i && x > tool.phases[i].t * .55) { mid = i; say(tool.phases[i].m, '#phx'); }
    $('#clk').textContent = sec(Math.ceil(total - e)); $('#fill').style.height = e / total * 100 + '%';
  };
  timer = setInterval(tick, 200); tick();
}
export const FREE = { // أدوات الطوارئ المفتوحة دائمًا
  sigh: { name: 'التنفس المزدوج', icon: 'wind', tool: { kind: 'breath', pattern: 'sigh', rounds: 6 }, sub: 'نحو دقيقة' },
  box: { name: 'التنفس الصندوقي', icon: 'box', tool: { kind: 'breath', pattern: 'box', rounds: 5 }, sub: '4‑4‑4‑4' },
  ground: { name: 'مرساة الحواس', icon: 'anchor', tool: { kind: 'ground' }, sub: '5‑4‑3‑2‑1' },
};
