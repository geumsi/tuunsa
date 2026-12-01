// 데이터 검사(tools/check-data.js): 문제 id 규칙
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const {checkIds} = require("../tools/check-data.js");
const {loadData} = require("../tools/lib.js");
const {build} = require("../tools/build-pages.js");

const A = qs => [{id:"s1_tax", subject:1, title:"세제", questions:qs}];
const mc = id => ({id, type:"mc"}), ox = id => ({id, type:"ox"});

test("허용 형식: _3자리, _c2자리, _ox3자리", () => {
  assert.deepStrictEqual(checkIds(A([mc("s1_tax_001"), mc("s1_tax_c01"), ox("s1_tax_ox001")])), []);
  ["s1_tax_01", "s1_tax_0001", "s1_tax_c1", "s1_tax_ox01", "s1_bond_001", "s1_tax_x001", "s1_tax_OX001"].forEach(id =>
    assert.strictEqual(checkIds(A([mc(id)])).length, 1, id));
});
test("type ox면 _ox, mc면 _ox가 아니어야 한다", () => {
  assert.match(checkIds(A([ox("s1_tax_001")]))[0], /OX 문제는/);
  assert.match(checkIds(A([ox("s1_tax_c01")]))[0], /OX 문제는/);
  assert.match(checkIds(A([mc("s1_tax_ox001")]))[0], /4지선다/);
  assert.match(checkIds(A([{id:"s1_tax_001", type:"tf"}]))[0], /type/);
});
test("id 중복과 id 없음", () => {
  assert.match(checkIds(A([mc("s1_tax_001"), mc("s1_tax_001")]))[0], /중복/);
  assert.match(checkIds(A([{type:"mc"}]))[0], /id가 없는/);
});
test("실제 데이터는 규칙을 지킨다", () => {
  assert.deepStrictEqual(checkIds(loadData()), []);
});
test("OX 문제 정적 페이지 경로는 영역 폴더 아래 id 뒷부분(q/s1_tax/ox001.html)", () => {
  const q = {id:"s1_tax_ox001", type:"ox", q:"주권 대물변제에는 증권거래세가 붙는다.", answer:true, explain:"유상양도다."};
  const files = build([{id:"s1_tax", subject:1, title:"세제", examCount:7, questions:[q]}], {SITE_URL:"https://example.com/"}, {base:"q/", hideAnswer:false}, {});
  assert.ok("s1_tax/ox001.html" in files);
  assert.ok(files["s1_tax/ox001.html"].includes('href="../../#q=s1_tax_ox001"'));
});

// 필드 규격 검사(checkQuestion)와 파일 단위 실행(run, CLI 종료 코드)
const {checkQuestion, run} = require("../tools/check-data.js");
const {spawnSync} = require("child_process");
const path = require("path");
const FX = path.join(__dirname, "fixtures", "check-data");
const okMc = {id:"s1_tax_001", type:"mc", q:"문제", choices:["가", "나", "다", "라"], answer:2, explain:"해설"};
const okOx = {id:"s1_tax_ox001", type:"ox", q:"문장", answer:false, explain:"해설"};
const errs = (q, figs) => checkQuestion(q, figs).errors;
const one = (q, re) => { const e = errs(q, new Set(["g1"])); assert.strictEqual(e.length, 1, e.join(" / ")); assert.match(e[0], re); };

