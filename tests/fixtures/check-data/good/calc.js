// check-data 테스트용: 계산 문제(area로 영역에 합쳐진다)
window.CALC_DATA = {mockQuota:{}, questions:[
  {id:"s1_tax_c01", area:"s1_tax", type:"mc", q:"세액은?", choices:["1", "2", "3", "4"], answer:0, explain:"1이다.",
   calc:{formula:"T = P × r", steps:["`1` `×` `1`"]}, vars:{T:"세액", P:"양도가액", r:"세율"}}
]};
