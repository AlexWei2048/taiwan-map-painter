const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
test('2010 metro council three ballots retain actual election scope and old reporting keys',()=>{
 let units=0,votes=0,stats=0,maps=0,checks=0,zero=0;
 const ds=manifest.datasets.filter(x=>x.id.startsWith('2010-council-'));a.equal(ds.length,3);
 for(const d of ds)for(const e of d.counties){
  const s=require('../'+e.file),p=V.shardGeometrySelection(g,s);
  a.deepEqual(V.validate(s),[]);a.equal(p.status,'historical_reference');a.equal(p.date,'2011-01-01');a.equal(p.exactElectionDayBoundary,false);
  a.equal(V.shardGeometrySelection(g,{...s,electionDate:'2010-11-28'}).status,'boundary_pending');
  const f=p.files.flatMap(file=>require('../'+file)),m=V.shardReferenceMatches(s,f),q=R.reconcile(s);a.deepEqual(q.issues,[]);
  for(const u of s.units){
   a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(u.votes.every(([id])=>id.startsWith(u.contestId+':')));
   const x=m.get(u.id);if(x){a.equal(x.originalReportingKey,u.referenceMayorReportingKey);a.equal(x.id,s.historicalReferenceScope.unitCodes[u.id]);a.equal(x.nameOfficial,u.nameOfficial)}
   if(u.statistics.valid_votes===0){zero++;a.equal(V.result(u,s.candidates).leaders.length,0);}
  }
  const mapped=s.units.filter(u=>m.has(u.id)),same=mapped.filter(u=>u.townCode===mapped[0].townCode),x=same[0],y=same[1];
  if(y){const tampered={...s,historicalReferenceScope:{...s.historicalReferenceScope,unitCodes:{...s.historicalReferenceScope.unitCodes,[x.id]:m.get(y.id).id,[y.id]:m.get(x.id).id}}};a.equal(V.shardReferenceMatches(tampered,f).has(x.id),false);a.ok(R.reconcile(tampered).issues.length>0);}
  units+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.length*4;maps+=m.size;checks+=q.checks;
 }
 a.deepEqual([units,votes,stats,maps,checks,zero],[11274,78970,45096,11211,3644,1984]);
});
