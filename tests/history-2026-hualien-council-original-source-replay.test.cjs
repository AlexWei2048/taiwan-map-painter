'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-hualien-council-original/complete-original-source-replay-20261228.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function snap(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('Hualien original workbooks verify 55 results, 40 statistics and five additional positive incumbent evidence fields only',async()=>{
 const before=snap(),after=snap(),a=await audit(null,before),b=await audit(proof,after),x=a.counties.find(c=>c.county==='花莲县'),y=b.counties.find(c=>c.county==='花莲县');
 assert.deepEqual(before,after);assert.deepEqual(a.counties.filter(c=>c.county!=='花莲县'),b.counties.filter(c=>c.county!=='花莲县'));
 assert.deepEqual(x.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});
 assert.deepEqual(y.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
 const checks=y.verificationChecks.filter(c=>c.report===proofPath);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_public_result_records',55],['council_district_profiles',10],['candidate_incumbency_records',5]]);
 assert.deepEqual(checks[2].actual,[['council:10015:03:001',true],['council:10015:03:002',true],['council:10015:03:006',true],['council:10015:06:001',true],['council:10015:07:003',true]]);
 assert.equal(proof.remainingIncumbentUnverified.length,11);
 assert.equal(proof.candidateWorkbooks.flatMap(w=>w.rows).filter(r=>r[9]==='是').length,21);
 assert.equal(proof.candidateWorkbooks.flatMap(w=>w.rows).filter(r=>r[9]===null).length,34);
 assert.deepEqual(proof.candidateWorkbooks.map(w=>w.rows.length),[36,12,7]);
 assert.equal(proof.precinctWorkbook.sheets.reduce((n,s)=>n+s.subtotals.length,0),39);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-hualien2026-complete-original-source-v1"));
});
test('Hualien original source proof fails closed if positive status, raw vote, source provenance or legal scope is changed',async()=>{
 const negative=[p=>p.sourceVerified=false,p=>p.geographyVerified=true,p=>p.boundaryVerified=true,p=>p.candidateWorkbooks[0].sha256='x',p=>p.candidateWorkbooks[0].rows[0][6]++,p=>p.candidateWorkbooks[0].rows[0][9]='是',p=>p.candidateWorkbooks[0].rows.find(r=>r[11]==='council:10015:03:001')[9]=null,p=>p.candidateWorkbooks[1].rows[0][11]='council:10015:04:001',p=>p.precinctWorkbook.sheets[0].totals[0]++,p=>p.registration.districtNames[0][0]='錯字',p=>p.winningNotice.rows[0][4]++,p=>p.sharedQuota.plains.officialGroupReserved=3,p=>p.exactNameVariant.storedOfficial='蔡依靜 Lamen‧Panay',p=>p.newIncumbentVerified.pop(),p=>p.remainingIncumbentUnverified.pop()];
 for(const mutate of negative){const bad=structuredClone(proof);mutate(bad);const result=(await audit(bad,snap())).counties.find(c=>c.county==='花莲县');assert.equal(result.evidenceDimensions.source,false);assert(!result.verificationChecks.some(c=>c.report===proofPath));}
 for(const mutate of [s=>s.candidacies.find(c=>c.candidacy_id==='council:10015:03:001').incumbent_at_election=false,s=>s.candidacies.find(c=>c.candidacy_id==='council:10015:06:002').votes++,s=>s.contests.find(c=>c.contest_id==='council:10015:06').reserved_seats=1]){
 const s=snap();mutate(s);const result=(await audit(proof,s)).counties.find(c=>c.county==='花莲县');assert(!result.verificationChecks.some(c=>c.report===proofPath));}
});
