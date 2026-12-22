const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json'),f=require('../assets/village-history/2011-01-01/09007-2001-legislative-reference.json');
for(const o of ['president','national-assembly'])test('1996 Lienchiang '+o+' separate original ballot and whole-group map',()=>{
 const s=require('../assets/village-elections/1996-'+o+'-regional/09007.json');
 a.deepEqual(R.reconcile(s),{checks:262,issues:[]});a.deepEqual(C.validate(s),[]);
 a.equal(C.shardGeometrySelection(G,s).exactElectionDayBoundary,false);a.equal(C.shardCombinedReferences(s,f).size,6);a.equal(C.shardReferenceMatches(s,f).size,0);
 const bad=structuredClone(s);bad.units[0].referenceMemberNames.pop();a.equal(C.shardGeometrySelection(G,bad).status,'boundary_pending');a.ok(R.reconcile(bad).issues.length);
});
