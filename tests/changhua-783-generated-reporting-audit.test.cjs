'use strict';
const A=require('node:assert/strict'),{test}=require('node:test');
const r=require('../reports/village-evaluation.json'),q=require('../assets/village-precincts/2026-council-reporting-extension-783-positive.json');
const supplement=require('../assets/village-precincts/2026-council-reporting-extension-783-glyphs.json');
for(const [b,n,s,linked,single,whole] of [['plains',489,1956,434,408,26],['mountain',501,2004,450,425,25]])test('Changhua '+b+' generated audit keeps the full original-grain annex separate',()=>{
 const f=supplement.files.find(x=>x.ballot===b),x=r.regular.find(x=>x.id==='2026-council-'+b+':10007');
 A.deepEqual([x.reportingUnitsFile,x.reportingUnitRows,x.reportingStatisticsFields,x.reportingGrain],[f.file,n,s,q.grain]);
 // Whole reporting groups are exact at group granularity, not complete village statistics.
 A.equal(x.state,'partial');
 A.equal(x.status.statistics,'partial');
 A.equal(x.status.votes,'partial');
 A.ok(x.reportingArchiveOnlyRows>0);
 A.equal(x.status.boundary,'unknown');
 A.equal(x.file,'assets/village-elections/2026-council-'+b+'/10007.json');
 A.deepEqual([x.reportingArchiveRowsIncludedInFormal,x.reportingArchiveOnlyRows,x.reportingArchiveStatisticsAlreadyPublished],[linked,n-linked,linked*4]);
 A.deepEqual([x.units,x.matched,x.combinedReferences,x.exactBoundaries],[linked,single,whole,0]);
 A.equal(r.summary.errors,0);
});
test('Fen Yuan 0247 discrepancy cannot migrate into the annex',()=>{
 const f=q.files.find(x=>x.ballot==='mountain'),all=require('../'+f.file).units.slice(f.oldRows);
 A.equal(q.heldNoticeScope.length,1);
 A.ok(all.every(x=>x.stationEvidence.every(y=>y.station!=='0247')));
});
