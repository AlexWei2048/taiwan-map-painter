'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const L=require('../history-local.js'),{apply}=require('../scripts/apply_1994_taoyuan_scope_evidence.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const proof=read('reports/1994-taoyuan-council-scope-evidence-20261202.json');
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
test('Taoyuan historic scopes preserve all candidate values and withdraw nine false township assignments',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher),d=s.contests.filter(c=>c.election_id==='1994-council-counties'&&c.county_name==='桃园县');
 const by=await L.loadCouncilTownArchive(s,fetcher);
 assert.equal(d.length,12);assert.equal(s.candidacies.filter(c=>d.some(t=>t.contest_id===c.contest_id)).length,137);
 for(const row of proof.changes){
  const a=d.find(c=>c.district_number===row.number);assert.equal(a.electorate,row.after.electorate);
  const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
  assert.deepEqual(a.scope_names,row.after.scope_names.map(n=>norm(n).replaceAll('臺','台')));
  assert.equal(a.valid_votes,row.valid_votes);assert.ok(a.scope_source.includes('deec531b'));
  const cs=s.candidacies.filter(c=>c.contest_id===a.contest_id);
  assert.equal(cs.reduce((v,c)=>v+c.votes,0),row.valid_votes);
  assert.deepEqual(cs.map(c=>[Number(c.ballot_number),c.candidate_name_official,c.votes,c.gender,c.elected_official]),row.candidates.map(c=>[c[0],c[1],c[2],c[4],c[5]]));
  if(row.number!==11)assert.equal(by[a.contest_id],undefined);
 }
 const withdrawn=proof.withdrawn_town_rows;
 assert.equal(withdrawn.reduce((n,d)=>n+d.candidates.length,0),9);
 assert.equal(withdrawn.reduce((n,d)=>n+d.valid_votes,0),40940);
 assert.equal(withdrawn.reduce((n,d)=>n+d.town_profile.ballots_cast,0),42076);
 assert.equal(withdrawn.reduce((n,d)=>n+d.town_profile.invalid_votes,0),1136);
 assert.equal(withdrawn.reduce((n,d)=>n+d.town_profile.registered_voters,0),59097);
 // Reject source changes instead of silently dropping different records.
 const single=read('sources/history-1994-single-town-council.json');
 single.districts.find(d=>d.county==='桃園縣'&&d.district_number===5).candidates[0].votes++;
 assert.throws(()=>L.assemble1994CouncilTownArchive(s,read('sources/history-1994-municipal-council-town.json'),single),/桃园撤回候选人/);
});
test('Official gazette verifies 59 unique elected names without treating a name variant as an exact match',()=>{
 const e=read('reports/coverage-evidence-v2.json'),checks=e.verifiedChecks.filter(c=>c.report==='reports/1994-taoyuan-council-scope-evidence-20261202.json');
 assert.equal(checks.length,59);assert.equal(new Set(checks.map(c=>c.contest_id+':'+c.ballotNumber)).size,59);
 assert.ok(checks.every(c=>c.kind.startsWith('candidate_elected:')&&c.expected===true));
 assert.ok(!checks.some(c=>c.originalName==='王唯任'||c.originalName==='王惟任'));
 const entry=e.entries.find(c=>c.year===1994&&c.office==='council'&&/桃[园園]/.test(c.county));
 assert.notEqual(entry.rosterVerified,true);
 assert.ok(checks.some(c=>c.contest_id==='1994-council-counties:桃园县:mountain:第12选举区'));
});
test('Taoyuan reviewed-source replay is idempotent and refuses candidate or later geographic changes',()=>{
 const a=read('assets/history-local-1994-council.json'),e=read('reports/coverage-evidence-v2.json');
 const once=apply(a,e,proof),twice=apply(once.archive,once.evidence,proof);
 assert.deepEqual(once,twice);assert.deepEqual(once.archive,a);assert.deepEqual(once.evidence,e);
 const bad=structuredClone(a);bad.districts.find(d=>d.county==='桃園縣'&&d.number===12).candidates[0][2]++;
 assert.throws(()=>apply(bad,e,proof),/candidate values/);
 const scope=structuredClone(a);scope.districts.find(d=>d.county==='桃園縣'&&d.number===5).scope_names=['大溪鎮'];
 assert.throws(()=>apply(scope,e,proof),/refuse later conflicting scope/);
});
