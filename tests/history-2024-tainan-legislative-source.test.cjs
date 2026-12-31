const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),C=require(path.join(root,'history-coverage.js')),read=x=>JSON.parse(fs.readFileSync(path.join(root,x),'utf8'));
const snap=read('assets/history-legislative-2024.json'),turnout=read('assets/history-legislative-turnout-2024.json'),evidence=read('reports/coverage-evidence-v2.json'),report='sources/history-expansion/research/2024-tainan-split-legislative-four-ballots-source/evidence.json',proof=read(report),metadata=require(path.join(root,'assets/history-legislative-candidates.js'))['2024'].candidates;
for(const c of snap.candidacies)if(metadata[c.candidacy_id]) [c.gender,c.incumbent_at_election]=metadata[c.candidacy_id];
const counties=['台南市'],apply=(s=snap,e=evidence,t=turnout,p=proof,o='legislative')=>C.appendTainan2024LegislativeSource(s,o,e,t,p),isNew=e=>e.entries.filter(x=>x.voteVerificationReport===report).map(x=>x.county).sort();
test('six independently keyed districts, one source upgrade, immutable formal vote and null district fields',()=>{
 const s=structuredClone(snap),e=structuredClone(evidence),t=structuredClone(turnout),out=apply(s,e,t);A.deepEqual(isNew(out),[...counties].sort());A.deepEqual(s,snap);A.deepEqual(e,evidence);A.deepEqual(t,turnout);
 const changed=out.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(evidence.entries[i]));A.equal(changed.length,1);
 for(const v of changed){const old=evidence.entries.find(x=>x.county===v.county&&x.office==='legislative'&&x.year===2024);A.equal(v.geographyVerified,old.geographyVerified);A.equal(v.boundaryVerified,old.boundaryVerified);}
 const a=C.analyze(snap,'legislative',undefined,{turnout,evidence:out});
 for(const k of counties){const c=a.counties.find(r=>r.county===k);A.equal(c.sourceState,'verified');A.equal(c.verificationSummary.conflicts,0);A.equal(c.verificationSummary.unread,0);A.equal(c.verificationSummary.passed,c.verificationSummary.total);}
});
test('reject tampered source archive, district proof, district mix, altered formal rows and turnout separately',()=>{
 for(const edit of [p=>p.officialArchive.rangeSha256='0'.repeat(64),p=>p.counties['台南市'].districts[0].summaries[0][2][0]++,p=>p.counties['台南市'].candidates[0][7]=!p.counties['台南市'].candidates[0][7],p=>p.nccu.profileSha256='0'.repeat(64),p=>p.counties['台南市'].ballots.mountain.stations[0][3][0]++,p=>p.counties['台南市'].districts[0].stations[0][0]='东区']){const p=structuredClone(proof);edit(p);A.deepEqual(isNew(apply(snap,evidence,turnout,p)),[])}
 A.deepEqual(isNew(apply(snap,evidence,turnout,proof,'mayor')),[]);A.deepEqual(isNew(apply({...snap,year:2022})),[]);
 let s=structuredClone(snap);s.rows.find(r=>r.county==='台南市'&&r.electorate==='regional'&&r.level==='town').district='台南市第99选区';A.deepEqual(isNew(apply(s)),[]);
 s=structuredClone(snap);s.contests.find(r=>r.county_name==='台南市'&&r.electorate==='regional').registered_voters=1;A.deepEqual(isNew(apply(s)),[]);
 let t=structuredClone(turnout);t.ballots.mountain.county['台南市'][0]++;A.deepEqual(isNew(apply(snap,evidence,t)),[]);
});
test('exact 1548 polling stations x four and six district/town scopes, actual prepareOptions requests source proof',async()=>{
 const districts=Object.values(proof.counties).flatMap(q=>q.districts),bs=districts.concat(Object.values(proof.counties).flatMap(q=>Object.entries(q.ballots).filter(([k])=>k!=='regional').map(([,v])=>v)));
 A.deepEqual([districts.length,bs.reduce((s,b)=>s+b.stations.length,0),bs.reduce((s,b)=>s+b.stations.reduce((n,r)=>n+r[3].length,0),0),bs.reduce((s,b)=>s+b.stations.length*4,0),bs.reduce((s,b)=>s+b.summaries.length,0),bs.reduce((s,b)=>s+b.summaries.reduce((n,r)=>n+r[1].length,0),0),bs.reduce((s,b)=>s+b.summaries.length*4,0),Object.values(proof.counties).reduce((n,q)=>n+q.candidates.length,0)],[6,6192,59292,24768,158,1490,632,19]);
 const calls=[];const o=await C.prepareOptions(snap,'legislative',{evidence,turnout,fetcher:async url=>{calls.push(url);return url===report?{ok:true,json:async()=>proof}:{ok:false}}});A.ok(calls.includes(report));A.deepEqual(isNew(o.evidence),[...counties].sort());
});

