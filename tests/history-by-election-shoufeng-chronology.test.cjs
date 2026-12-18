'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const core=require('../history-by-election-core.js'),s=require('../assets/history-by-elections.json'),g=require('../sources/history-by-election-gazette-returns.json'),l=require('../sources/by-election-backfill-research-ledger.json'),e=require('../sources/history-expansion/research/2006-shoufeng-byelection-date/evidence.json'),download=require('../assets/historical-by-election-returns/2006-shoufeng-township.json');
test('Shoufeng return confirms the original polling date and formal totals without re-importing them',()=>{
 const c=s.contests.find(x=>x.id===e.contestId);
 a.equal(c.date,'2006-11-04');a.deepEqual(c.dateEvidence,g[c.id].dateEvidence);
 a.equal(c.dateEvidence.status,'confirmed-by-archived-official-return');a.equal(c.dateEvidence.rejectedAlternative,'2007-01-20');a.equal(c.dateEvidence.reportedSwornDate,'2006-11-16');
 a.ok(!s.contests.some(x=>x.office==='township'&&x.county===c.county&&x.district===c.district&&x.date==='2007-01-20'));
 a.deepEqual(c.candidates.map(x=>x.votes),e.unchanged.candidateVotes);a.deepEqual(c.turnout,e.unchanged.turnout);a.equal(c.candidates[0].party,'政党资料缺失');
 a.equal(l.tasks[e.taskIds[0]].state,'resolved');a.equal(l.tasks[e.taskIds[1]].state,'pending');
 a.deepEqual(c.precinctReturnEvidence,g[c.id].precinctReturnEvidence);a.deepEqual(c.precinctReturnEvidence,download.scope);
 const audit=core.completeness(core.activeManifest(s)); a.equal(audit.records.find(r=>r.id===c.id).sourceReview,'na');
 const bad=structuredClone(s);bad.contests.find(x=>x.id===c.id).precinctReturnEvidence.sourceSha256='a'.repeat(64);
 a.ok(core.validate(bad).some(x=>x.includes('寿丰公所原表引用无法对账')));
});
test('20 Shoufeng polling records available as downloads, station 21 original mismatch isolated',()=>{
 const d=download, c=s.contests.find(x=>x.id===d.event);
 a.deepEqual(d.ballotOrder,c.candidates.map(r=>r.name));a.equal(d.nonConflictingStationRows.length,20);a.equal(d.isolatedSourceConflict.length,1);
 const raw=fs.readFileSync(path.join(__dirname,'../sources/history-expansion/research/2006-chiayi-shoufeng-precincts/shoufeng-original-page138.pdf'));
 a.equal(crypto.createHash('sha256').update(raw).digest('hex'),d.source.sha256);
 for(const [i,r] of d.nonConflictingStationRows.entries()){
  a.equal(r.station,i+1);a.equal(r.votes1+r.votes2,r.valid);a.equal(r.valid+r.invalid,r.ballotsPrinted);
  a.equal(r.ballotsPrinted+r.issuedNotCast,r.issued);a.equal(r.issued+r.unused,r.electorate);a.ok(!('villageId' in r));
 }
 const [r]=d.isolatedSourceConflict;a.deepEqual([r.station,r.ballotsPrinted,r.castArithmeticControlOnly,r.valid+r.invalid,r.issued-r.issuedNotCast],[21,56,54,54,54]);
 for(const [k,v] of Object.entries(d.columnDeltasAllStationsMinusPrintedTotal))a.equal(v,k==='ballotsPrinted'?2:0);
 a.ok(!require('../assets/village-elections/manifest.json').datasets.some(x=>JSON.stringify(x).includes(d.event)));
});
