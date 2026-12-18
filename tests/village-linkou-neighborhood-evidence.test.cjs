const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Linkou published neighborhood numbers match the order without allocating votes',()=>{
 const event=read('assets/village-geography.json').administrativeEvents.find(r=>r.id==='ntpc-2026-07-01-borough-reorganization');
 const e=event.linkouNeighborhoodTransferEvidence;
 const report=read(e.acceptanceReport),rows=read(e.originalLocator);
 assert.equal(event.neighborhoodCrosswalkEvidence.observedRelationCount,110);
 assert.equal(event.additionalNeighborhoodTransferEvidence.observedRelationCount,72);
 assert.equal(event.geometryStatus,'not_certified');
 assert.deepEqual([e.exactGeometry,e.legalPrecinctMapping,e.transferVotes],[false,false,false]);
 assert.equal(rows.length,155);
 assert.ok(rows.every(r=>r.canTransferHistoricalVotes===false));
 for(const [side,byVillage] of Object.entries({old:report.legalCrosscheck.old,new:report.legalCrosscheck.new})) {
  assert.equal(new Set(rows.map(r=>r[side+'Village'])).size,Object.keys(byVillage).length);
  for(const [v,n] of Object.entries(byVillage)) {
   const values=[...new Set(rows.filter(r=>r[side+'Village']===v).map(r=>r[side+'Neighborhood']))].sort((a,b)=>a-b);
   assert.deepEqual(values,Array.from({length:n},(_,i)=>i+1));
  }
 }
 assert.equal(report.legalCrosscheck.to-report.legalCrosscheck.from,38);
});

test('Linkou registry references the fixed six originals and excludes any whole-neighborhood inference',()=>{
 const e=read('assets/village-geography.json').administrativeEvents.find(r=>r.id==='ntpc-2026-07-01-borough-reorganization');
 const g=e.linkouNeighborhoodTransferEvidence, report=read(g.acceptanceReport), rows=read(g.originalLocator);
 assert.equal(report.pr,g.researchPR);
 assert.equal(report.effectiveDate,e.effectiveFrom);
 assert.equal(report.candidate.path,g.originalLocator);
 assert.equal(report.legalCrosscheck.url,g.officialOrderSource);
 assert.equal(g.scope,'listed_parts_of_neighborhoods_only');
 const indexed=new Set(report.sourceFiles.map(s=>s.filename));
 assert.equal(indexed.size,g.originalTableCount);
 assert.ok(report.sourceFiles.every(s=>/^[a-f0-9]{64}$/.test(s.sha256)));
 const locations=rows.flatMap(r=>r.officialTableLocations);
 assert.equal(locations.length,155);
 assert.ok(locations.every(r=>indexed.has(r.file)&&r.oldCellAnchorRow<=r.tableRowIncludingHeaders));
 assert.equal(new Set(locations.map(r=>r.file+':'+r.physicalPage)).size,g.originalPageCount);
 assert.equal(new Set(locations.map(r=>r.file+':'+r.physicalPage+':'+r.tableRowIncludingHeaders)).size,155);
});
