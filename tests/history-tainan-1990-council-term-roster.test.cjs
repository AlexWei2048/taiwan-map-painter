'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json'),x=r('tainan-1990-council-term-roster-review'),book=r('tainan-1989-and-1990-yearbook-review');
const run=(e=x,b=book)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),r('keelung-1989-1990-profiles-review'),b,r('keelung-1990-council-winners-review'),r('taitung-1990-local-winners-review'),e);
const row=(o,c='原台南市')=>o.counties.find(x=>x.county===c);
test('Tainan 1990 elected-term roster checks 40 names and sex fields without claiming winner rolls, seats or candidate counts',()=>{
 const out=run(),before=run(null),c=row(out);
 a.equal(c.status,'partial_verified');a.equal(c.rosterVerified,false);
 a.equal(c.tainanEarlyProfile.archive.profile.valid_votes,298328);
 a.deepEqual(c.metrics.slice(-2).map(q=>[q.complete,q.total]),[[40,40],[40,40]]);
 a.equal(c.tainan1990CouncilTermRoster.pages.length,20);
 a.equal(c.tainan1990CouncilTermRoster.oath.sworn_count,40);a.equal(c.tainan1990CouncilTermRoster.oath.chair_vote_attendance,38);
 const people=c.tainan1990CouncilTermRoster.pages.flatMap(p=>p.members);
 a.equal(people.filter(p=>p.printed_sex==='女').length,5);
 for(const f of ['contests','candidates','towns','townRows']){a.equal(c[f],0);a.equal(out.all[f],before.all[f]);}
 for(const place of ['基隆市','台东县'])a.deepEqual(row(out,place),row(before,place));
});
test('Term roster refuses unsupported fields, incorrect city and election scope, duplicate names or conflated oath count',()=>{
 for(const change of [q=>q.county='臺南縣',q=>q.election_date='1990-03-01',q=>q.oath.sworn_count=38,
  q=>q.pages[0].printed_page=181,q=>q.pages[0].members[1].name=q.pages[0].members[0].name,
  q=>q.pages[0].members[0].votes=0,q=>q.pages[0].members[0].phone='excluded',
  q=>q.pages[0].members[0].printed_sex='女',q=>q.pages[19].members[0].name='蘇囿剪']){
  const e=structuredClone(x);change(e);a.throws(()=>run(e),/原台南市1990市议员当届名册对账错误/);
 }
 a.throws(()=>run(x,null),/缺年报核对/);
});
