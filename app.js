(function(){
"use strict";
// 다른 사이트가 iframe으로 감싸면 본문을 그리지 않고 광고도 불러오지 않는다(무효 클릭 방지). 원 사이트 링크만 보여 준다.
if(window.TuunsaSite && window.TuunsaSite.framed()){ window.TuunsaSite.frameNotice(window.SITE_CONFIG || {}); return; }

/* ---------- data ---------- */
const D = window.QUIZ_DATA || {};
const CALC = window.CALC_DATA || {questions:[], mockQuota:{}};
const FORMULAS = window.FORMULA_DATA || [];
const GUIDE = window.CALCGUIDE || null;
const CFG = window.SITE_CONFIG || {};
const ADS = window.TuunsaAds || null;
const SITE = window.TuunsaSite || null;
const SITE_NAME = SITE ? SITE.name(CFG) : "투운사 모의고사";
const FULL_NAME = SITE ? SITE.fullName(CFG) : SITE_NAME;   // 탭 제목용 "투운사 모의고사 | 금시초문"
// 해설 렌더링(render.js). 그림(data/figures.js)과 용어집(data/glossary.js)은 없으면 빈 값으로 둔다.
const R = window.TuunsaRender;
const FIGS = window.FIGURES || {};
const GLOSS = window.GLOSSARY || {};
const PASS = -1;   // 패스(모르겠어요)로 넘긴 답. 기록에는 틀린 것으로 남는다
// 계산 문제는 data/calc.js 한 곳에 모아 두고, 각 문항의 area 영역에 합친다.
CALC.questions.forEach(q => { if(D[q.area] && !D[q.area].questions.some(x => x.id === q.id)) D[q.area].questions.push(q); });
const SUBJECTS = [
  {n:1, name:"1과목", full:"금융상품 및 세제", exam:20, color:"var(--s1)"},
  {n:2, name:"2과목", full:"투자운용 및 전략Ⅱ · 투자분석", exam:30, color:"var(--s2)"},
  {n:3, name:"3과목", full:"직무윤리·법규 · 투자운용 및 전략Ⅰ · 거시경제·분산투자", exam:50, color:"var(--s3)"},
  {n:0, name:"2026", full:"2026 달라진 점", exam:0, color:"var(--s0)"}
];
const ORDER = ["s1_tax","s1_product","s1_realestate","s2_alt","s2_global","s2_analysis","s2_risk",
  "s3_ethics","s3_law","s3_kofia","s3_equity","s3_bond","s3_deriv","s3_perf","s3_macro","s3_portfolio","s0_2026"];
const AREAS = ORDER.filter(id => D[id] && Array.isArray(D[id].questions));
const Q = Object.create(null);   // qid -> question (with area). 프로토타입이 없어 Q["constructor"] 같은 키가 걸리지 않는다
AREAS.forEach(id => D[id].questions.forEach(q => { Q[q.id] = Object.assign({area:id}, q); }));
const subjOf = n => SUBJECTS.find(s => s.n === n);
// OX 문항(type "ox")은 OX 퀴즈 탭과 오답노트에서만 푼다. 4지선다 흐름(영역·과목·모의고사·계산)은 mcOf로 OX를 뺀다.
const isOx = q => q.type === "ox";
const mcOf = id => D[id].questions.filter(q => !isOx(q));
const oxOf = id => D[id].questions.filter(isOx);
const areaColor = id => subjOf(D[id].subject).color;

/* ---------- storage ---------- */
const K = {stats:"tuunsa-stats", sess:"tuunsa-session", opts:"tuunsa-opts", theme:"tuunsa-theme", mock:"tuunsa-mock", work:"tuunsa-work", days:"tuunsa-days",
  ver:"tuunsa-data-ver", resetNote:"tuunsa-reset-note"};
function load(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }catch(e){ return d; } }
function save(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
// 문제은행 데이터 버전. 같은 id의 문제 내용이 바뀌는 개편(2026-12 콘텐츠 2차, 옛 id 413개가 다른 문제가 됨)마다 올린다.
// 저장된 버전과 다르면 학습 기록(문제별·OX 기록, 이어 풀기 세션, 모의고사 출제 이력, 날짜별 기록)을 한 번 비운다.
// 테마·옵션·업무모드 설정은 남긴다. 기록이 있던 브라우저에만 홈에 안내를 한 번 띄운다(닫으면 다시 안 뜸).
// 키를 지우는 방식이라 열려 있는 다른 탭도 storage 이벤트(newValue null)로 메모리 기록을 비운다.
const DATA_VER = "2026-12-r2";
(function resetOnNewData(){
  try{
    if(localStorage.getItem(K.ver) === JSON.stringify(DATA_VER)) return;
    const rec = [K.stats, K.sess, K.mock, K.days];
    const had = rec.some(k => { const v = load(k, null); return v && typeof v === "object" && Object.keys(v).length > 0; });
    rec.forEach(k => localStorage.removeItem(k));
    if(had) save(K.resetNote, DATA_VER);
    save(K.ver, DATA_VER);
  }catch(e){}   // 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)는 기록도 없으므로 그냥 넘어간다
})();
// 저장값은 state.js로 타입·범위·알려진 id를 검사하고, 어긋나면 버린다(같은 출처의 다른 페이지가 바꿔 넣을 수 있음).
const V = window.TuunsaState;
const hasQ = id => typeof id === "string" && V.own(Q, id), isMc = id => Q[id].type === "mc";
let STATS = V.stats(load(K.stats, {}), hasQ);
let OPTS = V.opts(load(K.opts, {}));
let MOCK = V.mock(load(K.mock, {}), hasQ);   // 모의고사 출제 이력: qid -> 출제 횟수
let S = V.session(load(K.sess, null), hasQ, isMc);
const hasArea = id => typeof id === "string" && AREAS.indexOf(id) >= 0;
let DAYS = V.days(load(K.days, {}), hasArea);   // 날짜별 풀이 수(지표 띠의 연속 학습일·7일 추세)
let BUMP = null;   // 답하기 직전 영역 상태. 답한 뒤 배지가 바뀌었으면 한 번 표시한다
let CUR = null;  // 업무모드·다른 탭 기록이 바뀔 때 다시 그릴 화면(첫 화면, 오답 분석). 그 밖의 화면은 null

/* ---------- helpers ---------- */
const $view = document.getElementById("view");
const setView = v => $view.setAttribute("data-v", v);   // 화면 종류. 첫 화면만 넓은 2단, 나머지는 읽기 폭
const REDUCED = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const kbd = s => esc(s).replace(/`([^`]+)`/g, '<kbd>$1</kbd>');
// v: 변수 풀이(render.js makeVars의 section). 계산기 꿀팁 상자 전체가 한 섹션이다.
const calcHtml = (q, v) => { const leg = t => v ? v.line(t) : ""; return !q.calc ? "" : `<div class="calc"><h3>계산기 꿀팁</h3>
  ${q.calc.formula ? `<p class="formula">${esc(q.calc.formula)}</p>${leg(q.calc.formula)}` : ""}
  ${Array.isArray(q.calc.steps) && q.calc.steps.length ? `<h4>일반 계산기</h4><ol class="keys">${q.calc.steps.map(t => `<li>${kbd(t)}${leg(t)}</li>`).join("")}</ol>` : ""}
  ${q.calc.sci ? `<h4>공학용 계산기 <span class="muted">fx-570 계열</span></h4><p class="keys1">${kbd(q.calc.sci)}</p>${leg(q.calc.sci)}` : ""}
  ${q.calc.tip ? `<p class="tip"><b>꿀팁</b> ${kbd(q.calc.tip)}</p>${leg(q.calc.tip)}` : ""}
  <a class="calclink" href="#calculator">계산기 사용법 자세히 보기 →</a></div>`; };
// "· " 글머리표, "$ " 공식 줄, 용어집 풀이(g)는 render.js가 처리한다.
const rich = (t, g, v) => R.rich(t, g, v);
const memoHtml = (q, g, v) => Array.isArray(q.memo) && q.memo.length ? `<div class="memo"><h3>암기</h3><ul>${q.memo.map(m => `<li>${(g || R.NOGLOSS).text(esc(m))}${v ? v.line(m) : ""}</li>`).join("")}</ul></div>` : "";
// 사례: real은 출처가 있는 실제 사례, example은 가상의 예시
const caseHtml = (c, qid, g, v) => !c || !c.text ? "" : `<div class="case ${c.type === "real" ? "real" : "ex"}">
  <p class="case-h"><span class="case-tag">${c.type === "real" ? `실제 사례${c.year ? ` · ${esc(c.year)}` : ""}` : "가상 사례"}</span>${c.title ? `<b>${esc(c.title)}</b>` : ""}</p>
  ${rich(c.text, g, v)}${c.type === "real" && /^https:\/\//.test(c.src || "") ? `<a class="case-src" href="${esc(c.src)}" target="_blank" rel="noopener noreferrer">출처: ${esc(c.srcName || c.src.replace(/^https:\/\/(www\.)?/, "").split("/")[0])}</a>` : ""}${c.type === "real" && SITE ? `<p class="case-note">${SITE.caseNote(CFG, c, `문제 ${qid} · 사례 「${c.title || ""}」`)}</p>` : ""}</div>`;
// X: makeVars(q.vars). 실무와 사례는 각각 한 섹션, 보기별 해설은 보기마다 한 섹션
const practiceHtml = (q, g, X) => q.practice || q.case ? `<div class="practice"><h3>실무에서는</h3>${rich(q.practice, g, X && X.section())}${caseHtml(q.case, q.id, g, X && X.section())}</div>` : "";
const notesHtml = (q, order, picked, g, X) => !Array.isArray(q.choiceNotes) ? "" : `<div class="cnotes"><h3>보기별 해설</h3>${order.map((orig, k) => {
  const n = q.choiceNotes[orig] || {}, isAns = orig === q.answer, v = (X || R.NOVARS).section();
  const tag = isAns ? `<span class="ctag good">정답</span>` : (orig === picked ? `<span class="ctag bad">내 선택</span>` : "");
  const row = (label, t) => t ? `<div class="crow"><b>${label}</b><div>${rich(t, g, v)}</div></div>` : "";
  // 보기 표시가 공식이면 보기별 해설의 첫 줄(보기 머리) 아래에 변수 풀이
  return `<div class="cnote${isAns ? " ans" : ""}"><div class="chead"><span class="n">${k+1}</span><span class="ctext">${esc(q.choices[orig])}</span>${tag}</div>${v.line(q.choices[orig])}${row("용어", n.term)}${row("이론", n.theory)}${row("실무", n.practice)}</div>`;
}).join("")}</div>`;
// 해설 영역. 용어집 풀이는 이 순서(개념, 해설, 암기, 실무, 사례, 보기별 해설)로 처음 나온 약어에만 붙는다.
// 변수 풀이(vars)는 개념 칸 밖의 공식 줄 아래에 붙는다. vars 키는 용어집 풀이에서 뺀다(vars 우선).
const explainBody = (q, order, picked, head, refLabel) => {
  const X = R.makeVars(q.vars, GLOSS, q.area);   // 공식 줄 범례: vars 기호와 용어집 약어(vars 우선)
  const g = R.makeGloss(GLOSS, q.area, X.keys);   // 영역마다 뜻이 다른 약어는 이 문제의 영역으로 고른다
  return `${R.conceptHtml(q, FIGS, g)}${head ? "<h3>해설</h3>" : ""}${rich(q.explain, g, X.section())}${memoHtml(q, g, X.section())}${calcHtml(q, X.section())}${practiceHtml(q, g, X)}${q.type === "mc" ? notesHtml(q, order, picked, g, X) : ""}${q.ref ? `<div class="ref">${esc(refLabel)} · ${esc(q.ref)}</div>` : ""}`;
};
// 광고 슬롯(ads.js). 업무모드·화면 가리기 중에는 그리지 않는다.
const adHtml = name => ADS ? ADS.html(CFG, name, {work:WORK, cover:COVER}) : "";
const adFill = () => { if(ADS) ADS.fill($view, CFG, {work:WORK, cover:COVER}); };
// 문제 화면 광고는 #view 밖 #adQuiz에 둔다. 답하기 전 화면에서는 지우고(오클릭 방지), 답한 뒤에만 그린다.
// 새 요청은 다른 문제의 해설이고 직전 요청 후 ADS.minRefreshSec이 지났을 때만. 30초 안이면 그 해설에는 광고가 없다(재사용하지 않음).
const $adQuiz = document.getElementById("adQuiz");
const adQuiz = key => { if(ADS && $adQuiz) ADS.keep($adQuiz, CFG, "quiz", {work:WORK, cover:COVER}, key); };
const adQuizOff = () => { if(ADS && $adQuiz) ADS.clear($adQuiz); };
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function shuffle(a){ a = a.slice(); for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function toast(msg){ const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role","status"); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 1800); }
// ox: true면 OX 문항만, 아니면 4지선다만 센다
function areaStats(id, ox){
  const qs = ox ? oxOf(id) : mcOf(id); let seen = 0, good = 0, bad = 0;
  qs.forEach(q => { const s = STATS[q.id]; if(s){ seen++; if(s.last) good++; else bad++; } });
  return {total:qs.length, seen, good, bad};
}
const wrongIds = () => Object.keys(STATS).filter(id => Q[id] && STATS[id].last === 0);

/* ---------- 날짜별 기록, 추세선, 상태 배지 ---------- */
const pad2 = n => String(n).padStart(2, "0");
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
// 오늘까지 n일의 날짜 키(오래된 날부터)
const lastDays = n => Array.from({length:n}, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (n - 1 - i)); return dayKey(d); });
// 오늘 기록에 한 문항을 더하거나(sign 1) 뺀다(sign -1, 패스 취소). 다른 탭 기록과 합친 뒤 쓴다
function logDay(area, ox, ok, isNew, sign){
  const k = dayKey(Date.now()), m = ox ? "o" : "a";
  DAYS = V.update(localStorage, K.days, v => V.days(v, hasArea), V.mergeDays, DAYS, all => {
    const d = all[k] || {n:0, c:0, u:0, a:{}, o:{}}, a = d[m][area] || [0, 0];
    d.n = Math.max(0, d.n + sign); d.c = Math.max(0, Math.min(d.n, d.c + (ok ? sign : 0))); d.u = Math.max(0, Math.min(d.n, d.u + (isNew ? sign : 0)));
    a[0] = Math.max(0, a[0] + sign); a[1] = Math.max(0, Math.min(a[0], a[1] + (ok ? sign : 0)));
    d[m][area] = a; all[k] = d;
  });
}
// 연속 학습일: 오늘(오늘 아직 안 풀었으면 어제)부터 거꾸로 이어진 날 수.
// 날짜별 기록이 생기기 전에 푼 날도 문제별 마지막 푼 시각(STATS t)으로 센다
function studyStreak(){
  const on = new Set(Object.keys(DAYS).filter(k => DAYS[k].n > 0));
  Object.keys(STATS).forEach(id => { if(Q[id] && STATS[id].t > 0) on.add(dayKey(STATS[id].t)); });
  const d = new Date(); d.setHours(12, 0, 0, 0);
  if(!on.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while(on.has(dayKey(d))){ n++; d.setDate(d.getDate() - 1); }
  return n;
}
// 작은 추세선(인라인 SVG). vals: 날마다 값 또는 null(기록 없는 날은 앞 값을 잇는다). lo·hi를 주면 그 범위로 그린다.
// 값이 하나도 없으면 바닥에 평평한 점선만 그린다. label이 있으면 그림으로 읽히고, 없으면 화면 낭독에서 뺀다
function spark(vals, o){
  const w = o.w, h = o.h, p = 3, cls = `spark${o.cls ? " " + o.cls : ""}`;
  const aria = o.label ? `role="img" aria-label="${esc(o.label)}"` : `aria-hidden="true"`;
  const known = vals.filter(v => v != null);
  if(!known.length) return `<svg class="${cls} none" viewBox="0 0 ${w} ${h}" ${aria} width="${w}" height="${h}"><line x1="0" y1="${h - p}" x2="${w}" y2="${h - p}"/></svg>`;
  let lo = o.lo != null ? o.lo : Math.min(...known), hi = o.hi != null ? o.hi : Math.max(...known);
  if(hi === lo){ lo -= 1; hi += 1; }
  let prev = null;
  const step = w / (vals.length - 1);
  const pts = vals.map((v, i) => { if(v != null) prev = v; return prev == null ? null : [+(i * step).toFixed(1), +(h - p - (prev - lo) / (hi - lo) * (h - 2 * p)).toFixed(1)]; }).filter(Boolean);
  if(pts.length === 1) pts.unshift([0, pts[0][1]]);
  const end = pts[pts.length - 1];
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" ${aria} width="${w}" height="${h}"><polyline points="${pts.map(x => x.join(",")).join(" ")}"/><circle cx="${end[0]}" cy="${end[1]}" r="2.5"/></svg>`;
}
// 영역 정답률 7일 추세. ox면 OX 기록(o), 아니면 4지선다 기록(a)
const areaTrend = (id, ox) => lastDays(7).map(k => { const a = DAYS[k] && DAYS[k][ox ? "o" : "a"][id]; return a && a[0] ? a[1] / a[0] : null; });
// 영역 상태: next 이어서, weak 약점(3문제 이상 풀고 정답률 60% 미만), done 완료(전부 풀어 봄), on 진행, no 미시작
const WEAK_MIN = 3, WEAK_RATE = .6;
function areaState(st, cont){
  if(cont) return "next";
  if(st.seen >= WEAK_MIN && st.good / st.seen < WEAK_RATE) return "weak";
  if(st.total && st.seen === st.total) return "done";
  return st.seen ? "on" : "no";
}
const BADGE = {next:["이어서", "이어서"], weak:["약점", "재확인"], done:["완료", "완료"], on:["진행", "진행"], no:["미시작", "미확인"]};
// 어제 대비 변화량. up: 오르면 좋은 지표인지. 값이 없으면 흐린 줄표, 0이면 흐린 0
const deltaHtml = (v, up, unit, label) => v == null ? `<span class="delta zero" title="${esc(label)}">–</span>`
  : !v ? `<span class="delta zero" title="${esc(label)}">0</span>`
  : `<span class="delta ${(v > 0) === up ? "better" : "worse"}" title="${esc(label)}">${v > 0 ? "▲" : "▼"}${Math.abs(v)}${unit}<span class="sr-only"> ${esc(label)}</span></span>`;
// 문제 화면 배지: 풀던 세션이 그 영역이면 첫 화면처럼 '이어서'
const quizState = q => areaState(areaStats(q.area, isOx(q)), !!S && (S.mode === "area" || (S.mode === "ox" && S.title === `OX · ${D[q.area].title}`)));
const badgeHtml = (s, extra) => `<span class="badge b-${s}${extra ? " " + extra : ""}">${BADGE[s][WORK ? 1 : 0]}</span>`;

/* ---------- sessions ---------- */
function makeItem(qid){
  const q = Q[qid];
  return {qid, order: q.type === "mc" ? (OPTS.shuffleC ? shuffle([0,1,2,3]) : [0,1,2,3]) : null};
}
function start(mode, title, qids, keepOrder){
  if(!qids.length){ toast("풀 문제가 없습니다."); return; }
  const ids = (OPTS.shuffleQ && !keepOrder) ? shuffle(qids) : qids.slice();
  S = {mode, title, items: ids.map(makeItem), i:0, ans:{}, startedAt: Date.now()};
  save(K.sess, S); renderQuiz();
}
function startArea(id){ start("area", D[id].title, mcOf(id).map(q => q.id)); }
// 이어서 풀기(풀던 세션이 없을 때): 그 영역의 안 푼 문제부터, 그다음 푼 문제
function continueArea(id){
  const qs = mcOf(id), mix = a => OPTS.shuffleQ ? shuffle(a) : a;
  start("area", D[id].title, mix(qs.filter(q => !STATS[q.id]).map(q => q.id)).concat(mix(qs.filter(q => STATS[q.id]).map(q => q.id))), true);
}
function startSubject(n){
  const ids = AREAS.filter(a => D[a].subject === n).flatMap(a => mcOf(a).map(q => q.id));
  const s = subjOf(n); start("subject", `${s.name} 전체`, ids);
}
const calcIds = () => Object.keys(Q).filter(id => Q[id].calc && !isOx(Q[id]));
const realCases = Object.keys(Q).filter(id => Q[id].case && Q[id].case.type === "real").length;
function startCalc(){ start("calc", "계산 문제", calcIds()); }
function startWrong(){ start("wrong", "오답노트", wrongIds()); }
const MOCK_AREAS = () => AREAS.filter(a => D[a].subject > 0 && D[a].examCount > 0);
const mockPool = () => MOCK_AREAS().reduce((n, a) => n + mcOf(a).length, 0);
const mockSeenCount = () => MOCK_AREAS().reduce((n, a) => n + mcOf(a).filter(q => MOCK.seen[q.id]).length, 0);
function startMock(){
  // 실제 출제 비율대로 영역별 문항 추출.
  // 같은 문제가 반복되지 않도록 모의고사에 덜 나온 문제부터 뽑고, 같은 횟수면 최근에 틀린 문제를 먼저,
  // 그다음은 무작위. 문제은행을 한 바퀴 다 돌아야 같은 문제가 다시 나온다.
  const ids = [];
  // 계산 문제는 영역별 최소 문항(CALC.mockQuota)을 먼저 채우고, 나머지는 전체에서 같은 기준으로 뽑는다.
  MOCK_AREAS().forEach(a => {
    const n = D[a].examCount;
    const ranked = shuffle(mcOf(a))
      .map(q => ({q, seen: MOCK.seen[q.id] || 0, wrong: STATS[q.id] && STATS[q.id].last === 0 ? 0 : 1}))
      .sort((x, y) => x.seen - y.seen || x.wrong - y.wrong);
    const calc = ranked.filter(r => r.q.calc).slice(0, Math.min(n, CALC.mockQuota[a] || 0));
    const rest = ranked.filter(r => !calc.includes(r)).slice(0, n - calc.length);
    shuffle(calc.concat(rest)).forEach(r => ids.push(r.q.id));
  });
  // 다른 탭이 쓴 이력과 합친 뒤 더한다
  MOCK = V.update(localStorage, K.mock, v => V.mock(v, hasQ), V.mergeMock, MOCK, m => {
    ids.forEach(id => { m.seen[id] = (m.seen[id] || 0) + 1; });
    m.runs++;
  });
  start("mock", `실전 모의고사 ${MOCK.runs}회`, ids, true);
}
// OX 퀴즈: 한 번에 OPTS.oxN 문항(기본 20, 0은 전체). 안 푼 문제, 최근에 틀린 문제, 나머지 순으로 뽑고 뽑은 것은 다시 섞는다.
const oxLen = () => OPTS.oxN === undefined ? 20 : OPTS.oxN;
const oxAll = () => AREAS.flatMap(oxOf);
function startOx(areaId){
  const rank = q => !STATS[q.id] ? 0 : STATS[q.id].last === 0 ? 1 : 2, n = oxLen();
  const ids = shuffle(areaId ? oxOf(areaId) : oxAll()).sort((a, b) => rank(a) - rank(b)).map(q => q.id);
  start("ox", areaId ? `OX · ${D[areaId].title}` : "OX 전체 섞기", shuffle(n ? ids.slice(0, n) : ids), true);
}
// OX 연속 정답: end번 문항부터 거꾸로 이어서 맞힌 수. 최고 기록은 세션 전체에서
const isRight = i => S.ans[i] !== undefined && S.ans[i] === Q[S.items[i].qid].answer;
function streakAt(end){ let n = 0; for(let i = end; i >= 0 && isRight(i); i--) n++; return n; }
function bestStreak(){ let b = 0, c = 0; S.items.forEach((_, i) => { c = isRight(i) ? c + 1 : 0; b = Math.max(b, c); }); return b; }

/* ---------- home ---------- */
function renderHome(){
  CUR = renderHome;
  adQuizOff();
  setTab("quiz");
  setTitle("");
  setView("home");
  const total = Object.keys(Q).length;   // 통계는 OX 포함
  const nOx = oxAll().length, nMc = total - nOx;
  const seen = Object.keys(STATS).filter(id => Q[id]).length;
  const good = Object.keys(STATS).filter(id => Q[id] && STATS[id].last === 1).length;
  const wrong = wrongIds().length;
  const resume = S && S.i < S.items.length;
  // 업무모드에서는 첫 화면 문구를 중립 어휘로 바꾼다(투운사·모의고사·시험·합격·문제·정답 등을 쓰지 않음). 문제 본문은 예외.
  const T = (normal, work) => WORK ? work : normal;
  const fresh = !seen && !resume && !WORK;
  const nForm = FORMULAS.reduce((n, g) => n + g.items.length, 0);
  // 이어서 풀 영역: 풀던 영역 세션이 있으면 그 영역, 없으면 가장 최근에 푼 영역 중 안 푼 문제가 남은 곳
  const curArea = resume && S.mode === "area" ? Q[S.items[S.i].qid].area : null;
  const lastT = id => mcOf(id).reduce((m, q) => Math.max(m, STATS[q.id] ? STATS[q.id].t : 0), 0);
  const contArea = !resume && seen ? AREAS.filter(a => { const st = areaStats(a); return st.seen < st.total; }).sort((a, b) => lastT(b) - lastT(a))[0] || null : null;
  const nextArea = curArea || contArea;

  // 지표 띠: 정답률, 연속 학습일, 남은 문항. 각각 7일 추세선
  const rows = lastDays(7).map(k => DAYS[k]), today = rows[6];
  const hasDays = rows.some(d => d && d.n);
  const acc = seen ? Math.round(good / seen * 100) : null;
  const streak = studyStreak();
  const rem = total - seen;
  let after = 0;
  const remS = rows.slice().reverse().map(d => { const v = rem + after; after += d ? d.u : 0; return v; }).reverse();
  const none = T("아직 기록 없음", "아직 기록 없음");
  const pctOf = d => Math.round(d.c / d.n * 100);
  const kpi = (label, num, unit, note, sp, dl) => `<div class="kpi-cell"><p class="kpi-l">${label}</p>
      <p class="kpi-n"><b>${num}</b>${unit ? `<small>${unit}</small>` : ""}${dl}</p>${sp}<p class="kpi-note">${note}</p></div>`;
  // 어제 대비: 정답률은 오늘·어제 일별 정답률 차(%p), 연속 학습일은 오늘 풀었으면 +1, 남은 문항은 오늘 새로 푼 만큼 줄어듦
  const yday = rows[5], vsY = T("어제 대비", "어제 대비");
  const dAcc = today && today.n && yday && yday.n ? pctOf(today) - pctOf(yday) : null;
  const dStreak = today && today.n ? 1 : 0;
  const dRem = -(today ? today.u : 0);
  const d0 = new Date();
  let h = `${fresh ? "" : `<h1 class="sr-only">${T("투자자산운용사 문제와 해설", "Weekly Brief")}</h1>`}<section class="kpi" aria-label="${T("오늘의 학습 지표", "오늘의 지표")}"><div class="kpi-in">
    ${kpi(T("최근 정답률", "최근 일치율"), acc == null ? "–" : acc, acc == null ? "" : "%",
      today && today.n ? T(`오늘 ${pctOf(today)}% · ${today.n}문항`, `오늘 ${pctOf(today)}% · ${today.n}건`) : hasDays ? T("7일 일별 정답률", "7일 일별 일치율") : none,
      spark(rows.map(d => d && d.n ? d.c / d.n : null), {w:120, h:28, lo:0, hi:1, label: hasDays ? T("최근 7일 일별 정답률: ", "최근 7일 일별 일치율: ") + rows.map(d => d && d.n ? pctOf(d) + "%" : "기록 없음").join(", ") : ""}), deltaHtml(dAcc, true, "%p", vsY))}
    ${kpi(T("연속 학습일", "연속 확인일"), streak, "일",
      today && today.n ? T(`오늘 ${today.n}문항 풀이`, `오늘 ${today.n}건`) : streak ? T("오늘은 아직 안 풂", "오늘은 아직") : none,
      spark(rows.map(d => d ? d.n : 0), {w:120, h:28, lo:0, label: hasDays ? T("최근 7일 푼 문항 수: ", "최근 7일 확인 건수: ") + rows.map(d => d ? d.n : 0).join(", ") : ""}), deltaHtml(dStreak, true, "", vsY))}
    ${kpi(T("남은 문항", "남은 항목"), rem, `/ ${total}`,
      today && today.u ? T(`오늘 새로 ${today.u}문항`, `오늘 새로 ${today.u}건`) : hasDays ? T("7일 남은 문항", "7일 남은 항목") : none,
      spark(hasDays ? remS : [null], {w:120, h:28, label: hasDays ? T("최근 7일 남은 문항: ", "최근 7일 남은 항목: ") + remS.join(", ") : ""}), deltaHtml(dRem, false, "", vsY))}
    <p class="kpi-meta"><b>${d0.getFullYear()}. ${d0.getMonth() + 1}. ${d0.getDate()}</b> ${T("기준", "기준")}${T(`<br>시험 3과목 100문항<br>과목별 40%, 전체 70% 이상 합격`, "")}</p>
  </div></section>`;

  // 오른쪽(폰에서는 위): 이어서 풀기, 모의고사, 바로 가기, 설정
  let side = "";
  if(fresh) side = `<section class="card hero intro">
    <h1>투자자산운용사 문제 ${nMc}개, 보기마다 해설</h1>
    <p class="muted small">가입 없이 바로 풉니다. 기록은 이 기기 브라우저에만 저장됩니다.</p>
    <ul class="facts">
      <li><b>4</b><span>보기 4개마다 맞고 틀린 이유 (용어, 이론, 실무)</span></li>
      <li><b>100</b><span>실전 모의고사 100문항, 실제 출제 비율과 과목별 과락 채점</span></li>
      <li><b>${realCases}</b><span>실제 사례 ${realCases}건과 출처 링크</span></li>
    </ul>
    <button class="btn primary block" id="mock">실전 모의고사 100문항 시작</button>
    <button class="btn block" id="pick">과목별로 골라 풀기</button>
    <div class="chips">
      <button class="chip" id="calc">계산 문제 ${calcIds().length}개</button>
      <a class="chip" href="#formulas">공식 ${nForm}개</a>
      ${nOx ? `<a class="chip" href="#ox">OX 퀴즈 ${nOx}문항</a>` : ""}
      <button class="chip" id="workInfo">업무모드</button>
    </div>
  </section>`;
  else {
    const hasCont = resume || contArea;
    if(resume) side += `<section class="card side-card">
      <h2 class="big">${T(esc(S.title), "진행 중인 항목")} <span>· ${T(`${S.items.length}문항 중 ${S.i + 1}번째부터`, `${S.items.length}건 중 ${S.i + 1}번째부터`)}</span></h2>
      <button class="btn primary block" id="resume">${T(`이어서 풀기 · ${esc(S.title)}`, "이어서 보기")} ${S.i+1}/${S.items.length}</button>
    </section>`;
    else if(contArea){ const st = areaStats(contArea); side += `<section class="card side-card">
      <h2 class="big">${esc(D[contArea].title)} <span>· ${T(`${st.total}문항 중 ${st.seen}문항 풂, 안 푼 문항부터`, `${st.total}건 중 ${st.seen}건 확인`)}</span></h2>
      <button class="btn primary block" id="cont">${T(`이어서 풀기 · ${esc(D[contArea].title)}`, `이어서 보기 · ${esc(D[contArea].title)}`)}</button>
    </section>`; }
    side += `<section class="card side-card">
      <h2>${T("실전 모의고사 100문항", "종합 점검 100건")}</h2>
      <p class="muted small mockinfo">${MOCK.runs ? T(`모의고사 ${esc(MOCK.runs)}회 · 지금까지 출제된 문제 ${esc(mockSeenCount())} / ${esc(mockPool())}`, `종합 점검 ${esc(MOCK.runs)}회 · 확인 범위 ${esc(mockSeenCount())} / ${esc(mockPool())}`) : T("실제 출제 비율대로 뽑습니다. 문제은행을 한 바퀴 다 돌 때까지 같은 문제는 다시 나오지 않습니다.", "매번 다른 항목으로 구성됩니다.")}</p>
      <button class="btn ${hasCont ? "" : "primary"} block" id="mock">${T(MOCK.runs ? `모의고사 ${esc(MOCK.runs + 1)}회 시작` : "모의고사 시작", "종합 점검 시작")}</button>
    </section>
    <nav class="card side-list" aria-label="${T("바로 가기", "바로 가기")}">
      ${wrong ? `<button class="linkcard" id="wrong"><b>${T(`오답노트 ${wrong}문제 다시 풀기`, `재확인 ${wrong}건`)}</b><span>${T("최근에 틀린 문제", "최근 불일치")}</span></button>` : ""}
      ${Object.keys(STATS).some(id => Q[id] && STATS[id].w > 0) ? `<a class="linkcard" href="#review"><b>${T("오답 분석", "재확인 현황")}</b><span>${T("틀린 횟수별, 영역별", "횟수별, 영역별")}</span></a>` : ""}
      <button class="linkcard" id="calc"><b>${T("계산 문제만 풀기", "계산 항목")}</b><span>${T(`${calcIds().length}문제, 계산기 꿀팁`, `${calcIds().length}건`)}</span></button>
      <a class="linkcard" href="#ox"><b>${T("OX 퀴즈", "빠른 점검")}</b><span>${T(nOx ? `O·X 문항 ${nOx}개, 영역별 빠른 드릴` : "O·X 빠른 드릴, 문항 준비 중", nOx ? `${nOx}건 빠른 점검` : "준비 중")}</span></a>
      <a class="linkcard" href="#formulas"><b>${T("공식 암기", "용어집")}</b><span>${T(`외워야 할 공식 ${nForm}개, 가리고 외우기`, `공식 ${nForm}개 정리`)}</span></a>
      <a class="linkcard" href="#calculator"><b>${T("계산기 사용법", "참고자료")}</b><span>${T("일반·공학용, 키 누르는 법, 시험장 요령", "계산기 종류별 사용 정리")}</span></a>
    </nav>
    <section class="card side-card opts-card">
      <h2 class="sr-only">${T("풀이 설정", "보기 설정")}</h2>
      <div class="opts">
        <label><input type="checkbox" id="optQ" ${OPTS.shuffleQ ? "checked" : ""}> ${T("문제 순서 섞기", "항목 순서 섞기")}</label>
        <label><input type="checkbox" id="optC" ${OPTS.shuffleC ? "checked" : ""}> ${T("보기 순서 섞기", "선택지 순서 섞기")}</label>
      </div>
      <p class="muted small">${T("진행 기록은 이 기기 브라우저에 저장됩니다.", "진행 기록은 이 기기에만 저장됩니다.")}</p>
    </section>`;
  }

  // 문제은행 개편으로 기록을 비운 브라우저에만 한 번 보이는 안내. 확인을 누르면 지운다
  if(load(K.resetNote, null) === DATA_VER) side = `<section class="card side-card" role="status" id="resetNoteCard">
      <p class="small">${T("문제은행이 새로 바뀌어 지난 학습 기록을 초기화했습니다.", "자료가 새로 바뀌어 지난 기록을 초기화했습니다.")}</p>
      <button class="btn block" id="resetNoteOk">${T("확인", "확인")}</button>
    </section>` + side;

  // 왼쪽(폰에서는 아래): 과목별 영역 목록. 한 줄에 이름, 시험 문항 수, 푼 수, 정답률, 7일 추세선, 상태 배지
  let toc = "";
  SUBJECTS.slice().sort((a,b) => (a.n||9) - (b.n||9)).forEach(s => {
    const areas = AREAS.filter(a => D[a].subject === s.n);
    if(!areas.length) return;
    const qn = areas.reduce((n,a) => n + mcOf(a).length, 0);   // 4지선다만. OX는 OX 퀴즈 탭에서
    const label = s.name === "2026" ? s.full : T(s.name, `분류 ${s.n}`);
    toc += `<section class="subject" style="--c:${s.color}">
      <div class="subject-head"><h2>${s.n ? `<span class="sj">${esc(label)}</span>${esc(s.full)}` : esc(label)}</h2>
        <span class="sub">${s.n ? T(`시험 ${s.exam}문항 · 과락 ${Math.ceil(s.exam * .4)}문항 미만`, `${qn}건`) : T("세법 개정, 시험 일정·구성 등 2026년에 바뀐 내용", "정리 이후 바뀐 내용")}</span></div>
      <div class="ahead" aria-hidden="true"><span>${T("영역", "항목")}</span><span>${T("시험", "")}</span><span>${T("풀이", "확인")}</span><span>${T("정답률", "일치율")}</span><span>7일</span><span>상태</span></div>
      <div class="areas">${areas.map(a => {
        const st = areaStats(a), d = D[a];
        return `<button class="area" data-area="${esc(a)}">
          <span class="t">${esc(d.title)}</span>
          <span class="m"><span class="x">${d.examCount ? T(`<span class="u">시험 </span>${d.examCount}<span class="u">문항</span>`, "") : ""}</span><span class="p"><span class="u">${T("풀이 ", "확인 ")}</span>${st.seen}/${st.total}</span><span class="r"><span class="u">${T("정답률 ", "일치율 ")}</span>${st.seen ? Math.round(st.good / st.seen * 100) + "%" : "–"}</span></span>
          ${spark(areaTrend(a), {w:56, h:18})}
          ${badgeHtml(areaState(st, a === nextArea))}
        </button>`;
      }).join("")}</div>
      ${areas.length > 1 ? `<button class="btn subj-all" data-subj="${esc(s.n)}">${T(`${esc(s.name)} 전체 ${qn}문제 풀기`, `${esc(label)} 전체 ${qn}건`)}</button>` : ""}
    </section>`;
  });
  h += `<div class="home"><div class="side">${side}</div><div class="toc">${toc}</div></div>`;
  h += `<p class="foot">${T(`출처: 공개된 법령·규정과 공식 자료를 바탕으로, 시중 수험 자료에서 확인한 출제 범위를 참고해 운영자가 직접 새로 작성한 연습문제입니다. 실제 기출문제가 아니며, 다른 교재나 문제집의 문제·보기·해설 문장을 옮기지 않았습니다. 2026년 법령 기준으로 확인했습니다.
    시험 구성과 합격 기준(과목별 40% 이상, 전체 70% 이상)은 한국금융투자협회 공지를 기준으로 합니다.
    최종 확인은 <a href="https://license.kofia.or.kr" target="_blank" rel="noopener">금융투자협회 자격시험센터</a>에서 하세요.<br>`, "")}
    <button class="linkbtn" id="reset">${T("학습 기록 모두 지우기", "기록 모두 지우기")}</button></p>`;
  $view.innerHTML = h;
  const on = (id, fn) => { const el = document.getElementById(id); if(el) el.onclick = fn; };
  on("resume", () => {
    const n = S.items.findIndex((_, i) => S.ans[i] === undefined);
    S.i = n < 0 ? S.items.length : n; save(K.sess, S); renderQuiz();
  });
  on("cont", () => continueArea(contArea));
  on("resetNoteOk", () => { localStorage.removeItem(K.resetNote); renderHome(); });
  on("mock", startMock); on("wrong", startWrong); on("calc", startCalc);
  on("pick", () => { const el = $view.querySelector(".subject"); if(el) el.scrollIntoView({behavior: REDUCED() ? "auto" : "smooth", block:"start"}); });
  on("workInfo", () => toast("업무모드: 화면 색을 무채색으로 바꾸고 제목을 간단하게 표시합니다. 화면 가리기: Esc 두 번으로 잠시 화면을 가립니다."));
  const opt = (id, k) => { const el = document.getElementById(id); if(el) el.onchange = e => { OPTS[k] = e.target.checked; save(K.opts, OPTS); }; };
  opt("optQ", "shuffleQ"); opt("optC", "shuffleC");
  $view.querySelectorAll("[data-area]").forEach(b => b.onclick = () => startArea(b.dataset.area));
  $view.querySelectorAll("[data-subj]").forEach(b => b.onclick = () => startSubject(+b.dataset.subj));
  let armed = false;
  on("reset", e => {
    if(!armed){ armed = true; e.target.textContent = "한 번 더 누르면 모든 기록이 지워집니다"; setTimeout(() => { armed = false; if(e.target.isConnected) e.target.textContent = T("학습 기록 모두 지우기", "기록 모두 지우기"); }, 3000); return; }
    STATS = {}; S = null; MOCK = {runs:0, seen:{}}; DAYS = {}; save(K.stats, STATS); save(K.mock, MOCK); localStorage.removeItem(K.sess); localStorage.removeItem(K.days); toast("기록을 지웠습니다."); renderHome();
  });
  window.scrollTo(0,0);
}

/* ---------- quiz ---------- */
function renderQuiz(){
  if(!S) return renderHome();
  CUR = null;
  setTab(S.mode === "ox" ? "ox" : "quiz");
  if(S.i >= S.items.length) return renderResult();
  const it = S.items[S.i], q = Q[it.qid], d = D[q.area], color = areaColor(q.area);
  const picked = S.ans[S.i];             // ox: true/false, mc: original choice index, 패스: PASS(-1)
  const done = picked !== undefined;
  const correct = done && picked === q.answer;
  const passed = picked === PASS;
  setTitle(`${S.i+1}/${S.items.length}`);
  setView("quiz");
  const T = (normal, work) => WORK ? work : normal;
  let body;
  // 답한 뒤 보기 안에 글자 표시(색만으로 정오를 알리지 않는다)
  const mark = v => !done ? "" : v === q.answer ? `<span class="cm good">${T("정답", "일치")}</span>` : v === picked ? `<span class="cm bad">${T("내 선택", "내 선택")}</span>` : "";
  if(q.type === "ox"){
    const cls = v => !done ? "" : (v === q.answer ? "correct" : (v === picked ? "wrong" : ""));
    body = `<div class="ox" role="group" aria-label="O 또는 X 선택">
      <button class="oxbtn ${cls(true)}" data-ox="1" ${done ? "disabled" : ""} aria-label="O, 맞다">O<small>맞다</small>${mark(true)}</button>
      <button class="oxbtn ${cls(false)}" data-ox="0" ${done ? "disabled" : ""} aria-label="X, 틀리다">X<small>틀리다</small>${mark(false)}</button>
    </div>`;
  } else {
    body = `<div class="choices">${it.order.map((orig, k) => {
      let cls = "";
      if(done){ cls = orig === q.answer ? "correct" : (orig === picked ? "wrong" : "dim"); }
      return `<button class="choice ${cls}" data-c="${esc(orig)}" ${done ? "disabled" : ""}><span class="n">${k+1}</span><span class="ct">${esc(q.choices[orig])}</span>${mark(orig)}</button>`;
    }).join("")}</div>`;
  }
  let verdict = "";
  if(done){
    const ansText = q.type === "ox" ? (q.answer ? "정답 O" : "정답 X") : `정답 ${it.order.indexOf(q.answer)+1}번`;
    verdict = `<div class="verdict ${correct ? "good" : "bad"}${passed ? " passed" : ""}" role="status">
        <span class="mark" aria-hidden="true">${correct ? "O" : passed ? "?" : "X"}</span><span class="vt">${correct ? "정답" : passed ? "패스" : "오답"}</span>
        <span class="ans">${esc(ansText)}</span></div>
      ${correct ? `<label class="guess" id="guessLabel"><input type="checkbox" id="guess" ${S.guess && S.guess[S.i] ? "checked" : ""}> 찍어서 맞았어요, 오답노트에 넣기</label>` : ""}
      <div class="explain">${explainBody(q, it.order, picked, true, "참고 단원")}</div>`;
  }
  const last = S.i + 1 === S.items.length;
  const answered = Object.keys(S.ans).length;
  // OX 퀴즈는 연속 정답 수를 위에 보여 준다(답한 문항까지)
  const streak = S.mode === "ox" ? streakAt(done ? S.i : S.i - 1) : 0;
  // 문제 화면 배지 행: 첫 화면 영역 한 줄과 같은 상태 배지. 답하면 그 자리에서 상태가 바뀐다(바뀐 순간만 표시)
  const ast = areaStats(q.area, isOx(q));
  $view.innerHTML = `
    <div class="qtop"><span class="count">${S.i+1} / ${S.items.length}</span><span>${esc(S.title)}</span><span class="spacer"></span>${S.mode === "ox" ? `<span class="streak${streak ? " on" : ""}" aria-live="polite">연속 정답 ${streak}</span>` : ""}
      <button class="linkbtn" id="quit">${answered ? "그만하고 채점" : "나가기"}</button></div>
    <div class="bar" aria-hidden="true"><i style="width:${(S.i + (done?1:0))/S.items.length*100}%"></i></div>
    <article class="card qcard" style="--c:${color}">
      <div class="badges"><span class="tag">${esc(d.title)}</span>${q.calc ? `<span class="tag">계산</span>` : ""}${isOx(q) ? `<span class="tag">OX</span>` : ""}${badgeHtml(quizState(q), BUMP && BUMP.qid === it.qid && BUMP.before !== quizState(q) ? "changed" : "")}<span class="bmeta">${ast.seen ? T(`정답률 ${Math.round(ast.good / ast.seen * 100)}%`, `일치율 ${Math.round(ast.good / ast.seen * 100)}%`) + " · " : ""}${ast.seen}/${ast.total}</span></div>
      <p class="qtext">${esc(q.q)}</p>
      ${body}
      ${done ? "" : `<button class="btn block passbtn" id="pass">모르겠어요 (패스)</button>`}
      ${passed && S.passUndo && S.passUndo.i === S.i ? `<button class="btn block passbtn" id="unpass">패스 취소하고 다시 고르기</button>` : ""}
      ${verdict}
    </article>
    <div class="qnav">
      <button class="btn" id="prev" ${S.i ? "" : "disabled"} aria-label="이전 문제">이전</button>
      <button class="btn primary" id="next" ${done ? "" : "disabled"}>${last ? "결과 보기" : "다음 문제"}</button>
    </div>
    <p class="kbd">${q.type === "ox" ? "키보드: O·X로 답하고 0 또는 P는 패스, Enter·Space로 다음" : "키보드: 1~4로 답하고 0 또는 P는 패스, Enter로 다음"}</p>`;
  $view.querySelectorAll("[data-ox]").forEach(b => b.onclick = () => answer(b.dataset.ox === "1"));
  $view.querySelectorAll("[data-c]").forEach(b => b.onclick = () => answer(+b.dataset.c));
  const pb = document.getElementById("pass"); if(pb) pb.onclick = () => answer(PASS);
  // 찍어서 맞음 체크박스: 마우스·터치로 바꾼 뒤에는 포커스를 풀어 Enter·Space가 다시 '다음 문제'로 가게 한다.
  // 키보드(Tab)로 온 경우는 포커스를 두어 Space로 켜고 끌 수 있게 한다(Enter는 아래 keydown에서 다음 문제)
  const gb = document.getElementById("guess"), gl = document.getElementById("guessLabel");
  let byPointer = false;
  if(gl) gl.onpointerdown = () => { byPointer = true; };
  if(gb) gb.onchange = e => { setGuess(e.target.checked); if(byPointer) gb.blur(); byPointer = false; };
  document.getElementById("next").onclick = next;
  document.getElementById("prev").onclick = () => { if(S.i){ delete S.passUndo; S.i--; save(K.sess, S); renderQuiz(); } };
  const ub = document.getElementById("unpass"); if(ub) ub.onclick = undoPass;
  document.getElementById("quit").onclick = () => {
    if(!answered){ const ox = S.mode === "ox"; S = null; localStorage.removeItem(K.sess); if(ox) toOx(); else renderHome(); return; }
    S.total = S.total || S.items.length;   // 원래 문항 수. 모의고사 중간 채점 판정에 쓴다
    S.items = S.items.slice(0, Math.max(...Object.keys(S.ans).map(Number)) + 1);
    S.i = S.items.length; save(K.sess, S); renderResult();
  };
  BUMP = null;
  adQuiz(done ? `${S.startedAt}:${S.i}` : null);
  if(done){ const v = $view.querySelector(".verdict"); if(v && v.getBoundingClientRect().top > innerHeight - 140) v.scrollIntoView({behavior: REDUCED() ? "auto" : "smooth", block:"start"}); }
  else window.scrollTo(0,0);
}
function answer(v){
  if(!S || S.ans[S.i] !== undefined) return;
  const q = Q[S.items[S.i].qid];
  S.ans[S.i] = v;
  BUMP = {qid: q.id, before: quizState(q)};
  const ok = v === q.answer, pass = v === PASS;
  // 패스 취소에 쓰려고 패스 전 기록을 세션에 둔다. 다음 문제로 넘어가면 지운다
  if(pass) S.passUndo = {i: S.i, prev: STATS[q.id] ? Object.assign({}, STATS[q.id]) : null};
  // 다른 탭이 쓴 기록과 합친 뒤 이 문제 기록만 고쳐 쓴다(두 탭에서 동시에 풀어도 기록을 잃지 않음)
  // 패스는 틀린 것으로 센다(w+1, last=0)고 패스 횟수 p를 따로 쌓는다. lk: 최근 결과 o 맞음, x 틀림, p 패스, g 찍어서 맞음
  let isNew = false;
  STATS = V.update(localStorage, K.stats, v => V.stats(v, hasQ), V.mergeStats, STATS, all => {
    isNew = !all[q.id];
    const st = Object.assign({c:0, w:0}, all[q.id]);
    if(ok) st.c++; else st.w++;
    if(pass) st.p = (st.p || 0) + 1;
    st.last = ok ? 1 : 0; st.lk = ok ? "o" : pass ? "p" : "x"; st.t = Date.now();
    all[q.id] = st;
  });
  logDay(q.area, isOx(q), ok, isNew, 1);
  save(K.sess, S);
  if(navigator.vibrate && !ok) try{ navigator.vibrate(60); }catch(e){}
  renderQuiz();
}
// "찍어서 맞았어요": 켜면 오답노트에 넣는다(last=0, 추측 횟수 g+1). 끄면 되돌린다.
function setGuess(on){
  if(!S || S.ans[S.i] === undefined) return;
  const q = Q[S.items[S.i].qid];
  if(S.ans[S.i] !== q.answer || !!(S.guess && S.guess[S.i]) === on) return;
  S.guess = Object.assign({}, S.guess); if(on) S.guess[S.i] = true; else delete S.guess[S.i];
  STATS = V.update(localStorage, K.stats, v => V.stats(v, hasQ), V.mergeStats, STATS, all => {
    const st = Object.assign({c:0, w:0}, all[q.id]);
    st.g = Math.max(0, (st.g || 0) + (on ? 1 : -1));
    st.last = on ? 0 : 1; st.lk = on ? "g" : "o"; st.t = Date.now();
    all[q.id] = st;
  });
  save(K.sess, S);
  toast(on ? "오답노트에 넣었습니다." : "오답노트에서 뺐습니다.");
}
// 패스 취소: 기록(w·p·last·lk)을 패스 전 값으로 되돌리고 다시 답을 고르게 한다. 패스한 그 화면에서만
function undoPass(){
  if(!S || !S.passUndo || S.passUndo.i !== S.i || S.ans[S.i] !== PASS) return;
  const q = Q[S.items[S.i].qid], prev = S.passUndo.prev;
  STATS = V.update(localStorage, K.stats, v => V.stats(v, hasQ), V.mergeStats, STATS, all => {
    // 시각(t)은 지금으로 둔다. 다른 탭이 가진 패스 기록보다 새로워야 병합 때 되살아나지 않는다
    if(prev) all[q.id] = Object.assign({}, prev, {t: Date.now()}); else delete all[q.id];
  });
  logDay(q.area, isOx(q), false, !prev, -1);   // 오늘 기록에서 패스 한 문항을 뺀다
  delete S.ans[S.i]; delete S.passUndo;
  save(K.sess, S); renderQuiz();
}
function next(){
  if(!S || S.ans[S.i] === undefined) return;
  delete S.passUndo; S.i = S.i + 1; save(K.sess, S); renderQuiz();
}

/* ---------- result ---------- */
function renderResult(){
  if(!S) return renderHome();
  CUR = null;
  adQuizOff();
  setView("result");
  setTitle(["결과","요약"]);
  const rows = S.items.map((it, i) => ({it, q:Q[it.qid], a:S.ans[i]})).filter(r => r.a !== undefined);
  const good = rows.filter(r => r.a === r.q.answer).length;
  const pct = rows.length ? Math.round(good/rows.length*100) : 0;
  const wrongRows = rows.filter(r => r.a !== r.q.answer);
  let table = "";
  if(S.mode === "mock" || S.mode === "subject" || S.mode === "wrong" || S.mode === "calc"){
    const bySubj = {}, byArea = {};
    rows.forEach(r => {
      const sj = D[r.q.area].subject;
      (bySubj[sj] = bySubj[sj] || {g:0,n:0}).n++; if(r.a === r.q.answer) bySubj[sj].g++;
      (byArea[r.q.area] = byArea[r.q.area] || {g:0,n:0}).n++; if(r.a === r.q.answer) byArea[r.q.area].g++;
    });
    if(S.mode === "mock"){
      const fails = SUBJECTS.filter(s => s.n && bySubj[s.n] && bySubj[s.n].g / s.exam < .4);
      const full = rows.length === (S.total || S.items.length);
      const passed = full && good >= 70 && !fails.length;
      table = `<div>${full ? `<span class="pass ${passed ? "ok" : "no"}">${passed ? "합격 기준 통과" : "불합격"}</span>` : `<span class="pass no">중간 채점 · ${rows.length}문항만 풀었음</span>`}
        <p class="muted small" style="margin:8px 0 0">합격 기준: 과목별 40% 이상, 100문항 중 70문항 이상</p></div>
        <table class="sc"><thead><tr><th>과목</th><th class="num">정답</th><th class="num">점수</th></tr></thead><tbody>
        ${SUBJECTS.filter(s => s.n).map(s => { const b = bySubj[s.n] || {g:0,n:0}; const p = Math.round(b.g/s.exam*100);
          return `<tr><td>${s.name} <span class="muted small">${esc(s.full)}</span></td><td class="num">${b.g}/${s.exam}</td><td class="num">${p}% ${p < 40 ? `<span class="flag">과락</span>` : ""}</td></tr>`; }).join("")}
        </tbody></table>`;
    }
    table += `<table class="sc"><thead><tr><th>영역</th><th class="num">정답</th><th class="num">정답률</th></tr></thead><tbody>
      ${AREAS.filter(a => byArea[a]).map(a => { const b = byArea[a]; return `<tr><td>${esc(D[a].title)}</td><td class="num">${b.g}/${b.n}</td><td class="num">${Math.round(b.g/b.n*100)}%</td></tr>`; }).join("")}
      </tbody></table>`;
  }
  const ansLabel = (r, v) => v === PASS ? "패스" : r.q.type === "ox" ? (v ? "O" : "X") : `${r.it.order.indexOf(v)+1}번 ${r.q.choices[v]}`;
  const nPass = rows.filter(r => r.a === PASS).length;
  const nGuess = rows.filter((r, i) => S.guess && S.guess[S.items.indexOf(r.it)]).length;
  const ox = S.mode === "ox";
  // OX 퀴즈: 정답·오답·패스를 따로 세고 최고 연속 정답을 보여 준다(패스는 오답과 따로)
  if(ox) table = `<p class="oxsum"><span class="good">정답 ${good}</span> · <span class="bad">오답 ${wrongRows.length - nPass}</span> · <span>패스 ${nPass}</span> · <span>최고 연속 정답 ${bestStreak()}</span></p>`;
  $view.innerHTML = `<section class="card result">
      <h2>${esc(S.title)} 결과</h2>
      <div class="score"><b>${good}</b><span class="muted">/ ${rows.length}문제 맞힘 · ${pct}%</span></div>
      ${nPass || nGuess ? `<p class="muted small" style="margin:0">${[nPass ? `패스 ${nPass}문제(오답으로 채점)` : "", nGuess ? `찍어서 맞힘 ${nGuess}문제(오답노트에 넣음)` : ""].filter(Boolean).join(" · ")}</p>` : ""}
      ${table}
      <div class="row">
        ${wrongRows.length ? `<button class="btn primary" id="retry">틀린 ${wrongRows.length}문제 다시 풀기</button>` : ""}
        <button class="btn" id="home">${ox ? "OX 퀴즈로" : "처음으로"}</button>
      </div>
    </section>
    ${wrongRows.length ? `<h2 class="wh">틀린 문제 해설</h2><div class="wlist">${wrongRows.map(r => `
      <details class="card witem"><summary>${esc(r.q.q)}</summary>
        <p class="small" style="margin:8px 0 0"><span style="color:var(--bad)">${r.a === PASS ? "패스" : `내 답 ${esc(ansLabel(r, r.a))}`}</span> · <span style="color:var(--good)">정답 ${esc(ansLabel(r, r.q.answer))}</span></p>
        <div class="explain">${explainBody(r.q, r.it.order, r.a, false, D[r.q.area].title)}</div>
      </details>`).join("")}</div>` : `<p class="empty card" style="margin-top:14px">모두 맞혔습니다.</p>`}
    ${adHtml("result")}`;
  const ids = wrongRows.map(r => r.q.id);
  const rt = document.getElementById("retry"); if(rt) rt.onclick = () => ox ? start("ox", "틀린 OX 다시 풀기", ids) : start("wrong", "틀린 문제 다시 풀기", ids);
  document.getElementById("home").onclick = () => { S = null; localStorage.removeItem(K.sess); if(ox) toOx(); else renderHome(); };
  adFill();
  window.scrollTo(0,0);
}


/* ---------- 오답 분석 ---------- */
// 누적 틀린 횟수(w, 패스 포함)로 1번·2번·3번 이상 묶고, 영역별 오답률 순위를 보여 준다. 광고 없음.
function renderReview(){
  CUR = renderReview;
  adQuizOff();
  setView("review");
  setTab("quiz");
  setTitle(["오답 분석", "재확인 현황"]);
  const T = (normal, work) => WORK ? work : normal;
  const recent = {o:T("맞음", "일치"), x:T("틀림", "불일치"), p:T("패스", "보류"), g:T("찍어서 맞음", "추정 일치")};
  const recs = Object.keys(STATS).filter(id => Q[id] && STATS[id].w > 0).map(id => ({id, q:Q[id], s:STATS[id]}))
    .sort((a, b) => b.s.w - a.s.w || b.s.t - a.s.t);
  const groups = [
    {label:T("1번 틀림", "불일치 1회"), list:recs.filter(r => r.s.w === 1)},
    {label:T("2번 틀림", "불일치 2회"), list:recs.filter(r => r.s.w === 2)},
    {label:T("3번 이상 틀림", "불일치 3회 이상"), list:recs.filter(r => r.s.w >= 3)}
  ];
  const byArea = AREAS.map(a => {
    let tried = 0, wrong = 0;
    D[a].questions.forEach(q => { const st = STATS[q.id]; if(st){ tried += st.c + st.w; wrong += st.w; } });
    return {a, tried, wrong, rate: tried ? wrong / tried : 0};
  }).filter(x => x.tried && x.wrong).sort((x, y) => y.rate - x.rate || y.wrong - x.wrong);
  const lastOf = st => recent[st.lk] || (st.last ? recent.o : recent.x);
  let h = `<section class="card hero">
    <h1 class="review-h">${T("오답 분석", "재확인 현황")}</h1>
    <p class="muted small">${T("지금까지 틀린 횟수(패스 포함)로 묶었습니다. 묶음마다 다시 풀 수 있습니다.", "불일치 횟수로 묶었습니다. 묶음마다 다시 볼 수 있습니다.")}</p>
    <p class="small rv-basis">${T(`오답노트는 최근에 틀린 문제 기준(${wrongIds().length}문제), 오답 분석은 누적으로 틀린 횟수 기준(${recs.length}문제)입니다.`, `재확인은 최근 불일치 기준(${wrongIds().length}건), 이 현황은 누적 불일치 횟수 기준(${recs.length}건)입니다.`)}</p>
  </section>`;
  if(!recs.length) h += `<p class="empty card">${T("아직 틀린 문제가 없습니다.", "아직 재확인할 항목이 없습니다.")}</p>`;
  else {
    h += `<section class="card rv"><h2>${T("영역별 오답률", "영역별 불일치율")}</h2><ol class="rank">${byArea.map(x => `<li>
      <span class="t">${esc(D[x.a].title)}</span><span class="muted small">${T("오답률", "불일치율")} ${Math.round(x.rate * 100)}% · ${T(`틀림 ${x.wrong} / 시도 ${x.tried}`, `${x.wrong} / ${x.tried}`)}</span>
      <span class="meter" aria-hidden="true"><i class="b" style="width:${Math.round(x.rate * 100)}%"></i></span></li>`).join("")}</ol></section>`;
    groups.forEach((gr, gi) => {
      if(!gr.list.length) return;
      h += `<section class="card rv"><div class="rv-head"><h2>${esc(gr.label)} <span class="muted small">${gr.list.length}${T("문제", "건")}</span></h2>
        <button class="btn small-btn" data-group="${gi}">${T("이 묶음 풀기", "이 묶음 보기")}</button></div>
        <ul class="rvlist">${gr.list.map(r => `<li><span class="tag" style="--c:${areaColor(r.q.area)}">${esc(D[r.q.area].title)}</span>${isOx(r.q) ? `<span class="tag oxtag">OX</span>` : ""}
          <span class="rq">${esc(r.q.q.length > 60 ? r.q.q.slice(0, 59) + "…" : r.q.q)}</span>
          <span class="muted small">${T("틀림", "불일치")} ${esc(r.s.w)} · ${T("맞음", "일치")} ${esc(r.s.c)} · ${T("패스", "보류")} ${esc(r.s.p || 0)} · ${T("최근", "최근")} ${esc(lastOf(r.s))}</span></li>`).join("")}</ul></section>`;
    });
  }
  h += `<p><a class="btn block" href="#">${T("처음으로", "처음으로")}</a></p>`;
  $view.innerHTML = h;
  $view.querySelectorAll("[data-group]").forEach(b => b.onclick = () => {
    const gr = groups[+b.dataset.group];
    startFromTab(() => start("wrong", `${T("오답 분석", "재확인")} · ${gr.label}`, gr.list.map(r => r.id)));
  });
  window.scrollTo(0,0);
}

/* ---------- tabs ---------- */
function setTab(name){
  document.querySelectorAll("#tabs a").forEach(a => { a.classList.toggle("on", a.dataset.tab === name); if(a.dataset.tab === name) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}
// #q=문제id: 정적 문제 페이지의 '사이트에서 풀어보기' 링크. 그 문제부터 같은 영역을 이어서 푼다.
// OX 문제면 같은 영역의 OX 퀴즈로, 4지선다면 같은 영역의 4지선다로 잇는다.
function startFrom(id){
  const a = Q[id].area, ox = isOx(Q[id]), rest = (ox ? oxOf(a) : mcOf(a)).map(q => q.id).filter(x => x !== id);
  if(ox){ const n = oxLen(), ids = [id].concat(shuffle(rest)); return start("ox", `OX · ${D[a].title}`, n ? ids.slice(0, n) : ids, true); }
  start("area", D[a].title, [id].concat(OPTS.shuffleQ ? shuffle(rest) : rest), true);
}
function route(initial){
  const h = location.hash;
  const m = /^#q=([A-Za-z0-9_]+)$/.exec(h);
  if(m){ history.replaceState(null, "", location.pathname + location.search); if(Q[m[1]]) return startFrom(m[1]); }
  if(h === "#formulas") return renderFormulas();
  if(h === "#review") return renderReview();
  if(h === "#ox") return renderOx();
  if(h === "#calculator") return renderCalcGuide();
  if(!initial && S && S.i < S.items.length) return renderQuiz();
  renderHome();
}
// 공식·계산기 탭에서 문제를 시작할 때는 주소의 #을 지워 '문제 풀기' 탭으로 돌아온다.
function startFromTab(fn){ history.replaceState(null, "", location.pathname + location.search); fn(); }
// OX 세션을 끝내면 OX 탭으로 돌아간다(주소도 #ox로)
function toOx(){ history.replaceState(null, "", location.pathname + location.search + "#ox"); renderOx(); }

/* ---------- OX 퀴즈 ---------- */
// 영역을 골라 빠르게 O/X로 푼다. 기록(STATS)과 오답노트는 4지선다와 같이 쓴다. 이 화면에는 광고가 없다(풀이 화면 규칙은 renderQuiz).
function renderOx(){
  CUR = renderOx;
  adQuizOff();
  setView("ox");
  setTab("ox");
  setTitle(["OX 퀴즈", "빠른 점검"]);
  const T = (normal, work) => WORK ? work : normal;
  const all = oxAll(), n = oxLen();
  const resume = S && S.mode === "ox" && S.i < S.items.length;
  const len = (v, a, b) => `<label class="seg"><input type="radio" name="oxN" id="oxN${v}" ${n === v ? "checked" : ""}><span>${T(a, b)}</span></label>`;
  let h = `<section class="card hero">
    <h1 class="review-h">${T("OX 퀴즈", "빠른 점검")}</h1>
    <p class="muted small">${T("문장을 읽고 맞으면 O, 틀리면 X를 누릅니다. 답하면 바로 해설이 나오고, 틀린 문제는 오답노트에 함께 모입니다. 실전 모의고사에는 OX가 나오지 않습니다.", "항목을 읽고 O 또는 X로 표시합니다. 표시하면 바로 메모가 열립니다.")}</p>
    <div class="segs" role="radiogroup" aria-label="${T("한 번에 풀 문항 수", "한 번에 볼 항목 수")}">${len(10, "10문항", "10건")}${len(20, "20문항", "20건")}${len(0, "전체", "전체")}</div>
    ${resume ? `<button class="btn primary block" id="oxResume">${T(`이어서 풀기 · ${esc(S.title)}`, "이어서 보기")} ${S.i + 1}/${S.items.length}</button>` : ""}
    <button class="btn ${resume ? "" : "primary"} block" id="oxAll" ${all.length ? "" : "disabled"}>${T(`전체 섞어 풀기 <span class="small" style="font-weight:500">· OX ${all.length}문항</span>`, `전체 섞어 보기 · ${all.length}건`)}</button>
    ${all.length ? "" : `<p class="muted small">${T("OX 문항을 준비하고 있습니다.", "준비 중입니다.")}</p>`}
    <p class="kbd">${T("키보드: O(ㅐ)·X(ㅌ)로 답하고 0 또는 P는 패스, Enter·Space로 다음", "키보드: O·X로 표시, Enter·Space로 다음")}</p>
  </section>`;
  SUBJECTS.slice().sort((a,b) => (a.n||9) - (b.n||9)).forEach(s => {
    const areas = AREAS.filter(a => D[a].subject === s.n);
    if(!areas.length) return;
    const label = s.name === "2026" ? s.full : T(s.name, `분류 ${s.n}`);
    h += `<section class="subject" style="--c:${s.color}">
      <div class="subject-head"><h2>${s.n ? `<span class="sj">${esc(label)}</span>${esc(s.full)}` : esc(label)}</h2><span class="sub">${T(`OX ${areas.reduce((k, a) => k + oxOf(a).length, 0)}문항`, `${areas.reduce((k, a) => k + oxOf(a).length, 0)}건`)}</span></div>
      <div class="ahead" aria-hidden="true"><span>${T("영역", "항목")}</span><span></span><span>${T("풀이", "확인")}</span><span>${T("정답률", "일치율")}</span><span>7일</span><span>상태</span></div>
      <div class="areas">${areas.map(a => {
        const st = areaStats(a, true), pct = st.seen ? `${Math.round(st.good / st.seen * 100)}%` : "-";
        const cont = resume && S.title === `OX · ${D[a].title}`;
        // 첫 화면 영역 한 줄과 같은 열: 이름, (빈 칸), 푼 수/전체, 정답률, 7일 추세선, 상태 배지
        return `<button class="area${st.total ? "" : " off"}" data-oxarea="${esc(a)}" ${st.total ? "" : "disabled"}>
          <span class="t">${esc(D[a].title)}</span>
          <span class="m"><span class="x"></span>${st.total ? `<span class="p"><span class="u">${T("푼 문제 ", "확인 ")}</span>${st.seen}/${st.total}</span><span class="r"><span class="u">${T("정답률 ", "일치율 ")}</span>${pct}</span>` : `<span class="p">–</span><span class="r"></span>`}</span>
          ${spark(st.seen ? areaTrend(a, true) : [null], {w:56, h:18})}
          ${st.total ? badgeHtml(areaState(st, cont)) : `<span class="badge b-no">${T("준비 중", "준비 중")}</span>`}
        </button>`;
      }).join("")}</div>
    </section>`;
  });
  $view.innerHTML = h;
  const on = (id, fn) => { const el = document.getElementById(id); if(el) el.onclick = fn; };
  on("oxAll", () => { if(all.length) startFromTab(() => startOx(null)); });
  on("oxResume", () => startFromTab(() => {
    const k = S.items.findIndex((_, i) => S.ans[i] === undefined);
    S.i = k < 0 ? S.items.length : k; save(K.sess, S); renderQuiz();
  }));
  [10, 20, 0].forEach(v => { const el = document.getElementById("oxN" + v); if(el) el.onchange = () => { OPTS.oxN = v; save(K.opts, OPTS); }; });
  $view.querySelectorAll("[data-oxarea]").forEach(b => b.onclick = () => { if(oxOf(b.dataset.oxarea).length) startFromTab(() => startOx(b.dataset.oxarea)); });
  window.scrollTo(0,0);
}

/* ---------- 공식 암기 ---------- */
function renderFormulas(){
  CUR = null;
  adQuizOff();
  setView("formulas");
  setTab("formulas");
  setTitle(["공식 암기","용어집"]);
  const hide = !!OPTS.hideF;
  const total = FORMULAS.reduce((n, g) => n + g.items.length, 0);
  let h = `<section class="card hero">
    <h2>외워야 할 공식 ${total}개</h2>
    <p class="muted small">시험에 나오는 계산 공식만 영역별로 모았습니다. '가리고 외우기'를 켜면 공식이 가려지고, 눌러야 보입니다. 공식 옆 <b>문제</b> 버튼으로 그 공식을 쓰는 계산 문제를 바로 풀 수 있습니다.</p>
    <div class="opts"><label><input type="checkbox" id="optHide" ${hide ? "checked" : ""}> 가리고 외우기</label></div>
    <button class="btn primary block" id="calcAll">계산 문제 전체 ${calcIds().length}개 풀기</button>
  </section>`;
  SUBJECTS.filter(sj => sj.n).forEach(sj => {
    const groups = FORMULAS.filter(g => D[g.area] && D[g.area].subject === sj.n);
    if(!groups.length) return;
    h += `<section class="subject" style="--c:${sj.color}">
      <div class="subject-head"><h2><span class="sj">${esc(sj.name)}</span>${esc(sj.full)}</h2></div>
      ${groups.map(g => {
        const cq = D[g.area].questions.filter(q => q.calc && !isOx(q)).map(q => q.id);
        return `<div class="card fgroup">
          <div class="fhead"><b>${esc(D[g.area].title)}</b>${cq.length ? `<button class="btn small-btn" data-qs="${esc(cq.join(","))}" data-title="${esc(D[g.area].title)} 계산 문제">계산 문제 ${cq.length}개</button>` : ""}</div>
          ${g.items.map(it => `<div class="fitem${hide ? " hid" : ""}">
            <div class="fname">${esc(it.name)}${it.qs ? `<button class="linkbtn fq" data-qs="${esc(it.qs.join(","))}" data-title="${esc(it.name)}">문제 →</button>` : ""}</div>
            <button class="fbody" aria-label="${esc(it.name)} 공식 보기"><span class="ff">${esc(it.f)}</span><span class="fm">${esc(it.memo || "")}</span><span class="fcover">눌러서 보기</span></button>
          </div>`).join("")}
        </div>`;
      }).join("")}
    </section>`;
  });
  h += adHtml("formulas");
  $view.innerHTML = h;
  // 화면을 다시 그리지 않고 클래스만 바꾼다. 다시 그리면 같은 화면에서 광고를 다시 요청하게 된다.
  document.getElementById("optHide").onchange = e => {
    OPTS.hideF = e.target.checked; save(K.opts, OPTS);
    $view.querySelectorAll(".fitem").forEach(f => { f.classList.toggle("hid", OPTS.hideF); f.classList.remove("show"); });
  };
  document.getElementById("calcAll").onclick = () => startFromTab(startCalc);
  $view.querySelectorAll("[data-qs]").forEach(b => b.onclick = () => startFromTab(() => start("calc", b.dataset.title, b.dataset.qs.split(",").filter(id => Q[id]))));
  $view.querySelectorAll(".fitem .fbody").forEach(b => b.onclick = () => { if(b.parentNode.classList.contains("hid")) b.parentNode.classList.toggle("show"); });
  adFill();
  window.scrollTo(0,0);
}

/* ---------- 계산기 사용법 ---------- */
// 그림용 키 배치. n: 설명 번호 배지, hl: 강조 테두리, s: SHIFT 기능(키 위 노란 글씨)
const CALC_MODELS = {
  basic: {name:"일반 계산기", cols:4, kw:62, kh:42, lcd:["", "1,325.4901"], rows:[
    [{l:"MC",k:"fn",hl:1},{l:"MR",k:"fn",hl:1},{l:"M−",k:"fn",hl:1},{l:"M+",k:"fn",n:2}],
    [{l:"√",k:"fn",n:3},{l:"%",k:"fn",n:6},{l:"GT",k:"fn",n:4},{l:"AC",k:"ac",n:1}],
    ["7","8","9",{l:"÷",k:"op",hl:1}],
    ["4","5","6",{l:"×",k:"op",n:5}],
    ["1","2","3",{l:"−",k:"op"}],
    ["0",".",{l:"=",k:"eq",n:7},{l:"+",k:"op"}]]},
  sci: {name:"공학용 계산기 (fx-570 계열)", cols:5, kw:52, kh:32, shift:true, lcd:["500÷1.06+10500÷1.06²", "9816.660733"], rows:[
    [{l:"SHIFT",k:"shift",n:2},{l:"ALPHA",k:"fn"},{l:"◀",k:"fn",hl:1},{l:"▶",k:"fn",hl:1},{l:"MODE",k:"fn",s:"SETUP"}],
    [{l:"x⁻¹",k:"fn"},{l:"√■",k:"fn",s:"³√■",n:4},{l:"x²",k:"fn",hl:1},{l:"x^■",k:"fn",s:"ˣ√■",n:3},{l:"log",k:"fn"}],
    [{l:"(−)",k:"fn",n:9},{l:"(",k:"fn",n:5},{l:")",k:"fn",hl:1},{l:"S⇔D",k:"fn",n:6},{l:"M+",k:"fn",s:"M−"}],
    ["7","8",{l:"9",s:"CLR",n:1},{l:"DEL",k:"ac",n:8},{l:"AC",k:"ac"}],
    ["4","5","6",{l:"×",k:"op"},{l:"÷",k:"op"}],
    ["1","2","3",{l:"+",k:"op"},{l:"−",k:"op"}],
    ["0",".",{l:"×10ˣ",k:"num"},{l:"Ans",k:"num",n:7},{l:"=",k:"eq",s:"≈"}]]}
};
function calcSvg(id){
  const m = CALC_MODELS[id], gap = 8, pad = 16, sh = m.shift ? 12 : 0;
  const W = pad*2 + m.cols*m.kw + (m.cols-1)*gap, lcdH = 64, top = pad + 18 + lcdH + 14;
  const H = top + m.rows.length*(m.kh + gap + sh) + pad;
  let g = `<rect class="cz-body" x="0" y="0" width="${W}" height="${H}" rx="20"/>
    <text class="cz-brand" x="${pad}" y="${pad+10}">${esc(m.name)}</text>
    <rect class="cz-lcd" x="${pad}" y="${pad+18}" width="${W-pad*2}" height="${lcdH}" rx="6"/>
    <text class="cz-lcd1" x="${pad+8}" y="${pad+38}">${esc(m.lcd[0])}</text>
    <text class="cz-lcd2" x="${W-pad-8}" y="${pad+18+lcdH-12}" text-anchor="end">${esc(m.lcd[1])}</text>`;
  m.rows.forEach((row, r) => row.forEach((key, c) => {
    const k = typeof key === "string" ? {l:key, k:"num"} : Object.assign({k:"num"}, key);
    const x = pad + c*(m.kw+gap), y = top + r*(m.kh+gap+sh) + sh;
    if(k.s) g += `<text class="cz-shift" x="${x + m.kw/2}" y="${y-3}" text-anchor="middle">${esc(k.s)}</text>`;
    g += `<rect class="cz-key cz-${k.k}${k.n || k.hl ? " cz-hl" : ""}" x="${x}" y="${y}" width="${m.kw}" height="${m.kh}" rx="7"/>
      <text class="cz-kt cz-t-${k.k}" x="${x + m.kw/2}" y="${y + m.kh/2 + 5}" text-anchor="middle"${k.l.length > 3 ? ` style="font-size:11px"` : ""}>${esc(k.l)}</text>`;
    if(k.n) g += `<circle class="cz-badge" cx="${x + m.kw - 2}" cy="${y + 2}" r="9"/><text class="cz-bt" x="${x + m.kw - 2}" y="${y + 6}" text-anchor="middle">${k.n}</text>`;
  }));
  return `<svg class="calcsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.name)} 키 배치 그림. 번호는 아래 설명과 짝을 이룹니다.">${g}</svg>`;
}
function renderCalcGuide(){
  CUR = null;
  adQuizOff();
  setView("calc");
  setTab("calculator");
  setTitle(["계산기 사용법","참고자료"]);
  if(!GUIDE){ $view.innerHTML = `<p class="empty card">안내를 불러오지 못했습니다.</p>`; return; }
  const steps = a => `<ol class="keys">${a.map(t => `<li>${kbd(t)}</li>`).join("")}</ol>`;
  const numbered = list => `<ol class="numlist">${list.map(x => `<li><span class="nb">${x.n}</span><div><b>${esc(x.t)}</b><p>${kbd(x.d)}</p></div></li>`).join("")}</ol>`;
  $view.innerHTML = `
    <section class="card hero">
      <h2>계산기, 어떤 걸 어떻게 쓰나</h2>
      <p class="muted small">계산기를 거의 안 써 본 사람 기준으로 정리했습니다. 이 사이트의 계산 문제 해설에도 일반·공학용 키 순서가 함께 나옵니다.</p>
      <button class="btn primary block" id="calcGo">계산 문제 ${calcIds().length}개 풀어 보기</button>
    </section>
    <section class="card gsec rule">
      <h3>${esc(GUIDE.rule.title)}</h3>
      <ul>${GUIDE.rule.points.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <a href="https://license.kofia.or.kr" target="_blank" rel="noopener" class="small">금융투자협회 자격시험센터 →</a>
    </section>
    <h2 class="gh">일반 · 공학용 · 재무용 비교</h2>
    <div class="cmp">${GUIDE.compare.map(c => `<div class="card cmpcard">
      <b class="ct">${esc(c.type)}</b><span class="muted small">${esc(c.ex)}</span>
      <ul class="good">${c.good.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <ul class="bad">${c.bad.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <p class="fit"><b>맞는 사람</b> ${esc(c.fit)}</p></div>`).join("")}</div>
    <p class="card verdict2">${esc(GUIDE.verdict)}</p>
    <h2 class="gh">일반 계산기 사용법</h2>
    <div class="card gsec twocol"><div class="pic">${calcSvg("basic")}</div>${numbered(GUIDE.basic)}</div>
    <h2 class="gh">공학용 계산기 사용법</h2>
    <div class="card gsec twocol"><div class="pic">${calcSvg("sci")}</div>${numbered(GUIDE.sci)}</div>
    <p class="muted small">그림은 키 위치를 설명하기 위한 단순화된 배치입니다. 실제 기종마다 키 위치와 이름이 조금씩 다릅니다.</p>
    <h2 class="gh">같은 문제, 두 계산기로 풀기</h2>
    ${GUIDE.examples.map(e => `<div class="card gsec ex">
      <b>${esc(e.title)}</b>
      <p class="formula">${esc(e.formula)} <span class="muted">= ${esc(e.answer)}</span></p>
      <div class="excols"><div><h4>일반 계산기</h4>${steps(e.basic)}</div><div><h4>공학용 계산기</h4>${steps(e.sci)}</div></div>
      ${e.fin ? `<p class="small fin">${kbd(e.fin)}</p>` : ""}
    </div>`).join("")}
    <h2 class="gh">시험장 요령</h2>
    <div class="card gsec"><ol class="numlist">${GUIDE.exam.map((x, i) => `<li><span class="nb">${i+1}</span><div><b>${esc(x.t)}</b><p>${kbd(x.d)}</p></div></li>`).join("")}</ol></div>
    ${adHtml("calc")}`;
  document.getElementById("calcGo").onclick = () => startFromTab(startCalc);
  adFill();
  window.scrollTo(0,0);
}

/* ---------- theme ---------- */
const THEMES = ["system","light","dark"];
let theme = V.oneOf(load(K.theme, "system"), THEMES, "system");
function applyTheme(){
  const root = document.documentElement, b = document.getElementById("themeBtn");
  if(theme === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", theme);
  const icon = {system:'<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    light:'<circle cx="12" cy="12" r="4" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g>',
    dark:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/>'}[theme];
  b.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
  b.title = {system:"테마: 기기 설정", light:"테마: 밝게", dark:"테마: 어둡게"}[theme];
}
document.getElementById("themeBtn").onclick = () => { theme = THEMES[(THEMES.indexOf(theme)+1) % 3]; save(K.theme, theme); applyTheme(); };
applyTheme();

/* ---------- work mode & cover ---------- */
// 업무모드: 이름·탭 제목·아이콘·색을 문서처럼 바꾼다. 커버: Esc 두 번(모바일은 상단 버튼)으로 화면 전체를 메모로 가린다.
let WORK = load(K.work, false) === true, COVER = false, titleP = "", realTitle = document.title;
const appName = () => WORK ? "Weekly Brief" : FULL_NAME;
function setTitle(p){   // p: 문자열 또는 [평소, 업무모드]
  titleP = p; const t = Array.isArray(p) ? p[WORK ? 1 : 0] : p;
  realTitle = t ? `${t} · ${appName()}` : appName(); if(!COVER) document.title = realTitle;
}
const ICONS = {
  quiz: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%2315325b'/%3E%3Cpath d='M16 40l10-12 8 7 14-17' stroke='white' stroke-width='6' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E",
  doc: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect x='10' y='4' width='44' height='56' rx='6' fill='%236b7280'/%3E%3Cpath d='M20 20h24M20 30h24M20 40h16' stroke='white' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E"
};
const TABNAMES = {quiz:["문제 풀기","브리핑"], ox:["OX 퀴즈","빠른 점검"], formulas:["공식 암기","용어집"], calculator:["계산기 사용법","참고자료"]};
function applyWork(){
  const root = document.documentElement;
  if(WORK) root.setAttribute("data-work", ""); else root.removeAttribute("data-work");
  document.querySelector(".brand-text").innerHTML = WORK ? "<b>Weekly Brief</b><small>내부 검토 자료</small>" : SITE ? SITE.brandHtml(CFG) : `<b>${esc(SITE_NAME)}</b><small>투자자산운용사 2026</small>`;
  document.querySelectorAll("#tabs a").forEach(a => { a.textContent = TABNAMES[a.dataset.tab][WORK ? 1 : 0]; });
  document.querySelector('link[rel="icon"]').href = WORK ? ICONS.doc : ICONS.quiz;
  const b = document.getElementById("workBtn");
  b.setAttribute("aria-pressed", WORK); b.title = WORK ? "업무모드 끄기" : "업무모드 켜기";
  document.getElementById("coverBtn").hidden = !WORK;
  if(ADS) ADS.sync(document, {work:WORK, cover:COVER});
  setTitle(titleP);
}
const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,"0")}.${String(d.getDate()).padStart(2,"0")}`; };
function setCover(on){
  COVER = on;
  // 가리기 화면을 띄우기 전에 광고를 DOM에서 지운다. 덮거나 숨기지 않는다. 풀 때 되살리지 않는다.
  if(ADS) ADS.sync(document, {work:WORK, cover:COVER});
  let c = document.getElementById("cover");
  if(on && !c){
    c = document.createElement("div"); c.id = "cover";
    c.innerHTML = `<article class="memo">
      <p class="memo-meta">내부 검토 · ${today()} 작성</p>
      <h1>주간 시장 점검 메모</h1>
      <h2>1. 금리</h2><ul><li>기준금리 경로에 대한 시장 기대 변화 점검</li><li>국고채 단기물·장기물 스프레드 추이 확인</li><li>크레딧 스프레드 및 발행 시장 동향 정리</li></ul>
      <h2>2. 환율</h2><ul><li>원/달러 변동성 확대 구간 점검, 헤지 비율 재검토 필요 여부 확인</li><li>주요 통화 대비 달러 흐름 요약</li></ul>
      <h2>3. 주식</h2><ul><li>업종별 실적 발표 일정 정리</li><li>외국인 수급 변화 및 주요 지수 리밸런싱 일정 확인</li></ul>
      <h2>4. 다음 주 확인 사항</h2><ul><li>주요 경제지표 발표 일정 공유</li><li>포트폴리오 리스크 한도 사용률 점검</li><li>회의 자료 초안 수요일까지 공유</li></ul>
      <p class="memo-foot">작성 중 · 무단 배포 금지</p></article>`;
    c.addEventListener("dblclick", () => setCover(false));
    document.body.appendChild(c);
  }
  if(c) c.hidden = !on;
  document.body.classList.toggle("covered", on);
  document.title = on ? "주간 시장 점검 메모" : realTitle;
  document.querySelector('link[rel="icon"]').href = on || WORK ? ICONS.doc : ICONS.quiz;
}
let lastEsc = 0;
document.addEventListener("keydown", e => {
  if(e.key !== "Escape") return;
  const now = Date.now();
  if(now - lastEsc < 600){ lastEsc = 0; setCover(!COVER); } else lastEsc = now;
});
document.getElementById("workBtn").onclick = () => { WORK = !WORK; save(K.work, WORK); applyWork(); if(CUR) CUR(); };
document.getElementById("coverBtn").onclick = () => setCover(true);
applyWork();

/* ---------- keyboard ---------- */
document.addEventListener("keydown", e => {
  if(COVER || e.metaKey || e.ctrlKey || e.altKey || !S || S.i >= S.items.length || !$view.querySelector(".qcard")) return;
  const q = Q[S.items[S.i].qid], done = S.ans[S.i] !== undefined, k = e.key.toLowerCase();
  // 입력 칸에 포커스가 있으면 단축키를 쓰지 않는다. 찍어서 맞음 체크박스의 Enter만 다음 문제(체크박스는 Enter로 바뀌지 않음)
  if(e.target instanceof HTMLInputElement){ if(e.target.id === "guess" && done && k === "enter"){ e.preventDefault(); next(); } return; }
  // OX: 한글 자판에서 O는 ㅐ, X는 ㅌ. 조합 중인 키는 e.code로 판정
  const oKey = k === "o" || k === "ㅐ" || e.code === "KeyO", xKey = k === "x" || k === "ㅌ" || e.code === "KeyX";
  if(!done && q.type === "ox" && (oKey || xKey)){ e.preventDefault(); answer(oKey); }
  else if(!done && q.type === "mc" && /^[1-4]$/.test(k)){ e.preventDefault(); answer(S.items[S.i].order[+k - 1]); }
  else if(!done && (k === "0" || k === "p" || k === "ㅔ" || e.code === "KeyP")){ e.preventDefault(); answer(PASS); }   // 한글 자판의 P는 ㅔ
  else if(done && (k === "enter" || k === "arrowright" || (k === " " && q.type === "ox"))){ e.preventDefault(); next(); }
  else if(k === "arrowleft" && S.i){ delete S.passUndo; S.i--; save(K.sess, S); renderQuiz(); }
});

// 다른 탭이 기록을 바꾸면 메모리 값과 합친다. 빈 값이면(기록 지우기) 이 탭도 비운다.
// 날짜별 기록은 키를 지웠을 때(newValue null, 기록 지우기)만 비우고, 형식이 틀린 값은 무시한다(연속 학습일 보존)
const parse = t => { try{ return JSON.parse(t); }catch(e){ return null; } };
window.addEventListener("storage", e => {
  if(e.storageArea !== localStorage) return;
  if(e.key === null){ STATS = {}; MOCK = {runs:0, seen:{}}; DAYS = {}; }
  else if(e.key === K.days) DAYS = e.newValue === null ? {} : V.mergeDays(DAYS, V.days(parse(e.newValue), hasArea));
  else if(e.key === K.stats){ const v = V.stats(parse(e.newValue), hasQ); STATS = Object.keys(v).length ? V.mergeStats(STATS, v) : {}; }
  else if(e.key === K.mock){ const v = V.mock(parse(e.newValue), hasQ); MOCK = v.runs || Object.keys(v.seen).length ? V.mergeMock(MOCK, v) : {runs:0, seen:{}}; }
  else return;
  if(CUR) CUR();
});

document.getElementById("homeBtn").onclick = () => { if(location.hash) history.replaceState(null, "", location.pathname + location.search); renderHome(); };
window.addEventListener("hashchange", () => route(false));
route(true);
})();
