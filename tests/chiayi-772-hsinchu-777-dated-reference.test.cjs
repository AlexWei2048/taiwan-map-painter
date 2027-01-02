'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs');
const C=require('../history-village-core.js'),r=f=>JSON.parse(fs.readFileSync(f)),registry=r('assets/village-geography.json');
test('Hsinchu and Chiayi mountain maps display only admitted single-village and verified whole-group references and never legal boundaries',()=>{
 for(const [code,count,whole] of [['10004',176,5],['10010',42,0]]){
  const live=r('assets/village-elections/2026-council-mountain/'+code+'.json'),codePrior=C.chiayi2026OfficialCodesPrior(live)??live,s=code==='10004'?require('../scripts/council-reporting-hsinchu-777-five-scope.cjs').prior777(live):(C.chiayi2026SixtyFourPrior(codePrior)??codePrior),g=C.shardGeometrySelection(registry,s);
  A.deepEqual([g.status,g.date,g.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
  const features=g.files.flatMap(r).filter(x=>x.county===s.county);
  const d=C.shardReferenceMatches(s,features);A.equal(d.size,count);A.equal(C.shardCombinedReferences(s,features).size,whole);
  if(code==='10004'){const now=C.shardReferenceMatches(live,features),groups=C.shardCombinedReferences(live,features),oldGroups=C.shardCombinedReferences(s,features);A.deepEqual(C.shardGeometrySelection(registry,live),g);A.deepEqual([now.size,groups.size],[179,7]);A.deepEqual([...now].slice(0,count),[...d]);A.deepEqual([...groups].slice(0,whole),[...oldGroups]);}
  const stale=structuredClone(s);stale.scopedReference.electionDayLegalBoundary=true;A.equal(C.shardGeometrySelection(registry,stale).status,'boundary_pending');A.equal(C.shardReferenceMatches(stale,features).size,0);A.equal(C.shardCombinedReferences(stale,features).size,0);
 }
});

