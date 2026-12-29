'use strict';
/* Amirnet quick practice — vanilla JS SPA, progress in localStorage */

const EXAM_DATE = '2026-12-29';
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Hebrew text with embedded English: isolate Latin runs so bidi stays correct
const fmt = s => String(s ?? '').split(/([A-Za-z][A-Za-z0-9'’\-]*(?:[ ,.]+[A-Za-z0-9'’\-]+)*)/)
  .map((p, i) => i % 2 ? `<bdi>${esc(p)}</bdi>` : esc(p)).join('');
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dstr(new Date());
const addDays = (ds, n) => { const [y, m, d] = ds.split('-').map(Number); return dstr(new Date(y, m - 1, d + n)); };
const daysBetween = (a, b) => { const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number); return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 864e5); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- config ---------- */
const CHAPTERS = {
  reading: { name: 'הבנת הנקרא', en: 'Reading Comprehension', icon: '📖', file: 'reading' },
  completion: { name: 'השלמת משפטים', en: 'Sentence Completion', icon: '✍️', file: 'completion' },
  restatement: { name: 'ניסוח מחדש', en: 'Restatements', icon: '🔁', file: 'restatements' },
  grammar: { name: 'דקדוק בהקשר', en: 'Grammar in Context', icon: '🧩', file: 'grammar', isNew: true },
  wordform: { name: 'בניית מילים', en: 'Word Formation', icon: '🔤', file: 'wordform', isNew: true },
};
const MAIN = ['reading', 'completion', 'restatement'];
const SUBTYPES = {
  reading: { title: 'כותרת / רעיון מרכזי', purpose: 'מטרת הקטע / הפסקה', inference: 'הסקת מסקנות', detail: 'פרט (according to the passage)', attitude: 'עמדת הכותב / טון', vocab: 'מילה בהקשר', not_mentioned: 'מה לא מוזכר (NOT)' },
  completion: { contrast: 'ניגוד', cause: 'סיבה ותוצאה', addition: 'הוספה / חיזוק', context: 'הגדרה מתוך ההקשר', book: '🔒 השאלות שלי' },
  restatement: { cause: 'סיבה ותוצאה', contrast: 'ניגוד / ויתור', condition: 'תנאי', degree: 'כמתים ודרגה', comparison: 'השוואה', time: 'זמן ורצף', voice: 'סביל / מי עשה מה', double: 'ניגוד / שלילה כפולים', book: '🔒 השאלות שלי' },
  grammar: { tense: 'זמנים', conditional: 'משפטי תנאי', passive: 'סביל', clauses: 'משפטים מורכבים', connectors: 'מילות קישור ומבנה' },
  wordform: { noun: 'שם עצם', verb: 'פועל', adjective: 'שם תואר', adverb: 'תואר הפועל' },
};
const THEORY = {
  reading: [['reading-intro', 'איך לגשת לקטע קריאה'], ['reading-title', 'כותרת / רעיון מרכזי', 'title'], ['reading-purpose', 'מטרת הקטע / הפסקה', 'purpose'], ['reading-inference', 'הסקת מסקנות', 'inference'], ['reading-detail', 'שאלות פרט', 'detail'], ['reading-attitude', 'עמדת הכותב וטון', 'attitude'], ['reading-vocab', 'מילה בהקשר', 'vocab'], ['reading-not', 'שאלות NOT', 'not_mentioned'], ['traps', 'מילון המלכודות']],
  completion: [['completion', 'שיטה + טבלת מילות קישור']],
  restatement: [['restatement', 'שיטה ומלכודות נפוצות']],
  grammar: [['grammar', 'דקדוק בהקשר – מה חשוב לדעת']],
  wordform: [['wordform', 'בניית מילים – סיומות ותחיליות']],
  vocab: [['vocab', 'איך ללמוד מילים ביעילות']],
  new: [['listening-writing', 'חלקי ההאזנה והכתיבה']],
};
const TRAPS = {
  too_narrow: 'צר מדי (too narrow)', too_broad: 'רחב מדי (too broad)', distortion: 'עיוות (distortion)',
  opposite: 'הפוך מהקטע (opposite)', keyword: 'מלכודת מילת מפתח (keyword trap)', not_mentioned: 'לא נאמר בקטע (not stated)',
  extreme: 'קיצוני / הכללה מוגזמת (extreme)', partial: 'חלקי (partial)', detail: 'פרט במקום רעיון (detail)',
  true_irrelevant: 'נכון אבל לא עונה על השאלה', mentioned: 'כן מוזכר בקטע (mentioned)', wrong_logic: 'קשר לוגי שגוי (wrong logic)',
  wrong_meaning: 'משמעות לא מתאימה (wrong meaning)', similar_form: 'מילה דומה בצורה (look-alike)', collocation: 'צירוף לא טבעי (collocation)',
  reversed_cause: 'היפוך סיבה ותוצאה (reversed cause)', quantifier: 'שינוי כמות / דרגה (quantifier)', negation: 'היפוך שלילה (negation flip)',
  time_change: 'שינוי זמן (time change)', roles: 'החלפת תפקידים (who did what)', condition: 'שינוי תנאי (condition)',
  grammar: 'שגיאה דקדוקית (grammar)', wrong_pos: 'חלק דיבר שגוי (part of speech)', added_info: 'מוסיף מידע שלא נאמר (added info)',
  literal: 'פירוש מילולי / המשמעות הנפוצה (literal)', tone: 'טון שגוי (wrong tone)', certainty: 'שינוי מידת הוודאות (certainty)',
};
const VOC_INTERVALS = [0, 1, 2, 4, 8, 16, 30];

/* ---------- storage ---------- */
const KEY = 'amirnet.v1', SKEY = 'amirnet.session', LKEY = 'amirnet.last';
const fresh = () => ({ stats: {}, nb: {}, voc: {}, days: {}, myw: {}, set: { fs: 17 } });
let S = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return Object.assign(fresh(), s); } catch (e) { } return fresh(); })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const getJ = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const setJ = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

/* ---------- data ---------- */
const D = { q: {}, byCh: {}, passages: {}, vocab: [], vmap: {}, mine: [] };
async function loadData() {
  const get = f => fetch(`data/${f}.json`, { cache: 'no-cache' }).then(r => r.json());
  const keys = Object.keys(CHAPTERS);
  const [vocab, sim, myw, ...files] = await Promise.all([get('vocab').catch(() => []), get('sim').catch(() => ({})), get('my-words').catch(() => ({ words: [] })), ...keys.map(k => get(CHAPTERS[k].file).catch(() => ({ questions: [] })))]);
  keys.forEach((ch, i) => {
    const f = files[i];
    (f.passages || []).forEach(p => D.passages[p.id] = p);
    D.byCh[ch] = (f.questions || []).map(q => { q.chapter = ch; D.q[q.id] = q; return q; });
  });
  D.vocab = (vocab.words || vocab).map(v => Array.isArray(v) ? { w: v[0], pos: v[1], he: v[2], ex: v[3] } : v);
  D.vocab.forEach(v => D.vmap[v.w.toLowerCase()] = v);
  // "my words": words from data/my-words.json (strings = existing words, arrays = new entries)
  (myw.words || myw).forEach(e => {
    const v = Array.isArray(e) ? { w: e[0], pos: e[1], he: e[2], ex: e[3] } : D.vmap[String(e).toLowerCase()];
    if (!v) return;
    if (!D.vmap[v.w.toLowerCase()]) { D.vocab.push(v); D.vmap[v.w.toLowerCase()] = v; }
    D.mine.push(D.vmap[v.w.toLowerCase()].w);
  });
  loadSim(sim);
  applyBank(getJ(BKEY));
}

