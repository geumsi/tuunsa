#!/usr/bin/env node
// 원문 대조 검사. 문제은행의 글이 참고 원문(txt)과 15자 이상 똑같은 구간이 있는지 찾는다(클린룸 규칙, docs/DECISIONS.md 2026-12-01).
// 사용: node tools/overlap.js <원문 txt 폴더> [data 폴더] [--area 영역id] [--json]
//   --area  출력을 한 영역(예: s1_tax, 계산 문제 포함)으로 제한한다
//   --json  {area, sources, grams, hits:[{id, field, file, text}]} 한 덩어리로 출력한다
//   원문 폴더 아래 .txt 파일을 모두(하위 폴더 포함) 읽는다. data 폴더 기본값은 이 저장소의 data/
//   출력: 한 줄에 "문제id, 필드, 원문파일, 겹친 글자". 겹침이 하나라도 있으면 종료 코드 1
//   원문 폴더가 저장소 안이면(tests/fixtures/ 제외) 대조하지 않고 종료 코드 2
// 비교 방법
//   - 공백과 구두점을 지우고 영문은 소문자로 바꾼 뒤 15자 n-gram을 비교한다(원문 n-gram 집합 하나, 데이터는 한 번 훑기)
//   - 겹친 n-gram이 이어지면 한 구간으로 묶고, 화면에는 데이터 쪽 원래 글을 보여 준다
//   - 구간 안 한글이 6자(MIN_KO) 미만이면 버린다(영문 용어명만 겹친 경우)
//   - 구간에서 법령·규정 공식 명칭(EXEMPT)을 빼고 남은 조각이 모두 15자 미만이면 버린다
//   - 구간 전체가 허용 목록(tools/overlap-allow.json, 법률팀 판정)의 한 줄과 normalize() 뒤 완전히 같으면 버린다
//   - 제외: 용어집(data/glossary.js)의 full·ko, 그림(data/figures.js) 제목, 법령 조문 표기("자본시장법 제9조", "제5항", "제3호").
//     시험 문형 상투구("~에 관한 설명으로 옳지 않은 것은" 같은 문장 꼬리, STEMS)는 원문과 데이터 양쪽에서 뺀다.
//     제외한 글자는 끊김 표시로 바꿔 n-gram이 그 위를 걸치지 못하게 한다(지운 앞뒤 글자가 붙어 새 n-gram이 생기지 않게)
// 검사 필드: q, choices, explain, memo, practice, concept, choiceNotes 각 칸, calc 각 칸, case.title·text
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const {ROOT} = require("./lib");
const {loadFiles} = require("./check-data");

