'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-village-core.js');
const fixture=()=>({schemaVersion:1,year:1992,electionDate:'1992-12-19',office:'legislative',ballot:'regional',nature:'regular',coverageScope:'legislative1992_tv_nccu_checked_towns',countyCode:'10007',candidates:[{id:'a',contestId:'x',party:'甲'},{id:'b',contestId:'x',party:'乙'},{id:'c',contestId:'y',party:'丙'}],units:[{id:'u',countyCode:'10007',townCode:'t',name:'甲村',unitType:'village',contestId:'x',votes:[['a',8],['b',2]],statistics:{registered_voters:15,ballots_cast:null,valid_votes:10,invalid_votes:null},statisticsCoverage:'partial_original',missingStatisticsFields:['ballots_cast','invalid_votes'],originalMissingStatisticsAsPrinted:'--'}]});
test('only explicitly preserved 1992 original partial statistics are accepted, retaining valid vote closure',()=>{
 const s=fixture();assert.deepEqual(C.validate(s),[]);
 for(const mutate of [x=>delete x.units[0].statisticsCoverage,x=>x.year=1994,x=>x.units[0].statistics.valid_votes=11,x=>x.units[0].missingStatisticsFields.pop(),x=>x.units[0].votes=[['a',10]],x=>x.units[0].votes=[['a',8],['c',2]],x=>x.units[0].statistics.registered_voters=9,x=>delete x.units[0].statistics.ballots_cast,x=>x.units[0].statistics.invalid_votes=0]){const x=fixture();mutate(x);assert.notDeepEqual(C.validate(x),[])}
});
test('known votes keep share and leading colour; missing statistics never mean zero or a rate',()=>{
 const s=fixture(),u=s.units[0],r=C.result(u,s.candidates);assert.equal(r.status,'record');assert.equal(r.rows[0].share,80);assert.equal(r.turnout,null);assert.equal(r.validRate,null);assert.equal(C.mapMetric(r,'party').party,'甲');assert.deepEqual(C.mapMetric(r,'turnout'),{status:'missing-rate'});
 const complete={...u,id:'v',statistics:{registered_voters:20,ballots_cast:12,valid_votes:10,invalid_votes:2}};const rs=[r,C.result(complete,s.candidates)];
 const sum=C.summary(rs),o=C.overviewMetrics(rs);assert.equal(sum.registered_voters,35);assert.equal(sum.valid_votes,20);assert.equal(sum.ballots_cast,null);assert.equal(sum.invalid_votes,null);assert.equal(o.turnout,null);assert.equal(o.validRate,null);
 assert.equal(C.summary([rs[1]]).ballots_cast,12);assert.equal(C.overviewMetrics([rs[1]]).turnout,60);
});
