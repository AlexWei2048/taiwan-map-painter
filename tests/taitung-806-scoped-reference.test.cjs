const test=require('node:test'),A=require('node:assert/strict'),C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),F=require('../assets/village-history/2026-11-26-council-canonical/10014.json'),D=require('../reports/research-handoffs/20261221-taitung-2026-reference/scope-map.json');
for(const b of ['plains','mountain'])test('Taitung '+b+' scoped reference rejects held village polygons',()=>{
 const s=require('../assets/village-elections/2026-council-'+b+'/10014.json');
 const p=C.shardGeometrySelection(G,s),m=C.shardReferenceMatches(s,F);
 A.deepEqual([p.status,p.date,p.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 A.equal(m.size,137); A.equal(s.units.length,139);
 const receipt=require('../reports/research-handoffs/20261222-yilan-taitung-polygon-replay.json');
 A.deepEqual([...m.keys()].sort(),Object.keys(D.ballots[b].allowed).concat(receipt.scopes['10014-'+b].newUnitIds).sort());
 for(const k of Object.keys(D.ballots[b].held))if(/美農村|北源村/.test(k)) A.equal(m.has(k),false);
 A.equal(C.shardCombinedReferences(s,F).size,0);
 const x=structuredClone(s);x.scopedReference.electionDayLegalBoundary=true;
 A.equal(C.shardReferenceMatches(x,F).size,0);
 A.equal(C.shardGeometrySelection(G,x).status,'boundary_pending');
});
