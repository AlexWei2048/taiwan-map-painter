const fs=require('node:fs'),a=require('node:assert/strict'),test=require('node:test'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');const j=p=>JSON.parse(fs.readFileSync(p));
test('2018 Hsinchu township exact source versions and dated reference preserve the original Dong An differences',()=>{
 const s=j('assets/village-elections/2018-township-regional/10004.json'),ev=j(s.verification.sourceVariant),registry=j('assets/village-geography.json');
 a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);a.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0)],[192,537]);
 const u=s.units.find(u=>u.id===ev.scope.unitId);a.deepEqual(u.votes.map(x=>x[1]),[803,1217,123]);
 a.deepEqual(ev.earlyPrinted.villageVotes,[1020,1000,123]);a.equal(ev.notice.winnerVotes,8782);a.equal(ev.courtRecountCertified,false);
 const p=V.shardGeometrySelection(registry,s);a.equal(p.date,'2018-11-30');a.equal(p.exactElectionDayBoundary,false);
 a.equal(V.shardReferenceMatches(s,p.files.flatMap(j)).size,192);
 const wrong=structuredClone(s);wrong.office='council';a.equal(V.shardGeometrySelection(registry,wrong).status,'boundary_pending');
 const bad=structuredClone(s);bad.units.find(x=>x.id===u.id).votes[0][1]=1020;a.ok(R.reconcile(bad).issues.length>0);
});
