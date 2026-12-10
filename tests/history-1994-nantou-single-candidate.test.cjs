const {test}=require('node:test');
const assert=require('node:assert/strict');
const a=require('../assets/history-local-1994.json');
const raw=require('../sources/history-1994-township.json');
const q=require('../reports/1994-township-backfill-queue.json');
test('1994 Nantou two independently scoped one-candidate returns retain derived evidence',()=>{
 for(const [town,name,votes,registered,cast,invalid,gender] of [['水里乡','沈吉田',10624,17232,11792,1168,null],['信义乡','全文盛',7403,11360,8095,692,'男']]){
  const cs=a.contests.filter(c=>c.election_id==='1994-township'&&c.county_name==='南投县'&&c.district_name===town);assert.equal(cs.length,1);const c=cs[0];
  const rows=a.candidacies.filter(x=>x.contest_id===c.contest_id);assert.equal(rows.length,1);const x=rows[0];
  assert.deepEqual([c.registered_voters,c.ballots_cast,c.valid_votes,c.invalid_votes],[registered,cast,votes,invalid]);assert.equal(cast,votes+invalid);assert.equal(x.candidate_name,name);assert.equal(x.ballot_number,'1');assert.equal(x.votes,votes);assert.equal(x.gender,gender);assert.equal(x.elected_official,true);assert.equal(x.ballot_number_source.method,'statutory_single_candidate_number_inference');assert.equal(c.turnout_derivation.method,'single_candidate_vote_sum_and_ballot_difference');
 }
 assert.equal(raw.counties.find(x=>x.county==='南投縣').contest_count,2);assert.equal(q.with_candidate_returns,105);assert.equal(q.missing_complete_candidate_returns,214);assert.equal(q.tasks.length,214);assert.deepEqual(raw.partial_counties,a.partialTownshipReturns);
});
