'use strict';
/* Full exam simulation. Loaded before app.js; uses its globals only at call time. */

const SIMKEY = 'amirnet.sim', SIMRES = 'amirnet.simres';
const SIM_TYPES = {
  completion: { en: 'Sentence Completion', he: 'השלמת משפטים', min: 4, how: 'Each sentence has a missing word or words. Choose the answer that best completes the sentence.' },
  reading: { en: 'Reading Comprehension', he: 'הבנת הנקרא', min: 15, how: 'Read the text and answer the questions that follow. Base your answers only on the text.' },
  restatement: { en: 'Restatement', he: 'ניסוח מחדש', min: 6, how: 'Choose the sentence that best expresses the meaning of the original sentence.' },
  grammar: { en: 'Grammar in Context', he: 'דקדוק בהקשר', min: 4, how: 'Each sentence has a missing part. Choose the answer that best completes the sentence.' },
  typed: { en: 'Word Formation', he: 'בניית מילים (הקלדה)', min: 3, how: 'Use the word given in bold to form a new word that correctly completes the sentence, and type it in the blank. One word, letters only.' },
  listening: { en: 'Listening Text Continuation', he: 'השלמת קטע האזנה', min: 4, how: 'You will hear a short recording that ends with a tone before the last sentence is complete. Choose the words that best continue it. You may listen more than once, but the clock keeps running.' },
};
const SIM = { list: [], q: {} };
let simWithExp = true, X = null, simTick = 0, simWake = null, simPassTop = 0, simBeep = null;

const simQ = id => SIM.q[id] || D.q[id];
const simDef = id => SIM.list.find(s => s.id === +id);
const simSections = x => simDef(x.sim).sections.filter(s => x.exp || !s.exp);
const simMissing = s => s.sections.some(sec => sec.ids.some(id => !simQ(id)));
const simMs = sec => SIM_TYPES[sec.type].min * 60000;
const mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };
const simAnswered = v => v != null && v !== '';
const simRight = (q, v) => simAnswered(v) && (q.type === 'typed' ? q.accept.includes(String(v).trim().toLowerCase()) : v === q.answer);

function loadSim(f) {
  SIM.list = f.sims || [];
  (f.questions || []).forEach(q => { SIM.q[q.id] = q; if (q.chapter) D.q[q.id] = q; }); // chapter questions can also go to the notebook
}
// Questions of a simulation that hasn't been taken stay out of regular practice, so they are new in the exam
function simReserved(id) {
  const res = getJ(SIMRES) || {};
  return !S.stats[id] && SIM.list.some(s => !res[s.id] && !simMissing(s) && s.sections.some(sec => sec.ids.includes(id)));
}