const N = 15;
// 겹친 구간 안의 한글이 이 수보다 적으면 겹침으로 세지 않는다. "Yield Curve Butterfly" 같은 영문 용어명은 표현이 아니라 명칭이다
const MIN_KO = 6;
const koCount = t => (String(t).match(/[가-힣]/g) || []).length;
// 법령·규정의 공식 명칭. 겹친 구간에서 이 명칭을 빼고 남은 조각이 모두 15자 미만이면 겹침으로 세지 않는다
// (명칭만 같으면 제외, 명칭 뒤에 문장이 이어져 15자 이상 같으면 검출). 늘리려면 여기에 정규식을 더한다(g 플래그 필수)
// W: 명칭 앞쪽 낱말(공백으로 끝남). 조사(은·는·이·가·을·를·도)나 용언 어미(다·며·고·서·면·할·된·때·여)로 끝나는 낱말은
// 문장 성분이라 명칭에 넣지 않는다(명칭 앞 문장이 명칭으로 묻히지 않게). 앞쪽 낱말은 8개까지.
// A: 꼬리 바로 앞에 붙은 글자(등에 관한, 금융투자업규정). 낱말 경계를 공백으로만 나눠 정규식 되돌림이 폭증하지 않게 한다
const W = "(?:[가-힣A-Za-z0-9·]+(?<![은는이가을를도다며고서면할된때여])\\s+)";
const A = "[가-힣A-Za-z0-9·]*";
const EXEMPT = [
  new RegExp(`${W}{0,8}${A}에\\s*관한\\s*(?:법률|규정)(?:\\s*시행(?:령|규칙))?`, "g"),
  new RegExp(`${W}{0,8}${A}특별조치법(?:\\s*시행(?:령|규칙))?`, "g"),
  new RegExp(`${W}{0,8}${A}시행(?:령|규칙)`, "g"),
  new RegExp(`${W}{0,8}${A}(?:법률|특별법|규정)\\s*$`, "g")   // 구간이 법률·특별법·규정으로 끝나는 명사구
];
// 법률팀이 허용한 겹침 구간(tools/overlap-allow.json, 근거 docs/teams/legal-round3-copyright.md 11-3).
// 겹친 구간 전체가 normalize() 뒤 목록의 한 줄과 완전히 같을 때만 제외한다. 앞뒤로 한 글자라도 더 겹치면 다시 검출된다
const ALLOW_FILE = path.join(__dirname, "overlap-allow.json");
function loadAllow(file){
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  if(!j || !Array.isArray(j.allow) || !j.allow.every(e => e && typeof e.text === "string" && normalize(e.text).t.length >= N))
    throw new Error("허용 목록 형식 오류(allow[].text, 15자 이상): " + file);
  return new Set(j.allow.map(e => normalize(e.text).t));
}
let ALLOW = null;   // 처음 쓸 때 읽는다(normalize가 쓰는 상수가 아래에 있음)
const allowed = text => (ALLOW = ALLOW || loadAllow(ALLOW_FILE)).has(normalize(text).t);
function exempt(text){
  let t = String(text);
  EXEMPT.forEach(r => { r.lastIndex = 0; t = t.replace(r, CUT); });
  return t.split(CUT).every(p => normalize(p).t.length < N);
}
const CUT = "\u0000";   // 제외 구간 표시. n-gram에 들어가면 건너뛴다
const SKIP = /[\s\p{P}]/u;
const FIELDS = ["q", "choices", "explain", "memo", "practice", "concept", "choiceNotes", "calc", "case"];
const CASE_KEYS = ["title", "text"];
// 법령 조문 표기: 법령명(바로 앞 낱말) + 제n조(의n), 또는 제n조·제n항·제n호 단독
// 시험 문형 상투구(고정 구절만). 문제 글 꼬리에 흔히 붙어 원문과 우연히 겹치므로 비교에서 뺀다. 늘리려면 여기에 정규식을 더한다(g 플래그 필수)
const STEMS = [
  /(?:에\s*(?:관한|대한)\s*)?설명으로\s*(?:가장\s*)?(?:옳은|옳지\s*않은|맞는|틀린|바른|바르지\s*않은|적절한|적절하지\s*않은|타당한|타당하지\s*않은)\s*것은/g,
  /(?:으로|로)\s*가장\s*(?:적절한|적절하지\s*않은|옳은|옳지\s*않은|타당한|거리가\s*먼)\s*것은/g,
  /설명으로\s*가장\s*거리가\s*먼\s*것은/g,
  /(?:올바르게|바르게|옳게|적절하게)\s*짝지은\s*것은/g,
  // 짧은 고정 꼬리와 "다음 중" 단독. 사이 본문을 통째로 빼는 와일드카드는 쓰지 않는다(그 사이가 베낄 수 있는 본문이다)
  /옳(?:은|지\s*않은)\s*것은/g,
  /가장\s*적절(?:한|하지\s*않은)\s*것은/g,
  /거리가\s*먼\s*것은/g,
  /다음\s*중/g
];
// STEMS만 표시하는 mask(원문 쪽)
function stemMask(s){
  const m = new Uint8Array(s.length);
  STEMS.forEach(r => { r.lastIndex = 0; let x; while((x = r.exec(s))){ if(!x[0].length){ r.lastIndex++; continue; } m.fill(1, x.index, x.index + x[0].length); } });
  return m;
}
const LAW = /[가-힣A-Za-z]*(?:법|법률|령|규정|규칙)\s*제\s*\d+\s*조(?:\s*의\s*\d+)?|제\s*\d+\s*(?:조(?:\s*의\s*\d+)?|항|호)/g;

