'use strict';
const test=require('node:test'),A=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
for(const [code,count,votes,parentChecks,matchCount] of [['10005',276,1656,204,264],['10008',263,952,118,237]]){
 const e=M.datasets.find(x=>x.id==='2020-legislative-regional').counties.find(x=>x.code===code);
 const s=require('../'+e.file),shape=require('../'+C.shardGeometrySelection(G,s).files[0]);
 test(s.county+' official village, township, district and county votes and turnout match',()=>{
  A.deepEqual(C.validate(s),[]);
  A.deepEqual([s.units.length,s.units.reduce((n,r)=>n+r.votes.length,0),s.units.filter(u=>u.unitType==='combined').length],[count,votes,1]);
  A.deepEqual(R.reconcile(s),{checks:parentChecks,issues:[]});
  const failed=structuredClone(s);failed.units[0].districtCode='00';A.ok(R.reconcile(failed).issues.length);
 });
 test(s.county+' only dates and explicitly enabled village matches can be colored',()=>{
  A.equal(C.shardReferenceMatches(s,shape).size,matchCount);
  A.equal(C.shardCombinedReferences(s,shape).size,0);
  A.equal(C.shardGeometrySelection(G,s).exactElectionDayBoundary,false);
  A.equal(C.shardGeometrySelection(G,{...s,ballot:'mountain'}).status,'boundary_pending');
  A.equal(C.shardGeometrySelection(G,{...s,electionDate:'2016-01-16'}).status,'boundary_pending');
  const x={...s,historicalReferenceScope:{...s.historicalReferenceScope,version:'prohibited'}};
  A.equal(C.shardGeometrySelection(G,x).status,'boundary_pending');
 });
}
