'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const blob=b=>crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
test('both public entrypoints load history-loader under a bounded content-addressed URL while preserving semantic revision evidence',()=>{
 const bytes=fs.readFileSync(path.join(root,'history-loader.js')),expected='history-loader.js?v=loader-'+blob(bytes),entries=['index.html','map-v60.html'].map(p=>{
   const html=read(p),tags=[...html.matchAll(/<script\b[^>]*\bsrc="history-loader\.js\?v=[^"]+"[^>]*>/g)];assert.equal(tags.length,1,p);
   const tag=tags[0][0],src=tag.match(/\bsrc="([^"]+)"/)[1],chain=tag.match(/\bdata-history-loader-version-chain="([^"]+)"/)[1];
   assert.equal(src,expected,p);assert(src.length<128,p);assert(chain.includes('-three-cities2024-legislative-source-v1'),p);
   // The legacy proof chain remains metadata, never a resource URL. Other entry resources must fit the same safe bound.
   for(const [,resource]of html.matchAll(/(?:^|\s)(?:src|href)="([^"]+)"/g))assert(resource.length<6000,p+': '+resource.slice(0,100));
   const coverageChain=tag.match(/\bdata-history-coverage-source-chain="([^"]+)"/)[1];
   assert.equal(coverageChain,'-nantou-county2020-four-ballots-source-v1-yunlin-county2020-four-ballots-source-v1-pingtung-county2020-four-ballots-source-v1-changhua-county2020-four-ballots-source-v1-chiayi-county2020-four-ballots-source-v1-hsinchu-county2020-four-ballots-source-v1',p);assert(read('history-loader.js').includes(coverageChain));
   return {src,chain,coverageChain};
 });
 assert.deepEqual(entries[0],entries[1]);
 // A single changed byte must require a different actual entry revision.
 assert.notEqual(blob(Buffer.concat([bytes,Buffer.from('\n')])),blob(bytes));
});
test('every lazy loader script resource stays below the proxy-safe bound and preload/load revisions agree',async()=>{
 const L=require('../history-loader.js'),source=read('history-loader.js'),keys=[...new Set([...source.matchAll(/['"]([A-Za-z0-9_-]+\.js)['"]/g)].map(x=>x[1]))],loaded=[],pre=[];assert(keys.length>20);
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{loaded.push(n.src);n.onload()}}};
 L.domScriptPreloader(doc)(keys);for(const k of keys)await L.domScriptLoader(doc)(k);
 assert.deepEqual(loaded,pre);for(const url of loaded){assert(url.length<6000,url.split('?')[0]+' exceeds safe request-target bound');}
 const coverage=fs.readFileSync(path.join(root,'history-coverage.js')),coverageURL='history-coverage.js?v=coverage-'+blob(coverage),actual=loaded.filter(url=>url.startsWith('history-coverage.js?'));
 assert.deepEqual(actual,[coverageURL]);assert(coverageURL.length<128);assert.notEqual(blob(Buffer.concat([coverage,Buffer.from('\n')])),blob(coverage));
});

test('public compatibility entry mirrors the complete current application document byte-for-byte',()=>{
 const primary=fs.readFileSync(path.join(root,'index.html')),legacy=fs.readFileSync(path.join(root,'map-v60.html'));
 assert.deepEqual(legacy,primary,'Synchronize map-v60.html to index.html; both public paths must use the same DOM and script contract without a redirect');
});
