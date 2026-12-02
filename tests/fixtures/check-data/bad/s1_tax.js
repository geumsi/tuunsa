// check-data 테스트용: 규격 위반(OX에 보기, em dash, 보기 번호 참조, 공식 줄인데 vars 없음)
window.QUIZ_DATA = window.QUIZ_DATA || {};
window.QUIZ_DATA["s1_tax"] = {id:"s1_tax", subject:1, title:"세제", examCount:7, questions:[
  {id:"s1_tax_ox001", type:"ox", q:"문장", answer:true, choices:["O", "X"], explain:"해설 — 설명"},
  {id:"s1_tax_001", type:"mc", q:"고르면?", choices:["① 가", "나", "다", "라"], answer:0, explain:"해설\n· 가격 = 현금흐름 × 금리"}
]};
