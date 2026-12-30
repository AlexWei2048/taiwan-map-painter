const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),C=require(path.join(root,'history-coverage.js')),N=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'}),read=x=>JSON.parse(fs.readFileSync(path.join(root,x),'utf8')),dir='sources/history-expansion/research/2022-two-south-township-cec-source-replay/',report=dir+'proof.json',p=read(report),s=read('assets/history-2022.json'),e=read('reports/coverage-evidence-v2.json'),counties=['云林县','屏东县'].sort(),apply=(ss=s,ee=e,pp=p,o='township')=>C.appendSouth2022TownshipSource(ss,o,ee,pp),verified=x=>x.entries.filter(r=>r.voteVerificationReport===report).map(r=>r.county).sort();
test('two source-only changes actual OpenCC, 148 candidates, 212 stats and 53 winners',()=>{
 const a=structuredClone(s),b=structuredClone(e),out=apply(a,b,p);A.deepEqual(a,s);A.deepEqual(b,e);A.deepEqual(verified(out),counties);
 const changed=out.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(e.entries[i]));A.equal(changed.length,2);for(const x of changed){const old=e.entries.find(v=>v.year===2022&&v.office==='township'&&v.county===x.county);A.deepEqual([x.geographyVerified,x.boundaryVerified,x.rosterVerified,x.candidateIds,x.contestIds],[old.geographyVerified,old.boundaryVerified,old.rosterVerified,old.candidateIds,old.contestIds])}
 const all=C.analyze(s,'township',N,{evidence:out});for(const b of all.counties.filter(x=>counties.includes(x.county))){A.equal(b.sourceState,'verified');A.deepEqual(b.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});A.deepEqual(b.verificationSummary,{passed:3,conflicts:0,unread:0,total:3});A.equal(b.verificationChecks.filter(x=>x.report===report).length,2)}
 const q=Object.values(p.counties);A.deepEqual(q.map(x=>[x.candidates.length,x.districts.length,x.taiwanVotes.rows,x.winnerNotice.rows.length]),[[54,20,1060,20],[94,33,1246,33]]);A.deepEqual(q.map(x=>x.candidates.reduce((n,r)=>n+r.votes,0)),[361312,441808]);
});
test('all ten real raw CEC NCCU TaiwanVotes files match direct pins',()=>{
 const digest=x=>{const b=fs.readFileSync(path.join(root,dir,x.file));A.equal(b.length,x.bytes);A.equal(crypto.createHash('sha256').update(b).digest('hex'),x.sha256);return b;};
 for(const q of Object.values(p.counties)){const raw=Object.values(JSON.parse(digest(q.tickets)))[0],profiles=Object.values(JSON.parse(digest(q.profiles)))[0];digest(q.nccuCandidates);digest(q.nccuProfiles);digest(q.taiwanVotes);A.equal(raw.length,q.candidates.length);A.equal(profiles.length,q.districts.length);for(const r of raw){const c=q.candidates.find(x=>x.originalId===r.cand_id);A.deepEqual([c.town,c.cecPrintedName,c.ballot,c.party,c.gender,c.votes,c.rate,c.incumbent,c.elected],[r.area_name,r.cand_name,r.cand_no,r.party_name,r.cand_sex==='1'?'男':'女',r.ticket_num,r.ticket_percent,r.is_current==='Y',r.is_victor==='*']);A.equal(c.taiwanVotesCells.reduce((n,x)=>n+x[1],0),c.votes)}for(const r of profiles){const d=q.districts.find(x=>x.town===r.area_name);A.deepEqual(d.stats,[r.votable_population,r.vote_ticket,r.valid_ticket,r.invalid_ticket]);A.deepEqual(d.stats,[Number(d.nccuRow[2]),...d.nccuRow.slice(9,12).map(Number)])}}
});
test('proof and actual raw name/vote/stat/profile/roster tamper reject only correct scope',()=>{
 for(const edit of [x=>x.counties['云林县'].tickets.sha256='0'.repeat(64),x=>x.counties['云林县'].nccuCandidates.sha256='0'.repeat(64),x=>x.counties['屏东县'].winnerNotice.rows[0][4]++,x=>x.counties['屏东县'].candidates[0].taiwanVotesCells[0][1]++,x=>x.counties['云林县'].registrationNotice.sha256='0'.repeat(64)]){const z=structuredClone(p);edit(z);A.deepEqual(verified(apply(s,e,z)),[])}
 A.deepEqual(verified(apply({...s,year:2018})),[]);A.deepEqual(verified(apply(s,e,p,'mayor')),[]);
 const q=p.counties['云林县'];const c=q.candidates[0],d=q.districts[0];for(const edit of [(ss,ee)=>ss.candidacies.find(x=>x.candidacy_id===c.id).candidate_name_official='错误',(ss,ee)=>ss.candidacies.find(x=>x.candidacy_id===c.id).votes++,(ss,ee)=>ss.candidacies.find(x=>x.candidacy_id===c.id).gender=c.gender==='女'?'男':'女',(ss,ee)=>ss.contests.find(x=>x.contest_id===d.contestId).invalid_votes++,(ss,ee)=>ss.rows.find(x=>x.county==='雲林縣'&&x.type==='township').votes++,(ss,ee)=>ee.entries.find(x=>x.year===2022&&x.office==='township'&&x.county==='云林县').rosterVerified=false]){const ss=structuredClone(s),ee=structuredClone(e);edit(ss,ee);A.deepEqual(verified(apply(ss,ee)),['屏东县'].sort())}
});
test('prepareOptions exact source fetch and missing proof fail-closed',async()=>{
 const calls=[];const o=await C.prepareOptions(s,'township',{evidence:e,fetcher:async u=>{calls.push(u);return u===report?{ok:true,json:async()=>p}:{ok:false}}});A.ok(calls.includes(report));A.deepEqual(verified(o.evidence),counties);const b=await C.prepareOptions(s,'township',{evidence:e,fetcher:async()=>({ok:false})});A.deepEqual(verified(b.evidence),[]);
});


