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


test('one geographic frame is used in early, regular and by-election maps regardless of county or year',()=>{
 const start=s.indexOf('function standardGeographicScene('),end=s.indexOf('function sceneSpec()',start);
 const lib=new Function(s.slice(start,end)+';return {archiveGeographicScene,archiveGeographicArea,standardGeographicTransform}')();
 const normal=lib.archiveGeographicScene(false,false),phone=lib.archiveGeographicScene(false,true);
 assert.deepEqual(normal,{width:1200,height:900,pad:85,font:18});
 assert.deepEqual(phone,{width:790,height:900,pad:28,font:24});
 const early=fs.readFileSync('history-early-workspace.js','utf8');
 assert.match(early,/spec=archiveGeographicScene\(!ctx.county\)/);
 const b=fs.readFileSync('history-by-election-ui.js','utf8'),source=b.slice(b.indexOf(' function fitScene('),b.indexOf(' function mapFurniture('));
 const fit=new Function('window','bounds','clamp','standardGeographicTransform',source+';return fitScene')({innerHeight:900},()=>[0,0,150,200],(v,a,b)=>Math.max(a,Math.min(b,v)),lib.standardGeographicTransform);
 const county=fit([],[],true,1100),annual=fit([],[],false,1100);
 assert.equal(county.height,annual.height,'By-election scope changes retain identical viewport height');
 assert.ok(county.t.scale>0&&annual.t.scale>0);
});
