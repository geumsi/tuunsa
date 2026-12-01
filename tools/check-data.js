#!/usr/bin/env node
// 문제은행 데이터 검사. 어긋난 항목을 찍고, 오류가 하나라도 있으면 종료 코드 1(경고만 있으면 0).
// 사용: node tools/check-data.js [파일 ...]
//   인자가 없으면 data/s*.js 전부와 data/calc.js. 인자를 주면 그 파일만(예: data/s1_tax.js data/calc.js)
// 검사하는 것
//   id: 영역id_ + 3자리(s1_tax_001), _c + 2자리(계산 문제 s3_bond_c01), _ox + 3자리(OX 문제 s1_tax_ox001).
//       type "ox"면 _ox 형식, type "mc"면 _ox가 아닌 형식. 중복 금지
//   mc: choices 문자열 4개, answer 0~3 정수, choiceNotes가 있으면 4개
//   ox: answer true/false, choices·choiceNotes 없음
//   공통: q·explain 비어 있지 않음, concept 문자열, vars 객체, fig는 data/figures.js에 있는 id, memo 배열,
//         모든 글에 em dash(U+2014) 없음, 보기·보기별 해설에 "①"·"1번" 같은 번호 참조 없음(보기는 화면에서 섞인다)
//   경고: 공식 줄(=, ×, ÷, √, Σ, → 포함)이 있는데 vars가 없음
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const {ROOT} = require("./lib");

const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// 영역 하나의 id 규칙 검사. 계산 문제는 data/calc.js의 area로 그 영역에 합쳐진 뒤 검사한다.
function checkIds(areas){
  const errors = [], seen = new Set();
  areas.forEach(a => {
    const re = new RegExp(`^${esc(a.id)}_(\\d{3}|c\\d{2}|ox\\d{3})$`);
    a.questions.forEach(q => {
      const id = q && q.id;
      if(typeof id !== "string"){ errors.push(`${a.id}: id가 없는 문제`); return; }
      if(seen.has(id)) errors.push(`${id}: id 중복`);
      seen.add(id);
      const m = re.exec(id);
      if(!m){ errors.push(`${id}: id 형식 오류(${a.id}_001, ${a.id}_c01, ${a.id}_ox001 중 하나)`); return; }
      const isOxId = m[1].startsWith("ox");
      if(q.type === "ox" && !isOxId) errors.push(`${id}: OX 문제는 id가 ${a.id}_ox + 3자리여야 함`);
      if(q.type === "mc" && isOxId) errors.push(`${id}: 4지선다 문제는 _ox id를 쓸 수 없음`);
      if(q.type !== "ox" && q.type !== "mc") errors.push(`${id}: type은 "ox" 또는 "mc"`);
    });
  });
  return errors;
}

const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
const filled = v => typeof v === "string" && v.trim() !== "";
const EM = "\u2014";   // em dash. 이 파일에도 글자로 쓰지 않는다
// 보기 번호 참조: 원문자 ①~⑳, "1번 보기"·"2번은"·"3번과"처럼 보기를 가리키는 1~4번, "보기 1".
// "최소 4번의 등락", "4번 이상"처럼 횟수를 세는 말은 걸리지 않게 뒤에 오는 말을 본다.
const NUMREF = /[①-⑳]|(?<![\d.])[1-4]\s*번\s*(?:보기|은|는|과|와|$|[,)])|보기\s*[1-4]/;
// 공식 줄: =, ×, ÷, √, Σ가 있는 줄. →는 암기 칸의 "A → B" 꼴에도 쓰므로 "$ " 공식 줄일 때만 센다
const isFormulaLine = l => /[=×÷√Σ]/.test(l) || (/^\$ /.test(l) && l.includes("→"));

// 문제 안의 모든 문자열을 [필드 이름, 글]로 펼친다
function strings(v, name, out){
  if(typeof v === "string") out.push([name, v]);
  else if(Array.isArray(v)) v.forEach((x, i) => strings(x, `${name}[${i}]`, out));
  else if(isObj(v)) Object.keys(v).forEach(k => strings(v[k], name ? `${name}.${k}` : k, out));
  return out;
}
// 공식 줄 검사 대상(개념·해설·암기·실무·보기별 해설·계산기 꿀팁). 문제 본문과 보기는 vars 범례가 붙지 않는 곳이라 뺀다
const FORMULA_FIELDS = ["concept", "explain", "memo", "practice", "choiceNotes", "calc"];

