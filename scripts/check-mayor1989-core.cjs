'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const coverage=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>read(p)});
(async()=>{
 const out=await coverage.loadEarlyLocalCoverage('mayor',1989,norm,fetcher);
 const expected={'原台中县':[2,588319],'屏东县':[2,420961],'基隆市':[3,156944],'原台南市':[4,302371]};
 for(const [county,[count,valid]] of Object.entries(expected)){
  const e=out.counties.find(x=>x.county===county);
  assert.equal(e.status,'core',county);
  assert.equal(e.rosterVerified,true);
  assert.equal(e.metrics.find(m=>m.label==='已存候选人').total,count);
  const d=e.earlyMayor1989[0];
  assert.equal(d.valid_votes,valid);
  assert.equal(d.candidates.reduce((n,x)=>n+x.votes,0),valid);
  assert.equal(d.candidates.filter(x=>x.elected).length,1);
  assert.equal(e.verificationStatus,'partial');
 }
 assert.equal(out.all.status,'conflict');
 assert.equal(out.counties.find(x=>x.county==='嘉义市').status,'conflict');
 const tc=out.counties.find(x=>x.county==='原台中县');
 for(const field of ['town_returns','town_turnout'])assert(tc.earlyAuditGaps.some(g=>g.field===field));
 const h=read('assets/history-2026.json');
 const r=require('../history-cec-2026-recount.js').applyPublished(h);
 for(const [id,total] of Object.entries({'mayor:10009':362450,'mayor:10015':166961,'council:66000:04':116833})){
  const d=r.contests.find(x=>x.contest_id===id);
  assert.equal(d.tally_basis,'certified_recount');
  assert.equal(d.valid_votes,total);
  assert.equal(r.candidacies.filter(x=>x.contest_id===id).reduce((n,x)=>n+x.votes,0),total);
 }
 assert.equal(r.contests.find(x=>x.contest_id==='township:10002:10002110').valid_votes,3866);
 console.log('1989 county roster and 2026 recount checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
