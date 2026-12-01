'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Core=require('../history-core.js');
const Turnout=require('../history-presidential-turnout.js');
const snapshot=year=>JSON.parse(fs.readFileSync('assets/history-president-'+year+'.json','utf8'));

test('verified presidential county turnout fills every county for 2012, 2016, 2020, 2024',()=>{
 assert.deepEqual(Turnout.years,[2012,2016,2020,2024]);
 for(const year of Turnout.years){
  const shard=Turnout.enrich(snapshot(year));
  assert.equal(shard.contests.length,22);
  assert.ok(shard.contests.every(c=>Number.isInteger(c.registered_voters)&&
   Number.isInteger(c.ballots_cast)&&Number.isInteger(c.invalid_votes)),String(year));
  assert.ok(shard.contests.every(c=>c.valid_votes+c.invalid_votes===c.ballots_cast),String(year));
  assert.equal(shard.contests.reduce((sum,c)=>sum+c.registered_voters,0),shard.national.registered_voters);
  assert.equal(shard.contests.reduce((sum,c)=>sum+c.ballots_cast,0),shard.national.ballots_cast,year+' exact national turnout reconciliation');
  assert.equal(shard.contests.reduce((sum,c)=>sum+c.invalid_votes,0),shard.national.invalid_votes);
  assert.ok(/^https:\/\//.test(shard.provenance.countyTurnoutSource));
 }
});

test('county presidential overview never displays national turnout statistics for one county',()=>{
 const shard=Turnout.enrich(snapshot(2024));
 const indexed=Core.index(shard);
 const taipei=shard.contests.find(c=>c.county_name==='台北市');
 assert.ok(taipei);
 const scoped=Core.filter(indexed,{year:2024,office:'president',contestId:taipei.contest_id});
 const summary=Core.overview(scoped);
 assert.equal(scoped.contests.length,1);
 assert.deepEqual([summary.registeredVoters,summary.ballotsCast,summary.invalidVotes],
  [2090062,1552592,10581]);
 assert.equal(summary.validVotes,taipei.valid_votes);
 const national=Core.overview(Core.filter(indexed,{year:2024,office:'president'}));
 assert.equal(national.registeredVoters,19548531);
 assert.equal(national.ballotsCast,14048311);
 assert.equal(national.invalidVotes,100805);
});

test('2022 individual council contest overview comes from its own original turnout record',()=>{
 const snap=JSON.parse(fs.readFileSync('assets/history-2022.json','utf8'));
 const indexed=Core.index(snap);
 const contest=snap.contests.find(c=>c.election_id==='2022-council'&&
  c.county_name==='高雄市'&&c.electorate==='regional');
 assert.ok(contest);
 const scoped=Core.filter(indexed,{year:2022,office:'council',contestId:contest.contest_id});
 const summary=Core.overview(scoped);
 assert.equal(scoped.contests.length,1);
 assert.equal(summary.registeredVoters,contest.registered_voters);
 assert.equal(summary.ballotsCast,contest.ballots_cast);
 assert.equal(summary.validVotes,contest.valid_votes);
 assert.equal(summary.invalidVotes,contest.invalid_votes);
 assert.notEqual(summary.registeredVoters,null);
});

test('1996–2024 verified CEC turnout profiles cover every archived presidential township exactly',()=>{
 const expected={1996:369,2000:369,2004:368,2008:368,2012:368,2016:368,2020:368,2024:368};
 for(const [rawYear,expectedTowns] of Object.entries(expected)){
  const year=Number(rawYear),shard=snapshot(year),profiles=shard.townProfiles.filter(p=>p.office==='president');
  assert.equal(profiles.length,expectedTowns,String(year)+' registered township profiles');
  const votes=new Map();
  for(const r of shard.rows){
   if(r.type!=='president'||r.level!=='town')continue;
   const key=r.county+'|'+r.town;
   votes.set(key,(votes.get(key)||0)+r.votes);
  }
  assert.equal(votes.size,expectedTowns,String(year)+' unique source township vote records');
  for(const p of profiles){
   const key=p.county+'|'+p.town;
   assert.equal(p.valid_votes,votes.get(key),year+' '+key+' CEC valid votes match candidate returns');
   assert.ok(Number.isSafeInteger(p.registered_voters)&&p.registered_voters>=p.ballots_cast,
    year+' '+key+' legal voter bounds');
   assert.equal(p.valid_votes+p.invalid_votes,p.ballots_cast,year+' '+key+' valid+invalid');
  }
 }
});

test('2024 final national figures reconcile to all 22 counties and 368 town profiles without one-vote exceptions',()=>{
 const s=snapshot(2024),fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],expected=[19548531,14048311,13947506,100805];
 assert.deepEqual(fields.map(k=>s.national[k]),expected);
 for(const rows of [s.contests,s.townProfiles])assert.deepEqual(fields.map(k=>rows.reduce((n,r)=>n+r[k],0)),expected);
 assert.equal(s.townProfiles.length,368);
 assert.deepEqual(s.national.candidate_totals.map(c=>c.votes).sort((a,b)=>a-b),[3690466,4671021,5586019]);
 assert.throws(()=>Turnout.enrich({...s,national:{...s.national,ballots_cast:14048310}}),/无法与全台/);
});
