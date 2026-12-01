'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js');
function scenario(){
 const year=2022,office='council',names=C.countyRows([]).filter(n=>!C.applicability(n,year,office)),all={county:'全部地区',contests:names.length,candidates:names.length,partialArchives:0};
 const counties=names.map(n=>({county:n,contests:1,candidates:1,partialArchives:0,status:'core'}));
 const ds=new Map([[all,new Set(names.map(n=>'d'+n))]]),cs=new Map([[all,new Set(names.map(n=>'c'+n))]]),ev=new Map();
 for(const b of counties){const n=b.county;ds.set(b,new Set(['d'+n]));cs.set(b,new Set(['c'+n]));ev.set(n,{year,office,county:n,rosterVerified:true,source:'original register '+n,expectedContests:1,expectedCandidates:1,contestIds:['d'+n],candidateIds:['c'+n]});}
 const result={all,counties},run=(o=office)=>C.composeLocalRoster(o,year,result,ev,ds,cs);
 return {all,counties,ev,ds,cs,run};
}
test('aggregate independently verified county union passes only exact complete coverage',()=>{let s=scenario();const r=s.run();assert.equal(r.rosterVerified,true);assert.equal(r.expectedCandidates,s.counties.length);assert.equal(r.composedCountySources.length,s.counties.length);});
test('missing, reference-only, wrong IDs, unknown count, and aggregate conflicts cannot pass',()=>{for(const patch of [{rosterVerified:false},{referenceOnly:true},{candidateIds:['wrong']},{expectedCandidates:null},{sourceConflict:true}]){let s=scenario(),k=s.counties[0].county;s.ev.set(k,{...s.ev.get(k),...patch});assert.equal(s.run(),null);}let s=scenario();s.ev.set('全部地区',{expectedCandidates:999});assert.equal(s.run(),null);s=scenario();s.ev.set('全部地区',{sourceConflict:true});assert.equal(s.run(),null);s=scenario();s.counties.pop();assert.equal(s.run(),null);});
test('national ballots are not county unions; extra unmatched nationwide IDs cannot pass',()=>{let s=scenario();assert.equal(s.run('legislative'),null);assert.equal(s.run('president'),null);s.cs.get(s.all).add('national');assert.equal(s.run(),null);});
test('new presentation label preserves internal legacy aggregate lookup',()=>{const r={all:{status:'core'}};assert.equal(C.countyLabel('全部地区',2022),'所有县市');assert.equal(C.matrixEntry(r,'所有县市',2022,'council').status,'core');assert.equal(C.matrixEntry(r,'全部地区',2022,'council').status,'core');});
