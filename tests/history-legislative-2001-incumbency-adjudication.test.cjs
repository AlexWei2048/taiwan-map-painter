const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const L=require('../history-legislative.js');
const evidence=require('../reports/research-handoffs/20261206-legislative-incumbency-acceptance.json');
const meta=require('../assets/history-legislative-candidates.js');
test('2001 eight adjudicated incumbents reach all runtime rows without changing official results',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
 const raw=read('assets/history-legislative-2001.json');
 const snapshot=await L.load(2001,async url=>({ok:true,json:async()=>read(url.split('?')[0])}));
 assert.equal(evidence.adopted.length,8);
 assert.equal(new Set(evidence.adopted.map(r=>r.candidacy_id)).size,8);
 for(const e of evidence.adopted){
  const old=raw.candidacies.find(r=>r.candidacy_id===e.candidacy_id);
  const actual=snapshot.candidacies.find(r=>r.candidacy_id===e.candidacy_id);
  assert.ok(old&&actual,e.candidacy_id); assert.equal(old.incumbent_at_election,null);
  assert.equal(meta[2001].candidates[e.candidacy_id][1],true);
  assert.equal(actual.incumbent_at_election,true); assert.equal(actual.votes,old.votes); assert.equal(actual.elected_official,old.elected_official);
  const contest=snapshot.contests.find(c=>c.contest_id===actual.contest_id);
  const rows=snapshot.rows.filter(r=>r.electorate===contest.electorate&&r.name===actual.candidate_name&&Number(r.number)===Number(actual.ballot_number)&&(r.electorate!=='regional'||r.district===contest.district_name));
  assert.ok(rows.length>0); assert.ok(rows.every(r=>r.incumbent===true),e.candidacy_id);
 }
 assert.equal(evidence.pending.length,7);
});
