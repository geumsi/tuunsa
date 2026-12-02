// 원문 대조(tools/overlap.js): 15자 이상 같은 구간 검출, 공백·구두점 무시, 용어집·그림 제목·법령 표기 제외, 종료 코드
// 원문은 저장소 밖에 있으므로 tests/fixtures/overlap 의 작은 샘플로 확인한다.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const {spawnSync} = require("child_process");
const {run, findIn, indexSources, makeMasker, normalize, fieldsOf} = require("../tools/overlap.js");

const FX = path.join(__dirname, "fixtures", "overlap");
const CLI = path.join(__dirname, "..", "tools", "overlap.js");

test("검출: 해설·보기별 해설 칸·계산기 키 순서에서 원문과 15자 이상 같은 구간(공백·구두점 무시, 하위 폴더 포함)", () => {
  const r = run(path.join(FX, "src"), path.join(FX, "data"));
  const rows = r.hits.map(h => `${h.id}|${h.field}|${h.file}`);
  assert.deepStrictEqual(rows, [
    "s1_tax_001|explain|교안A.txt",
    "s1_tax_001|choiceNotes[1].theory|" + path.join("sub", "문제집B.txt"),
    "s1_tax_c01|calc.steps[0]|" + path.join("sub", "문제집B.txt")
  ]);
  assert.strictEqual(r.hits[0].text, "증권거래세는, 주권을 유상으로 양도할 때 그 양도가액에 대하여 부과하는 국세", "이어진 구간은 한 건, 데이터 쪽 원래 글로 보여 준다");
});
test("14자 겹침은 잡지 않는다", () => {
  assert.strictEqual(normalize("짧은 겹침은 열네 글자 예시문장들").t.length, 14);
  const r = run(path.join(FX, "src"), path.join(FX, "data"));
  assert.ok(!r.hits.some(h => h.field === "q"));
});
test("제외: 용어집 full·ko, 그림 제목, 법령 표기. 제외 목록이 없으면 같은 글이 잡힌다", () => {
  const src = require("fs").readFileSync(path.join(FX, "src", "교안A.txt"), "utf8");
  const set = indexSources([src]);
  const texts = ["Value at Risk의 줄임말로 최대예상손실을", "채권가격과 수익률의 볼록한 관계 그림", "자본시장법 제9조 제5항에 따른 전문투자자"];
  const none = makeMasker([]), noLawHit = t => findIn(t, set, none, ["a"]).length;
  assert.deepStrictEqual(texts.slice(0, 2).map(noLawHit), [1, 1], "제외 목록이 없으면 검출");
  const full = makeMasker(["Value at Risk", "최대예상손실", "채권가격과 수익률의 볼록한 관계 그림"]);
  assert.deepStrictEqual(texts.map(t => findIn(t, set, full, ["a"]).length), [0, 0, 0]);
  const r = run(path.join(FX, "src"), path.join(FX, "data"));
  assert.ok(!r.hits.some(h => h.id === "s1_tax_ox001"), "픽스처 data의 용어집·그림 파일로 제외");
});
test("법령 표기 제외는 조문 부분만 끊는다(법령명 뒤 긴 문장은 그대로 검사)", () => {
  const set = indexSources(["자본시장법 제9조에 따라 투자자는 설명서를 반드시 교부받아야 하며 확인서에 서명한다"]);
  const m = makeMasker([]);
  assert.strictEqual(findIn("자본시장법 제9조 투자자는 설명서를 반드시 교부받아야 하며", set, m, ["a"]).length, 1);
  assert.strictEqual(findIn("자본시장법 제9조에 따라 투자자는", set, m, ["a"]).length, 0);
});
test("검사 필드: q, choices, explain, memo, practice, concept, choiceNotes 칸, calc 칸, case", () => {
  const f = fieldsOf({id:"x", q:"q", choices:["a", "b"], explain:"e", memo:["m"], practice:"p", concept:"c", vars:{x:"변수"}, ref:"단원",
    choiceNotes:[{term:"t", theory:"h", practice:""}], calc:{formula:"f", steps:["s"], sci:"k", tip:"i"}, case:{type:"real", title:"ct", text:"cx", src:"https://x"}}).map(x => x[0]);
  assert.deepStrictEqual(f, ["q", "choices[0]", "choices[1]", "explain", "memo[0]", "practice", "concept",
    "choiceNotes[0].term", "choiceNotes[0].theory", "choiceNotes[0].practice", "calc.formula", "calc.steps[0]", "calc.sci", "calc.tip", "case.title", "case.text"]);
});
test("CLI: 겹침이 있으면 종료 코드 1과 '문제id, 필드, 원문파일, 겹친 글자', 없으면 0", () => {
  const bad = spawnSync(process.execPath, [CLI, path.join(FX, "src"), path.join(FX, "data")], {encoding:"utf8"});
  assert.strictEqual(bad.status, 1);
  assert.ok(bad.stdout.includes('s1_tax_001, explain, 교안A.txt, "증권거래세는,'));
  assert.match(bad.stdout, /겹침 3건/);
  const ok = spawnSync(process.execPath, [CLI, path.join(FX, "src-clean"), path.join(FX, "data")], {encoding:"utf8"});
  assert.strictEqual(ok.status, 0, ok.stdout);
  assert.strictEqual(spawnSync(process.execPath, [CLI], {encoding:"utf8"}).status, 2, "인자가 없으면 사용법");
});
// 성능: 목적은 O(n) 회귀(n-gram 집합 한 번 훑기가 문항마다 원문을 다시 훑는 식으로 바뀌는 것)를 잡는 것이다.
// 부하에 흔들리지 않게 절대 시간 대신 크기 대비로 본다. 크기를 8배로 늘리면 선형은 약 8배(측정 7.4배),
// 문항마다 원문을 다시 훑으면 그보다 커진다(흉내 내 측정 13.6배). 기준 12배, 큰 쪽 절대 상한 5초
test("성능: 원문·데이터를 8배로 늘려도 시간은 12배 미만(선형), 큰 쪽(원문 80만 자, 데이터 40만 자)도 5초 안", () => {
  const run = k => {
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const w = n => Array.from({length:n}, (_, i) => String.fromCharCode(0xAC00 + Math.floor(rnd() * 400)) + (i % 7 === 6 ? " " : "")).join("");
    const t0 = process.hrtime.bigint(), set = indexSources([w(100000 * k)]), m = makeMasker([]);
    for(let i = 0; i < 250 * k; i++) findIn(w(200), set, m, ["a"]);
    return Number(process.hrtime.bigint() - t0) / 1e6;
  };
  run(1);   // 데우기(JIT)
  const small = run(1), big = run(8);
  assert.ok(big < 5000, `큰 쪽 ${Math.round(big)}ms`);
  assert.ok(big / small < 12, `8배 크기에 ${(big / small).toFixed(1)}배(작은 쪽 ${Math.round(small)}ms, 큰 쪽 ${Math.round(big)}ms)`);
});

