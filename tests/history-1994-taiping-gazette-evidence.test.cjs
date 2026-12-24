'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {apply}=require('../scripts/apply_1994_taiping_gazette_evidence.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const p=read('reports/1994-taiping-gazette-candidate-evidence-20261202.json');
const a=read('sources/history-1994-township.json'),r=read('assets/history-local-1994.json'),q=read('reports/1994-township-backfill-queue.json'),e=read('reports/coverage-evidence-v2.json'),c=read('assets/history-local-1994-council.json');
test('Taiping later official gazette restores three named candidates without claiming a complete vote return',()=>{
 assert.deepEqual(a.partial_counties,r.partialTownshipReturns);
 const x=a.partial_counties.find(x=>x.county===p.county&&x.winners?.some(w=>w.town===p.town));assert.deepEqual(x,p.yearbook_after_entry??p.subsequent_after_entry??p.after_entry);assert.equal((p.subsequent_after_entry??p.after_entry).other_candidates.find(c=>c.name==='洪皇琳').gender,null);
 assert.equal(x.winners[0].gender,'男');assert.equal(x.winners[0].incumbent_at_election,true);
 assert.equal(x.gazette_named_candidate_count,3);assert.equal(x.candidate_roster_complete,false);assert.equal(x.individual_votes_complete,false);
 assert.deepEqual(x.other_candidates.map(c=>c.name),['洪皇琳','謝扶憲']);
 for(const candidate of x.other_candidates){assert.equal(candidate.elected,false);assert.equal(candidate.incumbent_at_election,false);for(const f of ['votes','ballot_number','party_recommendation'])assert.equal(candidate[f],null);assert.equal(candidate.gender,'男');if(candidate.name==='洪皇琳'){assert.equal(candidate.gender_method,'official_same_election_unanimous_candidate_gender_counts');assert.equal(candidate.gender_source_report,p.yearbook_additional_evidence.source_report);assert.equal(candidate.gender_source_sha256,p.yearbook_additional_evidence.source_sha256);assert.equal(p.yearbook_additional_evidence.candidate_count,3);assert.equal(p.yearbook_additional_evidence.male_candidates,3);assert.equal(p.yearbook_additional_evidence.female_candidates,0)}}
 assert.equal(r.contests.filter(c=>c.election_id==='1994-township').length,105);
 const task=q.tasks.find(t=>t.county===p.county&&t.town===p.town);assert(task.known.includes('other_candidate_record'));assert.equal(task.status,'missing_complete_candidate_returns');
});
test('Taiping replay preserves all unrelated values and refuses later changed source evidence',()=>{
 const once=apply(a,r,q,e,p,c),twice=apply(once.archive,once.runtime,once.queue,once.evidence,p,c);assert.deepEqual(once,twice);
 assert.deepEqual(once.archive,a);assert.deepEqual(once.runtime,r);assert.deepEqual(once.evidence,e);
 assert.deepEqual(once.evidence.entries,e.entries);assert.deepEqual(once.archive.counties,a.counties);
 const bad=structuredClone(a);bad.partial_counties.find(x=>x.county===p.county&&x.winners?.some(w=>w.town===p.town)).other_candidates[0].votes=1;
 const badRuntime=structuredClone(r);badRuntime.partialTownshipReturns=bad.partial_counties;
 assert.throws(()=>apply(bad,badRuntime,q,e,p,c),/refuse later conflicting/);
 const badCouncil=structuredClone(c);badCouncil.districts.find(d=>d.county===p.county&&d.number===7).candidates.find(c=>c[1]==='余文欽')[5]=false;assert.throws(()=>apply(a,r,q,e,p,badCouncil));
});
test('Taiping four winner checks retain a single publication and never certify the whole constituency',()=>{
 const checks=e.verifiedChecks.filter(c=>c.report==='reports/1994-taiping-gazette-candidate-evidence-20261202.json');assert.equal(checks.length,4);assert.equal(new Set(checks.map(c=>c.ballotNumber)).size,4);assert(checks.every(c=>c.kind.startsWith('candidate_elected:')&&c.expected===true));assert.equal(new Set(checks.map(c=>c.source)).size,1);
});
