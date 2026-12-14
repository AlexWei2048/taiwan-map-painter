// Run from repository root: node sources/history-expansion/research/1999-assembly-tainan-kinmen-scope/verify.cjs
const a=require('node:assert/strict');
const p=require('./evidence.json');
const base=require('../../../history-expansion/national-assembly-by-elections-staging.json');
const local=require('../../../../assets/history-local-1998.json');
for (const e of p.contests) {
 const r=base.records.find(b=>b.date===p.election_date&&b.county===e.county&&b.district===e.district);
 a.ok(r);a.equal(r.seats,e.seats);a.deepEqual(r.candidates.map(({name,votes,elected})=>({name,votes,elected})),e.candidates);
 a.equal(e.candidates.reduce((t,c)=>t+c.votes,0),r.statistics.valid_votes);
 a.equal(e.candidates.filter(c=>c.elected).length,e.seats);
}
a.deepEqual(p.contests.find(c=>c.county==='臺南市').scope_names,['東區','南區','中區','安平區']);
a.equal(p.contests.find(c=>c.county==='金門縣').scope_names,null);
a.equal(new Set(p.proposed_candidate_gender.map(x=>x.name)).size,5);
for(const f of p.proposed_candidate_gender.filter(x=>x.reference_id)){
 const matches=local.candidacies.filter(c=>c.candidate_name_official===f.name);
 a.equal(matches.length,1);a.equal(matches[0].candidacy_id,f.reference_id);a.equal(matches[0].gender,f.value);
}
console.log('2 contests reconciled, 4 historical Tainan districts, 4 local-archive identity checks; no new vote totals.');
