const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),C=require(path.join(root,'history-coverage.js')),read=x=>JSON.parse(fs.readFileSync(path.join(root,x),'utf8'));
const snap=read('assets/history-legislative-2024.json'),turnout=read('assets/history-legislative-turnout-2024.json'),evidence=read('reports/coverage-evidence-v2.json'),report='sources/history-expansion/research/2024-three-central-counties-legislative-four-ballots-source/evidence.json',proof=read(report),metadata=require(path.join(root,'assets/history-legislative-candidates.js'))['2024'].candidates;
for(const c of snap.candidacies)if(metadata[c.candidacy_id]) [c.gender,c.incumbent_at_election]=metadata[c.candidacy_id];
const counties=['苗栗县','南投县','嘉义县'],apply=(s=snap,e=evidence,t=turnout,p=proof,o='legislative')=>C.appendCentral2024LegislativeSource(s,o,e,t,p),isNew=e=>e.entries.filter(x=>x.voteVerificationReport===report).map(x=>x.county).sort();
test('six independently keyed districts, three source upgrades, immutable formal vote and null district fields',()=>{
 const s=structuredClone(snap),e=structuredClone(evidence),t=structuredClone(turnout),out=apply(s,e,t);A.deepEqual(isNew(out),[...counties].sort());A.deepEqual(s,snap);A.deepEqual(e,evidence);A.deepEqual(t,turnout);
 const changed=out.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(evidence.entries[i]));A.equal(changed.length,3);
 for(const v of changed){const old=evidence.entries.find(x=>x.county===v.county&&x.office==='legislative'&&x.year===2024);A.equal(v.geographyVerified,old.geographyVerified);A.equal(v.boundaryVerified,old.boundaryVerified);}
 const a=C.analyze(snap,'legislative',undefined,{turnout,evidence:out});
 for(const k of counties){const c=a.counties.find(r=>r.county===k);A.equal(c.sourceState,'verified');A.equal(c.verificationSummary.conflicts,0);A.equal(c.verificationSummary.unread,0);A.equal(c.verificationSummary.passed,c.verificationSummary.total);}
});
test('reject tampered source archive, district proof, district mix, altered formal rows and turnout separately',()=>{
 for(const edit of [p=>p.officialArchive.rangeSha256='0'.repeat(64),p=>p.counties['苗栗县'].districts[0].summaries[0][2][0]++,p=>p.counties['南投县'].candidates[0][7]=!p.counties['南投县'].candidates[0][7],p=>p.nccu.profileSha256='0'.repeat(64),p=>p.counties['嘉义县'].ballots.mountain.stations[0][3][0]++]){const p=structuredClone(proof);edit(p);A.deepEqual(isNew(apply(snap,evidence,turnout,p)),[])}
 A.deepEqual(isNew(apply(snap,evidence,turnout,proof,'mayor')),[]);A.deepEqual(isNew(apply({...snap,year:2022})),[]);
 let s=structuredClone(snap);s.rows.find(r=>r.county==='苗栗县'&&r.electorate==='regional'&&r.level==='town').district='苗栗县第99选区';A.deepEqual(isNew(apply(s)),['南投县','嘉义县'].sort());
 s=structuredClone(snap);s.contests.find(r=>r.county_name==='南投县'&&r.electorate==='regional').registered_voters=1;A.deepEqual(isNew(apply(s)),['苗栗县','嘉义县'].sort());
 let t=structuredClone(turnout);t.ballots.mountain.county['嘉义县'][0]++;A.deepEqual(isNew(apply(snap,evidence,t)),['苗栗县','南投县'].sort());
});
test('exact 1512 polling stations x four and six district/town scopes, actual prepareOptions requests source proof',async()=>{
 const districts=Object.values(proof.counties).flatMap(q=>q.districts),bs=districts.concat(Object.values(proof.counties).flatMap(q=>Object.entries(q.ballots).filter(([k])=>k!=='regional').map(([,v])=>v)));
 A.deepEqual([districts.length,bs.reduce((s,b)=>s+b.stations.length,0),bs.reduce((s,b)=>s+b.stations.reduce((n,r)=>n+r[3].length,0),0),bs.reduce((s,b)=>s+b.stations.length*4,0),bs.reduce((s,b)=>s+b.summaries.length,0),bs.reduce((s,b)=>s+b.summaries.reduce((n,r)=>n+r[1].length,0),0),bs.reduce((s,b)=>s+b.summaries.length*4,0),Object.values(proof.counties).reduce((n,q)=>n+q.candidates.length,0)],[6,6048,57748,24192,211,1992,844,19]);
 const calls=[];const o=await C.prepareOptions(snap,'legislative',{evidence,turnout,fetcher:async url=>{calls.push(url);return url===report?{ok:true,json:async()=>proof}:{ok:false}}});A.ok(calls.includes(report));A.deepEqual(isNew(o.evidence),[...counties].sort());
});

test('central source cache revision is scoped to coverage, preserves East and existing Yonghe global metadata',async()=>{
 const L=require(path.join(root,'history-loader.js')),tag='-central2024-legislative-source-v1-western2024-legislative-source-v1-north2024-split-legislative-source-v1-nantou1990-winner-gender-summary-v1-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1',seen=[],pre=[],crypto=require('node:crypto');
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{seen.push(n.src);n.onload()}}};
 const names=['history-coverage.js','history-local.js','history-2022.js','history-villages.js'];L.domScriptPreloader(doc)(names);for(const k of names)await L.domScriptLoader(doc)(k);
 A.deepEqual(seen,pre);A.equal(seen.filter(x=>x.includes(tag)).length,1);A.ok(seen[0].endsWith('-east2024-legislative-source-v1'+tag));A.ok(seen.find(x=>x.startsWith('history-villages.js?')).endsWith('-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1'));
 for(const p of ['index.html','map-v60.html']){const html=fs.readFileSync(path.join(root,p),'utf8');A.ok(html.includes('-east2024-legislative-source-v1'+tag+'-party-list2024-full-roman-names-v1-lanyu2025-winner-notice-v1-nantou1994-shueili-gender-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1"'));const bytes=fs.readFileSync(path.join(root,'history-loader.js'));const sha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');A.ok(html.includes('history-loader.js?v=loader-'+sha+'"'));}
 A.deepEqual(fs.readFileSync(path.join(root,'index.html')),fs.readFileSync(path.join(root,'map-v60.html')));
});
