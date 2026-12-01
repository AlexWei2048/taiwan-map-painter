'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const a=require('../assets/history-local-1994-council.json');
const ev=require('../sources/history-1994-incumbency-disambiguation-20261127.json');
test('1994 incumbent disambiguation retains candidate identity and evidence',()=>{
 for(const r of ev.records){const ds=a.districts.filter(d=>d.county===r.county);assert.equal(ds.flatMap(d=>d.candidates).filter(c=>c[1]===r.name).length,1);const d=ds.find(d=>d.number===r.district);const c=d.candidates.find(c=>c[0]===r.ballot_number);assert.deepEqual([c[1],c[2]],[r.name,r.votes]);const s=d.incumbent_sources[String(c[0])];assert.equal(s.value,r.value);assert.equal(s.source_url,r.source_url);}
});

test('1994 Changhua near names belong to distinct candidates; two incumbent gaps resolved',()=>{
 const ds=a.districts.filter(d=>d.county==='彰化縣');
 for(const [district,ballot,name,votes,otherDistrict,otherBallot,otherName,otherVotes] of [[2,8,'王瑞雄',8406,1,3,'王武雄',6128],[6,8,'陳聰結',11633,8,2,'陳聰明',6898]]){
  const d=ds.find(d=>d.number===district),o=ds.find(d=>d.number===otherDistrict);
  assert.deepEqual(d.candidates.find(c=>c[0]===ballot).slice(1,3),[name,votes]);
  assert.deepEqual(o.candidates.find(c=>c[0]===otherBallot).slice(1,3),[otherName,otherVotes]);
  const s=d.incumbent_sources[String(ballot)];assert.equal(s.value,false);assert.equal(s.original_name,name);assert.equal(s.votes,votes);assert.equal(s.confidence,'inferred_from_official_roster');assert.ok(s.additional_source);
  assert.equal(o.incumbent_sources[String(otherBallot)].value,true);
 }
});
