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

test('2019 five official Form 8 village tables reconcile each original row; no geometry implied',()=>{
 const expected={"by:legislative:2019-03-16:新北市:3":[103,309,412],"by:legislative:2019-03-16:彰化县:1":[119,357,476],"by:legislative:2019-03-16:台南市:2":[179,1074,716],"by:legislative:2019-03-16:金门县:all":[37,222,148],"by:legislative:2019-01-27:台北市:2":[63,315,252]};
 for (const [id,counts] of Object.entries(expected)) {
  const s=audit.additionalSpecs[id], data=require('../'+s.file), archive=require('../'+s.archive);
  const contest=require('../assets/history-by-elections.json').contests.find(c=>c.id===id);
  const verified=audit.verify(contest,data,archive);
  assert.deepEqual([verified.units,verified.voteCells,verified.statisticsFields],counts);
  assert.equal(verified.mapRenderable,false);
  const duplicate=structuredClone(data);duplicate.units[1].originalRowReferences=duplicate.units[0].originalRowReferences.slice();
  assert.throws(()=>audit.verify(contest,duplicate,archive),/固定原表行/);
  const swapped=structuredClone(data),v=swapped.units[0],w=swapped.units.find((u,i)=>i>0&&u.townNameAsPrinted===v.townNameAsPrinted);
  [v.ballotVotes,w.ballotVotes]=[w.ballotVotes,v.ballotVotes];[v.turnout,w.turnout]=[w.turnout,v.turnout];
  assert.throws(()=>audit.verify(contest,swapped,archive),/逐所重算/);
 }
});

test('2009 Yunlin, 2022 Taichung and 2023 Nantou archival Form 8 produce exact named villages',()=>{
 const map={"by:legislative:2009-09-26:云林县:2":[178,534,712],"by:legislative:2022-01-09:台中市:2":[90,450,360],"by:legislative:2023-03-04:南投县:2":[143,572,572]};
 for(const [id,want] of Object.entries(map)){
  const s=audit.additionalSpecs[id],d=require('../'+s.file),a=require('../'+s.archive);
  const contest=require('../assets/history-by-elections.json').contests.find(c=>c.id===id);
  const v=audit.verify(contest,d,a); assert.deepEqual([v.units,v.voteCells,v.statisticsFields],want);
  const wrong=structuredClone(d);wrong.units[0].originalRowReferences[0].pdfPage=998;
  assert.throws(()=>audit.verify(contest,wrong,a),/固定原表行/);
  if(s.confirmedException){
   const row=d.units.find(x=>x.villageNameAsPrinted==='卡里布安村');
   assert.equal(row.townNameAsPrinted,'信義鄉');assert.deepEqual(row.originalRowReferences.map(x=>x.id),['0243']);
   assert.throws(()=>audit.verify(contest,{...d,confirmedException:{...d.confirmedException,established:'2024-01-01'}},a),/当届新增村/);
  }
 }
});
