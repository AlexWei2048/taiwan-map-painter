const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),geo=require('../assets/map-villages-current-3.json');
const P=require('../reports/research-handoffs/20261221-yilan-indigenous-village-proof/reconcile-result.json');
const Q=require('../reports/research-handoffs/20261221-yilan-indigenous-village-proof/geometry-result.json');
for(const [b,total,map,vc] of [['plains',123,111,123],['mountain',109,95,218]])test('Yilan '+b+' formal partial shard and dated reference',()=>{
 const s=require('../assets/village-elections/2026-council-'+b+'/10002.json');
 A.deepEqual(C.validate(s),[]);A.equal(s.units.length,total);A.equal(s.units.reduce((n,u)=>n+u.votes.length,0),vc);
 A.equal(s.mapRenderable,false);A.ok(s.acceptance.partialCoverage);
 const r=R.reconcile(s);A.deepEqual(r.issues,[]);A.ok(r.checks>0);
 const ids=new Set(s.units.map(u=>u.sourceReportingKey));
 A.deepEqual([...ids].sort(),P.matched.filter(x=>x.ballot===b).map(x=>x.reportingKey).sort());
 const date=C.shardGeometrySelection(G,s);A.deepEqual([date.status,date.date,date.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 const m=C.shardReferenceMatches(s,geo);A.equal(m.size,map);
 const safe=new Set(Q.safeMapIds);A.ok([...m.values()].every(g=>safe.has(g.id)));
 const invalid=structuredClone(s);invalid.scopedReference.electionDayLegalBoundary=true;A.equal(C.shardReferenceMatches(invalid,geo).size,0);
 const changed=structuredClone(s);changed.units[0].statistics.registered_voters++;A.throws(()=>R.reconcile(changed));
});