// 시험 문형 상투구(STEMS) 제외, --area, --json
const {parseArgs, STEMS} = require("../tools/overlap.js");
test("문형 상투구: 문장 꼬리만 같으면 잡지 않고, 상투구 밖 15자 이상은 여전히 잡는다", () => {
  const cases = [
    ["금융투자업자의 업무에 관한 설명으로 옳은 것은?", "투자매매업자의 업무에 관한 설명으로 옳은 것은?"],
    ["금융투자업자의 업무에 관한 설명으로 옳지 않은 것은?", "투자매매업자의 업무에 관한 설명으로 옳지 않은 것은?"],
    ["듀레이션 계산에 쓰는 값으로 가장 적절한 것은?", "볼록성 계산에 쓰는 값으로 가장 적절한 것은?"],
    ["설정의 기본 원칙으로서 다음 중 옳지 않은 것은?", "운용의 기본 원칙으로서 다음 중 옳지 않은 것은?"],
    ["포트폴리오 보험전략 설명으로 가장 거리가 먼 것은?", "자산배분 보험전략 설명으로 가장 거리가 먼 것은?"],
    ["투자 위험과 대응 수단을 올바르게 짝지은 것은?", "운용 위험과 대응 수단을 올바르게 짝지은 것은?"]
  ];
  const m = makeMasker([]);
  cases.forEach(([src, data]) => {
    // 상투구가 없다면 15자 이상 겹치는 사례인지 먼저 확인
    const a = normalize(src).t, b = normalize(data).t;
    let k = 0; while(k < a.length && a[a.length - 1 - k] === b[b.length - 1 - k]) k++;
    assert.ok(k >= 15, `${data}: 공통 꼬리 ${k}자`);
    assert.deepStrictEqual(findIn(data, indexSources([src]), m, ["a"]), [], data);
  });
  const src = "증권거래세는 주권을 유상으로 양도할 때 부과하는 국세이다. 이에 관한 설명으로 옳지 않은 것은?";
  const hit = findIn("증권거래세는 주권을 유상으로 양도할 때 부과한다. 이에 관한 설명으로 옳지 않은 것은?", indexSources([src]), m, ["a"]);
  assert.strictEqual(hit.length, 1);
  assert.ok(hit[0].text.startsWith("증권거래세는 주권을 유상으로 양도할 때 부과") && !hit[0].text.includes("설명으로"));
  // "다음 중"과 "것은" 사이 본문은 비교한다(와일드카드로 빼지 않음)
  const q = "다음 중 증권거래세가 부과되는 거래를 모두 고른 것은?";
  const mid = findIn(q, indexSources([q]), m, ["a"]);
  assert.strictEqual(mid.length, 1);
  assert.strictEqual(mid[0].text, "증권거래세가 부과되는 거래를 모두 고른 것은");
  assert.ok(STEMS.length >= 5 && STEMS.every(r => r.global), "상투구 목록은 g 정규식");
});
test("--area: 한 영역만 출력, 없는 영역은 오류. --json: 기계가 읽는 출력", () => {
  const fs = require("fs"), os = require("os");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "overlap-"));
  fs.readdirSync(path.join(FX, "data")).forEach(f => fs.copyFileSync(path.join(FX, "data", f), path.join(dir, f)));
  fs.writeFileSync(path.join(dir, "s3_bond.js"), `window.QUIZ_DATA = window.QUIZ_DATA || {};
window.QUIZ_DATA.s3_bond = {id:"s3_bond", subject:3, title:"채권", questions:[{id:"s3_bond_001", type:"ox", q:"듀레이션", answer:true, explain:"듀레이션은 채권 현금흐름의 가중평균 회수기간으로 금리 민감도를 나타낸다."}]};`);
  const src = path.join(FX, "src");
  assert.deepStrictEqual(run(src, dir).hits.map(h => h.id), ["s1_tax_001", "s1_tax_001", "s1_tax_c01", "s3_bond_001"]);
  assert.deepStrictEqual(run(src, dir, {area:"s3_bond"}).hits.map(h => h.id), ["s3_bond_001"]);
  assert.deepStrictEqual(run(src, dir, {area:"s1_tax"}).hits.map(h => h.id), ["s1_tax_001", "s1_tax_001", "s1_tax_c01"], "계산 문제도 그 영역");
  assert.throws(() => run(src, dir, {area:"s9_none"}), /영역 없음/);
  const j = spawnSync(process.execPath, [CLI, src, dir, "--area", "s3_bond", "--json"], {encoding:"utf8"});
  assert.strictEqual(j.status, 1);
  const o = JSON.parse(j.stdout);
  assert.deepStrictEqual([o.area, o.hits.length, o.hits[0].field, o.hits[0].file], ["s3_bond", 1, "explain", path.join("sub", "문제집B.txt")]);
  assert.strictEqual(spawnSync(process.execPath, [CLI, src, dir, "--area", "s9_none"], {encoding:"utf8"}).status, 2);
  assert.strictEqual(spawnSync(process.execPath, [CLI, src, "--bogus"], {encoding:"utf8"}).status, 2);
  assert.deepStrictEqual(parseArgs(["a", "--json", "--area", "s1_tax", "b"]), {pos:["a", "b"], area:"s1_tax", json:true});
  fs.rmSync(dir, {recursive:true, force:true});
});

