'use strict';
const {test}=require('node:test'),A=require('node:assert/strict');
const x=require('../reports/village-evaluation.json');
for(const [b,n,s] of [['plains',444,1776],['mountain',441,1764]]) test('Generated Taipei '+b+' audit keeps archive and runtime counts separate',()=>{
 const r=x.regular.find(q=>q.id==='2026-council-'+b+':63000');
 A.deepEqual([r.units,r.reportingArchiveRowsIncludedInFormal,r.reportingArchiveOnlyRows,r.reportingArchiveStatisticsAlreadyPublished],[n,n,4,s]);
 A.equal(r.state,'partial'); A.equal(r.status.boundary,'unknown'); A.equal(r.status.mapping,'unknown');
 A.equal(x.summary.errors,0);
});