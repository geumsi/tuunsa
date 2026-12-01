// app.js를 가짜 브라우저(vm)에서 띄워 첫 화면 HTML을 확인한다.
// 업무모드 첫 화면에는 시험을 드러내는 낱말이 없어야 한다(QA M3). 문제 본문과 하단 법적 고지는 예외.
"use strict";
const test = require("node:test");
const assert = require("node:assert");

const {boot: boot0} = require("./harness.js");
const boot = store => boot0(store).view();
const text = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const BANNED = /투운사|모의고사|시험|합격|과락|오답|정답|문제|과목|자격/g;

test("업무모드 첫 화면(첫 방문)에 시험 낱말이 없다", () => {
  const h = boot({"tuunsa-work": "true"});
  assert.ok(h.length > 1000, "첫 화면이 그려져야 한다");
  assert.deepStrictEqual(text(h).match(BANNED) || [], []);
  assert.ok(!h.includes('class="card hero intro"'), "업무모드에서는 소개 카드를 쓰지 않는다");
});
test("업무모드 첫 화면(기록·모의고사 이력·풀던 세션 있음)에 시험 낱말이 없다", () => {
  const store = {"tuunsa-work": "true",
    "tuunsa-stats": JSON.stringify({s1_tax_001: {c:0, w:1, last:0, t:1}}),
    "tuunsa-mock": JSON.stringify({runs: 2, seen: {s1_tax_001: 1}}),
    "tuunsa-session": JSON.stringify({mode:"mock", title:"실전 모의고사 2회", i:1, ans:{0:1}, startedAt:1, items:[{qid:"s1_tax_001", order:[0,1,2,3]}, {qid:"s1_tax_002", order:[0,1,2,3]}]})};
  const h = boot(store);
  assert.ok(h.includes('id="resume"') && h.includes('id="wrong"'));
  assert.deepStrictEqual(text(h).match(BANNED) || [], []);
});
test("일반 모드 첫 화면은 그대로(소개 카드와 시험 안내)", () => {
  const h = boot({});
  assert.ok(h.includes('class="card hero intro"'));
  assert.ok(text(h).includes("실전 모의고사 100문항 시작"));
});

