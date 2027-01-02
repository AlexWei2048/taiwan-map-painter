'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),r=p=>JSON.parse(fs.readFileSync(path.join(root,p))),C=require('../history-village-core.js'),S=require('../scripts/council-reporting-changhua-20270102-sixteen.cjs'),R=require('../scripts/council-reporting-changhua-783-intake-audit.cjs'),h=r('assets/history-2026.json'),manifest=r('assets/village-elections/manifest.json');
for(const [b,n,a,d,voteCells,valid,oldChecks,extra,linked,only] of [['plains',9,2,7,18,50,4140,168,441,48],['mountain',7,5,2,56,18,6132,228,465,36]])test(`exact ${b} new raw, source, signed and old archive separation with preserved original audit`,()=>{
 const f=R.dataFile(b),s=r(f),q=S.check(r,{...s,file:f},h),old=q.base;A.equal(q.rows.length,n);A.equal(q.archiveRows,a);A.equal(q.freshRows,d);A.equal(q.checks,extra);A.equal(q.rows.flatMap(u=>u.votes).length,voteCells);A.equal(q.rows.reduce((z,u)=>z+u.statistics.valid_votes,0),valid);
 A.deepEqual(S.check(r,old,h).rows,[]);A.deepEqual(R.audit(r,old,h),{checks:oldChecks,issues:[]});A.deepEqual(R.audit(r,s,h),{checks:oldChecks+extra,issues:[]});
 const arch='assets/village-precincts/2026-council-reporting-10007-'+b+'-783-glyph-expanded.json';A.deepEqual(R.archiveOverlap(r,s,arch),{linked,archiveOnly:only,statisticsAlreadyPublished:linked*4,newlyPromotedArchiveRows:a,newIndependentOriginalRows:d,newFormalOriginalRows:n});A.deepEqual(R.archiveOverlap(r,old,arch),{linked:linked-a,archiveOnly:only+a,statisticsAlreadyPublished:(linked-a)*4});
 const m=manifest.datasets.find(z=>z.id==='2026-council-'+b),county=m.counties.find(z=>z.code==='10007');A.equal(county.units,old.units.length+n);
 // Each negative must reject a changed exact input, not silently bypass the old audit.
 for(const change of [z=>z.units.at(-1).stationIds.push('0000'),z=>z.units.at(-1).votes[0][1]++,z=>z.units.at(-1).statistics.registered_voters++,z=>z.units.at(-1).stationEvidence[0].signedScopeRows[0].row++,z=>z.units.at(-1).sourceCode='10007010001',z=>z.units[0].votes[0][1]++,z=>delete z.changhua2026XiabuSingleReference,z=>delete z.changhua2026EightOriginalReference,z=>delete z.changhua2026SixWholeOriginalReference]){
  const bad=structuredClone(s);change(bad);A.throws(()=>R.audit(r,bad,h));A.throws(()=>R.archiveOverlap(r,bad,arch));
 }A.throws(()=>S.check(r,{...s,file:'wrong'},h));
});
