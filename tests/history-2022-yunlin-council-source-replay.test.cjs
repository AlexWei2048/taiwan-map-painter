const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),OpenCC=require('../assets/opencc.js'),snapshot=require('../assets/history-2022.json'),base=require('../reports/coverage-evidence-v2.json'),proof=require('../sources/history-expansion/research/2022-yunlin-council-candidate-source-replay/evidence.json'),replay=require('../sources/history-expansion/research/2022-yunlin-council-candidate-source-replay/root-direct-crosscheck.json'),old=require('../reports/nccu-candidate-roster-verification-20261201.json');
const norm=OpenCC.Converter({from:'t',to:'cn'}),run=(p=proof,q=replay,s=snapshot,office='council',e=base)=>C.appendYunlin2022CandidateReplay(s,office,e,p,q);
const clone=x=>JSON.parse(JSON.stringify(x));
test('2022 Yunlin candidate records and township votes are exactly replayed without changing formal data or broad audit dimensions',()=>{
 const result=run(),checks=result.verifiedChecks.slice(base.verifiedChecks.length);
 assert.deepEqual(checks.map(c=>[c.kind,c.expected.length]),[['candidate_records',69],['town_candidate_votes',232]]);
 assert.equal(result.entries,base.entries);
 assert.deepEqual(result.verifiedChecks.slice(0,base.verifiedChecks.length),base.verifiedChecks);
 assert.equal(checks[0].expected.reduce((s,r)=>s+r[7],0),365299);
 assert.equal(checks[0].expected.filter(r=>r[6]).length,43);
 assert.deepEqual(checks[0].expected.find(r=>r[0]===proof.adjudication.candidateId),[proof.adjudication.candidateId,'丁庆锜','6','台湾君民党','男',false,false,563]);
 assert.equal(checks[1].expected.reduce((s,r)=>s+r[3],0),365299);
 assert.deepEqual(checks[1].expected.filter(r=>r[2]==='丁庆锜').map(r=>r[3]).sort((a,b)=>a-b),[55,156,175,177]);
 const historic=old.results.find(x=>x.year===2022&&x.office==='council'&&x.county==='云林县');
 assert.equal(historic.recordsMatch,false);
 assert.equal(historic.mismatches.length,1);
 assert.equal(historic.mismatches[0].expected[2],'皇君人民政党');
 assert.equal(historic.mismatches[0].actual[2],'台湾君民党');
 const before=C.analyze(snapshot,'council',norm,{evidence:base}),after=C.analyze(snapshot,'council',norm,{evidence:result}),b=before.counties.find(r=>r.county==='云林县'),a=after.counties.find(r=>r.county==='云林县');
 assert.deepEqual(a.verificationSummary,{passed:2,conflicts:0,unread:0,total:2});
 assert.deepEqual(a.evidenceDimensions,b.evidenceDimensions);
 assert.deepEqual(a.missingFields,b.missingFields);
 assert.deepEqual(a.geographyGaps,b.geographyGaps);
 assert.deepEqual(after.counties.filter(r=>r.county!=='云林县'),before.counties.filter(r=>r.county!=='云林县'));
 assert.deepEqual(run(proof,replay,snapshot,'council',result),result);
});
test('2022 Yunlin guard cannot consume absent or changed evidence and never accepts second discrepancy or altered original row',()=>{
 assert.equal(run(null),base);assert.equal(run(proof,null),base);assert.equal(run(proof,replay,snapshot,'mayor'),base);
 const invalid=(modifyP,modifyQ,modifyS)=>{const p=clone(proof),q=clone(replay),s=modifyS?clone(snapshot):snapshot;modifyP?.(p);modifyQ?.(q);modifyS?.(s);assert.equal(run(p,q,s),base);};
 invalid(p=>p.rows.pop());invalid(p=>p.rows[0].votes++);invalid(p=>p.rows[0].party='皇君人民政黨');invalid(p=>p.rows.find(r=>r.name==='丁慶錡').party='台灣君民黨');invalid(p=>p.adjudication.actualRecommendation='皇君人民政黨');invalid(null,q=>q.registration.rows[0].gender='男');invalid(null,q=>q.taiwanVotes.districtRows[0].votes++);invalid(null,q=>q.taiwanVotes.townRows[0].votes++);invalid(null,q=>q.taiwanVotes.sha256='0'.repeat(64));invalid(null,null,s=>s.candidacies.find(c=>c.candidacy_id===proof.adjudication.candidateId).party_name_official='皇君人民政黨');invalid(null,null,s=>s.rows.find(x=>x.county==='雲林縣'&&x.type==='council'&&x.level==='town').votes++);
});
test('prepareOptions uses both exact proof paths, preserving the incomplete source/geography/boundary status',async()=>{
 const consulted=[],fetcher=async(path)=>{consulted.push(path);return {ok:path===proof.directReplay.path||path.endsWith('/2022-yunlin-council-candidate-source-replay/evidence.json'),json:async()=>path===proof.directReplay.path?replay:proof};};
 const opts=await C.prepareOptions(snapshot,'council',{evidence:base,fetcher});assert.equal(opts.evidence.verifiedChecks.length,base.verifiedChecks.length+2);assert.ok(consulted.includes(proof.directReplay.path));
 const fallback=await C.prepareOptions(snapshot,'council',{evidence:base,fetcher:async path=>({ok:path!==proof.directReplay.path,json:async()=>proof})});assert.deepEqual(fallback.evidence,base);
});
