'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-miaoli-council-original/complete-original-source-replay-20261228.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function actualSnapshot(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('2026 Miaoli three original candidate workbooks and district tally promote only the original-source dimension',async()=>{
 const before=actualSnapshot(),after=actualSnapshot(),o=await audit(null,before),n=await audit(proof,after),old=o.counties.find(c=>c.county==='苗栗县'),now=n.counties.find(c=>c.county==='苗栗县');
 assert.deepEqual(after,before);assert.deepEqual(o.counties.filter(c=>c.county!=='苗栗县'),n.counties.filter(c=>c.county!=='苗栗县'));
 assert.deepEqual(old.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});
 assert.deepEqual(now.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
 const checks=now.verificationChecks.filter(c=>c.report===proofPath);assert.equal(checks.length,2);assert(checks.every(c=>c.passed));
 assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_records',56],['council_district_profiles',8]]);
 assert.deepEqual(checks[1].actual,[["council:10005:01",105388,67073,65573,1500],["council:10005:02",31534,22347,21178,1169],["council:10005:03",63384,43129,41938,1191],["council:10005:04",110990,70728,68862,1866],["council:10005:05",97565,60700,59500,1200],["council:10005:06",27992,19971,19342,629],["council:10005:07",3711,2152,2095,57],["council:10005:08",5393,3964,3881,83]]);
 assert.deepEqual(proof.candidateWorkbooks.map(w=>w.rows.length),[52,2,2]);
 assert.equal(proof.candidateWorkbooks.flatMap(w=>w.rows).filter(r=>r[11]==='是').length,27);
 assert.equal(proof.candidateWorkbooks.flatMap(w=>w.rows).filter(r=>r[11]===null).length,29);
 assert.equal(proof.precinctWorkbook.sheets.reduce((a,s)=>a+s.subtotals.length,0),54);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-miaoli2026-complete-original-source-v1"));
});
test('new Miaoli original verification fails closed for source, scope, identity and report mutations',async()=>{
 const mutations=[p=>p.candidateWorkbooks[0].sha256='x',p=>p.candidateWorkbooks[0].rows[0][6]++,p=>p.candidateWorkbooks[0].rows[0][11]='是',p=>p.candidateWorkbooks[1].electorate='regional',p=>p.precinctWorkbook.sheets[0].subtotals[0][2][0]++,p=>p.precinctWorkbook.sheets[0].totals[0]++,p=>p.registration.districtNames[0][0]='彭賢人',p=>p.registration.bytes++,p=>p.winningNotice.rows[0][4]++,p=>p.winningNotice.rows[0][2]='女',p=>p.previousProof='other',p=>p.geographyVerified=true,p=>p.boundaryVerified=true,p=>p.candidateWorkbooks.pop()];
 for(const mutate of mutations){const bad=structuredClone(proof);mutate(bad);const e=(await audit(bad,actualSnapshot())).counties.find(c=>c.county==='苗栗县');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));}
 const changed=actualSnapshot(),c=changed.candidacies.find(c=>c.candidacy_id==='council:10005:01:011');c.votes++;
 const e=(await audit(proof,changed)).counties.find(c=>c.county==='苗栗县');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));
});
