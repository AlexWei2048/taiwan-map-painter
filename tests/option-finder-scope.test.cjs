'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('option-finder.js','utf8');
const snippet=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end));
const fake=(overrides={})=>({isConnected:true,disabled:false,matches:()=>false,closest:()=>null,getClientRects:()=>[{}],hasAttribute:()=>false,...overrides});
function model(){
 const events=[],dialog={close(){events.push('close')}};
 const Event=class{constructor(type,options){this.type=type;this.bubbles=options.bubbles}};
 return {events,...new Function('dialog','Event',snippet(' const usable=',' // Watch only')+snippet(' function available(',' function render()')+';return {usable,eligible,available,chooseOption}')(dialog,Event)};
}
test('option finder rejects hidden, inert, detached, disabled and fixed selections',()=>{
 const m=model();
 assert.equal(m.eligible(fake()),true);
 for(const x of [null,fake({isConnected:false}),fake({disabled:true}),fake({matches:()=>true}),fake({closest:()=>({})}),fake({getClientRects:()=>[]}),fake({hasAttribute:()=>true})])assert.equal(m.eligible(x),false);
});
test('option finder filters hidden groups and selects the actual option even with duplicate values',()=>{
 const m=model(),option=(x={})=>({value:'same',disabled:false,hidden:false,closest:()=>null,...x});
 const a=option(),b=option(),bad=option({closest:()=>({hidden:true})}),bad2=option({closest:()=>({disabled:true})}),bad3=option({hidden:true}),bad4=option({disabled:true});
 const s=fake({options:[a,b,bad,bad2,bad3,bad4],selectedIndex:0,dispatchEvent:e=>m.events.push(e.type)});
 assert.deepEqual(m.available(s),[a,b]);
 assert.equal(m.chooseOption(s,b),true);assert.equal(s.selectedIndex,1);assert.deepEqual(m.events,['close','change']);
 assert.equal(m.chooseOption(s,option()),false);assert.equal(m.chooseOption(s,bad),false);
 s.closest=()=>({});assert.equal(m.chooseOption(s,a),false);assert.equal(s.selectedIndex,1);assert.deepEqual(m.events,['close','change']);
});
