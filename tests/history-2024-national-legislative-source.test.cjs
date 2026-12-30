const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),C=require(path.join(root,'history-coverage.js')),P=require(path.join(root,'history-legislative-party.js')),read=x=>JSON.parse(fs.readFileSync(path.join(root,x),'utf8'));
const snap=read('assets/history-legislative-2024.json'),turnout=read('assets/history-legislative-turnout-2024.json'),evidence=read('reports/coverage-evidence-v2.json'),report='sources/history-expansion/research/2024-national-legislative-four-ballots-source/evidence.json',proof=read(report),metadata=require(path.join(root,'assets/history-legislative-candidates.js'))['2024'].candidates;
for(const c of snap.candidacies)if(metadata[c.candidacy_id]) [c.gender,c.incumbent_at_election]=metadata[c.candidacy_id];
const fetcher=async u=>fs.existsSync(path.join(root,u))?{ok:true,json:async()=>read(u)}:{ok:false};
const get=async(skip)=>C.prepareOptions(snap,'legislative',{turnout,evidence,party:P,fetcher:async u=>u===skip?{ok:false}:fetcher(u)}),scope=e=>e.entries.filter(x=>x.year===2024&&x.office==='legislative'),national=e=>scope(e).find(x=>x.county==='全部地区');
test('only national source after eleven exact county replay reports and official party list actual runtime',async()=>{
 const prior=await get(report),out=await get();A.equal(scope(prior.evidence).filter(x=>x.sourceVerified===true).length,22);A.equal(scope(out.evidence).filter(x=>x.sourceVerified===true).length,23);
 A.equal(national(out.evidence).voteVerificationReport,report);A.deepEqual(out.evidence.entries.filter(x=>x!==national(out.evidence)),prior.evidence.entries.filter(x=>x!==national(prior.evidence)));
 for(const f of ['rosterVerified','geographyVerified','boundaryVerified','contestIds','candidateIds','referenceOnly','sourceConflict'])A.deepEqual(national(out.evidence)[f],national(prior.evidence)[f]);
 const a=C.analyze(snap,'legislative',undefined,out).all;A.equal(a.sourceState,'verified');A.deepEqual(a.verificationSummary,{passed:84,conflicts:0,unread:0,total:84});A.equal(snap.contests.length,76);A.equal(snap.candidacies.length,344);
 A.deepEqual([proof.regional.length,proof.regional.reduce((n,d)=>n+d.candidates.length,0),proof.ballots.plains.candidates.length,proof.ballots.mountain.candidates.length,proof.ballots.party.officialOrder.length,proof.partyModel.length,proof.partyModel.filter(x=>x.elected).length],[73,309,9,10,16,177,34]);
 A.deepEqual(Object.values(proof.ballots).map(b=>b.stats),[[19030770,13717893,13363780,354113],[19566007,14044052,13776736,267316],[210036,122343,119063,3280],[228164,146750,144214,2536]]);
});
test('fails closed on county missing, any tampered original, formal vote, source profile, nominee or district null',async()=>{
 const prior=await get(report),apply=(s=snap,t=turnout,p=proof,m=prior.partyModel,e=prior.evidence)=>national(C.appendNational2024LegislativeSource(s,'legislative',e,t,m,p)).sourceVerified;
 A.equal(apply(),true);
 for(const [,p] of proof.countyReceipts.filter((x,i,a)=>a.findIndex(y=>y[1]===x[1])===i)){const o=await get(p);A.notEqual(national(o.evidence).sourceVerified,true)}
 for(const edit of [p=>p.nccu.partySha256='0'.repeat(64),p=>p.regional[0].candidates[0][9]++,p=>p.ballots.plains.votes[0]++,p=>p.ballots.mountain.nccuPages['11'].rows['台北市'][1]='0',p=>p.nomination.sha256='0'.repeat(64),p=>p.notice.indigenousWinners.plains[0][3]++,p=>p.partyModel[0].canonical='wrong']){const p=structuredClone(proof);edit(p);A.notEqual(apply(snap,turnout,p),true)}
 let s=structuredClone(snap);s.rows.find(x=>x.level==='national'&&x.electorate==='plains').votes++;A.notEqual(apply(s),true);s=structuredClone(snap);s.candidacies.find(x=>x.contest_id.includes(':mountain:')).gender='?';A.notEqual(apply(s),true);s=structuredClone(snap);s.contests.find(x=>x.electorate==='regional').registered_voters=1;A.notEqual(apply(s),true);
 let t=structuredClone(turnout);t.ballots.party.national[1]++;A.notEqual(apply(snap,t),true);t=structuredClone(turnout);t.ballots.regional.county['台北市'][0]++;A.notEqual(apply(snap,t),true);
 const m=structuredClone(prior.partyModel);m.parties.find(x=>x.party==='台湾绿党').winners.find(x=>x.rank===5).displayName='希婻·玛飞洑';A.notEqual(apply(snap,turnout,proof,m),true);
});

test('real full-audit OpenCC preserves exact official Indigenous glyph 幹 and all 84 candidate/source checks',async()=>{
 const raw=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'}),names=require(path.join(root,'candidate-name-normalization.js'));
 const id='legislative:2024:plains:全部地区（含金门、马祖）:2024年平地原住民立委选举:8:米甘幹．理佛克';
 const c=snap.candidacies.find(x=>x.candidacy_id===id),official=proof.ballots.plains.candidates.find(x=>x[0]===id);
 A.deepEqual([c.candidate_name,c.ballot_number,c.votes],['米甘幹．理佛克','8',863]);A.deepEqual(official.slice(1),['米甘幹．理佛克','米甘幹．理佛克','8','新党','新黨','男',false,false,863]);
 A.equal(raw(c.candidate_name.normalize('NFKC')),'米甘干.理佛克');A.equal(names.convert(c.candidate_name,raw),'米甘幹．理佛克');A.equal(names.convert('幹部·乾燥·多烈-尤干',raw),'干部·干燥·多烈-尤干');
 const out=await get(),full=C.analyze(snap,'legislative',raw,out).all;
 A.deepEqual(full.verificationSummary,{passed:84,conflicts:0,unread:0,total:84});
 const scope=full.verificationChecks.find(x=>x.report===report&&x.kind==='candidate_records');A.equal(scope.passed,true);A.deepEqual(scope.actual,scope.expected);A.equal(scope.actual.length,344);
 const wrong=structuredClone(snap);wrong.candidacies.find(x=>x.candidacy_id===id).candidate_name='米甘干.理佛克';
 const check=C.analyze(wrong,'legislative',raw,out).all.verificationChecks.find(x=>x.report===report&&x.kind==='candidate_records');A.equal(check.passed,false);A.equal(check.actual.find(x=>x[0]===id)[1],null);
});
