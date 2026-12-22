const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs'),g=require('../assets/village-geography.json');
for(const y of [1995,1998])test(y+' Lienchiang regional original scope and historical alias reference map',()=>{
 const s=require('../assets/village-elections/'+y+'-legislative-regional/09007.json');const n=y===1995?155:151;
 a.deepEqual(R.reconcile(s),{checks:n,issues:[]});a.ok(V.admittedEarlyRegionalScope(s));
 const p=C.shardGeometrySelection(g,s),f=p.files.flatMap(x=>require('../'+x));a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);
 a.equal(C.shardReferenceMatches(s,f).size,y===1995?0:1);a.equal(C.shardCombinedReferences(s,f).size,6);
 const bad=structuredClone(s);bad.units[y===1995?0:1].referenceMemberNames[0]='不存在村';
 a.equal(C.shardGeometrySelection(g,bad).status,'boundary_pending');a.ok(R.reconcile(bad).issues.length);a.equal(V.admittedEarlyRegionalScope(bad),false);
 const wrong=structuredClone(s);wrong.units[0].votes[0][1]++;a.ok(R.reconcile(wrong).issues.length);
});
