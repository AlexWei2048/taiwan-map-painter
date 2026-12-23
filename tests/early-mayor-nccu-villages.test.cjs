const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('1997 and 2001 mayor villages preserve verified full town strata, dated sources and no invented boundary',()=>{
 const totals=[0,0,0,0,0];
 for(const y of [1997,2001]){
  const d=M.datasets.find(x=>x.id===y+'-mayor-regional');a.ok(d);a.equal(d.counties.length,23);a.equal(d.coverage.status,'partial');
  for(const e of d.counties){
   const s=require('../'+e.file);a.deepEqual(C.validate(s),[],e.file);a.deepEqual(reconcile(s).issues,[],e.file);
   a.equal(s.electionDate,y===1997?'1997-11-29':'2001-12-01');a.equal(C.shardGeometrySelection(G,s).status,Object.keys(s.historicalReferenceScope.unitCodes).length||Object.keys(s.historicalReferenceScope.combinedCodes||{}).length?'historical_reference':'boundary_pending');
   a.ok(s.units.every(u=>u.sourceCode===null&&u.boundaryStatus==='missing'&&u.statistics.valid_votes===u.votes.reduce((n,v)=>n+v[1],0)));
   a.ok(s.units.every(u=>u.invalidVotesBasis==='printed'||u.invalidVotesBasis==='derived_from_printed_cast_minus_valid'&&u.statistics.invalid_votes===0&&u.statistics.ballots_cast===u.statistics.valid_votes));
   a.equal(s.coverage.status==='complete',s.coverage.remainingTowns.length===0);
   totals[0]+=s.units.length;totals[1]+=s.units.reduce((n,u)=>n+u.votes.length,0);totals[2]+=s.units.length*4;totals[3]+=s.coverage.status==='complete'?1:0;totals[4]+=s.units.filter(u=>u.invalidVotesBasis!=='printed').length;
  }
 }
 a.deepEqual(totals.slice(0,4),[10166,38199,40664,22]);a.ok(totals[4]>0);
});
