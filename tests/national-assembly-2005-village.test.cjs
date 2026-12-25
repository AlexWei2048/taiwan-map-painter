const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('2005 national assembly village lists never assign local seats, only verified historical reference',()=>{
 const d=M.datasets.find(x=>x.id==='2005-national-assembly-party'),tot=[0,0,0,0,0,0];a.equal(d.counties.length,25);
 for(const e of d.counties){const s=require('../'+e.file),p=C.shardGeometrySelection(G,s);a.deepEqual(C.validate(s),[],e.file);a.deepEqual(reconcile(s).issues,[],e.file);a.ok(s.candidates.every(c=>c.listBallot&&C.electionStatus(c)==='not-applicable'&&c.officialElected===null));const count=Object.keys(s.historicalReferenceScope.unitCodes).length;
  if(count){a.equal(p.exactElectionDayBoundary,false);a.equal(p.date,'2011-01-01');const f=p.files.flatMap(x=>require('../'+x)),m=originalReferenceMatches(C,s,f);a.equal(m.size,count,e.file);a.equal(C.shardCombinedReferences(s,f).size,e.code==='09007'?7:0);for(const [id,g] of m){const u=s.units.find(x=>x.id===id);a.equal(u.nameOfficial,g.nameOfficial);a.equal(u.historicalHouseholdVillageCode,g.id);a.equal(u.unitType,'village');}}
  else a.equal(p.status,'boundary_pending');a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2005-12-03'}).status,'boundary_pending');
  if(e.code==='10001'){const u=s.units.find(u=>u.id==='03:001:00:020:0914');a.equal(u.officialRegistryCode,'10001200004');a.equal(u.unitType,'unresolved');a.ok(!s.historicalReferenceScope.unitCodes[u.id]);a.equal(u.statistics.valid_votes,51);}
  tot[0]+=s.units.length;tot[1]+=s.units.reduce((x,u)=>x+u.votes.length,0);tot[2]+=s.units.length*4;tot[3]+=count;tot[4]+=s.units.filter(x=>x.unitType==='combined').length;tot[5]+=s.units.filter(x=>x.unitType==='unresolved').length;
 }
 a.deepEqual(tot,[7785,93420,31140,4699+554,8,3]);
});
