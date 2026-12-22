'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
for(const [code,units,towns,checks,votes,stats,basis] of [
 ['63000',456,12,117,[5611,577096,244342,580663,6158],[2164155,1427225,1413870,13355],'certified_recount'],
 ['10015',176,13,98,[121297,43879,4420],[268817,174376,169596,4780],undefined]
]){
 test(`2018 ${code} village values reconcile without claiming historical maps`,()=>{
  const d=m.datasets.find(x=>x.id==='2018-mayor-regional'), p=d.counties.find(x=>x.code===code);
  assert.ok(p,'target source must be in the runtime manifest');
  assert.deepEqual([p.units,p.villages,p.towns],[units,units,towns]);
  const s=require('../'+p.file);assert.deepEqual(C.validate(s),[]);
  assert.deepEqual(R.reconcile(s),{checks,issues:[]});
  assert.equal(s.tally_basis,basis);assert.ok(s.units.every(u=>u.tally_basis===basis&&u.unitType==='village'));
  assert.deepEqual(s.units.reduce((a,x)=>a.map((v,i)=>v+x.votes[i][1]),votes.map(()=>0)),votes);
  assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),stats);
  assert.equal(C.shardGeometrySelection(g,s).status, 'historical_reference');
  if(basis){const u=s.units.find(x=>x.sourceCode==='630000100015');assert.deepEqual(u.votes.map(x=>x[1]),[15,1474,490,1292,11]);}
 });
}
test('Visitor copy explicitly labels Taipei recount and keeps 2018 Pingtung geography pending',()=>{
 const ui=fs.readFileSync(path.join(__dirname,'../history-villages.js'),'utf8');
 assert.match(ui,/villageCertifiedRecount/);
 assert.match(ui,/2018 年台北市长选举：本表采用中选会公布的验票后结果/);
 assert.match(ui,/2018 年屏东县长选举的当届村里边界尚待核准/);
});