/* ---------- private questions: imported from the user's own file, kept only on this device ---------- */
const BKEY = 'amirnet.private';
const BANK_FIELD = { completion: 'question', restatement: 'sentence', reading: 'question' };
function parseBank(text) { // returns clean { q: questions, p: passages } or throws
  const f = JSON.parse(text), str = x => typeof x === 'string' && x.trim() !== '';
  if (!f || f.type !== 'amirnet-private-bank' || !Array.isArray(f.questions) || !f.questions.length) throw new Error('format');
  const passages = (Array.isArray(f.passages) ? f.passages : []).map(p => {
    if (!/^my-[\w-]+$/.test(p.id) || !str(p.title) || !Array.isArray(p.paragraphs) || !p.paragraphs.length || !p.paragraphs.every(str)) throw new Error('passage');
    return { id: p.id, title: p.title, paragraphs: p.paragraphs };
  });
  const ids = new Set();
  const questions = f.questions.map(q => {
    const field = BANK_FIELD[q.chapter];
    const ok = field && /^my-[\w-]+$/.test(q.id) && !ids.has(q.id) && str(q[field]) && [q.options, q.explanations].every(a => Array.isArray(a) && a.length === 4 && a.every(str)) && [0, 1, 2, 3].includes(q.answer)
      && (q.chapter !== 'reading' || (passages.some(p => p.id === q.passageId) && SUBTYPES.reading[q.subtype]));
    if (!ok) throw new Error('question');
    ids.add(q.id);
    const extra = q.chapter !== 'reading' ? { subtype: 'book' } : { subtype: q.subtype, passageId: q.passageId, ...(q.highlight && str(q.highlight.text) ? { highlight: { p: +q.highlight.p, text: q.highlight.text } } : {}) };
    return { id: q.id, chapter: q.chapter, ...extra, [field]: q[field], options: q.options, answer: q.answer, explanations: q.explanations,
      traps: [0, 1, 2, 3].map(i => (q.traps && TRAPS[q.traps[i]] ? q.traps[i] : null)), kw: (Array.isArray(q.kw) ? q.kw : []).filter(k => Array.isArray(k) && str(k[0]) && str(k[1])) };
  });
  return { q: questions, p: passages };
}
const isMine = q => q.id.startsWith('my-');
function applyBank(bank) {
  const { q = [], p = [] } = Array.isArray(bank) ? { q: bank } : bank || {}; // older versions stored only the questions array
  Object.keys(D.passages).forEach(id => { if (id.startsWith('my-')) delete D.passages[id]; });
  Object.keys(BANK_FIELD).forEach(ch => { D.byCh[ch] = D.byCh[ch].filter(x => { if (isMine(x)) delete D.q[x.id]; return !isMine(x); }); });
  p.forEach(x => D.passages[x.id] = x);
  q.forEach(x => { if (!D.byCh[x.chapter]) return; D.q[x.id] = x; D.byCh[x.chapter].push(x); });
}
const bankCount = ch => (D.byCh[ch] || []).filter(isMine).length;

/* ---------- stats & notebook ---------- */
function record(q, ok) {
  const t = today();
  const s = S.stats[q.id] || (S.stats[q.id] = { s: 0, c: 0 });
  s.s++; if (ok) s.c++; s.last = ok ? 1 : 0; s.d = t;
  const d = S.days[t] || (S.days[t] = { a: 0, c: 0 }); d.a++; if (ok) d.c++;
  if (!ok) {
    S.nb[q.id] = { a: (S.nb[q.id] && S.nb[q.id].a) || t, w: t, ok: [] };
  } else if (S.nb[q.id]) {
    const e = S.nb[q.id];
    if (e.w !== t && !e.ok.includes(t)) e.ok.push(t);
    if (e.ok.length >= 2) { delete S.nb[q.id]; setTimeout(() => toast('🎉 השאלה יצאה ממחברת הטעויות'), 300); }
  }
  save();
}
function chStats(ch) {
  const qs = D.byCh[ch] || []; let a = 0, c = 0, seen = 0;
  qs.forEach(q => { const s = S.stats[q.id]; if (s) { a += s.s; c += s.c; seen++; } });
  return { a, c, seen, total: qs.length, pct: a ? Math.round(100 * c / a) : null };
}
const pctBadge = p => p == null ? '<span class="pct none">—</span>' : `<span class="pct ${p >= 80 ? 'good' : p >= 60 ? 'mid' : 'low'}">${p}%</span>`;
const priority = q => { const s = S.stats[q.id]; if (!s) return 0; if (!s.last) return 1; return 2 + Math.min(s.c, 5) / 10 + Math.random() / 20; };

function pick(pool, n, groupByPassage) {
  n = Math.min(n, pool.length);
  const sorted = shuffle(pool.slice()).sort((a, b) => priority(a) - priority(b));
  if (!groupByPassage) return sorted.slice(0, n).map(q => q.id);
  // reading, mixed: whole passages first (best-priority passages), keep passage order
  const groups = {};
  sorted.forEach(q => (groups[q.passageId] = groups[q.passageId] || []).push(q));
  const order = Object.values(groups).sort((a, b) => avgPri(a) - avgPri(b));
  const out = [];
  for (const g of order) {
    if (out.length >= n) break;
    const room = n - out.length;
    const take = g.length <= room ? g : g.slice(0, room); // g already sorted by priority
    take.sort((a, b) => (D.byCh.reading.indexOf(a) - D.byCh.reading.indexOf(b)));
    out.push(...take);
  }
  return out.map(q => q.id);
}
const avgPri = g => g.reduce((s, q) => s + priority(q), 0) / g.length;
function groupPassages(ids) { // keep questions of the same passage together
  const order = []; const byP = {};
  ids.forEach(id => { const p = D.q[id].passageId || id; if (!byP[p]) { byP[p] = []; order.push(p); } byP[p].push(id); });
  // within a passage: keep passage order, but main-idea/title questions last (like the method says)
  const rank = id => (D.q[id].subtype === 'title' ? 1000 : 0) + (D.byCh.reading || []).indexOf(D.q[id]);
  return order.flatMap(p => D.q[byP[p][0]].passageId ? byP[p].sort((a, b) => rank(a) - rank(b)) : byP[p]);
}

/* ---------- ui helpers ---------- */
function setTop(title, back, right = '') {
  $('#title').textContent = title;
  const b = $('#backBtn'); b.hidden = !back; b.onclick = () => { location.hash = back; };
  $('#topRight').innerHTML = right;
  document.title = title === 'אמירנט' ? 'אמירנט – תרגול מהיר' : `${title} · אמירנט`;
}
function setBottom(html) { const bb = $('#bottombar'); if (!html) { bb.hidden = true; bb.innerHTML = ''; return; } bb.hidden = false; bb.innerHTML = `<div class="inner">${html}</div>`; }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const rowLink = (href, ico, name, sub, right = '<span class="chev">‹</span>') =>
  `<a class="row-link" href="${href}"><span class="ico">${ico}</span><span class="main"><div class="name">${name}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</span>${right}</a>`;