test("영문 용어명만 겹치면(구간 안 한글 6자 미만) 세지 않고, 한글 문장 겹침은 그대로 검출", () => {
  const {MIN_KO} = require("../tools/overlap.js");
  assert.strictEqual(MIN_KO, 6);
  const src = "전략 비교: Credit Structure 와 Yield Curve Butterfly 그리고 Recapitalization 의 차이. 듀레이션은 채권 현금흐름의 가중평균 회수기간이다.";
  const set = indexSources([src]), m = makeMasker([]);
  ["Credit Structure", "Yield Curve Butterfly 전략", "Recapitalization 의 예시", "Yield Curve Butterfly 그리고 Recap"].forEach(t =>
    assert.deepStrictEqual(findIn(t, set, m, ["a"]), [], t));
  const ko = findIn("듀레이션은 채권 현금흐름의 가중평균 회수기간으로 본다.", set, m, ["a"]);
  assert.strictEqual(ko.length, 1);
  assert.strictEqual(ko[0].text, "듀레이션은 채권 현금흐름의 가중평균 회수기간");
  // 경계: 한글 6자면 검출
  const six = findIn("Credit Structure 와 Yield", indexSources(["Credit Structure 와 Yield 가나다라마바"]), m, ["a"]);
  assert.deepStrictEqual(six, []);
  const s6 = "Credit Structure 가나다라마바";
  assert.strictEqual(findIn(s6, indexSources([s6]), m, ["a"]).length, 1, "한글 6자는 센다");
  const s5 = "Credit Structure 가나다라마";
  assert.strictEqual(findIn(s5, indexSources([s5]), m, ["a"]).length, 0, "한글 5자는 세지 않는다");
});

