const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
test('2010 five metro official reporting keys remain separate from reference geometry and exact boundaries',()=>{
 let units=0,votes=0,stats=0,maps=0,checks=0;
 const d=manifest.datasets.find(x=>x.id==='2010-mayor-regional');
 a.equal(d.counties.length,5);
 for(const e of d.counties){
  const s=require('../'+e.file),p=V.shardGeometrySelection(g,s);
  a.deepEqual(V.validate(s),[]);a.equal(p.status,'historical_reference');a.equal(p.date,'2011-01-01');a.equal(p.exactElectionDayBoundary,false);
  a.equal(V.shardGeometrySelection(g,{...s,electionDate:'2010-11-28'}).status,'boundary_pending');
  const f=p.files.flatMap(file=>require('../'+file)),m=V.shardReferenceMatches(s,f),q=R.reconcile(s);a.deepEqual(q.issues,[]);
  for(const u of s.units){
   a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');
   const x=m.get(u.id);if(x){a.equal(x.originalReportingKey,u.originalReportingKey);a.equal(x.id,s.historicalReferenceScope.unitCodes[u.id]);a.equal(x.nameOfficial,u.nameOfficial)}
  }
  const mapped=s.units.filter(u=>m.has(u.id)),same=mapped.filter(u=>u.townCode===mapped[0].townCode);
  const x=same[0],y=same[1];
  if(y){const tampered={...s,historicalReferenceScope:{...s.historicalReferenceScope,unitCodes:{...s.historicalReferenceScope.unitCodes,[x.id]:m.get(y.id).id,[y.id]:m.get(x.id).id}}};a.equal(V.shardReferenceMatches(tampered,f).has(x.id),false);a.ok(R.reconcile(tampered).issues.length>0);}
  units+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.length*4;maps+=m.size;checks+=q.checks;
 }
 a.deepEqual([units,votes,stats,maps,checks],[3758,9777,15032,3737,978]);
});
