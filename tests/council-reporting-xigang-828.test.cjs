'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const audit=require('../scripts/council-reporting-xigang-828-audit.cjs').audit;
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
const prior={groups:{'67000:mountain':{file:'assets/village-precincts/2026-council-reporting-67000-mountain-expanded.json',rows:120,statisticsFields:480}}};
test('one separately keyed original report, no new votes or prior row changes',()=>{
 const a=audit(read,prior);assert.equal(a.rows,1);assert.equal(a.statisticsFields,4);
 assert.equal(a.groups['67000:mountain'].rows,121);assert.equal(a.groups['67000:mountain'].statisticsFields,484);
});
test('reject changed prior row, altered station counts and overlapping village shard',()=>{
 const group=audit(read,prior).groups['67000:mountain'];
 const guard=(target,inject)=>assert.throws(()=>audit(p=>p===target?inject(read(p)):read(p),prior));
 guard(group.file,o=>{o.units[0].statisticsAfter.valid_votes++;return o});
 guard('assets/village-precincts/2026-council-mountain.json',o=>{o.stations.find(s=>s.contestId==='council:67000:13'&&s.station==='0359').statistics.valid_votes++;return o});
 guard('assets/village-elections/manifest.json',o=>{o.datasets.find(s=>s.id==='2026-council-mountain').counties.push({code:'67000'});return o});
});