/* ---------- lobby ---------- */
function simHome() {
  setTop('סימולציה מלאה', '#/'); setBottom('');
  const open = getJ(SIMKEY), res = getJ(SIMRES) || {};
  if (SIM.list.some(simMissing)) {
    app.innerHTML = `<div class="card"><h4>🔒 צריך לטעון את השאלות הפרטיות</h4><p>הסימולציות בנויות מהשאלות הקשות במאגר שלך, כולל קטעי קריאה שנוספו עכשיו. ${bankCount('completion') ? 'המאגר שבמכשיר הזה ישן, אז צריך לפתוח את הקישור האישי פעם נוספת.' : 'פתח את הקישור האישי במכשיר הזה.'}</p>${linkBox()}</div>`;
    return bindLink();
  }
  let h = '';
  if (open && simDef(open.sim)) h += `<div class="card"><b>סימולציה ${open.sim} פתוחה</b><div class="small muted">חלק ${open.sec + 1} מתוך ${simSections(open).length}. השעון ממשיך לרוץ.</div><div class="btn-row" style="margin-top:.7rem"><a class="btn" href="#/exam">המשך</a><button class="btn secondary" id="simDrop">מחק</button></div></div>`;
  h += '<div class="list">';
  SIM.list.forEach(s => {
    const r = res[s.id], done = r && simScore(r).core;
    const secs = s.sections.filter(x => simWithExp || !x.exp), min = secs.reduce((a, x) => a + SIM_TYPES[x.type].min, 0);
    h += `<div class="card sim-card"><div class="sim-head"><h3>סימולציה ${s.id}</h3>${done ? pctBadge(Math.round(100 * done.ok / done.n)) : ''}</div>
      <div class="small muted">${secs.length} חלקים · ${secs.reduce((a, x) => a + x.ids.length, 0)} שאלות · עד ${min} דקות</div>
      <div class="btn-row"><button class="btn" data-sim="${s.id}">${r ? 'התחל מחדש' : 'התחל'}</button>${r ? `<a class="btn secondary" href="#/simres/${s.id}">הטעויות שלי</a>` : ''}</div></div>`;
  });
  h += `</div><div class="card"><h4>חלקים ניסיוניים (7–8)</h4><div class="chips"><button class="chip ${simWithExp ? 'on' : ''}" data-exp="1">כולל, כמו במבחן</button><button class="chip ${simWithExp ? '' : 'on'}" data-exp="">בלי</button></div><div class="small muted">סימולציה 1: דקדוק ובניית מילים בהקלדה. סימולציה 2: האזנה ודקדוק. הם מקבלים ציון נפרד.</div></div>`;
  h += `<div class="card"><h4>החוקים, כמו במבחן</h4><ul class="sim-rules">
    <li>לכל חלק יש שעון משלו. זמן שנשאר לא עובר לחלק הבא.</li>
    <li>בתוך חלק אפשר לדלג, לחזור ולשנות. לחלק קודם אי אפשר לחזור.</li>
    <li>כשהזמן נגמר עוברים אוטומטית. שאלה ריקה נחשבת טעות, אז תמיד כדאי לנחש.</li>
    <li>לחלק הבא אפשר לעבור לפני הזמן רק אם ענית על הכול.</li>
    <li>🔊 הקראה: מסמנים טקסט ולוחצים <bdi>Listen</bdi>.</li>
    <li>לחיצה על השעון מסתירה אותו, ו-⚑ מסמן שאלה לחזרה.</li></ul>
    <div class="small muted">המבחן האמיתי מתאים את הקושי לתשובות שלך. כאן כל השאלות מהקשות במאגר, אז אל תיבהל מכמה טעויות.</div></div>`;
  app.innerHTML = h;
  app.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => { simWithExp = !!b.dataset.exp; simHome(); });
  app.querySelectorAll('[data-sim]').forEach(b => b.onclick = () => {
    if (getJ(SIMKEY) && !confirm('יש סימולציה פתוחה. למחוק אותה ולהתחיל חדשה?')) return;
    const x = { sim: +b.dataset.sim, exp: simWithExp, sec: 0, i: 0, ans: {}, flag: {}, used: [], view: 'p', hide: false, end: 0 };
    x.end = Date.now() + simMs(simSections(x)[0]);
    setJ(SIMKEY, x); go('#/exam');
  });
  const drop = $('#simDrop'); if (drop) drop.onclick = () => { if (confirm('למחוק את הסימולציה הפתוחה? התשובות בה לא יישמרו.')) { setJ(SIMKEY, null); simHome(); } };
}

/* ---------- the exam screen ---------- */
function exam() {
  X = getJ(SIMKEY);
  if (!X || !simDef(X.sim) || simMissing(simDef(X.sim))) { X = null; return go('#/sim'); }
  document.body.classList.add('exam-on'); setBottom(''); setTop('סימולציה', '#/sim');
  TTS.manual = true; TTS.onmark = examListenBtn; TTS.onstate = examListenBtn;
  app.innerHTML = '<div class="exam" dir="ltr" lang="en"></div>';
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { simWake = w; }).catch(() => { });
  clearInterval(simTick); simTick = setInterval(examClock, 250);
  if (Date.now() >= X.end) return examAdvance(true);
  examDraw(true);
}
function examLeave() { // called by the router on every other page
  if (!document.body.classList.contains('exam-on')) return;
  document.body.classList.remove('exam-on'); clearInterval(simTick); X = null;
  TTS.stop(); TTS.manual = false; TTS.onmark = TTS.onstate = null;
  if (simWake) { simWake.release().catch(() => { }); simWake = null; }
}
const examSave = () => setJ(SIMKEY, X);
const examSec = () => simSections(X)[X.sec];
const examFull = () => examSec().ids.every(id => simAnswered(X.ans[id]));

