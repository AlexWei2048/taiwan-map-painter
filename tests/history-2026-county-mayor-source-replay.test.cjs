'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-coverage.js'),L=require('../history-local.js'),H=require('../history-core.js'),R=require('../history-cec-2026-recount.js'),data=require('../assets/history-2026.json'),notices=require('../assets/history-2026-winner-notices.json'),base=require('../reports/coverage-evidence-v2.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const dir='sources/history-expansion/research/2026-county-mayor-cec-results-replay/',path=dir+'evidence.json',proof=require('../'+path),snapshot=R.applyPublished(H.attach2026WinnerNotices(data,notices));
const targeted=proof.scopes.filter(x=>x.sourceVerificationEligible),counties=new Set(targeted.map(x=>C.countyKey(x.county,2026)));
const fetcher=p=>async raw=>{const k=raw.split('?')[0];if(k===path&&p===null)return{ok:false};try{return {ok:true,json:async()=>k===path?p:require('../'+k)}}catch{return {ok:false}}};
async function run(p){return C.analyze(snapshot,'mayor',norm,await C.prepareOptions(snapshot,'mayor',{local:L,evidence:base,fetcher:fetcher(p)}))}
const county=(x,name)=>x.counties.find(c=>c.county===name);
test('20 unaffected county and metro mayor results are verified against independent official export, initial TC/SC, and final notices; recount is untouched',async()=>{
 for(const obj of [proof.candidateExport,proof.profileExport,proof.originalArchive,proof.metroCandidateExport,proof.metroProfileExport])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+dir+obj.filename))).digest('hex'),obj.sha256);
 const a=await run(null),b=await run(proof),verified=[];
 for(const c of b.counties){const old=county(a,c.county);if(!counties.has(c.county)){assert.deepEqual(old,c);continue}
  assert.equal(old.evidenceDimensions.source,false,c.county);assert.equal(c.evidenceDimensions.source,true,c.county);assert.equal(c.evidenceDimensions.geography,old.evidenceDimensions.geography,c.county);assert.equal(c.evidenceDimensions.boundary,old.evidenceDimensions.boundary);assert.equal(c.verificationStatus,'provisional');assert.equal(c.status,old.status);const checks=c.verificationChecks.filter(x=>x.report===path);assert.equal(checks.length,2);assert.ok(checks.every(q=>q.passed),JSON.stringify(checks.filter(q=>!q.passed)));verified.push(...checks.find(c=>c.kind==='candidate_records').expected);
 }
 assert.equal(counties.size,20);assert.equal(verified.length,73);
 assert.deepEqual(snapshot.contests.filter(x=>['mayor:10009','mayor:10015'].includes(x.contest_id)).map(x=>[x.contest_id,x.valid_votes,x.ballots_cast,x.invalid_votes]),[['mayor:10009',362450,null,null],['mayor:10015',166961,null,2993]]);
 assert.equal(b.counties.filter(c=>c.evidenceDimensions.source&&!county(a,c.county).evidenceDimensions.source).length,20);
});
test('wrong per-county identity, party, vote, incumbent, statistics, hash or row never clears that scope; other counties remain independently verified',async()=>{
 for(const alter of [q=>q.candidates[0].votes++,q=>q.candidates[0].name+='异',q=>q.candidates[0].incumbent=!q.candidates[0].incumbent,q=>q.candidates[0].elected=!q.candidates[0].elected,q=>q.candidates[0].party='新党',q=>q.candidates[0].ballot++,q=>q.candidates[0].workbookRow=200,q=>q.stats.valid_votes++,q=>q.sc.sha256='0'.repeat(64)]){
  const p=structuredClone(proof),q=p.scopes.find(x=>x.county==='连江县');alter(q);const b=await run(p);assert.equal(county(b,'连江县').evidenceDimensions.source,false);assert.equal(b.counties.filter(x=>counties.has(x.county)&&x.evidenceDimensions.source).length,19);
 }
 const p=structuredClone(proof);p.scopes.find(x=>x.county==='云林县').sourceVerificationEligible=true;const b=await run(p);assert.equal(county(b,'云林县').evidenceDimensions.source,false);assert.equal(b.counties.filter(x=>counties.has(x.county)&&x.evidenceDimensions.source).length,0);
});
