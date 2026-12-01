'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../scripts/audit_data_completeness_geography.cjs');
const r=(year,district,n,scope)=>({year,office:'legislative',electorate:'mountain',level:scope?'district':'town',county:'台北市',district,profile:[n,0,0,0],source:'fixture',scope});
test('temporal outlier remains unverified, not a fabricated correction',()=>{const a=A.temporal([r(2001,'大同区',78),r(2004,'大同区',332),r(2008,'大同区',116)]);assert.equal(a.issues.length,1);assert.equal(a.issues[0].status,'unverified');assert.equal(a.issues[0].year,2004)});
test('renumbered districts with identical scope are comparable, redrawn ones are not',()=>{assert.equal(A.temporal([r(2001,'1',100,'甲乡'),r(2004,'2',500,'甲乡'),r(2008,'3',110,'甲乡')]).issues.length,1);assert.equal(A.temporal([r(2001,'1',100,'甲乡'),r(2004,'1',500,'甲乡、乙乡'),r(2008,'1',110,'甲乡')]).issues.length,0)});
test('county/town contradiction even if cast and valid totals agree',()=>{const s={year:1998,rows:[]},turnout={ballots:{plains:{county:{连江县:[8,1,1,0]},town:{连江县:{南竿乡:[6,1,1,0],北竿乡:[1,0,0,0],莒光乡:[1,0,0,0],东引乡:[8,0,0,0]}}}}};assert.equal(A.collect(s,'legislative',{turnout}).issues[0].fields,'geographic_parent_child_totals');turnout.ballots.plains.town.连江县.东引乡=[0,0,0,0];assert.equal(A.collect(s,'legislative',{turnout}).issues.length,0)});
test('external fingerprint conflicts even when whole-city totals are unchanged; corrected valid vote clears this check',()=>{const evidence={taipei:{records:[['大同区','南港区',[332,151,151,0],[92,37,36,1],[135,46,46,0]]]}};let p={...r(2004,'大同区',332),profile:[332,151,151,0]};assert.equal(A.externalEvidence([p],evidence).issues[0].status,'conflict');p={...p,profile:[92,37,36,1]};assert.equal(A.externalEvidence([p],evidence).issues.length,0)});
test('missing or tiny counts and administrative mergers do not yield a false temporal match',()=>{assert.equal(A.temporal([r(2001,'甲区',5),r(2004,'甲区',50),r(2008,'甲区',7)]).issues.length,0);assert.notEqual(A.seriesKey({...r(2008,'甲区',100),county:'台中市'}),A.seriesKey({...r(2012,'甲区',100),county:'台中市'}))});

const C=require('../history-coverage.js');
test('website matrix marks geographic conflicts without falsely converting a suspected anomaly to a confirmed error',()=>{
 const r={all:{county:'全部地区',status:'recorded',dataStatus:'complete',verificationStatus:'verified'},counties:[{county:'台北市',status:'recorded',dataStatus:'complete',verificationStatus:'verified'},{county:'连江县',status:'recorded',dataStatus:'complete',verificationStatus:'verified'}]};
 const columns=['year','office','electorate','level','county','district','id','name','status','fields','source','note'];
 const report={columns,revision:'abc',issues:[[2004,'legislative','mountain','town','台北市','大同区','','','conflict','geographic_external_vote_fingerprint','fixture','票数不符'],[2004,'legislative','regional','town','连江县','东引乡','','','unverified','geographic_electorate_temporal_anomaly','fixture','人数异常']]};
 const a=C.applyGeographicReport(r,2004,'legislative',report);
 assert.equal(a.all.status,'conflict');assert.equal(a.counties[0].status,'conflict');assert.equal(a.counties[0].dataStatus,'complete');assert.equal(a.counties[1].status,'partial_verified');assert.equal(a.counties[1].verificationStatus,'partial');
 assert.equal(C.applyGeographicReport(r,2004,'legislative',null).counties[0].geographicCorrespondence.status,'unavailable');
 assert.equal(C.applyGeographicReport(r,2004,'legislative',{columns,issues:[],geographicCorrespondence:{scannedScopes:[{office:'legislative',year:2004,county:'台北市',records:1}]}}).counties[0].geographicCorrespondence.status,'screened');
 assert.equal(r.counties[0].status,'recorded');
});
