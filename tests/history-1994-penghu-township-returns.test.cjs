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
const laterYearbookPath='sources/history-expansion/research/1994-penghu-township-yearbook/evidence.json';
const laterYearbook=require('../'+laterYearbookPath);
const originPath='sources/history-expansion/research/1994-penghu-township-nonwinners-gender/registration-origin.json';
const origin=require('../'+originPath);
const adoption=require('../reports/research-handoffs/20261229-closed-424-425-492-612-penghu1994-adoption-proof.json');
function previousGenderEvidence(row,district){
 const proof=adoption.sourceProofs.find(p=>p.id===row.candidacy_id);
 if(!proof){
  assert.notEqual(row.gender_source?.source_report,originPath);
  return row.gender_source;
 }
 const record=origin.rows.find(r=>r.id===row.candidacy_id);
 assert.ok(record?.originChangeSuggested);
 assert.deepEqual([record.name,record.printedGender,record.adoptedVotesAnchor,record.currentSourceReport],[row.candidate_name_official,row.gender,row.votes,proof.oldEvidence.source_report]);
 assert.deepEqual([proof.town,proof.officialName,proof.ballot,proof.votes,proof.gender],[district.town,row.candidate_name_official,+row.ballot_number,row.votes,row.gender]);
 assert.equal(row.gender_source.source_report,originPath);
 assert.equal(row.gender_source.source_url,origin.source.url);
 assert.equal(row.gender_source.source_sha256,origin.source.sha256);
 assert.equal(row.gender_source.method,'contemporaneous_registration_report_crosschecked_with_existing_candidate_identity');
 assert.deepEqual(row.gender_source,proof.newEvidence);
 assert.deepEqual(district.candidate_gender_evidence[record.name],proof.newEvidence);
 assert.deepEqual(row.gender_source.prior_gender_evidence,proof.oldEvidence);
 return row.gender_source.prior_gender_evidence;
}
test('1994 Penghu six contemporary candidate returns preserve original unknowns and verified later turnout',()=>{
 const source=archive.counties.find(c=>c.county==='澎湖縣');
 const contests=asset.contests.filter(c=>c.election_id==='1994-township'&&c.county_name==='澎湖县');
 assert.equal(contests.length,6);
 assert.equal(contests.reduce((s,c)=>s+c.valid_votes,0),44187);
 assert.deepEqual(source.profile_totals,[64068,null,44187,null]);
 assert.equal(contests.reduce((sum,c)=>sum+c.registered_voters,0),64068);
 assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>contests.reduce((sum,c)=>sum+c[k],0)),[64068,46170,44187,1983]);
 for(const d of evidence.contests){
  const c=contests.find(c=>c.district_name_official===d.town);
  assert.ok(c);
  const electorate=electorates.records.find(r=>r.contest_id===c.contest_id);
  const historic={'湖西鄉':[6870,182],'白沙鄉':[4957,45]}[d.town]||[null,null];
  const reviewed={'馬公市':[25783,1645],'湖西鄉':[6870,182],'白沙鄉':[4957,45],'西嶼鄉':[4781,59],'望安鄉':[1971,23],'七美鄉':[1808,29]}[d.town];
  assert.ok(reviewed,d.town);
  assert.deepEqual([c.registered_voters,c.ballots_cast,c.invalid_votes],[electorate.registered_voters,...reviewed]);
  assert.equal(c.ballots_cast,c.valid_votes+c.invalid_votes);
  const district=source.districts.find(x=>x.town===d.town);
  // Preserve the contemporary source's missing fields, independently verify the later official yearbook additions.
  assert.deepEqual(district.profile,[electorate.registered_voters,historic[0],c.valid_votes,historic[1]]);
  if(historic[0]===null)for(const f of ['ballots_cast','invalid_votes']){
   assert.equal(c[f+'_evidence'].source_report,laterYearbookPath);
   assert.equal(c[f+'_evidence'].value,c[f]);
   assert.ok(laterYearbook.adopted_task_ids.includes(c[f+'_evidence'].task_id));
  }
  assert.deepEqual(c.registered_voters_evidence,district.registered_voters_evidence);
  assert.equal(c.registered_voters_evidence.source_report,electoratePath);
  assert.equal(c.profile_source,electorates.source.url);
  const rows=asset.candidacies.filter(r=>r.contest_id===c.contest_id);
  assert.deepEqual(rows.map(r=>[+r.ballot_number,r.candidate_name_official,r.votes,r.elected_official]),d.candidates.map(r=>[r.number,r.name,r.votes,r.elected]));
  assert.equal(rows.reduce((s,r)=>s+r.votes,0),c.valid_votes);
  assert.ok(rows.every(r=>r.party_name_official===null&&r.party_name==='政党资料缺失'));
  assert.ok(rows.every(r=>typeof r.incumbent_at_election==='boolean'));
  for(const r of rows.filter(r=>!r.elected_official)){
   const prior=previousGenderEvidence(r,district);
   const expected=genderProof.additions.find(x=>x.candidate_id===r.candidacy_id);
   const qimeiMatch=r.candidacy_id===qimei.candidate_id;
   assert.equal(r.gender,'男');
   if(qimeiMatch){
    assert.equal(prior.source_report,qimeiPath);
    assert.equal(prior.method,'documented_sex_and_election_identity_crosscheck');
    assert.equal(r.votes,280);
   }
   if(expected){assert.equal(prior.source_report,'sources/history-expansion/research/1994-penghu-township-nonwinners-gender/evidence.json');assert.equal(prior.name,r.candidate_name_official);assert.equal(prior.method,'cross_election_explicit_gender_identity_linkage');}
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

test('1994 Penghu all 14 candidate genders and incumbency populated',()=>{const rs=asset.candidacies.filter(x=>x.candidacy_id.startsWith('1994-township:澎湖县:'));assert.equal(rs.length,14);assert.ok(rs.every(x=>x.gender==='男'&&typeof x.incumbent_at_election==='boolean'));assert.equal(rs.find(x=>x.candidate_name_official==='許有竹').incumbent_at_election,true);});


test('1994 Penghu source upgrades apply only to seven exact registration identities, retain every earlier evidence and reject wrong evidence',()=>{
 const rows=asset.candidacies.filter(x=>x.candidacy_id.startsWith('1994-township:澎湖县:'));
 const source=archive.counties.find(c=>c.county==='澎湖縣');
 const ids=origin.rows.filter(r=>r.originChangeSuggested).map(r=>r.id).sort();
 assert.equal(ids.length,7);
 assert.equal(new Set(ids).size,7);
 assert.deepEqual(adoption.sourceProofs.map(p=>p.id).sort(),ids);
 assert.deepEqual(rows.filter(r=>r.gender_source?.source_report===originPath).map(r=>r.candidacy_id).sort(),ids);
 assert.equal(adoption.newFormalValues,0);
 for(const p of adoption.sourceProofs){
  const row=rows.find(r=>r.candidacy_id===p.id), district=source.districts.find(d=>d.town===p.town);
  assert.ok(row);assert.ok(district);
  assert.deepEqual(previousGenderEvidence(row,district),p.oldEvidence);
  const tampered=[{...row,candidate_name_official:'错误候选人'},{...row,votes:row.votes+1},{...row,ballot_number:+row.ballot_number+1},{...row,gender:'女'},{...row,gender_source:{...row.gender_source,source_report:p.oldEvidence.source_report}},{...row,gender_source:{...row.gender_source,source_sha256:'0'.repeat(64)}},{...row,gender_source:{...row.gender_source,prior_gender_evidence:{...p.oldEvidence,method:'wrong'}}}];
  for(const wrong of tampered)assert.throws(()=>previousGenderEvidence(wrong,district));
  assert.throws(()=>previousGenderEvidence(row,{...district,candidate_gender_evidence:{...district.candidate_gender_evidence,[p.officialName]:p.oldEvidence}}));
 }
 for(const row of rows.filter(r=>!ids.includes(r.candidacy_id))){
  assert.notEqual(row.gender_source?.source_report,originPath);
 }
 assert.equal(rows.find(r=>r.candidate_name_official==='鄭英治').gender_source.source_report,'sources/history-expansion/research/1994-penghu-township-registration/evidence.json');
});
