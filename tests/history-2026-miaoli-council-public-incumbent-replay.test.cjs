'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-miaoli-council-original/public-result-incumbent-replay-20261227.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function actualSnapshot(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('2026 Miaoli official public results verify 56 candidates and district profiles without promoting source',async()=>{
 const before=actualSnapshot(),after=actualSnapshot(),old=await audit(null,before),now=await audit(proof,after),o=old.counties.find(c=>c.county==='苗栗县'),n=now.counties.find(c=>c.county==='苗栗县');
 assert.deepEqual(after,before);assert.deepEqual(old.counties.filter(c=>c.county!=='苗栗县'),now.counties.filter(c=>c.county!=='苗栗县'));
 assert.deepEqual(o.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(n.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});
 assert.equal(n.status,o.status);assert.equal(n.verificationStatus,'provisional');assert.deepEqual(n.metrics,o.metrics);
 const checks=n.verificationChecks.filter(c=>c.report===proofPath);assert.equal(checks.length,2);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_records',56],['council_district_profiles',8]]);
 assert.deepEqual(checks[1].actual,[["council:10005:01",105388,67073,65573,1500],["council:10005:02",31534,22347,21178,1169],["council:10005:03",63384,43129,41938,1191],["council:10005:04",110990,70728,68862,1866],["council:10005:05",97565,60700,59500,1200],["council:10005:06",27992,19971,19342,629],["council:10005:07",3711,2152,2095,57],["council:10005:08",5393,3964,3881,83]]);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-miaoli2026-public-incumbent-replay-v1"));
});
test('2026 Miaoli public verifier rejects eighteen source/identity/incumbency/total mutations',async()=>{
 const negative=[x=>x.candidateResults.rows[0].votes++,x=>x.candidateResults.rows[0].database.incumbent=true,x=>x.candidateResults.rows[54].database.url=x.database.urls[0],x=>x.candidateResults.rows[0].ballot=99,x=>x.candidateResults.rows[0].name='彭賢人',x=>x.candidateResults.rows[54].officialStorageName='黃茹君',x=>x.candidateResults.rows[0].gender='女',x=>x.candidateResults.rows[0].party='中國國民黨',x=>x.candidateResults.rows[0].rate='0.1',x=>x.candidateResults.rows[0].elected=true,x=>x.statistics.rows[0].stats[0]++,x=>x.statistics.rows[6].electorate='regional',x=>x.candidateResults.rows[1]=x.candidateResults.rows[0],x=>x.sourceVerified=true,x=>x.candidateResults.urls[7]=x.candidateResults.urls[6],x=>x.candidateResults.sourceTimeLiteral='11/28 23:00',x=>x.candidateResults.rows[0].database.sourceLiteral='unknown',x=>x.winningNotice.rows[0][1]++];
 for(const corrupt of negative){const bad=structuredClone(proof);corrupt(bad);const e=(await audit(bad,actualSnapshot())).counties.find(c=>c.county==='苗栗县');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));}
});
