'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-keelung-city-council-original/public-result-replay-20261227.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function actualSnapshot(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url==="sources/history-expansion/research/2026-keelung-city-council-original/complete-original-source-replay-20261228.json")return {ok:false};if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('2026 Keelung official public results verify 59 candidates and district profiles without promoting source',async()=>{
 const before=actualSnapshot(),after=actualSnapshot(),old=await audit(null,before),now=await audit(proof,after),o=old.counties.find(c=>c.county==='基隆市'),n=now.counties.find(c=>c.county==='基隆市');
 assert.deepEqual(after,before);assert.deepEqual(old.counties.filter(c=>c.county!=='基隆市'),now.counties.filter(c=>c.county!=='基隆市'));
 assert.deepEqual(o.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(n.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});
 assert.equal(n.status,o.status);assert.equal(n.verificationStatus,'provisional');assert.deepEqual(n.metrics,o.metrics);
 const checks=n.verificationChecks.filter(c=>c.report===proofPath);assert.equal(checks.length,2);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_public_result_records',59],['council_district_profiles',9]]);
 assert.deepEqual(checks[1].actual,[["council:10017:01",42279,25939,25446,493],["council:10017:02",44785,29156,28650,506],["council:10017:03",32518,21006,20530,476],["council:10017:04",39790,25391,24951,440],["council:10017:05",67386,43092,42283,809],["council:10017:06",32407,20455,20141,314],["council:10017:07",43380,27434,26983,451],["council:10017:08",6396,3629,3575,54],["council:10017:09",1306,736,724,12]]);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-keelung-city2026-public-result-replay-v1"));
});
test('2026 Keelung public verifier rejects fourteen source/identity/total mutations',async()=>{
 const negative=[x=>x.candidateResults.rows.find(r=>r.name==='陳明建').votes++,x=>x.candidateResults.rows.find(r=>r.name==='高李茂俊').votes++,x=>x.candidateResults.rows[0].ballot=99,x=>x.candidateResults.rows[0].name='黃紀人',x=>x.candidateResults.rows[0].gender='女',x=>x.candidateResults.rows[0].party='中國國民黨',x=>x.candidateResults.rows[0].rate='0.1',x=>x.candidateResults.rows[0].elected=false,x=>x.statistics.rows[0].stats[0]++,x=>x.statistics.rows[7].electorate='regional',x=>x.candidateResults.rows[1]=x.candidateResults.rows[0],x=>x.sourceVerified=true,x=>x.candidateResults.urls[7]=x.candidateResults.urls[6],x=>x.candidateResults.sourceTimeLiteral='11/28 23:00'];
 for(const corrupt of negative){const bad=structuredClone(proof);corrupt(bad);const e=(await audit(bad,actualSnapshot())).counties.find(c=>c.county==='基隆市');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));}
});
