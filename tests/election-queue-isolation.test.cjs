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

// A narrow, independently replayed county-history winner is not a complete election return.
test('1995 Taitung D13 verified single winner remains partial and cannot award official seats',()=>{
 const id="by:council:1995-09-23:台东县:13",c=manifest.contests.find(c=>c.id===id),p=c.partial_candidate_returns,r=p.rows[0],proof=p.retrospectiveWinnerAdjudication;
 assert.equal(r.name,'林忠平');assert.equal(r.reportedElected,true);assert.equal(r.elected,true);assert.equal(r.votes,null);assert.equal(c.seats,null);assert.equal(c.candidates,null);assert.equal(c.turnout,null);assert.equal(c.geometry,null);assert.equal(c.status,'catalog-only');assert.equal(p.rosterComplete,false);
 assert.equal(proof.method,'county-history-result-official-chronology-replayed');assert.equal(proof.officialWinnerNoticeLocated,false);assert.equal(proof.officialWinnerNoticeDate,null);assert.equal(By.candidateRows(c),null);assert.equal(By.mapStatus([c],JSON.stringify([c.office,c.county,c.electorate,c.district])),'missing');
 const report=By.completeness(By.activeManifest(manifest)),entry=report.records.find(r=>r.id===id);assert.equal(entry.tickets,'pending');assert.equal(entry.partialRoster.knownWinners,1);assert.ok(report.tasks.some(t=>t.id===id&&t.field==='tickets'));
 const wrong=structuredClone(manifest);delete wrong.contests.find(c=>c.id===id).partial_candidate_returns.retrospectiveWinnerAdjudication;assert.ok(By.validate(By.activeManifest(wrong)).some(x=>x.includes(id)));
});

// Exact candidate sum is not an independently printed turnout statistic.
test('2007 Baisha derived valid votes preserve incomplete coverage',()=>{
 const id="by:council:2007-01-27:澎湖县:3",c=manifest.contests.find(c=>c.id===id),g=require('../sources/history-by-election-gazette-returns.json')[id];
 assert.deepEqual(c.candidates,g.candidates);assert.deepEqual(c.partial_turnout,g.partial_turnout);assert.equal(c.candidates[0].gender,'男');assert.equal(c.candidates[1].gender,null);assert.equal(c.partial_turnout.valid,c.candidates.reduce((n,r)=>n+r.votes,0));assert.equal(c.partial_turnout.invalid,null);assert.equal(c.turnout,null);
 const report=By.completeness(By.activeManifest(manifest));assert.equal(report.records.find(r=>r.id===id).turnout,'pending');assert.ok(report.tasks.some(t=>t.id===id&&t.field==='gender'));assert.ok(report.tasks.some(t=>t.id===id&&t.field==='turnout'));
 const wrong=structuredClone(manifest);wrong.contests.find(c=>c.id===id).partial_turnout.valid++;assert.ok(By.validate(wrong).some(x=>x.includes(id)));
 // Baisha mutations cannot change any of the three independently adjudicated partial winners.
 const ids=['by:council:1995-09-23:台东县:13','by:council:1999-06-26:台东县:2','by:township:1992-10-03:南投县:鹿谷鄉'],archives=require('../sources/history-by-election-gazette-returns.json');
 for(const x of ids){
  const c=manifest.contests.find(y=>y.id===x),p=c.partial_candidate_returns;
  assert.deepEqual(wrong.contests.find(y=>y.id===x),c);
  assert.equal(p.rows[0].elected,true);assert.equal(p.rows[0].votes,null);assert.equal(p.rosterComplete,false);assert.equal(c.status,'catalog-only');assert.equal(c.seats,null);assert.equal(c.geometry,null);assert.equal(p.retrospectiveWinnerAdjudication.officialWinnerNoticeLocated,false);
  assert.ok(report.tasks.some(t=>t.id===x&&t.field==='tickets'));
  // Preserve the old archive as evidence; only the scoped winner adjudication differs.
  const archived=archives[x]?.catalog?.partial_candidate_returns;
  if(x!==ids[1]){
   assert.ok(archived);assert.equal(archived.rows[0].elected,null);assert.ok(p.priorNotes.startsWith(archived.notes));
   const normalized=structuredClone(p.rows[0]);assert.equal(normalized.winnerSourcePrior,archived.rows[0].winnerSource);normalized.winnerSource=normalized.winnerSourcePrior;normalized.winnerSourceStatus=archived.rows[0].winnerSourceStatus;normalized.elected=null;delete normalized.winnerSourcePrior;delete normalized.winnerAdjudicationEvidenceReport;assert.deepEqual(normalized,archived.rows[0]);
  }
 }
});

// Cross-term gender evidence must not fill recommendation or close the remaining task.
test('2008 Baisha accepts one gender with matching archive and town copy',()=>{
 const id='by:council:2008-04-12:澎湖县:3',c=manifest.contests.find(r=>r.id===id),g=require('../sources/history-by-election-gazette-returns.json')[id];
 assert.deepEqual(c.candidates,g.candidates);assert.deepEqual(c.town_results,g.town_results);assert.deepEqual(c.candidates.map(r=>r.votes),[1555,2006]);assert.deepEqual(c.candidates.map(r=>r.gender),[null,'男']);assert.ok(c.candidates.every(r=>r.party==='政党资料缺失'));assert.equal(c.turnout.valid,3561);assert.equal(c.turnout.invalid,55);
 const report=By.completeness(By.activeManifest(manifest)),record=report.records.find(r=>r.id===id);assert.deepEqual(record.gender,{checked:1,expected:2});assert.ok(report.tasks.some(t=>t.id===id&&t.field==='gender'));assert.equal(record.status,'core');
});

// Reported succession is not a certified candidate return.
test('2007 Liuying preserves a reported succession lead without awarding a seat',()=>{
 const id="by:township:2007-12-01:台南县:柳營鄉",c=manifest.contests.find(r=>r.id===id),p=c.partial_candidate_returns,r=p.rows[0];assert.equal(r.name,'吳金松');assert.equal(r.gender,'男');assert.equal(r.reportedElected,true);assert.equal(r.elected,null);assert.equal(r.votes,null);assert.equal(c.candidates,null);assert.equal(c.seats,null);assert.equal(p.rosterComplete,false);assert.deepEqual(require('../sources/history-by-election-gazette-returns.json')[id].catalog.partial_candidate_returns,p);
 const a=By.completeness(By.activeManifest(manifest));assert.equal(a.records.find(r=>r.id===id).tickets,'pending');assert.equal(a.records.find(r=>r.id===id).partialRoster.knownWinners,0);const wrong=structuredClone(manifest);wrong.contests.find(c=>c.id===id).partial_candidate_returns.rows[0].elected=true;assert.ok(By.validate(wrong).some(e=>e.includes(id)));
});
