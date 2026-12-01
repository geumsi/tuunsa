// OX 퀴즈 탭: 영역 선택, 세션 길이, 키보드(O·X·ㅐ·ㅌ), 패스, 연속 정답, 결과, 오답노트 공유, 4지선다 흐름에서 OX 제외
// 가짜 OX 문항은 tests/fixtures/ox-data.js에만 있다(data/ 파일은 고치지 않음). 픽스처는 실제 OX를 빼고 가짜만 넣는다.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const {boot, text} = require("./harness.js");
const V = require("../state.js");
const {loadData} = require("../tools/lib.js");

const OX = fs.readFileSync(path.join(__dirname, "fixtures", "ox-data.js"), "utf8");
const bootOx = (store, opt) => boot(store || {}, Object.assign({beforeApp: OX}, opt || {}));
const sess = app => JSON.parse(app.store["tuunsa-session"] || "null");
// 픽스처 규칙: s1_tax_ox 홀수 번호는 O, 짝수는 X, s3_bond_ox001은 X
const ansOf = id => id === "s3_bond_ox001" ? false : Number(id.slice(-3)) % 2 === 1;
const cur = app => { const s = sess(app); return s.items[s.i].qid; };
// 현재 문항을 맞히거나(true) 틀리게(false) 키보드로 답한다
const reply = (app, right, keys) => { const a = ansOf(cur(app)) === right; app.key(a ? (keys || "o") : (keys ? keys.replace("o", "x") : "x")); };

