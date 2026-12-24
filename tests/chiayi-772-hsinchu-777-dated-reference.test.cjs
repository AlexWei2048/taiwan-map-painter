'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs');
const C=require('../history-village-core.js'),r=f=>JSON.parse(fs.readFileSync(f)),registry=r('assets/village-geography.json');
test('Hsinchu and Chiayi mountain maps display only admitted single-village and verified whole-group references and never legal boundaries',()=>{
 for(const [code,count,whole] of [['10004',176,2],['10010',42,0]]){
  const s=r('assets/village-elections/2026-council-mountain/'+code+'.json'),g=C.shardGeometrySelection(registry,s);
  A.deepEqual([g.status,g.date,g.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
  const features=g.files.flatMap(r).filter(x=>x.county===s.county);
  const d=C.shardReferenceMatches(s,features);A.equal(d.size,count);A.equal(C.shardCombinedReferences(s,features).size,whole);
  const stale=structuredClone(s);stale.scopedReference.electionDayLegalBoundary=true;A.equal(C.shardGeometrySelection(registry,stale).status,'boundary_pending');A.equal(C.shardReferenceMatches(stale,features).size,0);A.equal(C.shardCombinedReferences(stale,features).size,0);
 }
});

