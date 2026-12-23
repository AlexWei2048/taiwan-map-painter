const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
const d=M.datasets.find(x=>x.id==='2004-legislative-regional');
const read=f=>require('../'+f);
test('2004 original regional village data and historically identified references remain separate from nonapplicable party ballot and partially collected indigenous returns',()=>{
 a.equal(d.counties.length,25);a.equal(d.unitCount,7630);a.equal(d.candidateVoteCells,117608);
 a.deepEqual(M.datasets.filter(x=>x.year===2004&&x.office==='legislative').map(x=>[x.ballot,x.counties.length]).sort(),[['mountain',2],['plains',2],['regional',25]]);
 let stats=0,maps=0,groups=0,unresolved=0,codes=0;
 for(const e of d.counties){
  const s=read(e.file),r=C.shardGeometrySelection(G,s);a.deepEqual(C.validate(s),[],e.file);a.deepEqual(reconcile(s).issues,[],e.file);
  if(r.files.length){a.equal(r.status,'historical_reference');a.equal(r.date,'2011-01-01');a.equal(r.exactElectionDayBoundary,false);const f=r.files.flatMap(read),m=originalReferenceMatches(C,s,f);a.equal(m.size,Object.keys(s.historicalReferenceScope.unitCodes).length);a.equal(C.shardCombinedReferences(s,f).size,s.coverageScope==='matsu2004_2012_verified_whole_group_reference'?7:0);
   for(const [id,g] of m){const u=s.units.find(x=>x.id===id);a.equal(u.unitType,'village');a.equal(g.id,u.historicalHouseholdVillageCode);a.equal(g.nameOfficial,u.nameOfficial);a.equal(g.townId,u.townCode);a.ok(u.historicalHouseholdVillageCodeEvidence);codes++;}
   maps+=m.size;a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2004-03-20'}).status,'boundary_pending');a.equal(C.shardGeometrySelection(G,{...s,ballot:'plains'}).status,'boundary_pending');
  }else a.equal(s.countyCode,'10020');
  stats+=s.units.length*4;groups+=s.units.filter(u=>u.unitType==='combined').length;unresolved+=s.units.filter(u=>u.unitType==='unresolved').length;
  if(e.code==='10002'){a.equal(s.units.length,93);a.equal(s.coverage.excludedOriginalUnits,144);a.equal(s.coverage.excludedConflictUnits,96);a.equal(s.coverage.remainingTowns.length,7);a.equal(new Set(s.units.map(u=>u.town)).size,5);a.ok(s.coverage.remainingTowns.every(t=>!s.units.some(u=>u.townOfficial===t)));}
 }
 a.deepEqual([stats,maps,groups,unresolved,codes],[30520,4504,23,8,4504]);
});
