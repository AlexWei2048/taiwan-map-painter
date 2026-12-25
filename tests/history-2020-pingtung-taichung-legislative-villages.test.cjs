'use strict';
const test=require('node:test'), A=require('node:assert/strict'), C=require('../history-village-core.js'), R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'), M=require('../assets/village-elections/manifest.json');
const manifest=M.datasets.find(x=>x.id==='2020-legislative-regional');
const proof=require('../reports/research-handoffs/20261222-pingtung-taichung-regional/map-proof.json');
for(const [code,unitCount,voteCount,checks,mapCount] of [['10013',451,3486,423,434],['66000',625,3136,327,619]])test(code+' official 2020 CEC village rows, historical references, held and exact aliases',()=>{
 const e=manifest.counties.find(k=>k.code===code);
 const s=require('../'+e.file);
 A.deepEqual(C.validate(s),[]);
 A.deepEqual(R.reconcile(s),{checks,issues:[]});
 A.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0)], [unitCount,voteCount]);
 const g=C.shardGeometrySelection(G,s);
 A.deepEqual([g.status,g.date,g.exactElectionDayBoundary],['historical_reference','2019-11-21',false]);
 const sh=require('../'+g.files[0]);
 const mapped=C.shardReferenceMatches(s,sh);
 A.equal(mapped.size,mapCount);
 const groups=C.shardCombinedReferences(s,sh);if(code==='10013'){const p=require('../reports/research-handoffs/20261225-legislative2020-pingtung-hsinchu-groups/proof.json');A.equal(groups.size,10);for(const row of p.cases['regional-10013']){A.ok(groups.get(row.id)?.wholeGroupOnly);A.deepEqual(s.units.find(u=>u.id===row.id).votes,row.votes);}}else A.equal(groups.size,0);
 for(const [k] of proof[code].holds) A.ok(!mapped.has(k));
 for(const [id,pair] of Object.entries(proof[code].scopedEvidenceAliases)){
  const row=s.units.find(u=>mapped.get(u.id)?.id===id);
  A.deepEqual([row.nameOfficial,mapped.get(row.id).nameOfficial],pair);
  const wrong={...s,units:s.units.map(u=>u.id===row.id?{...u,nameOfficial:pair[0]+'異名'}:u)};
  A.equal(C.shardReferenceMatches(wrong,sh).has(row.id),false);
 }
 A.equal(C.shardGeometrySelection(G,{...s,electionDate:'2020-01-18'}).status,'boundary_pending');
});
