'use strict';
const a=require('node:assert/strict'),test=require('node:test'),C=require('../history-coverage.js');
const file=n=>require('../sources/history-expansion/'+n+'.json'),proof=file('penghu-1990-review');
const council=(p=proof)=>C.council1990Coverage(file('council-yilan-1990-official'),file('council-taipei-1990-turnout'),undefined,file('council-kaohsiung-1990-official'),file('council-taipei-1990-official'),p);
const township=(p=proof)=>C.township1990Coverage(file('township-taipei-1990-official'),file('township-yilan-1990-official'),undefined,p);
test('1990 Penghu council publishes 19 winners and six balanced district profiles without inventing a roster',()=>{
 const past=council(null),o=council(),p=o.counties.find(x=>x.penghu1990Council);
 a.equal(o.all.contests,past.all.contests+6);a.equal(o.all.candidates,past.all.candidates);
 a.equal(p.candidates,0);a.equal(p.status,'conflict');a.equal(o.all.status,'conflict');
 a.equal(p.penghu1990Council.districts.flatMap(x=>x.winners).length,19);
 a.equal(p.metrics.find(m=>m.label==='分选区四项投票统计').complete,6);
 a.equal(p.metrics.find(m=>m.label==='完整候选人票表').complete,0);
 a.deepEqual(p.penghu1990Council.mismatch,{valid:{county_as_printed:24868,district_sum:42785},male_candidates:{county_as_printed:24,district_sum:23}});
 for(const f of [x=>x.council.districts[0].returns.valid++,x=>x.council.mismatch.valid.county_as_printed=42785,x=>x.council.districts[1].winners.pop()]){const bad=structuredClone(proof);f(bad);a.throws(()=>council(bad),/1990澎湖县志/);}
});
test('1990 Penghu township addition does not inflate complete candidate returns or town splits',()=>{
 const old=township(null),o=township(),p=o.counties.find(x=>x.penghu1990Township);
 a.equal(o.all.contests,old.all.contests+6);a.equal(o.all.candidates,111);a.equal(p.status,'partial_verified');
 a.equal(p.penghu1990Township.winners.length,6);a.equal(p.candidates,0);a.equal(p.towns,0);
 a.equal(p.metrics.find(m=>m.label==='县志明确当选人').complete,6);
 const bad=structuredClone(proof);bad.township.date='1990-01-21';a.throws(()=>township(bad),/1990澎湖县志/);
});
