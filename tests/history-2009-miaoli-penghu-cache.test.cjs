'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),loader=require('../history-loader.js');
test('2009 Miaoli, Penghu and Changhua reference updates use new shard revisions without invalidating unrelated historical sources',async()=>{
 const read=p=>fs.readFileSync(p,'utf8'),src=read('history-villages.js');
 for(const name of ['index.html','map-v60.html'])a.ok(read(name).includes('history-loader.js?v=20261224-miaoli2009-toufen-v1-guiren-v2-nantou-gender-v3-rural-v1-partial-town-v1-pr172-v2-longtan-v1-tainan-attend-v1-chiayi2006-hold-v1-hualien2009-groups-v1-pingtung2009-groups-v1-hsinchu-city2009-group-v1-changhua-gender-v1-pingtung2008-2012-groups-v1-chiayi-nomination-v1-indigenous2016-groups-v1'));
 for(const [p,key] of [['20261224-miaoli2009-zhunan-reference','20261224-miaoli2009-toufen-v1'],['20261224-miaoli2009-toufen-reference','20261224-miaoli2009-toufen-v1'],['20261224-penghu2009-magong-huxi-reference','20261224-penghu2009-magong-huxi-v1'],['20261224-changhua2009-yuanlin-reference','20261224-changhua2009-yuanlin-v1'],['20261224-taoyuan2009-rural-reference','20261224-taoyuan2009-rural-v1'],['20261224-taoyuan2009-longtan-reference','20261224-taoyuan2009-longtan-v1']]){
 const proof=JSON.parse(read('reports/research-handoffs/'+p+'/proof.json'));
 for(const f of Object.values(proof.files))a.ok(src.includes(f.path),f.path);
 a.ok(src.includes(".includes(entry.file)?'?v="+key+"'"));
 }
 a.ok(src.indexOf(".includes(entry.file)?'?v=20261224-miaoli2009-toufen-v1'")<src.indexOf(".includes(entry.file)?'?v=20261224-miaoli2009-zhunan-v1'"),'new Toufen shard key supersedes old Zhunan key for the same five shards');
 const actual=[],pre=[];const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};
 const files=['history-local.js','history-village-core.js','history-villages.js','history-coverage.js','history-candidate-archive.js','history-early-workspace.js','history-2022.js'];loader.domScriptPreloader(doc)(files);for(const f of files)await loader.domScriptLoader(doc)(f);
 const expected=files.map((f,i)=>f+'?v='+(i===0?'20261224-qigu1994-v1-guiren-v2-nantou-gender-v3-tainan-attend-v1-changhua-gender-v1-penghu1994-v1-hsinchu1994-township-v1-yilan1994-township-v1-pingtung1994-township-v1-tainan1994-township-v1-taichung1994-township-v1-chiayi1994-township-v1-taoyuan1994-township-v2-taitung1994-township-v1-yunlin1994-township-v1':i===6?'20261225-pingtung1994-derived-partial-v1':i===3?'20261224-taoyuan2009-longtan-v1-pr172-v2-chiayi-nomination-v1-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1':i>=4?'20261225-pr96-incumbent-recommendations-v1':'20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1'));a.deepEqual(actual,expected);a.deepEqual(pre,expected);
});
