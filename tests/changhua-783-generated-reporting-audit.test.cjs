'use strict';
const A=require('node:assert/strict'),{test}=require('node:test');
const r=require('../reports/village-evaluation.json'),q=require('../assets/village-precincts/2026-council-reporting-extension-783-positive.json');
const supplement=require('../assets/village-precincts/2026-council-reporting-extension-783-glyphs.json');
for(const [b,n,s,linked,single,whole] of [['plains',489,1956,439,408,31],['mountain',501,2004,460,425,35]])test('Changhua '+b+' generated audit keeps the full original-grain annex separate',()=>{
 const f=supplement.files.find(x=>x.ballot===b),x=r.regular.find(x=>x.id==='2026-council-'+b+':10007');
 A.deepEqual([x.reportingUnitsFile,x.reportingUnitRows,x.reportingStatisticsFields,x.reportingGrain],[f.file,n,s,q.grain]);
 // Whole reporting groups are exact at group granularity, not complete village statistics.
 A.equal(x.state,'partial');
 A.equal(x.status.statistics,'partial');
 A.equal(x.status.votes,'partial');
 A.ok(x.reportingArchiveOnlyRows>0);
 A.equal(x.status.boundary,'unknown');
 A.equal(x.file,'assets/village-elections/2026-council-'+b+'/10007.json');
 const read=f=>JSON.parse(require('node:fs').readFileSync(f)),live=read(x.file),newer=require('../scripts/council-reporting-changhua-20270102-sixteen.cjs').check(read,live,read('assets/history-2026.json'));
 const add=b==='plains'?[9,2,7,3,6]:[7,5,2,5,2];
 A.deepEqual([newer.rows.length,newer.archiveRows,newer.freshRows],add.slice(0,3));
 A.equal(newer.base.units.length,linked);
 A.deepEqual([x.newFormalOriginalRows,x.newlyPromotedOriginalArchiveRows,x.newIndependentOriginalRows],add.slice(0,3));
 A.deepEqual([x.reportingArchiveRowsIncludedInFormal-newer.archiveRows,x.reportingArchiveOnlyRows+newer.archiveRows,x.reportingArchiveStatisticsAlreadyPublished-newer.archiveRows*4],[linked,n-linked,linked*4]);
 A.deepEqual([x.units-newer.rows.length,x.matched-add[3],x.combinedReferences-add[4],x.exactBoundaries],[linked,single,whole,0]);
 A.deepEqual([x.units,x.matched,x.combinedReferences,x.exactBoundaries],b==='plains'?[448,411,37,0]:[467,430,37,0]);
 A.equal(r.summary.errors,0);
});
test('Fen Yuan 0247 discrepancy cannot migrate into the annex',()=>{
 const f=q.files.find(x=>x.ballot==='mountain'),all=require('../'+f.file).units.slice(f.oldRows);
 A.equal(q.heldNoticeScope.length,1);
 A.ok(all.every(x=>x.stationEvidence.every(y=>y.station!=='0247')));
});
