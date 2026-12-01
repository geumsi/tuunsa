// 패스, 찍어서 맞음, 오답 분석, 해설의 개념·그림·용어집(app.js를 가짜 브라우저에서 띄워 확인)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const {boot, text} = require("./harness.js");

const {loadData} = require("../tools/lib.js");
const R = require("../render.js");
const DATA = loadData(), QS = {};
DATA.forEach(a => a.questions.forEach(q => { QS[q.id] = Object.assign({area:a.id}, q); }));
// 보기 순서를 정답이 맨 앞이 되게 둔다. 그래서 키 1은 정답, 키 2는 오답이다(데이터의 정답 위치와 상관없음)
const ansFirst = qid => { const a = QS[qid].answer; return [a].concat([0, 1, 2, 3].filter(x => x !== a)); };
const sess = (qid, extra) => JSON.stringify(Object.assign({mode:"area", title:"세제", i:0, ans:{}, startedAt:7,
  items:[{qid, order:ansFirst(qid)}, {qid:"s1_tax_002", order:ansFirst("s1_tax_002")}]}, extra || {}));
const startQuiz = app => app.els.resume.onclick();

test("패스: 정답과 해설을 바로 보여 주고 틀린 것으로 기록(w+1, last 0, p+1)", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")});
  startQuiz(app);
  assert.ok(app.view().includes('id="pass"') && app.view().includes("모르겠어요 (패스)"));
  app.els.pass.onclick();
  const v = app.view();
  assert.ok(v.includes("패스") && v.includes('class="explain"') && !v.includes('id="pass"'));
  assert.deepStrictEqual(Object.assign({}, app.stats().s1_tax_001, {t:0}), {c:0, w:1, p:1, last:0, lk:"p", t:0});
  assert.strictEqual(JSON.parse(app.store["tuunsa-session"]).ans[0], -1);
});
test("키보드 0과 P는 패스", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")});
  startQuiz(app); app.key("p");
  assert.strictEqual(app.stats().s1_tax_001.p, 1);
  app.key("Enter"); app.key("0");
  assert.strictEqual(app.stats().s1_tax_002.p, 1);
});
test("찍어서 맞음 토글: 켜면 오답노트(last 0, g+1), 끄면 되돌림", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")});
  startQuiz(app); app.key("1");
  assert.ok(app.view().includes("찍어서 맞았어요, 오답노트에 넣기"));
  assert.strictEqual(app.stats().s1_tax_001.last, 1);
  app.els.guess.onchange({target:{checked:true}});
  let st = app.stats().s1_tax_001;
  assert.deepStrictEqual([st.c, st.w, st.last, st.g, st.lk], [1, 0, 0, 1, "g"]);
  assert.deepStrictEqual(JSON.parse(app.store["tuunsa-session"]).guess, {0:true});
  app.els.guess.onchange({target:{checked:false}});
  st = app.stats().s1_tax_001;
  assert.deepStrictEqual([st.last, st.g, st.lk], [1, 0, "o"]);
});
test("결과 화면: 패스는 오답으로 채점하고 따로 표시", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")});
  startQuiz(app); app.key("p"); app.key("Enter"); app.key("p"); app.key("Enter");
  const v = app.view();
  assert.ok(v.includes("<b>0</b>") && v.includes("패스 2문제(오답으로 채점)"));
  assert.ok(text(v).includes("틀린 2문제 다시 풀기"));
});
test("예전 기록(p·g·lk 없음)과 예전 세션은 그대로 열린다", () => {
  const old = {s1_tax_001:{c:2, w:1, last:1, t:5}};
  const app = boot({"tuunsa-stats": JSON.stringify(old), "tuunsa-session": sess("s1_tax_001")});
  assert.ok(app.view().includes('id="resume"'));
  startQuiz(app); app.key("2");
  const st = app.stats().s1_tax_001;
  assert.deepStrictEqual([st.c, st.w, st.lk], [2, 2, "x"]);
});

