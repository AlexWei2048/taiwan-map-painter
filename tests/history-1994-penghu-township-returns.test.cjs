const test=require('node:test');
const assert=require('node:assert/strict');
const archive=require('../sources/history-1994-township.json');
const asset=require('../assets/history-local-1994.json');
const queue=require('../reports/1994-township-backfill-queue.json');
const evidence=require('../sources/history-expansion/research/1994-penghu-township-contemporary-returns/evidence.json');
test('1994 Penghu six complete contemporary candidate returns preserve unknowns',()=>{
 const source=archive.counties.find(c=>c.county==='澎湖縣');
 const contests=asset.contests.filter(c=>c.election_id==='1994-township'&&c.county_name==='澎湖县');
 assert.equal(contests.length,6);
 assert.equal(contests.reduce((s,c)=>s+c.valid_votes,0),44187);
 assert.deepEqual(source.profile_totals,[null,null,44187,null]);
 for(const d of evidence.contests){
  const c=contests.find(c=>c.district_name_official===d.town);
  assert.ok(c);
  assert.deepEqual([c.registered_voters,c.ballots_cast,c.invalid_votes],[null,null,null]);
  const rows=asset.candidacies.filter(r=>r.contest_id===c.contest_id);
  assert.deepEqual(rows.map(r=>[+r.ballot_number,r.candidate_name_official,r.votes,r.elected_official]),d.candidates.map(r=>[r.number,r.name,r.votes,r.elected]));
  assert.equal(rows.reduce((s,r)=>s+r.votes,0),c.valid_votes);
  assert.ok(rows.every(r=>r.party_name_official===null&&r.party_name==='政党资料缺失'));
  assert.ok(rows.filter(r=>!r.elected_official).every(r=>r.gender===null&&r.incumbent_at_election===null));
  const winner=rows.find(r=>r.elected_official);
  const old=archive.partial_counties.flatMap(p=>p.county==='澎湖縣'?(p.winners||[]):[]).find(w=>w.town===d.town&&w.name===winner.candidate_name_official);
  assert.equal(winner.incumbent_at_election,old.incumbent_at_election);
  assert.equal(winner.gender,'男');
  assert.equal(asset.rows.filter(r=>r.type==='township'&&r.county==='澎湖县'&&r.town===c.district_name).length,rows.length);
 }
 assert.deepEqual(asset.partialTownshipReturns,archive.partial_counties);
 assert.deepEqual(archive.partial_counties.find(p=>p.county==='澎湖縣'&&p.summary_scope==='county').profile_totals,[64068,46170,44187,1983]);
 assert.equal(queue.with_candidate_returns,102);
 assert.equal(queue.missing_complete_candidate_returns,217);
 assert.ok(!queue.tasks.some(t=>t.county==='澎湖縣'));
});
