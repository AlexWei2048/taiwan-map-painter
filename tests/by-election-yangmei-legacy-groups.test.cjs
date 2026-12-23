'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),C=require('../history-by-election-core.js');
const id='by:legislative:2010-01-09:桃園县:2',c=require('../assets/history-by-elections.json').contests.find(x=>x.id===id),s=require('../assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json'),old=require('../assets/historical-by-election-returns/2010-01-09-taoyuan-d2-legacy-label-groups.json');
const m=require('../assets/by-election-village-reference/2011-10012/10003-d2-2010-01-09-legacy-groups.json');
test('Yangmei renders four verified whole pre-split reporting scopes, retaining all six original groups without vote division',()=>{
 A.ok(C.legacyVillageReport(old,c,s));A.equal(s.units.length,93);A.equal(old.rows.length,6);
 const ref=C.legacyVillageMapReference(id);A.ok(ref);A.equal(ref.exactElectionDayBoundary,false);A.equal(C.legacyVillageMapReference(id.replace(':2',':3')),null);
 const rows=C.legacyVillageMapRows(old,c,s,m);A.ok(rows);A.equal(rows.length,4);A.equal(new Set(rows.flatMap(r=>r.memberIds)).size,8);
 A.deepEqual(rows.map(r=>[r.unit.villageNameAsPrinted,r.unit.ballotVotes,r.unit.turnout.valid]),[['梅溪里、瑞溪里',[567,21,571],1159],['金溪里、三民里',[734,7,543],1284],['裕成里、裕新里',[802,12,441],1255],['高山里、高上里',[755,16,867],1638]]);
 for(const mutate of [
  x=>x.exactElectionDayBoundary=true,x=>x.groups[0].ballotVotes[0]++,x=>x.groups[0].members[1][0]='68000040038',x=>x.groups[0].stations.reverse(),x=>x.heldPrintedLabels.pop(),x=>x.groups[0].shape.d='M0,0L1,1Z'
 ]){const b=structuredClone(m);mutate(b);A.equal(C.legacyVillageMapRows(old,c,s,b),null)}
 const changed=structuredClone(old);changed.rows[0].ballotVotes[0]++;A.equal(C.legacyVillageMapRows(changed,c,s,m),null);
});

test('audit adds the already published six original groups without claiming new votes; only four map groups counted',()=>{
 const {auditYangmeiLegacy}=require('../scripts/by-election-combined-village-audit.cjs');
 const rec=auditYangmeiLegacy(f=>require('../'+f),require('../assets/history-by-elections.json'));
 A.deepEqual([rec.units,rec.voteCells,rec.statisticsFields,rec.referenceGroups,rec.referenceMemberCount,rec.heldGroups,rec.alreadyPublishedOriginalReturns],[6,18,24,4,8,2,true]);
});
