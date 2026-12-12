'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {compare}=require('../scripts/village-reconciliation.cjs');
const {evaluate}=require('../scripts/village-evaluation.cjs');
const index=require('../reports/village-evaluation.json'),queue=require('../reports/village-backfill-queue.json');
const manifest=require('../assets/village-elections/manifest.json');
test('Independent village coverage keeps each original source and separates scopes and dates',()=>{
 const stored=index.regular.filter(r=>r.file);
 assert.equal(stored.length,manifest.datasets.reduce((n,d)=>n+d.counties.length,0));
 assert.equal(stored.reduce((n,r)=>n+r.units,0),manifest.datasets.reduce((n,d)=>n+d.unitCount,0));
 assert.equal(index.summary.errors,0);
 assert.equal(index.parentCoreUnchanged,true);
 assert.ok(stored.every(r=>r.expectedVillages!==null||r.state!=='recorded'));
 assert.equal(stored.find(r=>r.county==='嘉义市'&&r.year===2022).date,'2022-12-18');
 assert.ok(queue.discovery.every(t=>!stored.some(r=>r.office===t.office&&r.year===t.cycle&&t.countyScope.split('／').includes(r.county))));
 assert.equal(new Set(index.byElection.map(r=>r.id)).size,index.byElection.length);
 assert.ok(index.byElection.every(r=>r.date>='1987-07-15'));
 assert.ok(index.byElection.some(r=>r.office==='provincial-council'));
 assert.ok(index.byElection.some(r=>r.office==='national-assembly'));
});
test('Explicit station evidence is checked for repeated allocation, never inferred from geography',()=>{
 const shard=structuredClone(require('../assets/village-elections/2026-mayor-regional/09020.json'));
 const result=()=>evaluate(shard,{issues:[]},[],[]);
 assert.equal(result().status.mapping,'partial_verified');
 shard.units[1].stationIds.push(shard.units[0].stationIds[0]);
 assert.equal(result().status.mapping,'conflict');
 assert.equal(result().state,'conflict');
});
test('Missing parent fields remain unknown and zero is tested against actual subtotals',()=>{
 const unit={statistics:{valid_votes:0,invalid_votes:0,ballots_cast:0,registered_voters:0},votes:[['c',0]]};
 const r=compare([unit],new Map([['c','2']]),{valid_votes:0,invalid_votes:1},{2:0,3:0});
 assert.equal(r.checks,2);assert.equal(r.issues.filter(i=>i.state==='unknown').length,2);
 assert.equal(r.issues.filter(i=>i.state==='conflict').length,2);
});
