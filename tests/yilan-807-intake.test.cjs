const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),geo=require('../assets/map-villages-current-3.json');
const P=require('../reports/research-handoffs/20261221-yilan-indigenous-village-proof/reconcile-result.json');
const E=require('../reports/research-handoffs/20261223-yilan-807-extension/proof.json');
const N={plains:require('../reports/research-handoffs/20261225-yilan-plains-sixtysix/proof.json'),mountain:require('../reports/research-handoffs/20261225-yilan-mountain-seventyfive/proof.json')};
const Q=require('../reports/research-handoffs/20261221-yilan-indigenous-village-proof/geometry-result.json');
for(const [b,total,map,vc] of [['plains',222,140,222],['mountain',209,110,418]])test('Yilan '+b+' formal partial shard and dated reference',()=>{
 const s=require('../assets/village-elections/2026-council-'+b+'/10002.json');
 A.deepEqual(C.validate(s),[]);A.equal(s.units.length,total);A.equal(s.units.reduce((n,u)=>n+u.votes.length,0),vc);
 A.equal(s.mapRenderable,false);A.ok(s.acceptance.partialCoverage);
 const r=R.reconcile(s);A.deepEqual(r.issues,[]);A.ok(r.checks>0);
 const ids=new Set(s.units.filter(u=>u.unitType==='village'&&u.sourceId!=='807-direct-20261223'&&u.sourceId!==N[b].sourceId).map(u=>u.sourceReportingKey));
 A.deepEqual([...ids].sort(),P.matched.filter(x=>x.ballot===b).map(x=>x.reportingKey).sort());
 const date=C.shardGeometrySelection(G,s);A.deepEqual([date.status,date.date,date.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 const m=C.shardReferenceMatches(s,geo);A.equal(m.size,map);
 A.deepEqual(s.units.filter(u=>u.sourceId==='807-direct-20261223').map(u=>u.id).sort(),E.candidate.filter(x=>x.ballot===b).map(x=>x.id).sort());
 const safe=new Set([...Q.safeMapIds,...E.safeMapIds]);A.ok([...m.values()].every(g=>safe.has(g.id)));
 const canonical=require('../assets/village-history/2026-11-26-council-canonical/10002.json'),full=C.shardReferenceMatches(s,canonical);A.equal(full.size,b==='plains'?218:199);A.equal(N[b].rows.length,b==='plains'?66:75);
 for(const row of N[b].rows){A.equal(full.get(row.id)?.id,row.referenceMapCode);A.ok(!m.has(row.id));}A.equal(s.units.filter(u=>u.sourceId===N[b].sourceId).length,N[b].rows.length);
 const invalid=structuredClone(s);invalid.scopedReference.electionDayLegalBoundary=true;A.equal(C.shardReferenceMatches(invalid,geo).size,0);
 const changed=structuredClone(s);changed.units[0].statistics.registered_voters++;A.throws(()=>R.reconcile(changed));
});

