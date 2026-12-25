'use strict';
const test=require('node:test'), A=require('node:assert/strict'),fs=require('node:fs');
const {audit,dataFile}=require('../scripts/council-reporting-taoyuan-790-audit.cjs');
const read=f=>JSON.parse(fs.readFileSync(f)), main=read('assets/history-2026.json');
test('Taoyuan #790 disjoint two-ballot worksheet and archive close parents without attributing held scopes',()=>{
 for(const [b,checks,groups,archive,held] of [['plains',140,430,99,67],['mountain',168,358,170,53]]){
  const s=read(dataFile(b));A.deepEqual(audit(read,s,main),{checks:checks+(b==='plains'?900:1644),issues:[],groups,archiveOnly:archive,unallocatedToLegalVillages:held,directExtensionGroups:b==='plains'?7:21,formalGroups:groups+(b==='plains'?97:158),...(b==='plains'?{badeExtensionGroups:47,pingzhenExtensionGroups:43,currentArchiveOnlyGroups:2}:{mountainExactExtensionGroups:137,currentArchiveOnlyGroups:12})});
  const bad=structuredClone(s);bad.units[0].votes[0][1]++;
  A.throws(()=>audit(read,bad,main));
  const leak=structuredClone(s);leak.units[0].stationIds[0]='0483';
  A.throws(()=>audit(read,leak,main));
  if(b==='mountain'){
   const pool=structuredClone(s);pool.units.find(x=>x.unitType==='combined').unitType='village';
   A.throws(()=>audit(read,pool,main));
  }
 }
});
