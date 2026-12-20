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
