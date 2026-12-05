'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-election-catalog.js'),H=require('../history-coverage.js');
test('archive scope and public map adapters remain separate',()=>{
 for(const [office,year] of [['legislative',1989],['mayor',1989],['council',1990],['township',1990],['provincial-council',1989],['national-assembly',1991]]){
  assert(C.coverageYears(office).includes(year));assert(!C.mapYears(office).includes(year));assert.equal(C.entry(office,year).observation,'archive');
 }
 assert.deepEqual(C.totals(true),{standard:49,archive:7,total:56});assert.deepEqual(C.totals(false),{standard:46,archive:7,total:53});assert(C.archiveMap('council',1989));
 assert(!C.mapYears('mayor').includes(2026));assert(C.mapYears('mayor',true).includes(2026));assert.equal(C.byMode('national-assembly'),'archive');assert.equal(C.byMode('legislative'),'map');
});
test('1989 actual staged data keeps unresolved conflicts and excludes duplicated cross-county seats',()=>{
 const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),v=H.legislative1989Coverage(raw);
 assert.equal(v.all.contests,34);assert.equal(v.all.candidates,302);assert.equal(v.all.status,'conflict');assert.equal(v.all.rosterVerified,false);assert.equal(v.all.metrics.find(m=>m.label==='选区内部候选人票数对账').complete,28);
 assert(v.counties.some(c=>c.county.includes('金门县')&&c.county.includes('连江县')));assert(!v.counties.some(c=>c.county==='金门县'||c.county==='连江县'));
 const joint=v.counties.find(c=>c.county.includes('金门县')&&c.county.includes('连江县'));assert.equal(H.countyLabel(joint.county,1989),'金门、马祖（共同选区）');assert.equal(H.matrixEntry(v,'金门县',1989,'legislative').status,'na');assert.equal(H.matrixEntry(v,'连江县',1989,'legislative').status,'na');assert.equal(H.matrixEntry(v,joint.county,1989,'legislative'),joint);assert.equal(H.matrixEntry({},joint.county,1992,'legislative').status,'na');
});

test('direct archive year choices cannot be mistaken for standard snapshots or trends',()=>{
 assert.deepEqual(C.archiveChoices('council'),[{year:1989,value:'archive:1989',label:'1989（档案地图）'},{year:1990,value:'archive:1990',label:'1990（档案地图）'}]);assert.equal(C.archiveChoiceYear('council','archive:1990'),1990);assert.equal(C.archiveChoiceYear('mayor','archive:1990'),null);assert.equal(C.archiveChoiceYear('mayor','1989'),null);assert(!Number.isFinite(Number(C.archiveChoices('council')[0].value)));assert.deepEqual(C.archiveChoices('president'),[]);
 const numeric=[{value:'1994'},{value:'2022'}],archive={value:'archive:1989'};assert.deepEqual(C.standardOptions({options:[archive,...numeric]}),numeric);
 const fs=require('node:fs'),nav=fs.readFileSync('workspace-categories.js','utf8');assert.match(nav,/event\.stopImmediatePropagation\(\);[\s\S]*?singleYear:true/);assert.match(nav,/group==='history'&&!window\.HistoryByElection\?\.active\(\)/);
});
