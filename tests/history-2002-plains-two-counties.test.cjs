const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json');
for(const [code,n,vc,sc,maps,positive,unknown] of [['10001',1008,6048,2893,234,156,78],['10006',377,1508,884,147,79,68]])test('2002 plains '+code+' original village returns, conflicting district variants and historical map',{timeout:15000},()=>{
 const s=require('../assets/village-elections/2002-council-plains/'+code+'.json');
 assert.deepEqual(C.validate(s),[]);const q=R.reconcile(s);assert.ok(q.checks>0);assert.deepEqual(q.issues.filter(x=>x.state==='conflict'),[]);
 assert.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0),s.units.reduce((n,u)=>n+Object.values(u.statistics).filter(Number.isSafeInteger).length,0)],[n,vc,sc]);
 const plan=C.shardGeometrySelection(g,s),matched=C.shardReferenceMatches(s,plan.files.flatMap(f=>require('../'+f)));
 assert.equal(plan.exactElectionDayBoundary,false);assert.equal(matched.size,maps);
 assert.equal(s.units.filter(u=>matched.has(u.id)&&u.statistics.valid_votes>0).length,positive);
 assert.equal(s.units.filter(u=>matched.has(u.id)&&u.statistics.valid_votes===null).length,unknown);
 for(const u of s.units.filter(u=>u.statistics.valid_votes===null)){assert.ok(u.votes.every(([,v])=>v===0));assert.equal(C.result(u,s.candidates).leaders.length,0);assert.notEqual(C.result(u,s.candidates).status,'zero-votes');}
 for(const mutate of [x=>x.sourceDistrictVariant.cecFixedAndDirectDistrict[1]++,x=>x.units[0].statistics.valid_votes=0,x=>x.units[0].directCECOriginalVillageVotesCrosschecked=true,x=>x.units[0].votes[0][1]++,x=>x.historicalReferenceScope.unitCodes[x.units[0].id]='fake']){const z=structuredClone(s);mutate(z);assert.ok(R.reconcile(z).issues.some(i=>i.state==='conflict'));}
});
