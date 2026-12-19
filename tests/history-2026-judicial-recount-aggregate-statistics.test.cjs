'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
test('court aggregate invalid ballots remain separate from CEC votes and lower levels',()=>{
 const data=read('assets/history-2026-judicial-recount-statistics.json');
 const cec=read(data.companionAsset);
 assert.equal(data.electionDate,cec.electionDate);
 assert.equal(data.version,'court-recount-aggregate-statistics');
 assert.deepEqual(data.records.map(r=>[r.contestId,r.scope,r.statistics.invalidVotes]),[["council:66000:04","district",1806],["mayor:10015","county",2993]]);
 for(const r of data.records){
  assert.deepEqual(Object.keys(r.statistics),['invalidVotes']);
  assert.equal(cec.contests[r.contestId].granularity,r.scope);
  assert.equal(cec.contests[r.contestId].jurisdictionTurnout,null);
  assert.equal(r.ballotsCast,null);
  assert.equal(r.lowerLevelReturns,null);
  assert.equal(new URL(r.source.url).hostname,'www.judicial.gov.tw');
 }
});