test('one split-town actual official parts are independent and aggregated to formal profile only without inferred distribution',()=>{
 const actual={};for(const [county,q] of Object.entries(proof.counties))for(const town of q.splitTowns){const parts=q.districts.flatMap(d=>d.summaries.filter(r=>r[0]===town).map(r=>[d.districtCode,r[2],d.stations.filter(s=>s[0]===town).length]));actual[county+'|'+town]=[parts,q.ballots.regional.townStats[town]];}
 A.deepEqual(actual,{'台南市|东区':[[['05',[40894,29279,24287,4992],37],['06',[106330,79445,77898,1547],93]],[147224,108724,102185,6539]]});
 const t=structuredClone(turnout);t.ballots.regional.town['台南市']['东区'][0]++;A.deepEqual(isNew(apply(snap,evidence,t)),[]);
});




test('Tainan source strictly revises coverage only while prior actual map and local revisions remain isolated',async()=>{
 const L=require(path.join(root,'history-loader.js')),tag='-tainan2024-split-legislative-source-v1',seen=[],pre=[],crypto=require('node:crypto');
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{seen.push(n.src);n.onload()}}},names=['history-coverage.js','history-local.js','history-village-core.js','history-villages.js','history-2022.js'];
 L.domScriptPreloader(doc)(names);for(const f of names)await L.domScriptLoader(doc)(f);
 A.deepEqual(seen,pre);A.equal(seen.filter(x=>x.includes(tag)).length,1);A.ok(seen[0].endsWith('-taoyuan2024-split-legislative-source-v1'+tag+'-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-mayor2018-twenty-two-source-v1-mayor2018-protected-wei-v1-nantou2022-tascukan-protected-glyph-v1-islandtownship2018-cec-source-v1-ruraltownship2018-cec-source-v1-westerntownship2018-cec-source-v1-chiayi-city2022-council-three-source-v1-mayor2014-four-county-source-v1-mayor2014-east-four-county-source-v1-mayor2014-north-five-county-source-v1-mayor2014-south-three-county-source-v1-mayor2014-metro-six-source-v1-islands2020-legislative-four-ballots-source-v1-provincial8994-original-legal-quota-v1'));
 A.ok(seen[1].endsWith('-penghu1994-registration-gender-v1-kinmen1998-township-source-v1-nantou1994-shueili-gender-v1'));
 for(const n of ['history-village-core.js','history-villages.js'])A.ok(seen.find(x=>x.startsWith(n+'?')).endsWith('-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1-mc2005-township61-v1-fengshan2005-township74-v1-yunlin2005-township93-v1-nantou-hualien2005-township117-v1-taichung-pingtung2005-township178-v1-tainan2005-township78-v1'+(n==='history-villages.js'?'-ris2026-official-village938-v1-ris2026-changhua-official-village1773-v1-ris2026-three-counties-official-village2484-v1-keelung2026-indigenous-official-village117-v1-taoyuan2005-mayor262-v1-ris2026-yunlin-official-village1161-v1':'-keelung2026-indigenous-official-village117-v1-taoyuan2005-mayor262-v1')));
 for(const f of ['index.html','map-v60.html']){const html=fs.readFileSync(path.join(root,f),'utf8');A.ok(html.includes('-taoyuan2024-split-legislative-source-v1'+tag+'-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-mayor2018-twenty-two-source-v1-mayor2018-protected-wei-v1-nantou2022-tascukan-protected-glyph-v1-islandtownship2018-cec-source-v1-ruraltownship2018-cec-source-v1-westerntownship2018-cec-source-v1-chiayi-city2022-council-three-source-v1-mayor2014-four-county-source-v1-mayor2014-east-four-county-source-v1-mayor2014-north-five-county-source-v1-mayor2014-south-three-county-source-v1-mayor2014-metro-six-source-v1-islands2020-legislative-four-ballots-source-v1-provincial8994-original-legal-quota-v1-party-list2024-full-roman-names-v1-lanyu2025-winner-notice-v1-nantou1994-shueili-gender-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1-mc2005-township61-v1-fengshan2005-township74-v1-yunlin2005-township93-v1-nantou-hualien2005-township117-v1-taichung-pingtung2005-township178-v1-tainan2005-township78-v1-ris2026-official-village938-v1-ris2026-changhua-official-village1773-v1-ris2026-three-counties-official-village2484-v1-keelung2026-indigenous-official-village117-v1-taoyuan2005-mayor262-v1-ris2026-yunlin-official-village1161-v1"'));const bytes=fs.readFileSync(path.join(root,'history-loader.js'));const sha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');A.ok(html.includes('history-loader.js?v=loader-'+sha+'"'));}
 A.deepEqual(fs.readFileSync(path.join(root,'index.html')),fs.readFileSync(path.join(root,'map-v60.html')));
});

