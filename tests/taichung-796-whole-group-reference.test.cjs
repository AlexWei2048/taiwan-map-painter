'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),C=require('../history-village-core.js');
const g=require('../assets/village-geography.json'),f=require('../assets/village-history/2026-11-26-council-canonical/66000.json');
const p=require('../reports/research-handoffs/20261224-taichung-whole-group-maps/geometry-proof.json'),scope=require('../reports/research-handoffs/20261224-taichung-whole-group-maps/scope-proof.json');
const old=[1,2,3,4,5].flatMap(i=>require('../assets/map-villages-current-'+i+'.json')).filter(z=>z.county==='台中市');
for(const [b,ns,ng,nm] of [['plains',567,27,57],['mountain',593,13,31]])test('Taichung '+b+' preserves every formal row and colors whole groups only',()=>{
 const s=require('../assets/village-elections/2026-council-'+b+'/66000.json'),plan=C.shardGeometrySelection(g,s),singles=C.shardReferenceMatches(s,f),groups=C.shardCombinedReferences(s,f);
 A.equal(C.validate(s).length,0);A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2026-11-26');A.deepEqual(plan.files,['assets/village-history/2026-11-26-council-canonical/66000.json']);
 const prior=C.taichung2026OfficialCodesPrior(s);A.ok(prior);A.deepEqual(plan,C.shardGeometrySelection(g,prior));A.deepEqual(singles,C.shardReferenceMatches(prior,f));A.deepEqual(groups,C.shardCombinedReferences(prior,f));
 const legacy=structuredClone(prior);delete legacy.scopedReference;delete legacy.wholeGroupReference2026;delete legacy.coverageScope;delete legacy.mapRenderable;
 const before=C.shardReferenceMatches(legacy,old);A.equal(before.size,ns);A.equal(singles.size,ns);for(const [id,z] of before)A.equal(singles.get(id).id,z.id);
 A.equal(groups.size,ng);A.equal(s.units.length,ns+ng);A.equal(scope.accepted[b].length,ng);A.equal(p.accepted[b].length,ng);
 A.equal(f.length,625);A.equal(p.geometryValid,625);const used=new Set([...singles.values()].map(z=>z.id));let n=0;
 for(const r of p.accepted[b]){const u=s.units.find(x=>x.id===r.id),v=groups.get(r.id);A.ok(u&&v&&v.wholeGroupOnly);A.deepEqual([u.printedVillageLabels,u.stationIds,u.votes,u.statistics],[r.members,r.stations,r.votes,r.statistics]);A.deepEqual(v.memberIds,r.mapCodes);for(const c of v.memberIds){A.ok(!used.has(c));used.add(c);n++;A.deepEqual([p.geometry[c].rawOverlap,p.geometry[c].invalidNeighbors,p.geometry[c].renderOverlap],[[],[],[]]);}}
 A.equal(n,nm);
 const bad=structuredClone(prior);bad.units.find(x=>x.unitType==='combined').printedVillageLabels.reverse();A.equal(C.shardCombinedReferences(bad,f).size,0);
 const wrong=structuredClone(prior);wrong.scopedReference.sha256='0'.repeat(64);A.equal(C.shardGeometrySelection(g,wrong).status,'boundary_pending');A.equal(C.shardCombinedReferences(wrong,f).size,0);
});
