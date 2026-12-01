'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {scan,scanCouncilTownCoverage,scanCouncilTownProfiles,scan1994TownshipQueue}=require('../scripts/audit_data_completeness_core.cjs');
test('placeholder parties remain missing while independent candidates are valid',()=>{
 const e={election_id:'1994-council',office:'council',year:1994},d={contest_id:'a',election_id:e.election_id,county_name:'甲县',district_name:'第1选举区',electorate:'regional',seats:1,reserved_seats:0,scope_names:['甲乡'],registered_voters:100,ballots_cast:90,valid_votes:90,invalid_votes:0};
 const p={contest_id:'a',candidate_name:'甲',gender:'男',incumbent_at_election:false};
 const candidacies=['政党资料缺失','政黨資料缺失','无党籍','中国国民党'].map((party_name,i)=>({...p,candidacy_id:String(i),ballot_number:String(i+1),party_name,votes:[30,20,15,25][i],elected_official:i===0}));
 const r=scan({elections:[e],contests:[d],candidacies,rows:[]},1994,'local','fixture');
 assert.deepEqual(r.issues.filter(x=>x.fields==='party').map(x=>x.id),['0','1']);assert.equal(r.issues.length,2);
});
test('council town breakdown missing is separate from full primary result',()=>{
 const e={election_id:'1994-council',office:'council'},d={contest_id:'a',election_id:e.election_id,county_name:'甲县',district_name:'第1选举区',electorate:'regional',election_date:'1994-01-29'};
 const r=scanCouncilTownCoverage({year:1994,elections:[e],contests:[d,{...d,contest_id:'b'},{...d,contest_id:'old',election_date:'1993-01-01'}]}, {a:{rows:[{}]}},'fixture');
 assert.equal(r.issues.length,1);assert.equal(r.issues[0].id,'b');assert.equal(r.issues[0].fields,'council_town_returns');assert.deepEqual(r.coverage[0].geographyGroups,{expectedContests:2,missingContests:1});
});

test('town turnout statistics are distinct from candidate vote coverage',()=>{
 const s={year:2002,elections:[{office:'council',election_id:'e'}],contests:[{election_id:'e',contest_id:'d',county_name:'甲县',district_name:'第1区'}]};
 const a={d:{rows:[{town:'甲乡',votes:30},{town:'甲乡',votes:20},{town:'乙乡',votes:40},{town:'丙乡',votes:12}],town_profiles:[{town:'甲乡',valid_votes:50,invalid_votes:1,ballots_cast:51,registered_voters:60},{town:'丙乡',valid_votes:13,invalid_votes:1,ballots_cast:14,registered_voters:15}]}};
 const r=scanCouncilTownProfiles(s,a,'fixture');
 assert.deepEqual(r.issues.map(x=>[x.name,x.status]),[['乙乡','partial'],['丙乡','conflict']]);
 assert.match(r.issues[0].note,/valid_votes=40/);
 assert.deepEqual(r.coverage[0].geographyGroups,{expectedTownProfiles:3,completeTownProfiles:1,incompleteTownProfiles:2,partialTownProfiles:1,knownTownFieldCounts:{registered_voters:1,ballots_cast:1,valid_votes:2,invalid_votes:1}});
});
test('1994 pending roster counts actual towns once and rejects stale queue',()=>{
 const a={counties:[{county:'甲县',districts:[{town:'甲乡'}]}]};
 const q={expected:2,with_candidate_returns:1,missing_complete_candidate_returns:1,tasks:[{county:'甲县',town:'乙乡',known:['winner_record']}]};
 const r=scan1994TownshipQueue(a,q);
 assert.equal(r.issues.length,1);assert.equal(r.issues[0].district,'乙乡');assert.equal(r.issues[0].status,'partial');
 assert.throws(()=>scan1994TownshipQueue(a,{...q,tasks:[{county:'甲县',town:'甲乡',known:[]}]}),/不一致/);
});
