'use strict';
const test=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const M=require('../assets/village-elections/manifest.json'),V=require('../scripts/village-reconciliation.cjs'),C=require('../history-village-core.js');
test('2020 Yilan and Hualien village ballots preserve exact separate scopes',()=>{
 for(const [b,candidates] of [['regional',6],['plains',10],['mountain',11]])for(const [co,n,t] of [['10002',233,12],['10015',176,13]]){
  const d=M.datasets.find(k=>k.id==='2020-legislative-'+b).counties.filter(k=>k.code===co);a.equal(d.length,1);
  const s=require(path.join('..',d[0].file));
  a.equal(s.candidates.length,candidates);a.equal(s.units.length,n);
  a.deepEqual(C.validate(s),[]);
  a.deepEqual(V.reconcile(s),{checks:(candidates+4)*t+(b==='regional'?4:candidates+4),issues:[]});
  a.equal(s.units.filter(k=>k.unitType==='village').length,n);
  a.equal(s.units.filter(k=>k.statistics.registered_voters===0).length,co==='10002'?({regional:0,plains:21,mountain:17}[b]):b==='mountain'?1:0);
 }
});