function examClock() {
  if (!X) return;
  const left = X.end - Date.now();
  if (left <= 0) return examAdvance(true);
  const c = $('#xClock'); if (!c) return;
  c.textContent = X.hide ? '⏱ Show' : mmss(left);
  c.classList.toggle('low', left < 30000 && !X.hide);
}
function examAdvance(timeout) {
  const secs = simSections(X), sec = secs[X.sec];
  X.used[X.sec] = Math.min(simMs(sec), Math.max(0, simMs(sec) - (X.end - Date.now())));
  TTS.stop(); simPassTop = 0;
  if (X.sec + 1 >= secs.length) return examFinish();
  X.sec++; X.i = 0; X.view = 'p'; X.end = Date.now() + simMs(secs[X.sec]);
  examSave(); examDraw(true);
  if (timeout) toast(`הזמן נגמר. עברת לחלק ${X.sec + 1}`);
}
function examFinish() {
  const r = { sim: X.sim, exp: X.exp, ans: X.ans, flag: X.flag, used: X.used, date: today() };
  simSections(X).forEach(sec => sec.ids.forEach(id => { if (D.q[id]) record(D.q[id], simRight(D.q[id], X.ans[id])); }));
  const all = getJ(SIMRES) || {}; all[X.sim] = r; setJ(SIMRES, all); setJ(SIMKEY, null);
  go(`#/simres/${r.sim}`);
}

