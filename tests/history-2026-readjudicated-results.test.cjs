'use strict';
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'), p=n=>path.join(root,n);
const read=()=>JSON.parse(fs.readFileSync(p('assets/history-2026-readjudicated-results.json'),'utf8'));
test('readjudication is separately dated, limited to exactly three aggregate scopes, and sourced',()=>{
 const d=read();
 a.equal(d.electionDate,'2026-11-28');a.equal(d.decisionDate,'2026-12-18');
 a.equal(d.sourceUrl,'https://web.cec.gov.tw/central/article/66717');
 a.deepEqual(Object.keys(d.contests),['mayor:10009','mayor:10015','council:66000:04']);
 a.deepEqual(Object.values(d.contests).map(x=>x.granularity),['county','county','district']);
 for(const c of Object.values(d.contests)){a.equal(c.jurisdictionTurnout,null);a.equal(c.lowerLevelReturns,null);a.notEqual(c.initialLabel,c.recountLabel)}
});
test('all 17 readjudicated values match the CEC rows, without deriving turnout',()=>{
 const c=read().contests;
 a.deepEqual(Object.values(c).map(x=>x.rows.map(y=>y.readjudicatedVotes)),[[3110,178188,178338,2814],[41006,62548,62786,621],[5139,9791,22816,18428,216,13348,24644,11068,11383]]);
 a.deepEqual(Object.values(c).map(x=>x.rows.filter(y=>y.elected).length),[1,1,5]);
 for(const rows of Object.values(c).map(x=>x.rows)) a.deepEqual(rows.map(x=>x.ballotNumber),rows.map((_,i)=>i+1));
});
test('compare by stable candidate ID; each opening value and winner stays unchanged',()=>{
 const opened=JSON.parse(fs.readFileSync(p('assets/history-2026.json'),'utf8'));
 for(const [id,c] of Object.entries(read().contests)){
  const original=opened.candidacies.filter(x=>x.contest_id===id);
  a.equal(c.rows.length,original.length);
  for(const x of c.rows){
   const o=original.find(a=>a.candidacy_id===x.candidateId);
   a.ok(o);a.deepEqual([Number(o.ballot_number),o.candidate_name_official,o.votes,o.elected_official],[x.ballotNumber,x.name,x.initialVotes,x.elected]);
  }
 }
});
test('spreadsheet export is the same 17 rows and contains no unpublished ballot field',()=>{
 const d=read(), csv=fs.readFileSync(p('assets/history-2026-readjudicated-results.csv'),'utf8');
 a.ok(csv.startsWith('\uFEFF'));
 const lines=csv.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 a.equal(lines.shift(),'场次,统计范围,号次,候选人,初次开票,重计后审定,差值,当选状态,审定日期,来源');
 const exp=Object.values(d.contests).flatMap(c=>c.rows.map(x=>[c.label,c.granularity==='county'?'全县':'全选区',x.ballotNumber,x.name,x.initialVotes,x.readjudicatedVotes,x.readjudicatedVotes-x.initialVotes,x.elected?'当选':'未当选',d.decisionDate,d.sourceUrl].join(',')));
 a.deepEqual(lines,exp);
 a.doesNotMatch(csv+JSON.stringify(d),/领票未投|已领未投|issued_not_cast/);
});
