'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../history-village-core.js'),local=require('../history-local.js');
const manifest=require('../assets/village-elections/manifest.json');
const source=fs.readFileSync('history-villages.js','utf8');
const cut=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
const dataset=vm.runInNewContext('('+cut('function cycleDataset(','function datasetFor(').trim()+')');
test('all village shards remain selectable under their own ballot and display cycle',()=>{
 for(const d of manifest.datasets){
  const cycle=dataset(manifest,d.office,local.cycleYear(d.year,d.office),d.ballot);
  for(const c of d.counties)assert.equal(cycle.counties.find(k=>k.code===c.code)?.file,c.file,c.file);
 }
});
test('1991 original groups and missing statistics remain separate from single villages',()=>{
 const s=require('../assets/village-elections/1991-national-assembly-regional/09007.json');
 const rows=core.reportingUnits(s).map(u=>core.result(u,s.candidates)),t=core.summary(rows);
 assert.deepEqual([t.villages,t.combined,t.valid_votes,t.ballots_cast],[6,7,2415,null]);
});
test('a copied comparison chart preserves village selection without carrying unrelated state',()=>{
 const code=fs.readFileSync('history-compare.js','utf8');
 const route=vm.runInNewContext('('+code.slice(code.indexOf('function mapRoute('),code.indexOf('function initialRoute(')).trim()+')');
 const v={level:'village',villageBallot:'regional',villageTown:'09007010',villageUnit:'09:007:01:010:0001',villageOther:'x'};
 assert.equal(route(v).villageUnit,v.villageUnit);
 assert.equal(route(v).villageTown,v.villageTown);
 assert.equal(route(v).villageOther,undefined);
 assert.equal(route({...v,level:'county'}).villageUnit,undefined);
});
