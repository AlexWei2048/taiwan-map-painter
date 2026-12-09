'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {classifyConflict,render}=require('../scripts/audit_data_completeness_core.cjs');
const {buildTaskLibrary}=require('../scripts/build_backfill_task_library.cjs');
const issue=(fields,status='conflict',extra={})=>({year:1996,office:'national-assembly',level:'county',county:'新竹市',district:'',id:fields,name:'',electorate:'',status,fields,source:'fixture',note:'',...extra});
test('candidate outcome conflicts are distinct from ancillary fields and unresolved mixtures',()=>{
 assert.equal(classifyConflict(issue('votes')),'core');
 assert.equal(classifyConflict(issue('elected')),'core');
 assert.equal(classifyConflict(issue('gender')),'ancillary');
 assert.equal(classifyConflict(issue('incumbent_at_election')),'ancillary');
 assert.equal(classifyConflict(issue('gender;votes')),'core');
 assert.equal(classifyConflict(issue('source_conflict')),'core');
 assert.equal(classifyConflict(issue('incumbent_at_election','unverified')),'');
});
test('audit output and task library preserve scopes without inventing closures',()=>{
 const {json}=render([{issues:[issue('votes'),issue('gender'),issue('incumbent_at_election','unverified')],coverage:[],errors:[]}],'fixture');
 const a=JSON.parse(json);
 assert.deepEqual(a.conflictBreakdown,{core:1,ancillary:1});
 assert.equal(a.counts.conflict,2);
 const t=buildTaskLibrary(a,{revision:'fixture',offices:{}},{});
 assert.deepEqual(t.conflictBreakdown,{core:1,ancillary:1});
 assert.equal(t.records.find(r=>r.field==='votes').priority,'P0');
 assert.equal(t.records.find(r=>r.field==='gender').priority,'P4');
 assert.equal(t.records.find(r=>r.field==='incumbent_at_election').auditStatus,'unverified');
});
