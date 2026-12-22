const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('2002 and 2005 township chief village returns preserve original scope and only verified historical reference colors',()=>{
 for(const [year,n,v,m,held] of [[2002,5577,16396,2769,403],[2005,5991,15484,2934,75]]){
  const d=M.datasets.find(x=>x.id===year+'-township-regional');a.ok(d);a.equal(d.counties.length,18);a.equal(d.unitCount,n);a.equal(d.candidateVoteCells,v);
  let count=0,h=0,derived=0;for(const e of d.counties){const s=require('../'+e.file);a.deepEqual(C.validate(s),[],e.file);a.deepEqual(reconcile(s).issues,[],e.file);const p=C.shardGeometrySelection(G,s),codes=s.historicalReferenceScope.unitCodes;
   const g=p.files.flatMap(x=>require('../'+x)),r=C.shardReferenceMatches(s,g);a.equal(r.size,Object.keys(codes).length,e.file);count+=r.size;h+=s.coverage.excludedOriginalUnits;
   a.equal(p.status,r.size?'historical_reference':'boundary_pending');if(r.size){a.equal(p.exactElectionDayBoundary,false);a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2004-12-11'}).status,'boundary_pending');a.ok(s.units.filter(x=>x.unitType!=='village').every(x=>!r.has(x.id)));}
   for(const u of s.units)if(u.invalidVotesBasis==='derived_from_printed_cast_minus_valid'){derived++;a.equal(u.statistics.invalid_votes,0);a.equal(u.statistics.ballots_cast,u.statistics.valid_votes);}
   if(s.units.length){const bad=structuredClone(s);bad.units[0].votes[0][1]++;a.ok(reconcile(bad).issues.length>0);}
  }a.equal(count,m);a.equal(h,held);a.equal(derived,year===2002?31:0);
 }
});