test('actual full-audit OpenCC must preserve verified personal 魏耀乾 with documented normalization and reject raw identity tampering',()=>{
 const raw=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'}),names=require(path.join(root,'candidate-name-normalization.js'));
 const id='legislative:2024:regional:台南市:台南市第01选区:1:魏耀乾';
 const c=snap.candidacies.find(x=>x.candidacy_id===id),original=Object.values(proof.counties).flatMap(x=>x.candidates).find(x=>x[0]===id);
 A.deepEqual([c.candidate_name,c.ballot_number,c.votes],['魏耀乾','1',8978]);A.deepEqual(original.slice(1),['魏耀乾','魏耀乾','1','无党籍','無黨籍及未經政黨推薦','男',false,false,8978]);
 A.equal(raw(c.candidate_name),'魏耀干');A.equal(names.convert(c.candidate_name,raw),'魏耀乾');A.equal(names.correct(raw(c.candidate_name)),'魏耀乾');A.equal(names.convert('乾燥·多烈-尤干',raw),'干燥·多烈-尤干');
 const out=apply(),full=C.analyze(snap,'legislative',raw,{turnout,evidence:out}),checks=full.all.verificationChecks.filter(x=>x.report===report&&x.kind==='candidate_records');
 A.equal(checks.length,1);A.equal(checks[0].passed,true);A.deepEqual(checks[0].actual,checks[0].expected);A.equal(checks[0].actual.length,19);
 const wrong=structuredClone(snap);wrong.candidacies.find(x=>x.candidacy_id===id).candidate_name='魏耀干';
 const check=C.analyze(wrong,'legislative',raw,{turnout,evidence:out}).all.verificationChecks.find(x=>x.report===report&&x.kind==='candidate_records');
 A.equal(check.passed,false);A.equal(check.actual.find(x=>x[0]===id)[1],null);
 const unrelated=structuredClone(snap);unrelated.candidacies.find(x=>x.candidacy_id!==id&&x.contest_id.includes(':regional:台南市:')).candidate_name='错误人名';
 const check2=C.analyze(unrelated,'legislative',raw,{turnout,evidence:out}).all.verificationChecks.find(x=>x.report===report&&x.kind==='candidate_records');A.equal(check2.passed,false);
});
