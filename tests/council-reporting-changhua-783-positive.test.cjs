'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),H=require('../scripts/council-reporting-changhua-783-positive-audit.cjs');
const q=require('../assets/village-precincts/2026-council-reporting-extension-783-positive.json');
test('Changhua printed intake preserves all prior groups and requires exact duplicate-free dual-source scope',()=>{
 const prior={groups:Object.fromEntries(q.files.map(x=>['10007:'+x.ballot,{file:x.baseFile,rows:x.oldRows}]))};
 const read=p=>require('../'+p);const result=H.audit(read,prior);
 A.equal(result.rows,573);A.equal(result.statisticsFields,2292);A.equal(result.combined,116);
 for(const modify of [u=>u.statisticsAfter.ballots_cast++,u=>u.stationEvidence[0].noticeRow++,u=>u.originalMembers.push('不在原范围')]){
  A.throws(()=>H.audit(p=>{if(p!==q.files[0].file)return read(p);const x=structuredClone(read(p));modify(x.units[q.files[0].oldRows]);return x;},prior));
 }
});
