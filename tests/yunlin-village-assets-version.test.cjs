'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),loader=require('../history-loader.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('village preload and script execution both use the same released cache keys',async()=>{
 const v=read('index.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1];
 // The page loader revision and independently cached village scripts need not share a stem.
 A.match(v??'',/^20\d{6}-[a-z0-9-]+$/);
 const files=['history-village-core.js','history-villages.js','history-coverage.js'];
 const actual=[],pre=[];
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};
 loader.domScriptPreloader(doc)(files);
 for(const f of files)await loader.domScriptLoader(doc)(f);
 const requiredVersions=['20261221-hsinchu-811-villages1','20261221-hsinchu-811-villages1','20261221-chiayi639-v1'];
 const expected=files.map((f,i)=>f+'?v='+requiredVersions[i]);
 A.deepEqual(pre,expected);A.deepEqual(actual,expected);
});
