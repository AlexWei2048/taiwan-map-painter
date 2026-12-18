const test=require('node:test'),assert=require('node:assert/strict');
const d=require('../assets/history-local-1994-council.json'),p=require('../reports/research-handoffs/20261218-159-taipei-county-ballot-controls.json');
test('1994 Taipei County issued-but-not-cast values preserve the exact 12 original reporting districts',()=>{
 const rows=d.districts.filter(x=>x.county==='臺北縣');
 const expected=[1,16,0,4,0,3,1,3,1,2,0,0];
 assert.equal(rows.length,12);
 for(const [i,r] of p.rows.entries()){
  const same=rows.filter(x=>x.number===r.district&&x.electorate===r.electorate);assert.equal(same.length,1);
  const x=same[0];
  assert.equal(r.district,i+1);assert.equal(x.issued_not_cast,expected[i]);assert.equal(r.proposed,expected[i]);
  assert.equal(x.ballot_accounting_source_url,p.source.url);
  assert.ok(x.ballot_accounting_source_locator.includes('第'+r.district+'選舉區'));
  for(const [k,v] of Object.entries(r.controls))assert.equal(x[k],v);
  assert.equal(x.valid_votes+x.invalid_votes,x.ballots_cast);
 }
 assert.equal(rows.filter(x=>x.issued_not_cast===0).length,4);
 assert.equal(rows.reduce((n,x)=>n+x.issued_not_cast,0),31);
});
test('1998 Hsinchu source review is not a new result or a signed proclamation',()=>{
 const rows=require('../sources/history-expansion/national-assembly-by-elections-staging.json').records.filter(x=>x.date==='1998-04-25'&&x.county==='新竹市');
 assert.equal(rows.length,1);
 const x=rows[0];
 assert.equal(x.verification,'official-votes-and-winners; other-fields-secondary');
 assert.equal(x.officialReturnEvidence.status,'primary-original-independent-replay-verified');
 assert.deepEqual(x.candidates.map(c=>[c.name,c.votes,c.elected]),[['李榮勝',22363,true],['魏秀珍',12162,true]]);
 assert.deepEqual(x.statistics,{registered_voters:234589,ballots_cast:35240,valid_votes:34525,invalid_votes:715});
});
