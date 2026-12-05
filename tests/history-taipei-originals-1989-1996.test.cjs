'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const base='../sources/history-expansion/';
const provincial=require(base+'provincial-council-1989-secondary-staging.json'),aggregate=require(base+'early-election-aggregate-staging.json'),p=require(base+'provincial-council-taipei-1989-official.json');
const regional=require(base+'national-assembly-1996-regional-raw-reconciled.json'),minority=require(base+'national-assembly-1996-minority-raw-reconciled.json'),lists=require(base+'national-assembly-1996-list-roster-staging.json'),a=require(base+'national-assembly-taipei-1996-original-review.json');
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),pm=()=>C.provincialCouncil1989Coverage(provincial,aggregate,norm),am=()=>C.earlyAssemblyCoverage({year:1996,regional,minority,lists},norm),stat=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
test('1989 Taipei original adds 754 local vote cells and 87 profiles without rewriting source totals',()=>{
 const before=JSON.stringify(provincial),out=C.provincialTaipei1989OriginalCoverage(pm(),p,provincial,norm),county=out.counties.find(c=>c.county==='新北市／台北县');
 assert.deepEqual([county.candidates,county.contests,county.towns,county.townRows],[19,1,29,551]);
 assert.equal(county.status,'conflict');assert.equal(county.verificationStatus,'conflict');assert.equal(county.sourceState,'conflict');
 assert.equal(county.originalTownArchives.length,3);assert.equal(sum(county.originalTownArchives,g=>sum(g.towns,t=>t.votes.length)),754);
 assert.equal(sum(county.originalTownArchives,g=>g.towns.length),87);assert.equal(p.regional.statistics.registered_voters,1762958);assert.equal(provincial.contests[0].statistics.registered_voters,1762968);
 assert.deepEqual(p.minority.map(g=>g.statistics.valid_votes),[3389,1226]);assert.equal(p.minority[0].towns.find(t=>t.town==='坪林鄉').statistics.registered_voters,0);
 assert.equal(out.all.candidates,157);assert.equal(out.all.metrics.find(m=>m.label==='表列当选人').complete,77);assert.equal(out.all.status,'conflict');assert.equal(JSON.stringify(provincial),before);
 for(const g of [p.regional,...p.minority]){for(const f of stat)assert.equal(sum(g.towns,t=>t.statistics[f]),g.statistics[f]);for(const t of g.towns)assert.equal(sum(t.votes,n=>n),t.statistics.valid_votes);}
 assert.throws(()=>C.provincialTaipei1989OriginalCoverage(out,p,provincial,norm),/重复/);
});
test('1989 mismatched vote, reporting town, scope, aggregate and fabricated seats are rejected',()=>{
 const changes=[x=>x.regional.towns[0].votes[0]++,x=>x.regional.towns[1].town=x.regional.towns[0].town,x=>x.regional.candidates[7].name='错误',x=>x.regional.statistics.registered_voters=1762968,x=>x.minority[0].seats=1,x=>x.minority[1].scope='all',x=>x.minority[1].countyCandidateTotals[4]++,x=>x.minority[0].towns.pop(),x=>x.source.sha256='bad'];
 for(const change of changes){const bad=structuredClone(p);change(bad);assert.throws(()=>C.provincialTaipei1989OriginalCoverage(pm(),bad,provincial,norm));}
});
test('1996 Taipei original confirms 33 winners and adds 348 minority local votes with source discrepancy retained',()=>{
 const before=JSON.stringify({regional,minority,lists}),base=am(),old=[base.all.candidates,base.all.countyRows,base.all.townRows],out=C.assemblyTaipei1996OriginalCoverage(base,a,{regional,minority},norm),county=out.counties.find(c=>c.county==='新北市／台北县');
 assert.deepEqual([out.all.candidates,out.all.countyRows,out.all.townRows],old);assert.equal(county.originalWinnerArchive.winners.length,33);assert.equal(county.originalWinnerArchive.winners.filter(w=>w.recommended_party===null).length,2);
 assert.equal(sum(county.originalTownArchives,g=>sum(g.towns,t=>t.votes.length)),348);assert.equal(sum(county.originalTownArchives,g=>g.towns.length),58);
 assert.equal(out.all.metrics.find(m=>m.label==='少数民族分地区票表').complete,58);assert.equal(out.all.status,'conflict');
 assert.deepEqual(a.minority.map(g=>stat.map(f=>g.statistics[f])),[[9469,6225,5962,263],[3117,2064,1978,86]]);
 const mountain=a.minority[1];assert.equal(sum(mountain.towns,t=>t.votes[4]),159);assert.equal(a.sourceVariants[0].printed,150);assert.equal(a.sourceVariants[0].townSum,159);
 assert.ok(a.minority.every(g=>!Object.hasOwn(g,'seats')&&g.candidateReferences.every(c=>!Object.hasOwn(c,'elected'))));assert.equal(JSON.stringify({regional,minority,lists}),before);
 assert.throws(()=>C.assemblyTaipei1996OriginalCoverage(out,a,{regional,minority},norm),/重复/);
});
test('1996 original rejects false winners, assumed recommendations and dropped source conflicts',()=>{
 for(const change of [x=>x.regionalWinners[0].votes++,x=>x.regionalWinners[0].gender='女',x=>x.regionalWinners[3].recommended_party='無',x=>x.regionalWinners.pop(),x=>x.minority[0].towns[0].votes[0]++,x=>x.minority[1].seats=3,x=>x.minority[1].towns[1].town='错误',x=>x.sourceVariants=[],x=>x.sourceVariants[0].townSum=150]){
  const bad=structuredClone(a);change(bad);assert.throws(()=>C.assemblyTaipei1996OriginalCoverage(am(),bad,{regional,minority},norm));
 }
});
