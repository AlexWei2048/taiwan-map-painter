'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
const z=source.slice(source.indexOf('function zoomedView('),source.indexOf('function zoom(factor'));
const run=vm.runInNewContext(z+';zoomedView');
const base={x:0,y:0,w:1200,h:900},anchor=[.25,.7];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
test('map zoom preserves anchor and clamps to exact limits',()=>{
 const n=run(base,base,.5,anchor);near(n.x+n.w*.25,300);near(n.y+n.h*.7,630);
 const min=run(base,base,.001,anchor);assert.equal(min.w,75);assert.equal(run(min,base,.5,anchor),null);
 assert.equal(run(base,base,100,anchor).w,2400);assert.equal(run(base,base,0),null);
});
test('multiple wheel events before animation frame produce one SVG write',()=>{
 const frame=source.slice(source.indexOf('let viewFrame=0,'),source.indexOf('// A full render is not necessarily'));
 const wheel=source.slice(source.indexOf("$('map').addEventListener('wheel'"),source.indexOf('// Touch gestures'));
 const zoom=source.slice(source.indexOf('function zoomedView('),source.indexOf("$('county').onchange="));
 const harness=vm.runInNewContext("(()=>{let view={x:0,y:0,w:1200,h:900},baseView={...view},state={labels:false,level:'counties'},writes=0,queued=null,wheel;const map={setAttribute(){writes++},getScreenCTM(){return {inverse(){return {}}}},addEventListener(type,fn){wheel=fn}};const $=()=>map,requestAnimationFrame=f=>{queued=f;return 1},cancelAnimationFrame=()=>{},DOMPoint=class{constructor(x,y){this.x=x;this.y=y}matrixTransform(){return this}};"+frame+zoom+wheel+";flushView();return {wheel:()=>wheel({clientX:300,clientY:630,deltaY:-1,preventDefault(){}}),finish:()=>queued(),read:()=>({view,writes,paintedView})}})()");
 harness.wheel();harness.wheel();harness.wheel();assert.equal(harness.read().writes,1);
 harness.finish();const result=harness.read();assert.equal(result.writes,2);
 near(result.view.x+result.view.w*.25,300);near(result.view.y+result.view.h*.7,630);assert.equal(result.paintedView.w,result.view.w);
});
