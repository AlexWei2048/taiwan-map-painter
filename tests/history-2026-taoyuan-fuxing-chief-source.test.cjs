const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p)),C=require('../history-coverage.js'),P='sources/history-expansion/research/2026-taoyuan-fuxing-chief-original/evidence.json',proof=json(P),snapshot=json('assets/history-2026.json'),evidence=json('reports/coverage-evidence-v2.json'),copy=v=>JSON.parse(JSON.stringify(v));
function prepare(s,p,office='township'){return C.prepareOptions(s,office,{evidence,fetcher:async f=>f===P&&p?{ok:true,json:async()=>p}:{ok:false}})}
test('sole Fuxing chief exact original workbooks and source scope',async()=>{
 for(const w of [proof.candidateWorkbook,proof.profileWorkbook]){const b=read(w.path);assert.equal(b.length,w.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),w.sha256);assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex'),w.gitBlob)}
 const a=await prepare(snapshot,null),b=await prepare(snapshot,proof);
 assert.deepEqual(b.evidence.entries.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(a.evidence.entries[i])).map(x=>[x.year,x.office,x.county,x.sourceVerified]),[[2026,'township','桃园市',true]]);
 const before=C.analyze(snapshot,'township',undefined,a),after=C.analyze(snapshot,'township',undefined,b),row=after.counties.find(x=>x.county==='桃园市／桃园县');
 assert.deepEqual(after.counties.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(before.counties[i])).map(x=>x.county),['桃园市／桃园县']);
 assert.deepEqual(row.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});assert.equal(row.verificationSummary.passed,2);assert.equal(row.verificationSummary.conflicts,0);assert.equal(row.verificationSummary.unread,0);assert.equal(row.verificationStatus,'provisional');
 assert.deepEqual(row.verificationChecks.find(x=>x.report===P&&x.kind==='candidate_records').actual,[[proof.candidateId,'苏佐玺','1','无党籍','男',true,true,6571]]);
 assert.deepEqual(row.verificationChecks.find(x=>x.report===P&&x.kind==='regional_profile').actual,[10505,7144,6571,573]);
 for(const office of ['mayor','council'])assert.deepEqual((await prepare(snapshot,proof,office)).evidence,(await prepare(snapshot,null,office)).evidence);
});
test('exact proof, candidate and statistics reject malformed or changed source',async()=>{
 const baseline=(await prepare(snapshot,null)).evidence;
 for(const mutate of [p=>p.candidateWorkbook.rows[1][1][1]='蘇佐豐',p=>p.profileWorkbook.rows[2][1][11]='572',p=>p.sourceVerified=false,p=>p.boundaryVerified=true,p=>p.geographyVerified=true,p=>p.winningNotice.sha256='0',p=>p.registration.row[2]='蘇佐豐',p=>p.candidateId='fake',p=>p.contestId='fake',p=>p.originalCounting.SD.stats[3]--]){const q=copy(proof);mutate(q);assert.deepEqual((await prepare(snapshot,q)).evidence,baseline)}
 for(const mutate of [s=>s.candidacies.find(c=>c.candidacy_id===proof.candidateId).votes++,s=>s.candidacies.find(c=>c.candidacy_id===proof.candidateId).incumbent_at_election=false,s=>s.candidacies.find(c=>c.candidacy_id===proof.candidateId).candidate_name_official='蘇佐豐',s=>s.contests.find(d=>d.contest_id===proof.contestId).registered_voters++,s=>s.contests.find(d=>d.contest_id===proof.contestId).seats=2]){const q=copy(snapshot);mutate(q);assert.deepEqual((await prepare(q,proof)).evidence,baseline)}
});
test('entrypoint and coverage cache version independent',()=>{
 for(const n of ['index.html','map-v60.html'])assert.match(read(n).toString(),/data-history-loader-version-chain="[^"\n]*-taoyuan2026-fuxing-chief-source-v1/);
 assert.match(read('history-loader.js').toString(),/versions\['history-coverage\.js'\]\+='-taoyuan2026-fuxing-chief-source-v1';/);
});
