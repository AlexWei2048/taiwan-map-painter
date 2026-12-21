'use strict';
const test=require('node:test'),a=require('node:assert/strict'),s=require('../history-cec-2026-recount.js'),opening=require('../assets/history-2026.json');
test('Public recount matches the opening snapshot and only renders the exact certified scope',()=>{
 const q=s.verified(opening,{year:2026,level:'county',contestId:'mayor:10015'});
 a.deepEqual(q.rows.map(r=>r.recountVotes),[41006,62548,62786,621]);a.equal(q.derived,166961);
 a.equal(q.rows.find(r=>r.number===3).openingVotes,63013);
 a.ok(s.verified(opening,{year:2026,level:'district',contestId:'council:66000:04'}));
 a.equal(s.verified(opening,{year:2026,level:'county',contestId:'council:66000:04'}),null);
 for(const level of ['town','village','station','all'])a.equal(s.verified(opening,{year:2026,level,contestId:'mayor:10009'}),null);
 a.equal(s.verified(opening,{year:2022,level:'county',contestId:'mayor:10015'}),null);
 const changed={...opening,candidacies:opening.candidacies.map(x=>x.candidacy_id==='mayor:10015:001'?{...x,votes:x.votes+1}:x)};
 a.equal(s.verified(changed,{year:2026,level:'county',contestId:'mayor:10015'}),null);
});

test('All 17 displayed recount rows equal the dated CEC readjudication and preserve official winners',()=>{
 const proof=require('../sources/history-expansion/research/2026-cec-dec18-recount-readjudication/cec-2026-12-18-recount-candidate.json');
 a.equal(proof.source,'https://web.cec.gov.tw/central/article/66717');
 a.equal(proof.records.reduce((n,c)=>n+c.candidates.length,0),17);
 for(const c of proof.records){
  const q=s.verified(opening,{year:2026,level:c.scope==='县市'?'county':'district',contestId:c.contestId});
  a.deepEqual(q.rows.map(r=>[r.id,r.number,r.openingVotes,r.recountVotes,r.elected]),c.candidates.map(r=>[r.candidacyId,r.ballotNumber,r.initialVotes,r.certifiedRecountVotes,r.officialElected]));
  a.equal(q.derived,c.recountValidVoteSumDerived);
 }
});
