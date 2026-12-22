const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json'),f=require('../assets/village-history/2011-01-01/09007-2001-legislative-reference.json');
for(const y of [1997,2001])test(y+' Lienchiang mayor original ballot and historical reference maps',()=>{
 const s=require('../assets/village-elections/'+y+'-mayor-regional/09007.json');
 a.deepEqual(R.reconcile(s),{checks:y===1997?192:210,issues:[]});a.deepEqual(C.validate(s),[]);
 a.equal(C.shardGeometrySelection(G,s).exactElectionDayBoundary,false);a.equal(C.shardCombinedReferences(s,f).size,y===1997?6:5);a.equal(C.shardReferenceMatches(s,f).size,y===1997?0:3);
 const bad=structuredClone(s);bad.units[0].referenceMemberNames.pop();a.equal(C.shardGeometrySelection(G,bad).status,'boundary_pending');a.ok(R.reconcile(bad).issues.length);
});
