// 테스트 전용 가짜 OX 문항. data/에는 넣지 않는다. app.js 직전(harness beforeApp)이나 vm에서 실행한다.
// 실제 데이터의 OX 문항을 먼저 모두 빼고 가짜만 넣는다. 그래서 실제 OX 수가 늘거나 id가 겹쳐도 테스트 결과가 같다.
// s1_tax에 25문항(ox001~ox025, 홀수 번호는 정답 O, 짝수는 X), s3_bond에 1문항(정답 X). 나머지 영역은 OX 0개.
(function(){
  var D = window.QUIZ_DATA;
  Object.keys(D).forEach(function(a){
    if(D[a] && Array.isArray(D[a].questions)) D[a].questions = D[a].questions.filter(function(q){ return q.type !== "ox"; });
  });
  for(var i = 1; i <= 25; i++){
    var n = ("00" + i).slice(-3);
    D.s1_tax.questions.push({id:"s1_tax_ox" + n, type:"ox", q:"테스트 OX 문장 " + n + "은 맞다.", answer: i % 2 === 1,
      explain:"테스트 해설 " + n + ".", memo:["테스트 암기 " + n], practice:"테스트 실무 " + n + ".", ref:"테스트 단원"});
  }
  D.s3_bond.questions.push({id:"s3_bond_ox001", type:"ox", q:"채권 테스트 OX 문장.", answer:false, explain:"채권 테스트 해설.",
    concept:"채권 개념\n$ P = C/(1+y)", vars:{P:"채권가격", C:"현금흐름", y:"만기수익률"}});
})();
