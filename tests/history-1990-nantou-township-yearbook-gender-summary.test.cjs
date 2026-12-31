const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-coverage.js'),archive=require('../history-early-local-archive.js');
const p=require('../sources/history-expansion/research/1990-nantou-township-yearbook/evidence.json');
const fresh=()=>({office:'township',year:1990,counties:[{county:'南投县',status:'unknown'}],all:{contests:0,metrics:[],verificationReports:[],coverageNotes:[]}});
const copy=x=>structuredClone(x);
test('official yearbook has all 34 male counts, and only 13 identified names extend the visible summary',()=>{
 const out=C.appendNantou1990TownshipYearbook(fresh(),p),r=out.counties[0];
 a.deepEqual(r.nantou1990TownshipSummary.genderEvidence,{candidateCount:34,maleCount:34,femaleCount:0,namedWinnersWithGender:13,unidentifiedCandidates:21});
 a.equal(r.candidates,0);a.equal(r.rosterVerified,false);a.equal(r.rosterCountVerified,false);a.equal(r.status,'conflict');
 a.equal(r.centralEarlySections.length,1);const section=r.centralEarlySections[0];
 a.deepEqual(section.headers,['乡镇市','汇编所载当选人','当选人性别','参选人数','其中男','其中女','选举人数','投票人数','有效票','无效票']);
 a.equal(section.rows.length,13);a.equal(section.rows.reduce((n,x)=>n+x[4],0),34);
 a.deepEqual(section.rows.map(x=>x[2]),Array(13).fill('男'));a.deepEqual(section.rows.map(x=>x[5]),Array(13).fill(0));
 a.deepEqual(section.rows.find(x=>x[0]==='鹿谷鄉').slice(6),[14906,'待核','待核','待核']);
 a.equal(r.earlyAuditGaps.length,11);a.ok(r.earlyAuditGaps.some(x=>x.field==='gender'&&x.status==='missing'&&x.note.includes('21名未具名')));
 a.ok(r.earlyAuditGaps.some(x=>x.field==='candidate_results'));a.ok(r.earlyAuditGaps.some(x=>x.field==='source_conflict'));
 a.deepEqual(archive.records(out),[]); // no invented formal candidate or vote records
});
test('negative controls reject changed sex count, scope, winner or provenance',()=>{
 for(const mutate of [x=>x.candidateGenderEvidence.rows[0].maleCandidates--,x=>x.candidateGenderEvidence.rows[0].femaleCandidatesAsPrinted='1',x=>x.candidateGenderEvidence.rows[1].winnerReported='其他人',x=>x.candidateGenderEvidence.rows[2].locator.row++,x=>x.candidateGenderEvidence.sourceSha256='0'.repeat(64),x=>x.rows[0].genderSummary.winnerGender='女',x=>x.candidateGenderEvidence.totals.unidentifiedCandidates=0]){const bad=copy(p);mutate(bad);a.throws(()=>C.appendNantou1990TownshipYearbook(fresh(),bad),/证据不符/)}
});

test('narrow summary cache only revises coverage while all existing historical village revisions stay exact',async()=>{
 const L=require('../history-loader.js'),tag='-nantou1990-winner-gender-summary-v1',actual=[],pre=[],crypto=require('node:crypto');
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};const names=['history-coverage.js','history-local.js','history-2022.js','history-villages.js'];L.domScriptPreloader(doc)(names);for(const k of names)await L.domScriptLoader(doc)(k);
 a.deepEqual(actual,pre);a.equal(actual.filter(x=>x.includes(tag)).length,1);a.ok(actual[0].endsWith('-north2024-split-legislative-source-v1'+tag+'-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-mayor2018-twenty-two-source-v1-mayor2018-protected-wei-v1-nantou2022-tascukan-protected-glyph-v1'));a.ok(actual.find(x=>x.startsWith('history-villages.js?')).endsWith('-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1'));
 for(const f of ['index.html','map-v60.html']){const s=fs.readFileSync(f,'utf8');a.ok(s.includes('-north2024-split-legislative-source-v1'+tag+'-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-mayor2018-twenty-two-source-v1-mayor2018-protected-wei-v1-nantou2022-tascukan-protected-glyph-v1-party-list2024-full-roman-names-v1-lanyu2025-winner-notice-v1-nantou1994-shueili-gender-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1"'));const b=fs.readFileSync('history-loader.js');a.ok(s.includes('history-loader.js?v=loader-'+crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')+'"'));}
 a.deepEqual(fs.readFileSync('index.html'),fs.readFileSync('map-v60.html'));
});
