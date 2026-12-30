'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-coverage.js'),L=require('../history-local.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),ev=require('../reports/coverage-evidence-v2.json');
const root='sources/history-expansion/research/20261229-lienchiang1998-source-replay/',paper=require('../sources/history-expansion/research/1998-lienchiang-hualien-council-scope/contemporary-returns.json'),council=require('../'+root+'council-proof.json'),township=require('../'+root+'township-proof.json');
const clone=x=>structuredClone(x),h=b=>crypto.createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const flat=p=>Object.values(read(p)).flat(),party=v=>String(v).startsWith('無黨籍')?'无党籍':norm(v),fields=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];
const svc=(office,p)=>({evidence:clone(ev),fetcher:async f=>({ok:f===root+office+'-proof.json'&&!!p,json:async()=>p})});
test('1998 Lienchiang source replay preserves original CEC/NCCU contradictory markers and derives no new vote count',()=>{
 for(const p of [council,township]){
  for(const f of p.sources.cec){const b=fs.readFileSync(f.path);a.equal(b.length,f.bytes);a.equal(h(b),f.sha256);}
  const t=flat(p.sources.cec[0].path),s=flat(p.sources.cec[p.office==='council'?2:1].path);
  a.equal(t.length,p.candidateRows.length);a.equal(s.length,4);
  const key=(r,x)=>p.office==='council'?+x.area_code===r.district:norm(x.area_name)===r.town;
  for(const r of p.candidateRows){
   const x=t.find(x=>key(r,x)&&x.cand_no===r.ballot);a.ok(x);
   a.equal(x.cand_name,r.namePrinted);a.equal(x.is_current,r.rawIncumbent);
   a.deepEqual([norm(x.cand_name),String(x.cand_no),party(x.party_name),x.cand_sex==='1'?'男':'女',x.is_current==='Y',x.is_victor.trim()!=='',x.ticket_num],r.rawCEC);
   const q=paper.records.find(q=>q.office===p.office&&q.contestId===r.contestId).candidates.find(q=>q[0]===r.ballot);
   a.deepEqual([q[1],q[2],q[3],q[4]],[r.namePrinted,r.printedParty,r.adopted[6],r.paperElected]);
   a.equal(r.adopted[5],r.paperElected);
  }
  for(const r of p.districts){const x=s.find(x=>key(r,x));a.ok(x);a.deepEqual(fields.map(k=>x[k]),r.stats);a.deepEqual(paper.records.find(q=>q.office===p.office&&q.contestId===r.contestId).statistics,r.stats);}
  a.deepEqual([0,1,2,3].map(j=>p.districts.reduce((n,r)=>n+r.stats[j],0)),p.countyTotals);
  a.equal(p.candidateRows.reduce((n,r)=>n+r.adopted[6],0),p.countyTotals[2]);
 }
 a.deepEqual(council.winnerDiffs,[['1998-council:连江县:regional:第1选举区:2',' ',true],['1998-council:连江县:regional:第1选举区:5','*',false]]);
 a.equal(council.winners.length,9);a.equal(council.incumbentIds.length,7);a.equal(township.winners.length,4);
 a.deepEqual(township.candidateRows.filter(r=>r.adopted[4]).map(r=>r.id),['1998-township:连江县:regional:莒光乡:2','1998-township:连江县:regional:东引乡:1']);
 a.equal(township.sources.incumbencyArchive.wang.httpThisRound,503);a.equal(township.sources.incumbencyArchive.lin.httpThisRound,503);
 a.equal(fs.readFileSync(township.sources.incumbencyArchive.wang.archivedExcerpt,'utf8').trim(),township.sources.incumbencyArchive.wang.excerpt);
});
for(const [office,p] of [['council',council],['township',township]])test('1998 Lienchiang '+office+' strict source gate only and explicit negative controls',async()=>{
 const data=await L.load(1998,async f=>({ok:fs.existsSync(f.split('?')[0]),json:async()=>read(f.split('?')[0])})),path=root+office+'-proof.json',entry=o=>o.evidence.entries.find(x=>x.year===1998&&x.office===office&&x.county==='连江县');
 const before=await C.prepareOptions(data,office,svc(office,null)),after=await C.prepareOptions(data,office,svc(office,p));
 a.notEqual(entry(before).sourceVerified,true);a.equal(entry(after).sourceVerified,true);
 a.deepEqual(after.evidence.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(before.evidence.entries[i])).map(x=>[x.year,x.office,x.county]),[[1998,office,'连江县']]);
 a.equal(entry(after).voteVerificationReport,path);a.deepEqual(after.evidence.verifiedChecks.filter(x=>x.report!==path),before.evidence.verifiedChecks);
 const row=C.analyze(data,office,norm,after).counties.find(x=>x.county==='连江县');
 a.equal(row.status,'core');a.deepEqual(row.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
 a.deepEqual(row.verificationChecks.filter(x=>x.report===path).map(x=>[x.kind,x.expected.length,x.passed]),[['candidate_records',p.candidateRows.length,true],[office+'_district_profiles',4,true]]);
 for(const mutate of [q=>q.candidateRows[0].adopted[6]++,q=>q.candidateRows[0].rawCEC[5]=!q.candidateRows[0].rawCEC[5],q=>q.candidateRows[0].rawIncumbent='Y',q=>q.districts[0].stats[0]++,q=>q.sources.cec[0].sha256='0'.repeat(64),q=>q.geographyVerified=true,q=>q.winners.pop(),q=>q.countyTotals[2]++,q=>q.sources.contemporary.sha256='x']){
  const q=clone(p);mutate(q);a.notEqual(entry(await C.prepareOptions(data,office,svc(office,q))).sourceVerified,true);
 }
 for(const mutate of [d=>d.candidacies.find(c=>c.candidacy_id===p.candidateRows[0].id).votes++,d=>d.candidacies.find(c=>c.candidacy_id===p.candidateRows[0].id).gender='女',d=>d.contests.find(c=>c.contest_id===p.districts[0].contestId).registered_voters++,d=>d.candidacies.find(c=>c.candidacy_id===p.candidateRows[0].id).incumbent_source={fake:true}]){
  const d=clone(data);mutate(d);a.notEqual(entry(await C.prepareOptions(d,office,svc(office,p))).sourceVerified,true);
 }
});