// 문제 하나 검사. figs: 그림 id 집합(없으면 fig 검사 생략)
function checkQuestion(q, figs){
  const errors = [], warnings = [], id = q && typeof q.id === "string" ? q.id : "(id 없음)";
  const err = m => errors.push(`${id}: ${m}`);
  if(!isObj(q)) return {errors:[`${id}: 문제가 객체가 아님`], warnings};
  if(q.type === "mc"){
    if(!Array.isArray(q.choices) || q.choices.length !== 4 || !q.choices.every(filled)) err("mc 보기(choices)는 비어 있지 않은 문자열 4개");
    if(!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) err("mc 정답(answer)은 0~3 정수");
    if(q.choiceNotes !== undefined && (!Array.isArray(q.choiceNotes) || q.choiceNotes.length !== 4 || !q.choiceNotes.every(isObj))) err("choiceNotes는 보기마다 하나씩 객체 4개");
  } else if(q.type === "ox"){
    if(typeof q.answer !== "boolean") err("ox 정답(answer)은 true 또는 false");
    if(q.choices !== undefined) err("ox 문제에는 choices를 두지 않는다");
    if(q.choiceNotes !== undefined) err("ox 문제에는 choiceNotes를 두지 않는다");
  }
  if(!filled(q.q)) err("문제 글(q)이 비어 있음");
  if(!filled(q.explain)) err("해설(explain)이 비어 있음");
  if(q.concept !== undefined && typeof q.concept !== "string") err("concept는 문자열");
  if(q.vars !== undefined && (!isObj(q.vars) || !Object.keys(q.vars).every(k => typeof q.vars[k] === "string"))) err("vars는 {기호: 뜻} 객체");
  if(q.memo !== undefined && (!Array.isArray(q.memo) || !q.memo.every(m => typeof m === "string"))) err("memo는 문자열 배열");
  if(q.fig !== undefined){
    if(!Array.isArray(q.fig)) err("fig는 그림 id 배열");
    else if(figs) q.fig.filter(f => !figs.has(f)).forEach(f => err(`fig "${f}"가 data/figures.js에 없음`));
  }
  const all = strings(q, "", []);
  all.filter(([, t]) => t.includes(EM)).forEach(([f]) => err(`${f}에 em dash(U+2014)`));
  all.filter(([f, t]) => /^(choices|choiceNotes)\[/.test(f) && NUMREF.test(t)).forEach(([f, t]) => err(`${f}에 보기 번호 참조 "${NUMREF.exec(t)[0]}"(보기는 섞이므로 내용으로 부른다)`));
  if(!isObj(q.vars) || !Object.keys(q.vars).length){
    const hit = FORMULA_FIELDS.flatMap(k => strings(q[k], k, [])).filter(([, t]) => t.split("\n").some(isFormulaLine)).map(([f]) => f);
    if(hit.length) warnings.push(`${id}: 공식 줄이 있는데 vars 없음(${hit.slice(0, 3).join(", ")}${hit.length > 3 ? ` 외 ${hit.length - 3}곳` : ""})`);
  }
  return {errors, warnings};
}

// 영역 목록(계산 문제가 합쳐진 상태) 전체 검사
function check(areas, figs){
  const errors = checkIds(areas), warnings = [];
  areas.forEach(a => a.questions.forEach(q => { const r = checkQuestion(q, figs); errors.push(...r.errors); warnings.push(...r.warnings); }));
  return {errors, warnings};
}

// 파일을 브라우저와 같은 방식으로 실행해 영역 목록을 만든다. calc.js 문제는 area 영역에 합치고, 그 영역 파일이 없으면 빈 영역을 만든다.
function loadFiles(files){
  const sb = {window:{}}; sb.globalThis = sb; vm.createContext(sb);
  const errors = [];
  files.forEach(f => {
    try{ vm.runInContext(fs.readFileSync(f, "utf8"), sb, {filename:f}); }
    catch(e){ errors.push(`${path.basename(f)}: 읽기 실패 ${e.message}`); }
  });
  const D = sb.window.QUIZ_DATA || {}, areas = [];
  Object.keys(D).forEach(id => {
    const a = D[id];
    if(!isObj(a) || !Array.isArray(a.questions)) errors.push(`${id}: 영역에 questions 배열이 없음`);
    else areas.push({id, questions:a.questions.slice()});
  });
  const C = sb.window.CALC_DATA;
  if(C && Array.isArray(C.questions)) C.questions.forEach(q => {
    if(!q || typeof q.area !== "string" || !/^s\d_[a-z0-9]+$/.test(q.area)){ errors.push(`${q && q.id}: 계산 문제 area가 없거나 형식 오류`); return; }
    let a = areas.find(x => x.id === q.area);
    if(!a){ a = {id:q.area, questions:[]}; areas.push(a); }
    if(!a.questions.some(x => x.id === q.id)) a.questions.push(q);
  });
  return {areas, errors};
}
function loadFigures(dir){
  const f = path.join(dir, "figures.js");
  if(!fs.existsSync(f)) return null;
  const sb = {window:{}}; vm.createContext(sb);
  vm.runInContext(fs.readFileSync(f, "utf8"), sb, {filename:f});
  return new Set(Object.keys(sb.window.FIGURES || {}));
}
function defaultFiles(dir){
  return fs.readdirSync(dir).filter(f => /^s\d_.+\.js$/.test(f) || f === "calc.js").sort().map(f => path.join(dir, f));
}

// files: 검사할 파일 경로 목록(없으면 data 전체). 결과 {errors, warnings, count}
function run(files, dataDir){
  const dir = dataDir || path.join(ROOT, "data");
  const list = files && files.length ? files.map(f => path.resolve(f)) : defaultFiles(dir);
  const missing = list.filter(f => !fs.existsSync(f));
  if(missing.length) return {errors: missing.map(f => `${f}: 파일 없음`), warnings:[], count:0};
  const {areas, errors} = loadFiles(list);
  const r = check(areas, loadFigures(dir));
  return {errors: errors.concat(r.errors), warnings: r.warnings, count: areas.reduce((n, a) => n + a.questions.length, 0)};
}

function main(){
  const r = run(process.argv.slice(2));
  r.errors.forEach(e => console.log("오류 " + e));
  r.warnings.forEach(w => console.log("경고 " + w));
  console.log(`문제 ${r.count}개 검사, 오류 ${r.errors.length}건, 경고 ${r.warnings.length}건`);
  process.exit(r.errors.length ? 1 : 0);
}

module.exports = {check, checkIds, checkQuestion, run, loadFiles};
if(require.main === module) main();
