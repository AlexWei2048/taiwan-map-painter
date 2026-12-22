const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json'),f=require('../assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),e=require('../reports/research-handoffs/20261223-2004-2012-lienchiang-maps/scope-evidence.json');
for(const [key,spec] of Object.entries(e.spec))test(key+' Lienchiang dated whole reporting scope and independent original parent totals',()=>{
 const s=require('../assets/village-elections/'+key+'/09007.json'),r=R.reconcile(s);a.deepEqual(r.issues,[]);a.ok(r.checks>0);a.equal(r.scopeChecks,84);
 a.deepEqual(C.validate(s),[]);a.equal(C.shardGeometrySelection(G,s).exactElectionDayBoundary,false);a.equal(C.shardReferenceMatches(s,f).size,1);a.equal(C.shardCombinedReferences(s,f).size,6);
 const bad=structuredClone(s);bad.units[1].referenceMemberNames.pop();a.equal(C.shardGeometrySelection(G,bad).status,'boundary_pending');a.ok(R.reconcile(bad).issues.length);
 const wrong=structuredClone(s);wrong.electionDate='2026-11-28';a.equal(C.shardGeometrySelection(G,wrong).status,'boundary_pending');
});
