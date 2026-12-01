---
name: 금시초문 · 투운사 모의고사
description: 증권사 리서치 리포트 첫 장처럼 학습 상태를 읽는 문제풀이 사이트
colors:
  report-navy: "#15325b"
  bar-ink: "#ffffff"
  bar-mute: "#c3cede"
  paper-gray: "#eef1f5"
  paper-white: "#ffffff"
  paper-tint: "#f4f6f9"
  ink: "#1b2330"
  ink-muted: "#566170"
  rule-line: "#d5dbe4"
  rule-strong: "#8792a2"
  navy-tint: "#e7edf5"
  action-orange: "#e8822a"
  action-orange-deep: "#d97621"
  action-ink: "#1b1f27"
  correct-green: "#1a7f45"
  correct-tint: "#e5f3ea"
  wrong-red: "#c62828"
  wrong-tint: "#fbeaea"
  caution-amber: "#8a5a00"
  caution-tint: "#f8f1e3"
typography:
  display:
    fontFamily: "Pretendard, Pretendard Variable, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Pretendard, Pretendard Variable, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Pretendard, Pretendard Variable, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Pretendard, Pretendard Variable, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Pretendard, Pretendard Variable, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0em"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.9rem"
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: "0em"
rounded:
  xs: "4px"
  md: "6px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
components:
  button-primary:
    backgroundColor: "{colors.action-orange}"
    textColor: "{colors.action-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.action-orange-deep}"
    textColor: "{colors.action-ink}"
  button-secondary:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.report-navy}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "48px"
  chip:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  tag:
    backgroundColor: "{colors.paper-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "0 8px"
    height: "24px"
  badge-next:
    backgroundColor: "{colors.action-orange}"
    textColor: "{colors.action-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "0 8px"
    height: "24px"
  badge-weak:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.wrong-red}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "0 8px"
    height: "24px"
  badge-done:
    backgroundColor: "{colors.correct-green}"
    textColor: "{colors.bar-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "0 8px"
    height: "24px"
  badge-on:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "0 8px"
    height: "24px"
  badge-no:
    backgroundColor: "{colors.paper-tint}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "0 8px"
    height: "24px"
  card:
    backgroundColor: "{colors.paper-white}"
    rounded: "{rounded.md}"
    padding: "16px"
  card-side:
    backgroundColor: "{colors.paper-white}"
    rounded: "{rounded.md}"
    padding: "20px"
  choice:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "14px 16px"
    height: "56px"
  choice-hover:
    backgroundColor: "{colors.navy-tint}"
    textColor: "{colors.ink}"
  choice-correct:
    backgroundColor: "{colors.correct-tint}"
    textColor: "{colors.ink}"
  choice-wrong:
    backgroundColor: "{colors.wrong-tint}"
    textColor: "{colors.ink}"
  verdict-good:
    backgroundColor: "{colors.correct-tint}"
    textColor: "{colors.correct-green}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  verdict-bad:
    backgroundColor: "{colors.wrong-tint}"
    textColor: "{colors.wrong-red}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  segment:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
  segment-checked:
    backgroundColor: "{colors.report-navy}"
    textColor: "{colors.bar-ink}"
  nav-tab:
    backgroundColor: "{colors.report-navy}"
    textColor: "{colors.bar-mute}"
    padding: "0 16px"
    height: "44px"
  nav-tab-active:
    backgroundColor: "{colors.report-navy}"
    textColor: "{colors.bar-ink}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
---

# Design System: 금시초문 · 투운사 모의고사

## Overview

**Creative North Star: "리서치 리포트 첫 장"**

증권사 리서치 리포트의 첫 장을 매일 받아 보듯, 오늘의 학습 상태를 숫자와 상태 배지로 먼저 읽는 화면이다. 남색 상단 바가 쉘을 소유하고, 그 아래는 흰 작업면과 연회색 보조면 위에 1px 괘선으로 줄을 그은 표·목록·해설이 놓인다. 장식과 그림자는 없다. 정보는 괘선, 틴트, 굵기, 색 세 가지(주황·초록·빨강)의 자리로만 구분한다.

밀도는 리포트 본문이다. 본문 15px, 줄간격 1.6, 8px 그리드. 숫자는 모두 tabular로 정렬되어 열이 맞는다. 글꼴은 시스템 고딕 스택만 쓰고 웹폰트를 내려받지 않는다(정적 사이트, 빌드 없음). 주황은 누를 수 있는 1차 행동과 "이어서" 배지에만 쓰이며, 그 희소함이 "지금 할 일"을 가리킨다. 정오는 초록·빨강 상태색이 배지와 보기 틴트로 서고, 판정 도장 같은 과장은 없다.

