const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const coverage=require('../history-coverage.js'),raw=require('../assets/history-2026.json'),ev=require('../reports/coverage-evidence-v2.json'),proof=require('../sources/history-expansion/research/2026-taitung-council-original/partial-candidate-workbook-replay-20261228.json'),proofPath='sources/history-expansion/research/2026-taitung-council-original/partial-candidate-workbook-replay-20261228.json';
const dir=path.dirname(path.join(__dirname,'..',proofPath)),clone=v=>JSON.parse(JSON.stringify(v));
const services=q=>({evidence:clone(ev),local:{loadCouncilTownArchive:async()=>({})},fetcher:async file=>({ok:file===proofPath,json:async()=>q})});
const checks=x=>x.evidence.verifiedChecks.filter(z=>z.report===proofPath);
test('Taitung 2026 candidate workbooks are byte-exact; actual runtime scope remains source-provisional',async()=>{
 for(const b of proof.workbooks){const bytes=fs.readFileSync(path.join(dir,'cec-'+b.kind+'-candidates.xlsx'));assert.equal(bytes.length,b.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),b.sha256);assert.equal(crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex'),b.blob)}
 const a=await coverage.prepareOptions(raw,'council',services(null)),b=await coverage.prepareOptions(raw,'council',services(proof)),newChecks=checks(b);
 assert.deepEqual(newChecks.map(z=>[z.kind,z.expected.length]),[['candidate_public_result_records',56],['council_district_profiles',16],['candidate_incumbency_records',23]]);
 assert.deepEqual(b.evidence.verifiedChecks.filter(z=>z.report!==proofPath),a.evidence.verifiedChecks);
 assert.deepEqual(b.evidence.entries.filter((e,i)=>JSON.stringify(e)!==JSON.stringify(a.evidence.entries[i])).map(e=>[e.year,e.office,e.county]),[[2026,'council','台东县']]);
 const before=a.evidence.entries.find(e=>e.year===2026&&e.office==='council'&&e.county==='台东县'),after=b.evidence.entries.find(e=>e.year===2026&&e.office==='council'&&e.county==='台东县');
 assert.deepEqual({...after,note:before.note},before);assert.notEqual(after.sourceVerified,true);assert.notEqual(after.geographyVerified,true);assert.notEqual(after.boundaryVerified,true);
 assert.equal(newChecks[2].expected.filter(x=>x[1]===true).length,23);assert.deepEqual(clone(raw),raw);
 const mutations=[p=>p.districtResultPages[0].rows[0].votes++,p=>p.workbooks[0].sha256='0'.repeat(64),p=>p.workbooks[0].rows[0].party='無',p=>p.workbooks[0].rows[0].incumbentMarker=null,p=>p.workbooks[0].rows[0]=p.workbooks[0].rows[1],p=>p.sharedQuota.plains.reserved=10,p=>p.statistics.rows[0].values[0]++,p=>p.winningNotice.rows[0][4]++,p=>p.workbooks[0].rows[0].name='別人'];
 for(const mutate of mutations){const q=clone(proof);mutate(q);assert.equal(checks(await coverage.prepareOptions(raw,'council',services(q))).length,0)}
 const rawMutations=[r=>r.candidacies.find(c=>c.contest_id==='council:10014:01').votes++,r=>r.candidacies.find(c=>c.contest_id==='council:10014:01').gender='女',r=>r.candidacies.find(c=>c.contest_id==='council:10014:01').candidate_name_official='別人',r=>r.candidacies.find(c=>c.contest_id==='council:10014:01').incumbent_at_election=false,r=>r.contests.find(c=>c.contest_id==='council:10014:07').reserved_seats=2,r=>r.contests.find(c=>c.contest_id==='council:10014:01').registered_voters++];
 for(const mutate of rawMutations){const r=clone(raw);mutate(r);assert.equal(checks(await coverage.prepareOptions(r,'council',services(proof))).length,0)}
 assert.equal(checks(await coverage.prepareOptions(raw,'mayor',services(proof))).length,0);
 const loader=fs.readFileSync(path.join(__dirname,'../history-loader.js'),'utf8');assert.ok(loader.includes("versions['history-coverage.js']+='-taitung2026-original-candidate-workbooks23-v1'"));for(const f of ['index.html','map-v60.html'])assert.ok(fs.readFileSync(path.join(__dirname,'..',f),'utf8').includes('-taitung2026-original-candidate-workbooks23-v1'));
});
