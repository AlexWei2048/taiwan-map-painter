'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const base='../sources/history-expansion/national-assembly-';
const b={regional:require(base+'1996-regional-raw-reconciled.json'),minority:require(base+'1996-minority-raw-reconciled.json'),lists:require(base+'1996-list-roster-staging.json'),yilan:require(base+'yilan-1991-1996-official.json'),evidence:require(base+'1996-list-election-evidence.json')};
const proof=require('../reports/research-handoffs/20261228-assembly96-nantou-wu-two-terms.json'),paths=A.incumbentEvidencePaths,proofs=paths.slice(0,15).map(x=>require('../'+x)),id='national-assembly:1996:regional:03|008|01:1';
test('source-keyed Nantou Wu two official term witnesses resolve one real unknown candidate only',()=>{
 const original=JSON.stringify(b),old=A.workspaceSnapshot({...b,incumbentEvidence:proofs}),now=A.workspaceSnapshot({...b,incumbentEvidence:[...proofs,proof]});
 assert.deepEqual(A.validate(b),[]);assert.equal(A.incumbentAdjudications(b.regional,proofs).size,44);assert.equal(A.incumbentAdjudications(b.regional,[...proofs,proof]).size,45);
 assert.equal(A.nonIncumbentAdjudications(b.regional,[...proofs,proof]).size,A.nonIncumbentAdjudications(b.regional,proofs).size);
 assert.deepEqual(A.bulletinIdentityReview(b.regional,[...proofs,proof]),A.bulletinIdentityReview(b.regional,proofs));
 const c=old.candidacies.find(x=>x.candidacy_id===id),d=now.candidacies.find(x=>x.candidacy_id===id);
 assert.equal(c.incumbent_at_election,null);assert.equal(d.incumbent_at_election,true);assert.equal(d.incumbent_source_variant,false);assert.equal(d.incumbent_nccu_variant,'Y');assert.equal(d.incumbent_source,proof.document.url);assert.equal(d.incumbent_additional_source,proof.laterOriginal.url);
 const fields=['candidate_name','candidate_name_official','party_name','party_name_official','ballot_number','votes','vote_share','elected_official','official_marker','gender'];for(const f of fields)assert.equal(c[f],d[f]);
 assert.deepEqual(old.candidacies.filter(x=>x.candidacy_id!==id),now.candidacies.filter(x=>x.candidacy_id!==id));assert.deepEqual(old.rows.filter(x=>x.candidacy_id!==id),now.rows.filter(x=>x.candidacy_id!==id));
 const a=old.rows.filter(x=>x.candidacy_id===id),z=now.rows.filter(x=>x.candidacy_id===id);assert.equal(z.length,8);assert.ok(a.every(x=>x.incumbent===null)&&z.every(x=>x.incumbent===true));assert.deepEqual(z.map(x=>[x.level,x.town,x.votes,x.elected,x.party,x.number,x.gender]),a.map(x=>[x.level,x.town,x.votes,x.elected,x.party,x.number,x.gender]));
 assert.deepEqual(now.contests,old.contests);assert.deepEqual(now.townProfiles,old.townProfiles);assert.deepEqual(now.listGroups,old.listGroups);assert.equal(JSON.stringify(b),original);
 const county=x=>x.candidacies.filter(c=>c.contest_id.startsWith('national-assembly:1996:regional:03|008|'));assert.equal(county(old).filter(x=>x.incumbent_at_election!==null).length,2);assert.equal(county(now).filter(x=>x.incumbent_at_election!==null).length,3);assert.equal(county(now).filter(x=>x.incumbent_at_election===null).length,8);
});
test('Nantou proof refuses fabricated dates, other person, altered source or vote',()=>{
 for(const edit of [x=>x.laterOriginal.observed='國民大會第三屆國大代表。',x=>x.termEnd.termEnd='1996-03-01',x=>x.laterOriginal.sha256='0'.repeat(64),x=>x.record.name='李宏裕',x=>x.record.votes++,x=>x.record.nccuRaw='N']){
  const x=structuredClone(proof);edit(x);assert.throws(()=>A.incumbentAdjudications(b.regional,[...proofs,x]),/吴国重/);
 }
 const r=structuredClone(b.regional);r.districts.find(d=>d.code==='03|008|01').candidates.find(c=>c.number===1).votes++;assert.throws(()=>A.incumbentAdjudications(r,[...proofs,proof]),/吴国重/);
});
