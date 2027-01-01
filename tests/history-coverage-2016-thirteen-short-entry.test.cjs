'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const blob=b=>crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const groups=['islands','east-chiayi','north-three','hsinchu-county','nantou-county','miaoli-county','yunlin-county'];
const chain=groups.map(g=>'-legislative2016-'+g+'-four-ballots-source-v1').join('');
test('semantic coverage metadata for the six preceding 2020 sources and seven new 2016 source groups is retained separately on both entries',()=>{
 const source=read('history-loader.js'),expected='history-loader.js?v=loader-'+blob(Buffer.from(source));
 const oldChain='-nantou-county2020-four-ballots-source-v1-yunlin-county2020-four-ballots-source-v1-pingtung-county2020-four-ballots-source-v1-changhua-county2020-four-ballots-source-v1-chiayi-county2020-four-ballots-source-v1-hsinchu-county2020-four-ballots-source-v1';
 assert.equal(source.split(chain).length,2);assert.equal(source.split(oldChain).length,2);
 for(const f of ['index.html','map-v60.html']){const html=read(f);const tag=[...html.matchAll(/<script\b[^>]*\bsrc="history-loader\.js\?v=[^"]+"[^>]*>/g)];assert.equal(tag.length,1);assert(tag[0][0].includes('src="'+expected+'"'));assert(tag[0][0].includes('data-history-coverage-2016-source-chain="'+chain+'"'));assert(tag[0][0].includes('data-history-coverage-source-chain="'+oldChain+'"'));assert.equal(tag[0][0].match(/data-history-loader-version-chain="([^"]+)"/)[1].includes('-three-cities2024-legislative-source-v1'),true);}
});
test('full expanded actual content pin stays short and same for preload and subsequent script execution',async()=>{
 const L=require('../history-loader.js'),b=fs.readFileSync(path.join(root,'history-coverage.js')),expected='history-coverage.js?v=coverage-'+blob(b),loaded=[],pre=[];
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{loaded.push(n.src);n.onload()}}};
 L.domScriptPreloader(doc)(['history-coverage.js']);await L.domScriptLoader(doc)('history-coverage.js');
 assert.deepEqual(loaded,[expected]);assert.deepEqual(pre,[expected]);assert(expected.length<128);
 assert.notEqual(blob(b),blob(Buffer.concat([b,Buffer.from('x')])));
});
