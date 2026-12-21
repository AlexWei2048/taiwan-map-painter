const test=require('node:test'),A=require('node:assert/strict'),C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),F=require('../assets/village-history/2026-11-26-council-canonical/10014.json'),D=require('../reports/research-handoffs/20261221-taitung-2026-reference/scope-map.json');
for(const b of ['plains','mountain'])test('Taitung '+b+' official map permissions preserve all rows and the two independently replayed village scopes',()=>{
 const s=require('../assets/village-elections/2026-council-'+b+'/10014.json');
 const p=C.shardGeometrySelection(G,s),m=C.shardReferenceMatches(s,F);
 A.deepEqual([p.status,p.date,p.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 A.equal(m.size,139); A.equal(s.units.length,139);
 const receipt=require('../reports/research-handoffs/20261222-yilan-taitung-polygon-replay.json');
 const Q=require('../reports/research-handoffs/20261222-taitung-pair-map/scope-receipt.json');
 A.deepEqual([...m.keys()].sort(),Object.keys(D.ballots[b].allowed).concat(receipt.scopes['10014-'+b].newUnitIds,Q.ballots[b].map(x=>x.unitId)).sort());
 for(const item of Q.ballots[b]){A.equal(m.get(item.unitId).id,item.code); A.equal(item.onlyOneVillage,true); A.equal(m.get(item.unitId).canonicalSource,'nlsc-2026-11-26-unsimplified');}
 A.equal(C.shardCombinedReferences(s,F).size,0);
 const x=structuredClone(s);x.scopedReference.electionDayLegalBoundary=true;
 A.equal(C.shardReferenceMatches(x,F).size,0);
 A.equal(C.shardGeometrySelection(G,x).status,'boundary_pending');
});