test("법령 명칭(EXEMPT)만 겹치면 0건, 명칭 뒤나 앞에 문장이 이어져 15자 이상 같으면 검출", () => {
  const {EXEMPT, exempt} = require("../tools/overlap.js");
  assert.ok(EXEMPT.length >= 4 && EXEMPT.every(r => r.global), "목록은 g 정규식");
  const m = makeMasker([]), name = "공간정보의 구축 및 관리 등에 관한 법률";
  const src = `토지 면적은 ${name}에 따라 지적공부에 등록된 면적을 기준으로 한다. 세금은 증권거래세는 주권을 유상으로 양도할 때 부과하며 ${name}과 무관하다.`;
  const set = indexSources([src]);
  assert.ok(normalize(name).t.length >= 15, "명칭만으로 15자 이상인 사례");
  assert.deepStrictEqual(findIn(`이 땅은 ${name}의 적용을 받는다.`, set, m, ["a"]), [], "명칭만 겹침");
  const after = findIn(`${name}에 따라 지적공부에 등록된 면적을 기준으로 삼는다.`, set, m, ["a"]);
  assert.strictEqual(after.length, 1);
  assert.ok(after[0].text.includes("에 따라 지적공부에 등록된 면적을 기준으로"));
  assert.deepStrictEqual(findIn(`${name}에 따라 지적공부에 등록된 면적을 쓴다.`, set, m, ["a"]), [], "명칭 뒤 14자는 세지 않는다");
  const before = findIn(`증권거래세는 주권을 유상으로 양도할 때 부과하며 ${name}`, set, m, ["a"]);
  assert.strictEqual(before.length, 1, "명칭 앞 문장이 명칭으로 묻히지 않는다");
  ["자본시장과 금융투자업에 관한 법률 시행령", "조세특례제한법 시행령", "금융투자업규정", "부동산 거래신고 등에 관한 법률", "농어촌 구조개선 특별조치법"].forEach(t => assert.ok(exempt(t), t));
  assert.ok(!exempt("증권거래세는 주권을 유상으로 양도할 때 부과한다"));
});
test("원문 폴더가 저장소 안이면 종료 코드 2와 안내, 심볼릭 링크도 실제 경로로 본다, 테스트 픽스처는 예외", () => {
  const os = require("os"), fs = require("fs"), {repoPathError} = require("../tools/overlap.js");
  const inRepo = spawnSync(process.execPath, [CLI, path.join(__dirname, "..", "data")], {encoding:"utf8"});
  assert.strictEqual(inRepo.status, 2);
  assert.match(inRepo.stderr, /저장소 안에 있습니다/);
  assert.strictEqual(inRepo.stdout, "", "대조 결과를 내지 않음");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "overlap-")), link = path.join(tmp, "src");
  try{
    fs.symlinkSync(path.join(__dirname, ".."), link);
    assert.match(repoPathError(link), /저장소 안/);
    assert.strictEqual(repoPathError(tmp), null, "저장소 밖은 통과");
  }finally{ if(fs.existsSync(link)) fs.unlinkSync(link); fs.rmdirSync(tmp); }   // 링크만 지운다(대상인 저장소는 건드리지 않음)
  assert.strictEqual(repoPathError(path.join(FX, "src")), null);
  assert.strictEqual(repoPathError(path.join(tmp, "없는 폴더")), null, "없는 경로는 run()이 알린다");
});
test("허용 목록(법률팀 판정): 구간 전체가 목록과 같으면 제외, 한 글자라도 더 겹치면 검출", () => {
  const fs = require("fs"), {loadAllow, ALLOW_FILE} = require("../tools/overlap.js");
  const list = JSON.parse(fs.readFileSync(ALLOW_FILE, "utf8")).allow.map(e => e.text);
  assert.strictEqual(list.length, 15);
  assert.strictEqual(loadAllow(ALLOW_FILE).size, 12, "괄호형 3쌍은 normalize 뒤 같은 줄(법률팀 판정 12항목)");
  const m = makeMasker([]);
  const hits = (src, data) => findIn(data, indexSources([src]), m, ["원문.txt"]).map(h => h.text);
  const formula = "이자보상비율 = 영업이익 ÷ 이자비용";
  // 원문과 데이터가 정확히 허용 문자열만큼 겹침: 제외(공백 차이는 normalize로 같음)
  assert.deepStrictEqual(hits(`가나다 ${formula} 라마바`, `우리 글 ${formula.replace(/ /g, "")} 다른 말`), []);
  list.forEach(t => assert.deepStrictEqual(hits(`앞말 ${t}. 뒷말`, `새 문장 ${t}. 다른 끝`), [], t));
  // 한 글자 더 겹침: 검출
  assert.deepStrictEqual(hits(`가나다 ${formula}로 라마바`, `우리 글 ${formula}로 다른 말`), [formula + "로"]);
  assert.deepStrictEqual(hits(`가나다 즉 ${formula} 라마바`, `우리 글 즉 ${formula} 다른 말`), ["즉 " + formula]);
  // 허용 문자열의 일부만 겹친 15자 이상 구간도 목록과 같지 않으므로 검출(부분 일치로 넓히지 않음)
  const part = "거주자는 국내에 주소를 두거나 183일 이상 거소를";
  assert.deepStrictEqual(hits(`원문 ${part} 가진 사람`, `우리 ${part} 갖춘 경우`), [part]);
});
test("허용 목록 파일 형식이 틀리면 오류", () => {
  const fs = require("fs"), os = require("os"), {loadAllow} = require("../tools/overlap.js");
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "allow-")), "a.json");
  [{allow:"x"}, {allow:[{text:3}]}, {allow:[{text:"짧은 글"}]}].forEach(j => { fs.writeFileSync(f, JSON.stringify(j)); assert.throws(() => loadAllow(f), /허용 목록 형식/); });
  fs.unlinkSync(f); fs.rmdirSync(path.dirname(f));
});