test('exact one CEC encoded glyph mapped only by original signed roster and result, not name heuristic',()=>{const q=p.counties['屏东县'],u=q.candidates.filter(x=>x.cecPrintedName!==x.name);A.equal(u.length,1);const c=u[0];A.deepEqual([c.id,c.town,c.ballot,c.cecPrintedName,c.name,c.gender,c.party,c.votes,c.elected],['cand-9f5e10b90c4228779f4a','九如鄉',1,'藍@2F97F@信','藍聰信','男','民主進步黨',6238,true]);A.ok(q.winnerNotice.rows.some(x=>x[0]===c.town&&x[1]===c.name&&x[4]===c.votes));A.equal(q.registrationNotice.rows[c.town][0],c.name);const a=structuredClone(p);a.counties['屏东县'].candidates.find(x=>x.id===c.id).cecPrintedName='藍@2F97E@信';A.deepEqual(verified(apply(s,e,a)),[]);const b=structuredClone(s);b.candidacies.find(x=>x.candidacy_id===c.id).candidate_name_official='藍@2F97F@信';A.deepEqual(verified(apply(b,e,p)),['云林县'].sort());});

test('all thirteen independently verified 2022 township source county scopes coexist',async()=>{
 const paths=['sources/history-expansion/research/2022-three-islands-township-cec-source-replay/proof.json','sources/history-expansion/research/2022-four-rural-township-cec-source-replay/proof.json','sources/history-expansion/research/2022-four-west-township-cec-source-replay/proof.json',report],proofs=paths.map(read),by=new Map(paths.map((r,i)=>[r,proofs[i]]));
 const calls=[];const o=await C.prepareOptions(s,'township',{evidence:e,fetcher:async u=>{calls.push(u);return by.has(u)?{ok:true,json:async()=>by.get(u)}:{ok:false}}});
 for(const r of paths)A.ok(calls.includes(r));const expected=proofs.flatMap(q=>Object.keys(q.counties)).sort();A.equal(new Set(expected).size,13);const changed=o.evidence.entries.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(e.entries[i]));A.deepEqual(changed.map(r=>r.county).sort(),expected);for(const p of paths)A.deepEqual(changed.filter(r=>r.voteVerificationReport===p).map(r=>r.county).sort(),Object.keys(by.get(p).counties).sort());
 const out=C.analyze(s,'township',N,o);for(const r of out.counties.filter(x=>expected.includes(x.county))){A.equal(r.sourceState,'verified');A.equal(r.evidenceDimensions.source,true);A.equal(r.evidenceDimensions.geography,false);A.equal(r.evidenceDimensions.boundary,false);A.equal(r.verificationSummary.conflicts,0);}
});

