'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-village-core.js'),V=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json');
for(const [y,c,n,k,checks] of [[2016,'09020',37,0,154],[2016,'09007',8,7,110],[2020,'09020',37,0,161],[2020,'09007',9,8,115]]){
 test(y+' '+c+': official reporting units are not split and reconcile to parents',()=>{
  const d=m.datasets.find(a=>a.id===y+'-legislative-party');assert.equal(d.coverage.status,'partial');assert.equal(d.coverage.includedCounties,d.counties.length);
  const codes=new Set(d.counties.map(x=>x.code));assert.equal(codes.size,d.counties.length);
  for(const fixed of ['10016','09020','09007'])assert(codes.has(fixed));
  const f=d.counties.find(a=>a.code===c).file,s=require('../'+f);
  assert.equal(s.units.length,n);assert.equal(s.units.filter(u=>u.unitType==='combined').length,k);
  if(k)for(const u of s.units.filter(u=>u.unitType==='combined')){assert.equal(u.sourceCode,null);assert.deepEqual(u.memberSourceCodes,[]);assert.match(u.nameOfficial,/、/);assert.equal(u.boundaryStatus,'missing');}
  assert.equal(s.mapRenderable,false);assert.deepEqual(C.validate(s),[]);assert.deepEqual(V.reconcile(s),{checks,issues:[]});
  const mutant=structuredClone(s);mutant.units[0].votes[0][1]++;assert(C.validate(mutant).length);assert(V.reconcile(mutant).issues.length);
 });
}
