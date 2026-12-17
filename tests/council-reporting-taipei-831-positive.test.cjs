'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const base='assets/village-precincts/2026-council-reporting-';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const prior=require('../scripts/council-reporting-taipei-831-audit.cjs').audit(read,{groups:{}});
const audit=require('../scripts/council-reporting-taipei-831-positive-audit.cjs').audit;
test('append exact 21 reporting groups and 84 statistics without losing original zeros',()=>{
 const x=audit(read,prior);
 assert.equal(x.rows,21);assert.equal(x.statisticsFields,84);assert.equal(x.combined,19);
 assert.equal(x.groups['63000:plains'].rows,13);assert.equal(x.groups['63000:mountain'].rows,16);
 assert.equal(x.groups['63000:plains'].zero+x.groups['63000:mountain'].zero,8);
});
test('reject splitting a combined return or treating a reference as legal geometry',()=>{
 const mutate=(edit)=>f=>{let x=read(f);if(f===base+'63000-plains-positive-expanded.json')edit(x.units.slice(4).find(r=>r.originalMembers.length>1));return x;};
 assert.throws(()=>audit(mutate(u=>u.originalMembers.pop()),prior));
 assert.throws(()=>audit(mutate(u=>{u.unitId='example';u.mappingNotProposed=false;}),prior));
});
