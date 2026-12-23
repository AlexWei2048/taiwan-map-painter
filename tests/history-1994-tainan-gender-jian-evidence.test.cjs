'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const a=require('../assets/history-local-1994-council.json');
const proof=require('../reports/research-handoffs/20261224-tainan-city-1994-gender-proof.json');
const geo=require('../assets/village-geography.json');
test('1994 Tainan five printed gender evidence fields preserve official identity and vote values',()=>{
 const ds=a.districts.filter(d=>d.county==='臺南市');
 assert.equal(ds.length,6);assert.equal(ds.flatMap(d=>d.candidates).length,82);
 assert.deepEqual(proof.records.map(r=>[r.district,r.number,r.original_name,r.gender]),[[1,3,'王淑美','女'],[2,3,'蘇徐瓊枝','女'],[3,13,'莊正棟','男'],[6,4,'陳坤鐵','男'],[3,5,'楊碧華','女']]);
 for (const r of proof.records) {
  const d=ds.find(x=>x.number===r.district), c=d.candidates.find(x=>x[0]===r.number);
  assert.equal(ds.flatMap(x=>x.candidates).filter(x=>x[1]===r.original_name).length,1);
  assert.deepEqual(c,[r.number,r.original_name,r.votes,'',r.gender,false]);
  assert.deepEqual(d.gender_sources[String(r.number)],r.source);
  assert.equal(r.source.confidence,'cross_election_geographic_match');
  assert.equal(d.incumbent_sources?.[String(r.number)]?.value??null,([1,2].includes(r.district)?true:null));
 }
 assert.equal(ds.reduce((n,x)=>n+x.valid_votes,0),319048);
 assert.equal(ds.reduce((n,x)=>n+x.seats,0),41);
});
test('Jian original notices independently replayed without certifying geometry or transferring votes',()=>{
 const e=geo.administrativeEvents.find(x=>x.id==='hualien-jian-2025-07-01-split');
 assert.equal(e.effectiveFrom,'2025-07-01');
 assert.equal(e.geometryStatus,'not_certified');
 assert.equal(e.comparability,'not_directly_comparable_without_verified_common_geometry');
 assert.match(e.evidence.note,/两份原始SHA256均与研究原件一致/);
 const p=require('../reports/pr-backlog/20261224-pr882-original-notice-map-revalidation.json');
 assert.equal(p.originalSHAExact,true);assert.equal(p.matchedExistingRows,11);
 assert.equal(p.publicFiles.length,11);assert.ok(p.publicFiles.every(x=>x.exact));
});
