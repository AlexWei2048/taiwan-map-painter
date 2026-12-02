'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function harness(){
 const classes=()=>{const s=new Set();return {contains:k=>s.has(k),toggle(k,v){v?s.add(k):s.delete(k)}}};
 const node=()=>({attrs:new Map(),classList:classes(),setAttribute(k,v){this.attrs.set(k,v)},removeAttribute(k){this.attrs.delete(k)},toggleAttribute(k,v){v?this.attrs.set(k,''):this.attrs.delete(k)}});
 const body=node(),status={hidden:true,textContent:''},canvas=node(),map=node(),key=node(),results=node(),updates=[],county=node(),finder=node(),year=node(),office=node();
 Object.assign(canvas,{append(){},querySelector(){return null}});
 const source=fs.readFileSync('site-usability.js','utf8').split('/* Never present old results')[1];
 vm.runInNewContext('/* Never present old results'+source,{
  document:{body,querySelector:()=>null,querySelectorAll:s=>s.includes('historyCounty')?[finder]:[],createElement:()=>({...node(),append(){},contains:()=>false}),getElementById:id=>({historyLoadStatus:status,canvas,map,mapNumberKey:key,historyResultSection:results,historyCounty:county,historyYear:year,historyOffice:office}[id])},
  MutationObserver:class{constructor(fn){updates.push(fn)}observe(){}}
 });
 return {body,status,canvas,map,key,results,county,finder,year,office,sync:()=>updates.forEach(fn=>fn())};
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
