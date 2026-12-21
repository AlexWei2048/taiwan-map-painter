'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Yunlin village browsers request the corrected loader and map script versions',()=>{
 const tag=read('index.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1];
 assert.equal(tag,'20261221-yunlin-village-cache1');
 const loader=read('history-loader.js');
 for(const file of ['history-villages.js','history-village-core.js']){
  const tags=[...loader.slice(0,loader.indexOf(' const tagged=path=>')).matchAll(new RegExp("'"+file.replace('.','[.]')+"'\\s*:\\s*'([^']+)'",'g'))];
  assert.equal(tags.at(-1)?.[1],tag);
 }
});
