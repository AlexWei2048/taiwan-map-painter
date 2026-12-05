'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const archive=require('../reports/history-expansion-provincial-council-1994-taipei-original-audit.json');
const ruling=require('../reports/history-expansion-provincial-council-1994-nccu-total-conflict.json');
const snapshot=require('../assets/history-provincial-council-1994.json');
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const add=(xs,f)=>xs.reduce((a,x)=>a+f(x),0);
const canonical=s=>s.replaceAll('鍚','錫').replaceAll('鎮','镇').replaceAll('鄉','乡');
const numbers=(x,y)=>fields.forEach(f=>assert.equal(x[f],y[f],f));

test('Taipei County scanned regional roster and 29 official township profiles back existing vote totals',()=>{
 const r=archive.regional;
 const c=snapshot.contests.find(x=>x.contest_id===r.contestId);
 const people=snapshot.candidacies.filter(x=>x.contest_id===r.contestId);
 assert.equal(archive.election_date,c.election_date);
 assert.equal(r.roster.length,people.length);assert.equal(people.length,22);
 assert.equal(new Set(r.roster.map(p=>p.number)).size,22);
 for(const p of r.roster){
  const existing=people.find(x=>+x.ballot_number===p.number);assert(existing,p.number);
  assert.equal(canonical(p.name),canonical(existing.candidate_name_official));
  assert.equal(p.gender,existing.gender);assert.equal(p.votes,existing.votes);assert.equal(p.elected,existing.elected_official);
  if(p.printed_party!==null) assert.equal(p.printed_party,existing.party_name);
 }
 numbers(r.statistics,c);
 assert.equal(add(r.roster,p=>p.votes),1526644);
 assert.equal(add(r.roster.filter(p=>p.printed_party===null),p=>p.votes),38913);
 assert.equal(r.roster.filter(p=>p.elected).length,12);
 assert.equal(r.town_statistics.length,29);
 const town=snapshot.townProfiles.filter(t=>t.contest_id===r.contestId);
 assert.equal(town.length,r.town_statistics.length);
 for(const p of r.town_statistics){ const same=town.find(t=>canonical(t.town)===canonical(p.snapshotAlias||p.town));assert(same,p.town);numbers(p,same); }
 for(const f of fields)assert.equal(add(r.town_statistics,x=>x[f]),r.statistics[f]);
 assert.equal(ruling.status,'adjudicated-retain-official-return');
 assert.equal(ruling.observed.nccu.valid_votes-r.statistics.valid_votes,180);
});

test('Taipei County minority detail is internally balanced and not duplicated in province-wide counts',()=>{
 assert.equal(archive.minority.length,2);
 let cells=0,groups=0;
 for(const g of archive.minority){
  assert.equal(g.scope,'taipei-county-only');
  assert.equal(g.towns.length,29);assert.equal(new Set(g.towns.map(t=>t.town)).size,29);
  assert.deepEqual(g.towns.map(t=>t.town),archive.regional.town_statistics.map(t=>t.town));
  const candidates=snapshot.candidacies.filter(r=>r.contest_id===g.contestId);
  assert.deepEqual(candidates.map(c=>c.candidate_name_official),g.candidate_order);
  for(const t of g.towns){assert.equal(t.votes.length,candidates.length);assert(t.votes.every(v=>Number.isSafeInteger(v)&&v>=0));assert(fields.every(f=>Number.isSafeInteger(t[f])&&t[f]>=0));assert.equal(add(t.votes,v=>v),t.valid_votes);assert.equal(t.valid_votes+t.invalid_votes,t.ballots_cast);assert(t.ballots_cast<=t.registered_voters);cells+=t.votes.length;groups++;}
  assert.deepEqual(g.candidate_order.map((_,i)=>add(g.towns,t=>t.votes[i])),g.totals.votes);
  const province=snapshot.contests.find(c=>c.contest_id===g.contestId);
  fields.forEach(f=>{assert.equal(add(g.towns,t=>t[f]),g.totals[f]);assert(g.totals[f]<province[f]);});
 }
 assert.equal(cells,203);assert.equal(groups*fields.length,232);
 const shuangxi=archive.minority[0].towns.find(t=>t.town==='雙溪鄉');assert.equal(shuangxi.ballots_cast,2);assert.equal(shuangxi.invalid_votes,1);
});
