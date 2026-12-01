// overlap 테스트용 데이터. 원문 복사 3곳(해설, 보기별 해설, 계산기 키 순서)과 제외 대상 4가지
window.QUIZ_DATA = window.QUIZ_DATA || {};
window.QUIZ_DATA["s1_tax"] = {id:"s1_tax", subject:1, title:"세제", examCount:7, questions:[
  {id:"s1_tax_001", type:"mc", q:"짧은 겹침은 열네 글자 예시문장들은?", choices:["가", "나", "다", "라"], answer:0,
   explain:"정답이다. 증권거래세는, 주권을 유상으로 양도할 때 그 양도가액에 대하여 부과하는 국세다.",
   choiceNotes:[{term:"a"}, {theory:"듀레이션은 채권 현금흐름의 가중평균 회수기간이다."}, {}, {}]},
  {id:"s1_tax_ox001", type:"ox", q:"용어집과 법령 표기는 제외된다.", answer:true,
   explain:"우리 말로 쓴 해설이다.",
   practice:"Value at Risk의 줄임말로 최대예상손실을",
   concept:"채권가격과 수익률의 볼록한 관계 그림",
   memo:["자본시장법 제9조 제5항에 따른 전문투자자"]}
]};