test("지표 띠와 상태 배지: 답하면 오늘 기록이 쌓이고 영역 배지가 바뀐다", () => {
  const {boot: b} = require("./harness.js");
  // 보기 순서를 정답이 맨 앞이 되게 두어 키 2가 늘 오답이 되게 한다(데이터의 정답 위치와 상관없음)
  const ans = require("../tools/lib.js").loadData().find(a => a.id === "s1_tax").questions.find(q => q.id === "s1_tax_001").answer;
  const order = [ans].concat([0, 1, 2, 3].filter(x => x !== ans));
  const sess = JSON.stringify({mode:"area", title:"세제 및 절세전략", i:0, ans:{}, startedAt:1, items:[{qid:"s1_tax_001", order}, {qid:"s1_tax_002", order:[0,1,2,3]}]});
  const app = b({"tuunsa-session": sess});
  let v = app.view();
  assert.ok(v.includes('class="kpi"') && text(v).includes("연속 학습일") && text(v).includes("아직 기록 없음"));
  assert.ok(/data-area="s1_tax"(?:(?!<\/button>)[^])*class="badge b-next">이어서/.test(v), "풀던 영역은 이어서");
  assert.ok(/data-area="s1_product"(?:(?!<\/button>)[^])*class="badge b-no">미시작/.test(v), "안 푼 영역은 미시작");
  app.els.resume.onclick(); app.key("2");   // s1_tax_001 오답
  v = app.view();
  assert.ok(/class="badges"><span class="tag">세제 및 절세전략<\/span>[^]*?class="badge b-next">이어서/.test(v), "풀던 영역 안에서는 첫 화면과 같은 이어서 배지");
  const days = JSON.parse(app.store["tuunsa-days"]), k = Object.keys(days)[0];
  assert.deepStrictEqual([days[k].n, days[k].c, days[k].u, days[k].a.s1_tax], [1, 0, 1, [1, 0]]);
  app.key("Enter"); app.key("p");   // 패스도 한 문항으로 센다
  assert.strictEqual(JSON.parse(app.store["tuunsa-days"])[k].n, 2);
  app.els.unpass.onclick();   // 패스 취소는 뺀다
  assert.strictEqual(JSON.parse(app.store["tuunsa-days"])[k].n, 1);
  app.els.homeBtn.onclick();
  v = app.view();
  assert.ok(text(v).includes("오늘 1문항 풀이") && /연속 학습일[^]*?<b>1<\/b>/.test(v));
});
test("풀던 세션이 없으면 가장 최근에 푼 영역을 이어서 푼다(안 푼 문제부터)", () => {
  const {boot: b} = require("./harness.js");
  const app = b({"tuunsa-stats": JSON.stringify({s3_bond_001:{c:1, w:0, last:1, t:Date.now()}}), "tuunsa-opts": JSON.stringify({shuffleQ:false})});
  assert.ok(app.view().includes('id="cont"') && /data-area="s3_bond"(?:(?!<\/button>)[^])*b-next/.test(app.view()));
  app.els.cont.onclick();
  const s = JSON.parse(app.store["tuunsa-session"]);
  assert.strictEqual(s.mode, "area");
  assert.ok(s.items[0].qid !== "s3_bond_001" && s.items[s.items.length - 1].qid === "s3_bond_001", "푼 문제는 뒤로");
});
test("문제 화면 배지: 영역 세션이 아니면 상태가 바뀌는 순간을 표시(미시작에서 진행)", () => {
  const {boot: b} = require("./harness.js");
  const sess = JSON.stringify({mode:"wrong", title:"오답노트", i:0, ans:{}, startedAt:1, items:[{qid:"s1_tax_001", order:[0,1,2,3]}]});
  const app = b({"tuunsa-session": sess});
  app.els.resume.onclick(); app.key("2");
  assert.ok(/class="badge b-on changed">진행/.test(app.view()));
});
test("지표 띠: 어제 대비 변화량(정답률 %p, 연속 학습일, 남은 문항)", () => {
  const {boot: b} = require("./harness.js");
  const k = d => { const x = new Date(); x.setHours(12); x.setDate(x.getDate() - d); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`; };
  const days = {[k(1)]: {n:10, c:5, u:10, a:{}}, [k(0)]: {n:10, c:7, u:4, a:{}}};
  const v = b({"tuunsa-days": JSON.stringify(days), "tuunsa-stats": JSON.stringify({s1_tax_001:{c:1, w:0, last:1, t:Date.now()}})}).view();
  assert.ok(v.includes('class="delta better" title="어제 대비">▲20%p'), "정답률 50%에서 70%");
  assert.ok(v.includes('class="delta better" title="어제 대비">▲1<'), "오늘 풀어 연속 학습일 +1");
  assert.ok(v.includes('class="delta better" title="어제 대비">▼4<'), "남은 문항 4 줄어듦");
  const none = b({}).view();
  assert.ok(none.includes('class="delta zero"'), "기록이 없으면 흐린 표시");
});
test("다른 탭이 손상된 날짜별 기록을 쓰면 무시하고 연속 학습일을 지킨다, 키를 지우면(기록 지우기) 비운다", () => {
  const {boot: b} = require("./harness.js");
  const d = new Date(); d.setHours(12);
  const today = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const app = b({"tuunsa-days": JSON.stringify({[today]: {n:3, c:2, u:3, a:{}}})});
  const streak = () => /연속 학습일[^]*?<b>(\d+)<\/b>/.exec(app.view())[1];
  assert.strictEqual(streak(), "1");
  ["{깨진 JSON", "[]", "{}", JSON.stringify({"<b>x</b>": {n:1, c:1, u:1}}), "null"].forEach(v => {
    app.emit("storage", {key:"tuunsa-days", newValue:v});
    assert.strictEqual(streak(), "1", "손상 값 무시: " + v);
  });
  app.emit("storage", {key:"tuunsa-days", newValue:null});
  assert.strictEqual(streak(), "0", "키 삭제는 기록 지우기");
});

// 문제은행 데이터 버전이 바뀌면 학습 기록만 한 번 비우고 설정은 남긴다(QA 3차 M1, 오너 결정)
const NOTE = "문제은행이 새로 바뀌어 지난 학습 기록을 초기화했습니다";
const oldStore = ver => Object.assign(ver ? {"tuunsa-data-ver": JSON.stringify(ver)} : {}, {
  "tuunsa-stats": JSON.stringify({s1_tax_001:{c:0, w:1, last:0, t:1}, s1_tax_ox001:{c:1, w:0, last:1, t:2}}),
  "tuunsa-session": JSON.stringify({mode:"area", title:"세제", i:1, ans:{0:1}, startedAt:1, items:[{qid:"s1_tax_001", order:[0,1,2,3]}, {qid:"s1_tax_002", order:[0,1,2,3]}]}),
  "tuunsa-mock": JSON.stringify({runs:2, seen:{s1_tax_001:1}}),
  "tuunsa-days": JSON.stringify({"2026-11-30": {n:3, c:2, u:3, a:{}}}),
  "tuunsa-opts": JSON.stringify({shuffleQ:false, oxN:10}), "tuunsa-theme": JSON.stringify("dark"), "tuunsa-work": "false"});
const REC = ["tuunsa-stats", "tuunsa-session", "tuunsa-mock", "tuunsa-days"];
test("데이터 버전이 다르거나 없으면 학습 기록(문제별·OX·세션·모의고사·날짜별)을 비우고 설정은 남긴다", () => {
  const {boot: b, DATA_VER} = require("./harness.js");
  [null, "2026-11-r1"].forEach(ver => {
    const store = oldStore(ver), app = b(store, {noVer: true});
    REC.forEach(k => assert.ok(!(k in store), `${ver}: ${k} 삭제`));
    assert.deepStrictEqual([store["tuunsa-opts"], store["tuunsa-theme"], store["tuunsa-work"]], [JSON.stringify({shuffleQ:false, oxN:10}), JSON.stringify("dark"), "false"], "설정 유지");
    assert.strictEqual(store["tuunsa-data-ver"], JSON.stringify(DATA_VER));
    const v = app.view();
    assert.ok(text(v).includes(NOTE) && v.includes('id="resetNoteOk"'), "안내 표시");
    assert.ok(!v.includes('id="resume"') && !v.includes('id="wrong"'), "이어 풀기·오답노트 없음");
  });
});
test("같은 데이터 버전이면 기록을 그대로 두고 안내도 없다", () => {
  const {boot: b, DATA_VER} = require("./harness.js");
  const store = oldStore(DATA_VER), before = JSON.stringify(REC.map(k => store[k]));
  const v = b(store).view();
  assert.strictEqual(JSON.stringify(REC.map(k => store[k])), before);
  assert.ok(v.includes('id="resume"') && !text(v).includes(NOTE));
});
test("초기화 안내는 한 번: 확인을 누르면 사라지고 다시 열어도 안 뜨며, 그 뒤 기록은 지우지 않는다", () => {
  const {boot: b} = require("./harness.js");
  const store = oldStore("2026-11-r1");
  const app = b(store, {noVer: true});
  app.els.resetNoteOk.onclick();
  assert.ok(!text(app.view()).includes(NOTE) && !("tuunsa-reset-note" in store));
  store["tuunsa-stats"] = JSON.stringify({s1_tax_001:{c:1, w:0, last:1, t:3}});   // 새 버전에서 푼 기록
  const again = b(store).view();
  assert.ok(!text(again).includes(NOTE));
  assert.ok(JSON.parse(store["tuunsa-stats"]).s1_tax_001, "새 버전 기록은 남음");
});
test("기록이 없던 첫 방문은 버전만 저장하고 안내를 띄우지 않는다, 업무모드 안내는 중립 낱말", () => {
  const {boot: b, DATA_VER} = require("./harness.js");
  const store = {};
  assert.ok(!text(b(store, {noVer: true}).view()).includes(NOTE));
  assert.strictEqual(store["tuunsa-data-ver"], JSON.stringify(DATA_VER));
  assert.ok(!("tuunsa-reset-note" in store));
  const w = Object.assign(oldStore("2026-11-r1"), {"tuunsa-work": "true"});
  const t = text(b(w, {noVer: true}).view());
  assert.ok(t.includes("자료가 새로 바뀌어 지난 기록을 초기화했습니다"));
  assert.deepStrictEqual(t.match(BANNED) || [], []);
});
