const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs');
const s=require('../assets/village-elections/1991-national-assembly-regional/09007.json'),g=require('../assets/village-geography.json');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const f=read('assets/village-history/2011-01-01/09007-2001-legislative-reference.json');
test('1991 regional original vote groups, unknown statistics and true zero',()=>{
 assert.deepEqual(C.validate(s),[]);const r=R.reconcile(s);assert.equal(r.checks,78);assert.equal(r.issues.filter(x=>x.state==='conflict').length,0);assert.equal(r.issues.length,8);
 assert.equal(s.units.flatMap(u=>u.votes).length,39);assert.equal(s.units.reduce((a,u)=>a+u.statistics.valid_votes,0),2415);
 const zero=s.units.find(u=>u.sourceRow===8);assert.equal(zero.originalRawCandidateVotes['1'],null);assert.equal(zero.votes.find(([id])=>id.endsWith(':1'))[1],0);
 const known={"matsu:1991:assembly:0007":378,"matsu:1991:assembly:0008":69,"matsu:1991:assembly:0009":69,"matsu:1991:assembly:0011":178,"matsu:1991:assembly:0012":138,"matsu:1991:assembly:0013":449};for(const u of s.units){assert.equal(u.statistics.registered_voters,known[u.id]??null);assert.equal(u.statistics.ballots_cast,null);assert.equal(u.statistics.invalid_votes,null);assert.equal(C.result(u,s.candidates).turnout,null)}
});
test('exact 10 prior historical reference groups retained; new same-source topology resolves three original scopes without inferred internal boundaries',()=>{
 const p=C.shardGeometrySelection(g,s);assert.equal(p.status,'historical_reference');assert.equal(p.exactElectionDayBoundary,false);assert.equal(C.shardReferenceMatches(s,f).size,5);assert.equal(C.shardCombinedReferences(s,f).size,5);
 const maps=new Map([...C.shardReferenceMatches(s,f),...C.shardCombinedReferences(s,f)]);for(const n of [4,5,6])assert(!maps.has('matsu:1991:assembly:'+String(n).padStart(4,'0')));
 const f2=p.files.flatMap(read),single=C.shardReferenceMatches(s,f2),groups=C.shardCombinedReferences(s,f2);assert.equal(single.size,6);assert.equal(groups.size,7);for(const [id,x]of maps)assert.deepEqual(single.get(id)||groups.get(id),x);assert.equal(single.get('matsu:1991:assembly:0004').id,'09007010004');assert.deepEqual(groups.get('matsu:1991:assembly:0005').memberIds,['09007010005','09007010006']);assert.deepEqual(groups.get('matsu:1991:assembly:0006').memberIds,['09007010007','09007010008','09007010009']);assert.ok(groups.get('matsu:1991:assembly:0006').wholeGroupOnly);
 const altered=structuredClone(s);altered.units[6].historicalHouseholdMemberCodes.reverse();assert.equal(C.shardGeometrySelection(g,altered).status,'boundary_pending');assert.equal(C.shardCombinedReferences(altered,f).size,0);
 const g2=structuredClone(g);g2.versions.find(x=>x.version===p.version).renderSHA256ByCounty['09007']='wrong';assert.equal(C.shardGeometrySelection(g2,s).status,'boundary_pending');
});
test('parent verification rejects changed original votes even if local sum preserved',()=>{
 const t=structuredClone(s);t.units[0].votes[0][1]++;t.units[0].votes[1][1]--;assert.deepEqual(C.validate(t),[]);assert(R.reconcile(t).issues.some(x=>x.state==='conflict'));
 for(const mutate of [x=>x.electionDate='1991-12-22',x=>x.units[0].sourceId='other',x=>x.units[0].statistics.ballots_cast=0,x=>x.units[6].statistics.registered_voters=379,x=>delete x.units[6].registeredVotersEvidence,x=>x.units[0].missingStatisticsFields=['registered_voters']]){const t=structuredClone(s);mutate(t);assert.notDeepEqual(C.validate(t),[])}
});
test('audit retains actual 33 missing fields and reference boundaries unknown',()=>{
 const units=s.units,issues=units.flatMap(u=>[{county:s.county,town:u.town,unitId:u.id,name:u.name,fields:['official_village_code']},{county:s.county,town:u.town,unitId:u.id,name:u.name,fields:u.missingStatisticsFields.map(k=>'village_statistics:'+k)}]),tasks=[...new Set(units.map(u=>u.townCode))].map(k=>({townCode:k,town:units.find(u=>u.townCode===k).town,fields:[]})),errors=[];
 const a=V.evaluate({...s,file:'assets/village-elections/1991-national-assembly-regional/09007.json'},{issues},tasks,errors,undefined);
 assert.equal(a.cells,39);assert.equal(a.knownStatisticsCells,19);assert.equal(a.missingStatisticsCells,33);assert.equal(a.status.statistics,'partial');assert.equal(a.status.boundary,'unknown');assert.equal(a.exactBoundaries,0);assert.equal(errors.length,0);
});
