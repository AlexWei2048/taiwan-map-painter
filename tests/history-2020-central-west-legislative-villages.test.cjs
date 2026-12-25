'use strict';
const test=require('node:test'), A=require('node:assert/strict'), C=require('../history-village-core.js'), R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'), M=require('../assets/village-elections/manifest.json');
const manifest=M.datasets.find(x=>x.id==='2020-legislative-regional');
const proof=require('../reports/research-handoffs/20261222-2020-central-west-regional/map-proof.json');
for(const [code,unitCount,voteCount,checks,mapCount] of [['10007',589,2504,250,589],['10009',391,1564,180,387],['10010',357,1784,186,351]])test(code+' official 2020 CEC village rows, historical references, held and exact aliases',()=>{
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
 A.equal(C.shardCombinedReferences(s,sh).size,0);
 for(const [k] of proof[code].holds){if(code==='10009'&&k==='01:10009180:0018'){A.equal(mapped.get(k)?.id,'10009180018');}else A.ok(!mapped.has(k));}
 for(const [id,pair] of Object.entries(proof[code].scopedEvidenceAliases)){
  const row=s.units.find(u=>mapped.get(u.id)?.id===id);
  A.deepEqual([row.nameOfficial,mapped.get(row.id).nameOfficial],pair);
  const wrong={...s,units:s.units.map(u=>u.id===row.id?{...u,nameOfficial:pair[0]+'異名'}:u)};
  A.equal(C.shardReferenceMatches(wrong,sh).has(row.id),false);
 }
 A.equal(C.shardGeometrySelection(G,{...s,electionDate:'2020-01-18'}).status,'boundary_pending');
});
