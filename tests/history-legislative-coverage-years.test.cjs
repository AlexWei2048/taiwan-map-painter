'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const Legislative=require('../history-legislative.js'),Coverage=require('../history-coverage.js');
const years=[1992,1995,1998,2001,2004,2008,2012,2016,2020,2024];
const fetcher=async url=>{
 const path=url.split('?')[0];
 const value=await fs.readFile(path,'utf8');
 return{ok:true,json:async()=>JSON.parse(value)};
};
test('Legislative historical coverage uses verified separate turnout files in all ten years',async()=>{
 const summaries=[];
 for(const year of years){
  const [snapshot,turnout]=await Promise.all([
   Legislative.load(year,fetcher),
   fs.readFile('assets/history-legislative-turnout-'+year+'.json','utf8').then(JSON.parse)
  ]);
  const result=Coverage.analyze(snapshot,'legislative',undefined,{turnout});
  const summary={year,status:result.all.status,contests:result.all.contests,candidates:result.all.candidates,
   missingVotes:result.all.missingVotes,missingWinner:result.all.missingWinners,
   missingParty:result.all.missingParty,missingNumber:result.all.missingNumber,
   missingGender:result.all.missingGender,missingIncumbent:result.all.missingIncumbent,
   missingTurnout:result.all.missingFields.registered_voters,
   unreconciled:result.all.unreconciled,
   countyRows:result.all.countyRows,townRows:result.all.townRows,
   countyPartial:result.counties.filter(c=>c.status==='partial').length};
  summaries.push(summary);
  assert.ok(summary.contests>0&&summary.candidates>0,year+' missing registered results');
  assert.ok(summary.countyRows>0,year+' missing county vote records');
  assert.equal(summary.missingVotes,0,year+' must not have missing candidate votes');
  assert.equal(summary.unreconciled,0,year+' candidate valid-vote sums must reconcile');
  assert.equal(summary.missingWinner,0,year+' elected candidates must reconcile with seats');
  assert.equal(summary.missingParty,0,year+' party must be known');
  assert.equal(summary.missingNumber,0,year+' ballot numbers must be available');
  if(year===1992){
   assert.ok(['partial','conflict'].includes(summary.status),'1992 regional township archives remain incomplete or conflicted');
   assert.equal(summary.missingTurnout,0,'1992 national turnout profiles are cross-checked');
   assert.equal(summary.missingIncumbent,0,'1992 candidate incumbent attributes are complete, including a source-graded crosscheck');
   for(const county of ['原高雄市','金门县','连江县'])assert.ok(['partial','conflict'].includes(result.counties.find(c=>c.county===county).dataStatus),county+' known township gaps must remain visible');
   assert.equal(result.all.townProfileGaps,19);
   assert.equal(result.all.missingVotes,0);
  }else{
   assert.notEqual(result.all.verificationStatus,'verified',year+' full independent roster and sources are not provided to this test');
   assert.equal(summary.missingTurnout,0,year+' separate turnout profiles must be verified');
   for(const c of result.counties){assert.equal(c.missingVotes,0,year+' '+c.county+' candidate votes');assert.equal(c.unreconciled,0,year+' '+c.county+' candidate totals');}
  }
 }
 console.log('LEGISLATIVE_COVERAGE_VERIFIED',JSON.stringify(summaries));
});
