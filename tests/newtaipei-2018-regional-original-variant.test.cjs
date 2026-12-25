const fs=require('node:fs'),a=require('node:assert/strict'),test=require('node:test'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');const j=p=>JSON.parse(fs.readFileSync(p));
test('2018 New Taipei regional corrected official data and historical references preserve the prior printed divergence without claiming court recount',()=>{
 const s=j('assets/village-elections/2018-council-regional/65000.json'),ev=j(s.verification.sourceVariant),registry=j('assets/village-geography.json');
 a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
 a.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0)],[1032,13301]);
 const u=s.units.find(u=>u.id===ev.scope.unitId);a.equal(u.votes.find(([id])=>id.endsWith(':18'))[1],52);
 a.deepEqual([u.statistics.registered_voters,u.statistics.ballots_cast,u.statistics.valid_votes,u.statistics.invalid_votes],[868,570,562,8]);
 a.deepEqual([ev.earlyPrinted.villageVotes,ev.formalNotice.districtVotes,ev.courtRecountCertified],[8,16532,false]);
 const district=s.units.filter(u=>u.districtCode==='04');a.equal(district.reduce((n,u)=>n+u.votes.find(([id])=>id.endsWith(':18'))[1],0),16532);
 const p=V.shardGeometrySelection(registry,s),g=V.shardReferenceMatches(s,p.files.flatMap(j));
 a.equal(p.date,'2018-11-30');a.equal(p.exactElectionDayBoundary,false);a.equal(g.size,1030);a.ok(g.has(u.id));
 for(const id of ['65000080016','65000110013','65000280001']){const matches=[...g.values()].filter(f=>f.id===id);a.equal(matches.length,1,`repaired same-date reference ${id}`);}
 const bad=structuredClone(s);bad.units.find(u=>u.id===ev.scope.unitId).votes.find(([id])=>id.endsWith(':18'))[1]=8;
 a.ok(R.reconcile(bad).issues.length>0);
});
