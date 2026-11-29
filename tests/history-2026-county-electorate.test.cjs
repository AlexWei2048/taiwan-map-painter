const test=require('node:test');const assert=require('node:assert/strict');
const Core=require('../history-core.js');const data=require('../assets/history-2026.json');
test('2026 township official county profiles reconcile full coverage and actual turnout',()=>{
 const idx=Core.index(data);
 const overview=(selection)=>Core.overview(Core.filter(idx,{year:2026,office:'township',...selection}));
 assert.equal(overview({}).registeredVoters,5043956);
 for(const profile of data.countyElectorateProfiles.filter(p=>p.office==='township')){
  const cs=data.contests.filter(c=>c.election_id==='2026-township'&&c.county_id===profile.county_id);
  const result=overview({countyId:profile.county_id});
  assert.equal(result.registeredVoters,profile.registered_voters);
  assert.equal(cs.length,profile.contest_count);
  assert.equal(cs.reduce((s,c)=>s+c.registered_voters,0),profile.registered_voters);
  assert.ok(Math.abs(result.turnout-cs.reduce((s,c)=>s+c.ballots_cast,0)/profile.registered_voters*100)<1e-8);
  for(const c of cs)assert.equal(overview({countyId:profile.county_id,contestId:c.contest_id}).registeredVoters,c.registered_voters);
 }
});
test('2026 council profiles cover all 22 counties without changing contest totals',()=>{
 const profiles=data.countyElectorateProfiles.filter(p=>p.office==='council');
 assert.equal(profiles.length,22);
 assert.equal(new Set(profiles.map(p=>p.county_id)).size,22);
 assert.equal(profiles.reduce((s,p)=>s+p.registered_voters,0),19532986);
 for(const p of profiles){
  const cs=data.contests.filter(c=>c.election_id==='2026-council'&&c.county_id===p.county_id);
  assert.equal(cs.length,p.contest_count);
  assert.equal(cs.reduce((s,c)=>s+c.registered_voters,0),p.registered_voters);
  assert.equal(p.male+p.female,p.registered_voters);
 }
 const nt=profiles.find(p=>p.county==='新北市'),yl=profiles.find(p=>p.county==='云林县');
 assert.deepEqual([nt.registered_voters,nt.male,nt.female],[3427830,1642917,1784913]);
 assert.deepEqual([yl.registered_voters,yl.male,yl.female],[551377,282306,269071]);
});
