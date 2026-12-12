'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../history-observation-core.js');

const manifest={datasets:[
 {id:'township-legacy-regular',office:'township',year:2026,ballot:'regional'},
 {id:'township-explicit-regular',office:'township',year:2026,nature:'regular',ballot:'regional'},
 {id:'township-by-election',office:'township',year:2026,nature:'by-election',ballot:'regional'},
 {id:'council-regular',office:'council',year:2026,nature:'regular',ballot:'plains'},
 {id:'township-older',office:'township',year:2022,nature:'regular',ballot:'regional'}
]};

test('regular village overview excludes same-year by-election datasets and keeps legacy regular records',()=>{
 const rows=Core.selectVillageDatasets(manifest,'township',2026,'regular');
 assert.deepEqual(rows.map(x=>x.id),['township-legacy-regular','township-explicit-regular']);
});

test('by-election village overview selects only the requested election nature',()=>{
 const rows=Core.selectVillageDatasets(manifest,'township',2026,'by-election');
 assert.deepEqual(rows.map(x=>x.id),['township-by-election']);
});
