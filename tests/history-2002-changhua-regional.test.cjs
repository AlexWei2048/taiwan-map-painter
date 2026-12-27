const test=require('node:test'),assert=require('node:assert/strict'), C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),m=require('../assets/village-elections/manifest.json');
const s=require('../assets/village-elections/2002-council-regional/10007.json'),p=require('../reports/research-handoffs/20261223-changhua2002-regional/proof.json');
test('Changhua 2002 eight constituencies, exact 586 village return tables and 326 original reference joins plus four individually proven glyph references',()=>{
 assert.deepEqual(C.validate(s),[]);const e=m.datasets.find(d=>d.id==='2002-council-regional').counties.find(e=>e.code==='10007');assert.equal(e.units,586);assert.equal(e.towns,26);
 const q=R.reconcile(s);assert.ok(q.checks>0);assert.deepEqual(q.issues,[]);
 const plan=C.shardGeometrySelection(g,s),matches=C.shardReferenceMatches(s,plan.files.flatMap(f=>require('../'+f)));
 assert.equal(plan.exactElectionDayBoundary,false);const old={...s,earlierCentralGlyphReference:undefined},original=C.shardReferenceMatches(old,C.shardGeometrySelection(g,old).files.flatMap(f=>require('../'+f)));assert.equal(original.size,326);assert.equal(matches.size,330);for(const [id,x] of original)assert.deepEqual(matches.get(id),x);
 assert.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0),s.units.reduce((n,u)=>n+Object.values(u.statistics).filter(Number.isSafeInteger).length,0)],[586,7930,2344]);
 for(const u of s.units){assert.equal(u.sourceCode,null);assert.equal(u.originalReportingKey,null);assert.equal(u.directCECOriginalVillageVotesCrosschecked,false);assert.equal(u.taiwanVotesVillageVotesCrosschecked,true);assert.equal(u.boundaryStatus,'missing');if(s.earlierCentralGlyphReference.unitCodes[u.id]){assert.equal(p.units[u.id][6],null);assert.equal(matches.get(u.id)?.id,s.earlierCentralGlyphReference.unitCodes[u.id]);}else assert.equal(matches.get(u.id)?.id??null,p.units[u.id][6]);}
});
test('Changhua cannot silently claim direct source, change a village vote, statistic, map or parent scope',()=>{
 for(const mutate of [x=>x.units[0].directCECOriginalVillageVotesCrosschecked=true,x=>x.units[0].votes[0][1]++,x=>x.units[0].statistics.valid_votes++,x=>x.historicalReferenceScope.unitCodes[x.units[0].id]='fake',x=>x.units[0].originalReportingKey='fake',x=>x.units[0].townCode='fake',x=>x.units[0].taiwanVotesVillageVotesCrosschecked=false]){
  const x=structuredClone(s);mutate(x);assert.ok(R.reconcile(x).issues.some(x=>x.state==='conflict'));
 }
});
