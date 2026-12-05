'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const p=require('../assets/history-provincial-council-1994.json');
const original=require('../reports/history-expansion-provincial-council-1994-yilan-original-audit.json');
const archive=require('../sources/history-expansion/national-assembly-yilan-1991-1996-official.json');
const a=require('../sources/history-expansion/national-assembly-1991-seat-distribution-staging.json');
const regional=require('../sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json');
const minority=require('../sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json');
const lists=require('../sources/history-expansion/national-assembly-1996-list-roster-staging.json');
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
test('Yilan 1994 provincial council original confirms 48 candidate-township cells without changing votes',()=>{
 const c=p.contests.find(t=>t.contest_id===original.contestId);
 const district=p.candidacies.filter(t=>t.contest_id===original.contestId);
 const town=p.rows.filter(t=>t.contest_id===original.contestId&&t.level==='town');
 assert.equal(c.election_date,original.election_date);assert.equal(town.length,48);assert.equal(original.towns.length,12);assert.equal(district.length,4);
 for(const x of original.candidates){
  const z=district.find(t=>+t.ballot_number===x.number);
  assert.deepEqual([z.candidate_name_official,z.gender,z.elected_official,z.votes,z.party_name],[x.name,x.gender,x.elected,x.votes,x.printed_party==='無'?'无党籍':x.printed_party]);
  assert.equal(sum(original.towns,t=>t.votes[x.number-1]),x.votes);
  for(const t of original.towns)assert.equal(town.find(v=>norm(v.town)===norm(t.town)&&+v.number===x.number).votes,t.votes[x.number-1]);
 }
 assert.equal(sum(original.candidates,c=>c.votes),232350);assert.equal(c.valid_votes,232350);
 const cvr=C.analyze(p,'provincial-council',norm);
 const yi=C.matrixEntry(cvr,'宜兰县',1994,'provincial-council');
 assert.equal(yi.rosterVerified,true);assert(yi.verificationReports.some(n=>n.includes('1994-yilan-original')));
});
test('Yilan 1996 uses official corrected gender, not the immutable source variant or altered votes',()=>{
 const fixed=C.adjudicateYilanAssembly1996(regional,archive.audit1996),base=regional.districts.find(d=>d.code==='03|002|01'),slice=fixed.districts.find(d=>d.code===base.code);
 assert.equal(base.candidates[0].gender,'女');assert.equal(slice.candidates[0].gender,'男');assert.equal(slice.candidates[0].genderSourceVariant,'女');
 assert.equal(slice.candidates[0].votes,4768);assert.match(slice.candidates[0].genderSource,/#page=1$/);
 assert.deepEqual(slice.towns,base.towns);assert.deepEqual(slice.candidates.slice(1),base.candidates.slice(1));
 assert.throws(()=>C.adjudicateYilanAssembly1996(regional,{...archive.audit1996,differences:[{...archive.audit1996.differences[0],number:2}]}));
 const cvr=C.earlyAssemblyOfficialCoverage({year:1996,regional,minority,lists},archive,norm);
 const yi=C.matrixEntry(cvr,'宜兰县',1996,'national-assembly');assert.equal(yi.status,'core');
 assert.equal(cvr.all.status,'conflict');assert(cvr.all.coverageNotes.some(n=>n.includes('山地选区候选人性别')));assert(yi.coverageNotes.some(n=>n.includes('性别为男')));
});
test('Yilan 1991 original images preserve the actual 100-vote source conflict',()=>{
 const cvr=C.earlyAssemblyOfficialCoverage(a,archive,norm);
 const d=archive.archive1991.districts[0];assert.equal(sum(d.towns,t=>t.votes.find(v=>v.number===5).votes),24321);assert.equal(d.candidates.find(c=>c.number===5).votes,24421);
 assert.equal(C.matrixEntry(cvr,'宜兰县',1991,'national-assembly').status,'conflict');
});
