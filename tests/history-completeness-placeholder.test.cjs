'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {scan,scanCouncilTownCoverage}=require('../scripts/audit_data_completeness_core.cjs');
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
