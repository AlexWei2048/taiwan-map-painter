'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('the latest history click wins after navigating away during loading',async()=>{
 const buttons=new Map();
 for(const id of ['categoryFuture','categoryHistory','futureModes','workspacePrediction','workspaceFree']){
  const listeners={},attrs={};
  buttons.set(id,{dataset:{},textContent:id,classList:{toggle(){}},
   setAttribute(name,value){attrs[name]=value},removeAttribute(name){delete attrs[name]},attrs,
   addEventListener(event,listener){listeners[event]=listener},click(){return listeners.click?.()}});
 }
 let release,opened=0;
 const loading=new Promise(resolve=>{release=resolve});
 const window={HistoryLoader:{load:()=>loading},addEventListener(){},dispatchEvent(){}};
 vm.runInNewContext(fs.readFileSync('workspace-categories.js','utf8'),{
  window,state:{workspaceMode:'free',fillMode:'manual'},Event:class Event{},toast(message){throw Error(message)},document:{getElementById:id=>buttons.get(id),querySelector:()=>null,documentElement:{classList:{contains:()=>false}},body:{classList:{contains:()=>false,toggle(){}}}}
 });
 const history=buttons.get('categoryHistory');
 const first=history.click();
 buttons.get('categoryFuture').click();
 const second=history.click();
 let requested=null;
 release({active(){return opened>0},async restoreRoute(route,isCurrent){assert.equal(isCurrent(),true);requested=route;opened++},routeReady(route){return requested===route}});
 await Promise.all([first,second]);
 assert.equal(opened,1);
 assert.equal(requested.office,'mayor');assert.equal(requested.year,2026);assert.equal(requested.county,'');assert.equal(requested.level,'county');assert.equal(requested.metric,'party');assert.equal(requested.view,'map');
 assert.equal(history.attrs['aria-selected'],'true');
 assert.equal(history.attrs['aria-busy'],undefined);
});

test('history loader loads public history assets once in dependency order and activates the view',async()=>{
 const calls=[];
 let activations=0;
 const {createHistoryLoader,HISTORY_STYLES,HISTORY_SCRIPTS}=require('../history-loader.js');
 const loader=createHistoryLoader({
  preloadScripts:paths=>calls.push(['preload',...paths]),
  loadStyle:async href=>calls.push(['style',href]),
  loadScript:async src=>calls.push(['script',src]),
  getView:()=>({activate(){activations++}})
 });
 await Promise.all([loader.activate(),loader.activate()]);
 assert.deepEqual(calls,[
  ['preload',...HISTORY_SCRIPTS],
  ...HISTORY_STYLES.map(value=>['style',value]),
  ...HISTORY_SCRIPTS.map(value=>['script',value])
 ]);
 assert.equal(activations,2);
 assert.ok(HISTORY_SCRIPTS.indexOf('assets/party-logos-archive.js')<HISTORY_SCRIPTS.indexOf('history-2022.js'));
});

test('history loader resets after a failed load so the visitor can retry',async()=>{
 const {createHistoryLoader}=require('../history-loader.js');
 let attempts=0,activations=0;
 const loader=createHistoryLoader({
  loadStyle:async()=>{},
  loadScript:async()=>{if(++attempts===1)throw Error('network')},
  getView:()=>({activate(){activations++}})
 });
 await assert.rejects(loader.activate(),/network/);
 await loader.activate();
 assert.equal(activations,1);
 assert.ok(attempts>1);
});

