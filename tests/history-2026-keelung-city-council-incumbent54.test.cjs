'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-keelung-city-council-original/partial-incumbent-replay-20261227.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function actualSnapshot(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url==="sources/history-expansion/research/2026-keelung-city-council-original/complete-original-source-replay-20261228.json")return {ok:false};if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('2026 Keelung official public results verify 54 incumbency fields only without promoting source',async()=>{
 const before=actualSnapshot(),after=actualSnapshot(),old=await audit(null,before),now=await audit(proof,after),o=old.counties.find(c=>c.county==='基隆市'),n=now.counties.find(c=>c.county==='基隆市');
 assert.deepEqual(after,before);assert.deepEqual(old.counties.filter(c=>c.county!=='基隆市'),now.counties.filter(c=>c.county!=='基隆市'));
 assert.deepEqual(o.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(n.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});
 assert.equal(n.status,o.status);assert.equal(n.verificationStatus,'provisional');assert.deepEqual(n.metrics,o.metrics);
 const checks=n.verificationChecks.filter(c=>c.report===proofPath);assert.equal(checks.length,1);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_incumbency_records',54]]);
 assert.equal(checks[0].actual.filter(x=>x[1]).length,22);assert.equal(checks[0].actual.filter(x=>!x[1]).length,32);assert.deepEqual(n.verificationChecks.filter(c=>c.report===proof.priorResultsReport),o.verificationChecks.filter(c=>c.report===proof.priorResultsReport));assert.equal(proof.holds.length,5);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-keelung2026-incumbent54-v1"));
});
test('2026 Keelung public verifier rejects twelve evidence mutations',async()=>{
 const negative=[x=>x.officialRegional.rows[0].incumbent=!x.officialRegional.rows[0].incumbent,x=>x.sourceVerified=true,x=>x.officialRegional.url='https://example.com',x=>x.officialRegional.rows[0].sourceLiteral='unknown',x=>x.officialRegional.rows[0].ballot++,x=>x.officialRegional.rows[0].name='錯字',x=>x.officialRegional.rows[1]=x.officialRegional.rows[0],x=>x.incumbentSupplement.incumbent=false,x=>x.incumbentSupplement.reportDate='2022-11-26',x=>x.holds.pop(),x=>x.officialRegional.trueCount++,x=>x.incumbentSupplement.contemporaneousReport='https://example.com'];
 for(const corrupt of negative){const bad=structuredClone(proof);corrupt(bad);const e=(await audit(bad,actualSnapshot())).counties.find(c=>c.county==='基隆市');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));}
});
