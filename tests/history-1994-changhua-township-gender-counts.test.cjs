const test=require('node:test');const assert=require('node:assert/strict');const s=require('../sources/history-1994-township.json');const a=require('../assets/history-local-1994.json');const q=require('../reports/1994-township-backfill-queue.json');const e=require('../sources/history-expansion/research/1994-changhua-township-gender/evidence.json');
test('1994 Changhua official candidate count by gender and four exact winner gender fields',()=>{
 assert.deepEqual(a.partialTownshipReturns,s.partial_counties);
 const p=s.partial_counties.find(x=>x.county==='彰化縣'&&x.supplement_type==='official_statistical_profile'&&x.profiles.length===26);
 assert.equal(p.source_sha256,e.source.sha256);assert.equal(p.gender_counts_source_report,'sources/history-expansion/research/1994-changhua-township-gender/evidence.json');
 assert.deepEqual(p.profiles.map(x=>[x.town,x.candidate_count,x.male_candidates,x.female_candidates]),e.town_candidate_counts.map(x=>[x.town,x.candidate_count,x.male_candidates,x.female_candidates]));
 assert.deepEqual(['candidate_count','male_candidates','female_candidates'].map(k=>p.profiles.reduce((sum,x)=>sum+x[k],0)),[55,53,2]);
 for(const x of e.new_winner_gender){const rs=s.partial_counties.filter(c=>c.county==='彰化縣').flatMap(c=>c.winners||[]).filter(w=>w.town===x.town&&w.name===x.winner_name);assert.equal(rs.length,1);assert.equal(rs[0].gender,'男');assert.equal(rs[0].gender_method,'official_same_election_unanimous_candidate_gender_counts');assert.equal(rs[0].gender_source_report,'sources/history-expansion/research/1994-changhua-township-gender/evidence.json');assert.equal(p.profiles.find(y=>y.town===x.town).female_candidates,0);}
 assert.equal(q.changhua_gender_counts_review.winner_gender_fields,4);assert.equal(q.with_candidate_returns,105);assert.equal(q.missing_complete_candidate_returns,214);
});