test("OX 탭: 영역별 OX 개수, 0개 영역은 비활성, 홈 링크에 OX 개수", () => {
  const app = bootOx({}, {hash:"#ox"});
  const v = app.view();
  assert.ok(text(v).includes("OX 퀴즈") && text(v).includes("전체 섞어 풀기 · OX 26문항"));
  assert.ok(/data-oxarea="s1_tax"[^>]*>\s*<span class="t">세제 및 절세전략<\/span>/.test(v) && text(v).includes("세제 및 절세전략 푼 문제 0/25 정답률 -"));
  assert.ok(/data-oxarea="s1_tax"(?:(?!<\/button>)[^])*class="spark none"/.test(v), "OX를 안 풀었으면 추세선은 점선");
  assert.ok(/class="area off" data-oxarea="s1_product"[^>]*disabled/.test(v), "OX 0개 영역은 비활성");
  assert.ok(!v.includes('class="ad"'), "OX 선택 화면에는 광고 없음");
  app.go("");
  assert.ok(app.view().includes('<a class="chip" href="#ox">OX 퀴즈 26문항</a>'), "첫 방문 소개 카드에는 칩");
  const seen = bootOx({"tuunsa-stats": JSON.stringify({s1_tax_001:{c:1, w:0, last:1, t:1}})}).view();
  assert.ok(/<a class="linkcard" href="#ox"><b>OX 퀴즈<\/b><span>O·X 문항 26개/.test(seen), "기록이 있으면 바로 가기 목록");
});
// OX 문항을 모두 뺀 상태: 실제 data의 OX 수와 상관없이 빈 탭을 확인한다
const NO_OX = `Object.keys(window.QUIZ_DATA).forEach(a => { const d = window.QUIZ_DATA[a]; d.questions = d.questions.filter(q => q.type !== "ox"); });`;
test("OX 0개: OX 탭이 비어 있어도 열리고 전체 버튼은 비활성", () => {
  const app = boot({}, {hash:"#ox", beforeApp: NO_OX});
  assert.ok(/id="oxAll" disabled/.test(app.view()) && text(app.view()).includes("OX 문항을 준비하고 있습니다"));
  assert.ok(!/class="area" data-oxarea=/.test(app.view()), "모든 영역 비활성");
  app.els.oxAll.onclick();
  assert.strictEqual(sess(app), null);
});
test("실제 data: OX가 있는 영역은 탭에서 활성이고 개수가 맞으며, 없는 영역은 비활성", () => {
  const areas = loadData(), oxN = a => a.questions.filter(q => q.type === "ox").length;
  const sum = areas.reduce((k, a) => k + oxN(a), 0);
  const v = boot({}, {hash:"#ox"}).view(), t = text(v);
  areas.forEach(a => {
    const n = oxN(a);
    if(n){
      assert.ok(new RegExp(`class="area" data-oxarea="${a.id}" >`).test(v), a.id + " 활성");
      assert.ok(t.includes(`${a.title} 푼 문제 0/${n}`), `${a.id} OX ${n}개`);
    } else assert.ok(new RegExp(`class="area off" data-oxarea="${a.id}" disabled`).test(v), a.id + " 비활성");
  });
  if(sum) assert.ok(t.includes(`전체 섞어 풀기 · OX ${sum}문항`) && !/id="oxAll" disabled/.test(v));
  else assert.ok(/id="oxAll" disabled/.test(v));
});
test("전체 섞어 풀기: 기본 20문항, 옵션 10·전체, OX만, mode ox", () => {
  let app = bootOx({}, {hash:"#ox"});
  app.els.oxAll.onclick();
  let s = sess(app);
  assert.strictEqual(s.mode, "ox");
  assert.strictEqual(s.items.length, 20);
  assert.ok(s.items.every(it => /_ox\d{3}$/.test(it.qid) && it.order === null));
  app = bootOx({}, {hash:"#ox"});
  app.els.oxN10.onchange(); app.els.oxAll.onclick();
  assert.strictEqual(sess(app).items.length, 10);
  assert.strictEqual(JSON.parse(app.store["tuunsa-opts"]).oxN, 10);
  app = bootOx({"tuunsa-opts": JSON.stringify({oxN:0})}, {hash:"#ox"});
  app.els.oxAll.onclick();
  assert.strictEqual(sess(app).items.length, 26);
});
test("안 푼 OX부터 뽑는다", () => {
  const st = {};
  for(let i = 1; i <= 20; i++) st["s1_tax_ox" + String(i).padStart(3, "0")] = {c:1, w:0, last:1, t:1};
  const app = bootOx({"tuunsa-stats": JSON.stringify(st), "tuunsa-opts": JSON.stringify({oxN:10})}, {hash:"#ox"});
  app.els.oxAll.onclick();
  const ids = sess(app).items.map(it => it.qid);
  ["s1_tax_ox021", "s1_tax_ox022", "s1_tax_ox023", "s1_tax_ox024", "s1_tax_ox025", "s3_bond_ox001"].forEach(id => assert.ok(ids.includes(id), id));
});
test("키보드: o·ㅐ·KeyO는 O, x·ㅌ·KeyX는 X, Enter·Space로 다음, 기록은 문제 id 기준", () => {
  const app = bootOx({}, {hash:"#ox"});
  app.els.oxAll.onclick();
  const keys = [["o", ""], ["ㅐ", ""], ["Process", "KeyO"], ["x", ""], ["ㅌ", ""], ["Process", "KeyX"]];
  keys.forEach(([k, code], n) => {
    const id = cur(app), want = n < 3;
    assert.ok(app.view().includes('class="oxbtn') && app.view().includes("키보드: O·X로 답하고"));
    app.key(k, code);
    assert.strictEqual(sess(app).ans[n], want, `${k} ${code}`);
    const ok = want === ansOf(id), st = app.stats()[id];
    assert.deepStrictEqual([st.c, st.w, st.last], ok ? [1, 0, 1] : [0, 1, 0]);
    app.key(n % 2 ? " " : "Enter");
    assert.strictEqual(sess(app).i, n + 1, "다음 문항으로");
  });
});
test("연속 정답 수: 맞히면 늘고 틀리면 0", () => {
  const app = bootOx({}, {hash:"#ox"});
  app.els.oxAll.onclick();
  assert.ok(app.view().includes("연속 정답 0"));
  reply(app, true); assert.ok(app.view().includes('class="streak on" aria-live="polite">연속 정답 1'));
  app.key("Enter"); assert.ok(app.view().includes("연속 정답 1"), "다음 문항(답하기 전)에도 유지");
  reply(app, true); assert.ok(app.view().includes("연속 정답 2"));
  app.key("Enter"); reply(app, false);
  assert.ok(app.view().includes('class="streak" aria-live="polite">연속 정답 0'));
});
test("패스: 기존 패스 규칙(틀린 것으로 기록, p+1), 해설 바로 표시, 패스 취소", () => {
  const app = bootOx({}, {hash:"#ox"});
  app.els.oxAll.onclick();
  const id = cur(app);
  app.key("p");
  assert.ok(app.view().includes('class="explain"') && app.view().includes("<h3>해설</h3>"));
  assert.deepStrictEqual([app.stats()[id].w, app.stats()[id].p, app.stats()[id].lk], [1, 1, "p"]);
  app.els.unpass.onclick();
  assert.strictEqual(app.stats()[id], undefined);
  app.key("ㅔ", "KeyP");
  assert.strictEqual(app.stats()[id].p, 1);
});
test("해설은 기존 render.js 그대로(개념·공식 vars 범례·암기·실무)", () => {
  const app = bootOx({"tuunsa-opts": JSON.stringify({oxN:0})}, {hash:"#ox"});
  app.els.oxAll.onclick();
  while(cur(app) !== "s3_bond_ox001"){ app.key("p"); app.key("Enter"); }
  app.key("o");
  const v = app.view();
  assert.ok(v.includes('class="concept"') && v.includes("정답 X"));
  const s = sess(app);
  app.key("Enter");
  // 다른 문항: 암기·실무 칸
  if(sess(app).i < s.items.length){ app.key("o"); assert.ok(app.view().includes('class="memo"') && app.view().includes("실무에서는")); }
});
test("세션 끝 결과: 정답·오답·패스 수, 최고 연속 정답, 틀린 문제 목록, OX 퀴즈로 돌아가기", () => {
  const app = bootOx({"tuunsa-opts": JSON.stringify({oxN:10})}, {hash:"#ox"});
  app.els.oxAll.onclick();
  // 맞음 3, 틀림 2, 패스 1, 맞음 4
  const plan = ["r", "r", "r", "w", "w", "p", "r", "r", "r", "r"];
  plan.forEach(p => { if(p === "p") app.key("p"); else reply(app, p === "r"); app.key("Enter"); });
  const v = text(app.view());
  assert.ok(v.includes("정답 7 · 오답 2 · 패스 1 · 최고 연속 정답 4"), v.slice(0, 300));
  assert.ok(v.includes("틀린 3문제 다시 풀기") && v.includes("틀린 문제 해설"));
  assert.strictEqual((app.view().match(/class="card witem"/g) || []).length, 3);
  assert.ok(app.view().includes('id="home">OX 퀴즈로'));
  app.els.retry.onclick();
  assert.deepStrictEqual([sess(app).mode, sess(app).items.length], ["ox", 3]);
  app.els.home && app.go("#ox");
});
test("오답노트 공유: 틀린 OX가 오답노트에 들어가고 OX 화면 형식으로 나온다", () => {
  const st = {s1_tax_001:{c:0, w:1, last:0, t:1}, s1_tax_ox001:{c:0, w:1, last:0, t:2}};
  const app = bootOx({"tuunsa-stats": JSON.stringify(st), "tuunsa-opts": JSON.stringify({shuffleQ:false})});
  assert.ok(text(app.view()).includes("오답노트 2문제 다시 풀기"));
  app.els.wrong.onclick();
  const s = sess(app);
  assert.deepStrictEqual([s.mode, s.items.map(it => it.qid).sort()], ["wrong", ["s1_tax_001", "s1_tax_ox001"]]);
  const oxAt = s.items.findIndex(it => it.qid === "s1_tax_ox001");
  if(oxAt === 1){ app.key("1"); app.key("Enter"); }
  assert.ok(app.view().includes('class="oxbtn') && !app.view().includes('class="choice'), "OX 문항은 O·X 버튼");
});
test("4지선다 흐름에서 OX 제외: 모의고사, 계산, #q=4지선다 문제", () => {
  let app = bootOx({});
  app.els.mock.onclick();
  let s = sess(app);
  assert.strictEqual(s.items.length, 100);
  assert.ok(s.items.every(it => !/_ox/.test(it.qid)), "모의고사에 OX 없음");
  app = bootOx({}); app.els.calc.onclick();
  assert.ok(sess(app).items.every(it => !/_ox/.test(it.qid)));
  app = bootOx({}, {hash:"#q=s1_tax_001"});
  s = sess(app);
  assert.strictEqual(s.mode, "area");
  assert.ok(s.items.every(it => !/_ox/.test(it.qid)), "영역별 문제 풀기에 OX 없음");
});
test("#q=OX 문제(정적 페이지 링크)는 그 영역 OX 퀴즈로 이어진다", () => {
  const app = bootOx({}, {hash:"#q=s1_tax_ox007"});
  const s = sess(app);
  assert.deepStrictEqual([s.mode, s.items[0].qid, s.items.length], ["ox", "s1_tax_ox007", 20]);
  assert.ok(s.items.every(it => /^s1_tax_ox/.test(it.qid)));
});
test("영역 문항 수는 OX를 빼고 센다(OX는 OX 탭에서 따로 표기)", () => {
  const plain = boot({}).view(), withOx = bootOx({"tuunsa-stats": JSON.stringify({s1_tax_001:{c:1, w:0, last:1, t:1}})}).view();
  // 영역 한 줄의 "푼 수/전체 수"에서 전체 수
  const total = v => /data-area="s1_tax"[^]*?<span class="p">[^]*?(\d+)\/(\d+)<\/span>/.exec(v).slice(1).map(Number);
  assert.deepStrictEqual(total(withOx), [1, total(plain)[1]], "OX 25개를 더하지 않는다");
  assert.ok(text(bootOx({}, {hash:"#ox"}).view()).includes("세제 및 절세전략 푼 문제 0/25"), "OX 수는 OX 탭에");
  // 첫 방문 소개 문구도 4지선다 수
  assert.ok(text(bootOx({}).view()).includes(`문제 ${/문제 (\d+)개, 보기마다/.exec(text(plain))[1]}개, 보기마다`));
});
test("오답 분석: OX 문제도 포함하고 OX 표시", () => {
  const st = {s1_tax_001:{c:0, w:1, last:0, t:1}, s1_tax_ox002:{c:0, w:2, last:0, t:2}};
  const v = bootOx({"tuunsa-stats": JSON.stringify(st)}, {hash:"#review"}).view();
  assert.ok(/<span class="tag oxtag">OX<\/span>\s*<span class="rq">테스트 OX 문장 002/.test(v));
  assert.strictEqual((v.match(/class="tag oxtag"/g) || []).length, 1);
});
test("업무모드 OX 탭: 시험 낱말 없음", () => {
  const v = bootOx({"tuunsa-work":"true"}, {hash:"#ox"}).view();
  assert.deepStrictEqual(text(v).match(/투운사|모의고사|시험|합격|과락|오답|정답|문제|과목|자격/g) || [], []);
});
test("state.js: mode ox 세션과 oxN 옵션 검증", () => {
  const has = id => /^s1_tax_(ox)?\d{3}$/.test(id), isMc = id => !/_ox/.test(id);
  const s = V.session({mode:"ox", title:"OX", i:0, ans:{0:true}, items:[{qid:"s1_tax_ox001", order:null}]}, has, isMc);
  assert.ok(s && s.mode === "ox" && s.ans[0] === true);
  assert.strictEqual(V.session({mode:"ox", title:"OX", i:0, ans:{0:1}, items:[{qid:"s1_tax_ox001", order:null}]}, has, isMc), null);
  assert.strictEqual(V.opts({oxN:10}).oxN, 10);
  assert.strictEqual(V.opts({oxN:0}).oxN, 0);
  assert.strictEqual(V.opts({oxN:15}).oxN, undefined);
  assert.strictEqual(V.opts({oxN:"20"}).oxN, undefined);
});
test("찍어서 맞음을 마우스로 켠 뒤 Space는 다음 문제로만(체크를 풀지 않음), 키보드로 켠 경우는 포커스 유지", () => {
  const app = bootOx({}, {hash:"#ox"});
  app.els.oxAll.onclick();
  const id = cur(app);
  reply(app, true);
  let blurred = 0;
  app.els.guess.blur = () => { blurred++; };
  app.els.guessLabel.onpointerdown();
  app.els.guess.onchange({target:{checked:true}});
  assert.strictEqual(blurred, 1, "마우스·터치로 바꾸면 포커스를 푼다");
  app.key(" ");
  assert.strictEqual(sess(app).i, 1, "Space로 다음 문제");
  assert.strictEqual(app.stats()[id].lk, "g", "오답노트에 넣은 상태 유지");
  reply(app, true);
  app.els.guess.blur = () => { blurred++; };
  app.els.guess.onchange({target:{checked:true}});
  assert.strictEqual(blurred, 1, "키보드로 바꾸면 포커스를 그대로 둔다(Space로 다시 켜고 끌 수 있음)");
});
