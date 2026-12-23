'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const q=require('../scripts/council-reporting-keelung-762-intake-audit.cjs'),r=f=>JSON.parse(fs.readFileSync(f)),C=require('../history-village-core.js'),g=r('assets/village-geography.json'),p=r('assets/history-2026.json');
test('Keelung two ballot scopes admit 132 confirmed single villages, not archive-only or unresolved scopes',()=>{
 for(const [b,count,n,checks] of [['plains',73,1567,618],['mountain',59,93,856]]){
  const s=r(q.dataFile(b)),x=q.audit(r,s,p);A.deepEqual([x.checks,x.issues.length,s.units.length,s.units.reduce((a,x)=>a+x.statistics.valid_votes,0)],[checks,0,count,n]);
  const o=q.archiveOverlap(r,s,'assets/village-precincts/2026-council-reporting-10017-'+b+'-expanded.json');A.deepEqual(o,b==='plains'?{linked:9,archiveOnly:46,statisticsAlreadyPublished:36}:{linked:24,archiveOnly:51,statisticsAlreadyPublished:96});
  const plan=C.shardGeometrySelection(g,s);A.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
  const fs=plan.files.flatMap(r).filter(u=>u.county==='基隆市');A.equal(C.shardReferenceMatches(s,fs).size,count);A.equal(C.shardCombinedReferences(s,fs).size,0);
  const change=structuredClone(s);change.units[0].statistics.valid_votes++;
  A.throws(()=>q.audit(r,change,p));
  const fake=structuredClone(s);fake.scopedReference.sha256='f'.repeat(64);A.equal(C.shardGeometrySelection(g,fake).status,'boundary_pending');A.equal(C.shardReferenceMatches(fake,fs).size,0);
 }
});