const many = {
  s1_tax_001:{c:0, w:1, last:0, t:1, lk:"x"}, s1_tax_002:{c:1, w:2, last:0, t:2, p:1, lk:"p"},
  s1_tax_003:{c:0, w:4, last:0, t:3, p:2, lk:"p"}, s3_bond_001:{c:3, w:1, last:1, t:4, lk:"o"}, s3_bond_002:{c:2, w:0, last:1, t:5}
};
test("오답 분석: 틀린 횟수별 묶음(1번, 2번, 3번 이상)과 영역별 오답률", () => {
  const app = boot({"tuunsa-stats": JSON.stringify(many)}, {hash:"#review"});
  const v = text(app.view());
  assert.ok(v.includes("1번 틀림 2문제") && v.includes("2번 틀림 1문제") && v.includes("3번 이상 틀림 1문제"), v.slice(0, 400));
  assert.ok(v.includes("틀림 4 · 맞음 0 · 패스 2 · 최근 패스"));
  // 세제 7/8 = 88%, 채권 1/6 = 17%
  assert.ok(v.indexOf("세제 및 절세전략") < v.indexOf("채권"), "오답률 높은 영역이 먼저");
  assert.ok(v.includes("오답률 88%") && v.includes("오답률 17%"));
  assert.ok(!app.view().includes('class="ad"'), "광고 없음");
});
test("오답 분석: 묶음 풀기는 그 묶음 문제로 시작", () => {
  const app = boot({"tuunsa-stats": JSON.stringify(many)}, {hash:"#review"});
  // data-group 버튼은 querySelectorAll로 묶이므로 가짜 DOM에서는 시작 함수를 직접 확인할 수 없다. 화면의 버튼 수만 확인
  assert.strictEqual((app.view().match(/data-group="/g) || []).length, 3);
});
test("오답 분석 업무모드: 중립 낱말", () => {
  const app = boot({"tuunsa-stats": JSON.stringify(many), "tuunsa-work":"true"}, {hash:"#review"});
  // 문제 본문 발췌(rq)는 예외라 빼고 검사
  const body = app.view().replace(/<span class="rq">[^<]*<\/span>/g, "");
  assert.deepStrictEqual(["오답", "틀림", "맞음", "패스", "시험", "모의고사", "문제"].filter(w => text(body).includes(w)), []);
  assert.ok(text(body).includes("재확인 현황") && text(body).includes("불일치 3회 이상"));
});
test("첫 화면에 오답 분석 버튼은 틀린 기록이 있을 때만", () => {
  assert.ok(!boot({}).view().includes('href="#review"'));
  assert.ok(boot({"tuunsa-stats": JSON.stringify(many)}).view().includes('href="#review"'));
});

// 데이터 파일은 고치지 않고, app.js 실행 직전에 그림·용어집과 개념 필드를 덧붙인다
const BEFORE = `window.FIGURES = {f1:{title:"세금 구분", svg:'<svg viewBox="0 0 10 10" onload="x()"><path stroke="currentColor" d="M0 0L10 10"/></svg>', caption:"국세와 지방세"}};
window.GLOSSARY = {"증권거래세":{ko:"주식 팔 때 내는 세금"}, "VaR":{full:"Value at Risk"}};
const q = window.QUIZ_DATA.s1_tax.questions.find(x => x.id === "s1_tax_001");
q.concept = "간접세 개념\\n$ 세액 = 양도가액 × 세율"; q.fig = ["f1", "없는그림"];
q.explain = "증권거래세는 간접세다. 증권거래세를 다시 쓴다."; q.memo = ["간접세 암기"]; q.practice = "실무 설명"; delete q.case; delete q.vars;
q.choiceNotes = [0, 1, 2, 3].map(k => ({theory:"보기 설명 " + k}));`;
test("해설: 개념 상자와 그림이 맨 앞, 용어 풀이는 해설 영역에서 한 번만, 문제·보기에는 붙지 않음", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")}, {beforeApp: BEFORE});
  startQuiz(app);
  assert.ok(!app.view().includes("gloss"), "답하기 전(문제·보기)에는 풀이 없음");
  app.key("1");
  const v = app.view();
  const ex = v.slice(v.indexOf('class="explain"'));
  assert.ok(ex.indexOf('class="concept"') < ex.indexOf("<figure") && ex.indexOf("<figure") < ex.indexOf("<h3>해설</h3>"));
  assert.ok(ex.includes('<div class="fx">세액 = 양도가액 × 세율</div>'));
  assert.ok(!/onload/.test(v), "그림 이벤트 속성 제거");
  assert.strictEqual((v.match(/<figure/g) || []).length, 1, "없는 그림 id는 건너뜀");
  assert.strictEqual((v.match(/class="gloss"/g) || []).length, 1, "약어마다 처음 한 번만");
  assert.ok(!/<button class="choice[^>]*>[^]*?gloss[^]*?<\/button>/.test(v.slice(0, v.indexOf('class="explain"'))), "보기 버튼에는 붙지 않음");
});
test("그림·용어집 파일이 없어도 해설이 그대로 나온다", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")}, {beforeApp: "delete window.FIGURES; delete window.GLOSSARY;"});
  startQuiz(app); app.key("1");
  assert.ok(app.view().includes("<h3>해설</h3>") && !app.view().includes("gloss") && !app.view().includes("<figure"));
});
test("앱: 계산 문제·일반 문제 모두 문제 영역으로 용어집 뜻을 고른다", () => {
  const before = `window.GLOSSARY = {PD:{byArea:{s1_tax:{full:"테스트용 PD"}}}};
  const q = window.QUIZ_DATA.s1_tax.questions.find(x => x.id === "s1_tax_001"); q.explain = "PD 설명";`;
  const app = boot({"tuunsa-session": sess("s1_tax_001")}, {beforeApp: before});
  startQuiz(app); app.key("1");
  assert.ok(app.view().includes("(테스트용 PD)"));
});

test("한글 자판: ㅔ와 e.code KeyP도 패스", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")});
  startQuiz(app); app.key("ㅔ", "KeyP");
  assert.strictEqual(app.stats().s1_tax_001.p, 1);
  app.key("Enter"); app.key("Process", "KeyP");   // 조합 중인 키도 code로 판정
  assert.strictEqual(app.stats().s1_tax_002.p, 1);
});
test("패스 취소: 기록을 패스 전 값으로 되돌리고 다시 고를 수 있다", () => {
  const before = {s1_tax_001:{c:2, w:1, last:1, t:5, lk:"o"}};
  const app = boot({"tuunsa-stats": JSON.stringify(before), "tuunsa-session": sess("s1_tax_001")});
  startQuiz(app); app.key("p");
  assert.ok(app.view().includes('id="unpass"'));
  assert.deepStrictEqual([app.stats().s1_tax_001.w, app.stats().s1_tax_001.p], [2, 1]);
  app.els.unpass.onclick();
  const st = app.stats().s1_tax_001;
  assert.deepStrictEqual([st.c, st.w, st.last, st.lk, st.p], [2, 1, 1, "o", undefined]);
  const ss = JSON.parse(app.store["tuunsa-session"]);
  assert.strictEqual(ss.ans[0], undefined); assert.strictEqual(ss.passUndo, undefined);
  assert.ok(app.view().includes('id="pass"') && !app.view().includes('id="unpass"'), "다시 고르는 화면");
  app.key("1");
  assert.deepStrictEqual([app.stats().s1_tax_001.c, app.stats().s1_tax_001.w], [3, 1]);
});
test("패스 취소: 처음 푼 문제면 기록을 지운다, 다음 문제로 넘어가면 취소할 수 없다", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")});
  startQuiz(app); app.key("p"); app.els.unpass.onclick();
  assert.strictEqual(app.stats().s1_tax_001, undefined);
  app.key("p"); app.key("Enter"); app.key("ArrowLeft");
  assert.ok(!app.view().includes('id="unpass"'), "넘어갔다 돌아오면 취소 버튼 없음");
  assert.strictEqual(JSON.parse(app.store["tuunsa-session"]).passUndo, undefined);
});
test("오답 분석: 오답노트와 개수 기준을 한 줄로 설명하고 두 개수를 함께 보인다", () => {
  const app = boot({"tuunsa-stats": JSON.stringify(many)}, {hash:"#review"});
  // last 0인 기록 3개(오답노트), w>0인 기록 4개(오답 분석)
  assert.ok(text(app.view()).includes("오답노트는 최근에 틀린 문제 기준(3문제), 오답 분석은 누적으로 틀린 횟수 기준(4문제)입니다."));
});

