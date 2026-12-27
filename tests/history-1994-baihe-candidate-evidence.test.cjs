'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../sources/history-1994-township.json'),r=require('../assets/history-local-1994.json'),q=require('../reports/1994-township-backfill-queue.json'),p=require('../reports/1994-baihe-judicial-candidate-evidence-20261202.json');
test('Baihe judicial lead preserves unresolved final results',()=>{// Preserve the full original-archive equality check, except the one separately proved
// Dongshi production-only adjudication. The source archive must remain the original null.
const formal=structuredClone(r.partialTownshipReturns);
const findDongshi=rows=>rows.filter(x=>x.county==='臺中縣').flatMap(x=>x.winners||[]).filter(x=>x.town==='東勢鎮'&&x.name==='楊明諭');
const original=findDongshi(a.partial_counties),updated=findDongshi(formal);
assert.equal(original.length,1);assert.equal(updated.length,1);
const originalWinner=original[0],formalWinner=updated[0];
const proofPath='sources/history-expansion/research/1994-dongshi-single-candidate-identity/evidence.json';
const proof=require('../'+proofPath);
assert.equal(originalWinner.votes,null);
assert.equal(formalWinner.votes,28968);
assert.equal(formalWinner.votes,proof.originals[1].row.valid_votes);
assert.equal(proof.originals[0].row.candidate_count,1);
assert.equal(formalWinner.votes_method,'derivedSingleCandidate');
assert.equal(formalWinner.votes_evidence_report,proofPath);
assert.equal(formalWinner.votes_source_sha256,proof.originals[1].sha256);
assert.equal(formalWinner.votes_source_url,proof.originals[1].url);
assert.equal(formalWinner.votes_evidence_tier,'official_single_candidate_valid_votes_with_contemporaneous_name_variant_adjudication');
assert.equal(typeof formalWinner.votes_source_locator,'string');
formalWinner.votes=null;
for(const field of ['votes_evidence_report','votes_evidence_tier','votes_method','votes_source_locator','votes_source_sha256','votes_source_url']){
 assert.equal(Object.hasOwn(originalWinner,field),false);delete formalWinner[field];
}
assert.deepEqual(a.partial_counties,formal);const x=a.partial_counties.find(x=>x.county===p.county&&x.winners?.some(w=>w.town===p.town&&w.name===p.existing_winner));const z=x.other_candidates.filter(c=>c.town===p.town);assert.equal(z.length,1);assert.equal(z[0].name,p.new_campaign_candidate);assert.equal(z[0].candidate_stage,'campaign_documented_final_ballot_unverified');for(const f of ['elected','votes','ballot_number','party_recommendation','gender','incumbent_at_election'])assert.equal(z[0][f],null);assert.equal(x.candidate_roster_complete,false);assert.equal(x.individual_votes_complete,false);const task=q.tasks.find(z=>z.county===p.county&&z.town===p.town);assert.equal(task.status,'missing_complete_candidate_returns');assert(task.known.includes('other_candidate_record'));assert.equal(r.contests.filter(z=>z.election_id==='1994-township').length,105);});
