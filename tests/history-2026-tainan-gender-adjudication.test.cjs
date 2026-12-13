'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const data=require('../assets/history-2026.json');
const evidencePath='sources/election-2026/results-staging/official-candidate-gender-correction-20261213.json';
const evidence=require('../'+evidencePath);
test('2026 Tainan district 7 candidate gender matches election bulletin in every result grain',()=>{
 const candidates=data.candidacies.filter(c=>c.candidacy_id===evidence.candidateId);
 const rows=data.rows.filter(r=>r.candidateId===evidence.candidateId);
 assert.equal(candidates.length,1);
 assert.equal(rows.length,2);
 assert.deepEqual(new Set(rows.map(r=>r.level)),new Set(['district','town']));
 const c=candidates[0];
 assert.equal(c.contest_id,'council:67000:07');
 assert.equal(c.candidate_name,'林乃立');
 assert.equal(String(c.ballot_number),'6');
 assert.equal(evidence.adoptedValue,'女');
 assert.equal(evidence.researchPR,799);
 assert.ok(evidence.sources.some(s=>s.page===1&&s.value==='女'&&s.url.includes('eebulletin.cec.gov.tw')));
 for(const r of [c,...rows]){
  assert.equal(r.gender,evidence.adoptedValue);
  assert.equal(r.votes,5192);
 }
 assert.deepEqual(data.provenance.officialCandidateGenderCorrection20261213,{path:evidencePath,count:1,researchPR:799});
});
