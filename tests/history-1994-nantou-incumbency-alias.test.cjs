'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs/promises');
const path=require('node:path');
const local=require('../history-local.js');
const evidence=require('../sources/history-1994-nantou-incumbency-alias-20261217.json');
test('1994 Nantou identity crosswalk adds two runtime incumbencies without changing votes or winners',async()=>{
 const reqs=[];
 const shard=await local.loadCycle(1994,'council',async url=>{
  reqs.push(url);
  return {ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',url.split('?')[0]),'utf8'))};
 });
 assert.equal(reqs.filter(x=>/^assets\/history-local-1994-council\.json\?v=[^&]+$/.test(x)).length,1);
 assert.match(local.trendSummarySourceVersion(),/history-local-1994-council\.json\?v=20261224-taoyuan1994-incumbency-v1-keelung1994-gender-v1-keelung1994-wu-baoyu-v1"/);
 assert.ok(reqs.some(x=>x.startsWith('assets/history-local-1994-council.json?v=')&&x.endsWith('-keelung1994-li-cifu-gender-v1')));
 assert.ok(!local.trendSummarySourceVersion().includes('-keelung1994-li-cifu-gender-v1'),'gender-only addition does not invalidate numerical trend summaries');
 assert.equal(local.trendSummarySourceVersion(),JSON.parse(await fs.readFile(path.join(__dirname,'..','assets/history-trend-summary-v1/council-0.json'),'utf8')).sourceVersion);
 const ids=new Set(evidence.rows.map(r=>r.recordId));
 assert.equal(ids.size,2);
 const winners=shard.candidacies.filter(c=>c.contest_id.startsWith("1994-council-counties:南投县:")&&c.elected_official);
 assert.deepEqual([winners.length,winners.filter(c=>c.incumbent_at_election===true).length,winners.filter(c=>c.incumbent_at_election===false).length],[37,14,23]);
 const scope=shard.candidacies.filter(c=>c.incumbent_source?.source_report==='sources/history-1994-nantou-incumbency-alias-20261217.json');
 assert.deepEqual(new Set(scope.map(c=>c.candidacy_id)),ids);
 for(const r of evidence.rows){
  const c=scope.find(c=>c.candidacy_id===r.recordId);
  assert.deepEqual([c.candidate_name_official,c.votes,c.elected_official,c.incumbent_at_election],[r.officialName,r.votes,true,true]);
  const d=shard.contests.find(d=>d.contest_id===c.contest_id);
  assert.equal(d.election_date,evidence.date);
  assert.equal(d.ballots_cast,d.valid_votes+d.invalid_votes);
  assert.equal(d.valid_votes,shard.candidacies.filter(x=>x.contest_id===d.contest_id).reduce((a,x)=>a+x.votes,0));
  assert.equal(c.incumbent_source.source_sha256,evidence.evidence[r.evidence[0]].sha256);
 }
});
