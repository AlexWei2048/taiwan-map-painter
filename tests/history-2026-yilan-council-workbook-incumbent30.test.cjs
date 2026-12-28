'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-yilan-council-original/public-workbook-incumbent-replay-20261227.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function snap(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url==="sources/history-expansion/research/2026-yilan-council-original/complete-original-source-replay-20261228.json")return {ok:false};if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('Yilan exact archived workbook bytes and all 13 sheet source replays',()=>{
 const z=fs.readFileSync(path.join(root,proof.workbook.gzipPath)),b=zlib.gunzipSync(z),hash=v=>crypto.createHash('sha256').update(v).digest('hex');
 assert.equal(z.length,proof.workbook.gzipBytes);assert.equal(hash(z),proof.workbook.gzipSha256);assert.equal(b.length,proof.workbook.bytes);assert.equal(hash(b),proof.workbook.workbookSha256);
 assert.equal(proof.workbook.sheets.length,13);assert.equal(proof.workbook.sheets.reduce((n,x)=>n+x.headers.length,0),59);assert.equal(proof.workbook.sheets.reduce((n,x)=>n+x.totals.slice(-4).length,0),52);
});
test('Yilan 2026 verifies 59 public and workbook vote records, 13 profiles, 30 incumbencies, preserves source hold',async()=>{
 const before=snap(),after=snap(),a=await audit(null,before),b=await audit(proof,after),x=a.counties.find(c=>c.county==='宜兰县'),y=b.counties.find(c=>c.county==='宜兰县');
 assert.deepEqual(after,before);assert.deepEqual(a.counties.filter(c=>c.county!=='宜兰县'),b.counties.filter(c=>c.county!=='宜兰县'));
 assert.deepEqual(x.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(y.evidenceDimensions,x.evidenceDimensions);assert.equal(y.status,x.status);assert.deepEqual(y.metrics,x.metrics);assert.equal(y.verificationStatus,'provisional');
 const checks=y.verificationChecks.filter(c=>c.report===proofPath);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_public_result_records',59],['council_district_profiles',13],['candidate_incumbency_records',30]]);
 assert.equal(checks[2].actual.filter(x=>x[1]).length,11);assert.equal(proof.incumbency.remaining,29);
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-yilan2026-workbook-incumbent30-v1"));
});
test('Yilan source verifier rejects 16 corrupted evidence variants',async()=>{
 const negative=[x=>x.sourceVerified=true,x=>x.geographyVerified=true,x=>x.boundaryVerified=true,x=>x.registration.districtNames[0][0]='錯字',x=>x.winningNotice.rows[0][4]++,x=>x.districtResultPages[0].rows[0].votes++,x=>x.districtResultPages[0].rows[1]=x.districtResultPages[0].rows[0],x=>x.statistics.rows[0].valid_votes++,x=>x.incumbency.rows[0].incumbent=!x.incumbency.rows[0].incumbent,x=>x.incumbency.rows.pop(),x=>x.incumbency.rows[0].url='https://example.com',x=>x.workbook.workbookSha256='0'.repeat(64),x=>x.workbook.sheets[8].subtotals[1][2][0]++,x=>x.workbook.sheets[0].headers[0]='1\n陳漢澤\n無',x=>x.workbook.sheets[0].totals[0]++,x=>x.incumbency.remaining=0];
 for(const mutate of negative){const bad=structuredClone(proof);mutate(bad);const result=(await audit(bad,snap())).counties.find(c=>c.county==='宜兰县');assert.equal(result.evidenceDimensions.source,false);assert(!result.verificationChecks.some(c=>c.report===proofPath));}
});
test('Yilan source verifier rejects raw quota, votes, incumbency changes',async()=>{for(const mutate of [s=>s.contests.find(x=>x.contest_id==='council:10002:12').reserved_seats_group.reserved=1,s=>s.candidacies.find(x=>x.contest_id==='council:10002:01').votes++,s=>{const c=s.candidacies.find(x=>x.candidacy_id===proof.incumbency.rows[0].candidacyId);c.incumbent_at_election=!c.incumbent_at_election}]){const s=snap();mutate(s);const result=(await audit(proof,s)).counties.find(c=>c.county==='宜兰县');assert(!result.verificationChecks.some(c=>c.report===proofPath));}});
