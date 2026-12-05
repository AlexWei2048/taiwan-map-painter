'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-election-catalog.js'),H=require('../history-coverage.js');
test('archive scope and public map adapters remain separate',()=>{
 for(const [office,year] of [['legislative',1989],['mayor',1989],['council',1990],['township',1990],['provincial-council',1989],['national-assembly',1991]]){
  assert(C.coverageYears(office).includes(year));assert(!C.mapYears(office).includes(year));assert.equal(C.entry(office,year).observation,'archive');
 }
 assert(!C.mapYears('mayor').includes(2026));assert(C.mapYears('mayor',true).includes(2026));assert.equal(C.byMode('national-assembly'),'archive');assert.equal(C.byMode('legislative'),'map');
});
test('1989 actual staged data keeps unresolved conflicts and excludes duplicated cross-county seats',()=>{
 const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),v=H.legislative1989Coverage(raw);
 assert.equal(v.all.contests,34);assert.equal(v.all.candidates,302);assert.equal(v.all.status,'conflict');assert.equal(v.all.rosterVerified,false);assert.equal(v.all.metrics.find(m=>m.label==='选区内部候选人票数对账').complete,28);
 assert(v.counties.some(c=>c.county.includes('金门县')&&c.county.includes('连江县')));assert(!v.counties.some(c=>c.county==='金门县'||c.county==='连江县'));
});

test('atlas year list includes staged archives without expanding formal statistical years',()=>{for(const [office,year] of [['mayor',1989],['council',1989],['council',1990],['township',1990],['provincial-council',1989],['national-assembly',1991],['legislative',1989]]){assert(C.atlasYears(office).includes(year));assert(C.archiveMap(office,year));assert(C.entry(office,year).archiveMap);assert(!C.mapYears(office).includes(year))}assert(!C.archiveMap('mayor',2022))});