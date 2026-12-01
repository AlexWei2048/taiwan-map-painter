'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const local=require('../history-local.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const evidence=read('reports/chat-field-level-turnout-reconciliation-20261201.json');
const superseding=read('reports/2002-taipei-district10-original-electorate-20261201.json');
for(const year of [1998,2002]){
 test('reconcile actual '+year+' archive retaining unresolved county source conflicts',()=>{
  const shard=read('assets/history-local-'+year+'.json');
  const archive=local.validateCouncilTownArchive(shard,read('assets/history-council-town-'+year+'.json'));
  const id=year===1998?'1998-council:新竹县:mountain:第11选举区':'2002-council:台北县:regional:第10选举区';
  const merged=local.mergeConflictTownProfiles(shard,archive);
  const expected=evidence.records.filter(r=>r.year===year);
  assert.equal(merged[id].town_profiles.length,expected.length);
  for(const row of expected){
   const profile=merged[id].town_profiles.find(p=>p.town===row.town);
   assert.ok(profile);
   for(const [field,value] of Object.entries(row.accepted))assert.equal(profile[field],year===2002&&field==='registered_voters'?superseding.towns.find(t=>t.town===row.town)[field]:value);
   assert.equal(profile.source_conflict,year===1998);
   assert.equal(profile.source_reported_registered_voters,row.raw.registered_voters);
  }
  assert.equal(local.mergeConflictTownProfiles(shard,merged),merged);
  const altered={...shard,contests:shard.contests.map(c=>c.contest_id===id?{...c,valid_votes:c.valid_votes+1}:c)};
  assert.equal(local.mergeConflictTownProfiles(altered,archive),archive);
 });
}
