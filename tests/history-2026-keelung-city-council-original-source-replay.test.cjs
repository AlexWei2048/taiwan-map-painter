'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-keelung-city-council-original/complete-original-source-replay-20261228.json",proof=require('../'+proofPath),raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
const snap=()=>Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)));
function fetchFor(p){return async url=>{url=url.split('?')[0];if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('Keelung actual three candidate XLSX and nine precinct sheets verify county source without changing any formal values',async()=>{
 const a=snap(),b=snap(),old=await audit(null,a),now=await audit(proof,b),x=old.counties.find(c=>c.county==='基隆市'),y=now.counties.find(c=>c.county==='基隆市');
 assert.deepEqual(a,b);assert.equal(b.publicationStatus,'provisional');assert.deepEqual(old.counties.filter(c=>c.county!=='基隆市'),now.counties.filter(c=>c.county!=='基隆市'));assert.deepEqual(x.metrics,y.metrics);assert.equal(x.status,y.status);
 assert.deepEqual(x.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(y.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});assert.equal(y.verificationStatus,'provisional');
 const added=y.verificationChecks.filter(c=>c.report===proofPath);assert(added.every(c=>c.passed));assert.deepEqual(added.map(c=>[c.kind,c.actual.length]),[['candidate_public_result_records',59],['council_district_profiles',9]]);assert.deepEqual(y.verificationChecks.filter(c=>c.report!==proofPath),x.verificationChecks);
 assert.deepEqual(proof.candidateWorkbooks.map(w=>w.rows.length),[53,2,4]);assert.equal(proof.remainingIncumbentUnverified.length,5);assert.equal(proof.candidateWorkbooks.flatMap(w=>w.rows).filter(r=>r[10]==='是').length,22);assert.equal(proof.candidateWorkbooks.flatMap(w=>w.rows).filter(r=>r[10]===null).length,37);assert.equal(proof.precinctWorkbook.sheets.reduce((n,s)=>n+s.subtotals.length,0),21);
 assert.equal(C.coverageSourceDisplay(y,'基隆市'),'已核验（本县市；全台仍待完整核验）');
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-keelung2026-complete-original-source-v1"));
});
test('Keelung actual source proof fails closed on raw vote, identity, scope and prior evidence drift',async()=>{
 for(const mutate of [p=>p.sourceVerified=false,p=>p.geographyVerified=true,p=>p.boundaryVerified=true,p=>p.candidateWorkbooks[0].sha256='x',p=>p.candidateWorkbooks[0].rows[0][7]='0',p=>p.candidateWorkbooks[1].rows[0][10]='是',p=>p.candidateWorkbooks[0].rows.find(r=>r[10]==='是')[10]=null,p=>p.precinctWorkbook.sheets[0].totals[0]++,p=>p.registration.sha256='x',p=>p.drawing.matchedRows--,p=>p.winningNotice.rows[0][1]++,p=>p.remainingIncumbentUnverified.pop()]){
  const bad=structuredClone(proof);mutate(bad);const e=(await audit(bad,snap())).counties.find(c=>c.county==='基隆市');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));
 }
 for(const mutate of [s=>s.candidacies.find(c=>c.candidacy_id==='council:10017:08:001').incumbent_at_election=false,s=>s.candidacies.find(c=>c.candidacy_id==='council:10017:09:004').votes++,s=>s.contests.find(c=>c.contest_id==='council:10017:02').registered_voters++]){
  const s=snap();mutate(s);const e=(await audit(proof,s)).counties.find(c=>c.county==='基隆市');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));
 }
});
