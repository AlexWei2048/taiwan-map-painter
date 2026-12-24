'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const data=require('../assets/history-local-1994-council.json');
const proof=require('../reports/research-handoffs/20261224-1994-taoyuan-late-term-attendance/proof.json');
test('1994 Taoyuan 12 positive incumbent fields from two dated attendance records; no negative inference',()=>{
 const rows=data.districts.filter(d=>d.county===proof.county);
 assert.equal(proof.fields.length,12);
 assert.equal(new Set(proof.fields.map(f=>f.district+':'+f.number)).size,12);
 for(const f of proof.fields){
  const d=rows.find(d=>d.number===f.district),c=d.candidates.find(c=>c[0]===f.number),s=d.incumbent_sources[String(f.number)];
  assert.deepEqual([c[1],c[2],c[3],c[5]],[f.name,f.votes,f.party,f.elected]);
  assert.equal(s.value,true);assert.equal(s.original_name,f.name);assert.equal(s.votes,f.votes);
  assert.equal(s.source_sha256,proof.source.originalScans[2].sha256);
  assert.equal(s.secondary_source_sha256,proof.source.originalScans[f.name==='張克安'?1:0].sha256);
  assert.match(s.limitation,/43天/);
 }
 const held=rows.find(d=>d.number===9).incumbent_sources['2'];assert.equal(held.original_name,'黃仁杞');assert.equal(held.value,null);
});
