#!/usr/bin/env node
// 문제은행 데이터 검사. 어긋난 항목을 찍고, 하나라도 있으면 종료 코드 1.
// 사용: node tools/check-data.js
// 지금 검사하는 것: 문제 id 규칙
//   - 형식은 영역id_ + 3자리(s1_tax_001), _c + 2자리(계산 문제 s3_bond_c01), _ox + 3자리(OX 문제 s1_tax_ox001) 세 가지
//   - type "ox"면 반드시 _ox 형식, type "mc"면 _ox 형식이 아니어야 한다
//   - id 중복 금지
"use strict";
const {loadData} = require("./lib");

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
function check(areas){ return checkIds(areas); }

function main(){
  const areas = loadData(), errors = check(areas);
  const n = areas.reduce((s, a) => s + a.questions.length, 0);
  if(errors.length){
    console.log(`문제 ${n}개 검사, 오류 ${errors.length}건`);
    errors.forEach(e => console.log("- " + e));
    process.exit(1);
  }
  console.log(`문제 ${n}개 검사, 오류 0건`);
}

module.exports = {check, checkIds};
if(require.main === module) main();
