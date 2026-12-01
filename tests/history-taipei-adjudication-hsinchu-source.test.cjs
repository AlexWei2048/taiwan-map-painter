'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const L=require('../history-local.js'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
const taipei='sources/history-2002-taipei-nccu-adjudication-20261201.json',hsinchu='reports/1994-hsinchu-council-gazette-crosscheck-20261201.json';
test('all 167 NCCU Taipei and 61 original-table Hsinchu candidate checks reach the live coverage engine',async()=>{
 const e=read('reports/coverage-evidence-v2.json');
 for(const [year,report,count] of [[2002,taipei,167],[1994,hsinchu,61]]){
  const shard=await L.loadCycle(year,'council',fetcher),result=C.analyze(shard,'council',norm,{evidence:e});
  const checks=result.all.verificationChecks.filter(c=>c.report===report);assert.equal(checks.length,count);assert.ok(checks.every(c=>c.passed));
  const entry=e.entries.find(e=>e.rosterVerificationReport===report);assert.ok(entry.rosterVerified);assert.equal(new Set(entry.candidateIds).size,count);
  const damaged=structuredClone(shard),c=damaged.candidacies.find(c=>c.candidacy_id===entry.candidateIds[0]);c.votes++;
  const changed=C.analyze(damaged,'council',norm,{evidence:e});assert.ok(changed.all.verificationChecks.some(c=>c.report===report&&!c.passed));
 }
});
test('Taipei adjudication changes only two district vote statistics and keeps disputed source values visible',async()=>{
 const proof=read(taipei),s=await L.load(2002,fetcher),by=await L.loadCouncilTownArchive(s,fetcher);
 assert.equal(proof.districts.length,12);assert.equal(proof.countyCandidateCount,167);
 assert.deepEqual(proof.acceptedDistrictChanges.map(c=>[c.field,c.previous,c.accepted]),[['ballots_cast',62264,62260],['invalid_votes',753,749]]);
 const d=proof.districts.find(d=>d.district===3),a=s.contests.find(c=>c.contest_id===d.contestId);
 assert.deepEqual(proof.fields.map(f=>a[f]),[163865,62260,61511,749]);
 assert.deepEqual(proof.fields.map(f=>by[d.contestId].town_profiles.reduce((n,t)=>n+t[f],0)),d.acceptedProfile);
 assert.equal(proof.districts.find(d=>d.district===7).sourceTownTotals,null,'empty source table is not a zero-valued profile');
 assert.deepEqual([proof.originalResultDiscrepancy.scanVotes,proof.originalResultDiscrepancy.acceptedVotes],[948,949]);
 const preserved=s.candidacies.find(c=>c.contest_id.endsWith(':plains:第11选举区')&&c.ballot_number==='3');assert.equal(preserved.votes,949);
 const entry=read('reports/coverage-evidence-v2.json').entries.find(e=>e.year===2002&&e.office==='council'&&e.county==='台北县');
 assert.equal(entry.sourceConflict,false);assert.equal(entry.resolvedSourceConflict.report,taipei);assert.ok(entry.resolvedSourceConflict.previousNote);
 // A changed source town or changed accepted district total cannot replay this correction.
 const raw=L.validateCouncilTownArchive(s,read('assets/history-council-town-2002.json'));
 for(const mutate of [p=>p.districts.find(d=>d.district===3).profileSource.rows[0][3]='61512',p=>p.districts.find(d=>d.district===3).profileSource.rows[0][0]='錯誤地區']){
  const p=structuredClone(proof);mutate(p);assert.equal(L.merge2002TaipeiAdjudicatedProfiles(s,raw,p),raw);
 }
 const changed=structuredClone(s);changed.contests.find(c=>c.contest_id===d.contestId).invalid_votes++;
 assert.equal(L.merge2002TaipeiAdjudicatedProfiles(changed,raw,proof),raw);
});
test('Hsinchu county-gazette proof preserves four name variants, and verifies source detail rather than its inconsistent aggregate table',()=>{
 const p=read(hsinchu);assert.deepEqual(p.pdfPages,[240,241,242]);assert.equal(Object.keys(p.nameVariants).length,4);
 assert.deepEqual(p.totals,{contests:8,candidates:61,elected:30,votes:195660});
 assert.equal(p.sourceKind,'official_county_gazette_transcription_of_contemporary_register');
 assert.match(p.limitations,/现任|現任/);
});