test("check: 규격을 지킨 mc·ox는 오류 없음", () => {
  assert.deepStrictEqual(errs(okMc), []);
  assert.deepStrictEqual(errs(okOx), []);
  assert.deepStrictEqual(errs(Object.assign({}, okMc, {choiceNotes:[{}, {}, {}, {}], memo:["a"], concept:"c", vars:{a:"b"}, fig:["g1"]}), new Set(["g1"])), []);
});
test("check mc: 보기 4개 문자열, 정답 0~3, choiceNotes 4개", () => {
  one(Object.assign({}, okMc, {choices:["가", "나", "다"]}), /choices/);
  one(Object.assign({}, okMc, {choices:["가", "나", "다", 4]}), /choices/);
  one(Object.assign({}, okMc, {answer:4}), /0~3/);
  one(Object.assign({}, okMc, {answer:true}), /0~3/);
  one(Object.assign({}, okMc, {choiceNotes:[{}, {}, {}]}), /choiceNotes/);
});
test("check ox: 정답 boolean, choices·choiceNotes 없음", () => {
  one(Object.assign({}, okOx, {answer:1}), /true 또는 false/);
  one(Object.assign({}, okOx, {choices:["O", "X"]}), /choices/);
  one(Object.assign({}, okOx, {choiceNotes:[]}), /choiceNotes/);
});
test("check 공통: q·explain, concept·vars·memo·fig 형식", () => {
  one(Object.assign({}, okOx, {q:" "}), /문제 글/);
  one(Object.assign({}, okOx, {explain:""}), /해설/);
  one(Object.assign({}, okOx, {concept:["a"]}), /concept/);
  one(Object.assign({}, okOx, {vars:["a"]}), /vars/);
  one(Object.assign({}, okOx, {memo:"a"}), /memo/);
  one(Object.assign({}, okOx, {fig:["없는그림"]}), /없는그림.*figures/);
});
test("check: em dash와 보기 번호 참조는 오류, 횟수를 세는 '4번의'는 통과", () => {
  one(Object.assign({}, okOx, {practice:"앞 — 뒤"}), /practice에 em dash/);
  one(Object.assign({}, okMc, {choices:["① 가", "나", "다", "라"]}), /choices\[0\]에 보기 번호 참조/);
  one(Object.assign({}, okMc, {choiceNotes:[{theory:"2번 보기와 같다"}, {}, {}, {}]}), /choiceNotes\[0\]\.theory/);
  one(Object.assign({}, okMc, {choices:["가", "나", "다", "3번과 같음"]}), /번호 참조/);
  assert.deepStrictEqual(errs(Object.assign({}, okMc, {choices:["최소 4번의 등락", "4번 이상", "다", "라"]})), []);
});
test("check 경고: 공식 줄이 있는데 vars가 없으면 경고(오류 아님), 'A → B' 암기 줄은 공식으로 보지 않음", () => {
  const w = checkQuestion(Object.assign({}, okOx, {explain:"해설\n· P = C × r"}));
  assert.deepStrictEqual(w.errors, []);
  assert.match(w.warnings[0], /s1_tax_ox001: 공식 줄이 있는데 vars 없음\(explain\)/);
  assert.deepStrictEqual(checkQuestion(Object.assign({}, okOx, {explain:"P = C × r", vars:{P:"가격"}})).warnings, []);
  assert.deepStrictEqual(checkQuestion(Object.assign({}, okOx, {memo:["국세 간접세 → 증권거래세"]})).warnings, []);
  assert.strictEqual(checkQuestion(Object.assign({}, okOx, {concept:"$ 이자 → 원금 × 금리"})).warnings.length, 1, "$ 공식 줄의 →는 공식");
});
test("run: 픽스처 good(영역·계산·그림) 통과, bad는 오류와 경고", () => {
  const g = run([path.join(FX, "good", "s1_tax.js"), path.join(FX, "good", "calc.js")], path.join(FX, "good"));
  assert.deepStrictEqual([g.errors, g.warnings, g.count], [[], [], 3]);
  const b = run([path.join(FX, "bad", "s1_tax.js")], path.join(FX, "good"));
  assert.strictEqual(b.errors.length, 3, b.errors.join("\n"));
  assert.ok(b.errors.some(e => /choices/.test(e)) && b.errors.some(e => /em dash/.test(e)) && b.errors.some(e => /번호 참조/.test(e)));
  assert.match(b.warnings[0], /s1_tax_001: 공식 줄/);
  assert.match(run([path.join(FX, "nope.js")]).errors[0], /파일 없음/);
});
test("CLI 종료 코드: 통과 0, 실패 1, 실제 data 전체는 오류 0", () => {
  const cli = path.join(__dirname, "..", "tools", "check-data.js");
  const bad = spawnSync(process.execPath, [cli, path.join(FX, "bad", "s1_tax.js")], {encoding:"utf8"});
  assert.strictEqual(bad.status, 1, bad.stdout);
  assert.match(bad.stdout, /오류 3건/);
  const all = spawnSync(process.execPath, [cli], {encoding:"utf8"});
  assert.strictEqual(all.status, 0, all.stdout.split("\n").filter(l => l.startsWith("오류")).join("\n"));
});
