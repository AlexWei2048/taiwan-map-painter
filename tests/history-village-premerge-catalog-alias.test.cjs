'use strict';
const {test}=require('node:test'),A=require('node:assert/strict');
const {catalog}=require('../scripts/village-evaluation.cjs'),matrix=require('../reports/data-completeness.matrix.json'),report=require('../reports/village-evaluation.json');
test('pre-2010 original Kaohsiung scopes match admitted historical returns, not merged city geography',()=>{
 const records=report.regular.filter(r=>r.file&&/^\d{4}-/.test(r.id)),next=catalog(matrix,{contests:[]},records);
 const cases=[['mayor',1994],['mayor',1998],['mayor',2002],['council',1994],['council',2006]];
 for(const [office,year] of cases){
  const id=year+'-'+office+'-regional:64000',falseScope=['village-scope',office,year,'原高雄市'].join(':');
  A.equal(next.regular.filter(r=>r.id===id).length,1);
  A.equal(next.regular.some(r=>r.id===falseScope),false);
  const modernAlias=['village-scope',office,year,'高雄市'].join(':');
  A.equal(next.regular.find(r=>r.id===modernAlias)?.state,'na');
 }
 A.equal(next.regular.filter(x=>x.file&&/^\d{4}-/.test(x.id)).length,records.length);
 // The still missing old city mayor 2006 must not be erased by the reclassification.
 A.equal(next.regular.find(x=>x.id==='village-scope:mayor:2006:原高雄市')?.state,'missing');
});