function examDraw(newQ) {
  const root = $('.exam'), secs = simSections(X), sec = secs[X.sec], T = SIM_TYPES[sec.type], id = sec.ids[X.i], q = simQ(id), v = X.ans[id];
  const P = q.passageId && D.passages[q.passageId];
  let h = `<div class="x-top"><div class="x-ruler">${secs.map((_, i) => `<i class="${i < X.sec ? 'done' : i === X.sec ? 'now' : ''}"></i>`).join('')}</div>
    <div class="x-bar"><button class="x-btn" id="xExit" aria-label="Exit">✕</button><div class="x-name"><b>${T.en}</b><span>Section ${X.sec + 1} of ${secs.length}${sec.exp ? ' · Experimental' : ''}</span></div><button class="x-btn" id="xInfo" aria-label="Instructions"><span class="x-long">Instructions</span><span class="x-short">?</span></button><button class="x-clock" id="xClock" aria-label="Hide or show the clock"></button></div>
    <div class="x-nums">${sec.ids.map((k, i) => `<button data-i="${i}" class="${i === X.i ? 'now' : ''} ${simAnswered(X.ans[k]) ? 'ans' : ''}" aria-label="Question ${i + 1}">${i + 1}${X.flag[k] ? '<em>⚑</em>' : ''}</button>`).join('')}<span class="x-gap"></span><button class="x-flag ${X.flag[id] ? 'on' : ''}" id="xFlag" aria-pressed="${!!X.flag[id]}">⚑ Flag</button></div>
    ${P ? `<div class="x-tabs"><button data-v="p" class="${X.view === 'p' ? 'on' : ''}">Text</button><button data-v="q" class="${X.view === 'q' ? 'on' : ''}">Question ${X.i + 1}</button></div>` : ''}</div>`;
  h += `<div class="x-body ${P ? `split v-${X.view}` : ''}">`;
  if (P) h += `<div class="x-pane x-pass">${passageHTML({ paragraphs: P.paragraphs }, q.highlight, ' tts')}</div>`;
  h += `<div class="x-pane x-quest"><div class="card tts">`;
  if (q.sentence) h += `<div class="q-orig">${esc(q.sentence)}</div>`;
  if (q.type === 'listening') h += `<button class="btn x-play" id="xPlay">▶ Play recording</button><div class="small muted center" id="xPlayNote"></div>`;
  if (q.type === 'typed') {
    h += `<div class="x-base">${esc(q.base)}</div><div class="q-text">${esc(q.question).replace(/_{3,}/, '<input id="xType" type="text" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="24" aria-label="Your answer">')}</div>`;
  } else {
    const word = simAnswered(v) && q.question && /_{3,}/.test(q.question) ? `<span class="blank filled">${esc(q.options[v])}</span>` : '<span class="blank"></span>';
    h += `<div class="q-text" id="xText">${esc(q.question || 'Choose the best restatement of the sentence above.').replace(/_{3,}/, () => word)}</div><div class="options">${q.options.map((o, i) => `<div class="opt ${v === i ? 'sel' : ''}" data-o="${i}" role="button" tabindex="0"><span class="num">(${i + 1})</span><span class="opt-t">${esc(o)}</span></div>`).join('')}</div>`;
  }
  h += `</div></div></div>`;
  h += `<div class="x-foot"><button class="x-btn" id="xPrev" ${X.i ? '' : 'disabled'} aria-label="Previous question">←</button><button class="x-btn" id="xNext" ${X.i + 1 < sec.ids.length ? '' : 'disabled'} aria-label="Next question">→</button><button class="x-btn x-listen" id="xListen"></button><button class="btn" id="xGo">${X.sec + 1 < secs.length ? 'Next Section' : 'Finish Test'}</button></div>`;
  if (newQ) TTS.text = '';
  root.innerHTML = h;
  examClock(); examListenBtn(); examReady();

  const pass = $('.x-pass');
  if (pass) { pass.onscroll = () => { if (pass.offsetParent) simPassTop = pass.scrollTop; }; examPassage(newQ); }
  root.querySelectorAll('[data-i]').forEach(b => b.onclick = () => examGo(+b.dataset.i));
  root.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { if (!TTS.dragged) examPick(+b.dataset.o); });
  root.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { X.view = b.dataset.v; examSave(); examDraw(false); });
  root.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { S.set.fs = Math.min(24, Math.max(14, (S.set.fs || 17) + +b.dataset.fs)); save(); applyFs(); });
  $('#xPrev').onclick = () => examGo(X.i - 1);
  $('#xNext').onclick = () => examGo(X.i + 1);
  $('#xFlag').onclick = () => { X.flag[id] = !X.flag[id]; examSave(); examDraw(false); };
  $('#xClock').onclick = () => { X.hide = !X.hide; examSave(); examClock(); };
  $('#xInfo').onclick = () => examInfo(T);
  $('#xExit').onclick = () => { if (confirm('לצאת מהסימולציה? השעון ימשיך לרוץ, ואפשר לחזור אליה ממסך הבית.')) go('#/sim'); };
  $('#xGo').onclick = () => {
    if (!examFull()) return toast('אפשר לעבור רק אחרי שעונים על כל השאלות בחלק');
    const sn = X.sec;
    if (confirm(sn + 1 < secs.length ? 'לעבור לחלק הבא? לא תוכל לחזור לחלק הזה.' : 'לסיים את הסימולציה?') && X && X.sec === sn && Date.now() < X.end) examAdvance(false);
  };
  const L = $('#xListen');
  L.onpointerdown = e => { if (e.pointerType === 'mouse') e.preventDefault(); }; // keep the marking
  L.onclick = () => { if (TTS.speaking) TTS.stop(); else if (TTS.text) TTS.say(TTS.text); else toast('קודם מסמנים מילה או משפט, ואז לוחצים Listen'); };
  const ty = $('#xType'); if (ty) { ty.value = v || ''; ty.oninput = () => { X.ans[id] = ty.value = ty.value.replace(/[^A-Za-z]/g, ''); examSave(); examMark(); }; }
  const pl = $('#xPlay'); if (pl) pl.onclick = () => examPlay(q, pl);
}
// Desktop shows text and question together; bring the words the question refers to into view
function examPassage(newQ) {
  const pass = $('.x-pass'), m = pass.querySelector('mark');
  if (!pass.offsetParent) return;
  pass.scrollTop = simPassTop;
  if (newQ && m) { const a = pass.getBoundingClientRect(), b = m.getBoundingClientRect(); if (b.top < a.top || b.bottom > a.bottom) pass.scrollTop += b.top - a.top - a.height / 3; }
}
function examGo(i) {
  if (i < 0 || i >= examSec().ids.length) return;
  TTS.stop(); X.i = i; if (examSec().type === 'reading') X.view = 'q'; examSave(); examDraw(true);
}
function examPick(o) {
  const q = simQ(examSec().ids[X.i]); X.ans[q.id] = o; examSave();
  document.querySelectorAll('.exam .opt').forEach(x => x.classList.toggle('sel', +x.dataset.o === o));
  const b = $('#xText .blank'); if (b) { b.className = 'blank filled'; b.textContent = q.options[o]; }
  examMark();
}
function examMark() { const sec = examSec(), b = $(`.x-nums [data-i="${X.i}"]`); if (b) b.classList.toggle('ans', simAnswered(X.ans[sec.ids[X.i]])); examReady(); }
function examReady() { const b = $('#xGo'); if (b) b.classList.toggle('off', !examFull()); }
function examListenBtn() {
  const b = $('#xListen'); if (!b) return;
  b.innerHTML = TTS.speaking ? '◼ Stop' : '🔊 Listen'; b.classList.toggle('on', !!TTS.text || TTS.speaking);
  const p = $('#xPlay'); if (p && !TTS.speaking) p.textContent = '▶ Play recording';
}
function examInfo(T) {
  const d = document.createElement('div'); d.className = 'x-modal'; d.dir = 'ltr';
  d.innerHTML = `<div class="card"><h3>${T.en}</h3><p>${T.how}</p><p class="small muted">Time: ${T.min} minutes. The clock keeps running while you read this.</p><button class="btn">Close</button></div>`;
  d.onclick = e => { if (e.target === d || e.target.closest('.btn')) d.remove(); };
  $('.exam').appendChild(d);
}
function examPlay(q, btn) {
  if (TTS.speaking) return TTS.stop();
  try { simBeep = simBeep || new (window.AudioContext || window.webkitAudioContext)(); simBeep.resume(); } catch (e) { simBeep = null; }
  const ok = TTS.say(q.clip, () => { // the tone that marks the missing ending
    if (!simBeep) return;
    const o = simBeep.createOscillator(), g = simBeep.createGain(); o.frequency.value = 880; g.gain.value = 0.15;
    o.connect(g).connect(simBeep.destination); o.start(); o.stop(simBeep.currentTime + 0.4);
  });
  if (ok) btn.textContent = '◼ Stop recording';
  else $('#xPlayNote').textContent = q.clip + ' ...'; // no English voice here: show the text so the question can still be answered
}
document.addEventListener('keydown', e => {
  if (!X || e.target.tagName === 'INPUT' || $('.x-modal')) return;
  if (/^[1-4]$/.test(e.key) && $('.exam .opt')) examPick(+e.key - 1);
  else if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('.opt')) { e.preventDefault(); examPick(+e.target.closest('.opt').dataset.o); }
  else if (e.key === 'ArrowRight' && !e.shiftKey) examGo(X.i + 1);
  else if (e.key === 'ArrowLeft' && !e.shiftKey) examGo(X.i - 1);
});

