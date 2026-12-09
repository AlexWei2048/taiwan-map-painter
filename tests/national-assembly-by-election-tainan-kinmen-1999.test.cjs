const test=require('node:test');
const assert=require('node:assert/strict');
const archive=require('../sources/history-expansion/national-assembly-by-elections-staging.json');
const evidence=require('../sources/history-expansion/research/1999-assembly-tainan-kinmen-scope/evidence.json');
const local=require('../assets/history-local-1998.json');
test('1999 Tainan/Kinmen assembly by-election scope and five cross-election gender fields',()=>{
 assert.equal(archive.status,'source-staging-not-public');
 const rs=evidence.contests.map(c=>{const r=archive.records.find(x=>x.date===evidence.election_date&&x.county===c.county&&x.district===c.district);assert.ok(r);assert.equal(r.seats,c.seats);assert.deepEqual(r.candidates.map(({name,votes,elected})=>({name,votes,elected})),c.candidates);assert.equal(r.candidates.reduce((s,x)=>s+x.votes,0),r.statistics.valid_votes);assert.equal(r.townVotes,null);return r});
 assert.deepEqual(rs[0].towns,['東區','南區','中區','安平區']);assert.equal(rs[0].scopeEvidence.boundaryGeometryVerified,false);assert.equal(rs[1].towns,null);assert.equal(rs[1].registrationEvidence.verification,'research-only corroboration');
 assert.equal(evidence.main_verification.gender.length,5);
 for(const g of evidence.main_verification.gender){const c=rs.find(r=>r.county===g.county).candidates.find(x=>x.name===g.name);const matches=local.candidacies.filter(x=>x.candidate_name_official===g.name);assert.equal(matches.length,1);assert.equal(matches[0].candidacy_id,g.referenceId);assert.equal(c.gender,matches[0].gender);assert.equal(c.incumbent,null);}
 assert.ok(!evidence.main_verification.gender.some(g=>g.name==='蔣月琴')); const jiang=rs[0].candidates.find(c=>c.name==='蔣月琴'); if(jiang.gender!==null){assert.equal(jiang.gender,'女');assert.equal(jiang.genderEvidence.report,'sources/history-expansion/research/1998-1999-assembly-byelection-gender-followup/evidence.json');}assert.equal(rs[1].statistics.registered_voters,null);assert.equal(rs[1].statistics.ballots_cast,null);assert.equal(rs[1].statistics.invalid_votes,null);
});
