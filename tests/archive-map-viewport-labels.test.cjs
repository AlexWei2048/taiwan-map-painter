'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('app.js','utf8');
const viewport=new Function(s.slice(s.indexOf('function archiveMapViewport('),s.indexOf('function sceneSpec('))+';return archiveMapViewport')();
test('archive view fits the same map region regardless of external legend height, exports keep the complete scene',()=>{
 for(const footer of [126,240,560])assert.deepEqual(viewport({width:1200,height:900+footer},footer,true),{x:0,y:0,w:1200,h:945});
 assert.deepEqual(viewport({width:1200,height:1460},560,false),{x:0,y:0,w:1200,h:1460});
});
const overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const near=new Function('mapLabelAnchor','leaderFrames','leaderOverlap','mapLeaderRectIsClear','regionContains','mapLeaderClear',s.slice(s.indexOf('function archiveNearbyNameFit('),s.indexOf('function labelLayout('))+';return archiveNearbyNameFit')(
 f=>({x:f.center[0],y:f.center[1]}),()=>[],overlap,()=>true,(f,x,y)=>Math.abs(x-f.center[0])<4&&Math.abs(y-f.center[1])<4,()=>true);
const area={left:0,top:0,right:650,bottom:650};
test('compact town labels use full names at own anchors or short callouts, without covering others',()=>{
 const a={id:'a',center:[300,300]},b={id:'b',center:[325,300]},items=[a,b],q=near(a,{},'盐埕区',15,[],area,null,items,[]);
 assert.ok(q);assert.ok(q.leaderAnchor);assert.equal(q.font,15);assert.equal(overlap(q.rect,[322,297,328,303]),false);
 const lone=near(a,{},'山区',15,[],area,null,[a],[]);assert.equal(lone.x,300);assert.equal(lone.y,300);assert.equal(lone.leaderAnchor,undefined);
});
test('full label cannot cover a legend or previous occupied labels, so index fallback remains possible',()=>{
 const a={id:'a',center:[300,300]};
 assert.equal(near(a,{},'盐埕区',15,[[0,0,650,650]],area,null,[a],[]),null);
 assert.equal(near(a,{},'盐埕区',15,[],area,{x:0,y:0,width:650,height:650},[a],[]),null);
});
