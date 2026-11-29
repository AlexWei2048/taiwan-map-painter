const test=require('node:test');const assert=require('node:assert/strict');
const Core=require('../history-core.js');const data=require('../assets/history-2026.json');
test('2026 official township roll fills full county and all-area overview, never individual missing district',()=>{
 const idx=Core.index(data);
 const overview=(selection)=>Core.overview(Core.filter(idx,{year:2026,office:'township',...selection}));
 assert.equal(overview({}).registeredVoters,5043956);
 for(const county of ['新竹县','南投县','澎湖县']){
  const profile=data.countyElectorateProfiles.find(p=>p.county===county);
  const result=overview({countyId:profile.county_id});
  assert.equal(result.registeredVoters,profile.registered_voters);
  assert.equal(result.turnout,null);
  const missing=data.contests.find(c=>c.election_id==='2026-township'&&c.county_id===profile.county_id&&c.registered_voters===null);
  assert.equal(overview({countyId:profile.county_id,contestId:missing.contest_id}).registeredVoters,null);
 }
});
