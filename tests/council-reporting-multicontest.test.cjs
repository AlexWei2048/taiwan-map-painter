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
 for(const [ballot,units,cells,archiveOnly,linked,singles,whole] of [['plains',170,340,19,167,167,3],['mountain',178,772,12,160,176,2]]){
  const h=added.find(x=>x.countyCode==='10004'&&x.ballot===ballot);
  assert.deepEqual([h.file,h.units,h.cells,h.status.statistics,h.reportingArchiveRowsIncludedInFormal,h.reportingArchiveOnlyRows,h.matched,h.combinedReferences,h.exactBoundaries],['assets/village-elections/2026-council-'+ballot+'/10004.json',units,cells,'partial_verified',linked,archiveOnly,singles,whole,0]);
 }
 for(const [b,units,cells,matches,whole,left,archiveLinked] of [['plains',156,156,152,4,75,127],['mountain',134,268,124,10,89,119]]){
  const y=added.find(x=>x.countyCode==='10002'&&x.ballot===b);
  assert.deepEqual([y.file,y.units,y.cells,y.matched,y.combinedReferences,y.exactBoundaries,y.status.statistics,y.reportingArchiveOnlyRows,y.reportingArchiveRowsIncludedInFormal,y.reportingArchiveStatisticsAlreadyPublished],['assets/village-elections/2026-council-'+b+'/10002.json',units,cells,matches,whole,0,'partial_verified',left,archiveLinked,4*archiveLinked]);
 }

 for(const ballot of ['plains','mountain']){
  const result=r.groups['10014:'+ballot];
  assert.equal(result.adoptedIntoVillage,139);
  const t=added.find(x=>x.countyCode==='10014'&&x.ballot===ballot);
  assert.equal(t.file,'assets/village-elections/2026-council-'+ballot+'/10014.json');
  assert.deepEqual([t.units,t.cells,t.matched,t.exactBoundaries,t.reportingArchiveOnlyRows,t.reportingArchiveRowsIncludedInFormal,t.reportingArchiveStatisticsAlreadyPublished],[139,ballot==='plains'?457:342,139,0,0,139,556]);
 }
});
test('Reject incomplete printed groups, false legal assignment, duplicated contest and changed count',()=>{
 const file='assets/village-precincts/2026-council-reporting-10002-plains.json',control='sources/villages/2026-council-reporting-control-919-920.json';
 for(const [target,mutate] of [['assets/village-elections/2026-council-plains/10014.json',x=>x.units[0].sourceReportingKey='bad'],[file,x=>x.units[0].stationEvidence.pop()],[file,x=>x.units[0].unitId='fabricated'],[control,x=>x.contests[1]=x.contests[0]],[file,x=>x.units[0].statisticsAfter.valid_votes++]]){
  assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o);return o},prior));
 }
});

test('reject a same-name Xinpu association that lacks the approved station partition',()=>{
 const target='assets/village-elections/2026-council-plains/10004.json';
 assert.throws(()=>audit(p=>{const o=read(p);if(p===target)o.units.find(u=>u.nameOfficial==='文山里').stationIds[0]='0250';return o},prior));
});


test('reject a new Hsinchu original-notice witness whose archive identity or station scope changes',()=>{
 const target='assets/village-elections/2026-council-plains/10004.json';
 for (const mutate of [x=>x.sourceReportingKey='unproved',x=>x.stationIds[0]='0250',x=>x.statistics.valid_votes++]) {
  assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o.units.find(u=>u.sourceId==='822-official-notice-20261224'));return o},prior));
 }
});

test('Reject a whole-group witness whose original reporting key, station, member or vote differs',()=>{
 for(const target of ['assets/village-elections/2026-council-plains/10004.json','assets/village-elections/2026-council-plains/10002.json']){
  for(const mutate of [x=>x.sourceReportingKey='unproved',x=>x.stationIds[0]='0000',x=>x.printedVillageLabels[0]='虚构村',x=>x.statistics.valid_votes++]){
   assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o.units.find(u=>u.sourceId==='20261224-hcyl-original-combined'));return o},prior));
  }
 }
});
