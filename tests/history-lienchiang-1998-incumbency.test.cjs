'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../history-local.js');
const raw=require('../assets/history-local-1998.json');
const proof=require('../sources/history-expansion/research/1998-lienchiang-hualien-council-scope/contemporary-returns.json');
const scopes=require('../sources/history-expansion/research/1998-lienchiang-hualien-council-scope/evidence.json');
const fetcher=async url=>{const p=path.join(__dirname,'..',url.split('?')[0]);return {ok:fs.existsSync(p),status:fs.existsSync(p)?200:404,json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}};
test('1998 Lienchiang eight corrected incumbent values reach runtime rows; preserve all candidate votes and winners',async()=>{
 const loaded=await L.load(1998,fetcher);
 const fixes=[...proof.incumbentCandidates.map(r=>r.candidateId),scopes.findings.candidateCorrection.candidateId];
 assert.equal(new Set(fixes).size,8);
 for(const id of fixes){
  const before=raw.candidacies.find(c=>c.candidacy_id===id),after=loaded.candidacies.find(c=>c.candidacy_id===id),d=loaded.contests.find(c=>c.contest_id===before.contest_id);
  assert.equal(before.incumbent_at_election,false);assert.equal(after.incumbent_at_election,true);assert.equal(after.incumbent_at_election_original,false);
  assert.equal(after.votes,before.votes);assert.equal(after.elected_official,before.elected_official);assert.equal(after.party_name,before.party_name);
  const office=id.includes('-township:')?'township':'council';
  const rows=loaded.rows.filter(r=>r.type===office&&r.county==='连江县'&&r.name===before.candidate_name&&Number(r.number)===Number(before.ballot_number)&&(office==='township'?r.town===d.district_name:r.district===d.district_name));
  assert.equal(rows.length,1);assert.equal(rows[0].incumbent,true);assert.equal(rows[0].votes,before.votes);
 }
 const newId='1998-township:连江县:regional:莒光乡:2';
 const added=loaded.candidacies.find(c=>c.candidacy_id===newId),original=raw.candidacies.find(c=>c.candidacy_id===newId);
 assert.equal(original.incumbent_at_election,false);assert.equal(added.incumbent_at_election,true);assert.equal(added.incumbent_at_election_original,false);assert.equal(added.votes,380);assert.equal(added.elected_official,original.elected_official);
 const other=loaded.candidacies.filter(c=>c.contest_id.includes(':连江县:')&&!fixes.includes(c.candidacy_id)&&c.candidacy_id!==newId);
 for(const c of other)assert.equal(c.incumbent_at_election,raw.candidacies.find(x=>x.candidacy_id===c.candidacy_id).incumbent_at_election);
 const q=loaded.contests.find(c=>c.contest_id===proof.quotaEvidence.contestId);
 assert.equal(q.reserved_seats,1);assert.equal(q.reserved_seats_corroboration.original_notice_verified,false);
});
test('1998 Lienchiang contemporary returns reconcile all 24 candidate keys and 32 statistics without double entry',()=>{
 let count=0,stats=0,labels=0;
 for(const r of proof.records){
  const d=raw.contests.find(c=>c.contest_id===r.contestId);
  assert.deepEqual(proof.statisticsColumns.map(k=>d[k]),r.statistics);stats+=4;
  const cs=raw.candidacies.filter(c=>c.contest_id===r.contestId);
  assert.equal(cs.length,r.candidates.length);assert.equal(cs.reduce((a,c)=>a+c.votes,0),r.statistics[2]);assert.equal(cs.filter(c=>c.elected_official).length,d.seats);
  for(const [n,name,party,v,e] of r.candidates){const c=cs.find(c=>Number(c.ballot_number)===n);assert.deepEqual([c.candidate_name_official,c.votes,c.elected_official],[name,v,e]);if(party!==null){assert.equal(c.party_name_official,party);labels++}count++;}
 }
 assert.deepEqual([count,stats,labels],[24,32,23]);
});

test('1998 Lienchiang tenure adjudication resolves only the stale NCCU incumbent mismatch',async()=>{
 const H=require('../history-coverage.js'),e=require('../reports/coverage-evidence-v2.json');
 const entries=e.entries.filter(x=>x.year===1998&&x.office==='township'&&x.county==='连江县'),verifiedChecks=e.verifiedChecks.filter(x=>x.year===1998&&x.office==='township'&&x.county==='连江县'&&x.kind==='candidate_records');
 assert.equal(entries.length,1);assert.equal(verifiedChecks.length,1);
 const options={evidence:{entries,verifiedChecks}},snapshot=await L.load(1998,fetcher),id='1998-township:连江县:regional:东引乡:1';
 const county=s=>H.analyze(s,'township',undefined,options).counties.find(x=>x.county==='连江县');
 const c=county(snapshot),check=c.verificationChecks.find(x=>x.kind==='candidate_records');
 assert.equal(c.status,'core');assert.equal(c.verificationSummary.conflicts,0);assert.equal(check.passed,true);
 assert.equal(check.originalExpected.find(x=>x[0]===id)[5],false);assert.equal(check.expected.find(x=>x[0]===id)[5],true);assert.equal(verifiedChecks[0].expected.find(x=>x[0]===id)[5],false);
 assert.equal(c.evidenceDimensions.boundary,false);
 const bad={...snapshot,candidacies:snapshot.candidacies.map(x=>x.candidacy_id===id?{...x,incumbent_source:undefined}:x)};
 assert.equal(county(bad).verificationChecks.find(x=>x.kind==='candidate_records').passed,false);
 const changed={...snapshot,candidacies:snapshot.candidacies.map(x=>x.candidacy_id===id?{...x,votes:329}:x)};
 assert.equal(county(changed).verificationChecks.find(x=>x.kind==='candidate_records').passed,false);
});
