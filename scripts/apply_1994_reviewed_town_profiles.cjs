'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
function apply(archive,runtime,queue,proof){
 assert.deepEqual(runtime.partialTownshipReturns,archive.partial_counties,'source/runtime evidence must match before applying');
 const next=structuredClone({archive,runtime,queue});let newProfiles=0,newFields=0,newWinnerVotes=0;
 const seen=new Set();
 for(const record of proof.records){
  const {county,town,accepted:a}=record,key=county+'|'+town;
  assert(!seen.has(key),'duplicate reviewed town');seen.add(key);
  assert.equal(record.election_date,'1994-01-29');
  assert(fields.every(f=>Number.isSafeInteger(a[f])&&a[f]>=0),'invalid vote statistic');
  assert(a.registered_voters>=a.ballots_cast&&a.ballots_cast===a.valid_votes+a.invalid_votes,'turnout does not reconcile');
  assert(Number.isSafeInteger(a.candidate_count)&&a.candidate_count>0);
  assert(record.sources.length>0&&record.sources.every(s=>s.url.startsWith('https://')&&/^[a-f0-9]{64}$/.test(s.sha256)),'missing original evidence');
  const full=next.archive.counties.filter(c=>c.county===county).flatMap(c=>c.districts).filter(d=>d.town===town);
  if(full.length){
   // A reviewed single-candidate record can subsequently be promoted. Validate the
   // exact same evidence in both layers rather than replaying a stale partial task.
   assert.equal(full.length,1,'duplicate full return');
   assert.equal(a.candidate_count,1,'full return already exists; review separately');
   assert.equal(a.elected_votes,a.valid_votes,'single-candidate votes must match valid votes');
   const d=full[0];assert.deepEqual(d.profile,fields.map(f=>a[f]),'promoted profile mismatch');
   assert.equal(d.candidates.length,1);assert.equal(d.candidates[0][1],a.elected_name);
   assert.equal(d.candidates[0][4],a.elected_votes);assert.equal(d.candidates[0][5],true);
   const cs=next.runtime.contests.filter(c=>c.election_id==='1994-township'&&c.county_name_official===county&&c.district_name_official===town);
   assert.equal(cs.length,1,'promoted runtime contest mismatch');
   assert.deepEqual(fields.map(f=>cs[0][f]),d.profile);
   const rows=next.runtime.candidacies.filter(c=>c.contest_id===cs[0].contest_id);
   assert.equal(rows.length,1);assert.equal(rows[0].candidate_name_official,a.elected_name);
   assert.equal(rows[0].votes,a.elected_votes);assert.equal(rows[0].elected_official,true);
   assert(!next.queue.tasks.some(t=>t.county===county&&t.town===town),'promoted return still in incomplete queue');
   continue;
  }
  const winners=next.archive.partial_counties.filter(c=>c.county===county).flatMap(c=>c.winners||[]).filter(w=>w.town===town);
  assert.equal(winners.length,1,'winner must match one existing partial record');
  assert.equal(winners[0].name,a.elected_name,'original winner identity mismatch');
  if(a.elected_votes!==undefined){
   assert(a.candidate_count===1&&a.elected_votes===a.valid_votes,'winner votes require a documented single-candidate contest');
   assert(winners[0].votes==null||winners[0].votes===a.elected_votes,'refuse conflicting winner votes');
   if(winners[0].votes==null){winners[0].votes=a.elected_votes;newWinnerVotes++;newFields++;}
   winners[0].votes_source_url=record.sources[0].url;
   winners[0].votes_source_locator=record.sources[0].locator;
   winners[0].votes_evidence_tier='official_single_candidate_valid_votes';
  }
  const profiles=next.archive.partial_counties.filter(c=>c.county===county).flatMap(c=>c.profiles||[]).filter(p=>p.town===town);
  assert(profiles.length<=1,'duplicate existing profile');
  const row={town,...Object.fromEntries([...fields,'candidate_count'].map(f=>[f,a[f]]))};
  if(profiles.length){for(const f of [...fields,'candidate_count'])assert.equal(profiles[0][f],a[f],'refuse conflicting existing value');}
  else{
   const source=record.sources[0];
   next.archive.partial_counties.push({county,election_date:record.election_date,supplement_type:'reviewed_turnout_profile_only',source_url:source.url,source_locator:source.locator,source_sha256:source.sha256,corroboration_sources:record.sources.slice(1),profile_totals:fields.map(f=>a[f]),profiles:[row],validation_note:'仅补录当届乡镇投票统计与候选人数；未取得完整逐人原表，不推定号次、党籍或落选者得票，不提升核心完整度。'});
   newProfiles++;newFields+=5;
  }
  const tasks=next.queue.tasks.filter(t=>t.county===county&&t.town===town);
  assert.equal(tasks.length,1,'expected one incomplete-return task');
  const t=tasks[0];
  for(const flag of ['profile_record','complete_turnout_profile','candidate_count'])if(!t.known.includes(flag))t.known.push(flag);
  t.partial_archive_indices=next.archive.partial_counties.flatMap((c,i)=>c.county===county&&(c.profiles||[]).some(p=>p.town===town)||c.county===county&&(c.winners||[]).some(w=>w.town===town)?[i]:[]);
  t.reviewed_profile_source='sources/history-1994-reviewed-town-profiles-20261202.json';
 }
 next.runtime.partialTownshipReturns=structuredClone(next.archive.partial_counties);
 // Election outcomes and all complete original returns remain byte-for-byte equivalent.
 assert.deepEqual(next.archive.counties,archive.counties);
 for(const key of Object.keys(runtime).filter(k=>k!=='partialTownshipReturns'))assert.deepEqual(next.runtime[key],runtime[key]);
 assert.equal(next.queue.missing_complete_candidate_returns,queue.missing_complete_candidate_returns);
 return {...next,summary:{reviewedProfiles:proof.records.length,newProfiles,newFields,newWinnerVotes,completeCandidateReturnsAdded:0}};
}
if(require.main===module){
 const names=['sources/history-1994-township.json','assets/history-local-1994.json','reports/1994-township-backfill-queue.json','sources/history-1994-reviewed-town-profiles-20261202.json'];
 const data=names.map(p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')));
 const result=apply(...data);
 for(const [i,key] of ['archive','runtime','queue'].entries()){
  const file=path.join(root,names[i]),old=fs.readFileSync(file,'utf8');
  const text=JSON.stringify(result[key],null,old.split('\n').length>2?2:undefined)+'\n';
  if(JSON.stringify(JSON.parse(old))!==JSON.stringify(result[key]))fs.writeFileSync(file,text);
 }
 console.log('REVIEWED_TOWN_PROFILES '+JSON.stringify(result.summary));
}
module.exports={apply};
