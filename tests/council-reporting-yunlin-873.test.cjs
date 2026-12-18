'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const audit=require('../scripts/council-reporting-yunlin-873-audit.cjs').audit;
test('Only two Yunlin original combined groups extend the reporting layer',()=>{
 const r=audit(read,{groups:{}});
 assert.equal(r.rows,2);assert.equal(r.statisticsFields,8);assert.equal(r.controls,7);assert.equal(r.combined,2);
});
test('Reject a split household scope, legal geometry, incorrect source values, or overlap',()=>{
 const target='assets/village-precincts/2026-council-reporting-10009-plains-873-original.json';
 for(const mutate of [u=>u.originalMembers.pop(),u=>u.unitId='63000',u=>u.statisticsAfter.valid_votes++])
   assert.throws(()=>audit(p=>{const x=read(p);if(p===target)mutate(x.units[0]);return x;},{groups:{}}));
 assert.throws(()=>audit(read,{groups:{'10009:plains':{}}}));
});
