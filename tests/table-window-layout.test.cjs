'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const h=fs.readFileSync('history-2022.js','utf8'),d=fs.readFileSync('prediction-dialog-interactions.js','utf8');
test('candidate group headers follow measured table heading height and release previous observers',()=>{
 const src=h.slice(h.indexOf(' let candidateHeaderObserver=null'),h.indexOf(' function createHistoryElement('));
 let callback,disconnects=0,observes=0,frame=0,next=0,writes=0;const queue=new Map();
 class RO{constructor(fn){callback=fn}observe(){observes++}disconnect(){disconnects++}}
 const raf=fn=>{queue.set(++next,fn);return next},cancel=id=>queue.delete(id),flush=()=>{for(const [id,fn] of [...queue]){queue.delete(id);fn()}};
 const sync=new Function('ResizeObserver','requestAnimationFrame','cancelAnimationFrame',src+';return syncCandidateHeaderHeight')(RO,raf,cancel);
 let height=34.4,props={};const table={isConnected:true,tHead:{getBoundingClientRect:()=>({height})},style:{setProperty:(k,v)=>{props[k]=v;writes++},getPropertyValue:k=>props[k]||''}};
 sync(table);assert.equal(props['--candidate-head-height'],'35px');
 height=61.2;callback();callback();assert.equal(queue.size,1);assert.equal(props['--candidate-head-height'],'35px');flush();assert.equal(props['--candidate-head-height'],'62px');
 callback();flush();assert.equal(writes,2,'unchanged height must not trigger another observer write');
 height=0;callback();flush();assert.equal(props['--candidate-head-height'],'62px');
 height=80;callback();sync(null);flush();assert.equal(writes,2);assert.equal(disconnects,1);assert.equal(observes,1);
});
test('minimizing a maximized dialog preserves both its maximized state and prior normal bounds',()=>{
 const f=d.slice(d.indexOf('  function restore(){'),d.indexOf('  maximize.onclick=full;'));
 const setup="let frame={x:50,y:60,w:500,h:400},minimized=false,maximized=false,restoreFrame=null,minFrame=null,minWasMaximized=false;const PADDING=12,viewport=()=>({w:1000,h:800}),initial=()=>({x:50,y:60,w:500,h:400}),paint=n=>{frame={...n}},syncControls=()=>{},minimize={focus(){}};";
 const win=new Function(setup+f+';return {full,restore,min:()=>minimize.onclick(),state:()=>({frame,maximized,minimized,restoreFrame})}')();
 win.full();win.min();win.restore();assert.equal(win.state().maximized,true);assert.equal(win.state().frame.w,976);assert.equal(win.state().restoreFrame.w,500);
 win.full();assert.equal(win.state().maximized,false);assert.equal(win.state().frame.w,500);
 win.min();win.restore();assert.equal(win.state().minimized,false);assert.equal(win.state().maximized,false);assert.equal(win.state().frame.w,500);
});
