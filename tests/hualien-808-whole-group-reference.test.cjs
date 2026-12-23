'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),C=require('../history-village-core.js');
const g=require('../assets/village-geography.json'),f=require('../assets/village-history/2026-11-26-council-canonical/10015.json'),p=require('../reports/research-handoffs/20261224-hualien-whole-group-maps/hualien-geometry-proof.json'),scope=require('../reports/research-handoffs/20261224-hualien-whole-group-maps/hualien-scope-proof.json');
const old=[1,2,3,4,5].flatMap(i=>require('../assets/map-villages-current-'+i+'.json')).filter(z=>z.county==='花莲县');
test('Hualien mountain preserves 174 single villages and colors two whole groups only',()=>{
 const s=require('../assets/village-elections/2026-council-mountain/10015.json'),plan=C.shardGeometrySelection(g,s),singles=C.shardReferenceMatches(s,f),groups=C.shardCombinedReferences(s,f);
 A.equal(C.validate(s).length,0);A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2026-11-26');A.deepEqual(plan.files,['assets/village-history/2026-11-26-council-canonical/10015.json']);
 const legacy=structuredClone(s);delete legacy.scopedReference;delete legacy.wholeGroupReference2026;delete legacy.coverageScope;delete legacy.mapRenderable;
 const before=C.shardReferenceMatches(legacy,old);A.equal(before.size,174);A.equal(singles.size,174);for(const [id,z] of before)A.equal(singles.get(id).id,z.id);
 A.equal(groups.size,2);A.equal(s.units.length,176);A.equal(scope.accepted.mountain.length,2);A.equal(p.accepted.mountain.length,2);A.equal(f.length,178);A.equal(p.geometryValid,178);
 let used=new Set([...singles.values()].map(z=>z.id));for(const r of p.accepted.mountain){const u=s.units.find(x=>x.id===r.id),v=groups.get(r.id);A.ok(u&&v&&v.wholeGroupOnly);A.deepEqual([u.printedVillageLabels,u.stationIds,u.votes,u.statistics],[r.members,r.stations,r.votes,r.statistics]);A.deepEqual(v.memberIds,r.mapCodes);for(const c of v.memberIds){A.ok(!used.has(c));used.add(c);A.deepEqual([p.geometry[c].rawOverlap,p.geometry[c].invalidNeighbors,p.geometry[c].renderOverlap],[[],[],[]])}}
 A.equal(used.size,178);const bad=structuredClone(s);bad.units.find(x=>x.unitType==='combined').printedVillageLabels.reverse();A.equal(C.shardCombinedReferences(bad,f).size,0);
});
