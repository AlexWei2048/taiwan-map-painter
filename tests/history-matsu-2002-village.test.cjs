const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
for(const [office,cells,checks] of [['council',44,215],['township',17,179]]){
 test('2002 Lienchiang '+office+' official groups, exact parent results and safe reference maps',()=>{
  const d=m.datasets.find(x=>x.id==='2002-'+office+'-regional');const e=d.counties.find(x=>x.code==='09007'),s=require('../'+e.file);
  a.deepEqual([e.units,e.villages,e.combined,e.towns],[8,1,7,4]);a.equal(s.units.reduce((n,u)=>n+u.votes.length,0),cells);
  a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s),{checks,issues:[]});
  const p=C.shardGeometrySelection(g,s);a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);
  const f=p.files.flatMap(x=>require('../'+x)),single=C.shardReferenceMatches(s,f),combined=C.shardCombinedReferences(s,f);
  a.equal(single.size,1);a.equal(combined.size,7);a.ok(combined.get(s.units[2].id).wholeGroupOnly);
  a.equal(C.shardGeometrySelection(g,{...s,electionDate:'2002-01-27'}).status,'boundary_pending');
  const bad=structuredClone(s);bad.units[1].votes[0][1]++;a.ok(R.reconcile(bad).issues.length);
  const scope=structuredClone(s);scope.units[1].nameOfficial='復興村';a.equal(C.shardGeometrySelection(g,scope).status,'boundary_pending');a.ok(R.reconcile(scope).issues.length);
  const wrong=structuredClone(s);wrong.historicalReferenceScope.combinedCodes[wrong.units[1].id]=['09007010002'];a.equal(C.shardGeometrySelection(g,wrong).status,'boundary_pending');a.ok(R.reconcile(wrong).issues.length);
 });
}
