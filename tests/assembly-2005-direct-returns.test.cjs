const test=require('node:test'),A=require('node:assert/strict'),C=require('../history-coverage.js');
const run=alter=>C.loadExpansionCoverage('national-assembly',2005,undefined,async url=>{
 const f=url.split('?')[0],doc=structuredClone(require('../'+f));
 if(f.endsWith('2005-direct-returns.json')&&alter)alter(doc);
 return {ok:true,json:async()=>doc};
});
test('Official 2005 returns establish 25 reporting counties and 368 towns only',async()=>{
 const out=await run();
 A.equal(out.counties.length,25);A.equal(out.all.verificationStatus,'partial');
 A.equal(out.counties.reduce((n,c)=>n+c.verifiedFieldCount,0),6288);
 for(const c of out.counties){
  A.equal(c.verificationStatus,'verified');A.equal(c.evidenceDimensions.source,true);
  A.equal(c.evidenceDimensions.geography,true);A.notEqual(c.evidenceDimensions.boundary,true);
  A.equal(c.contests,0);A.equal(c.verificationSummary.passed,16*(c.towns+1));
 }
 const invalid=await run(doc=>doc.rows[0][6]++);
 A.ok(invalid.counties.every(c=>c.verificationStatus==='partial'));
});
