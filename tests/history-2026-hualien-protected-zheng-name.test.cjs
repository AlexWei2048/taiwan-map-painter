'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),OpenCC=require('../assets/opencc.js'),CandidateNameNormalization=require('../candidate-name-normalization.js'),rawSimplify=OpenCC.Converter({from:'t',to:'cn'}),window={CandidateNameNormalization},raw=require('../assets/history-2026.json'),winnerNotices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json'),root=path.join(__dirname,'..');
const line=fs.readFileSync(path.join(root,'app.js'),'utf8').split('\n').find(l=>l.startsWith('const simplify=value=>'));a(line.includes('window.CandidateNameNormalization?.convert(value,rawSimplify)'));const simplify=new Function('window','rawSimplify',line.replace('const simplify=','return '))(window,rawSimplify);
const fetcher=async u=>{const f=path.join(root,u.split('?')[0]);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false}};
const snap=()=>Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(winnerNotices))),reports=['sources/history-expansion/research/2026-hualien-council-original/public-result-incumbent-replay-20261227.json','sources/history-expansion/research/2026-hualien-council-original/complete-original-source-replay-20261228.json'],id='council:10015:03:010',pick=r=>r.counties.find(c=>c.county==='花莲县');
const getOpts=s=>C.prepareOptions(s,'council',{fetcher,local:L,evidence:structuredClone(evidence)});
test('actual app.js browser name protection and raw OpenCC agree on precisely reviewed Hualien Zheng election key',async()=>{
 const s=snap(),prior=structuredClone(s),c=s.candidacies.find(c=>c.candidacy_id===id),ids=new Set(s.contests.filter(d=>d.election_id==='2026-council'&&d.county_name==='花莲县').map(d=>d.contest_id)),members=s.candidacies.filter(c=>ids.has(c.contest_id));a.equal(members.length,55);
 const oldExpected=v=>rawSimplify(v).normalize('NFKC').replace(/\s+/g,'').replaceAll('．','·'),oldActual=v=>simplify(v.normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
 a.deepEqual(members.filter(c=>oldExpected(c.candidate_name)!==oldActual(c.candidate_name)).map(c=>[c.candidacy_id,oldExpected(c.candidate_name),oldActual(c.candidate_name)]),[[id,'郑干龙','郑乾龙']]);
 a.deepEqual([c.candidate_name_official,c.candidate_name,c.ballot_number,c.contest_id,c.votes],['鄭乾龍','郑乾龙','2','council:10015:03',4218]);const cai=members.find(c=>c.candidacy_id==='council:10015:06:002');a.equal(oldExpected(cai.candidate_name),oldActual(cai.candidate_name));a.equal(cai.candidate_name_official,'蔡依靜\nLamenǸPanay');
 const opts=await getOpts(s),browser=pick(C.analyze(s,'council',simplify,opts)),native=pick(C.analyze(s,'council',rawSimplify,opts));
 for(const r of [browser,native]){
  a.equal(r.verificationSummary.total,8);a.equal(r.verificationSummary.passed,8);a.equal(r.verificationSummary.conflicts,0);a.equal(r.verificationSummary.unread,0);a.notEqual(r.status,'conflict');a.deepEqual(r.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
  const checks=r.verificationChecks.filter(c=>reports.includes(c.report)&&c.kind==='candidate_public_result_records');a.equal(checks.length,2);for(const q of checks){a(q.passed);a.deepEqual(q.actual,q.expected);a.equal(q.actual.length,55);a.equal(q.actual.find(k=>k[0]===id)[1],'郑乾龙');a.equal(q.actual.find(k=>k[0]==='council:10015:06:002')[1],'蔡依静Lamen・Panay');}
  a.equal(r.verificationStatus,'provisional');a.equal(C.coverageSourceDisplay(r,'花莲县'),'已核验（本县市；全台仍待完整核验）');
 }
 a.deepEqual(browser.verificationChecks,native.verificationChecks);a.deepEqual(s,prior);const proof=require('../'+reports[1]);a.equal(proof.remainingIncumbentUnverified.length,11);
});
test('wrong display spelling, original name, number, vote and election key never receive protected match',async()=>{
 for(const mutate of [c=>c.candidate_name='郑干龙',c=>c.candidate_name_official='鄭干龍',c=>c.ballot_number='3',c=>c.votes++,c=>c.contest_id='council:10015:04',c=>c.party_name_official='中国国民党']){
  const s=snap(),c=s.candidacies.find(c=>c.candidacy_id===id);mutate(c);const opts=await getOpts(s),r=pick(C.analyze(s,'council',simplify,opts));a.equal(r.evidenceDimensions.source,false);a(!r.verificationChecks.some(c=>reports.includes(c.report)&&c.kind==='candidate_public_result_records'&&c.passed));
 }
});
