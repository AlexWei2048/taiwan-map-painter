'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-hualien-council-original/public-result-incumbent-replay-20261227.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function snap(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url==='sources/history-expansion/research/2026-hualien-council-original/complete-original-source-replay-20261228.json')return {ok:false};if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('Hualien 2026 verifies 55 public result records, 10 district profiles, 39 incumbencies, keeps source provisional',async()=>{
 const before=snap(),after=snap(),a=await audit(null,before),b=await audit(proof,after),x=a.counties.find(c=>c.county==='花莲县'),y=b.counties.find(c=>c.county==='花莲县');
 assert.deepEqual(after,before);assert.deepEqual(a.counties.filter(c=>c.county!=='花莲县'),b.counties.filter(c=>c.county!=='花莲县'));
 assert.deepEqual(x.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(y.evidenceDimensions,x.evidenceDimensions);assert.equal(y.status,x.status);assert.deepEqual(y.metrics,x.metrics);assert.equal(y.verificationStatus,'provisional');
 const checks=y.verificationChecks.filter(c=>c.report===proofPath);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_public_result_records',55],['council_district_profiles',10],['candidate_incumbency_records',39]]);
 assert.equal(checks[2].actual.filter(x=>x[1]).length,16);assert.equal(proof.incumbency.remaining,16);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-hualien2026-public-result-incumbent39-v1"));
});
test('Hualien verifier rejects 14 corrupted evidence variants',async()=>{
 const negative=[x=>x.sourceVerified=true,x=>x.geographyVerified=true,x=>x.boundaryVerified=true,x=>x.registration.districtNames[0][0]='錯字',x=>x.winningNotice.rows[0][4]++,x=>x.districtResultPages[0].rows[0].votes++,x=>x.districtResultPages[0].rows[1]=x.districtResultPages[0].rows[0],x=>x.statistics.rows[0].valid_votes++,x=>x.incumbency.rows[0].incumbent=!x.incumbency.rows[0].incumbent,x=>x.incumbency.rows.pop(),x=>x.incumbency.rows[0].url='https://example.com',x=>x.exactNameVariant.storedOfficial='蔡依靜 Lamen‧Panay',x=>x.sharedQuota.plains.officialGroupReserved=3,x=>x.incumbency.remaining=0];
 for(const mutate of negative){const bad=structuredClone(proof);mutate(bad);const result=(await audit(bad,snap())).counties.find(c=>c.county==='花莲县');assert.equal(result.evidenceDimensions.source,false);assert(!result.verificationChecks.some(c=>c.report===proofPath));}
});

test('official source proof rejects copied shared quota, changed pinned name variant, or changed vote',async()=>{for(const mutate of [s=>s.contests.find(x=>x.contest_id==='council:10015:06').reserved_seats=1,s=>s.candidacies.find(x=>x.candidacy_id==='council:10015:06:002').candidate_name_official='蔡依靜 Lamen‧Panay',s=>s.candidacies.find(x=>x.candidacy_id==='council:10015:06:002').votes++]){const s=snap();mutate(s);const result=(await audit(proof,s)).counties.find(x=>x.county==='花莲县');assert(!result.verificationChecks.some(x=>x.report===proofPath));}});
