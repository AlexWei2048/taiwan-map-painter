'use strict';
const test=require('node:test'), A=require('node:assert/strict');
const C=require('../history-village-core.js');
const reg=require('../assets/village-geography.json');
const fs=require('node:fs');
const plain=(n)=>JSON.parse(fs.readFileSync('assets/village-elections/2026-council-'+n+'/63000.json'));
const maps=require('../assets/village-history/2026-11-26-council-canonical/63000.json');
test('Taipei 2026 Indigenous ballots show confirmed single villages and whole combined returns, never split pooled units',()=>{
 for(const [ballot,units,mapped,whole] of [['plains',448,440,8],['mountain',445,434,11]]){
  const s=plain(ballot),g=C.shardGeometrySelection(reg,s);
  A.equal(s.units.length,units);
  A.deepEqual([g.status,g.date,g.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
  const matches=C.shardReferenceMatches(s,maps);
  A.equal(matches.size,mapped);const groups=C.shardCombinedReferences(s,maps);A.equal(groups.size,whole);
  for(const u of s.units.filter(x=>x.unitType==='village')) A.equal(matches.get(u.id)?.id,u.referenceMapIds[0]);
  for(const u of s.units.filter(x=>x.unitType==='combined')) {A.ok(!matches.has(u.id));A.deepEqual(groups.get(u.id)?.memberIds.slice().sort(),u.referenceMapIds.slice().sort());}
  const invalid=structuredClone(s);invalid.scopedReference.sha256='0'.repeat(64);
  A.equal(C.shardGeometrySelection(reg,invalid).status,'boundary_pending');
  A.equal(C.shardReferenceMatches(invalid,maps).size,0);
 }
});

