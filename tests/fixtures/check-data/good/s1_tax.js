// check-data 테스트용: 규격을 지킨 영역 파일(4지선다 1, OX 1)
window.QUIZ_DATA = window.QUIZ_DATA || {};
window.QUIZ_DATA["s1_tax"] = {id:"s1_tax", subject:1, title:"세제", examCount:7, questions:[
  {id:"s1_tax_001", type:"mc", q:"국세이면서 간접세인 것은?", choices:["소득세", "증권거래세", "취득세", "교육세"], answer:1,
   explain:"증권거래세는 국세 간접세다.", memo:["국세 간접세 → 증권거래세"], fig:["g1"],
   choiceNotes:[{term:"a", theory:"b", practice:""}, {term:"a", theory:"b", practice:""}, {term:"a", theory:"최소 4번의 등락", practice:""}, {term:"a", theory:"b", practice:""}]},
  {id:"s1_tax_ox001", type:"ox", q:"대물변제에는 증권거래세가 붙는다.", answer:true, explain:"유상양도다.",
   concept:"세액\n$ T = P × r", vars:{T:"세액", P:"양도가액", r:"세율"}}
]};
