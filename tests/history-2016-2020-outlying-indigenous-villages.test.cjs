'use strict';
const test=require('node:test'), a=require('node:assert/strict'),path=require('node:path');
const m=require('../assets/village-elections/manifest.json'), V=require('../scripts/village-reconciliation.cjs'), C=require('../history-village-core.js');
const exact=[
[2016,'plains','09007',8,7,1,13,85],
[2016,'mountain','09007',8,7,0,10,70],
[2020,'plains','09007',9,8,0,10,70],
[2020,'mountain','09007',9,8,0,11,75],
[2020,'plains','09020',37,0,31,10,98],
[2020,'mountain','09020',37,0,31,11,105]
];
test('2016/2020 outlying Indigenous returns retain each original scope and independent ballot',()=>{
 for(const [y,ballot,code,n,combined,zeros,candidates,checks] of exact){
  const dataset=m.datasets.find(d=>d.id===y+'-legislative-'+ballot);
  const filing=dataset.counties.filter(c=>c.code===code);
  a.equal(filing.length,1);
  const data=require(path.join('..',filing[0].file));
  a.deepEqual(C.validate(data),[]);a.deepEqual(V.reconcile(data),{issues:[],checks});
  a.equal(data.units.length,n);a.equal(data.candidates.length,candidates);
  a.equal(data.units.filter(x=>x.statistics.registered_voters===0).length,zeros);
  a.equal(data.units.filter(x=>x.unitType==='combined').length,combined);
  for(const row of data.units){a.equal(row.votes.length,candidates);if(row.unitType==='combined'){a.equal(row.sourceCode,null);if(data.mapRenderable===false)a.deepEqual(row.memberSourceCodes,[]);}if(data.mapRenderable===false)a.equal(row.boundaryStatus,'missing');}
 }
 for(const ballot of ['plains','mountain']){
  const d=m.datasets.find(d=>d.id==='2020-legislative-'+ballot); const fugue=d.counties.find(x=>x.code==='10016');
  a.equal(fugue.units,96);
 }
});
