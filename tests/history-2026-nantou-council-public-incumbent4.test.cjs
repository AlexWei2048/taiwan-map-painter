'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-nantou-council-original/public-result-incumbent-replay-20261227.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function snap(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url==="sources/history-expansion/research/2026-nantou-council-original/complete-original-source-replay-20261228.json")return {ok:false};if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('Nantou 2026 verifies 61 public result records, 8 district profiles, 4 mountain incumbencies, keeps source provisional',async()=>{
 const before=snap(),after=snap(),a=await audit(null,before),b=await audit(proof,after),x=a.counties.find(c=>c.county==='南投县'),y=b.counties.find(c=>c.county==='南投县');
 assert.deepEqual(after,before);assert.deepEqual(a.counties.filter(c=>c.county!=='南投县'),b.counties.filter(c=>c.county!=='南投县'));
 assert.deepEqual(x.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(y.evidenceDimensions,x.evidenceDimensions);assert.equal(y.status,x.status);assert.deepEqual(y.metrics,x.metrics);assert.equal(y.verificationStatus,'provisional');
 const checks=y.verificationChecks.filter(c=>c.report===proofPath);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_public_result_records',61],['council_district_profiles',8],['candidate_incumbency_records',4]]);
 assert.equal(checks[2].actual.filter(x=>x[1]).length,2);assert.equal(proof.incumbency.remaining,57);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-nantou2026-public-result-incumbent4-v1"));
});
test('Nantou verifier rejects 13 corrupted evidence variants',async()=>{
 const negative=[x=>x.sourceVerified=true,x=>x.geographyVerified=true,x=>x.boundaryVerified=true,x=>x.registration.districtNames[0][0]='錯字',x=>x.winningNotice.rows[0][4]++,x=>x.districtResultPages[0].rows[0].votes++,x=>x.districtResultPages[0].rows[0].gender='女',x=>x.districtResultPages[0].rows[1]=x.districtResultPages[0].rows[0],x=>x.statistics.rows[0].valid_votes++,x=>x.incumbency.rows[0].incumbent=false,x=>x.incumbency.rows.pop(),x=>x.incumbency.url='https://example.com',x=>x.incumbency.remaining=0];
 for(const mutate of negative){const bad=structuredClone(proof);mutate(bad);const result=(await audit(bad,snap())).counties.find(c=>c.county==='南投县');assert.equal(result.evidenceDimensions.source,false);assert(!result.verificationChecks.some(c=>c.report===proofPath));}
});
