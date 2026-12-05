'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json');
const hs=r('hsinchu-city-1990-council-review'),ch=r('changhua-1989-1990-yearbook-review');
const coverage=(x=hs)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),r('keelung-1990-council-winners-review'),r('taitung-1990-local-winners-review'),r('tainan-1990-council-term-roster-review'),ch,null,x);
test('Hsinchu 1990 council names and turnout are separate from candidate vote and district completeness',()=>{
 const x=coverage(), b=coverage(null), rows=x.counties.filter(c=>c.county==='新竹市');
 a.equal(rows.length,1);
 const row=rows[0];a.equal(row.status,'partial_verified');a.equal(row.rosterVerified,false);
 a.deepEqual(row.metrics.map(m=>[m.complete,m.total]),[[25,25],[2,4]]);
 a.equal(hs.registered_voters,199271);a.equal(hs.ballots_cast,138803);
 a.equal(hs.roster.names_as_printed.filter(n=>n==='張淇淋彡').length,1);
 a.equal(x.all.candidates,b.all.candidates);a.equal(x.all.contests,b.all.contests);
 a.deepEqual(x.counties.find(c=>c.county==='彰化县'),b.counties.find(c=>c.county==='彰化县'));
});
test('Reject unsupported fields, merged identities, wrong elections and mismatched CEC totals',()=>{
 for(const alter of [x=>x.valid_votes=130000,x=>x.date='1994-01-29',x=>x.ballots_cast++,
   x=>x.roster.districts=['東區'],x=>x.roster.names_as_printed[0]=x.roster.names_as_printed[1]]) {
  const x=structuredClone(hs);alter(x);a.throws(()=>coverage(x),/新竹市1990年议员名册或投票概况校验失败/);
 }
});