// 공식 줄 범례를 만든 문제로 확인한다. 실제 데이터의 첫 4지선다 문제(s3_deriv) 내용을 테스트 내용으로 바꾼다.
const ID8 = DATA.find(a => a.id === "s3_deriv").questions.find(x => x.type === "mc" && !x.calc).id;
const VARS8 = `const q8 = window.QUIZ_DATA.s3_deriv.questions.find(x => x.id === "${ID8}");
Object.assign(q8, {q:"선물 이론가격 테스트 문제", choices:["가", "나", "다", "라"], answer:0, concept:"개념 설명\\n$ F = S × (1 + r × t)", memo:["암기 한 줄"], practice:"실무 한 줄",
  explain:"설명 문장이다.\\n· F = S × [1 + (r − d) × t] → F − S = S × (r − d) × t", choiceNotes:[0, 1, 2, 3].map(k => ({theory:"보기 설명 " + k})),
  vars:{F:"선물 이론가격", S:"현물가격", r:"무위험이자율", d:"배당수익률", t:"잔존기간(연)"}});
delete q8.case; delete q8.fig;`;
const sess8 = extra => JSON.stringify(Object.assign({mode:"area", title:"파생", i:0, ans:{}, startedAt:7, items:[{qid:ID8, order:[0,1,2,3]}]}, extra || {}));
test("해설 공식 줄 아래에 F, S, r, d, t 풀이가 모두 나온다(개념 칸·문제·보기에는 없음)", () => {
  const app = boot({"tuunsa-session": sess8()}, {beforeApp: VARS8});
  startQuiz(app); app.key("p");
  const v = app.view();
  const ex = v.slice(v.indexOf("<h3>해설</h3>"));
  const m = ex.match(/F = S × \[1 \+ \(r − d\) × t\] → F − S = S × \(r − d\) × t<div class="vleg">([^<]*)<\/div>/);
  assert.ok(m, "공식 줄 바로 아래 범례");
  ["F: 선물 이론가격", "S: 현물가격", "r: 무위험이자율", "d: 배당수익률", "t: 잔존기간(연)"].forEach(x => assert.ok(m[1].includes(x), x));
  const concept = v.slice(v.indexOf('class="concept"'), v.indexOf("<h3>해설</h3>"));
  assert.ok(concept.includes('class="fx"') && !concept.includes("vleg"), "개념 칸에는 붙이지 않음");
  assert.ok(!v.slice(0, v.indexOf('class="explain"')).includes("vleg"), "문제 본문과 보기에는 붙이지 않음");
});
test("보기 표시가 공식이면 보기별 해설 첫 줄 아래에 붙인다", () => {
  const app = boot({"tuunsa-session": sess8()}, {beforeApp: VARS8 + `q8.choices = q8.choices.slice(); q8.choices[1] = "F − S = S × (r − d) × t";`});
  startQuiz(app); app.key("p");
  const v = app.view(), notes = v.slice(v.indexOf('class="cnotes"'));
  assert.ok(/<span class="ctext">F − S = S × \(r − d\) × t<\/span>(<span[^>]*>[^<]*<\/span>)?<\/div><div class="vleg">F: 선물 이론가격/.test(notes));
  const choicesArea = v.slice(0, v.indexOf('class="explain"'));
  assert.ok(!choicesArea.includes("vleg"));
});
test("vars가 없으면 해설 화면이 이전과 같다(범례 없음)", () => {
  const app = boot({"tuunsa-session": sess8()}, {beforeApp: VARS8 + "delete q8.vars;"});
  startQuiz(app); app.key("p");
  assert.ok(!app.view().includes("vleg"));
});

