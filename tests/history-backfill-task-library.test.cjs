const test=require('node:test'),assert=require('node:assert/strict');
const {buildTaskLibrary,csv}=require('../scripts/build_backfill_task_library.cjs');
const columns=['year','office','electorate','level','county','district','id','name','status','fields','source','note'];
const row=[1994,'council','regional','candidate','臺南市','第1选区','x','甲','missing','party;gender;registered_voters_male','source','note'];
const audit={revision:'a',errors:[],columns,issues:[row,row]};
const matrix={revision:'a',offices:{council:{rows:[{county:'台南市',years:[{year:1994,status:'partial',evidenceDimensions:{roster:true,source:false,geography:true,boundary:true}}]}],errors:[]}}};
const policy={optionalElectorateFields:['registered_voters_male']};
test('task library separates fields, deduplicates, retains research and distinguishes verification',()=>{
 const a=buildTaskLibrary(audit,matrix,policy);assert.equal(a.taskCount,3);
 const party=a.records.find(t=>t.field==='party');assert.equal(party.priority,'P0');assert.equal(a.records.find(t=>t.field==='gender').priority,'P4');
 assert.equal(a.records.find(t=>t.field==='source_verification').collectionState,'not_determined');
 const b=buildTaskLibrary({...audit,revision:'b'},{...matrix,revision:'b'},policy,{[party.taskId]:{checkedSources:['archive']},old:{note:'keep'}});
 assert.deepEqual(b.records.find(t=>t.taskId===party.taskId).research,{checkedSources:['archive']});assert.equal(b.inactiveLedger[0].state,'not_in_current_audit_needs_acceptance');assert.ok(csv(b).includes(party.taskId));
});
test('stale or incomplete scans may not replace the task library',()=>{
 assert.throws(()=>buildTaskLibrary(audit,{...matrix,revision:'b'},policy),/revision/);
 assert.throws(()=>buildTaskLibrary({...audit,errors:['read failed']},matrix,policy),/incomplete/);
});

test('unpublished results are not a historical data gap',()=>{
 const a={...audit,issues:[[2026,'mayor','','year','','','','','not_yet_available','official_results','','']]};
 const b=buildTaskLibrary(a,{revision:'a',offices:{}},policy);assert.equal(b.taskCount,0);
});
