'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('export-ui.js','utf8');
test('preview identity, scope and settings must remain current before download',()=>{
 const key=s.slice(s.indexOf(' function context(){'),s.indexOf(' function release()'));
 const h=new Function('exportContextKey','let state={exportSettings:{note:"初始"}},prepared=null;const dialog={open:true};'+key+';return {make:()=>prepared={state,context:context()},valid:isCurrentPreview,change:()=>state.exportSettings.note="修改",replace:()=>state={exportSettings:{note:"修改"}},close:()=>dialog.open=false,open:()=>dialog.open=true,clear:()=>prepared=null}')(()=> 'scope');
 let p=h.make();assert.equal(h.valid(p),true);
 h.change();assert.equal(h.valid(p),false);p=h.make();h.replace();assert.equal(h.valid(p),false);
 p=h.make();h.close();assert.equal(h.valid(p),false);h.open();h.clear();assert.equal(h.valid(p),false);
});
test('annotation edits invalidate downloads and debounce refresh until input stops',()=>{
 const input=s.slice(s.indexOf(" $('previewNote').oninput="),s.indexOf(' previewButton.onclick='));
 const f=new Function('let dirty=false,revision=0,prepared={},noteTimer=0,queued=new Map(),next=0,refreshes=0,disabled=false;const retry={hidden:false},status={},dialog={open:true},el={},$=()=>el,setReady=()=>disabled=true,clearNoteTimer=()=>{queued.delete(noteTimer);noteTimer=0},setTimeout=(fn,ms)=>{queued.set(++next,{fn,ms});return next},preview=()=>refreshes++;'+input+';return{input:()=>el.oninput(),flush:()=>{for(const {fn}of queued.values())fn();queued.clear()},state:()=>({dirty,revision,prepared,disabled,queued:queued.size,refreshes,delay:[...queued.values()][0]?.ms}),close:()=>{dialog.open=false;clearNoteTimer()}}')();
 f.input();f.input();const v=f.state();assert.ok(v.dirty&&v.revision===2&&v.prepared===null&&v.disabled);
 assert.equal(v.queued,1);assert.equal(v.delay,650);f.flush();assert.equal(f.state().refreshes,1);
 f.input();f.close();f.flush();assert.equal(f.state().refreshes,1);
});

test('Village preview invalidates after a village filter change even when the parent scope is unchanged',()=>{
 const key=s.slice(s.indexOf(' function context(){'),s.indexOf(' function release()'));
 let town='first';const scope={History2022View:{villageActive:()=>true,routeSelection:()=>({villageTown:town})}};
 const h=new Function('exportContextKey','globalThis','let state={exportSettings:{}},prepared=null;const dialog={open:true};'+key+';return {make:()=>prepared={state,context:context()},valid:isCurrentPreview}')(()=> 'same-parent',scope);
 const p=h.make();assert.equal(h.valid(p),true);town='second';assert.equal(h.valid(p),false);
});
