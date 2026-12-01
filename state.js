// localStorage에서 읽은 값 검증. 같은 출처의 다른 페이지가 값을 바꿔 넣을 수 있으므로
// 타입·범위·알려진 문제 id를 확인하고, 어긋나면 그 항목(또는 전체)을 버린다.
// has(id): 알려진 문제 id인지, isMc(id): 4지선다인지. app.js와 tests가 같이 쓴다.
(function(root){
"use strict";
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const MAX = 1e6;
const MODES = ["area", "subject", "calc", "wrong", "mock", "ox"];   // ox: OX 퀴즈 탭

// 문제별 기록 {c, w, last, t} + 선택 필드 p(패스 횟수), g(찍어서 맞힘 횟수), lk(최근 결과 o·x·p·g)
const LK = ["o", "x", "p", "g"];
// 기록 하나. 형식이 틀리면 null
function rec(s){
  if(!isObj(s) || !isInt(s.c, 0, MAX) || !isInt(s.w, 0, MAX) || (s.last !== 0 && s.last !== 1)) return null;
  const r = {c:s.c, w:s.w, last:s.last, t: Number.isFinite(s.t) && s.t >= 0 ? s.t : 0};
  if(isInt(s.p, 0, MAX)) r.p = s.p;
  if(isInt(s.g, 0, MAX)) r.g = s.g;
  if(LK.indexOf(s.lk) >= 0) r.lk = s.lk;
  return r;
}
function stats(v, has){
  const out = {};
  if(!isObj(v)) return out;
  Object.keys(v).forEach(id => { const r = has(id) ? rec(v[id]) : null; if(r) out[id] = r; });
  return out;
}
function opts(v){
  const out = {shuffleQ:true, shuffleC:true};
  if(!isObj(v)) return out;
  ["shuffleQ", "shuffleC", "hideF"].forEach(k => { if(typeof v[k] === "boolean") out[k] = v[k]; });
  if([0, 10, 20].indexOf(v.oxN) >= 0) out.oxN = v.oxN;   // OX 퀴즈 한 번에 풀 문항 수. 0은 전체
  return out;
}
// 모의고사 이력 {runs, seen: qid -> 출제 횟수}
function mock(v, has){
  const out = {runs:0, seen:{}};
  if(!isObj(v)) return out;
  if(isInt(v.runs, 0, MAX)) out.runs = v.runs;
  if(isObj(v.seen)) Object.keys(v.seen).forEach(id => { if(has(id) && isInt(v.seen[id], 1, MAX)) out.seen[id] = v.seen[id]; });
  return out;
}
const isPerm = o => Array.isArray(o) && o.length === 4 && [0, 1, 2, 3].every(n => o.indexOf(n) >= 0);
// 풀던 세션. 하나라도 어긋나면 세션 전체를 버린다(null).
function session(v, has, isMc){
  if(!isObj(v) || MODES.indexOf(v.mode) < 0 || typeof v.title !== "string" || v.title.length > 100) return null;
  if(!Array.isArray(v.items) || !v.items.length || v.items.length > 1000) return null;
  const items = [];
  for(const it of v.items){
    if(!isObj(it) || typeof it.qid !== "string" || !has(it.qid)) return null;
    if(isMc(it.qid) ? !isPerm(it.order) : it.order !== null) return null;
    items.push({qid:it.qid, order: it.order === null ? null : it.order.slice()});
  }
  if(!isInt(v.i, 0, items.length) || !isObj(v.ans)) return null;
  const ans = {};
  for(const k of Object.keys(v.ans)){
    const n = Number(k), a = v.ans[k];
    if(!isInt(n, 0, items.length - 1) || String(n) !== k) return null;
    if(a !== -1 && (isMc(items[n].qid) ? !isInt(a, 0, 3) : typeof a !== "boolean")) return null;   // -1은 패스
    ans[n] = a;
  }
  const out = {mode:v.mode, title:v.title, items, i:v.i, ans, startedAt: Number.isFinite(v.startedAt) ? v.startedAt : 0};
  if(isInt(v.total, items.length, 1000)) out.total = v.total;   // 중간에 그만둔 경우 원래 문항 수
  // 패스 취소용 {i: 패스한 문항 번호, prev: 패스 전 기록 또는 null}. 그 문항이 패스 상태일 때만
  if(isObj(v.passUndo) && isInt(v.passUndo.i, 0, items.length - 1) && ans[v.passUndo.i] === -1 &&
    (v.passUndo.prev === null || rec(v.passUndo.prev))) out.passUndo = {i: v.passUndo.i, prev: v.passUndo.prev === null ? null : rec(v.passUndo.prev)};
  // 찍어서 맞힘 표시 {문항 번호: true}. 답한 문항만
  if(isObj(v.guess)){
    const g = {};
    Object.keys(v.guess).forEach(k => { const n = Number(k); if(String(n) === k && own(ans, k) && v.guess[k] === true) g[n] = true; });
    if(Object.keys(g).length) out.guess = g;
  }
  return out;
}
const oneOf = (v, list, d) => list.indexOf(v) >= 0 ? v : d;

// 날짜별 풀이 수 {"YYYY-MM-DD": {n, c, u, a:{영역id: [n, c]}, o:{영역id: [n, c]}}}. n 푼 수, c 맞힌 수, u 처음 푼 문제 수.
// a는 영역별 4지선다, o는 영역별 OX(OX 퀴즈 목록의 추세선).
// 첫 화면 지표 띠(연속 학습일, 7일 추세)에 쓴다. 최근 DAYS_KEEP일만 남기고, 형식이 틀린 날은 버린다.
// hasArea(id): 알려진 영역 id인지
const DAY = /^\d{4}-\d{2}-\d{2}$/, DAYS_KEEP = 400;
function days(v, hasArea){
  const out = {};
  if(!isObj(v)) return out;
  Object.keys(v).filter(k => DAY.test(k)).sort().slice(-DAYS_KEEP).forEach(k => {
    const d = v[k];
    if(!isObj(d) || !isInt(d.n, 0, MAX) || !isInt(d.c, 0, d.n) || !isInt(d.u, 0, d.n)) return;
    const pairs = m => {
      const r = {};
      if(isObj(m)) Object.keys(m).forEach(id => {
        const x = m[id];
        if(hasArea(id) && Array.isArray(x) && x.length === 2 && isInt(x[0], 0, MAX) && isInt(x[1], 0, x[0])) r[id] = [x[0], x[1]];
      });
      return r;
    };
    out[k] = {n:d.n, c:d.c, u:d.u, a:pairs(d.a), o:pairs(d.o)};
  });
  return out;
}
// 두 탭의 날짜별 기록: 날마다, 영역마다 큰 값. 한 탭이 늘린 수를 다른 탭이 덮어쓰지 않는다
function mergeDays(a, b){
  const out = {};
  Object.keys(a).concat(Object.keys(b)).forEach(k => {
    const x = a[k], y = b[k];
    if(!x || !y){ const s = x || y; out[k] = {n:s.n, c:s.c, u:s.u, a:Object.assign({}, s.a), o:Object.assign({}, s.o)}; return; }
    const both = (p, q) => {
      const r = {};
      p = p || {}; q = q || {};
      Object.keys(p).concat(Object.keys(q)).forEach(id => { const a = p[id] || [0, 0], b = q[id] || [0, 0]; r[id] = [Math.max(a[0], b[0]), Math.max(a[1], b[1])]; });
      return r;
    };
    out[k] = {n:Math.max(x.n, y.n), c:Math.max(x.c, y.c), u:Math.max(x.u, y.u), a:both(x.a, y.a), o:both(x.o, y.o)};
  });
  return out;
}

// 여러 탭이 같은 기록을 쓸 때 합친다(새 객체를 돌려준다).
// 문제별 기록은 더 최근(t가 큰) 것을 남긴다.
function mergeStats(a, b){
  const out = Object.assign({}, a);
  Object.keys(b).forEach(id => { const x = out[id], y = b[id]; if(!x || (y.t || 0) > (x.t || 0)) out[id] = Object.assign({}, y); });
  return out;
}
// 모의고사 이력: 회차와 문제별 출제 횟수 모두 큰 값
function mergeMock(a, b){
  const seen = Object.assign({}, a.seen);
  Object.keys(b.seen).forEach(id => { seen[id] = Math.max(seen[id] || 0, b.seen[id]); });
  return {runs: Math.max(a.runs, b.runs), seen};
}
// 쓰기 직전에 저장소 값을 다시 읽어 메모리 값과 합치고, fn으로 고친 뒤 쓴다. 다른 탭이 쓴 기록을 덮어쓰지 않는다.
// read: 저장소 원값 → 검증된 값, merge(저장소, 메모리), fn(합친 값) → 고친 값. 돌려준 값을 메모리 값으로 쓴다.
function update(store, key, read, merge, mem, fn){
  let cur = mem;
  try{ cur = merge(read(JSON.parse(store.getItem(key))), mem); }catch(e){}
  const next = fn ? (fn(cur) || cur) : cur;
  try{ store.setItem(key, JSON.stringify(next)); }catch(e){}
  return next;
}
const api = {stats, opts, mock, session, oneOf, own, mergeStats, mergeMock, update, days, mergeDays};
root.TuunsaState = api;
if(typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
