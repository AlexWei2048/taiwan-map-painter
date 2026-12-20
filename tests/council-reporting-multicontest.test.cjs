'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const old=require('../scripts/council-reporting-unit-audit.cjs').audit(read);
const first=require('../scripts/council-reporting-extension-audit.cjs').audit(read,old);
const prior={groups:{...old.groups,...first.groups}};
const audit=require('../scripts/council-reporting-multicontest-audit.cjs').audit;
test('Multi-contest reporting groups preserve original grain, dependencies and old statistics',()=>{
 const r=audit(read,prior);
 assert.equal(r.rows,946);assert.equal(r.statisticsFields,3784);assert.equal(r.controlStationRows,3320);assert.equal(r.heldRows,0);
 assert.equal(r.priorYilanResearchGroups,193);assert.equal(r.priorHsinchuResearchGroups,23);assert.equal(old.rows,1493);assert.equal(first.rows,370);
 const index=read('reports/village-evaluation.json');
 assert.equal(index.summary.council2026PrintedReportingUnits,2910+8+7+1+10+21+2+6+149+864+573+8);assert.equal(index.summary.council2026PrintedStatisticsFields,11640+32+28+4+40+84+8+24+596+3456+2292+32);
 const added=index.regular.filter(x=>x.year===2026&&x.office==='council'&&['10008','10004','10002','10014'].includes(x.countyCode)&&['plains','mountain'].includes(x.ballot));
 assert.equal(added.length,8);assert.ok(added.every(x=>x.reportingUnitsFile&&x.state==='partial'));
 assert.ok(added.filter(x=>x.countyCode==='10008').every(x=>x.file&&x.status.statistics==='partial'));
 const hsinchu=added.find(x=>x.countyCode==='10004'&&x.ballot==='mountain');
 assert.deepEqual([hsinchu.file,hsinchu.units,hsinchu.cells,hsinchu.status.statistics,hsinchu.reportingArchiveRowsIncludedInFormal,hsinchu.matched,hsinchu.exactBoundaries],['assets/village-elections/2026-council-mountain/10004.json',10,42,'partial_verified',0,10,0]);
 assert.ok(added.filter(x=>x.countyCode!=='10008'&&x!==hsinchu).every(x=>!x.file&&x.status.statistics==='partial_verified'));
});
test('Reject incomplete printed groups, false legal assignment, duplicated contest and changed count',()=>{
 const file='assets/village-precincts/2026-council-reporting-10002-plains.json',control='sources/villages/2026-council-reporting-control-919-920.json';
 for(const [target,mutate] of [[file,x=>x.units[0].stationEvidence.pop()],[file,x=>x.units[0].unitId='fabricated'],[control,x=>x.contests[1]=x.contests[0]],[file,x=>x.units[0].statisticsAfter.valid_votes++]]){
  assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o);return o},prior));
 }
});
