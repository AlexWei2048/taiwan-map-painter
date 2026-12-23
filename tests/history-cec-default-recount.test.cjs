const A=require('node:assert/strict'),test=require('node:test'), Core=require('../history-core.js'), R=require('../history-cec-2026-recount.js');
const base=require('../assets/history-2026.json'), data=require('../assets/history-2026-readjudicated-results.json');
test('Certified results are the default at the three exact geographic levels without replacing original files',()=>{
 const view=R.applyPublished(base);
 for(const [id,cert] of Object.entries(data.contests)){
  const office=id.split(':')[0],summary=Core.filter(Core.index(view),{year:2026,office,contestId:id}).summaries[0];
  A.equal(summary.contest.tally_basis,'certified_recount');
  A.equal(summary.validVotes,cert.rows.reduce((sum,x)=>sum+x.readjudicatedVotes,0));
  A.equal(summary.contest.ballots_cast,null); A.equal(summary.turnout,null);
  A.equal(summary.contest.invalid_votes,cert.courtStatistics?.invalidVotes??null);
  if(cert.courtStatistics)A.deepEqual(summary.contest.invalid_votes_source,{kind:'court_recount_reported_invalid',url:cert.courtStatistics.source,date:cert.courtStatistics.publicationDate,pdfSHA256:cert.courtStatistics.pdfSHA256});else A.equal(summary.contest.invalid_votes_source,null);
  for(const e of cert.rows){
   const s=summary.candidacies.find(x=>x.candidacy_id===e.candidateId),old=base.candidacies.find(x=>x.candidacy_id===e.candidateId);
   A.deepEqual([s.votes,s.elected_official,old.votes],[e.readjudicatedVotes,e.elected,e.initialVotes]);
   A.equal(s.vote_share,100*e.readjudicatedVotes/summary.validVotes);
   for(const [i,r] of base.rows.entries()){
    if(r.candidateId!==e.candidateId)continue;
    A.equal(view.rows[i].votes,r.level===cert.granularity?e.readjudicatedVotes:r.votes);
    A.equal(view.rows[i].tally_basis,r.level===cert.granularity?'certified_recount':'original_opening');
   }
  }
  A.equal(R.verified(view,{year:2026,level:cert.granularity,contestId:id}).rows.length,cert.rows.length);
 }
 A.equal(R.applyPublished(view),view);
 A.equal(R.usesOpeningSnapshot(view,base),true);
 A.equal(R.usesOpeningSnapshot(view,structuredClone(base)),false);
});
test('Candidate discrepancies, duplicate scope rows and absent exact levels fail closed for the affected contest only',()=>{
 const bad=structuredClone(base),id='mayor:10009';
 bad.rows.find(x=>x.level==='county'&&x.candidateId===id+':001').votes++;
 const view=R.applyPublished(bad);
 A.equal(view.candidacies.find(x=>x.candidacy_id===id+':001').votes,178184);
 A.equal(view.candidacies.find(x=>x.candidacy_id==='mayor:10015:001').votes,62786);
 const dup=structuredClone(base);dup.rows.push(dup.rows.find(x=>x.level==='county'&&x.candidateId===id+':001'));
 A.equal(R.applyPublished(dup).candidacies.find(x=>x.candidacy_id===id+':001').votes,178184);
 A.equal(R.verified(view,{year:2026,level:'town',contestId:id}),null);
});

test('court-published invalid totals do not derive cast or mix into original smaller scopes',()=>{const v=R.applyPublished(base);const ids={'mayor:10015':2993,'council:66000:04':1806,'mayor:10009':null};for(const [id,n] of Object.entries(ids)){const c=v.contests.find(c=>c.contest_id===id),o=base.contests.find(c=>c.contest_id===id);A.equal(c.invalid_votes,n);A.equal(c.ballots_cast,null);A.notEqual(o.invalid_votes,n);if(n!==null)A.equal(R.verified(v,{year:2026,level:data.contests[id].granularity,contestId:id}).courtInvalid.invalidVotes,n);}});
