'use strict';
const test=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const M=require('../assets/village-elections/manifest.json'),V=require('../scripts/village-reconciliation.cjs'),C=require('../history-village-core.js');
test('2016 and 2020 party ballots in Yilan and Hualien preserve their original geographic grain',()=>{
 for(const [y,n] of [[2016,18],[2020,19]])for(const [co,units,towns] of [['10002',233,12],['10015',176,13]]){
  const d=M.datasets.find(k=>k.id===y+'-legislative-party').counties.filter(k=>k.code===co);a.equal(d.length,1);
  const s=require(path.join('..',d[0].file));
  a.equal(s.candidates.length,n);a.ok(s.candidates.every(k=>k.listBallot===true));a.equal(s.units.length,units);
  a.deepEqual(C.validate(s),[]);a.deepEqual(V.reconcile(s),{checks:(n+4)*(towns+1),issues:[]});
  const combined=s.units.filter(k=>k.unitType==='combined');
  a.equal(combined.length,y===2016&&co==='10015'?1:0);
  for(const q of combined){a.equal(q.sourceCode,null);if(!s.mapRenderable)a.deepEqual(q.memberSourceCodes,[]);}
 }
});
