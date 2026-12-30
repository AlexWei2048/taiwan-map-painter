'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const config=read('guestbook-config.js'),script=read('guestbook.js'),index=read('index.html'),legacy=read('map-v60.html');
const runConfig=()=>{const window={};vm.runInNewContext(config,{window});return window.GUESTBOOK_CONFIG;};
const routes=['','?guestbook-preview','?guestbook-preview=1','?guestbook-admin=1','?guestbook=00000000-0000-4000-8000-000000000001','?guestbook-preview=1&guestbook-admin=1','?guestbook-preview=1&guestbook=00000000-0000-4000-8000-000000000001'];
function run(address,cfg=runConfig()){
 const calls={dom:0,storage:0,network:0,timer:0},stop=Error('initialization sentinel');
 const block=k=>()=>{calls[k]++;throw stop;},loc=new URL(address),context={window:cfg===null?{}:{GUESTBOOK_CONFIG:cfg},location:loc,URL,URLSearchParams,fetch:block('network'),setTimeout:block('timer'),setInterval:block('timer')};
 context.document={getElementById:block('dom')};
 context.localStorage={getItem:block('storage'),setItem:block('storage'),removeItem:block('storage')};
 let error=null;try{vm.runInNewContext(script,context)}catch(e){error=e}return {calls,error,stop};
}
test('temporary disable keeps the site and existing guestbook URLs inactive before touching DOM, storage or network',()=>{
 const cfg=runConfig();assert.equal(cfg.enabled,false);assert.equal(new URL(cfg.url).protocol,'https:');assert.equal(Object.isFrozen(cfg),true);
 for(const origin of ['https://alexwei2048.github.io/taiwan-map-painter/','https://alexwei2048.github.io/taiwan-map-painter/map-v60.html','https://guestbook-fixture.invalid/','https://localhost.example.invalid/','https://127.0.0.1.example.invalid/','file:///tmp/index.html'])for(const q of routes){
  const out=run(origin+q);assert.equal(out.error,null,origin+q);assert.deepEqual(out.calls,{dom:0,storage:0,network:0,timer:0},origin+q);
 }
 for(const q of routes){const out=run('https://alexwei2048.github.io/taiwan-map-painter/'+q,null);assert.equal(out.error,null);assert.deepEqual(out.calls,{dom:0,storage:0,network:0,timer:0});}
 assert.match(index,/<button[^>]*id="guestbookOpen"[^>]*\bhidden\b[^>]*>留言板<\/button>/);assert.match(read('guestbook.css'),/#guestbookOpen\[hidden\][^{}]*\{display:none!important\}/);
 assert.ok(index.includes('guestbook-config.js?v=20261229-temporary-hide-v1'));assert.ok(index.includes('guestbook.js?v=20261229-temporary-hide-v1'));assert.ok(index.indexOf('guestbook-config.js?v=20261229-temporary-hide-v1')<index.indexOf('guestbook.js?v=20261229-temporary-hide-v1'));assert.equal(legacy,index,'public compatibility entry uses the same disabled guestbook and app contract');
 for(const p of ['history-discovery.js','option-finder.js','site-routing.js','site-usability.js','workspace-categories.js','app.js'])assert.doesNotMatch(read(p),/guestbookOpen|guestbook-preview|留言板/);
});
test('loopback-only explicit preview and enabled fixture retain their existing entry; disabled RPCs remain fail-closed',()=>{
 for(const base of ['http://localhost:8765/','http://127.0.0.1:8765/','http://[::1]:8765/']){
  for(const q of ['', '?guestbook-admin=1','?guestbook=00000000-0000-4000-8000-000000000001']){const out=run(base+q);assert.equal(out.error,null);assert.deepEqual(out.calls,{dom:0,storage:0,network:0,timer:0});}
  const out=run(base+'?guestbook-preview');assert.equal(out.error,out.stop);assert.deepEqual(out.calls,{dom:1,storage:0,network:0,timer:0});
 }
 const enabled=run('https://guestbook-fixture.invalid/',{enabled:true,url:'https://guestbook-test.invalid'});assert.equal(enabled.error,enabled.stop);assert.deepEqual(enabled.calls,{dom:1,storage:0,network:0,timer:0});
 const request=script.slice(script.indexOf('async function request(path,data)'),script.indexOf('\nconst rpc='));
 assert.ok(request.startsWith("async function request(path,data){if(!online)throw Error("));
 const blocked=new Function('online','fetch',request+';return request;')(false,()=>assert.fail('network called while disabled'));
 return assert.rejects(blocked('/health'),/留言服务尚未开通/);
});
