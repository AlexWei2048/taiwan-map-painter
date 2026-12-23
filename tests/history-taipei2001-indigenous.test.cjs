const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json'),geo=require('../assets/village-history/2011-01-01/63000-pre2002-unchanged-reference.json');
const shards=['mountain','plains'].map(b=>require('../assets/village-elections/2001-legislative-'+b+'/63000.json'));
for(const s of shards){
 test(s.ballot+' original groups, maps and parent reconciliation',()=>{
  assert.deepEqual(C.validate(s),[]);const r=R.reconcile(s);assert(r.checks>4000);assert.equal(r.issues.filter(x=>x.state==='conflict').length,0);
  assert.equal(C.shardGeometrySelection(reg,s).exactElectionDayBoundary,false);assert.equal(C.shardReferenceMatches(s,geo).size,s.ballot==='mountain'?332:295);assert.equal(C.shardCombinedReferences(s,geo).size,4);
  assert.equal(s.units.filter(u=>u.statistics.valid_votes>0).length,s.ballot==='mountain'?326:309)
 });
 test(s.ballot+' rejects invented values or altered group ranges',()=>{
  let x=structuredClone(s);x.units[0].votes[0][1]++;x.units[0].statistics.valid_votes++;assert(R.reconcile(x).issues.some(i=>i.state==='conflict'));
  x=structuredClone(s);x.units[0].statistics.registered_voters=0;assert(C.validate(x).length);assert(R.reconcile(x).issues.some(i=>i.state==='conflict'));
  x=structuredClone(s);let k=Object.keys(x.historicalReferenceScope.combinedCodes)[0];x.historicalReferenceScope.combinedCodes[k][0]=Object.values(x.historicalReferenceScope.unitCodes)[0];assert.equal(C.shardGeometrySelection(reg,x).status,'boundary_pending');assert(R.reconcile(x).issues.some(i=>i.state==='conflict'));
  x=structuredClone(s);let q=x.units.find(u=>u.unitType==='combined');q.sourceStationIds.pop();assert(R.reconcile(x).issues.some(i=>i.state==='conflict'));
 });
}

