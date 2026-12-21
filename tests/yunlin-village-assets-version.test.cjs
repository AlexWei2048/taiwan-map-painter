'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),loader=require('../history-loader.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('village preload and script execution both use the same released cache keys',async()=>{
 const v=read('index.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1];
 A.equal(v,'20261221-hsinchu-811-villages1');
 const files=['history-village-core.js','history-villages.js','history-coverage.js'];
 const actual=[],pre=[];
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};
 loader.domScriptPreloader(doc)(files);
 for(const f of files)await loader.domScriptLoader(doc)(f);
 const expected=files.map((f,i)=>f+'?v='+(i===2?'20261221-2020-local-originals':v));
 A.deepEqual(pre,expected);A.deepEqual(actual,expected);
});
