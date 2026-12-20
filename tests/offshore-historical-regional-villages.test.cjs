'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-village-core.js'),V=require('../scripts/village-reconciliation.cjs'),m=require('../assets/village-elections/manifest.json');
for(const [year,code,n,g,v,k] of [[2016,'09020',37,0,296,76],[2016,'09007',8,7,32,36],[2020,'09020',37,0,370,88],[2020,'09007',9,8,45,40]]){
 test(year+' '+code+': original regional returns preserve combined geography and reconcile',()=>{
  const d=m.datasets.find(x=>x.id===year+'-legislative-regional'), f=d.counties.find(x=>x.code===code);
  assert.equal(d.coverage.status,'partial');assert.equal(d.coverage.includedCounties,d.counties.length);assert.equal(new Set(d.counties.map(x=>x.code)).size,d.counties.length);
  const s=require('../'+f.file);assert.equal(s.mapRenderable,false);assert.equal(s.ballot,'regional');
  assert.equal(s.units.length,n);assert.equal(s.units.filter(u=>u.unitType==='combined').length,g);assert.equal(s.units.reduce((a,u)=>a+u.votes.length,0),v);assert.deepEqual(C.validate(s),[]);
  assert.deepEqual(V.reconcile(s),{checks:k,issues:[]});assert(s.candidates.every(c=>c.candidacyRef===c.id&&typeof c.officialElected==='boolean'&&c.listBallot===false));assert.equal(s.candidates.filter(c=>c.officialElected).length,1);
  for(const u of s.units)if(u.unitType==='combined'){assert.equal(u.sourceCode,null);assert.deepEqual(u.memberSourceCodes,[])}
  const mut=structuredClone(s);mut.units[0].votes[0][1]++;assert(C.validate(mut).length);assert(V.reconcile(mut).issues.length);
 });
}