/* ---------- views ---------- */
function home() {
  setTop('אמירנט', null); setBottom('');
  const t = today(); const left = daysBetween(t, EXAM_DATE); const d = S.days[t];
  const sess = getJ(SKEY);
  let h = '';
  if (sess && sess.i < sess.ids.length) h += `<div class="card"><div class="btn-row" style="align-items:center"><div><b>יש תרגול פתוח</b><div class="small muted">${esc(sess.title)} · ${sess.i + 1}/${sess.ids.length}</div></div><a class="btn" href="#/quiz" style="flex:0 0 auto;width:auto">המשך</a></div></div>`;
  h += `<div class="card hero"><div class="big">${left === 1 ? 'המבחן מחר' : left > 0 ? `עוד ${left} ימים למבחן` : left === 0 ? 'היום המבחן – בהצלחה! 💪' : 'בהצלחה!'}</div>
    <div class="muted">${d ? `היום: ${d.a} שאלות · ${Math.round(100 * d.c / d.a)}% הצלחה` : 'עוד לא תרגלת היום – אפילו 5 שאלות זה משהו.'}</div></div>`;
  const sim = getJ(SIMKEY), simDone = Object.keys(getJ(SIMRES) || {}).length;
  h += `<div class="list">${rowLink(sim ? '#/exam' : '#/sim', '⏱️', 'סימולציה מלאה', sim ? `סימולציה ${sim.sim} פתוחה, השעון רץ. לחץ כדי להמשיך` : `2 מבחנים עם שעון והקראה${simDone ? ` · סיימת ${simDone}/2` : ''}`)}</div>`;
  h += '<div class="section-title">פרקים</div><div class="list">';
  MAIN.forEach(ch => { const s = chStats(ch); h += rowLink(`#/ch/${ch}`, CHAPTERS[ch].icon, CHAPTERS[ch].name, `${s.seen}/${s.total} שאלות נענו`, pctBadge(s.pct)); });
  const hp = hardPool('both', 'all'), hs = hp.filter(q => S.stats[q.id]).length;
  h += rowLink('#/hard', '🔥', 'סופר קשה', `השלמה + ניסוח מחדש עם מילים קשות · ${hs}/${hp.length} נענו`);
  const vs = vocStats();
  h += rowLink('#/vocab', '🗂️', 'אוצר מילים', `${vs.known}/${vs.total} מילים ידועות${vs.due ? ` · ${vs.due} לחזרה היום` : ''}`);
  h += '</div><div class="section-title">עוד</div><div class="list">';
  const nbn = Object.keys(S.nb).filter(id => D.q[id]).length;
  h += rowLink('#/notebook', '📕', 'מחברת טעויות', nbn ? `${nbn} שאלות לחזרה` : 'ריקה – כל הכבוד', nbn ? `<span class="pct low">${nbn}</span>` : undefined);
  h += rowLink('#/new', '🆕', 'פרקים חדשים', 'דקדוק בהקשר · בניית מילים · האזנה וכתיבה');
  const mine = Object.keys(BANK_FIELD).reduce((a, ch) => a + bankCount(ch), 0);
  h += rowLink('#/import', '🔒', 'השאלות שלי', mine ? `${mine} שאלות, רק במכשיר הזה` : 'ייבוא קובץ שאלות פרטי');
  h += rowLink('#/theory/traps', '🪤', 'מילון המלכודות', 'כל סוגי המסיחים במקום אחד');
  h += '</div><p class="center small muted" style="margin-top:1.5rem">ההתקדמות נשמרת במכשיר הזה בלבד.</p>';
  app.innerHTML = h;
}

const pickState = {};
/* ---------- "super hard": hardest completion + restatement questions, both banks ---------- */
const hardPool = (sec, lvl) => ['completion', 'restatement'].filter(ch => sec === 'both' || sec === ch)
  .flatMap(ch => (D.byCh[ch] || []).filter(q => !simReserved(q.id) && (lvl === 'double' ? q.doubleLogic : lvl === 'vocab' ? q.hardVocab : q.difficulty >= 4)));
const hardSt = { sec: 'both', lvl: 'all', n: 10 };
function hardPage() {
  setTop('🔥 סופר קשה', '#/');
  const st = hardSt, pool = hardPool(st.sec, st.lvl);
  const unseen = pool.filter(q => !S.stats[q.id]).length, wrong = pool.filter(q => S.stats[q.id] && !S.stats[q.id].last).length;
  const chip = (k, v, label, cnt) => `<button class="chip ${st[k] === v ? 'on' : ''}" data-${k}="${v}">${label}${cnt != null ? `<span class="cnt">${cnt}</span>` : ''}</button>`;
  let h = '<div class="card small">השאלות הכי קשות משני הפרקים. רובן נשענות על מילה קשה שאולי לא תכיר. <b>המטרה: לפתור גם בלי להכיר את המילה.</b><br>1. סמן את מילת הקישור (despite, far from, rather than...).<br>2. השלם בעצמך מילה בעברית, או בנה את שלד המשפט.<br>3. פסול תשובות שמוסיפות מידע או הופכות כיוון.</div>';
  h += '<div class="card"><h4>פרק</h4><div class="chips">';
  h += chip('sec', 'both', 'שניהם', hardPool('both', st.lvl).length) + chip('sec', 'completion', 'השלמת משפטים', hardPool('completion', st.lvl).length) + chip('sec', 'restatement', 'ניסוח מחדש', hardPool('restatement', st.lvl).length);
  h += '</div><h4>סוג קושי</h4><div class="chips">';
  h += chip('lvl', 'all', 'הכל (מילים + מבנה)', hardPool(st.sec, 'all').length) + chip('lvl', 'vocab', 'מילים קשות בלבד', hardPool(st.sec, 'vocab').length) + chip('lvl', 'double', 'ניגוד / שלילה כפולים', hardPool(st.sec, 'double').length);
  if (st.lvl === 'double') h += '<div class="small" style="margin-top:.5rem">משפטים ארוכים עם שתי שלילות או שני ניגודים ומילים קשות. לפני התשובות: <b>1.</b> בטל שלילות כפולות (not un-, hardly...fail). <b>2.</b> פצל במילת הניגוד וסמן כל חצי + או −. <b>3.</b> סכם במשפט קצר בעברית. <b>4.</b> פסול תשובה שהופכת סימן או מוסיפה because.</div>';
  h += '</div><h4>מספר שאלות</h4><div class="chips">';
  [5, 10, 20].forEach(n => h += chip('n', n, String(n)));
  h += `</div><div class="small muted">במאגר: ${pool.length} · לא נראו: ${unseen} · שגויות אחרונות: ${wrong}</div></div>`;
  h += `<div class="list">${rowLink('#/vocab/mine', '⭐', 'מילים שלי לתרגול', 'המילים הקשות מהתרגולים')}${rowLink('#/theory/traps', '🪤', 'מילון המלכודות', '')}</div>`;
  app.innerHTML = h;
  setBottom(`<button class="btn" id="startBtn" ${pool.length ? '' : 'disabled'}>התחל (${Math.min(st.n, pool.length)})</button>`);
  app.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => { st.sec = b.dataset.sec; hardPage(); });
  app.querySelectorAll('[data-lvl]').forEach(b => b.onclick = () => { st.lvl = b.dataset.lvl; hardPage(); });
  app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { st.n = +b.dataset.n; hardPage(); });
  $('#startBtn').onclick = () => startSession(pick(pool, st.n, false), 'סופר קשה', '#/hard');
}
function chapter(ch) {
  const C = CHAPTERS[ch]; if (!C) return go('#/');
  setTop(C.name, C.isNew ? '#/new' : '#/');
  const st = pickState[ch] || (pickState[ch] = { sub: 'mixed', n: 10 });
  const qs = (D.byCh[ch] || []).filter(q => !simReserved(q.id));
  const subsPresent = Object.keys(SUBTYPES[ch] || {}).filter(s => qs.some(q => q.subtype === s));
  if (st.sub !== 'mixed' && !subsPresent.includes(st.sub)) st.sub = 'mixed';
  const pool = st.sub === 'mixed' ? qs : qs.filter(q => q.subtype === st.sub);
  const unseen = pool.filter(q => !S.stats[q.id]).length, wrong = pool.filter(q => S.stats[q.id] && !S.stats[q.id].last).length;
  const s = chStats(ch);
  let h = `<div class="card"><div class="btn-row" style="align-items:center"><div><b>${C.en}</b><div class="small muted">${s.seen}/${s.total} שאלות נענו</div></div><div style="flex:0 0 auto">${pctBadge(s.pct)}</div></div></div>`;
  h += '<div class="section-title">תרגול מהיר</div><div class="card">';
  if (subsPresent.length > 1) {
    h += '<h4>סוג שאלה</h4><div class="chips">';
    h += `<button class="chip ${st.sub === 'mixed' ? 'on' : ''}" data-sub="mixed">מעורב<span class="cnt">${qs.length}</span></button>`;
    subsPresent.forEach(sb => h += `<button class="chip ${st.sub === sb ? 'on' : ''}" data-sub="${sb}">${fmt(SUBTYPES[ch][sb])}<span class="cnt">${qs.filter(q => q.subtype === sb).length}</span></button>`);
    h += '</div>';
  }
  h += '<h4>מספר שאלות</h4><div class="chips">';
  const custom = ![5, 10, 20].includes(st.n);
  [5, 10, 20].forEach(n => h += `<button class="chip ${st.n === n ? 'on' : ''}" data-n="${n}">${n}</button>`);
  h += `<button class="chip ${custom ? 'on' : ''}" data-n="custom">אחר</button>`;
  if (custom) h += `<input class="num" type="number" inputmode="numeric" min="1" max="${pool.length}" value="${st.n}" id="customN">`;
  h += `</div><div class="small muted">במאגר: ${pool.length} · לא נראו: ${unseen} · שגויות אחרונות: ${wrong}<br>שאלות שלא ראית ושטעית בהן מקבלות עדיפות.</div></div>`;
  h += '<div class="section-title">תאוריה</div><div class="list">';
  (THEORY[ch] || []).forEach(([id, name]) => h += rowLink(`#/theory/${id}`, '📘', name, ''));
  h += '</div>';
  app.innerHTML = h;
  setBottom(`<button class="btn" id="startBtn" ${pool.length ? '' : 'disabled'}>התחל תרגול (${Math.min(st.n, pool.length)})</button>`);
  app.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { st.sub = b.dataset.sub; chapter(ch); });
  app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { st.n = b.dataset.n === 'custom' ? 15 : +b.dataset.n; chapter(ch); if (b.dataset.n === 'custom') $('#customN').focus(); });
  const cn = $('#customN'); if (cn) cn.oninput = () => { st.n = Math.max(1, +cn.value || 1); $('#startBtn').textContent = `התחל תרגול (${Math.min(st.n, pool.length)})`; };
  $('#startBtn').onclick = () => {
    const ids = pick(pool, st.n, ch === 'reading' && st.sub === 'mixed');
    startSession(ch === 'reading' ? groupPassages(ids) : ids, `${C.name}${st.sub !== 'mixed' ? ' · ' + SUBTYPES[ch][st.sub] : ''}`, `#/ch/${ch}`);
  };
}

