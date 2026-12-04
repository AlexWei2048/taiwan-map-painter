'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Coverage=require('../history-coverage.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const snapshot=require('../assets/history-2026.json'),notice=require('../reports/2026-council-district-notice.json');
const evidence=require('../reports/coverage-evidence-v2.json');
const options={councilDistrictNotice:notice,evidence};
const evaluation=(data=snapshot,extra=options)=>Coverage.analyze(data,'council',norm,extra);
const governed=(result,county)=>result.counties.find(c=>c.county===county);
test('official gazette independently verifies all 221 council scopes, seats and quota assignments',()=>{
 const r=evaluation(),checks=r.all.verificationChecks.filter(c=>c.kind==='council_district_notice');
 assert.equal(checks.length,22);
 assert.ok(checks.every(c=>c.passed));
 const rows=checks.flatMap(c=>c.expected);
 assert.equal(rows.length,221);
 assert.equal(rows.reduce((n,d)=>n+d[3],0),919);
 const units=new Map(rows.map(([id,el,scope,seats,quota,group])=>[group.length?group.join('|'):id,quota]));
 assert.equal([...units.values()].reduce((s,q)=>s+q,0),162);
 assert.equal(r.all.verificationStatus,'provisional');
 assert.equal(r.all.evidenceDimensions.boundary,false);
 assert.equal(r.all.evidenceDimensions.source,false);
 assert.ok(governed(r,'新竹县').verificationChecks[0].expected.some(row=>row[0]==='council:10004:01'&&row[2].includes('竹北市尚义里')));
});
test('a changed village name or positive quota copied into a single district triggers a conflict',()=>{
 const data={...snapshot,contests:snapshot.contests.map(d=>{
  if(d.contest_id==='council:10004:01')return {...d,scope_names:['竹北市全区']};
  if(d.contest_id==='council:10013:09')return {...d,reserved_seats:2,reserved_seats_group:null};
  return d;
 })};
 const r=evaluation(data);
 for(const name of ['新竹县','屏东县']){
  const county=governed(r,name);
  assert.equal(county.verificationStatus,'conflict');
  assert.equal(county.verificationChecks.find(c=>c.kind==='council_district_notice').passed,false);
 }
 assert.equal(governed(r,'台东县').verificationChecks.find(c=>c.kind==='council_district_notice').passed,true);
});
test('missing and malformed evidence do not elevate any county and duplicate district keys are rejected',async()=>{
 const requests=[];
 const unavailable=await Coverage.prepareOptions(snapshot,'council',{fetcher:async path=>{requests.push(path);return {ok:false}}});
 assert.deepEqual(requests,['reports/2026-council-district-notice.json']);
 assert.equal(evaluation(snapshot,unavailable).all.verificationChecks.length,0);
 const corrupted=structuredClone(notice);
 corrupted.counties[0].districts[1][0]=corrupted.counties[0].districts[0][0];
 assert.equal(evaluation(snapshot,{...options,councilDistrictNotice:corrupted}).all.verificationChecks.length,0);
 assert.equal(evaluation(snapshot,{...options,councilDistrictNotice:corrupted}).all.verificationStatus,'provisional');
});