test('both 1998 Lienchiang source gates use exact common cache and public entries under current protected version',async()=>{const l=require('../history-loader.js'),seen=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{seen.push(n.src);n.onload()}}};l.domScriptPreloader(doc)(['history-coverage.js']);await l.domScriptLoader(doc)('history-coverage.js');a.deepEqual(seen,pre);a.ok(seen[0].endsWith('-pingtung2026-township-original-source-v1-changhua2026-complete-original-source-v1-lienchiang1998-council-township-source-v1-hc-tc-rolls89-v1-tainan2026-complete-original-source-v1-kinmen1998-township-source-v1-kaohsiung2026-complete-original-source-v1-taipei2026-complete-original-source-v1-taoyuan2026-complete-original-source-v1-newtaipei2026-complete-original-source-v1-taichung2026-complete-original-source-v1-hualien2026-mayor-certified-recount-v1-yunlin2026-mayor-recount-original-v1-islands2024-legislative-source-v1-three-cities2024-legislative-source-v1-mayor2022-county-cec-source-v1-council2022-three-cec-source-v1-council2022-penghu-cec-source-v1-east2024-legislative-source-v1-central2024-legislative-source-v1-western2024-legislative-source-v1-north2024-split-legislative-source-v1-nantou1990-winner-gender-summary-v1-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1'));const v=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/data-history-loader-version-chain="([^"]+)/)[1]);a.equal(v[0],v[1]);a.ok(v[0].endsWith('-banqiao2005-council125-v1-changhua2026-complete-original-source-v1-lienchiang1998-council-township-source-v1-hc-tc-rolls89-v1-ruifang2005-mayor30-v1-sanchong2005-township118-v1-zhonghe2005-assembly89-v1-banqiao2005-mayor125-v1-ruifang2005-council30-v1-sanchong2005-assembly118-v1-banqiao2005-township125-v1-banqiao2005-assembly125-v1-zhonghe2005-township89-v1-tainan2026-complete-original-source-v1-kinmen1998-township-source-v1-kaohsiung2026-complete-original-source-v1-taipei2026-complete-original-source-v1-taoyuan2026-complete-original-source-v1-newtaipei2026-complete-original-source-v1-taichung2026-complete-original-source-v1-hualien2026-mayor-certified-recount-v1-yunlin2026-mayor-recount-original-v1-islands2024-legislative-source-v1-three-cities2024-legislative-source-v1-mayor2022-county-cec-source-v1-council2022-three-cec-source-v1-council2022-penghu-cec-source-v1-east2024-legislative-source-v1-central2024-legislative-source-v1-western2024-legislative-source-v1-north2024-split-legislative-source-v1-nantou1990-winner-gender-summary-v1-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-party-list2024-full-roman-names-v1-lanyu2025-winner-notice-v1-nantou1994-shueili-gender-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1'));});
