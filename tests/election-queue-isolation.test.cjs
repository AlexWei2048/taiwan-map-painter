const test=require('node:test'),assert=require('node:assert/strict');
const {buildQueue,csv}=require('../scripts/build_by_election_backfill_queue.cjs');
const {buildTaskLibrary}=require('../scripts/build_backfill_task_library.cjs');
const {build}=require('../scripts/build_data_backfill_priority.cjs');
const By=require('../history-by-election-core.js');
const manifest=require('../assets/history-by-elections.json');
const a=By.completeness(manifest);
test('by-election queue preserves all independent audit tasks and identifiers',()=>{
 const q=buildQueue(a);
 assert.equal(q.taskCount,a.tasks.length);
 assert.equal(q.taskCount,a.total.pendingTasks);
 assert.equal(q.affectedContests,new Set(a.tasks.map(t=>t.id)).size);
 assert.equal(new Set(q.records.map(t=>t.taskId)).size,q.taskCount);
 assert.ok(q.records.every(t=>t.nature==='by-election'&&t.contestId.startsWith('by:')));
 assert.ok(q.records.filter(t=>t.field==='town').every(t=>t.office!=='township'));
 assert.equal(q.catalog.universe,'unknown');
 const t=q.records[0],r=buildQueue(a,{[t.taskId]:{note:'keep'},old:{note:'retain'}});
 assert.deepEqual(r.records[0].research,{note:'keep'});
 assert.equal(r.inactiveLedger[0].state,'not_in_current_audit_needs_acceptance');
 assert.ok(csv(r).includes(t.taskId));
});
test('regular queue ignores separate by-election summary and rejects by-election input',()=>{
 const columns=['year','office','electorate','level','county','district','id','name','status','fields','source','note'];
 const regular={revision:'r',columns,issues:[[1994,'council','regional','candidate','甲县','1','x','甲','missing','party','src','']],errors:[]};
 const m={revision:'r',offices:{}},policy={deferredYears:[]};
 assert.deepEqual(buildTaskLibrary({...regular,byElection:a},{...m,byElection:a},policy),buildTaskLibrary(regular,m,policy));
 assert.deepEqual(build({...regular,byElection:a},policy),build(regular,policy));
 assert.throws(()=>buildQueue(regular),/by-election audit/);
 assert.throws(()=>buildTaskLibrary(a,m,policy),/regular/);
 assert.throws(()=>build(a,policy),/regular/);
});
test('by-election queue cannot silently lose tasks or mix unrelated contest IDs',()=>{
 assert.throws(()=>buildQueue({...a,tasks:a.tasks.slice(1)}),/total differs/);
 assert.throws(()=>buildQueue({...a,tasks:[{...a.tasks[0],id:'1994:regular'},...a.tasks.slice(1)]}),/identity/);
});
