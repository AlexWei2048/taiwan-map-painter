const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.env.ISLAND_2024_EAST_LOCAL||path.resolve(__dirname,'..'),local=!!process.env.ISLAND_2024_EAST_LOCAL;
const C=require(path.join(root,local?'history-coverage-fixed.js':'history-coverage.js'));
const read=x=>JSON.parse(fs.readFileSync(path.join(root,x),'utf8'));
const snap=read(local?'history-legislative-2024.json':'assets/history-legislative-2024.json'),turnout=read(local?'history-legislative-turnout-2024.json':'assets/history-legislative-turnout-2024.json'),evidence=read(local?'coverage-evidence-v2.json':'reports/coverage-evidence-v2.json'),proof=read(local?'proof.json':'sources/history-expansion/research/2024-three-east-counties-legislative-four-ballots-source/evidence.json');
const metadata=require(path.join(root,local?'history-legislative-candidates.js':'assets/history-legislative-candidates.js'))['2024'].candidates;
for(const c of snap.candidacies)if(metadata[c.candidacy_id]) [c.gender,c.incumbent_at_election]=metadata[c.candidacy_id];
const counties=['宜兰县','花莲县','台东县'],report='sources/history-expansion/research/2024-three-east-counties-legislative-four-ballots-source/evidence.json';
const apply=(s=snap,e=evidence,t=turnout,p=proof,o='legislative')=>C.appendEast2024LegislativeSource(s,o,e,t,p),isNew=e=>e.entries.filter(x=>x.voteVerificationReport===report).map(x=>x.county).sort();
test('2024 east counties real production inputs, exactly three source upgrades and no other changes',()=>{
 const out=apply();A.deepEqual(isNew(out),[...counties].sort());
 const changed=out.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(evidence.entries[i])); A.equal(changed.length,3);
 for(const v of changed){const old=evidence.entries.find(x=>x.county===v.county&&x.office==='legislative'&&x.year===2024);A.equal(v.geographyVerified,old.geographyVerified);A.equal(v.boundaryVerified,old.boundaryVerified);}
 const a=C.analyze(snap,'legislative',undefined,{turnout,evidence:out});
 for(const k of counties){const c=a.counties.find(r=>r.county===k);A.equal(c.sourceState,'verified');A.equal(c.status,'core');A.equal(c.verificationSummary.conflicts,0);A.equal(c.verificationSummary.unread,0);A.equal(c.verificationSummary.passed,3);}
});
test('reject wrong proof, wrong office/year, altered vote/statistics/candidate and retain other east counties',()=>{
 for(const edit of [p=>p.officialArchive.rangeSha256='0'.repeat(64),p=>p.counties['宜兰县'].ballots.party.stations[0][3][0]++,p=>p.counties['花莲县'].candidates[0][7]=true,p=>p.nccu.candidateSha256='0'.repeat(64),p=>p.counties['台东县'].ballots.mountain.summaries[0][2][0]++]){let p=structuredClone(proof);edit(p);A.deepEqual(isNew(apply(snap,evidence,turnout,p)),[])}
 A.deepEqual(isNew(apply(snap,evidence,turnout,proof,'mayor')),[]);
 A.deepEqual(isNew(apply({...snap,year:2022})),[]);
 let s=structuredClone(snap);s.rows.find(r=>r.county==='宜兰县'&&r.electorate==='plains'&&r.level==='town').votes++;A.deepEqual(isNew(apply(s)),['台东县','花莲县'].sort());
 s=structuredClone(snap);const c=s.candidacies.find(r=>r.candidacy_id.includes('花莲县'));c.incumbent_at_election=!c.incumbent_at_election;A.deepEqual(isNew(apply(s)),['宜兰县','台东县'].sort());
 let t=structuredClone(turnout);t.ballots.mountain.county['台东县'][0]++;A.deepEqual(isNew(apply(snap,evidence,t)),['宜兰县','花莲县'].sort());
});

test('exact replay totals and actual public options loading',async()=>{
 let station=0,stationVotes=0,summary=0,summaryVotes=0,people=0;
 for(const q of Object.values(proof.counties)){people+=q.candidates.length;for(const b of Object.values(q.ballots)){station+=b.stations.length;summary+=b.summaries.length;stationVotes+=b.stations.reduce((s,r)=>s+r[3].length,0);summaryVotes+=b.summaries.reduce((s,r)=>s+r[1].length,0);}}
 A.deepEqual([station,stationVotes,station*4,summary,summaryVotes,summary*4,people],[4016,40490,16064,176,1776,704,16]);
 const calls=[];const o=await C.prepareOptions(snap,'legislative',{evidence,turnout,fetcher:async url=>{calls.push(url);return url===report?{ok:true,json:async()=>proof}:{ok:false}}});A.ok(calls.includes(report));A.deepEqual(isNew(o.evidence),[...counties].sort());
});

test('East source cache revision preserves existing source and Yonghe metadata independently',async()=>{
 const L=require(path.join(root,local?'history-loader.js':'history-loader.js')),tag='-east2024-legislative-source-v1-central2024-legislative-source-v1-western2024-legislative-source-v1-north2024-split-legislative-source-v1-nantou1990-winner-gender-summary-v1-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-mayor2018-twenty-two-source-v1-mayor2018-protected-wei-v1-nantou2022-tascukan-protected-glyph-v1-islandtownship2018-cec-source-v1-ruraltownship2018-cec-source-v1-westerntownship2018-cec-source-v1-chiayi-city2022-council-three-source-v1-mayor2014-four-county-source-v1-mayor2014-east-four-county-source-v1',seen=[],pre=[],crypto=require('node:crypto');
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{seen.push(n.src);n.onload()}}};
 const names=['history-coverage.js','history-local.js','history-2022.js','history-villages.js'];L.domScriptPreloader(doc)(names);for(const k of names)await L.domScriptLoader(doc)(k);
 A.deepEqual(seen,pre);A.equal(seen.filter(x=>x.includes(tag)).length,1);A.ok(seen[0].endsWith('-council2022-penghu-cec-source-v1'+tag));A.ok(seen.find(x=>x.startsWith('history-villages.js?')).endsWith('-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1-mc2005-township61-v1-fengshan2005-township74-v1-yunlin2005-township93-v1-nantou-hualien2005-township117-v1-taichung-pingtung2005-township178-v1-ris2026-official-village938-v1-ris2026-changhua-official-village1773-v1'));
 for(const p of ['index.html','map-v60.html']){const html=fs.readFileSync(path.join(root,p),'utf8');A.ok(html.includes('-council2022-penghu-cec-source-v1'+tag+'-party-list2024-full-roman-names-v1-lanyu2025-winner-notice-v1-nantou1994-shueili-gender-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1-mc2005-township61-v1-fengshan2005-township74-v1-yunlin2005-township93-v1-nantou-hualien2005-township117-v1-taichung-pingtung2005-township178-v1-ris2026-official-village938-v1-ris2026-changhua-official-village1773-v1"'));const bytes=fs.readFileSync(path.join(root,'history-loader.js'));const sha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');A.ok(html.includes('history-loader.js?v=loader-'+sha+'"'));}
 A.deepEqual(fs.readFileSync(path.join(root,'index.html')),fs.readFileSync(path.join(root,'map-v60.html')));
});
