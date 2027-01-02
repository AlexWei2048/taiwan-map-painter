const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const p=path.resolve(__dirname,'..'),read=rel=>JSON.parse(fs.readFileSync(path.join(p,rel),'utf8'));
const proof=read('sources/history-expansion/research/1994-nantou-shueili-single-candidate-gender/evidence.json');
const gitBlob=o=>{const b=Buffer.from(JSON.stringify(o,null,2)+'\n');return crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')};
function mirror(records){const w=records.filter(r=>r.county==='南投縣').flatMap(r=>r.winners||[]).filter(w=>w.name==='沈吉田'&&w.town==='水里鄉');assert.equal(w.length,1);return w[0]}
function stripMirror(w){assert.equal(w.gender,'男');assert.equal(w.votes,10624);assert.equal(w.gender_source_sha256,proof.archive.sha256);w.gender=null;for(const k of ['gender_source_url','gender_source_locator','gender_method','gender_source_sha256','gender_source_report'])delete w[k]}
test('official candidate counts and identity uniquely establish the one gender field',()=>{
 assert.deepEqual(proof.archive.headers.row6_F_L.slice(1,4),['計\nTotal','男\nMale','女\nFemale']);
 assert.deepEqual(proof.archive.townHeader.values,['水里鄉','Shueili Township']);
 assert.deepEqual(proof.archive.row.values.slice(2,12),[83,1,29,17232,1,1,'-',11792,10624,1168]);
 assert.equal(proof.archive.row.values[13],'沈吉田');
 assert.equal(proof.archive.members.length,2);assert.equal(proof.adjudication.value,'男');
 assert.equal(proof.taskKey,'988952f0ce5f6ab1132415ea');
});
test('only the single formal gender and corresponding mirrors/evidence change',()=>{
 const a=read('assets/history-local-1994.json'),r=read('sources/history-1994-township.json');
 const c=a.candidacies.filter(x=>x.candidacy_id===proof.candidateId);assert.equal(c.length,1);
 assert.deepEqual([c[0].candidate_name,c[0].gender,c[0].party_name_official,c[0].votes,c[0].elected_official],proof.candidate);
 assert.equal(c[0].gender_source.source_sha256,proof.archive.sha256);assert.equal(c[0].gender_source.method,proof.adjudication.method);
 c[0].gender=null;delete c[0].gender_source;
 const rows=a.rows.filter(x=>x.type==='township'&&x.county==='南投县'&&x.town==='水里乡'&&x.name==='沈吉田');assert.equal(rows.length,1);assert.equal(rows[0].gender,'男');rows[0].gender=null;
 stripMirror(mirror(a.partialTownshipReturns));assert.equal(gitBlob(a),proof.formalOriginal.blob);
 const d=r.counties.find(x=>x.county==='南投縣').districts.find(x=>x.town==='水里鄉');
 assert.deepEqual(d.candidates,[[1,'沈吉田','無黨籍','男',10624,true]]);
 assert.equal(d.gender_evidence.source_sha256,proof.archive.sha256);d.candidates[0][3]=null;delete d.gender_evidence;
 stripMirror(mirror(r.partial_counties));assert.equal(gitBlob(r),proof.formalOriginal.sourceBlob);
});
test('actual 1994 township loader reads the scoped version and formal candidate',async()=>{
 const runtime=require('../history-local.js'),a=read('assets/history-local-1994.json'),supp=read('assets/history-local-council-supplement.json'),requests=[];
 const shard=await runtime.load(1994,async(url,options)=>{requests.push([url,options]);return {ok:true,json:async()=>url.includes('council-supplement')?supp:a}});
 const c=shard.candidacies.find(x=>x.candidacy_id===proof.candidateId);
 assert.equal(c.gender,'男');assert.equal(c.votes,10624);assert.equal(c.elected_official,true);
 assert.equal(shard.rows.find(x=>x.type==='township'&&x.county==='南投县'&&x.town==='水里乡'&&x.name==='沈吉田').gender,'男');
 assert.ok(requests.some(([url,options])=>url.includes('history-local-1994.json')&&url.includes('nantou1994-shueili-gender-v1')&&options?.cache==='no-cache'));
});

test('only history-local cache revision receives the gender field tag and identical entrypoint chain',async()=>{
 const L=require('../history-loader.js'),tag='-nantou1994-shueili-gender-v1',actual=[],pre=[];
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(require('./helpers/history-coverage-cache-provenance.cjs').projectCoverageURL(n.href,require('node:path').resolve(__dirname,'..')))},body:{append:n=>{actual.push(require('./helpers/history-coverage-cache-provenance.cjs').projectCoverageURL(n.src,require('node:path').resolve(__dirname,'..')));n.onload()}}};
 const names=['history-local.js','history-coverage.js','history-2022.js','history-villages.js'];L.domScriptPreloader(doc)(names);for(const k of names)await L.domScriptLoader(doc)(k);
 assert.deepEqual(actual,pre);assert.equal(actual.filter(x=>x.includes(tag)).length,1);assert.ok(actual[0].endsWith('-penghu1994-registration-gender-v1-kinmen1998-township-source-v1'+tag));
 for(const file of ['index.html','map-v60.html']){const html=fs.readFileSync(path.join(p,file),'utf8');assert.ok(html.includes('-western2024-legislative-source-v1-north2024-split-legislative-source-v1-nantou1990-winner-gender-summary-v1-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-mayor2018-twenty-two-source-v1-mayor2018-protected-wei-v1-nantou2022-tascukan-protected-glyph-v1-islandtownship2018-cec-source-v1-ruraltownship2018-cec-source-v1-westerntownship2018-cec-source-v1-chiayi-city2022-council-three-source-v1-mayor2014-four-county-source-v1-mayor2014-east-four-county-source-v1-mayor2014-north-five-county-source-v1-mayor2014-south-three-county-source-v1-mayor2014-metro-six-source-v1-islands2020-legislative-four-ballots-source-v1-provincial8994-original-legal-quota-v1-wulai2022-chief-original-source-v1-council2014-lienchiang-original-source-v1-council2014-kinmen-penghu-original-source-v1-council2022-hsinchu-city-original-source-v1-council2022-keelung-city-original-source-v1-council2022-chiayi-county-original-source-v1-council2022-yilan-county-original-source-v1-council2022-taitung-county-original-source-v1-council2022-hualien-county-original-source-v1-council2022-nantou-county-original-source-v1-chiayi-city2020-four-ballots-source-v1-taitung-county2020-four-ballots-source-v1-hualien-county2020-four-ballots-source-v1-yilan-county2020-four-ballots-source-v1-hsinchu-city2020-four-ballots-source-v1-keelung-city2020-four-ballots-source-v1-miaoli-county2020-four-ballots-source-v1-party-list2024-full-roman-names-v1-lanyu2025-winner-notice-v1'+tag+'-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1-mc2005-township61-v1-fengshan2005-township74-v1-yunlin2005-township93-v1-nantou-hualien2005-township117-v1-taichung-pingtung2005-township178-v1-tainan2005-township78-v1-ris2026-official-village938-v1-ris2026-changhua-official-village1773-v1-ris2026-three-counties-official-village2484-v1-keelung2026-indigenous-official-village117-v1-taoyuan2005-mayor262-v1-ris2026-yunlin-official-village1161-v1-ris2026-pingtung-official-village1326-v1-ris2026-taitung-official-village417-v1-fengshan2005-mayor-council148-v1-kaohsiung2005-township71-v1-ntp2026-ordinary-ris-code-v1-kaohsiung2005-exec71-v1-tn2026-indigenous-ris-code-v1-ris2026-taipei-official-village911-v1-ris2026-taoyuan-official-village1058-v1-ris2026-taichung-official-village1248-v1-keelung2005-stable59-v1-yunlin2005-mailiao11-v1-ris2026-yilan-official-village701-v1-ris2026-hualien-official-village534-v1-tainancity2005-stable85-v1-ris2026-kaohsiung-official-village1786-v1-ris2026-tainan-official-village1290-v1-hsinchu776-whole-groups3-v1-hsinchu777-five-scope-v1-taitungcity2005-stable46-v1-tainancounty2005-stable53-v1-hsinchueast2005-stable104-v1-daya2004to2005-stable12-v1-ris2026-kinmen-official-village111-v1-ris2026-lienchiang-official-village12-v1-ris2026-penghu-official-village285-v1-taoyuan2004to2005-stable515-v1-pt2026-indigenous-ris-code-v1-taipeicounty2004to2005-five125-v1-kaohsiungcounty2004to2005-stable145-v1-taoyuan2005-indigenous262-v1-changhua783-five-whole-scope-v1-changhua783-ten-whole-scope-v1-yilan807-three-whole-scope-v1-cy2026-mountain64-exact-v1-cy2026-mountain32-ris-code-v1-ch2026-indigenous-ris-code-v1-ntp2026-indigenous-ris-code-v1-kh2026-indigenous-ris-code-v1-20270102-council-eighteen-source-link-v1-20270102-changhua-parent-scope-v1-20270102-mc2005-mayor61-v1-mc2004-legislative61-v2-tc2026-indigenous-ris-code-v1-20270102-mc122-original-vote-links-v1-20270102-hsinchu2004-east44-v1-20270102-taitung2004-city46-v1-20270102-xinying2004-stable26-v1-20270102-legislative2004-116-original-vote-links-v1-20270102-ty2026-indigenous-ris-code-v1-20270102-keelung2004-stable59-v1-20270102-ntpc2026-partial-transfer-notice-v1-20270102-tn2004-stable78-v1-20270102-miaoli-indigenous424-ris-v1-20270102-yunlin-indigenous281-ris-v1-20270102-cy2026-mountain-zero9-ris-code-v1-20270102-hsinchu2026-linxia-original-name-v1"'));const bytes=fs.readFileSync(path.join(p,'history-loader.js'));const sha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');assert.ok(html.includes('history-loader.js?v=loader-'+sha+'"'));}
 assert.deepEqual(fs.readFileSync(path.join(p,'index.html')),fs.readFileSync(path.join(p,'map-v60.html')));
 assert.ok(!require('../history-local.js').trendSummarySourceVersion().includes(tag));
});
