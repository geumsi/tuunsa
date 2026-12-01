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
