const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('2004 Chiayi indigenous village rows retain explicit scope and only verified reference colors',()=>{
 for(const [b,n,m,t,held] of [['plains',133,80,18,1],['mountain',151,95,18,1]]){
  const d=M.datasets.find(x=>x.id==='2004-legislative-'+b);a.ok(d);a.equal(d.counties.length,2);const county=d.counties.find(q=>q.code==='10010');a.ok(county);
  const s=require('../'+county.file),p=C.shardGeometrySelection(G,s);
  a.equal(s.electionDate,'2004-12-11');a.equal(s.units.length,n);a.equal(s.coverage.status,'partial');a.equal(s.coverage.includedTowns,t);a.equal(s.units.filter(u=>u.unitType==='unresolved').length,held);a.deepEqual(C.validate(s),[]);a.deepEqual(reconcile(s).issues,[]);
  a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);a.equal(p.date,'2011-01-01');const g=p.files.flatMap(f=>require('../'+f)),match=C.shardReferenceMatches(s,g);
  a.equal(match.size,m);a.ok(s.units.filter(u=>u.unitType!=='village').every(u=>!match.has(u.id)));a.equal(C.shardCombinedReferences(s,g).size,0);
  a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2008-01-12'}).status,'boundary_pending');a.equal(C.shardGeometrySelection(G,{...s,ballot:'regional'}).status,'boundary_pending');
  const fake=structuredClone(s);fake.units[0].votes[0][1]++;a.ok(reconcile(fake).issues.length>0);
 }
});