test('2022 South exact personal glyph evidence fingerprints agree under actual public app normalizer',async()=>{
 const names=require('../candidate-name-normalization.js'),appNorm=v=>names.convert(v,N);
 const witnesses=[{county:'云林县',id:'cand-a44204b3d544dae7fb17',contest:'2022-township:regional:10009190',ballot:1,official:'呂老乾',stored:'吕老干',display:'吕老乾',votes:6471},{county:'屏东县',id:'cand-ef15e6e233354ab70ad5',contest:'2022-township:regional:10013120',ballot:3,official:'林碧乾',stored:'林碧干',display:'林碧乾',votes:2964}];
 const scoped=apply(s,e,p);
 for(const w of witnesses){
  const c=s.candidacies.find(x=>x.candidacy_id===w.id),q=p.counties[w.county],r=q.candidates.find(x=>x.id===w.id);
  A.deepEqual([c.contest_id,Number(c.ballot_number),c.candidate_name_official,c.candidate_name,c.votes],[w.contest,w.ballot,w.official,w.stored,w.votes]);
  A.deepEqual([r.name,r.cecPrintedName,r.displayName,r.votes],[w.official,w.official,w.stored,w.votes]);A.equal(q.registrationNotice.rows[r.town][w.ballot-1],w.official);
  A.equal(appNorm(c.candidate_name),w.display);A.equal(appNorm(c.candidate_name_official),w.display);A.equal(N(c.candidate_name),w.stored);
  for(const norm of [N,appNorm]){
   const got=C.analyze(s,'township',norm,{evidence:scoped}).counties.find(x=>x.county===w.county);
   A.equal(got.sourceState,'verified');A.deepEqual(got.verificationSummary,{passed:3,conflicts:0,unread:0,total:3});
   const checks=got.verificationChecks.filter(x=>x.kind==='candidate_records');A.equal(checks.length,2);
   for(const check of checks){A.equal(check.passed,true);const row=check.actual.find(x=>x[0]===w.id);A.deepEqual(row,check.expected.find(x=>x[0]===w.id));A.equal(row[1],w.stored);}
   for(const change of [x=>x.candidate_name_official=w.stored,x=>x.candidate_name=w.display,x=>x.ballot_number=String(w.ballot+1),x=>x.contest_id=w.county==='云林县'?'2022-township:regional:10009010':'2022-township:regional:10013010',x=>x.votes++]){
    const ss=structuredClone(s);change(ss.candidacies.find(x=>x.candidacy_id===w.id));
    const all=C.analyze(ss,'township',norm,{evidence:scoped}).counties,fail=all.find(x=>x.county===w.county),other=all.find(x=>x.county===witnesses.find(z=>z.county!==w.county).county);
    A.equal(fail.sourceState,'conflict');A.ok(fail.verificationChecks.filter(x=>x.kind==='candidate_records').every(x=>x.passed===false));A.equal(other.sourceState,'verified');
   }
  }
 }
 // Existing comparison remains strict for every other candidate identity.
 const tampered=structuredClone(s),other=p.counties['云林县'].candidates[0];tampered.candidacies.find(x=>x.candidacy_id===other.id).candidate_name='错误';
 A.equal(C.analyze(tampered,'township',appNorm,{evidence:scoped}).counties.find(x=>x.county==='云林县').sourceState,'conflict');
 const dirs=['2022-three-islands-township-cec-source-replay','2022-four-rural-township-cec-source-replay','2022-four-west-township-cec-source-replay','2022-two-south-township-cec-source-replay','2022-three-metro-indigenous-chief-cec-source-replay'],proofs=new Map(dirs.map(d=>{const path='sources/history-expansion/research/'+d+'/proof.json';return [path,read(path)]}));
 const options=await C.prepareOptions(s,'township',{evidence:e,fetcher:async u=>proofs.has(u)?{ok:true,json:async()=>proofs.get(u)}:{ok:false}}),expected=new Set([...proofs.values()].flatMap(q=>Object.keys(q.counties)));
 A.equal(expected.size,16);
 const all=C.analyze(s,'township',appNorm,options);for(const q of all.counties.filter(x=>expected.has(x.county))){A.equal(q.sourceState,'verified');A.equal(q.verificationSummary.conflicts,0);A.equal(q.evidenceDimensions.geography,false);A.equal(q.evidenceDimensions.boundary,false);}
 A.notEqual(all.counties.find(x=>x.county==='新北市／台北县').sourceState,'verified');
});
