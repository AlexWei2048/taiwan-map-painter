'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
const audit=require('../scripts/council-reporting-tainan-828-positive-audit.cjs').audit;
const prefix='assets/village-precincts/2026-council-reporting-67000-';
const prior={groups:{'67000:plains':{file:prefix+'plains-expanded.json',rows:110,statisticsFields:440},'67000:mountain':{file:prefix+'mountain-xigang-extension.json',rows:121,statisticsFields:484}}};
test('six plains and four mountain printed units do not duplicate existing station votes or Xigang',()=>{
 const x=audit(read,prior);assert.equal(x.rows,10);assert.equal(x.statisticsFields,40);assert.equal(x.stationRows,20);
 assert.equal(x.groups['67000:plains'].rows,116);assert.equal(x.groups['67000:mountain'].rows,125);
 assert.equal(x.groups['67000:plains'].statisticsFields,464);assert.equal(x.groups['67000:mountain'].statisticsFields,500);
});
test('reject duplicate station, altered fixed source row, or overlapping legal village shard',()=>{
 const guard=(p,fn)=>assert.throws(()=>audit(o=>o===p?fn(read(o)):read(o),prior));
 for(const b of ['plains','mountain']){
  guard(prefix+b+'-positive-originals.json',v=>{v.units.at(-1).stationEvidence.push({...v.units.at(-1).stationEvidence[0]});return v});
  guard(prior.groups['67000:'+b].file,v=>{v.units[0].statisticsAfter.valid_votes++;return v});
 }
 guard('assets/village-elections/manifest.json',v=>{v.datasets.find(d=>d.id==='2026-council-plains').counties.push({code:'67000'});return v});
});
