'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const audit=require('../scripts/by-election-printed-village-audit.cjs');
const data=require('../'+audit.file);
const official=require('../assets/history-by-elections.json').contests.find(c=>c.id===audit.contestId);
test('native printed village rows audit separately from missing boundaries and mapping',()=>{
 const row={id:'village:'+audit.contestId,status:{votes:'missing',statistics:'missing',mapping:'unknown',boundary:'unknown'},expectedVillages:null};
 const result=audit.apply(()=>structuredClone(data),{contests:[official]},[row]);
 assert.deepEqual(result.fields,['original_returns','statistics']);
 assert.deepEqual([result.units,result.voteCells,result.statisticsFields],[62,186,248]);
 assert.deepEqual(row.status,{votes:'recorded',statistics:'recorded',mapping:'unknown',boundary:'unknown'});
 assert.equal(row.expectedVillages,null);
 assert.equal(result.mapRenderable,false);
});
test('vote mutation, mixed grain, duplicate village, wrong candidate order and truncated roster fail closed',()=>{
 for(const mutate of [x=>x.units[0].ballotVotes[0]++,x=>x.units[0].station='0001',x=>x.units[0].villageNameAsPrinted=x.units[1].villageNameAsPrinted,x=>x.ballotOrder.reverse(),x=>x.units.pop()]){
  const bad=structuredClone(data);mutate(bad);assert.throws(()=>audit.verify(official,bad),/村里验收/);
 }
});

test('2013 Taichung and 2010 Chiayi Form 8 rows pass exact district and administrative-area accounting',()=>{
 for(const id of ['by:legislative:2013-01-26:台中市:2','by:legislative:2010-02-27:嘉義县:2']){
  const s=audit.additionalSpecs[id];
  const data=require('../'+s.file);
  const contest=require('../assets/history-by-elections.json').contests.find(c=>c.id===id);
  const expected=id.includes('台中')?[92,276,368]:[178,356,712],q=audit.verify(contest,data);
  assert.deepEqual([q.units,q.voteCells,q.statisticsFields],expected);
  assert.deepEqual(q.fields,['original_returns','statistics']);
  assert.equal(q.mapRenderable,false);
  for(const mutate of [x=>x.units[0].station='001',x=>x.units[0].ballotVotes[0]++,x=>x.units[1].villageNameAsPrinted=x.units[0].villageNameAsPrinted,x=>x.source.sha256='0'.repeat(64),x=>x.units.pop()]){
   const bad=structuredClone(data);mutate(bad);assert.throws(()=>audit.verify(contest,bad),/村里验收/);
  }
 }
});

test('2015 Form 8 intake accepts the three complete official village batches with distinct contest IDs',()=>{
 const expected={"by:legislative:2015-02-07:南投县:2":[142,426,568],"by:legislative:2015-02-07:台中市:6":[72,144,288],"by:legislative:2015-02-07:彰化县:4":[164,656,656]};
 for (const [id,counts] of Object.entries(expected)) {
  const data=require('../'+audit.additionalSpecs[id].file);
  const contest=require('../assets/history-by-elections.json').contests.find(c=>c.id===id);
  const verified=audit.verify(contest,data);
  assert.deepEqual([verified.units,verified.voteCells,verified.statisticsFields],counts);
  assert.equal(verified.mapRenderable,false);
  const misplaced=structuredClone(data);misplaced.units[0].pdfPages=[99];assert.throws(()=>audit.verify(contest,misplaced),/村里验收/);
 }
});
