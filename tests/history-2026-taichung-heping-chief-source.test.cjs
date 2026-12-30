const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p)),C=require('../history-coverage.js'),P='sources/history-expansion/research/2026-taichung-heping-chief-original/evidence.json',proof=json(P),snapshot=json('assets/history-2026.json'),evidence=json('reports/coverage-evidence-v2.json'),copy=v=>JSON.parse(JSON.stringify(v));
function prepare(s,p,office='township'){return C.prepareOptions(s,office,{evidence,fetcher:async f=>f===P&&p?{ok:true,json:async()=>p}:{ok:false}})}
test('sole Heping chief exact original workbook bytes and five candidate scope',async()=>{
 for(const w of [proof.candidateWorkbook,proof.profileWorkbook]){const b=read(w.path);assert.equal(b.length,w.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),w.sha256);assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex'),w.gitBlob)}
 const a=await prepare(snapshot,null),b=await prepare(snapshot,proof);
 assert.deepEqual(b.evidence.entries.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(a.evidence.entries[i])).map(x=>[x.year,x.office,x.county,x.sourceVerified]),[[2026,'township','台中市',true]]);
 const before=C.analyze(snapshot,'township',undefined,a),after=C.analyze(snapshot,'township',undefined,b),row=after.counties.find(x=>x.county==='台中市');
 assert.deepEqual(after.counties.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(before.counties[i])).map(x=>x.county),['台中市']);
 assert.deepEqual(row.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});assert.equal(row.verificationSummary.passed,2);assert.equal(row.verificationSummary.conflicts,0);assert.equal(row.verificationSummary.unread,0);assert.equal(row.verificationStatus,'provisional');
 assert.deepEqual(row.verificationChecks.find(x=>x.report===P&&x.kind==='candidate_records').actual,[["township:66000:66000290:001","林吉财","4","无党籍","男",false,false,930],["township:66000:66000290:002","陈文书","3","无党籍","男",false,true,2931],["township:66000:66000290:003","简正忠","1","无党籍","男",false,false,346],["township:66000:66000290:004","罗清辉","2","无党籍","男",false,false,2013],["township:66000:66000290:006","陈茂井","5","无党籍","男",false,false,59]]);
 assert.deepEqual(row.verificationChecks.find(x=>x.report===P&&x.kind==='regional_profile').actual,[8955,6463,6279,184]);
 for(const office of ['mayor','council'])assert.deepEqual((await prepare(snapshot,proof,office)).evidence,(await prepare(snapshot,null,office)).evidence);
});
test('source rejects altered evidence, candidates, identities, votes and district',async()=>{
 const baseline=(await prepare(snapshot,null)).evidence;
 for(const mutate of [p=>p.candidateRows[0][6]=true,p=>p.profileWorkbook.rows[2][1][11]='104',p=>p.sourceVerified=false,p=>p.boundaryVerified=true,p=>p.geographyVerified=true,p=>p.winnersNotice.attachment.sha256='0',p=>p.registration.names.pop(),p=>p.candidateRows.pop(),p=>p.contestId='fake',p=>p.incumbencies.pop()]){const q=copy(proof);mutate(q);assert.deepEqual((await prepare(snapshot,q)).evidence,baseline)}
 for(const mutate of [s=>s.candidacies.find(c=>c.candidacy_id===proof.candidateRows[0][0]).votes++,s=>s.candidacies.find(c=>c.candidacy_id===proof.candidateRows[0][0]).incumbent_at_election=true,s=>s.candidacies.find(c=>c.candidacy_id===proof.candidateRows[1][0]).candidate_name_official='罗清熊',s=>s.contests.find(d=>d.contest_id===proof.contestId).registered_voters++,s=>s.contests.find(d=>d.contest_id===proof.contestId).seats=2]){const q=copy(snapshot);mutate(q);assert.deepEqual((await prepare(q,proof)).evidence,baseline)}
});
test('entrypoint and coverage cache versions preserve prior source',()=>{
 for(const n of ['index.html','map-v60.html'])assert.match(read(n).toString(),/data-history-loader-version-chain="[^"\n]*-taoyuan2026-fuxing-chief-source-v1[^"\n]*-newtaipei2026-wulai-chief-source-v1[^"\n]*-taichung2026-heping-chief-source-v1/);
 assert.match(read('history-loader.js').toString(),/versions\['history-coverage\.js'\]\+='-taichung2026-heping-chief-source-v1';/);
});
