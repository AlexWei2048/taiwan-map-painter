'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-election-catalog.js'),H=require('../history-coverage.js');
test('archive scope and public map adapters remain separate',()=>{
 for(const [office,year] of [['legislative',1989],['mayor',1989],['council',1990],['township',1990],['provincial-council',1989],['national-assembly',1991]]){
  assert(C.coverageYears(office).includes(year));assert(!C.mapYears(office).includes(year));assert.equal(C.entry(office,year).observation,'partial-cycle');assert(C.entry(office,year).map);assert(C.workspaceYears(office).includes(year));assert(!C.workspaceYears(office,false,true).includes(year));
 }
 assert.deepEqual(C.totals(true),{standard:55,archive:0,total:55});assert.deepEqual(C.totals(false),{standard:52,archive:0,total:52});assert(C.archiveMap('council',1989));
 assert(!C.mapYears('mayor').includes(2026));assert(C.mapYears('mayor',true).includes(2026));assert.equal(C.byMode('national-assembly'),'archive');assert.equal(C.byMode('legislative'),'map');
});
test('1989 actual staged data keeps unresolved conflicts and excludes duplicated cross-county seats',()=>{
 const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),v=H.legislative1989Coverage(raw);
 assert.equal(v.all.contests,34);assert.equal(v.all.candidates,302);assert.equal(v.all.status,'conflict');assert.equal(v.all.rosterVerified,false);assert.equal(v.all.metrics.find(m=>m.label==='选区内部候选人票数对账').complete,28);
 assert(v.counties.some(c=>c.county.includes('金门县')&&c.county.includes('连江县')));assert(!v.counties.some(c=>c.county==='金门县'||c.county==='连江县'));
 const joint=v.counties.find(c=>c.county.includes('金门县')&&c.county.includes('连江县'));assert.equal(H.countyLabel(joint.county,1989),'金门、马祖（共同选区）');assert.equal(H.matrixEntry(v,'金门县',1989,'legislative').status,'na');assert.equal(H.matrixEntry(v,'连江县',1989,'legislative').status,'na');assert.equal(H.matrixEntry(v,joint.county,1989,'legislative'),joint);assert.equal(H.matrixEntry({},joint.county,1992,'legislative').status,'na');
});

test('early regular workspace choices group the 1989/1990 council cycle without merging raw audits',()=>{
 assert.deepEqual(C.workspaceYears('council').slice(0,3),[1990,1994,1998]);assert.deepEqual(C.coverageYears('council').slice(0,2),[1989,1990]);assert.equal(C.label('council',1990),'1989/1990');assert.equal(C.label('township',1990),'1990');assert(C.workspaceYears('legislative').includes(1989));assert.equal(C.label('legislative',1989),'1989');
 const fs=require('node:fs'),nav=fs.readFileSync('workspace-categories.js','utf8');assert.doesNotMatch(nav,/archiveChoiceYear|syncArchiveOptions/);assert.match(nav,/openHistory\(\{mode:'history',office:office.value,year,view:'map'\}/);
});

test('legacy 1989 council links resolve to the merged display cycle only',()=>{const L=require('../history-local.js');assert.equal(L.cycleYear(1989,'council'),1990);assert.equal(L.cycleYear(1989,'mayor'),1989);assert.equal(L.yearLabel(1990,'council'),'1989/1990');assert.equal(L.yearLabel(1990,'council','-'),'1989-1990');assert.equal(L.yearLabel(1990,'township'),'1990');});

 test('selection years descend while archival and trend years remain chronological',()=>{for(const office of Object.keys(C.offices))for(const published of [false,true])for(const analysis of [false,true]){const source=C.workspaceYears(office,published,analysis);assert.deepEqual(C.selectionYears(office,published,analysis),[...source].sort((a,b)=>b-a));assert.deepEqual(source,[...source].sort((a,b)=>a-b));}assert.equal(C.selectionYears('mayor',true)[0],2026);});
