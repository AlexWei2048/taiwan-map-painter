'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),W=require('../history-early-workspace.js');
const f=(name,county=name,box=[0,0,10,10])=>({name,county,box,d:'M0 0H10V10Z'});
test('1989 provincial geographic extent is the 21 regional counties in the source directory, not the 25 nationwide counties',()=>{
 const raw=require('../sources/history-expansion/provincial-council-1989-secondary-staging.json');
 const rows=raw.contests.map(c=>({county:c.county,ballot:c.electorate}));
 const normalize=s=>s.replaceAll('臺','台').replaceAll('縣','县').replaceAll('門','门').replaceAll('連','连').replaceAll('雄','雄');
 const counties=[...new Set(rows.filter(r=>r.ballot==='regional').map(r=>normalize(r.county)))];
 assert.equal(counties.length,21);
 const all=[...counties,'台北市','高雄市','金门县','连江县'].map(n=>f(n));
 const actual=W.earlyGeographicFeatures(all,rows,{office:'provincial-council',normalize});
 assert.equal(actual.length,21);
 assert.equal(W.earlyGeographicFeatures(all,rows,{office:'national-assembly',normalize}).length,25);
 assert.equal(W.earlyGeographicFeatures(all,rows,{office:'provincial-council',county:'台北市',normalize}).length,0);
 assert.equal(W.earlyGeographicFeatures(all,rows,{office:'provincial-council',county:'台北县',normalize}).length,1);
});
test('insets follow historical geographic scope and retain frames for scoped offshore maps',()=>{
 const fs=[f('台北县'),f('澎湖县','澎湖县',[30,50,40,60])],frames=[{name:'澎湖',county:'澎湖县',box:[20,45,50,65]},{name:'金门',county:'金门县',box:[-10,0,0,10]},{name:'乌坵',town:'乌坵乡',box:[-15,0,-10,10]}];
 assert.deepEqual(W.earlyMapFrames(fs,frames).map(f=>f.name),['澎湖']);
 assert.deepEqual(W.earlyMapFrames([...fs,f('金门县')],frames).map(f=>f.name),['澎湖','金门','乌坵']);
 assert.deepEqual(W.earlyMapFrames(fs,frames,'澎湖县'),[{name:'澎湖县',county:'澎湖县',box:[29.5,49.5,40.5,60.5]}]);
 assert.deepEqual(W.earlyMapFrames(fs,frames,'台北县'),[]);
 assert.deepEqual(W.earlyMapBounds(fs,W.earlyMapFrames(fs,frames)),[0,0,50,65]);
});

test('early scenes and regular maps share standard dimensions, type and fitting',()=>{
 const source=require('node:fs').readFileSync('app.js','utf8'),start=source.indexOf('function standardGeographicScene('),end=source.indexOf('function sceneSpec()',start);
 const {standardGeographicScene:scene,standardGeographicTransform:fit}=new Function(source.slice(start,end)+';return {standardGeographicScene,standardGeographicTransform}')();
 assert.deepEqual(scene(true),{width:1400,height:1700,pad:160,font:25});
 assert.deepEqual(scene(false),{width:1200,height:900,pad:110,font:18});
 assert.equal(scene(false,35).height,1080);assert.equal(scene(false,27).height,1025);assert.equal(scene(false,18).height,960);
 const area={left:40,right:1360,top:105,bottom:1600},t=fit([20,20,620,900],area,160);
 assert.ok(t.scale>0);assert.ok(20*t.scale+t.tx>=200-1e-8);assert.ok(620*t.scale+t.tx<=1200+1e-8);assert.ok(900*t.scale+t.ty<=1600+1e-8);
 const early=require('node:fs').readFileSync('history-early-workspace.js','utf8');assert.match(early,/standardGeographicTransform\(\[x,y,x2,y2\],area,spec.pad\)/);assert.match(early,/townNameLabelLayout\(named,layout,font,area,null\)/);assert.doesNotMatch(early,/data-label-fallback/);
});


test('early SVG clears previous regular map sizing modes and sets current scope',()=>{
 const source=require('node:fs').readFileSync('history-early-workspace.js','utf8');
 const start=source.indexOf('function drawMap(){'),end=source.indexOf(' voteLegend=null;',start);
 assert.ok(start>=0&&end>start);
 const run=new Function('graph','geo','ctx','$',source.slice(start,end)+'\n} drawMap();');
 for(const county of ['', '台北县']){
  const flags=new Set(['canvas','history-combined-mode','council-overview-mode','council-seats-mode',county?'nationwide-mode':'county-mode']);
  const canvas={classList:{remove:(...names)=>names.forEach(n=>flags.delete(n)),toggle:(n,on)=>on?flags.add(n):flags.delete(n)}};
  run({}, {}, {loaded:true,county},()=>canvas);
  assert.deepEqual([...flags].sort(),['canvas',county?'county-mode':'nationwide-mode'].sort());
 }
});
