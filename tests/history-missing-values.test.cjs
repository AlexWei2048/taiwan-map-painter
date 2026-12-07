'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {historicalVote,historicalParty,townshipNoElection}=require('../history-core.js');
test('historical votes distinguish actual zero from absent values',()=>{
 for(const v of [0,'0',132,'132'])assert.equal(historicalVote(v),Number(v));
 for(const v of [null,undefined,'',' ','—',false,true,-1,1.5,'1e3'])assert.equal(historicalVote(v),null);
});
test('unknown nomination never becomes independent',()=>{
 for(const v of [null,undefined,'',' ','—','未知'])assert.equal(historicalParty(v),'政党资料缺失');
 for(const v of ['无党籍','无','無'])assert.equal(historicalParty(v),'无党籍');
 assert.equal(historicalParty('中国国民党'),'中国国民党');
});
test('township without votes is not a non-election if a contest exists or the roster is incomplete',()=>{
 const snapshot={completeness:'full',elections:[{election_id:'t',office:'township'}],contests:[{election_id:'t',county_name:'甲县',district_name:'乙乡'}]};
 const q={snapshot,county:'甲县',town:'乙乡',hasVotes:false};
 assert.equal(townshipNoElection(q),false);
 assert.equal(townshipNoElection({...q,town:'丙乡'}),true);
 assert.equal(townshipNoElection({...q,town:'丙乡',snapshot:{...snapshot,elections:[{...snapshot.elections[0],coverage:'partial'}]}}),false);
 assert.equal(townshipNoElection({...q,snapshot:{...snapshot,contests:[]}}),false);
 assert.equal(townshipNoElection({...q,town:'丙乡',hasVotes:true}),false);
});

test('County and township scope distinguish a known non-election from incomplete or unknown historical coverage',()=>{
 const C=require('../history-core.js'),W=require('../history-workspace.js'),eq=assert.equal;
 const snapshot={schemaVersion:2,year:1994,elections:[{election_id:'1994-township',office:'township',year:1994},{election_id:'1994-mayor',office:'mayor',year:1994}],contests:[{contest_id:'t1',election_id:'1994-township',county_id:'a',county_name:'甲县',district_name:'甲乡',electorate:'regional',seats:1},{contest_id:'m1',election_id:'1994-mayor',county_id:'b',county_name:'乙市',district_name:'乙市',electorate:'regional',seats:1}],candidacies:[]};
 eq(C.townshipScopeStatus({snapshot,county:'甲县'}),'recorded');eq(C.townshipScopeStatus({snapshot,county:'甲县',town:'甲乡'}),'recorded');eq(C.townshipScopeStatus({snapshot,county:'乙市',town:'乙市'}),'not-held');eq(C.townshipScopeStatus({snapshot,county:'未匹配市',town:'某区'}),'unverified');eq(C.townshipNoElection({snapshot,county:'甲县',town:'丙乡'}),true);eq(C.townshipNoElection({snapshot,county:'乙市',town:'乙市',hasVotes:true}),false);
for(const scope of ['county','town']){const result=W.overviewRegionData(C.index(snapshot),{year:1994,office:'township',scope,county:'乙市',area:''});eq(result.noElection,true);eq(result.scopeStatus,'not-held');eq(result.overview.validVotes,null);}
const partial={...snapshot,elections:[{...snapshot.elections[0],coverage:'partial'},snapshot.elections[1]]};eq(C.townshipScopeStatus({snapshot:partial,county:'乙市'}),'unverified');eq(C.townshipScopeStatus({snapshot:partial,county:'甲县',town:'甲乡'}),'recorded');
for(const scope of ['county','town']){const result=W.overviewRegionData(C.index(partial),{year:1994,office:'township',scope,county:'乙市',area:''});eq(result.noElection,false);eq(result.scopeStatus,'unverified');eq(result.overview.validVotes,null);}
});
