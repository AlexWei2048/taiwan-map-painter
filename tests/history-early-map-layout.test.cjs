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
test('insets follow historical geographic scope and disappear for scoped offshore maps',()=>{
 const fs=[f('台北县'),f('澎湖县','澎湖县',[30,50,40,60])],frames=[{name:'澎湖',county:'澎湖县',box:[20,45,50,65]},{name:'金门',county:'金门县',box:[-10,0,0,10]},{name:'乌坵',town:'乌坵乡',box:[-15,0,-10,10]}];
 assert.deepEqual(W.earlyMapFrames(fs,frames).map(f=>f.name),['澎湖']);
 assert.deepEqual(W.earlyMapFrames([...fs,f('金门县')],frames).map(f=>f.name),['澎湖','金门','乌坵']);
 assert.deepEqual(W.earlyMapFrames(fs,frames,'澎湖县'),[]);
 assert.deepEqual(W.earlyMapBounds(fs,W.earlyMapFrames(fs,frames)),[0,0,50,65]);
});
