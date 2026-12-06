'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-archive-map-export.js');
test('archive map scale uses existing projection convention and fits the map frame',()=>{
 for(const box of ['0 0 100 200','-20 -30 600 300','0 0 5 5']){
 const a=A.layout(box);assert(a.px>=0&&a.py>=0&&a.pw<=a.width&&a.ph<=a.height);assert(Math.abs(a.length-a.km*a.scale*10000/6371.0088)<1e-9);
 }assert.throws(()=>A.layout('0 0 0 0'));
});
test('export keeps reported winners and pending recommendations distinct',()=>{
 const r=[{county:'宜兰县',district:'第1选区',name:'甲',number:1,party:'甲党',listedParty:true,votes:10,share:null,elected:null,reportedElected:true},{county:'宜兰县',district:'第1选区',name:'乙',number:2,votes:null,elected:false}];
 const a=A.exportRows(r);assert.equal(a.length,1);assert.equal(a[0][3],'表列：甲党');assert.equal(a[0][8],'表列，待核');assert.equal(a[0][7],'—');assert.equal(A.exportRows(r,true).length,2);
});
