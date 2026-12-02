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
//   vars 누락(오류): 공식 줄(개념 칸은 "$ " 줄만, 그 밖은 =·×·÷·√·Σ가 있는 줄, 계산기 꿀팁은 formula만)의
//       기호(라틴·그리스 문자로 시작하는 토큰, 아래첨자 포함)가 vars 키나 이 영역 용어집 약어로 풀리지 않음(vars가 없는 문제도 같은 규칙).
//       뺀 것: E(·)·Max[·] 같은 함수, Σ·Δ(뒤에 붙은 기호는 따로 봄), 영어 낱말, %p·bp, "A식"·"B사" 같은 이름표, 아래 SYMBOL_SKIP
//   경고: 공식 줄(=, ×, ÷, √, Σ, → 포함)이 있는데 vars가 없음(기호가 없어 위 오류가 아닌 경우)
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

// vars 부분 누락 검사. 기호 경계는 render.js 범례와 같다(라틴·숫자·_·아래첨자는 기호의 일부, 그리스 문자는 기호의 시작)
const WCH = "A-Za-z0-9_\u2080-\u209C\u1D62-\u1D6A";
const isW = c => !!c && new RegExp(`[${WCH}]`).test(c);
const SYM = new RegExp(`(?<![${WCH}α-ωΑ-Ω])[A-Za-zα-ωΑ-Ωϕϵ][${WCH}]*`, "g");
const FUNCS = new Set(["E", "Max", "max", "MAX", "Min", "min", "MIN", "ln", "log", "exp", "Cov", "Var", "Cor", "Corr", "N", "SD", "Std", "f"]);
const SHORT_WORDS = new Set(["on", "of", "in", "vs", "or", "and", "to"]);
// 기호가 아닌데 기호 꼴로 보이는 글(지우고 본다): 단위, 회사명, OX 해설 첫머리 판정, 이름표(A식·B사·C등급)
const NOT_SYMBOL = [/%p|\bbp\b/g, /J\.\s?P\.\s?Morgan/g, /^[OX]\.\s/, /(?<![A-Za-z])[A-Z](?=식|사|형|등급|국|씨|은행|증권|운용|기업|주식|안)/g];
// 그 밖에 검사에서 뺄 기호(오탐이 확인된 것만 더한다)
const SYMBOL_SKIP = new Set([]);
// 공식 줄 [필드, 줄]: 개념 칸은 "$ " 줄만(범례가 붙지 않는 칸이지만 공식 기호 뜻은 vars로 같이 관리한다), 계산기 꿀팁은 공식(formula)만(키 순서의 SHIFT 등은 버튼 이름)
function formulaLines(q){
  const out = [], add = (f, t) => String(t).split("\n").forEach(l => { l = l.replace(/^(\$ |·\s*)/, ""); if(/[=×÷√Σ]/.test(l)) out.push([f, l]); });
  if(typeof q.concept === "string") q.concept.split("\n").filter(l => /^\$ /.test(l)).forEach(l => out.push(["concept", l.slice(2)]));
  ["explain", "memo", "practice", "choiceNotes"].forEach(k => strings(q[k], k, []).forEach(([f, t]) => add(f, t)));
  if(isObj(q.calc) && typeof q.calc.formula === "string") add("calc.formula", q.calc.formula);
  return out;
}
// 이 영역에서 뜻이 있는 용어집 약어(영역별 뜻 byArea 포함)
function glossKeys(G, area){
  if(!isObj(G)) return [];
  const has = e => isObj(e) && [e.full, e.ko].some(filled);
  return Object.keys(G).filter(k => isObj(G[k]) && (isObj(G[k].byArea) ? Object.prototype.hasOwnProperty.call(G[k].byArea, area) && has(G[k].byArea[area]) : has(G[k])));
}
// 줄에서 vars·용어집으로 풀리지 않는 기호 목록
// 먼저 render.js 범례처럼 줄을 훑어 vars·용어집 키가 덮는 구간을 표시한다(Cov(A,B)·e^(−rt)·편차A 같은 키 안의 글자는 기호로 보지 않음)
const LABEL_NEXT = /^\s?(?:은|는|이|가|을|를|의|에서|에|와|과|로|으로|보다|도|만|:)/;
function missingSymbols(line, keys){
  let l = line;
  NOT_SYMBOL.forEach(r => { l = l.replace(r, m => " ".repeat(m.length)); });
  const cov = new Uint8Array(l.length);
  for(let i = 0; i < l.length;){
    const k = keys.find(x => l.startsWith(x, i) && (!isW(l[i - 1]) || /[0-9]/.test(l[i - 1])) && !isW(l[i + x.length]));   // 앞이 계수 숫자(2Cov)여도 같은 키
    if(k){ cov.fill(1, i, i + k.length); i += k.length; } else i++;
  }
  const out = [];
  let m;
  SYM.lastIndex = 0;
  while((m = SYM.exec(l))){
    let t = m[0], i = m.index;
    const after = l.slice(i + t.length);
    if(cov[i]) continue;
    if(FUNCS.has(t) && (t.length > 1 || /^[([{]/.test(after))) continue;   // Max·Cov·ln 같은 함수 이름, E(·)·N(·)
    if(t[0] === "Δ" || t[0] === "Σ"){ if(t.length === 1) continue; t = t.slice(1); i++; if(cov[i]) continue; }   // 변화량·합 기호 뒤의 기호를 본다
    if(SHORT_WORDS.has(t) || /^[A-Z]?[a-z]{3,}$/.test(t) || SYMBOL_SKIP.has(t)) continue;
    if(/^[A-Z]$/.test(t) && l[i - 1] !== "%" && LABEL_NEXT.test(after)) continue;   // "대안 A:"·"B 를"·"A의" 같은 이름표(%K의 K는 기호)
    if(/[가-힣]\($/.test(l.slice(0, i)) && after[0] === ")") continue;   // "최소분산 포트폴리오(MVP)"처럼 그 자리에서 풀어 쓴 약어
    if(out.indexOf(t) < 0) out.push(t);
  }
  return out;
}

// 문제 안의 모든 문자열을 [필드 이름, 글]로 펼친다
function strings(v, name, out){
  if(typeof v === "string") out.push([name, v]);
  else if(Array.isArray(v)) v.forEach((x, i) => strings(x, `${name}[${i}]`, out));
  else if(isObj(v)) Object.keys(v).forEach(k => strings(v[k], name ? `${name}.${k}` : k, out));
  return out;
}
// 공식 줄 검사 대상(개념·해설·암기·실무·보기별 해설·계산기 꿀팁). 문제 본문과 보기는 vars 범례가 붙지 않는 곳이라 뺀다
const FORMULA_FIELDS = ["concept", "explain", "memo", "practice", "choiceNotes", "calc"];

// 문제 하나 검사. figs: 그림 id 집합(없으면 fig 검사 생략), gloss: 용어집(window.GLOSSARY), area: 영역 id(용어집 영역별 뜻)
function checkQuestion(q, figs, gloss, area){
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
  // 공식 줄 기호는 vars(없으면 용어집 약어만)로 풀려야 한다. vars가 없는데 기호가 있으면 "vars 없음", 있는데 일부가 빠지면 "vars에 없음"
  const hasVars = isObj(q.vars) && Object.keys(q.vars).length > 0;
  const keys = (hasVars ? Object.keys(q.vars).filter(filled) : []).concat(glossKeys(gloss, area || String(q.id).replace(/_(?:\d{3}|c\d{2}|ox\d{3})$/, ""))).sort((a, b) => b.length - a.length);
  const miss = {};
  formulaLines(q).forEach(([f, l]) => missingSymbols(l, keys).forEach(t => { (miss[t] = miss[t] || []).indexOf(f) < 0 && miss[t].push(f); }));
  const ks = Object.keys(miss), where = `(${[...new Set(ks.flatMap(k => miss[k]))].slice(0, 3).join(", ")})`;
  if(ks.length) err(hasVars ? `공식 줄 기호가 vars에 없음: ${ks.join(", ")} ${where}` : `공식 줄 기호가 있는데 vars 없음: ${ks.join(", ")} ${where}`);
  else if(!hasVars){
    // 기호 없이 낱말로 쓴 공식(양도차익 = 양도가액 − 취득가액)이나 "$ A → B" 줄은 경고만
    const hit = FORMULA_FIELDS.flatMap(k => strings(q[k], k, [])).filter(([, t]) => t.split("\n").some(isFormulaLine)).map(([f]) => f);
    if(hit.length) warnings.push(`${id}: 공식 줄이 있는데 vars 없음(${hit.slice(0, 3).join(", ")}${hit.length > 3 ? ` 외 ${hit.length - 3}곳` : ""})`);
  }
  return {errors, warnings};
}

// 영역 목록(계산 문제가 합쳐진 상태) 전체 검사
function check(areas, figs, gloss){
  const errors = checkIds(areas), warnings = [];
  areas.forEach(a => a.questions.forEach(q => { const r = checkQuestion(q, figs, gloss, a.id); errors.push(...r.errors); warnings.push(...r.warnings); }));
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
function loadGlossary(dir){
  const f = path.join(dir, "glossary.js");
  if(!fs.existsSync(f)) return {};
  const sb = {window:{}}; vm.createContext(sb);
  vm.runInContext(fs.readFileSync(f, "utf8"), sb, {filename:f});
  return sb.window.GLOSSARY || {};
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
  const r = check(areas, loadFigures(dir), loadGlossary(dir));
  return {errors: errors.concat(r.errors), warnings: r.warnings, count: areas.reduce((n, a) => n + a.questions.length, 0)};
}

function main(){
  const r = run(process.argv.slice(2));
  r.errors.forEach(e => console.log("오류 " + e));
  r.warnings.forEach(w => console.log("경고 " + w));
  console.log(`문제 ${r.count}개 검사, 오류 ${r.errors.length}건, 경고 ${r.warnings.length}건`);
  process.exit(r.errors.length ? 1 : 0);
}

module.exports = {check, checkIds, checkQuestion, missingSymbols, formulaLines, run, loadFiles};
if(require.main === module) main();
