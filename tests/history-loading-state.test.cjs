'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function harness(){
 const classes=()=>{const s=new Set();return {contains:k=>s.has(k),toggle(k,v){v?s.add(k):s.delete(k)}}};
 const node=()=>({attrs:new Map(),classList:classes(),setAttribute(k,v){this.attrs.set(k,v)},removeAttribute(k){this.attrs.delete(k)},hasAttribute(k){return this.attrs.has(k)},contains(n){return this===n},toggleAttribute(k,v){v?this.attrs.set(k,''):this.attrs.delete(k)}});
 const body=node(),status={hidden:true,textContent:''},canvas=node(),map=node(),key=node(),results=node(),updates=[],county=node(),finder=node(),year=node(),office=node(),town=node(),townFinder=node(),controls=node(),rail=node(),earlyMap=node(),earlyLegend=node(),jump=node();let townInserted=false,earlyInserted=false;
 Object.assign(canvas,{append(){},querySelector(){return null}});
 const source=fs.readFileSync('site-usability.js','utf8').split('/* Never present old results')[1];
 vm.runInNewContext('/* Never present old results'+source,{
  document:{body,querySelector:()=>null,querySelectorAll:s=>s.includes('historyCounty')?[finder]:s.includes('historyTownFocus')&&townInserted?[townFinder]:[],createElement:()=>({...node(),append(){},contains:()=>false}),getElementById:id=>({historyLoadStatus:status,canvas,map,mapNumberKey:key,historyResultSection:results,historyCounty:county,historyYear:year,historyOffice:office,historyControls:controls,mapDataRail:rail,mobileResultsJump:jump,earlyHistoryMap:earlyInserted?earlyMap:null,earlyHistoryLegend:earlyInserted?earlyLegend:null,historyTownFocus:townInserted?town:null}[id])},
  MutationObserver:class{constructor(fn){updates.push(fn)}observe(){}}
 });
 return {body,status,canvas,map,key,results,county,finder,year,office,town,townFinder,rail,earlyMap,earlyLegend,jump,insertEarly:()=>{earlyInserted=true;updates.forEach(fn=>fn())},insertTown:()=>{townInserted=true;updates.forEach(fn=>fn())},sync:()=>updates.forEach(fn=>fn())};
}
test('switching archives blocks stale map and index until the new result is ready',()=>{
 const h=harness();h.body.classList.toggle('history-mode',true);h.status.hidden=false;h.status.textContent='正在载入 1994 年地方选举结果…';h.sync();
 assert.equal(h.map.attrs.get('aria-busy'),'true');for(const e of [h.map,h.key,h.results]){assert.ok(e.attrs.has('inert'))}
 h.status.hidden=true;h.sync();assert.equal(h.map.attrs.get('aria-busy'),'false');for(const e of [h.map,h.key,h.results]){assert.ok(!e.attrs.has('inert'));}
});
test('archive failure keeps old results blocked; leaving history restores the editable map',()=>{
 const h=harness();h.body.classList.toggle('history-mode',true);h.status.hidden=false;h.status.textContent='1994 年地方选举结果载入失败：网络错误';h.sync();
 assert.equal(h.map.attrs.get('aria-busy'),'false');assert.ok(h.canvas.classList.contains('history-load-error'));assert.ok(h.map.attrs.has('inert'));
 h.body.classList.toggle('history-mode',false);h.sync();assert.ok(!h.canvas.classList.contains('history-loading'));assert.ok(!h.map.attrs.has('inert'));
});
test('dependent filters and their finder are blocked during load and failure, but office and year remain usable',()=>{
 const h=harness();h.body.classList.toggle('history-mode',true);h.status.hidden=false;
 for(const message of ['正在载入 1994 年结果…','1994 年结果载入失败：网络错误']){
  h.status.textContent=message;h.sync();
  for(const e of [h.county,h.finder])assert.ok(e.attrs.has('inert'));
  for(const e of [h.year,h.office])assert.ok(!e.attrs.has('inert'));
 }
 h.status.hidden=true;h.sync();for(const e of [h.county,h.finder])assert.ok(!e.attrs.has('inert'));
});

test('a township filter inserted during archive loading is blocked immediately and released after load',()=>{
 const h=harness();h.body.classList.toggle('history-mode',true);h.status.hidden=false;h.status.textContent='正在载入历史结果…';h.sync();
 h.insertTown();assert.ok(h.town.attrs.has('inert'));assert.ok(h.townFinder.attrs.has('inert'));
 h.status.hidden=true;h.sync();assert.ok(!h.town.attrs.has('inert'));assert.ok(!h.townFinder.attrs.has('inert'));
});

test('special election read failures and incompatible versions keep the entire archive locked',()=>{
 const h=harness();h.body.classList.toggle('history-mode',true);h.status.hidden=false;
 for(const message of ['1994年省议员结果读取失败：HTTP 503','1996年代表结果读取失败：网络错误','2005年名单票读取失败：网络错误','资料暂未载入：网络错误','历史数据版本不兼容，请切换年份或刷新网页。']){
  h.status.textContent=message;h.sync();assert.ok(h.canvas.classList.contains('history-load-error'));
  for(const e of [h.map,h.rail,h.results])assert.ok(e.hasAttribute('inert'));
  assert.equal(h.jump.disabled,true);
 }
 h.status.hidden=true;h.sync();assert.equal(h.rail.hasAttribute('inert'),false);assert.equal(h.jump.disabled,false);
});
test('early archive dynamic map and legend lock; preserve independently disabled controls',()=>{
 const h=harness();h.rail.setAttribute('inert','');h.jump.disabled=true;
 h.body.classList.toggle('early-history-mode',true);h.status.hidden=false;h.status.textContent='正在载入选举资料…';h.sync();
 h.insertEarly();assert.ok(h.earlyMap.hasAttribute('inert'));assert.ok(h.earlyLegend.hasAttribute('inert'));
 h.status.textContent='资料暂未载入：网络错误';h.sync();assert.ok(h.canvas.classList.contains('history-load-error'));
 h.body.classList.toggle('by-election-mode',true);h.sync();
 assert.equal(h.earlyMap.hasAttribute('inert'),false);assert.equal(h.earlyLegend.hasAttribute('inert'),false);
 assert.ok(h.rail.hasAttribute('inert'));assert.equal(h.jump.disabled,true);assert.ok(!h.canvas.classList.contains('history-loading'));
});
