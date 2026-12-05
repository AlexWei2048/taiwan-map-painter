'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json');
const data=r('hualien-1990-council-profile-review');
const coverage=x=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,null,null,null,null,null,null,null,null,null,null,null,null,x);
test('Hualien 1990 county totals are separate from candidate results',()=>{
 const o=coverage(data),b=coverage(null),x=o.counties.find(c=>c.county==='花莲县'||c.county==='花蓮縣');
 a.ok(x);a.equal(x.status,'partial_verified');a.equal(x.rosterVerified,false);a.equal(x.candidates,0);
 a.deepEqual(x.metrics.map(m=>[m.complete,m.total]),[[4,4],[6,6]]);
 a.equal(o.all.candidates,b.all.candidates);a.equal(o.all.contests,b.all.contests);
});
test('Hualien evidence rejects incorrect ballot accounting and provenance',()=>{
 for(const change of [x=>x.profile.valid_votes++,x=>x.profile.male_candidates++,x=>x.source.printed_page=94,x=>x.source.verification='image_verified']){
  const x=structuredClone(data);change(x);a.throws(()=>coverage(x),/花莲县1990年议员县级统计核验失败/);
 }
});
