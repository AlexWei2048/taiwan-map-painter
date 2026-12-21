'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test');
const C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const manifest=require('../assets/village-elections/manifest.json'),registry=require('../assets/village-geography.json'),e=require('../sources/villages/2022-township-glyph-map-acceptance.json');
test('13 original village PUA labels use their government-verified 2022 map identities without altering votes',()=>{
 const d=manifest.datasets.find(d=>d.id==='2022-township-regional');assert.equal(d.unitCount,3241);assert.equal(d.candidateVoteCells,8432);assert.equal(e.claims.length,13);
 for(const [code,total,unmapped] of [['10007',591,0],['10008',263,0],['10009',392,0],['10013',443,1]]){
  const m=d.counties.find(x=>x.code===code),s=require('../'+m.file);assert.equal(m.villages,total);assert.equal(m.unresolved,0);assert.deepEqual(C.validate(s),[]);assert.deepEqual(R.reconcile(s).issues,[]);
  const selected=C.shardGeometrySelection(registry,s);assert.equal(selected.date,'2022-11-18');assert.equal(selected.status,'historical_reference');const f=selected.files.flatMap(file=>require('../'+file));const matches=C.shardReferenceMatches(s,f);assert.equal(matches.size,total-unmapped);
  for(const p of e.claims.filter(x=>x.countyCode===code)){const u=s.units.find(x=>x.id===p.unitId);assert.equal(u.unitType,'village');assert.equal(u.sourceNameAsPrinted,p.originalLabel);assert.equal(u.nameOfficial,p.officialLabel);assert.equal(u.name,p.displayLabel);assert.equal(u.sourceCode,p.sourceCode);assert.deepEqual(u.stationIds,p.stationIds);assert.equal(u.boundaryStatus,'missing');assert.equal(matches.get(u.id)?.id,p.geometryId);}
 }
});
