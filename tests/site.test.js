// 사이트 이름·문의처·고지 문구와 sync-site 산출물.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const SITE = require("../site.js");
const {outputs, setUrl} = require("../tools/sync-site.js");
const {loadConfig, ROOT} = require("../tools/lib.js");

test("조사: 받침 유무", () => {
  assert.strictEqual(SITE.josa("투운사 모의고사", "은", "는"), "는");
  assert.strictEqual(SITE.josa("금융책방", "은", "는"), "은");
  assert.strictEqual(SITE.josa("ABC", "을", "를"), "를");
});
test("문의 메일은 형식이 맞을 때만 링크로 쓴다", () => {
  assert.strictEqual(SITE.contact({CONTACT:null}), "");
  assert.strictEqual(SITE.contact({CONTACT:'a@b.co"><script>'}), "");
  assert.strictEqual(SITE.contactHtml({}), "문의 메일(준비 중)");
  assert.ok(SITE.contactHtml({CONTACT:"help@example.com"}).includes('href="mailto:help@example.com"'));
});
test("사례 문구: 기준일, 정정 요청 메일 링크", () => {
  const n = SITE.caseNote({CONTACT:"help@example.com", CASES_CHECKED:"2026-11-03"}, {title:"X"}, "문제 a");
  assert.ok(n.includes("기준일 2026-11-03"));
  assert.ok(n.includes("mailto:help@example.com?subject="));
  assert.ok(!SITE.caseNote({CASES_CHECKED:"bad"}, {}).includes("기준일"));
  assert.ok(SITE.caseNote({CASES_CHECKED:"2026-11-03"}, {checked:"2027-01-02"}).includes("기준일 2027-01-02"));
});
test("커밋된 정적 파일이 config.js와 맞다 (sync-site --check와 같음)", () => {
  const out = outputs(loadConfig());
  const diff = Object.keys(out).filter(f => fs.readFileSync(path.join(ROOT, f), "utf8") !== out[f]);
  assert.deepStrictEqual(diff, []);
});
test("이름·브랜드·주소를 바꾸면 모든 산출물에 반영되고 옛 값이 남지 않는다", () => {
  const cfg = Object.assign({}, loadConfig(), {SITE_NAME:"금융책방 투운사", BRAND:"금융책방", SITE_URL:"https://example.com/", CONTACT:"help@example.com"});
  const out = outputs(cfg);
  ["index.html", "privacy.html", "terms.html", "404.html", "manifest.webmanifest", "img/og.svg"].forEach(f => {
    assert.ok(!out[f].includes("투운사 모의고사"), f + "에 옛 이름이 남음");
    assert.ok(out[f].includes("금융책방"), f + "에 새 이름이 없음");
  });
  ["index.html", "privacy.html", "terms.html", "404.html", "robots.txt", "sitemap.xml"].forEach(f => assert.ok(!out[f].includes("jeongtai.github.io"), f + "에 옛 주소가 남음"));
  assert.ok(out["index.html"].includes('"publisher":{"@type":"Organization","name":"금융책방","url":"https://example.com/"'));
  assert.ok(out["robots.txt"].indexOf("주의") < 0, "루트 도메인이면 경고 없음");
  assert.ok(out["terms.html"].includes("help@example.com"));
  assert.ok(!("CNAME" in out), "CNAME은 --cname일 때만");
});
test("광고를 켜야 개인정보처리방침에 광고 쿠키 조항이 들어간다", () => {
  const base = loadConfig();
  assert.ok(!outputs(base)["privacy.html"].includes("광고 쿠키"));
  const on = Object.assign({}, base, {ADS:{provider:"adsense", client:"ca-pub-1234567890123456", slots:{}}});
  const p = outputs(on)["privacy.html"];
  assert.ok(p.includes("광고 쿠키") && p.includes("Google AdSense") && p.includes("google.com/settings/ads"));
  assert.ok(!p.includes("{{"));
});