// 글을 비교용으로 바꾼다. mask(원래 글자 위치 → 제외 여부)가 있으면 제외 글자를 CUT 하나로 바꾼다.
// 돌려주는 map[k]는 비교용 k번째 글자의 원래 위치
function normalize(s, mask){
  let t = "", map = [];
  for(let j = 0; j < s.length; j++){
    if(mask && mask[j]){ if(t[t.length - 1] !== CUT){ t += CUT; map.push(j); } continue; }
    const c = s[j];
    if(SKIP.test(c) || c === "\uFEFF") continue;
    t += c.toLowerCase(); map.push(j);
  }
  return {t, map};
}
// 제외할 말(용어집·그림 제목)과 법령 표기를 원래 글에서 찾아 표시한다. 말 사이 공백 수는 따지지 않는다
function makeMasker(phrases){
  const list = [...new Set(phrases.map(p => String(p).trim()).filter(p => p.length >= 2))].sort((a, b) => b.length - a.length);
  const re = list.length ? new RegExp(list.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*")).join("|"), "giu") : null;
  return s => {
    const m = new Uint8Array(s.length);
    const mark = r => { if(!r) return; r.lastIndex = 0; let x; while((x = r.exec(s))){ if(!x[0].length){ r.lastIndex++; continue; } m.fill(1, x.index, x.index + x[0].length); } };
    mark(re); mark(LAW); STEMS.forEach(mark);
    return m;
  };
}

// 원문 15자 n-gram 집합: n-gram → 처음 나온 파일 번호
function indexSources(texts){
  const set = new Map();
  texts.forEach((s, fi) => {
    const t = normalize(s, stemMask(s)).t;
    for(let i = 0; i + N <= t.length; i++){ const g = t.substr(i, N); if(!g.includes(CUT) && !set.has(g)) set.set(g, fi); }
  });
  return set;
}
// 글 하나에서 겹친 구간을 찾는다. [{file, text}]
function findIn(s, set, masker, names){
  const {t, map} = normalize(s, masker(s)), out = [];
  let start = -1, end = -1, file = -1, z = t.indexOf(CUT);
  const flush = () => { if(start >= 0){ out.push({file: names[file], text: s.slice(map[start], map[end - 1] + 1)}); start = -1; } };
  for(let i = 0; i + N <= t.length; i++){
    if(z >= 0 && z < i) z = t.indexOf(CUT, i);
    if(z >= 0 && z < i + N){ flush(); continue; }
    const f = set.get(t.substr(i, N));
    if(f === undefined){ if(start >= 0 && i >= end) flush(); continue; }
    if(start >= 0 && i < end) end = i + N;   // 이어지거나 겹치는 n-gram은 한 구간
    else { flush(); start = i; end = i + N; file = f; }
  }
  flush();
  return out.filter(h => koCount(h.text) >= MIN_KO && !exempt(h.text) && !allowed(h.text));   // 최종 단계: 영문 명칭만, 법령 명칭만, 허용 목록과 같은 구간은 버린다
}
// 문제 하나의 검사 대상 글을 [필드 이름, 글]로 펼친다
function fieldsOf(q){
  const out = [];
  const walk = (v, name) => {
    if(typeof v === "string") out.push([name, v]);
    else if(Array.isArray(v)) v.forEach((x, i) => walk(x, `${name}[${i}]`));
    else if(v && typeof v === "object") Object.keys(v).forEach(k => walk(v[k], `${name}.${k}`));
  };
  FIELDS.forEach(k => {
    if(k === "case"){ if(q.case && typeof q.case === "object") CASE_KEYS.forEach(c => walk(q.case[c], `case.${c}`)); }
    else walk(q[k], k);
  });
  return out;
}

function listTxt(dir){
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listTxt(p) : /\.txt$/i.test(e.name) ? [p] : [];
  }).sort();
}
// 용어집 full·ko(영역별 뜻 byArea 포함)와 그림 제목
function exclusions(dataDir){
  const sb = {window:{}}; vm.createContext(sb);
  ["glossary.js", "figures.js"].map(f => path.join(dataDir, f)).filter(f => fs.existsSync(f))
    .forEach(f => vm.runInContext(fs.readFileSync(f, "utf8"), sb, {filename:f}));
  const out = [], G = sb.window.GLOSSARY || {}, F = sb.window.FIGURES || {};
  const add = e => { if(e && typeof e === "object") ["full", "ko"].forEach(k => { if(typeof e[k] === "string") out.push(e[k]); }); };
  Object.keys(G).forEach(k => { add(G[k]); if(G[k] && G[k].byArea) Object.keys(G[k].byArea).forEach(a => add(G[k].byArea[a])); });
  Object.keys(F).forEach(k => { if(F[k] && typeof F[k].title === "string") out.push(F[k].title); });
  return out;
}

