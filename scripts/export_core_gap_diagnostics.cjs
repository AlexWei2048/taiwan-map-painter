'use strict';
const fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const remaining=read('reports/core-completeness-remaining-20261202.json').remaining;
const report=read('reports/local-original-register-verification-20261202.json');
const evidence=read('reports/coverage-evidence-v2.json');
const matrix=read('reports/data-completeness.matrix.json');
const C=require('../history-coverage.js');
const rows=[];
for(const r of remaining){
 const actualYears=r.office==='council'&&r.year===2006?[2005,2006]:r.office==='council'&&r.year===2010?[2009,2010]:[r.year];
 const direct=report.results.filter(x=>x.office===r.office&&x.county===r.county&&actualYears.includes(x.year)).map(x=>({year:x.year,complete:x.complete,eligible:x.eligible,incompatible:x.incompatible,conflict:x.conflict,previouslyVerified:x.previouslyVerified,expectedCandidates:x.expectedCandidates,actualCandidates:x.actualCandidates,expectedContests:x.expectedContests,actualContests:x.actualContests,unmatched:x.unmatched,differentWinners:x.differentWinners,extra:x.extra}));
 const e=evidence.entries.filter(x=>x.office===r.office&&actualYears.includes(x.year)&&C.countyKey(x.county,r.year)===r.county).map(x=>({year:x.year,rosterVerified:x.rosterVerified,expectedContests:x.expectedContests,expectedCandidates:x.expectedCandidates,referenceOnly:x.referenceOnly,sourceConflict:x.sourceConflict,knownGap:x.knownGap,conflictNote:x.conflictNote,source:x.source,note:x.note}));
 const cell=matrix.offices[r.office].rows.find(x=>x.county===r.county)?.years.find(x=>x.year===r.year);
 rows.push({...r,direct,evidence:e,rosterDifferences:cell?.rosterDifferences,verificationSummary:cell?.verificationSummary,conflictNote:cell?.sourceConflictNote,coverageNotes:cell?.coverageNotes,metrics:cell?.metrics?.filter(x=>x.complete<x.total),verificationConflicts:cell?.verificationChecks?.filter(x=>!x.passed&&x.actual!=null).map(x=>({kind:x.kind,expected:x.expected,actual:x.actual}))});
}
fs.writeFileSync('reports/core-gap-diagnostics-20261202.json',JSON.stringify({remaining:rows},null,2)+'\n');
console.log('CORE_FOLLOWUP_SUMMARY '+JSON.stringify(rows.filter(r=>r.year!==1994).map(r=>({office:r.office,year:r.year,county:r.county,status:r.status,direct:r.direct.map(d=>({year:d.year,complete:d.complete,eligible:d.eligible,incompatible:d.incompatible,conflict:d.conflict,expectedCandidates:d.expectedCandidates,actualCandidates:d.actualCandidates,unmatched:d.unmatched?.map(x=>[x.district,x.number,x.name]),differentWinners:d.differentWinners?.map(x=>[x.source.district,x.source.number,x.source.name,x.source.rawMark,x.actual])})),conflictNote:r.conflictNote}))));
