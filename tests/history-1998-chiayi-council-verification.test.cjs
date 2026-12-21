const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-coverage.js'),L=require('../history-local.js');
const root=path.resolve(__dirname,'..'),proofPath='sources/history-expansion/research/20261211-1998-chiayi-city-council-source-geography/formal-acceptance.json',packet=require('../'+proofPath);
const parse=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const snap=parse('assets/history-local-1998.json'),evidence=parse('reports/coverage-evidence-v2.json'),select=e=>e.entries.find(e=>e.year===1998&&e.office==='council'&&e.county==='嘉义市');
const run=(proof,patch)=>C.prepareOptions(snap,'council',{local:L,evidence,fetcher:async url=>{const p=url.split('?')[0];if(p===proofPath)return proof?{ok:true,json:async()=>proof}:{ok:false};if(!fs.existsSync(path.join(root,p)))return {ok:false};return {ok:true,json:async()=>{const a=parse(p);if(patch)patch(p,a);return a;}}}});
test('1998 Chiayi City receives exactly two verification flags when the real town loader and independent evidence agree',async()=>{
 const r=await run(packet); const e=select(r.evidence),old=select(evidence);
 A.deepEqual([e.sourceVerified,e.geographyVerified,e.boundaryVerified,e.voteVerificationReport,e.townVerificationReport],[true,true,old.boundaryVerified,proofPath,proofPath]);
 const withoutProof=await run(null),untouched=x=>x.entries.filter(y=>!(y.year===1998&&y.office==='council'&&y.county==='嘉义市'));
 A.deepEqual(untouched(r.evidence),untouched(withoutProof.evidence));
});
test('No flags when original candidates change, town profile is absent/altered, or evidence missing',async()=>{
 const invalid=structuredClone(packet);invalid.evidence.candidates[0].votes++;
 for(const r of [await run(invalid),await run(null),await run(packet,(p,a)=>{if(p==='sources/history-council-town-profiles-1998.json')a.contests=a.contests.filter(c=>!c.contest_id.includes('嘉义市'));})])A.deepEqual(select(r.evidence),select(evidence));
});