**Key Characteristics:**
- 남색(#15325b) 상단 바 + 흰 작업면 + 연회색 바탕의 3층 구조
- 1px 괘선과 2px 남색 머리줄로 구분하는 표·목록, 그림자 없음
- 주황 1차 행동 버튼 하나, 나머지 버튼은 흰 바탕 1px 테두리
- 5가지 상태 배지(이어서·약점·완료·진행·미시작)가 영역 행과 문제 화면 상단에서 이어짐
- 시스템 고딕 스택, tabular 숫자, 모서리 6px(작은 배지 4px)

## Colors

남색 하나가 쉘·강조·숫자를 맡고, 주황이 행동, 초록·빨강이 정오를 맡는 절제된 리포트 팔레트다.

### Primary
- **Report Navy** (report-navy): 상단 바 배경, 링크·포커스 링, 과목 머리줄 2px 밑선, 진행 막대, 추세선, 큰 숫자 색. 라이트에서는 `--bar`·`--accent`·`--num`이 모두 이 값이며, 다크에서는 바는 그대로 두고 강조·숫자만 밝은 남색(#9dbbe6, #e4e9f0)으로 갈라진다.
- **Navy Tint** (navy-tint): 보기 hover 배경, 암기 상자, 첫 방문 소개의 숫자 칩 배경.

### Secondary
- **Action Orange** (action-orange): 1차 행동 버튼(이어서 풀기, 모의고사 시작, 다음 문제)과 "이어서" 배지에만. 글자는 흰색이 아니라 거의 검정(action-ink)이다. 주황 위 흰 글자는 AA 대비가 나오지 않아 빌드에서 어두운 글자로 확정했다.
- **Action Orange Deep** (action-orange-deep): 1차 버튼 hover.

### Tertiary
- **Correct Green** (correct-green): 완료 배지 배경, 정답 보기 테두리·번호, 판정 줄 글자, 지표 "좋아짐" 델타, O 버튼 글자. 방향 계약의 #1e8e4e보다 어두운 값으로 빌드에서 확정했다(흰 글자 AA).
- **Wrong Red** (wrong-red): 약점 배지 테두리·글자, 오답 보기, 판정 줄, 불합격 표시, X 버튼 글자.
- **Caution Amber** (caution-amber): 그림(data/figures.js) 안 주의 색에만 쓰인다. UI 컴포넌트에는 아직 없다.
- 각 상태색에는 옅은 틴트(correct-tint, wrong-tint, caution-tint)가 짝으로 있어 보기 배경과 판정 줄 배경을 맡는다.

### Neutral
- **Paper Gray** (paper-gray): 페이지 바탕. 카드가 흰색으로 떠 보이는 근거.
- **Paper White** (paper-white): 카드·버튼·표 작업면, 지표 띠.
- **Paper Tint** (paper-tint): 개념·실무 상자, 미시작 배지, 번호 칩, 영역 행 hover.
- **Ink** (ink): 본문 글자, 토스트 배경.
- **Ink Muted** (ink-muted): 라벨, 메타, 보조 설명, 링크 버튼.
- **Rule Line** (rule-line): 모든 1px 괘선, 카드 테두리, 진행 막대 바탕.
- **Rule Strong** (rule-strong): 버튼·보기·OX 버튼 테두리, 진행 배지 테두리, 표 머리 없는 그림 선.
- **Bar Ink / Bar Mute** (bar-ink, bar-mute): 남색 바 위 글자와 비활성 탭 글자. 바 안의 구분선은 흰색 24% 투명.

### Named Rules
**The One Orange Rule.** 한 화면에 주황은 1차 행동 버튼과 "이어서" 배지뿐이다. 장식·아이콘·링크에 주황을 쓰지 않는다.
**The Color-Plus-Word Rule.** 상태는 색과 글자를 함께 쓴다. 배지에는 반드시 글자가 있고, 정오 보기에는 "정답"·"내 선택" 표식이 붙는다. 색만으로 전달하지 않는다.
**The Navy Owns the Shell Rule.** 상단 바와 탭은 다크 모드에서도 남색 그대로다. 작업면만 어두워진다.

## Typography

**Display Font:** Pretendard (설치돼 있을 때만) → -apple-system, Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, system-ui
**Body Font:** 같은 스택
**Label/Mono Font:** ui-monospace, SFMono-Regular, Menlo (공식 줄·키보드 키에만)

**Character:** 웹폰트를 내려받지 않는 시스템 고딕. 굵기(400/600/700/800)와 크기 단계로만 위계를 세우고, 숫자는 전부 tabular-nums라 지표 띠와 표의 열이 맞는다. 한글은 word-break: keep-all로 단어 단위로 줄바꿈한다.

### Hierarchy
- **Display** (800, 1.75rem → 900px 이상 2.25rem, 1.2, -0.02em): 지표 띠의 세 숫자. 결과 화면 점수는 같은 굵기에 3rem/1 한 곳뿐이다.
- **Headline** (800, 1.375rem, 1.4, -0.02em): 첫 방문 소개 제목, 법률 페이지 h1. 사이드 카드 제목 "채권투자운용"은 1.25rem.
- **Title** (700, 1.125rem, -0.01em): 기본 h2. 과목 머리줄·카드 제목은 1rem, 문제 지문은 1.0625rem/1.65.
- **Body** (400, 0.9375rem, 1.6): 본문·보기·버튼 글자. 해설은 1.75 줄간격. 보조 본문 0.875rem, 작은 글 0.8125rem.
- **Label** (600~700, 0.75rem, 1.3): 배지, 태그, 표 머리, 지표 라벨, 해설 소제목(남색 700), 추세 델타. 대문자 변환이나 자간 벌림은 쓰지 않는다.
- **Mono** (600, 0.9rem, 1.6): 개념 상자 안 공식 줄(가운데 정렬, 가로 스크롤), `kbd` 키.

### Named Rules
**The Tabular Rule.** 숫자가 들어가는 모든 곳은 tabular-nums다. body에서 한 번 켜고 끄지 않는다.
**The No-Kicker Rule.** 소제목 위에 작은 대문자 라벨이나 자간 벌린 눈썹 글을 두지 않는다. 섹션 구분은 남색 2px 밑선과 괘선으로 한다.

## Layout

쉘은 폭 1200px 가운데 정렬, 좌우 여백 16px(`--gut`). 남색 바는 sticky이고 폰(900px 미만)에서는 워드마크 줄 아래 탭 4개가 1px 반투명 선으로 나뉘어 전폭 4열 격자로 내려간다. 900px 이상에서 탭은 워드마크 옆 가로 줄이 되고 도구 버튼은 오른쪽 끝으로 간다.

첫 화면은 넓은 2단이다. 지표 띠가 전폭(흰 면, 아래 1px 괘선)으로 깔리고 그 아래 본문이 `minmax(0,2fr) minmax(300px,1fr)` 두 열로 나뉜다. 왼쪽은 과목 묶음 목록, 오른쪽은 이어서 풀기 카드·바로가기 목록·옵션 카드가 16px 간격으로 쌓인다. 폰에서는 오른쪽 열이 먼저 1열로 올라온다. 영역 한 줄은 폰에서 2×2 격자(이름/배지, 메타/추세선), 데스크톱에서 6열 표(이름 · 64 · 72 · 64 · 64 · 64px)로 펼쳐지고 표 머리 줄이 나타난다.

첫 화면 외 모든 화면(문제·결과·공식·계산기·법률·정적 문제 페이지)은 읽기 폭 760px 가운데 정렬이다. 문제 화면의 이전·다음 버튼 줄은 바닥에 sticky로 붙고 safe-area 아래 여백을 더한다. 광고 슬롯은 해설 아래 40px 띄우고 괘선으로 끊는다.

리듬은 8px 그리드다. 카드 안쪽 16px(사이드 카드·문제 카드 데스크톱 20~24px), 요소 사이 8px, 섹션 사이 24px, 큰 단락 32~40px. 모든 누르는 것은 44px 이상이고 1차 버튼은 48px, 문제 화면 다음 버튼은 52px, OX 버튼은 엄지용 88px이다. 폰 좁은 폭(360px 이하)에서는 부제를 숨기고, 낮은 높이(500px 이하)에서는 sticky를 푼다.

## Elevation & Depth

그림자가 없다. 깊이는 세 층의 면 색(바탕 연회색 → 카드 흰색 → 상자 연회색 틴트)과 1px 괘선으로만 표현한다. 남색 바는 색 자체로 쉘임을 말하고, 카드는 흰 면과 1px 테두리로 바탕에서 구분된다. 토스트만 짙은 잉크 색 면으로 떠 있고 역시 그림자는 없다. 공식 줄이 가로로 넘칠 때 가장자리에 그라디언트 힌트를 두는데, 이는 스크롤 가능 표시이지 입체 표현이 아니다.

### Named Rules
**The Flat Paper Rule.** box-shadow를 쓰지 않는다. 떠 보여야 하면 면 색을 한 단계 바꾸거나 괘선을 긋는다.
**The Ruled-Line Rule.** 목록 행·표 행·해설 단락은 1px 연회색 괘선으로 나눈다. 과목 머리줄과 표 머리만 2px 남색 밑선이다.

## Shapes

작은 사각 모서리다. 카드·버튼·보기·상자는 6px, 배지·태그·번호 칩·공식 줄·키보드 키는 4px. 완전 둥근 알약이나 원은 쓰지 않는다. 테두리는 항상 1px이고 색만 바뀐다(기본 괘선 → 상호작용 요소는 강한 괘선 → 상태는 초록/빨강/남색). 한쪽만 두꺼운 테두리나 왼쪽 색 띠는 없고, 활성 탭만 아래 3px 흰 밑선을 가진다. 추세선은 1.5px(지표 띠 2px) 둥근 끝 선이며 기록이 없으면 점선이다.

## Components

### Buttons
흰 면 위 1px 테두리의 문서 버튼이고, 주황 하나만 눌러 달라고 말한다.
- **Shape:** 작은 사각 모서리(6px), 최소 높이 48px, 안쪽 8px 16px, 글자 700 0.9375rem.
- **Primary:** 주황 배경·주황 테두리에 거의 검정 글자(action-ink). 이어서 풀기, 모의고사 시작, 다음 문제, 다시 풀기. 한 화면에 하나.
- **Hover / Focus:** Primary는 짙은 주황. Secondary는 테두리와 글자가 남색으로 바뀐다. 포커스는 2px 남색 외곽선, 2px 띄움(남색 바 안에서는 흰색). transition 없음.
- **Secondary:** 흰 배경, 강한 괘선 1px, 잉크 글자. `block`은 전폭. **Ghost**는 배경 투명. **패스 버튼**은 회색 글자에 연한 괘선. 비활성은 45% 투명.
- **Link button:** 밑줄 친 회색 작은 글자, 높이 44px, hover 시 남색.

### Chips
- **Style:** 흰 배경, 1px 연한 괘선, 6px 모서리, 높이 44px, 0.8125rem 600. 바로가기(계산 문제, 공식, OX 퀴즈, 업무모드).
- **State:** hover 시 테두리·글자 남색. 선택 상태 없음.

### Tags
- **Style:** 연회색 틴트 배경, 1px 괘선, 4px 모서리, 높이 24px, 0.75rem 600. 문제 화면 상단의 영역명·"계산"·"OX" 분류.

### Status Badges (signature)
영역 행과 문제 화면 상단에 같은 줄로 이어지는 상태 표시. 높이 24px, 최소 폭 52px, 4px 모서리, 0.75rem 700, 항상 글자 포함.
- **이어서** (badge-next): 주황 채움, 어두운 글자. 다음에 풀 곳.
- **약점** (badge-weak): 흰 바탕, 빨강 테두리·글자.
- **완료** (badge-done): 초록 채움, 흰 글자.
- **진행** (badge-on): 흰 바탕, 강한 괘선 테두리, 잉크 글자. 풀다 만 영역.
- **미시작** (badge-no): 연회색 틴트, 연한 괘선, 회색 글자.
- 상태가 바뀌면 1.25배에서 제자리로 0.5s 줄어드는 애니메이션 한 번(prefers-reduced-motion에서는 없음).

### Cards / Containers
- **Corner Style:** 6px.
- **Background:** 흰색. 해설 안 개념·실무·계산 상자는 연회색 틴트, 암기 상자는 남색 틴트에 남색 24% 테두리.
- **Shadow Strategy:** 없음(Elevation 참조).
- **Border:** 1px 연한 괘선.
- **Internal Padding:** 16px 기본, 사이드 카드 20px, 문제 카드 600px 이상 24px, 결과 24px.

### KPI Cell (signature)
지표 띠의 한 칸. 위에 0.75rem 회색 라벨, 아래 800 굵기 큰 남색 숫자와 단위(0.8125rem 회색), 어제 대비 델타(좋아짐 초록·나빠짐 빨강 0.75rem 700, 변화 없음은 회색 600에 60% 투명), 7일 추세선(최대 120px, 2px 남색), 맨 아래 0.75rem 주석. 칸 사이는 1px 세로 괘선.
- **폰(900px 미만):** 세 칸이 3열로 나란하고, 델타는 세 칸 모두 숫자 아래 제 줄(줄간격 1.4)로 내려가 칸마다 기준선이 같다. 추세선은 그 아래 칸 폭에 맞춰 줄어든다.
- **데스크톱(900px 이상):** 숫자가 2.25rem으로 커지고 델타는 숫자·단위 바로 오른쪽에 붙는다. 추세선은 숫자 오른쪽 칸으로 가고, 네 번째 240px 칸에 1px 괘선으로 나뉜 기준일·시험 구조 메타가 붙는다.

### Choice (inputs)
- **Style:** 흰 배경, 강한 괘선 1px, 6px 모서리, 14px 16px, 최소 56px. 왼쪽 24px 번호 칩(연회색 틴트, 4px).
- **Hover:** 테두리 남색, 배경 남색 틴트.
- **Correct / Wrong:** 테두리와 번호 칩이 초록/빨강으로 채워지고 배경은 해당 틴트. 오른쪽에 currentColor 1px 테두리의 "정답"/"내 선택" 표식. 답한 뒤 고르지 않은 보기는 회색 글자.
- **OX:** 2열, 높이 88px, 2.25rem 800 글자. O는 초록, X는 빨강 글자. 답한 뒤 고르지 않은 쪽은 회색.
- **Segmented control:** 3열 44px, 선택 시 남색 채움·흰 글자. 체크박스는 18px 브라우저 기본에 accent-color 남색.

### Verdict Strip
판정 도장 대신 상태색 한 줄. 12px 16px, 1px 테두리, 왼쪽 32px 정사각 표식(초록/빨강 채움에 ○/× 흰 글자), 1.0625rem 700 글자, 오른쪽 끝에 정답 번호. 패스한 문제는 회색 표식·연회색 틴트.

### Navigation
- 남색 바 안 탭 4개. 0.875rem(데스크톱 0.9375rem) 600, 비활성은 bar-mute, hover·활성은 흰색, 활성은 아래 3px 흰 밑선. 높이 44px.
- 워드마크는 1.25rem 800 자간 -0.03em, 옆에 1px 반투명 선으로 나뉜 부제 0.875rem.
- 도구 버튼은 44px 정사각, 반투명 1px 테두리, hover 흰색 8%. 업무모드 켜짐은 흰 채움·남색 아이콘.

### Table
`.sc` 결과 표: 0.875rem, 머리 0.75rem 600 회색에 2px 남색 밑선, 행마다 1px 괘선, 숫자 열 오른쪽 정렬, 8px 안쪽. 영역 목록도 같은 문법(데스크톱 6열).

### Explanation Blocks
리포트 본문. 위 1px 괘선 뒤 1.75 줄간격. 소제목은 0.8125rem 700 남색. 개념·실무·계산 상자(연회색 틴트), 암기 상자(남색 틴트), 실제 사례 상자(흰 면, 남색 테두리 태그), 보기별 해설(정답 카드는 초록 테두리, "용어/이론/실무" 2.6em 라벨 열).

## Do's and Don'ts

### Do:
- **Do** 주황은 한 화면에 1차 행동 버튼 하나와 "이어서" 배지에만 쓴다.
- **Do** 상태 배지에는 반드시 글자를 넣고, 다섯 상태(이어서·약점·완료·진행·미시작) 밖의 색을 만들지 않는다.
- **Do** 새 면은 바탕 연회색(#eef1f5) → 카드 흰색 → 상자 틴트(#f4f6f9)의 3층 안에서 고르고, 구분은 1px 괘선으로 한다.
- **Do** 모서리는 6px, 작은 배지·칩은 4px. 숫자는 tabular, 누르는 것은 44px 이상.
- **Do** 다크 모드 값은 `--surface`·`--ink` 계열 변수로만 받고, 남색 바는 그대로 둔다. 그림은 currentColor와 `--fg`·`--accent` 변수로 그린다.
- **Do** 새 CSS는 `:root` 변수만 참조한다. 업무모드(`data-work`)는 변수 재정의로만 색을 바꾸므로 하드코딩 색은 깨진다.

### Don't:
- **Don't** box-shadow, 그라디언트 버튼, 왼쪽 색 띠, 한쪽만 두꺼운 테두리를 쓰지 않는다.
- **Don't** 웹폰트를 내려받거나 디스플레이 서체를 추가하지 않는다. 시스템 고딕 스택만.
- **Don't** 주황 위에 흰 글자를 놓지 않는다(AA 미달). 1차 버튼 글자는 action-ink.
- **Don't** 판정 도장·큰 아이콘·이모지로 정오를 표현하지 않는다. 배지·틴트·"정답/내 선택" 표식으로 선다.
- **Don't** 소제목 위 눈썹 글(kicker), 대문자 자간 라벨, 알약형 완전 둥근 모서리를 쓰지 않는다.
- **Don't** 지표 띠 밖에서 2.25rem 이상 숫자를 쓰지 않는다. 결과 점수(3rem) 한 곳이 유일한 예외다.
