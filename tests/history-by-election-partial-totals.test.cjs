'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const asset=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/history-by-elections.json'),'utf8'));
const report=JSON.parse(fs.readFileSync(path.join(__dirname,'../reports/by-election-completeness.json'),'utf8'));
test('secondary by-election totals remain provisional and are never treated as complete turnout',()=>{
 const B=require('../history-by-election-core.js'),g=require('../sources/history-by-election-gazette-returns.json');
 const cases=[
 ['by:township:2008-05-11:台北县:瑞芳鎮',14115],
 ['by:council:2000-11-19:高雄市:indigenous',2067]
 ];
 for(const [id,total] of cases){
  const rows=asset.contests.filter(c=>c.id===id);assert.equal(rows.length,1);const c=rows[0],p=c.partial_turnout;
  assert.equal(c.candidates.reduce((s,v)=>s+v.votes,0),total);
  assert.equal(p.valid,total);assert.equal(p.validSource.primaryVerified,false);
  assert.equal(c.turnout,null);assert.equal(p.ballots,null);assert.equal(p.invalid,null);
  assert.deepEqual(p,g[id].partial_turnout);assert.deepEqual(B.validate({...asset,contests:[c]}),[]);
  const overview=B.overviewData([c]).overview;assert.equal(overview.validVotes,total);assert.ok(overview.partial.validVotes);assert.equal(overview.turnout,null);assert.ok(overview.partial.validRate);
  for(const mutate of [x=>x.partial_turnout.valid++,x=>x.partial_turnout.validSource.primaryVerified=true,x=>x.partial_turnout.invalid=0,x=>x.partial_turnout.ballots=total,x=>x.partial_turnout.reportedTurnoutPercent=50,x=>x.partial_turnout.validSource.values[0]++,x=>x.result_source_status='verified']){
    const bad=structuredClone(c);mutate(bad);assert.ok(B.validate({...asset,contests:[bad]}).length);
  }
  const a=report.records.find(x=>x.id===id);assert.equal(a.turnout,'pending');assert.equal(a.partialTurnout,true);assert.notEqual(a.status,'core');
 }
 const y=asset.contests.find(c=>c.id==='by:township:1996-04-21:宜兰县:宜蘭市'),p=y.partial_turnout;
 assert.equal(y.turnout,null);assert.equal(p.status,'secondary-primary-pending');assert.equal(p.ballots,29582);assert.equal(p.valid,29315);assert.equal(p.invalid,267);assert.equal(p.valid+p.invalid,p.ballots);assert.equal(p.mainIndependentVisualReview,false);
 assert.deepEqual(p,g[y.id].partial_turnout);assert.deepEqual(B.validate({...asset,contests:[y]}),[]);
 const ya=B.completeness({...asset,contests:[y]}).records[0];assert.equal(ya.turnout,'pending');assert.equal(ya.sourceReview,'pending');assert.notEqual(ya.status,'core');
 const k=asset.contests.find(c=>c.id==='by:township:2003-06-28:金门县:金湖鎮');assert.equal(k.partial_turnout.valid,null);assert.equal(k.partial_turnout.invalid,null);
});
test('Pingtung later service sources alone do not certify the initial by-election result',()=>{
 const B=require('../history-by-election-core.js'),proof=require('../reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json');
 for(const [district,name] of [[5,'楊嘉慶'],[8,'潘裕隆'],[9,'包金蓮']]){
  const id='by:council:1999-09-26:屏东县:'+district,c=asset.contests.find(c=>c.id===id),e=proof.contests.find(z=>z.id===id);
  const x=c.partial_candidate_returns.rows.find(x=>x.name===name);assert.equal(x.laterServiceCorroboration.researchPR,561);
  assert.equal(x.laterServiceCorroboration.scope,'later service only; not initial election result');
  assert.equal(x.elected,true);assert.ok(e.rows.some(r=>r[0]===name));assert.equal(x.winnerSource,proof.sources.council14.url);assert.notEqual(x.winnerSource,x.laterServiceCorroboration.source);
  assert.equal(x.winnerAdjudicationEvidenceReport,'reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json');
  assert.equal(x.winnerSourceStatus,'official-council-supplemental-announcement-crosschecked');
  assert.equal(c.partial_candidate_returns.winnerAdjudication.officialAnnouncementAttachmentLocated,false);
  for(const key of ['votes','number','party','incumbent'])assert.equal(x[key],null);
  const bad=structuredClone(c);delete bad.partial_candidate_returns.winnerAdjudication;assert.ok(B.validate({...asset,contests:[bad]}).some(v=>v.includes('屏东补选当届当选人证据无法对账')));
 }
});
