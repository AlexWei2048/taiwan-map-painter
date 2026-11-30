const test=require('node:test'),assert=require('node:assert/strict');
const {build}=require('../scripts/build_data_backfill_priority.cjs');
test('priority queue defers 1994 and excludes only optional elector sex fields, never candidate sex',()=>{
 const report={revision:'test',errors:[],columns:[],issues:[
 [1994,'council','','candidate','','','','','missing','gender','',''],
 [1998,'legislative','','nominee','','','','','missing','gender','',''],
 [2026,'mayor','','contest','','','','','missing','registered_voters_male;registered_voters_female','',''],
 [1992,'legislative','','town','','','','','missing','registered_voters;registered_voters_male','',''],
 [2002,'council','','candidate','','','','','not_applicable','name','','']]};
 const p={deferredYears:[1994],optionalElectorateFields:['registered_voters_male','registered_voters_female']};
 const out=build(report,p);assert.equal(out.activeCount,2);assert.equal(out.deferredCount,1);
 assert.deepEqual(out.activeIssues.map(r=>r[9]),['gender','registered_voters']);
});