// 실제 데이터와 실제 용어집(data/glossary.js)으로 확인. 특정 문제 대신 성질을 만족하는 문제를 데이터에서 찾는다.
const GL = require("../tools/lib.js").loadExtras().GLOSSARY;
const sessQ = qid => JSON.stringify({mode:"area", title:"t", i:0, ans:{}, startedAt:7, items:[{qid, order:[0,1,2,3]}]});
const legs = html => html.match(/<div class="vleg">[^<]*<\/div>/g) || [];
// 섹션 하나(해설 또는 암기 목록)에서 render.js가 붙일 범례 목록. data 배열은 vm 쪽 Array라 Array.from으로 이쪽 배열을 만든다
const want = (q, lines) => { const sec = R.makeVars(q.vars, GL, q.area).section(); return Array.from(lines, l => sec.line(l)).filter(Boolean); };
const mcs = Object.values(QS).filter(q => q.type === "mc" && !q.calc);
test("실제 데이터: vars가 있는 문제의 해설 공식 줄 아래에 범례가 앱 화면에 나온다", t => {
  const q = mcs.find(x => x.vars && legs(R.rich(x.explain, null, R.makeVars(x.vars, GL, x.area).section())).length);
  if(!q) return t.skip("vars와 공식 줄이 함께 있는 4지선다 해설이 없음");
  const exp = legs(R.rich(q.explain, null, R.makeVars(q.vars, GL, q.area).section()));
  const app = boot({"tuunsa-session": sessQ(q.id)});
  startQuiz(app); app.key("p");
  const v = app.view(), ex = v.slice(v.indexOf("<h3>해설</h3>"));
  const end = ex.search(/<div class="(memo|calc|practice|cnotes|ref)"/), body = end < 0 ? ex : ex.slice(0, end);
  assert.deepStrictEqual(legs(body), exp, q.id);
  assert.ok(!v.slice(0, v.indexOf('class="explain"')).includes("vleg"), q.id + " 문제·보기에는 없음");
});
test("실제 데이터: 암기 공식 줄 아래에 용어집 약어 뜻이 범례로 나온다(영역별 뜻)", t => {
  const fromGloss = q => (q.memo || []).some(m => R.makeVars(null, GL, q.area).section().line(m));
  const q = mcs.find(x => Array.isArray(x.memo) && fromGloss(x));
  if(!q) return t.skip("용어집 약어가 든 암기 공식 줄이 없음");
  const app = boot({"tuunsa-session": sessQ(q.id)});
  startQuiz(app); app.key("p");
  const v = app.view(), memo = v.slice(v.indexOf('class="memo"'));
  assert.deepStrictEqual(legs(memo.slice(0, memo.indexOf("</ul>"))), want(q, q.memo), q.id);
});
test("실제 용어집: 영역마다 뜻이 다른 약어(IR 정보비율, IRP 연금·이자율 등가 조건), EC는 데이터 표기(European Community)와 같다", () => {
  const leg = (area, line) => R.makeVars(null, GL, area).section().line(line);
  ["s3_perf", "s3_equity"].forEach(a => assert.ok(leg(a, "IR = (Rp − Rb) ÷ 추적오차").includes("IR: 정보비율"), a));
  ["s3_deriv", "s2_global"].forEach(a => assert.ok(leg(a, "F = S × IRP").includes("IRP: 이자율 등가 조건"), a));
  ["s1_product", "s1_tax", "s0_2026"].forEach(a => assert.ok(leg(a, "한도 = 연금저축 + IRP").includes("IRP: 개인형 퇴직연금"), a));
  assert.strictEqual(GL.EC.full, "European Community");
  // 실제 데이터에서 범례에 IR·IRP·EC가 붙는 줄은 위 뜻만 나온다
  const bad = [];
  Object.values(QS).forEach(q => [q.explain, q.concept, q.practice].concat(q.memo || [], q.calc ? [q.calc.formula] : []).forEach(t => String(t || "").split("\n").forEach(l => {
    const v = R.makeVars(q.vars, GL, q.area).section().line(l.replace(/^(\$ |·\s*)/, ""));
    if(/투자자 관계|교환방정식/.test(v) || (/IRP: 개인형/.test(v) && /^s3_deriv|^s2_global/.test(q.area))) bad.push(q.id);
  })));
  assert.deepStrictEqual(bad, []);
});
test("찍어서 맞음 체크박스에 포커스가 있어도 Enter는 다음 문제, 다른 입력 칸과 답하기 전에는 무시", () => {
  const app = boot({"tuunsa-session": sess("s1_tax_001")});
  startQuiz(app);
  app.key("Enter", "", app.input("guess"));
  assert.strictEqual(JSON.parse(app.store["tuunsa-session"]).i, 0, "답하기 전에는 넘어가지 않음");
  app.key("1");
  app.els.guess.onchange({target:{checked:true}});
  app.key("Enter", "", app.input("optQ"));
  assert.strictEqual(JSON.parse(app.store["tuunsa-session"]).i, 0, "다른 입력 칸의 Enter는 무시");
  app.key("Enter", "", app.input("guess"));
  assert.strictEqual(JSON.parse(app.store["tuunsa-session"]).i, 1, "체크박스의 Enter로 다음 문제");
  assert.strictEqual(app.stats().s1_tax_001.lk, "g", "찍어서 맞음은 그대로");
});
