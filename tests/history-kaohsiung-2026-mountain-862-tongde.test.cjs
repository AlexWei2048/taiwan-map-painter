'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-village-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const p='assets/village-elections/2026-council-mountain/64000.json',id="2026-11-28:council:64000:13:三民區:同德里",s=read(p),proof=read('reports/research-handoffs/20261228-kaohsiung-862-tongde/proof.json'),g=read(proof.geometry.path);
test('862 official D13 whole Tongde uses 1204, true zero 1205, never moves Ansheng 1211',()=>{
 assert.deepEqual(C.validate(s),[]);
 const u=s.units.find(u=>u.id===id);assert.deepEqual(u,proof.unit);
 assert.deepEqual(u.votes,[['council:64000:13:001',1],['council:64000:13:002',2]]);
 assert.deepEqual(u.stationIds,['1204','1205']);assert.equal(s.units.filter(x=>x.stationIds.some(z=>['1204','1205'].includes(z))).length,1);
 assert.equal(s.units.some(x=>x.stationIds.includes('1211')),false);
 assert.equal(u.boundaryStatus,'missing');assert.equal(u.comparability,'unverified');assert.equal(u.sourceCode,null);
 const r=C.result(u,s.candidates);assert.equal(r.rows[0].votes,2);
 const h=s.units.filter(x=>x.contestId==='council:64000:13'&&x.townOfficial==='三民區');
 const fields=proof.statisticsOrder, totals=xs=>fields.map(f=>xs.reduce((n,x)=>n+x.statistics[f],0));
 assert.equal(h.length,74);assert.deepEqual(totals(h),[766,399,386,13]);
 const a=read(proof.archive.path);assert.equal(a.units.length,294);assert.deepEqual(a.units.find(x=>x.originalMembers?.includes('同德里')&&x.townOfficial==='三民區'),proof.archive.row);
 const ids=new Set(h.flatMap(x=>x.stationIds)),rem=a.units.filter(x=>x.contestId==='council:64000:13'&&x.townOfficial==='三民區'&&!x.stationEvidence.every(e=>ids.has(e.station)));
 assert.equal(rem.length,7);assert.deepEqual(fields.map(f=>rem.reduce((n,x)=>n+x.statisticsAfter[f],0)),[17,11,11,0]);
 assert.deepEqual(totals(h).map((v,i)=>v+proof.unallocatedTownAfter.statistics[i]),proof.parentTotals.sanmin.statistics);
 const d=read('assets/village-elections/manifest.json').datasets.find(x=>x.id==='2026-council-mountain').counties.find(x=>x.code==='64000');assert.equal(d.units,788);assert.equal(d.villages,748);assert.equal(d.combined,40);
});
test('862 exact reference addition leaves 747 prior singles and 40 original whole groups, rejects tampering',()=>{
 const old={...s,units:s.units.filter(x=>x.id!==id),mountain862Reference:undefined};
 const a=C.shardReferenceMatches(old,g),b=C.shardReferenceMatches(s,g),c=C.shardCombinedReferences(old,g),d=C.shardCombinedReferences(s,g);
 assert.equal(a.size,747);assert.equal(b.size,748);assert.equal(b.get(id).id,'64000050052');assert.equal(b.get(id).canonicalSource,'nlsc-2026-11-26-unsimplified');assert.equal(c.size,40);assert.deepEqual(d,c);
 for(const [k,v] of a)assert.deepEqual(b.get(k),v);
 for(const edit of [x=>x.units.at(-1).votes[0][1]=2,x=>x.units.at(-1).stationIds.push('1211'),x=>x.mountain862Reference.electionDayLegalBoundary=true,x=>x.mountain862Reference.unitCodes[id][0]='64000050053']){
  const x=structuredClone(s);edit(x);assert.equal(C.shardReferenceMatches(x,g).size,747);assert.deepEqual(C.shardCombinedReferences(x,g),c);
 }
});
test('862 data and exact lazy cache are synchronized for both public entries',async()=>{
 const view=fs.readFileSync('history-villages.js','utf8');assert.match(view,/20261225-kaohsiung2026-mountain161-v1-20261228-kh862-tongde-v1/);assert.match(view,/788 个统计单元/);assert.match(view,/26 组原印统计/);
 for(const p of ['index.html','map-v60.html'])assert.match(fs.readFileSync(p,'utf8'),/data-history-loader-version-chain="[^"]+-kh862-tongde-v1-kaohsiung2026-indigenous-chief-source-v1-taoyuan2005-council195-v1-spectrum-detail2-jianshi1998-dialog-denominator-v1-mc2005-council61-v1-assembly96-nantou-wu-two-terms-v1-keelung1994-li-cifu-gender-v1-hsinchu2005-council22-v1-taitung2026-complete-original-source-v1-pttd2005-display68-v1-hsinchu-county2026-complete-original-source-v1-yunlin2026-complete-original-source-v1-pingtung2026-complete-original-source-v1-chiayi2009-county-glyph4-v1-chiayi2012-county-glyph4-v1-kinmen2026-township-original-source-v1-penghu2026-township-original-source-v1-chiayi2008-county-glyph4-v1-yilan2026-township-original-source-v1-chiayi0405-county-glyph4-v1-taitung2026-township-original-source-v1-yuanlin-dafeng-v1-mayor1989-eight-nominations-v1-hualien2026-township-original-source-v1-yuanlin2008-dafeng-v1-yilan-original-1989-98-v1-provincial-kh-hc89-v1-hl89-turnout90-v1-nantou2026-township-original-source-v1-yuanlin2009-dafeng-v1-chiayi2026-township-original-source-v1-miaoli2026-township-original-source-v1-miaoli2012-toufen-three-v1-penghu1994-registration-gender-v1-yilan1998-incumbency-note-v1-hsinchu2026-township-original-source-v1-changhua2026-township-original-source-v1-pingtung2026-township-original-source-v1-hsinchu-city2012-north-group-v1-banqiao2005-council125-v1-changhua2026-complete-original-source-v1-lienchiang1998-council-township-source-v1-hc-tc-rolls89-v1-ruifang2005-mayor30-v1-sanchong2005-township118-v1-zhonghe2005-assembly89-v1-banqiao2005-mayor125-v1-ruifang2005-council30-v1-sanchong2005-assembly118-v1-banqiao2005-township125-v1-banqiao2005-assembly125-v1-zhonghe2005-township89-v1-tainan2026-complete-original-source-v1-kinmen1998-township-source-v1-kaohsiung2026-complete-original-source-v1-taipei2026-complete-original-source-v1-taoyuan2026-complete-original-source-v1-newtaipei2026-complete-original-source-v1-taichung2026-complete-original-source-v1-hualien2026-mayor-certified-recount-v1-yunlin2026-mayor-recount-original-v1-islands2024-legislative-source-v1-three-cities2024-legislative-source-v1-mayor2022-county-cec-source-v1-council2022-three-cec-source-v1"/);
 const entries=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/data-history-loader-version-chain="([^"']+)/)[1]);assert.equal(entries[0],entries[1]);
 const L=require('../history-loader.js'), nodes=[],doc={querySelector(){return null},createElement(){return{dataset:{}}},head:{append(x){nodes.push(x);if(x.onload)x.onload()}},body:{append(x){nodes.push(x);if(x.onload)x.onload()}}};
 const paths=['history-village-core.js','history-villages.js'];L.domScriptPreloader(doc)(paths);await Promise.all(paths.map(x=>L.domScriptLoader(doc)(x)));
 for(let i=0;i<2;i++){assert.match(nodes[i].href,i===0?/-kh862-tongde-v1-taoyuan2005-council195-v1-mc2005-council61-v1-hsinchu2005-council22-v1-pttd2005-display68-v1-chiayi2009-county-glyph4-v1-chiayi2012-county-glyph4-v1-chiayi2008-county-glyph4-v1-chiayi0405-county-glyph4-v1-yuanlin-dafeng-v1-yuanlin2008-dafeng-v1-yuanlin2009-dafeng-v1-miaoli2012-toufen-three-v1-hsinchu-city2012-north-group-v1-banqiao2005-council125-v1-ruifang2005-mayor30-v1-sanchong2005-township118-v1-zhonghe2005-assembly89-v1-banqiao2005-mayor125-v1-ruifang2005-council30-v1-sanchong2005-assembly118-v1-banqiao2005-township125-v1-banqiao2005-assembly125-v1-zhonghe2005-township89-v1$/:/-kh862-tongde-v1-taoyuan2005-council195-v1-spectrum-detail2-mc2005-council61-v1-hsinchu2005-council22-v1-pttd2005-display68-v1-chiayi2009-county-glyph4-v1-chiayi2012-county-glyph4-v1-chiayi2008-county-glyph4-v1-chiayi0405-county-glyph4-v1-yuanlin-dafeng-v1-yuanlin2008-dafeng-v1-yuanlin2009-dafeng-v1-miaoli2012-toufen-three-v1-hsinchu-city2012-north-group-v1-banqiao2005-council125-v1-ruifang2005-mayor30-v1-sanchong2005-township118-v1-zhonghe2005-assembly89-v1-banqiao2005-mayor125-v1-ruifang2005-council30-v1-sanchong2005-assembly118-v1-banqiao2005-township125-v1-banqiao2005-assembly125-v1-zhonghe2005-township89-v1$/);assert.equal(nodes[i].href,nodes[i+2].src);}
});
