'use strict';
const test=require('node:test'),a=require('node:assert/strict'),report=require('../reports/village-evaluation.json'),queue=require('../reports/village-backfill-queue.json'),shard=require('../assets/village-elections/1993-mayor-regional/09007.json'),issues=require('../reports/village-completeness-issues/1993-mayor-regional.json');
test('Prepared audit carries exactly seven original 1993 Matsu groups into the 1994 cycle without false boundary or roster completion',()=>{
 const row=report.regular.find(x=>x.id==='1993-mayor-regional:09007');
 a.deepEqual([row.year,row.cycle,row.date,row.units,row.combined,row.combinedReferences,row.cells,row.checks,row.exactBoundaries],[1993,1994,'1993-11-27',7,7,7,7,60,0]);
 a.equal(row.status.boundary,'unknown');a.equal(row.status.roster,'partial');a.deepEqual(row.parentIssues,[]);
 a.equal(report.regular.filter(x=>x.office==='mayor'&&x.county==='连江县'&&x.cycle===1994).length,1);
 a.ok(!queue.discovery.some(x=>x.office==='mayor'&&x.cycle===1994&&x.countyScope.split('／').includes('连江县')));
 const tasks=queue.tasks.filter(x=>x.dataFile===row.file);
 a.equal(tasks.length,4);a.deepEqual(tasks.flatMap(x=>x.combinedReferenceUnits).sort(),shard.units.map(x=>x.id).sort());
 const matsuIssues=issues.filter(x=>x.county==='连江县');a.equal(matsuIssues.length,14);a.ok(matsuIssues.every(x=>x.unitType==='combined'&&x.sourceCode===null));
 // Six previously blank counties now have 487 additional reference links.
 const restored=report.regular.filter(x=>x.id.startsWith('1993-mayor-regional:')&&['09020','10003','10018','10019','10020','10021'].includes(x.id.split(':')[1]));
 a.equal(restored.length,6);a.ok(restored.every(x=>x.exactBoundaries===0));
 a.equal(issues.length,10266);a.ok(issues.some(x=>x.county!=='连江县'&&x.unitType==='village'&&x.sourceCode===null));
});
