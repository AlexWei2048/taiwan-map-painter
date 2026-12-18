const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('New Taipei partial neighborhood evidence preserves geography and vote safeguards',()=>{
 const e=read('assets/village-geography.json').administrativeEvents.find(r=>r.id==='ntpc-2026-07-01-borough-reorganization');
 const p=e.additionalNeighborhoodTransferEvidence;
 assert.equal(e.neighborhoodCrosswalkEvidence.observedRelationCount,110);
 assert.equal(e.geometryStatus,'not_certified');
 assert.equal(e.comparability,'not_directly_comparable_without_verified_common_geometry');
 assert.deepEqual([p.exactGeometry,p.legalPrecinctMapping,p.transferVotes],[false,false,false]);
 assert.equal(p.observedRelationCount,72);
 const t=read(p.groups[0].originalLocator),s=read(p.groups[1].originalLocator);
 assert.equal(t.length,70);
 const serials=t.flatMap(row=>row.worksheetDataRowRanges.flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>a+i))).sort((a,b)=>a-b);
 assert.equal(serials.length,24016);
 assert.ok(serials.every((n,i)=>n===i+1));
 assert.ok(t.every(row=>row.canTransferHistoricalVotes===false));
 assert.deepEqual(s.map(row=>[row.town,row.oldVillage,row.oldNeighbor,row.newVillage,row.newNeighbor,row.supportingPhysicalPages.length]),[['板橋區','懷翠里',25,'福翠里',15,5],['三重區','五谷里',6,'德厚里',5,10]]);
 assert.ok(s.every(row=>row.canTransferHistoricalVotes===false&&row.verifiedExactBoundaryGeometry===false));
});

test('Neighborhood transfer registry points to both fixed-source acceptance archives',()=>{
 const event=read('assets/village-geography.json').administrativeEvents.find(r=>r.id==='ntpc-2026-07-01-borough-reorganization');
 const evidence=event.additionalNeighborhoodTransferEvidence;
 const report=read(evidence.acceptanceReport);
 assert.equal(report.event,event.id);
 assert.equal(report.effectiveDate,event.effectiveFrom);
 assert.deepEqual(evidence.groups.map(g=>[g.town,g.researchPR,g.observedRelationCount]),[['淡水區',835,70],['板橋區',837,1],['三重區',837,1]]);
 assert.deepEqual([...new Set(evidence.groups.map(g=>g.originalLocator))].sort(),report.archives.map(a=>a.path).sort());
 assert.deepEqual(report.verified.map(r=>r.pr),[835,837]);
 assert.ok(report.verified.every(r=>/^[a-f0-9]{40}$/.test(r.head)));
});
