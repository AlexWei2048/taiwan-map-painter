const test=require('node:test');
const assert=require('node:assert/strict');
const {townProfileEvidence,scanCouncilTownProfiles}=require('../scripts/audit_data_completeness_core.cjs');
const d={contest_id:'1994-council-counties:甲县:regional:第1选举区',election_id:'c',scope_names:['甲乡'],valid_votes:80,registered_voters:120};
const rows=[{town:'甲乡',votes:50},{town:'甲乡',votes:30}];
const a={geographic_method:'single_town_scope_identity_from_existing_returns',rows};
test('validated single-town district retains known statistics without declaring a complete source table',()=>{
 const result=townProfileEvidence(d,a,'甲乡',rows);
 assert.deepEqual(result.known,{valid_votes:80,registered_voters:120});
 assert.deepEqual(result.missing,['ballots_cast','invalid_votes']);
 assert.equal(result.fullProfile,false);
});
test('multi-town district does not copy district electorate into one town',()=>{
 const multi=[...rows,{town:'乙乡',votes:5}];
 assert.deepEqual(townProfileEvidence({...d,scope_names:['甲乡','乙乡'],valid_votes:85},a,'甲乡',multi).known,{valid_votes:80});
});
test('source contradictions and invalid returns remain conflicts',()=>{
 for(const p of [{valid_votes:81},{registered_voters:0},{ballots_cast:79},{registered_voters:120,ballots_cast:90,valid_votes:80,invalid_votes:11}]){
  assert.equal(townProfileEvidence(d,{...a,town_profiles:[{town:'甲乡',...p}]},'甲乡',rows).conflict,true);
 }
 assert.equal(townProfileEvidence(d,a,'甲乡',[{town:'甲乡',votes:-1}]).conflict,true);
});
test('complete validated town profile continues to pass; partial remains a task',()=>{
 const source={...a,town_profiles:[{town:'甲乡',registered_voters:120,ballots_cast:90,valid_votes:80,invalid_votes:10}]};
 assert.equal(townProfileEvidence(d,source,'甲乡',rows).fullProfile,true);
 const res=scanCouncilTownProfiles({year:1994,elections:[{office:'council',election_id:'c'}],contests:[d]},{[d.contest_id]:a},'fixture');
 assert.equal(res.issues[0].status,'partial');
 assert.equal(res.coverage[0].geographyGroups.completeTownProfiles,0);
 assert.equal(res.coverage[0].geographyGroups.partialTownProfiles,1);
 assert.equal(res.coverage[0].geographyGroups.knownTownFieldCounts.valid_votes,1);
});
