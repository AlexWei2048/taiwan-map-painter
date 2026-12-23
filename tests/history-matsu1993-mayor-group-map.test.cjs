const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),s=require('../assets/village-elections/1993-mayor-regional/09007.json'),g=require('../assets/village-geography.json'),f=require('../assets/village-history/2011-01-01/09007-whole-six-village-union-reference.json'),old=require('../assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),m=require('../assets/village-elections/manifest.json');
test('1993 Matsu preserves seven original combined reports, official allocation and county/town totals',()=>{
 a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s),{checks:60,issues:[]});a.equal(s.units.length,7);a.equal(s.units.every(u=>u.unitType==='combined'),true);a.equal(new Set(s.units.flatMap(u=>u.historicalHouseholdMemberCodes)).size,22);
 const p=C.summary(s.units.map(u=>C.result(u,s.candidates)));a.deepEqual([p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes,p.combined,p.villages],[3515,2285,2001,284,7,0]);a.equal(p.parties[0].votes,2001);
 const ds=m.datasets.find(d=>d.id==='1993-mayor-regional');const matsu=ds.counties.find(x=>x.code==='09007');a.equal(matsu.units,7);a.equal(matsu.combined,7);a.equal(matsu.villages,0);a.equal(ds.unitCount,ds.counties.reduce((n,x)=>n+x.units,0));a.ok(ds.candidateVoteCells>=7);a.equal(ds.coverage.expectedCounties,23);
 const t=structuredClone(s);t.units[0].statistics.registered_voters++;t.units[1].statistics.registered_voters--;a.deepEqual(C.validate(t),[]);a.equal(R.reconcile(t).issues[0].state,'conflict');
});
test('1993 Matsu all seven whole-group reference shapes; no exact election-day boundaries or per-village votes',()=>{
 const p=C.shardGeometrySelection(g,s);a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);a.equal(p.wholeGroupOnlyReference,true);a.equal(C.shardReferenceMatches(s,f).size,0);a.equal(C.shardCombinedReferences(s,f).size,7);a.equal(C.shardCombinedReferences(s,old).size,6);
 const u=C.shardCombinedReferences(s,f).get('matsu:1993:mayor:0002');a.equal(u.wholeGroupOnly,true);a.equal(u.memberIds.length,6);
 const t=structuredClone(s);t.units[1].historicalHouseholdMemberCodes.reverse();a.equal(C.shardGeometrySelection(g,t).status,'boundary_pending');a.equal(C.shardCombinedReferences(t,f).size,0);
});

test('1993 mayor shard matches only its precise 1993/94 core cycle; no duplicate or generic fallback',()=>{
 const V=require('../scripts/village-evaluation.cjs'),r={id:'1993-mayor-regional:09007',office:'mayor',ballot:'regional',year:1993,date:'1993-11-27',county:s.county,countyCode:s.countyCode,file:'assets/village-elections/1993-mayor-regional/09007.json',units:7};
 const matrix={offices:{mayor:{rows:[{county:'连江县',years:[{year:1994,status:'partial'}]}]}}},by={contests:[]};
 const x=V.catalog(matrix,by,[r]);a.equal(x.regular.length,1);a.equal(x.regular[0].year,1993);a.equal(x.regular[0].cycle,1994);a.equal(x.discovery.length,0);
 a.throws(()=>V.catalog(matrix,by,[{...r,date:'1993-11-28'}]),/未匹配核心场次/);
});
