'use strict';
const test=require('node:test'), A=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-village-core.js'),reg=require('../assets/village-geography.json');
const read=f=>JSON.parse(fs.readFileSync(f));
const maps=reg.reference.countyParts['68000'].flatMap(n=>read('assets/map-villages-current-'+n+'.json')).filter(x=>x.county==='桃园市');
test('Only exact matched 2026 Taoyuan Indigenous single villages display dated reference geometry',()=>{
 for(const [ballot,units,shown] of [['plains',430,430],['mountain',358,357]]){
  const s=read('assets/village-elections/2026-council-'+ballot+'/68000.json');
  A.equal(s.units.length,units);
  const g=C.shardGeometrySelection(reg,s);
  A.deepEqual([g.status,g.date,g.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
  const selected=g.files.flatMap(read).filter(x=>x.county===s.county);const matches=C.shardReferenceMatches(s,selected); A.equal(matches.size,shown);
  A.equal(C.shardCombinedReferences(s,selected).size,ballot==='mountain'?1:0);
  const homonym=structuredClone(s); const u=homonym.units.find(x=>x.unitType==='village');
  const existing=matches.get(u.id); u.town='误接行政区';A.ok(!C.shardReferenceMatches(homonym,maps).has(u.id));
  A.ok(existing);
  const hidden=structuredClone(s);hidden.scopedReference.electionDayLegalBoundary=true;
  A.equal(C.shardGeometrySelection(reg,hidden).status,'boundary_pending');
 }
});