/* ---------- results: score and every mistake ---------- */
function simScore(r) {
  const out = { core: { ok: 0, n: 0 }, exp: { ok: 0, n: 0 }, types: {}, secs: [], wrong: [], right: [], empty: 0 };
  simSections(r).forEach((sec, si) => {
    const s = { sec, ok: 0, n: sec.ids.length, used: r.used[si] || 0 };
    sec.ids.forEach((id, i) => {
      const q = simQ(id); if (!q) return;
      const ok = simRight(q, r.ans[id]), it = { q, v: r.ans[id], si, i, sec, flag: r.flag[id] };
      if (ok) s.ok++; else if (!simAnswered(it.v)) out.empty++;
      (ok ? out.right : out.wrong).push(it);
    });
    const g = sec.exp ? out.exp : out.core; g.ok += s.ok; g.n += s.n;
    const t = out.types[sec.type] = out.types[sec.type] || { ok: 0, n: 0 }; t.ok += s.ok; t.n += s.n;
    out.secs.push(s);
  });
  return out;
}
function simItem({ q, v, si, i, sec, flag }) {
  let h = `<div class="sim-item"><div class="q-meta"><span class="tag">חלק ${si + 1} · שאלה ${i + 1}</span><span class="tag">${SIM_TYPES[sec.type].he}</span>${flag ? '<span class="tag">⚑ סימנת לחזרה</span>' : ''}</div><div class="card" dir="ltr" lang="en">`;
  if (q.sentence) h += `<div class="q-orig">${esc(q.sentence)}</div>`;
  if (q.clip) h += `<div class="q-orig">${esc(q.clip)} ...</div>`;
  if (q.base) h += `<div class="x-base">${esc(q.base)}</div>`;
  if (q.question) h += `<div class="q-text" style="margin-bottom:0">${esc(q.question).replace(/_{3,}/, '<span class="blank"></span>')}</div>`;
  h += '</div>';
  if (q.type !== 'typed') return h + feedbackHTML(q, simAnswered(v) ? v : null) + '</div>';
  const ok = simRight(q, v);
  return `${h}<div class="fb ${ok ? 'ok' : 'bad'}">${ok ? '✓ נכון!' : simAnswered(v) ? '✗ לא נכון' : '✗ לא ענית'}</div>${!ok && simAnswered(v) ? `<div class="exp bad"><h4>כתבת</h4><div dir="ltr">${esc(v)}</div></div>` : ''}<div class="exp ok"><h4>התשובה הנכונה</h4><div dir="ltr"><b>${esc(q.accept.join(' / '))}</b></div><p>${fmt(q.explanation)}</p></div></div>`;
}
function simResults(id) {
  const r = (getJ(SIMRES) || {})[id];
  if (!r || !simDef(id) || simMissing(simDef(id))) return go('#/sim');
  const s = simScore(r), pct = Math.round(100 * s.core.ok / s.core.n), used = s.secs.reduce((a, x) => a + x.used, 0);
  setTop(`סימולציה ${id}: תוצאות`, '#/sim');
  let h = `<div class="card"><div class="center muted">Test Over</div><div class="score-big">${s.core.ok}/${s.core.n}</div><div class="center muted">${pct}% בחלקים 1–6 · ${mmss(used)} דקות בסך הכול</div>${s.exp.n ? `<div class="center muted">חלקים ניסיוניים: ${s.exp.ok}/${s.exp.n}</div>` : ''}${s.empty ? `<div class="center" style="color:var(--bad);margin-top:.4rem">${s.empty === 1 ? 'שאלה אחת נשארה' : `${s.empty} שאלות נשארו`} בלי תשובה. במבחן תמיד כדאי לנחש.</div>` : ''}</div>`;
  h += '<div class="card"><h4>לפי סוג שאלה</h4>';
  Object.entries(s.types).forEach(([t, x]) => h += `<div class="sim-row"><span>${SIM_TYPES[t].he}</span><span>${x.ok}/${x.n}</span>${pctBadge(Math.round(100 * x.ok / x.n))}</div>`);
  h += '<h4 style="margin-top:1rem">לפי חלק</h4>';
  s.secs.forEach((x, i) => h += `<div class="sim-row"><span>${i + 1}. ${SIM_TYPES[x.sec.type].he}</span><span>${x.ok}/${x.n}</span><span class="small muted">${mmss(x.used)} מתוך ${mmss(simMs(x.sec))}</span></div>`);
  h += '<p class="small muted" style="margin:.8rem 0 0">זה לא ציון אמירנט (50–150). המבחן האמיתי מתאים את הקושי לתשובות, וכאן כל השאלות קשות.</p></div>';
  h += `<div class="section-title">${s.wrong.length ? `הטעויות שלי (${s.wrong.length})` : 'אין טעויות, מושלם! 🎉'}</div>`;
  let shown = null;
  s.wrong.forEach(it => {
    const p = it.q.passageId; if (p && p !== shown) { shown = p; h += `<details><summary>📄 קטע הקריאה</summary>${passageHTML(D.passages[p])}</details>`; }
    h += simItem(it);
  });
  if (s.right.length) h += `<details><summary>שאלות שענית נכון (${s.right.length})</summary>${s.right.map(simItem).join('')}</details>`;
  app.innerHTML = h;
  window.scrollTo(0, 0);
  app.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { S.set.fs = Math.min(24, Math.max(14, (S.set.fs || 17) + +b.dataset.fs)); save(); applyFs(); });
  const again = s.wrong.filter(it => D.q[it.q.id]).map(it => it.q.id);
  setBottom(`${again.length ? `<button class="btn" id="simRetry">תרגל את הטעויות (${again.length})</button>` : ''}<a class="btn secondary" href="#/sim">לסימולציות</a>`);
  const rt = $('#simRetry'); if (rt) rt.onclick = () => startSession(groupPassages(again), `טעויות מסימולציה ${id}`, `#/simres/${id}`);
}
