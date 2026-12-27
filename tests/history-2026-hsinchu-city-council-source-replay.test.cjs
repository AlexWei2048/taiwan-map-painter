'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),proofPath="sources/history-expansion/research/2026-hsinchu-city-council-original/candidate-verification-20261227.json",proof=require('../'+proofPath);
const raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
function actualSnapshot(){return Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices)))}
function fetchFor(p){return async function fetcher(url){url=url.split('?')[0];if(url===proofPath)return p===null?{ok:false}:{ok:true,json:async()=>structuredClone(p)};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};}}
async function audit(p,s){const options=await C.prepareOptions(s,'council',{fetcher:fetchFor(p),local:L,evidence:structuredClone(evidence)});return C.analyze(s,'council',norm,options)}
test('2026 Hsinchu City exact sources promote only narrow candidate and district-source evidence',async()=>{
 const before=actualSnapshot(),after=actualSnapshot(),old=await audit(null,before),now=await audit(proof,after),o=old.counties.find(c=>c.county==='新竹市'),n=now.counties.find(c=>c.county==='新竹市');
 assert.deepEqual(after,before);assert.deepEqual(old.counties.filter(c=>c.county!=='新竹市'),now.counties.filter(c=>c.county!=='新竹市'));
 assert.deepEqual(o.evidenceDimensions,{roster:true,source:false,geography:false,boundary:false});assert.deepEqual(n.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
 assert.equal(n.status,o.status);assert.equal(n.verificationStatus,'provisional');assert.deepEqual(n.metrics,o.metrics);
 const checks=n.verificationChecks.filter(c=>c.report===proofPath);assert.equal(checks.length,2);assert(checks.every(c=>c.passed));assert.deepEqual(checks.map(c=>[c.kind,c.actual.length]),[['candidate_records',56],['council_district_profiles',7]]);
 assert.deepEqual(checks[1].actual,[["council:10018:01",124602,78574,76796,1778],["council:10018:02",42969,26283,25889,394],["council:10018:03",27063,16961,16625,336],["council:10018:04",98373,61957,60823,1134],["council:10018:05",66081,41039,40420,619],["council:10018:06",1753,879,840,39],["council:10018:07",1838,1018,1002,16]]);
 for(const e of proof.workbooks){const b=fs.readFileSync(path.join(root,"sources/history-expansion/research/2026-hsinchu-city-council-original/",e.sourceFile));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);}
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(root,f),'utf8').includes("-hsinchu-city2026-source-replay-v1"));
});
test('2026 Hsinchu City source verifier refuses eighteen source/identity/total mutations',async()=>{
 const negative=[a=>a.workbooks[0].sha256='0'.repeat(64),a=>a.workbooks[1].sheetXmlSha256='0'.repeat(64),a=>a.rows[0].votes++,a=>a.rows[0].incumbent=!a.rows[0].incumbent,a=>a.contests[0].registered_voters++,a=>a.registration.districtNames[0][16]='林好芬',a=>a.winningNotice.rows[0][4]--,a=>a.districtResultPages[0].rows[0][4]++,a=>a.rows[1].candidacyId=a.rows[0].candidacyId,a=>a.pollingDate='2026-11-29',a=>a.registration.sha256='0'.repeat(64),a=>a.contests[0].female_winners=1,a=>a.rows[49].workbook=0,a=>a.rows[51].workbook=1,a=>a.minorityResults[1].profileWorkbook=4,a=>a.workbooks.pop(),a=>a.contests[6].valid_votes++,a=>a.rows[53].name='卡伊馬賴'];
 for(const corrupt of negative){const bad=structuredClone(proof);corrupt(bad);const e=(await audit(bad,actualSnapshot())).counties.find(c=>c.county==='新竹市');assert.equal(e.evidenceDimensions.source,false);assert(!e.verificationChecks.some(c=>c.report===proofPath));}
});
