'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('accepted village map release advances both client script versions with the loader',()=>{
 const tag=read('index.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1],loader=read('history-loader.js');
 A.equal(tag,'20261221-hsinchu-811-villages1');
 for(const file of ['history-villages.js','history-village-core.js']){
  const matches=[...loader.slice(0,loader.indexOf(' const tagged=path=>')).matchAll(new RegExp("'"+file.replace('.','[.]')+"'\\s*:\\s*'([^']+)'",'g'))];
  A.equal(matches.at(-1)?.[1],tag);
 }
});
