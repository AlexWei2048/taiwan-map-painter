const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p)),C=require('../history-coverage.js'),P='sources/history-expansion/research/2026-lienchiang-township-original/evidence.json',proof=json(P),snapshot=json('assets/history-2026.json'),evidence=json('reports/coverage-evidence-v2.json'),copy=v=>JSON.parse(JSON.stringify(v));
function prepare(s,p,office='township',ev=evidence){return C.prepareOptions(s,office,{evidence:ev,fetcher:async f=>f===P&&p?{ok:true,json:async()=>p}:{ok:false}})}
test('exact Lienchiang official source originals change only source dimension, not other counties or office',async()=>{
 for(const w of [proof.candidateWorkbook,proof.profileWorkbook]){const b=read(w.path);assert.equal(b.length,w.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),w.sha256);assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex'),w.gitBlob)}
 const baseline=await prepare(snapshot,null),withProof=await prepare(snapshot,proof);
 const changed=withProof.evidence.entries.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(baseline.evidence.entries[i]));
 assert.deepEqual(changed.map(x=>[x.year,x.office,x.county,x.sourceVerified]),[[2026,'township','连江县',true]]);
 const old=C.analyze(snapshot,'township',undefined,baseline),now=C.analyze(snapshot,'township',undefined,withProof),row=now.counties.find(x=>x.county==='连江县');
 assert.deepEqual(now.counties.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(old.counties[i])).map(x=>x.county),['连江县']);
 assert.deepEqual(row.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
 assert.equal(row.dataStatus,'complete');assert.equal(row.verificationStatus,'provisional');assert.equal(row.missingVotes,0);assert.equal(row.missingIncumbent,0);
 assert.equal(row.verificationSummary.passed,2);assert.equal(row.verificationSummary.conflicts,0);assert.equal(row.verificationSummary.unread,0);
 assert.deepEqual(row.verificationChecks.find(x=>x.kind==='township_district_profiles').actual,[['township:09007:09007010',6359,4278,3750,528],['township:09007:09007020',2521,1672,1338,334],['township:09007:09007030',1465,1070,898,172],['township:09007:09007040',1317,895,881,14]]);
 for(const office of ['mayor','council'])assert.deepEqual((await prepare(snapshot,proof,office)).evidence,(await prepare(snapshot,null,office)).evidence);
});
test('fail closed for incorrect proof, original candidate or stats, official identity and scope',async()=>{
 const baseline=(await prepare(snapshot,null)).evidence;
 for(const mutate of [p=>p.candidateWorkbook.rows[4].incumbent=true,p=>p.candidateWorkbook.rows[3].votes++,p=>p.profileWorkbook.rows[3].stats[3]--,p=>p.winnersNotice.sha256='x',p=>p.originalCounting.TD.pop(),p=>p.eastNonIncumbent.splice(0,1),p=>p.county='金门县',p=>p.electorateNotice.townElectorate[2][1]++,p=>p.candidateWorkbook.gitBlob='x',p=>p.geographyVerified=true,p=>p.boundaryVerified=true,p=>p.sourceVerified=false]){const q=copy(proof);mutate(q);assert.deepEqual((await prepare(snapshot,q)).evidence,baseline)}
 for(const mutate of [s=>s.candidacies.find(c=>c.candidacy_id==='township:09007:09007040:001').incumbent_at_election=true,s=>s.candidacies.find(c=>c.candidacy_id==='township:09007:09007040:002').votes++,s=>s.contests.find(c=>c.contest_id==='township:09007:09007040').invalid_votes=8,s=>s.candidacies=s.candidacies.filter(c=>c.candidacy_id!=='township:09007:09007010:001'),s=>s.contests.find(c=>c.contest_id==='township:09007:09007030').seats=2]){const q=copy(snapshot);mutate(q);assert.deepEqual((await prepare(q,proof)).evidence,baseline)}
});
test('both entrypoints preserve the version marker and dynamic loader changes the coverage only',()=>{
 for(const n of ['index.html','map-v60.html'])assert.match(read(n).toString(),/data-history-loader-version-chain="[^"\n]*-lienchiang2026-township-source-v1/);
 assert.match(read('history-loader.js').toString(),/versions\['history-coverage\.js'\]\+='-lienchiang2026-township-source-v1';/);
});
