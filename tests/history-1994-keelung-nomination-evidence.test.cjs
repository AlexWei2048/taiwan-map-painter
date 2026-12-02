'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const proof=require('../reports/1994-keelung-nomination-evidence-20261202.json');
const data=require('../assets/history-local-1994-council.json');
test('Keelung 1994 independent municipal chronicle corroborates 13 nominations, not official registration',()=>{
 assert.equal(proof.source.catalogue_id,'002529769');
 assert.equal(proof.term,13);assert.equal(proof.rows.length,14);
 const exact=proof.rows.filter(x=>x.status==='exact_nomination_corroboration');
 assert.equal(exact.length,13);
 assert.equal(new Set(exact.map(x=>x.district+':'+x.ballot_number_in_existing_data)).size,13);
 for(const row of exact){
  const ds=data.districts.filter(d=>d.county===proof.county&&d.number===row.district&&d.scope===row.scope);
  assert.equal(ds.length,1);
  const cs=ds[0].candidates.filter(c=>c[0]===row.ballot_number_in_existing_data&&c[1]===row.source_name);
  assert.equal(cs.length,1);assert.equal(cs[0][3],proof.source.party);
  assert.equal(row.source_name,row.existing_name);
 }
 assert.equal(proof.counts.new_primary_registers,0);assert.equal(proof.counts.new_election_values,0);
});
test('Keelung source spelling discrepancy remains unresolved, not an automatic identity merge',()=>{
 const variants=proof.rows.filter(x=>x.status==='unresolved_name_variant');
 assert.equal(variants.length,1);const row=variants[0];
 assert.equal(row.source_name,'候永利');assert.equal(row.possible_existing_name,'侯永利');
 assert.equal(row.ballot_number_in_existing_data,undefined);
 const district=data.districts.find(d=>d.county===proof.county&&d.number===row.district);
 assert.equal(district.candidates.filter(c=>c[1]===row.source_name).length,0);
 assert.equal(district.candidates.filter(c=>c[1]===row.possible_existing_name).length,1);
});
