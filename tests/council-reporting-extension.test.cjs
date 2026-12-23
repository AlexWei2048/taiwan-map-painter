'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const old=require('../scripts/council-reporting-unit-audit.cjs').audit(read);
const audit=require('../scripts/council-reporting-extension-audit.cjs').audit;
test('Fixed #917 accepted groups are disjoint; raw control rows are not new vote data',()=>{
 const result=audit(read,old);assert.equal(result.rows,370);assert.equal(result.statisticsFields,1480);assert.equal(result.controlStationRows,2850);assert.equal(result.heldRows,1);assert.equal(result.heldMappedOverlap.countyCode,'10005');
 assert.equal(old.rows,1493);assert.equal(old.statisticsFields,5972);
 const index=read('reports/village-evaluation.json');
 for(const r of index.regular.filter(r=>r.year===2026&&r.office==='council'&&r.countyCode==='10005'&&['plains','mountain'].includes(r.ballot))){
   assert.ok(r.file);assert.ok(r.reportingUnitsFile);assert.equal(r.state,'partial');assert.equal(r.status.statistics,'partial');
 }
 const chiayi=index.regular.find(r=>r.year===2026&&r.office==='council'&&r.countyCode==='10010'&&r.ballot==='mountain');
 assert.deepEqual([chiayi.units,chiayi.cells,chiayi.matched,chiayi.exactBoundaries,chiayi.reportingArchiveRowsIncludedInFormal,chiayi.status.statistics],[42,42,42,0,11,'partial_verified']);
 assert.equal(index.summary.council2026PrintedReportingUnits,2910+8+7+1+10+21+2+6+149+864+573+8);assert.equal(index.summary.council2026PrintedStatisticsFields,11640+32+28+4+40+84+8+24+596+3456+2292+32);
});
test('Reject changed candidate numbers, missing control rows, or a fabricated mapped assignment',()=>{
 const file='assets/village-precincts/2026-council-reporting-10010-mountain.json';
 const control='sources/villages/2026-council-reporting-control-917.json';
 for(const [target,mutate] of [[file,x=>x.units[0].statisticsAfter.registered_voters++],[control,x=>x.contests[0].rows.pop()],[file,x=>x.units[0].unitId='fabricated']]){
  assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o);return o},old));
 }
});
