const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('1994 province governor original village results, explicit derived zero and historical map scope',()=>{
 const d=M.datasets.find(x=>x.id==='1994-governor-regional');a.equal(d.counties.length,21);a.equal(d.unitCount,6563);a.equal(d.candidateVoteCells,32815);for(const c of ['63000','64000','09020','09007'])a.ok(!d.counties.some(e=>e.code===c));
 let count=0,derivedInvalid=0,derivedVote=0;for(const e of d.counties){const s=require('../'+e.file);a.deepEqual(C.validate(s),[]);a.deepEqual(reconcile(s).issues,[]);const p=C.shardGeometrySelection(G,s),r=originalReferenceMatches(C,s,p.files.flatMap(x=>require('../'+x)));a.equal(r.size,Object.keys(s.historicalReferenceScope.unitCodes).length);count+=r.size;
  for(const u of s.units){if(u.invalidVotesBasis==='derived_from_printed_cast_minus_valid'){derivedInvalid++;a.equal(u.statistics.invalid_votes,0);a.equal(u.statistics.ballots_cast,u.statistics.valid_votes);}for(const n of u.derivedVoteZeros){derivedVote++;a.equal(n,'1');a.equal(u.votes[0][1],0);a.equal(u.votes.reduce((i,v)=>i+v[1],0),u.statistics.valid_votes);}}
  const bad=structuredClone(s);bad.units[0].votes[0][1]++;a.ok(reconcile(bad).issues.length>0);
 }a.equal(count,2455);a.equal(derivedInvalid,48);a.equal(derivedVote,19);
});