function startSession(ids, title, back) {
  if (!ids.length) return toast('אין שאלות זמינות');
  setJ(SKEY, { ids, i: 0, ans: {}, title, back, view: null, sel: null });
  go('#/quiz');
}

function passageHTML(p, hl, cls = '') {
  return `<div class="fs-ctl" dir="ltr"><button data-fs="-1" aria-label="הקטן גופן">A−</button><button data-fs="1" aria-label="הגדל גופן">A+</button></div>
  <div class="card passage${cls}" dir="ltr" lang="en">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}${p.paragraphs.map((t, i) => {
    let body = esc(t);
    if (hl && hl.p === i + 1) body = body.replace(esc(hl.text), m => `<mark>${m}</mark>`);
    return `<p><span class="pn">(${i + 1})</span>${body}</p>`;
  }).join('')}</div>`;
}

/* ---------- read aloud: marking English text speaks it, like the exam software ---------- */
const TTS_CHAPTERS = ['completion', 'restatement'];
const canRead = ch => 'speechSynthesis' in window && TTS_CHAPTERS.includes(ch);
const TTS = (() => {
  const synth = window.speechSynthesis;
  let last = '', timer = 0, keep = 0, mouseDown = false, touch = false, startXY = [0, 0], startT = 0, unlocked = false, cur = null;
  // manual: the exam screen, where marking only arms the Listen button (text) and onmark/onstate redraw it
  const api = { dragged: false, stop, say, manual: false, text: '', speaking: false, onmark: null, onstate: null };
  if (!synth) { api.stop = () => { }; api.say = () => { toast('הדפדפן הזה לא תומך בהקראה'); return false; }; return api; }
  function voice() {
    const en = synth.getVoices().filter(v => /^en\b/i.test(v.lang));
    const score = v => (/^en[-_]US/i.test(v.lang) ? 4 : 0) + (/natural|premium|enhanced/i.test(v.name) ? 3 : /google|samantha/i.test(v.name) ? 2 : 0) + (v.localService || navigator.onLine ? 0 : -9);
    return en.sort((a, b) => score(b) - score(a))[0];
  }
  const state = on => { api.speaking = on; if (api.onstate) api.onstate(); };
  function stop() { clearTimeout(timer); last = ''; cur = null; synth.cancel(); state(false); }
  // Long texts go sentence by sentence: some browsers cut off a single long utterance
  function pieces(text) {
    const out = [];
    (text.match(/[^.?!]+[.?!]*["”']?\s*/g) || [text]).forEach(p => { const l = out.length - 1; if (l >= 0 && (out[l].length < 25 || out[l].length + p.length < 160)) out[l] += p; else out.push(p); });
    return out;
  }
  function say(text, done) {
    const all = synth.getVoices(), v = voice();
    if (all.length && !v) { toast('אין במכשיר הזה קול באנגלית להקראה'); return false; }
    synth.cancel();
    const us = cur = pieces(text).map(t => { // kept in cur so they aren't garbage-collected mid-speech
      const u = new SpeechSynthesisUtterance(t);
      u.lang = 'en-US'; if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = 0.95; return u;
    });
    us[us.length - 1].onend = () => { if (cur !== us) return; cur = null; state(false); if (done) done(); };
    us.forEach(u => { u.onerror = () => { if (cur === us) { cur = null; state(false); } }; });
    state(true);
    setTimeout(() => { if (cur === us) us.forEach(u => synth.speak(u)); }, 60); // Chrome may drop a speak() right after cancel()
    return true;
  }
  // The marked text inside the question card: whole words, no option numbers, a pause at the blank
  function marked() {
    const sel = getSelection();
    if (!sel.rangeCount || sel.isCollapsed || !sel.toString().trim()) return '';
    const r = sel.getRangeAt(0).cloneRange(), box = document.createRange();
    const card = [...document.querySelectorAll('.card.tts')].find(c => r.intersectsNode(c));
    if (!card) return '';
    box.selectNodeContents(card);
    if (r.compareBoundaryPoints(Range.START_TO_START, box) < 0) r.setStart(box.startContainer, box.startOffset);
    if (r.compareBoundaryPoints(Range.END_TO_END, box) > 0) r.setEnd(box.endContainer, box.endOffset);
    const W = /[\w'’-]/, a = r.startContainer, b = r.endContainer;
    if (a.nodeType === 3) { let i = r.startOffset; if (W.test(a.data[i] || '')) while (i > 0 && W.test(a.data[i - 1])) i--; r.setStart(a, i); }
    if (b.nodeType === 3) { let i = r.endOffset; if (i > 0 && W.test(b.data[i - 1])) while (i < b.length && W.test(b.data[i])) i++; r.setEnd(b, i); }
    const f = document.createElement('div'); f.appendChild(r.cloneContents());
    f.querySelectorAll('.num, .pn').forEach(n => n.remove());
    f.querySelectorAll('.blank:not(.filled), input').forEach(n => n.replaceWith(' , '));
    f.querySelectorAll('p').forEach(n => n.append(' '));
    f.querySelectorAll('.opt-t, .q-orig, .q-text').forEach(n => { if (n.textContent.trim() && !/[.?!]\s*$/.test(n.textContent)) n.append('.'); n.append(' '); });
    const text = f.textContent.replace(/\s+/g, ' ').trim();
    return /[A-Za-z]/.test(text) ? text : '';
  }
  function update() {
    if (mouseDown) return;
    const text = marked();
    if (api.manual) { // touch screens drop the marking when the button is tapped, so keep it for a moment
      clearTimeout(keep);
      if (text) { api.text = text; if (api.onmark) api.onmark(); } else keep = setTimeout(() => { api.text = ''; if (api.onmark) api.onmark(); }, 700);
      return;
    }
    if (text === last) return;
    if (!text) return stop();
    last = text; say(text);
  }
  const later = ms => { clearTimeout(timer); timer = setTimeout(update, ms); };
  document.addEventListener('selectionchange', () => later(touch ? 500 : 30)); // touch: wait until the handles stop moving
  document.addEventListener('pointerdown', e => {
    api.dragged = false; touch = e.pointerType !== 'mouse'; startT = Date.now();
    if (touch || e.button) return;
    mouseDown = true; startXY = [e.clientX, e.clientY];
    if (e.target.closest('.card.tts')) last = null; // marking the same words again reads them again
  });
  const up = e => {
    if (e.pointerType === 'mouse' && mouseDown) {
      mouseDown = false;
      api.dragged = Math.hypot(e.clientX - startXY[0], e.clientY - startXY[1]) > 5 && !!marked(); // marking an option must not choose it
      later(30);
    } else if (touch) api.dragged = Date.now() - startT > 450 && !!marked(); // same for a long press
  };
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
  // iOS allows speech only after a first speak() inside a touch
  document.addEventListener('touchend', () => { if (!unlocked) { unlocked = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } }, { passive: true });
  synth.getVoices(); // starts loading the voice list
  return api;
})();

function quiz() {
  const s = getJ(SKEY);
  if (!s || s.i >= s.ids.length) return go('#/');
  const q = D.q[s.ids[s.i]];
  if (!q) { s.ids.splice(s.i, 1); setJ(SKEY, s); return quiz(); }
  const n = s.ids.length, checked = s.ans[q.id] != null;
  setTop(s.title, s.back, `${s.i + 1}/${n}`);
  const P = q.passageId && D.passages[q.passageId];
  if (P && s.view == null) { const prev = s.i > 0 && D.q[s.ids[s.i - 1]]; s.view = prev && prev.passageId === q.passageId ? 'q' : 'p'; setJ(SKEY, s); }
  let h = `<div class="progress"><div style="width:${100 * (s.i + (checked ? 1 : 0)) / n}%"></div></div>`;
  if (P) h += `<div class="tabs"><button class="tab ${s.view === 'p' ? 'on' : ''}" data-v="p">📄 הקטע</button><button class="tab ${s.view === 'q' ? 'on' : ''}" data-v="q">❓ השאלה</button></div>`;
  if (P && s.view === 'p') {
    h += passageHTML(P, q.highlight);
  } else {
    const sub = SUBTYPES[q.chapter] && SUBTYPES[q.chapter][q.subtype];
    h += `<div class="q-meta"><span class="tag">${esc(CHAPTERS[q.chapter].name)}</span>${sub ? `<span class="tag">${fmt(sub)}</span>` : ''}${S.nb[q.id] ? '<span class="tag">📕 במחברת</span>' : ''}</div>`;
    if (canRead(q.chapter)) h += `<div class="tts-hint">🔊 ${matchMedia('(pointer: coarse)').matches ? 'לחיצה ארוכה על מילה ומשיכת הסימון' : 'סימון טקסט עם העכבר'} – והוא יוקרא</div>`;
    h += `<div class="card${canRead(q.chapter) ? ' tts' : ''}" dir="ltr" lang="en">`;
    if (q.sentence) h += `<div class="q-orig">${esc(q.sentence)}</div>`;
    h += `<div class="q-text">${esc(q.question || 'Which of the following best restates the sentence above?').replace(/_{3,}/g, '<span class="blank"></span>')}</div><div class="options">`;
    q.options.forEach((o, i) => {
      let cls = '';
      if (checked) { if (i === q.answer) cls = 'correct'; else if (i === s.ans[q.id]) cls = 'wrong'; }
      else if (s.sel === i) cls = 'sel';
      // a div, not a <button>: text inside buttons can't be selected with the mouse
      h += `<div class="opt ${cls}" data-o="${i}" role="button" tabindex="0" aria-disabled="${checked}"><span class="num">(${i + 1})</span><span class="opt-t">${esc(o)}</span></div>`;
    });
    h += '</div></div>';
    if (checked) h += feedbackHTML(q, s.ans[q.id]);
  }
  TTS.stop();
  app.innerHTML = h;
  if (P && s.view === 'q' && !checked) window.scrollTo(0, 0);
  // bottom bar
  if (P && s.view === 'p') setBottom(`<button class="btn" id="toQ">${checked ? 'חזרה להסבר' : 'לשאלה'} ←</button>`);
  else if (!checked) setBottom(`<button class="btn" id="checkBtn" ${s.sel == null ? 'disabled' : ''}>בדוק</button>`);
  else setBottom(`<button class="btn" id="nextBtn">${s.i + 1 < n ? 'הבא ←' : 'לסיכום'}</button>`);
  // events
  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { s.view = b.dataset.v; setJ(SKEY, s); quiz(); window.scrollTo(0, 0); });
  app.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { S.set.fs = Math.min(24, Math.max(14, (S.set.fs || 17) + +b.dataset.fs)); save(); applyFs(); });
  app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { if (checked || TTS.dragged) return; s.sel = +b.dataset.o; setJ(SKEY, s); app.querySelectorAll('.opt').forEach(x => x.classList.toggle('sel', +x.dataset.o === s.sel)); $('#checkBtn').disabled = false; });
  const tq = $('#toQ'); if (tq) tq.onclick = () => { s.view = 'q'; setJ(SKEY, s); quiz(); window.scrollTo(0, 0); };
  const cb = $('#checkBtn'); if (cb) cb.onclick = () => check(s, q);
  const nb = $('#nextBtn'); if (nb) nb.onclick = () => next(s);
}
function check(s, q) {
  if (s.sel == null) return;
  s.ans[q.id] = s.sel; record(q, s.sel === q.answer); s.sel = null; setJ(SKEY, s);
  quiz();
  const fb = $('.fb'); if (fb) fb.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function next(s) {
  s.i++; s.view = null; s.sel = null;
  if (s.i >= s.ids.length) { setJ(LKEY, s); setJ(SKEY, null); go('#/results'); return; }
  setJ(SKEY, s); quiz(); window.scrollTo(0, 0);
}
function expBox(q, i, cls, title) {
  const trap = q.traps && q.traps[i];
  return `<div class="exp ${cls}"><h4>${title} – (${i + 1})</h4><div class="opt-quote" dir="ltr">${esc(q.options[i])}</div>${trap ? `<span class="trap">מלכודת: ${fmt(TRAPS[trap] || trap)}</span>` : ''}<p>${fmt(q.explanations[i])}</p></div>`;
}
function feedbackHTML(q, chosen) {
  const ok = chosen === q.answer;
  let h = `<div class="fb ${ok ? 'ok' : 'bad'}">${ok ? '✓ נכון!' : chosen == null ? '✗ לא ענית' : '✗ לא נכון'}</div>`;
  if (!ok && chosen != null) h += expBox(q, chosen, 'bad', 'למה מה שבחרת שגוי');
  h += expBox(q, q.answer, 'ok', ok ? 'למה זו התשובה' : 'התשובה הנכונה');
  if (q.kw && q.kw.length) {
    h += '<div class="exp"><h4>מילים חשובות</h4><div class="kw-list">';
    q.kw.forEach(([w, he]) => { const lw = w.toLowerCase(); const v = D.vmap[lw] || D.vmap[lw.split(/[ (]/)[0]]; h += `<div class="kw">${v ? `<a class="w" href="#/vocab/w/${encodeURIComponent(v.w)}">${esc(w)}</a>` : `<span class="w">${esc(w)}</span>`}<span>– ${fmt(he)}</span></div>`; });
    h += '</div></div>';
  }
  const rest = q.options.map((_, i) => i).filter(i => i !== chosen && i !== q.answer);
  if (rest.length) h += `<details><summary>הסברים לשאר האפשרויות</summary>${rest.map(i => expBox(q, i, '', 'אפשרות')).join('')}</details>`;
  return h;
}

function results() {
  const s = getJ(LKEY); if (!s) return go('#/');
  setTop('סיכום', s.back);
  const ids = s.ids.filter(id => D.q[id] && s.ans[id] != null);
  const okN = ids.filter(id => s.ans[id] === D.q[id].answer).length;
  const wrong = ids.filter(id => s.ans[id] !== D.q[id].answer);
  const pct = ids.length ? Math.round(100 * okN / ids.length) : 0;
  let h = `<div class="card"><div class="score-big">${okN}/${ids.length}</div><div class="center muted">${pct}% · ${pct >= 85 ? 'מצוין! 🔥' : pct >= 65 ? 'יפה, ממשיכים 💪' : 'כל טעות = שיעור. עבור על ההסברים.'}</div></div>`;
  h += '<div class="card">';
  ids.forEach(id => { const q = D.q[id], ok = s.ans[id] === q.answer; h += `<div class="res-item"><span class="mk ${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'}</span><span class="txt" dir="ltr">${esc(q.sentence || q.question)}</span></div>`; });
  h += '</div>';
  if (wrong.length) h += `<p class="small muted center">${wrong.length} הטעויות נוספו אוטומטית למחברת הטעויות.</p>`;
  app.innerHTML = h;
  setBottom(wrong.length ? `<button class="btn" id="retry">תרגל שוב את הטעויות (${wrong.length})</button><a class="btn secondary" href="${s.back}">חזרה</a>` : `<a class="btn" href="${s.back}">חזרה</a>`);
  const r = $('#retry'); if (r) r.onclick = () => startSession(groupPassages(wrong), 'טעויות מהסשן', s.back);
}

let nbFilter = 'all', nbN = 10;
function notebook() {
  setTop('מחברת טעויות', '#/');
  const ids = Object.keys(S.nb).filter(id => D.q[id]);
  if (!ids.length) { setBottom(''); app.innerHTML = '<div class="empty">📕<br>המחברת ריקה.<br>כל שאלה שתטעה בה תיכנס לכאן אוטומטית, ותצא אחרי שתענה עליה נכון פעמיים בימים שונים.</div>'; return; }
  const chs = Object.keys(CHAPTERS).filter(ch => ids.some(id => D.q[id].chapter === ch));
  if (nbFilter !== 'all' && !chs.includes(nbFilter)) nbFilter = 'all';
  const pool = ids.filter(id => nbFilter === 'all' || D.q[id].chapter === nbFilter);
  let h = '<div class="card"><h4>סינון לפי פרק</h4><div class="chips">';
  h += `<button class="chip ${nbFilter === 'all' ? 'on' : ''}" data-f="all">הכל<span class="cnt">${ids.length}</span></button>`;
  chs.forEach(ch => h += `<button class="chip ${nbFilter === ch ? 'on' : ''}" data-f="${ch}">${CHAPTERS[ch].name}<span class="cnt">${ids.filter(id => D.q[id].chapter === ch).length}</span></button>`);
  h += '</div><h4>מספר שאלות</h4><div class="chips">';
  [5, 10, 20].forEach(n => h += `<button class="chip ${nbN === n ? 'on' : ''}" data-n="${n}">${n}</button>`);
  h += `<button class="chip ${nbN === 999 ? 'on' : ''}" data-n="999">הכל</button></div>`;
  h += '<div class="small muted">שאלה יוצאת מהמחברת אחרי 2 תשובות נכונות בימים שונים (לא באותו יום שטעית בה).</div></div><div class="card">';
  pool.sort((a, b) => (S.nb[b].w || '').localeCompare(S.nb[a].w || '')).forEach(id => {
    const q = D.q[id];
    h += `<div class="res-item"><span class="mk bad">${S.nb[id].ok.length}/2</span><span class="txt" dir="ltr">${esc(q.sentence || q.question)}</span></div>`;
  });
  h += '</div>';
  app.innerHTML = h;
  setBottom(`<button class="btn" id="nbStart">תרגל מהמחברת (${Math.min(nbN, pool.length)})</button>`);
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { nbFilter = b.dataset.f; notebook(); });
  app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { nbN = +b.dataset.n; notebook(); });
  $('#nbStart').onclick = () => {
    const qs = shuffle(pool.map(id => D.q[id])).sort((a, b) => (S.nb[a.id].ok.length - S.nb[b.id].ok.length));
    startSession(groupPassages(qs.slice(0, nbN).map(q => q.id)), 'מחברת טעויות', '#/notebook');
  };
}

function storeBank(text) {
  let bank; try { bank = parseBank(text); } catch (err) { toast('הקובץ לא תקין, לא יובא כלום'); return false; }
  const before = getJ(BKEY);
  setJ(BKEY, bank);
  if (localStorage.getItem(BKEY) !== JSON.stringify(bank)) { setJ(BKEY, before); toast('אין מספיק מקום בדפדפן לשמירת השאלות'); return false; }
  applyBank(bank); toast(`נטענו ${bank.q.length} שאלות`); importView(); return true;
}
// Personal link: the published file is AES-GCM encrypted; the key exists only in the link's #fragment, which is never sent to a server
async function unlock(key) {
  history.replaceState(null, '', '#/import'); importView();
  let text;
  try {
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const res = await fetch('data/my-bank.bin'); if (!res.ok) throw new Error('net');
    const buf = new Uint8Array(await res.arrayBuffer());
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    text = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, k, buf.slice(12)));
  } catch (e) { toast('הקישור לא נפתח. בדוק שהעתקת את כולו ושיש אינטרנט'); return; }
  storeBank(text);
}