// 원문 폴더와 data 폴더를 받아 겹침 목록을 돌려준다. [{id, field, file, text}]
// opt.area: 이 영역 문제만 검사(없는 영역 id면 오류)
function run(srcDir, dataDir, opt){
  opt = opt || {};
  dataDir = dataDir || path.join(ROOT, "data");
  const files = listTxt(srcDir);
  if(!files.length) throw new Error("원문 txt 파일이 없음: " + srcDir);
  const names = files.map(f => path.relative(srcDir, f));
  const set = indexSources(files.map(f => fs.readFileSync(f, "utf8")));
  const dataFiles = fs.readdirSync(dataDir).filter(f => /^s\d_.+\.js$/.test(f) || f === "calc.js").sort().map(f => path.join(dataDir, f));
  const {areas, errors} = loadFiles(dataFiles);
  if(errors.length) throw new Error(errors.join("\n"));
  if(opt.area && !areas.some(a => a.id === opt.area)) throw new Error(`영역 없음: ${opt.area} (있는 영역: ${areas.map(a => a.id).join(", ")})`);
  const masker = makeMasker(exclusions(dataDir)), hits = [];
  areas.filter(a => !opt.area || a.id === opt.area).forEach(a => a.questions.forEach(q => fieldsOf(q).forEach(([field, s]) =>
    findIn(s, set, masker, names).forEach(h => hits.push({id: q.id, field, file: h.file, text: h.text})))));
  return {hits, sources: files.length, grams: set.size};
}

// 원문은 저장소 밖에만 둔다(공개 저장소에 교안 원문이 커밋되지 않게). 저장소 안 경로면 안내 문구를, 밖이면 null을 돌려준다.
// 심볼릭 링크를 따라간 실제 경로로 본다. 테스트 픽스처(tests/fixtures/, 직접 쓴 합성 문장)만 예외
function repoPathError(src){
  let real;
  try{ real = fs.realpathSync(src); }catch(e){ return null; }   // 없는 경로는 run()이 알린다
  const root = fs.realpathSync(ROOT), under = (d, p) => p === d || p.startsWith(d + path.sep);
  if(!under(root, real) || under(path.join(root, "tests", "fixtures"), real)) return null;
  return `원문 폴더가 저장소 안에 있습니다: ${real}\n원문(교안·문제집 txt)은 저장소 밖(예: 작업용 scratchpad)으로 옮겨서 그 경로를 주세요. 저장소 안에 두면 커밋될 수 있습니다.`;
}

// 인자: 자리 인자 2개(원문 폴더, data 폴더)와 --area 영역id, --json
function parseArgs(argv){
  const o = {pos:[], area:null, json:false};
  for(let i = 0; i < argv.length; i++){
    const a = argv[i];
    if(a === "--json") o.json = true;
    else if(a === "--area"){ o.area = argv[++i]; if(!/^[A-Za-z0-9_]+$/.test(o.area || "")) throw new Error("--area 뒤에 영역 id(예: s1_tax)"); }
    else if(a.startsWith("--")) throw new Error("알 수 없는 옵션: " + a);
    else o.pos.push(a);
  }
  return o;
}
function main(){
  let o;
  try{ o = parseArgs(process.argv.slice(2)); }catch(e){ console.error(e.message); process.exit(2); }
  const [src, data] = o.pos;
  if(!src){ console.error("사용: node tools/overlap.js <원문 txt 폴더> [data 폴더] [--area 영역id] [--json]"); process.exit(2); }
  const bad = repoPathError(path.resolve(src));
  if(bad){ console.error(bad); process.exit(2); }
  const t0 = Date.now();
  let r;
  try{ r = run(path.resolve(src), data && path.resolve(data), {area:o.area}); }catch(e){ console.error(e.message); process.exit(2); }
  if(o.json) console.log(JSON.stringify({area:o.area, sources:r.sources, grams:r.grams, hits:r.hits}, null, 1));
  else {
    r.hits.forEach(h => console.log(`${h.id}, ${h.field}, ${h.file}, ${JSON.stringify(h.text)}`));
    console.log(`원문 ${r.sources}개(n-gram ${r.grams}개) 대조${o.area ? `, 영역 ${o.area}` : ""}, 겹침 ${r.hits.length}건, ${Date.now() - t0}ms`);
  }
  process.exit(r.hits.length ? 1 : 0);
}

module.exports = {run, repoPathError, loadAllow, ALLOW_FILE, normalize, findIn, indexSources, makeMasker, fieldsOf, parseArgs, STEMS, EXEMPT, exempt, N, MIN_KO};
if(require.main === module) main();