test("브랜드: 제목은 \"사이트 | 브랜드\", 하단 고지와 약관·처리방침의 운영 주체는 브랜드", () => {
  const cfg = Object.assign({}, loadConfig(), {SITE_NAME:"투운사 모의고사", BRAND:"금시초문", BRAND_SUB:"금융자격증 문제풀이"});
  const out = outputs(cfg);
  assert.ok(out["index.html"].includes("<title>투운사 모의고사 | 금시초문</title>"));
  assert.ok(out["index.html"].includes("금시초문은 개인이 운영하는 비공식 학습 사이트"));
  assert.ok(out["privacy.html"].includes("<h1>금시초문 개인정보처리방침</h1>"));
  assert.ok(out["privacy.html"].includes("<title>개인정보처리방침 · 투운사 모의고사 | 금시초문</title>"));
  assert.ok(out["terms.html"].includes("이 약관은 금시초문(이하"));
  assert.ok(out["terms.html"].includes(")을 이용하는"));
  assert.ok(out["tools/hub/index.html"].includes("<title>금시초문 | 금융자격증 문제풀이</title>"));
  assert.strictEqual(SITE.fullName({SITE_NAME:"A"}), "A");
});
test("허브 초안: 도메인 루트 기준 링크·robots, CNAME은 만들지 않는다", () => {
  const cfg = Object.assign({}, loadConfig(), {SITE_URL:"https://geumsi.com/tuunsa/"});
  const out = outputs(cfg);
  assert.ok(out["tools/hub/index.html"].includes('href="/tuunsa/"'));
  assert.ok(out["tools/hub/index.html"].includes('<link rel="canonical" href="https://geumsi.com/">'));
  assert.ok(out["tools/hub/robots.txt"].includes("Sitemap: https://geumsi.com/tuunsa/sitemap.xml"));
  assert.ok(!Object.keys(out).some(f => /(^|\/)CNAME$/.test(f)), "CNAME은 --cname일 때 tools/hub에만");
  assert.ok(!fs.existsSync(path.join(ROOT, "CNAME")), "저장소 루트에 CNAME이 없어야 한다");
});
test("--url: config.js의 SITE_URL만 바꾸고, 잘못된 주소는 거절", () => {
  const src = fs.readFileSync(path.join(ROOT, "config.js"), "utf8");
  const next = setUrl(src, "https://geumsi.com/tuunsa/");
  assert.ok(next.includes('SITE_URL: "https://geumsi.com/tuunsa/"'));
  assert.strictEqual(next.replace('"https://geumsi.com/tuunsa/"', '"' + loadConfig().SITE_URL + '"'), src);
  assert.throws(() => setUrl(src, "http://geumsi.com/tuunsa/"));
  assert.throws(() => setUrl(src, "https://geumsi.com/tuunsa"));
  assert.throws(() => setUrl(src, 'https://x.com/"/'));
});

test("모든 정적 페이지와 허브에 CSP 메타와 iframe 방어가 들어간다", () => {
  const out = outputs(loadConfig());
  ["index.html", "privacy.html", "terms.html", "404.html", "tools/hub/index.html"].forEach(f => {
    assert.ok(out[f].includes(SITE.CSP_META), f + " CSP");
    assert.ok(out[f].includes("window.top!==window.self"), f + " 프레임 방어");
  });
  const ix = out["index.html"];
  assert.ok(ix.indexOf('src="state.js"') > 0 && ix.indexOf('src="state.js"') < ix.indexOf('src="app.js"'));
});
test("감싸였는지 판단: 확인할 수 없으면 감싼 것으로 본다", () => {
  const T = global.top, S = global.self;
  try{
    global.self = globalThis; global.top = {}; assert.strictEqual(SITE.framed(), true);
    global.top = globalThis; assert.strictEqual(SITE.framed(), false);
    Object.defineProperty(global, "top", {configurable:true, get(){ throw new Error("cross-origin"); }});
    assert.strictEqual(SITE.framed(), true);
  } finally { Object.defineProperty(global, "top", {configurable:true, writable:true, value:T}); global.self = S; }
});

