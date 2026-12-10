const test=require('node:test');
const assert=require('node:assert/strict');
const archive=require('../sources/history-1994-township.json');
const asset=require('../assets/history-local-1994.json');
const queue=require('../reports/1994-township-backfill-queue.json');
const genderProof=require('../sources/history-expansion/research/1994-penghu-township-nonwinners-gender/evidence.json');
const evidence=require('../sources/history-expansion/research/1994-penghu-township-contemporary-returns/evidence.json');
const electoratePath='sources/history-expansion/research/1994-penghu-township-electorate/evidence.json';
const qimeiPath='sources/history-expansion/research/1994-penghu-qimei-chen-wanyun-gender/evidence.json';
const electorates=require('../'+electoratePath);
const qimei=require('../'+qimeiPath);
test('1994 Penghu six complete contemporary candidate returns preserve unknowns',()=>{
 const source=archive.counties.find(c=>c.county==='澎湖縣');
 const contests=asset.contests.filter(c=>c.election_id==='1994-township'&&c.county_name==='澎湖县');
 assert.equal(contests.length,6);
 assert.equal(contests.reduce((s,c)=>s+c.valid_votes,0),44187);
 assert.deepEqual(source.profile_totals,[64068,null,44187,null]);
 assert.equal(contests.reduce((sum,c)=>sum+c.registered_voters,0),64068);
 for(const d of evidence.contests){
  const c=contests.find(c=>c.district_name_official===d.town);
  assert.ok(c);
  const electorate=electorates.records.find(r=>r.contest_id===c.contest_id);
  assert.deepEqual([c.registered_voters,c.ballots_cast,c.invalid_votes],[electorate.registered_voters,null,null]);
  const district=source.districts.find(x=>x.town===d.town);
  assert.deepEqual(district.profile,[electorate.registered_voters,null,c.valid_votes,null]);
  assert.deepEqual(c.registered_voters_evidence,district.registered_voters_evidence);
  assert.equal(c.registered_voters_evidence.source_report,electoratePath);
  assert.equal(c.profile_source,electorates.source.url);
  const rows=asset.candidacies.filter(r=>r.contest_id===c.contest_id);
  assert.deepEqual(rows.map(r=>[+r.ballot_number,r.candidate_name_official,r.votes,r.elected_official]),d.candidates.map(r=>[r.number,r.name,r.votes,r.elected]));
  assert.equal(rows.reduce((s,r)=>s+r.votes,0),c.valid_votes);
  assert.ok(rows.every(r=>r.party_name_official===null&&r.party_name==='政党资料缺失'));
  assert.ok(rows.filter(r=>!r.elected_official).every(r=>r.incumbent_at_election===null));
  for(const r of rows.filter(r=>!r.elected_official)){
   const expected=genderProof.additions.find(x=>x.candidate_id===r.candidacy_id);
   const qimeiMatch=r.candidacy_id===qimei.candidate_id;
   assert.equal(r.gender,expected||qimeiMatch?'男':null);
   if(qimeiMatch){
    assert.equal(r.gender_source.source_report,qimeiPath);
    assert.equal(r.gender_source.method,'documented_sex_and_election_identity_crosscheck');
    assert.equal(r.votes,280);
   }
   if(expected){assert.equal(r.gender_source.source_report,'sources/history-expansion/research/1994-penghu-township-nonwinners-gender/evidence.json');assert.equal(r.gender_source.name,r.candidate_name_official);assert.equal(r.gender_source.method,'cross_election_explicit_gender_identity_linkage');}
   const sourceRow=source.districts.find(x=>x.town===d.town).candidates.find(x=>x[1]===r.candidate_name_official);
   assert.equal(sourceRow[3],r.gender);
   const mirror=asset.rows.find(x=>x.type==='township'&&x.county==='澎湖县'&&x.town===c.district_name&&x.number===r.ballot_number);
   assert.equal(mirror.gender,r.gender);
  }
  const winner=rows.find(r=>r.elected_official);
  const old=archive.partial_counties.flatMap(p=>p.county==='澎湖縣'?(p.winners||[]):[]).find(w=>w.town===d.town&&w.name===winner.candidate_name_official);
  assert.equal(winner.incumbent_at_election,old.incumbent_at_election);
  assert.equal(winner.gender,'男');
  assert.equal(asset.rows.filter(r=>r.type==='township'&&r.county==='澎湖县'&&r.town===c.district_name).length,rows.length);
 }
 assert.deepEqual(asset.partialTownshipReturns,archive.partial_counties);
 assert.deepEqual(archive.partial_counties.find(p=>p.county==='澎湖縣'&&p.summary_scope==='county').profile_totals,[64068,46170,44187,1983]);
 assert.equal(queue.with_candidate_returns,105);
 assert.equal(queue.missing_complete_candidate_returns,214);
 assert.ok(!queue.tasks.some(t=>t.county==='澎湖縣'));
});

test('1994 Penghu seven nonwinner genders supplemented; one remains unknown',()=>{const rs=asset.candidacies.filter(x=>x.candidacy_id.startsWith('1994-township:澎湖县:')&&!x.elected_official);assert.equal(rs.length,8);assert.equal(rs.filter(x=>x.gender==='男').length,7);assert.deepEqual(rs.filter(x=>x.gender===null).map(x=>x.candidate_name_official),genderProof.open.filter(name=>name!==qimei.candidate_name_official));});
