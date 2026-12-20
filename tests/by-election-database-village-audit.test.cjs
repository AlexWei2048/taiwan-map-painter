'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const a=require('../scripts/by-election-database-village-audit.cjs'), by=require('../assets/history-by-elections.json');
const expected={"by:legislative:2009-03-14:苗栗县:1":[130,260,520],"by:legislative:2011-03-05:台南市:4":[99,297,396],"by:legislative:2011-03-05:高雄市:4":[72,144,288]};
test('Official historical database cases reconcile without claiming geometry',()=>{
 for(const [id,s] of Object.entries(a.specs)){
  const c=by.contests.find(x=>x.id===id),d=require('../'+s.file),r=a.verify(c,d);
  assert.deepEqual([r.units,r.voteCells,r.statisticsFields],expected[id]);
  assert.deepEqual(r.fields,['original_returns','statistics']);assert.equal(r.mapRenderable,false);
  for(const mod of [v=>v.units[0].ballotVotes[0]++,v=>v.units[0].sourceKey=v.units[1].sourceKey,v=>v.units[0].rawTownName='錯區',v=>v.source.members[1].sha256='X']){
   const bad=structuredClone(d);mod(bad);assert.throws(()=>a.verify(c,bad),/村里验收/);
  }
 }
});