test('initial document defers history-only resources until the history tab is opened',()=>{
 for(const path of ['index.html','map-v60.html']){
 const html=fs.readFileSync(path,'utf8');
 assert.match(html,/src="history-loader\.js\?v=/);
 assert.match(html,/id="categoryFuture"[^>]*>岛屿画布/);
 assert.match(html,/id="categoryHistory"[^>]*>岛屿图鉴/);
 assert.match(html,/id="workspacePrediction"[^>]*>未来预测/);
 assert.match(html,/rel="preload" as="fetch" href="assets\/map-base\.json/);
 assert.ok([...html.matchAll(/<script\b[^>]*\ssrc="[^"]+"[^>]*>/g)].every(([tag])=>/\bdefer\b/.test(tag)));
 assert.match(html,/<script type="application\/json" id="candidateDataAsset" data-src="assets\/election-2026\.js\?v=/);
 assert.doesNotMatch(html,/<script\b[^>]*\ssrc="assets\/election-2026\.js/);
 assert.doesNotMatch(html,/<script[^>]+src="(?:history-(?:workspace|core|presidential|legislative|local|2022)|assets\/party-logos-archive)\.js/);
 assert.doesNotMatch(html,/<link[^>]+href="history-legislative\.css/);
 assert.doesNotMatch(html,/src="history-access\.js/);
 }
});

test('trend assets are loaded only on demand, once, in dependency order',async()=>{
 const {createHistoryLoader,HISTORY_SCRIPTS,TREND_SCRIPTS}=require('../history-loader.js');
 const calls=[];const loader=createHistoryLoader({loadStyle:async()=>{},loadScript:async path=>calls.push(path),getView:()=>({activate(){}})});
 await loader.load();assert.deepEqual(calls,HISTORY_SCRIPTS);
 assert.ok(!calls.some(path=>TREND_SCRIPTS.includes(path)));
 await Promise.all([loader.loadTrends(),loader.loadTrends()]);
 assert.deepEqual(calls,[...HISTORY_SCRIPTS,...TREND_SCRIPTS]);
});
test('failed trend module can be retried without reloading the archive',async()=>{
 const {createHistoryLoader,TREND_SCRIPTS,HISTORY_SCRIPTS}=require('../history-loader.js');
 const calls=[];let fail=true;const loader=createHistoryLoader({loadStyle:async()=>{},loadScript:async path=>{calls.push(path);if(path===TREND_SCRIPTS[0]&&fail){fail=false;throw Error('network')}},getView:()=>({activate(){}})});
 await assert.rejects(loader.loadTrends(),/network/);
 await loader.loadTrends();assert.deepEqual(calls,[...HISTORY_SCRIPTS,TREND_SCRIPTS[0],...TREND_SCRIPTS]);
});

test('legislative candidate metadata is isolated from ordinary history and trends',async()=>{
 const {createHistoryLoader,HISTORY_SCRIPTS,TREND_SCRIPTS,LEGISLATIVE_CANDIDATES}=require('../history-loader.js');
 const calls=[];let data=null,release;
 const gate=new Promise(resolve=>{release=resolve});
 const loader=createHistoryLoader({loadStyle:async()=>{},loadScript:async path=>{
  calls.push(path);if(path===LEGISLATIVE_CANDIDATES){await gate;data={2024:{candidates:{}}}}
 },getView:()=>({activate(){}}),getCandidates:()=>data});
 await loader.loadTrends();
 assert.deepEqual(calls,[...HISTORY_SCRIPTS,...TREND_SCRIPTS]);
 assert.ok(!calls.includes(LEGISLATIVE_CANDIDATES));
 const first=loader.loadLegislativeCandidates(),second=loader.loadLegislativeCandidates();
 assert.equal(first,second);release();
 assert.equal(await first,data);assert.equal(await second,data);
 assert.equal(await loader.loadLegislativeCandidates(),data);
 assert.equal(calls.filter(path=>path===LEGISLATIVE_CANDIDATES).length,1);
});
test('legislative candidate metadata can retry after a download failure',async()=>{
 const {createHistoryLoader,LEGISLATIVE_CANDIDATES}=require('../history-loader.js');
 let attempts=0,data=null;
 const loader=createHistoryLoader({loadStyle:async()=>{},loadScript:async path=>{
  assert.equal(path,LEGISLATIVE_CANDIDATES);if(++attempts===1)throw Error('network');data={2024:{}};
 },getView:()=>({activate(){}}),getCandidates:()=>data});
 await assert.rejects(loader.loadLegislativeCandidates(),/network/);
 assert.equal(await loader.loadLegislativeCandidates(),data);
 assert.equal(attempts,2);
});

test('by-election data starts before core finishes and concurrent visitors share one request',async()=>{const {createHistoryLoader}=require('../history-loader.js');let ready=false,requests=0,early=false;const data={contests:[]};const loader=createHistoryLoader({loadStyle:async()=>{},loadScript:async p=>{if(p==='history-by-election-core.js'){await Promise.resolve();ready=true}},getView:()=>({activate(){}}),getByElectionCore:()=>({completeness(){},activeManifest:m=>m,validate:()=>[]}),fetchByElection:async()=>{requests++;early=!ready;return {ok:true,json:async()=>data}}});await Promise.all([loader.loadByElections(),loader.loadByElectionData(),loader.loadByElectionData()]);assert.equal(requests,1);assert.equal(early,true);});

test('by-election retry requests a fresh response and validates again after failure',async()=>{const {createHistoryLoader}=require('../history-loader.js');let requests=0;const modes=[];const loader=createHistoryLoader({loadStyle:async()=>{},loadScript:async()=>{},getView:()=>({activate(){}}),getByElectionCore:()=>({completeness(){},activeManifest:m=>m,validate:m=>m.bad?['invalid fixture']:[]}),fetchByElection:async(url,options)=>{modes.push(options.cache);return {ok:true,json:async()=>({bad:++requests===1})}}});await assert.rejects(loader.loadByElectionData(),/invalid fixture/);assert.deepEqual(await loader.loadByElectionData({refresh:true}),{bad:false});assert.deepEqual(modes,['no-cache','reload']);});
