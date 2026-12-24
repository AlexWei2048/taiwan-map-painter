const test=require('node:test'),a=require('node:assert/strict'),C=require('../scripts/audit_data_completeness_expansion.cjs');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const run=mode=>C.loadExpansionCoverage('governor',1994,norm,async url=>{
 const f=url.split('?')[0],doc=structuredClone(require('../'+f));
 if(f.endsWith('governor-1994-direct-returns.json')){
  if(mode==='missing')return {ok:false};
  if(mode==='tamper')doc.rows[0][3]++;
 }
 if(mode==='changed'&&f.endsWith('history-governor-1994.json'))doc.notes=['changed'];
 return {ok:true,json:async()=>doc};
});
test('1994 governor official returns verified separately from historical boundaries',async()=>{
 const out=await run();
 a.deepEqual(C.scanExpansionCoverage(out).issues.map(r=>r.fields),['historical_boundary']);
 a.equal(out.all.verifiedFieldCount,3222);
 a.equal(out.counties.reduce((n,e)=>n+e.verifiedFieldCount,0),3213);
 for(const e of [out.all,...out.counties])a.notEqual(e.evidenceDimensions.boundary,true);
 for(const mode of ['missing','tamper','changed']){
  const x=await run(mode);
  a.ok([x.all,...x.counties].every(e=>e.verificationStatus!=='verified'));
 }
});
