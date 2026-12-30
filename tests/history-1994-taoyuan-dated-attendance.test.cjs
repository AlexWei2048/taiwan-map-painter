'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const data=require('../assets/history-local-1994-council.json');
const proof=require('../reports/research-handoffs/20261224-1994-taoyuan-late-term-attendance/proof.json');
test('1994 Taoyuan 12 positive incumbent fields from two dated attendance records; no negative inference',()=>{
 const rows=data.districts.filter(d=>d.county===proof.county);
 assert.equal(proof.fields.length,12);
 assert.equal(new Set(proof.fields.map(f=>f.district+':'+f.number)).size,12);
 for(const f of proof.fields){
  const d=rows.find(d=>d.number===f.district),c=d.candidates.find(c=>c[0]===f.number),s=d.incumbent_sources[String(f.number)];
  assert.deepEqual([c[1],c[2],c[3],c[5]],[f.name,f.votes,f.party,f.elected]);
  assert.equal(s.value,true);assert.equal(s.original_name,f.name);assert.equal(s.votes,f.votes);
  assert.equal(s.source_sha256,proof.source.originalScans[2].sha256);
  assert.equal(s.secondary_source_sha256,proof.source.originalScans[f.name==='張克安'?1:0].sha256);
  assert.match(s.limitation,/43天/);
 }
 const held=rows.find(d=>d.number===9).incumbent_sources['2'];assert.equal(held.original_name,'黃仁杞');assert.equal(held.value,null);
});

test('new 1994 source and loader are consistently versioned',async()=>{ const fs=require('node:fs'),read=p=>fs.readFileSync(p,'utf8'); const entrypoints=['index.html','map-v60.html'].map(f=>read(f).match(/data-history-loader-version-chain="[^"]+/)[0]);assert.equal(entrypoints[0],entrypoints[1]);assert.ok(entrypoints[0].endsWith('-yilan1998-incumbency-note-v1-hsinchu2026-township-original-source-v1-changhua2026-township-original-source-v1-pingtung2026-township-original-source-v1-hsinchu-city2012-north-group-v1-banqiao2005-council125-v1-changhua2026-complete-original-source-v1-lienchiang1998-council-township-source-v1-hc-tc-rolls89-v1-ruifang2005-mayor30-v1-sanchong2005-township118-v1-zhonghe2005-assembly89-v1-banqiao2005-mayor125-v1-ruifang2005-council30-v1-sanchong2005-assembly118-v1-banqiao2005-township125-v1-tainan2026-complete-original-source-v1-kinmen1998-township-source-v1-kaohsiung2026-complete-original-source-v1-taipei2026-complete-original-source-v1-taoyuan2026-complete-original-source-v1-newtaipei2026-complete-original-source-v1-taichung2026-complete-original-source-v1-hualien2026-mayor-certified-recount-v1-yunlin2026-mayor-recount-original-v1-islands2024-legislative-source-v1-three-cities2024-legislative-source-v1')); for(const f of ['index.html','map-v60.html'])assert.ok(read(f).includes('data-history-loader-version-chain="20261230-ph90roll-20261229-atlas-20261224-tooltip-pin1-miaoli2009-toufen-v1-guiren-v2-nantou-gender-v3-rural-v1-partial-town-v1-pr172-v2-longtan-v1-tainan-attend-v1-chiayi2006-hold-v1-hualien2009-groups-v1-pingtung2009-groups-v1-hsinchu-city2009-group-v1-changhua-gender-v1-pingtung2008-2012-groups-v1-chiayi-nomination-v1-indigenous2016-groups-v1')); assert.ok(read('history-local.js').includes('assets/history-local-1994-council.json?v=20261224-taoyuan1994-incumbency-v1')); const loader=require('../history-loader.js'); const actual=[],pre=[];const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}}; loader.domScriptPreloader(doc)(['history-local.js']); await loader.domScriptLoader(doc)('history-local.js'); assert.deepEqual(actual,['history-local.js?v=20261230-ph94roll-20261224-qigu1994-v1-guiren-v2-nantou-gender-v3-tainan-attend-v1-changhua-gender-v1-penghu1994-v1-hsinchu1994-township-v1-yilan1994-township-v1-pingtung1994-township-v1-tainan1994-township-v1-taichung1994-township-v1-chiayi1994-township-v1-taoyuan1994-township-v2-taitung1994-township-v1-yunlin1994-township-v1-dongyin1994-gender-v1-keelung1994-gender-v1-keelung1994-wu-baoyu-v1-jianshi1998-final-partial-v1-hsinchu1994-bridged-tenure6-v1-keelung1994-nonincumbent2-v1-yunlin1994-liao-career-v1-tainan1994-four-biographies-v1-dongshi-single-candidate-v1-quota-provenance-v8-keelung1994-li-cifu-gender-v1-penghu1994-registration-gender-v1-kinmen1998-township-source-v1']);assert.deepEqual(pre,actual); });
