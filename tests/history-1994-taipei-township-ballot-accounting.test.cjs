const test=require('node:test');
const assert=require('node:assert/strict');
const src=require('../sources/history-1994-township.json');
const runtime=require('../assets/history-local-1994.json');
const ev=require('../reports/1994-taipei-township-ballot-accounting-20261202.json');
test('1994 Taipei County official ballot-accounting rows agree with source and runtime',()=>{
 const county=src.counties.find(c=>c.county==='臺北縣'||c.county==='台北县')??src.counties[0];
 assert.equal(ev.rows.length,29);
 const totals=[0,0,0,0,0,0];
 for(const [name,reg,cast,valid,invalid,n,issued] of ev.rows){
  const ds=county.districts.filter(d=>d.town===name);
  const rs=runtime.contests.filter(c=>c.election_id==='1994-township'&&c.county_name_official==='臺北縣'&&c.district_name_official===name);
  assert.equal(ds.length,1);assert.equal(rs.length,1);
  const [d]=ds,[r]=rs;
  assert.deepEqual(d.profile,[reg,cast,valid,invalid]);
  assert.deepEqual([r.registered_voters,r.ballots_cast,r.valid_votes,r.invalid_votes],d.profile);
  assert.equal(d.candidates.length,n);assert.equal(runtime.candidacies.filter(c=>c.contest_id===r.contest_id).length,n);
  assert.equal(d.issued_not_cast,issued);assert.equal(r.issued_not_cast,issued);
  assert.equal(d.ballot_accounting_source_url,ev.source_url);assert.equal(r.ballot_accounting_source_url,ev.source_url);
  assert.equal(valid+invalid,cast);assert.ok(cast+issued<=reg);
  [reg,cast,valid,invalid,n,issued].forEach((v,i)=>totals[i]+=v);
 }
 assert.deepEqual(totals,[1989086,1239640,1200839,38801,81,22]);
});