test("README 사이트 주소도 --url 값으로 바뀐다", () => {
  const out = outputs(Object.assign({}, loadConfig(), {SITE_URL:"https://geumsi.github.io/tuunsa/"}));
  assert.ok(out["README.md"].includes("<!-- site:url -->https://geumsi.github.io/tuunsa/<!-- /site:url -->"));
  assert.ok(out["tools/hub/index.html"].includes('<link rel="canonical" href="https://geumsi.github.io/">'));
});
test("앱·도구 코드와 README는 docs/를 참조하지 않는다(docs/는 비공개)", () => {
  const files = ["app.js", "ads.js", "site.js", "state.js", "config.js", "index.html", "README.md", "style.css",
    "tools/lib.js", "tools/sync-site.js", "tools/build-pages.js", "tools/templates/privacy.html", "tools/templates/terms.html",
    "tools/templates/og.svg", "tools/hub/index.html", "tools/hub/SETUP.md", "img/og.svg"];
  const bad = files.filter(f => /docs\//.test(fs.readFileSync(path.join(ROOT, f), "utf8")));
  assert.deepStrictEqual(bad, []);
});
test("허브를 개인 jeongtai.github.io로 가정한 문구가 없다", () => {
  ["tools/sync-site.js", "tools/hub/SETUP.md", "config.js"].forEach(f => {
    const t = fs.readFileSync(path.join(ROOT, f), "utf8");
    assert.ok(!/허브[^\n]{0,20}jeongtai\.github\.io/.test(t), f);
  });
});
test("index.html: 그림·용어집·render.js를 app.js보다 먼저 읽는다", () => {
  const ix = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const at = f => ix.indexOf(`src="${f}"`);
  ["data/figures.js", "data/glossary.js", "render.js"].forEach(f => assert.ok(at(f) > 0 && at(f) < at("app.js"), f));
});

test("약관 제7조: 작성 원칙 수정안과 저작권 침해 신고 접수처(문의 메일이 없으면 준비 중)", () => {
  const cfg = loadConfig();
  const sec = t => t.slice(t.indexOf("5. 저작권 침해 신고"), t.indexOf("</ul>", t.indexOf("5. 저작권 침해 신고")));
  const none = outputs(Object.assign({}, cfg, {CONTACT:""}))["terms.html"];
  assert.ok(none.includes("공개된 법령·규정과 공식 자료를 바탕으로 운영자가 직접 새로 작성한 것입니다. 출제 범위를 확인하기 위해 시중 수험 자료를 참고했으나"));
  assert.ok(!none.includes("일반 금융 지식을 바탕으로 운영자가 직접 새로 작성"));
  assert.ok(!none.includes("일반 금융 지식"), "제6조 옛 문구(일반 금융 지식)가 약관에 없다");
  assert.ok(none.includes("현재 이 사이트에는 시험 시행기관의 기출문제가 없습니다.") && !none.includes("현재는 해당 없음"), "제7조 2항 둘째 항목 교체");
  assert.ok(sec(none).includes("<li>접수처: 문의 창구(준비 중)</li>"));
  const set = outputs(Object.assign({}, cfg, {CONTACT:"help@example.com"}))["terms.html"];
  assert.ok(sec(set).includes('접수처: <a href="mailto:help@example.com">help@example.com</a>') && !sec(set).includes("준비 중"));
});
test("앱 하단 출처 문구: 법률팀 수정안", () => {
  const {boot, text} = require("./harness.js");
  const v = text(boot({}).view());
  assert.ok(v.includes("출처: 공개된 법령·규정과 공식 자료를 바탕으로, 시중 수험 자료에서 확인한 출제 범위를 참고해 운영자가 직접 새로 작성한 연습문제입니다. 실제 기출문제가 아니며, 다른 교재나 문제집의 문제·보기·해설 문장을 옮기지 않았습니다. 2026년 법령 기준으로 확인했습니다."));
});

test("개인정보처리방침: 글꼴 제공자 조항 삭제(법률팀 10-4), Google Fonts 문구가 privacy·index·style에 없다", () => {
  ["privacy.html", "index.html", "style.css"].forEach(f => assert.ok(!fs.readFileSync(path.join(ROOT, f), "utf8").includes("Google Fonts"), f));
  const cfg = loadConfig(), off = outputs(Object.assign({}, cfg, {ADS:{provider:null}}))["privacy.html"];
  assert.ok(off.includes("방문 일시 (호스팅 사업자가 수집합니다. 제8조 참고)") && off.includes("<li>호스팅 사업자가 수집하는 정보: 해당 사업자의 처리방침에서"));
  assert.ok(!/글꼴/.test(off));
  const on = outputs(Object.assign({}, cfg, {ADS:{provider:"adsense", client:"ca-pub-1234567890123456", slots:{}}}))["privacy.html"];
  assert.ok(on.includes("(호스팅 사업자와 광고 사업자가 각자 수집합니다. 제8조 참고)") && on.includes("호스팅·광고 사업자가 수집하는 정보: 각 사업자의"));
  assert.ok(on.includes("<h3>3. 광고 쿠키") && on.includes("<h3>4. 맞춤형 광고 거부 방법</h3>") && on.includes("<h3>5. 유럽경제지역"));
});