const linkBox = () => '<input class="search" id="linkIn" dir="ltr" placeholder="הדבק כאן את הקישור"><button class="btn" id="linkGo" style="margin-top:.6rem">פתח את השאלות</button>';
const bindLink = () => { $('#linkGo').onclick = () => { const m = $('#linkIn').value.match(/#\/my\/([\w-]+)/); if (m) unlock(m[1]); else toast('זה לא הקישור האישי'); }; };
function importView() {
  setTop('השאלות שלי', '#/');
  const c = bankCount('completion'), r = bankCount('restatement'), rd = bankCount('reading'), all = c + r + rd;
  let h = `<div class="card"><h4>${all ? `יש כאן ${all} שאלות פרטיות` : 'ייבוא שאלות מקובץ'}</h4><p class="muted">${all ? `השלמת משפטים: ${c} · ניסוח מחדש: ${r} · הבנת הנקרא: ${rd}. הן מופיעות בתוך הפרקים.` : 'בחר קובץ שאלות (<bdi>JSON</bdi>) מהמכשיר. השאלות יתווספו לפרקי התרגול.'}</p><p class="small muted">הקובץ נשמר רק בדפדפן הזה ולא נשלח לשום מקום. במכשיר או בדפדפן אחר צריך לייבא שוב.</p></div>`;
  if (rd) h += `<div class="list" style="margin-bottom:.6rem">${rowLink('#/sim', '⏱️', 'סימולציה מלאה', '2 מבחנים מהשאלות הקשות')}</div>`;
  if (all) h += `<div class="list">${c ? rowLink('#/ch/completion', '✍️', CHAPTERS.completion.name, `${c} שאלות שלי`) : ''}${r ? rowLink('#/ch/restatement', '🔁', CHAPTERS.restatement.name, `${r} שאלות שלי`) : ''}</div>`;
  h += `<div class="card" style="margin-top:.8rem"><h4>${all ? 'לעדכון השאלות מהקישור האישי' : 'יש לך קישור אישי?'}</h4>${linkBox()}</div>`;
  app.innerHTML = h + '<input type="file" id="bankFile" hidden>';
  setBottom(`<button class="btn secondary" id="bankPick">${all ? 'החלף קובץ' : 'בחר קובץ'}</button>${all ? '<button class="btn bad" id="bankDel">הסר</button>' : ''}`);
  $('#bankPick').onclick = () => $('#bankFile').click();
  $('#bankFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (!storeBank(await f.text())) e.target.value = '';
  };
  bindLink();
  const del = $('#bankDel'); if (del) del.onclick = () => { if (!confirm('להסיר את השאלות הפרטיות מהמכשיר הזה?')) return; setJ(BKEY, null); applyBank(null); toast('השאלות הוסרו'); importView(); };
}

function newChapters() {
  setTop('פרקים חדשים', '#/'); setBottom('');
  let h = '<p class="muted small">חלקים שנוספו למבחן. השקעה קטנה – אבל כדאי להכיר.</p><div class="list">';
  ['grammar', 'wordform'].forEach(ch => { const s = chStats(ch); h += rowLink(`#/ch/${ch}`, CHAPTERS[ch].icon, CHAPTERS[ch].name, `${s.seen}/${s.total} שאלות נענו`, pctBadge(s.pct)); });
  h += rowLink('#/theory/listening-writing', '🎧', 'האזנה וכתיבה', 'מה זה ו-טיפים (תאוריה בלבד)');
  h += '</div>';
  app.innerHTML = h;
}

const THEORY_INDEX = {};
Object.entries(THEORY).forEach(([ch, list]) => list.forEach(([id, name, sub]) => THEORY_INDEX[id] = { ch, name, sub }));
async function theory(id) {
  const info = THEORY_INDEX[id] || { ch: null, name: 'תאוריה' };
  const back = info.ch === 'new' ? '#/new' : info.ch === 'vocab' ? '#/vocab' : info.ch ? `#/ch/${info.ch}` : '#/';
  setTop(info.name, back); setBottom('');
  app.innerHTML = '<div class="loading">טוען…</div>';
  try {
    const r = await fetch(`theory/${id}.html`, { cache: 'no-cache' }); if (!r.ok) throw 0;
    app.innerHTML = `<div class="theory">${await r.text()}</div>`;
  } catch (e) { app.innerHTML = '<div class="empty">לא הצלחתי לטעון את הדף (אין חיבור?)</div>'; return; }
  window.scrollTo(0, 0);
  if (info.ch && CHAPTERS[info.ch]) {
    setBottom(`<button class="btn" id="practiceBtn">לתרגול ${info.sub ? fmt(SUBTYPES[info.ch][info.sub]) : CHAPTERS[info.ch].name} ←</button>`);
    $('#practiceBtn').onclick = () => { const st = pickState[info.ch] || (pickState[info.ch] = { sub: 'mixed', n: 10 }); st.sub = info.sub || 'mixed'; go(`#/ch/${info.ch}`); };
  } else if (info.ch === 'vocab') setBottom('<a class="btn" href="#/vocab">לכרטיסיות ←</a>');
}

/* ---------- vocabulary ---------- */
function vocStats() {
  const t = today(); let known = 0, learning = 0, due = 0;
  D.vocab.forEach(v => { const st = S.voc[v.w]; if (!st) return; if (st.b >= 3) known++; else learning++; if (st.due <= t) due++; });
  return { total: D.vocab.length, known, learning, fresh: D.vocab.length - known - learning, due };
}
const boxDots = b => `<span class="box-dots">${[1, 2, 3, 4, 5, 6].map(i => `<i class="${(b || 0) >= i ? 'on' : ''}"></i>`).join('')}</span>`;
let vocN = 20, vocQuery = '';
const isMyWord = w => S.myw[w] === 1 || (S.myw[w] !== 0 && D.mine.includes(w));
const myWords = () => D.vocab.filter(v => isMyWord(v.w));
function vocabHome() {
  setTop('אוצר מילים', '#/');
  const vs = vocStats();
  let h = `<div class="card voc-stats"><div><div class="n">${vs.total}</div><div class="l">סה"כ</div></div><div><div class="n">${vs.known}</div><div class="l">ידועות</div></div><div><div class="n">${vs.learning}</div><div class="l">בלמידה</div></div><div><div class="n">${vs.due}</div><div class="l">לחזרה היום</div></div></div>`;
  h += '<div class="card"><h4>כמה כרטיסיות?</h4><div class="chips">';
  [10, 20, 30, 50].forEach(n => h += `<button class="chip ${vocN === n ? 'on' : ''}" data-n="${n}">${n}</button>`);
  h += '</div><div class="small muted">קודם מילים שמגיע זמן החזרה שלהן, אחר כך מילים חדשות. מילה שסימנת "לא יודע" חוזרת פעם אחת בהמשך הסבב, ושוב מחר.</div></div>';
  const mw = myWords(), mwDue = mw.filter(v => !S.voc[v.w] || S.voc[v.w].due <= today()).length;
  h += `<div class="list">${rowLink('#/vocab/mine', '⭐', 'מילים שלי לתרגול', `${mw.length} מילים${mwDue ? ` · ${mwDue} לתרגול עכשיו` : ''}`)}${rowLink('#/theory/vocab', '📘', 'איך ללמוד מילים ביעילות', '')}</div>`;
  h += `<div class="section-title">חיפוש במילון</div><input class="search" id="vq" dir="ltr" placeholder="search a word / חפש פירוש" value="${esc(vocQuery)}"><div class="card" id="vres" style="margin-top:.6rem"></div>`;
  app.innerHTML = h;
  setBottom(`<button class="btn" id="vStart">התחל (${Math.min(vocN, vs.total)} כרטיסיות)</button>`);
  app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { vocN = +b.dataset.n; vocabHome(); });
  $('#vStart').onclick = () => startVocab();
  const vq = $('#vq');
  const list = () => {
    vocQuery = vq.value.trim().toLowerCase();
    const res = (vocQuery ? D.vocab.filter(v => v.w.toLowerCase().includes(vocQuery) || v.he.includes(vocQuery)) : D.vocab.slice().sort((a, b) => a.w.localeCompare(b.w)));
    $('#vres').innerHTML = res.length ? res.slice(0, vocQuery ? 60 : 400).map(v => `<a class="word-row" href="#/vocab/w/${encodeURIComponent(v.w)}"><span class="w">${esc(v.w)} ${boxDots(S.voc[v.w] && S.voc[v.w].b)}</span><span class="m">${esc(v.he)}</span></a>`).join('') : '<div class="muted">לא נמצא</div>';
  };
  vq.oninput = list; list();
}
let V = null;
function startVocab(pool) {
  const P = Array.isArray(pool) ? pool : D.vocab; const t = today();
  const due = shuffle(P.filter(v => S.voc[v.w] && S.voc[v.w].due <= t)).sort((a, b) => S.voc[a.w].b - S.voc[b.w].b);
  const fr = shuffle(P.filter(v => !S.voc[v.w]));
  let q = [...due, ...fr];
  if (q.length < vocN) q.push(...P.filter(v => !q.includes(v)).sort((a, b) => S.voc[a.w].due.localeCompare(S.voc[b.w].due)));
  V = { q: q.slice(0, vocN).map(v => v.w), i: 0, flip: false, wait: false, known: 0, unknown: 0, again: {}, mine: P !== D.vocab };
  go('#/vocab/session');
}
function cardHTML(v, flipped) {
  return `<div class="card flash" id="flash"><div class="word">${esc(v.w)}</div><div class="pos">${esc(v.pos || '')}</div>
    ${flipped ? `<div class="he">${esc(v.he)}</div>${v.ex ? `<div class="ex">${esc(v.ex)}</div>` : ''}` : '<div class="hint">הקש כדי לראות פירוש</div>'}</div>`;
}
function vocabSession() {
  if (!V) return go('#/vocab');
  if (V.i >= V.q.length) {
    setTop('סיום כרטיסיות', '#/vocab', '');
    app.innerHTML = `<div class="card"><div class="score-big">${V.known}/${V.known + V.unknown}</div><div class="center muted">סימנת "יודע" (כולל חזרות בתוך הסשן)</div></div>`;
    setBottom('<button class="btn" id="again">עוד סבב</button><a class="btn secondary" href="#/vocab">חזרה</a>');
    $('#again').onclick = () => startVocab(V.mine ? myWords() : null); return;
  }
  const v = D.vmap[V.q[V.i].toLowerCase()];
  setTop('כרטיסיות', '#/vocab', `${V.i + 1}/${V.q.length}`);
  app.innerHTML = `<div class="progress"><div style="width:${100 * V.i / V.q.length}%"></div></div>${cardHTML(v, V.flip)}<p class="center small muted">${V.again[v.w] && !V.wait ? '🔁 חזרה על מילה שלא ידעת · ' : ''}${boxDots(S.voc[v.w] && S.voc[v.w].b)}</p>`;
  if (V.wait) { setBottom('<button class="btn" id="vNext">הבנתי, הבא ←</button>'); $('#vNext').onclick = nextCard; return; }
  setBottom('<button class="btn bad" id="dk">לא יודע</button><button class="btn ok" id="kn">יודע</button>');
  $('#flash').onclick = () => { if (V.wait) return; V.flip = !V.flip; vocabSession(); };
  $('#dk').onclick = () => rateVocab(v, false);
  $('#kn').onclick = () => rateVocab(v, true);
}
const REPEAT_GAP = 7, REPEAT_MIN = 3; // cards between a missed word and its one repeat in the same round
function rateVocab(v, known) {
  const t = today(); const st = S.voc[v.w] || { b: 0, due: t, n: 0 };
  const isNew = !S.voc[v.w]; st.n = (st.n || 0) + 1;
  if (known) { st.b = isNew ? 3 : Math.min(st.b + 1, 6); st.due = addDays(t, VOC_INTERVALS[st.b]); V.known++; }
  else {
    st.b = 0; st.due = addDays(t, 1); V.unknown++; // tomorrow, so the next round today brings other words
    const left = V.q.length - V.i - 1;
    if (!V.again[v.w] && left >= REPEAT_MIN) { V.again[v.w] = 1; V.q.splice(V.i + 1 + Math.min(REPEAT_GAP, left), 0, v.w); }
  }
  S.voc[v.w] = st; save();
  if (!known && !V.flip) { V.flip = V.wait = true; vocabSession(); return; } // show the meaning until the user moves on
  nextCard();
}
function nextCard() { V.i++; V.flip = V.wait = false; vocabSession(); }
function myWordsPage() {
  setTop('מילים שלי לתרגול', '#/vocab');
  const mw = myWords().slice().sort((a, b) => a.w.localeCompare(b.w));
  let h = '<div class="card small muted">מילים קשות שאספת מהתרגולים. כרטיסיות מכאן מתרגלות רק אותן. להוספת מילה מהמילון: פתח אותה ולחץ ⭐.</div>';
  h += `<div class="card">${mw.length ? mw.map(v => `<a class="word-row" href="#/vocab/w/${encodeURIComponent(v.w)}"><span class="w">${esc(v.w)} ${boxDots(S.voc[v.w] && S.voc[v.w].b)}</span><span class="m">${esc(v.he)}</span></a>`).join('') : '<div class="muted">עוד אין מילים</div>'}</div>`;
  app.innerHTML = h;
  if (!mw.length) return setBottom('<a class="btn secondary" href="#/vocab">חזרה</a>');
  setBottom(`<button class="btn" id="mStart">תרגל את כולן (${mw.length})</button>`);
  $('#mStart').onclick = () => { vocN = mw.length; startVocab(mw); };
}
function wordPage(w) {
  const v = D.vmap[w.toLowerCase()]; if (!v) return go('#/vocab');
  setTop(v.w, history.length > 1 ? null : '#/vocab');
  const b = $('#backBtn'); b.hidden = false; b.onclick = () => history.back();
  const st = S.voc[v.w];
  app.innerHTML = `${cardHTML(v, true)}<p class="center small muted">${st ? `שלב ${st.b}/6 ${boxDots(st.b)} · חזרה הבאה: ${st.due}` : 'עוד לא תורגלה בכרטיסיות'}</p>`;
  setBottom(`<button class="btn bad" id="dk">סמן "לא יודע"</button><button class="btn secondary" id="star">${isMyWord(v.w) ? '★ הסר ממילים שלי' : '☆ הוסף למילים שלי'}</button><button class="btn secondary" id="bk">חזרה</button>`);
  $('#star').onclick = () => { const on = !isMyWord(v.w); S.myw[v.w] = on ? 1 : 0; save(); toast(on ? 'נוספה למילים שלי' : 'הוסרה ממילים שלי'); wordPage(w); };
  $('#dk').onclick = () => { S.voc[v.w] = { b: 0, due: today(), n: ((st && st.n) || 0) + 1 }; save(); toast('המילה תחזור בכרטיסיות'); wordPage(w); };
  $('#bk').onclick = () => history.back();
}

/* ---------- router ---------- */
const ROUTES = [
  [/^$/, home], [/^ch\/(\w+)$/, chapter], [/^theory\/([\w-]+)$/, theory], [/^quiz$/, quiz], [/^results$/, results],
  [/^notebook$/, notebook], [/^vocab$/, vocabHome], [/^vocab\/session$/, vocabSession], [/^vocab\/mine$/, myWordsPage], [/^hard$/, hardPage], [/^vocab\/w\/(.+)$/, wordPage], [/^new$/, newChapters], [/^import$/, importView], [/^my\/([\w-]+)$/, unlock],
  [/^sim$/, simHome], [/^exam$/, exam], [/^simres\/(\d+)$/, simResults],
];
function render() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (h !== 'exam') examLeave();
  for (const [re, fn] of ROUTES) { const m = h.match(re); if (m) { fn(...m.slice(1)); return; } }
  go('#/');
}
const applyFs = () => document.documentElement.style.setProperty('--fs-passage', (S.set.fs || 17) + 'px');
document.addEventListener('keydown', e => {
  if (!location.hash.startsWith('#/quiz') || e.target.tagName === 'INPUT') return;
  if (/^[1-4]$/.test(e.key)) { const b = app.querySelector(`[data-o="${+e.key - 1}"]`); if (b) { TTS.dragged = false; b.click(); } }
  const opt = e.target.closest && e.target.closest('.opt');
  if (opt && (e.key === ' ' || e.key === 'Enter') && !opt.classList.contains('sel') && opt.getAttribute('aria-disabled') !== 'true') { e.preventDefault(); TTS.dragged = false; opt.click(); return; }
  if (e.key === 'Enter') { const b = $('#checkBtn:not([disabled])') || $('#nextBtn') || $('#toQ'); if (b) b.click(); }
});
window.addEventListener('hashchange', () => { TTS.stop(); render(); });
(async function init() {
  applyFs();
  try { await loadData(); } catch (e) { app.innerHTML = '<div class="empty">שגיאה בטעינת התוכן. נסה לרענן.</div>'; return; }
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
