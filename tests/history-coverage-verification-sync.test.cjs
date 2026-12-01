'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js');
test('Field checks validate effective data, never promote a partial roster to full coverage',()=>{
 const s={year:2024,elections:[{office:'legislative',election_id:'e'}],contests:[{election_id:'e',contest_id:'a',county_name:'甲县',electorate:'regional',district_name:'甲县',seats:1,valid_votes:9,registered_voters:12,ballots_cast:10,invalid_votes:1,scope_names:['甲乡']}],candidacies:[{contest_id:'a',candidacy_id:'a:1',candidate_name:'甲',ballot_number:'1',gender:'男',party_name:'无党籍',incumbent_at_election:false,votes:9,elected_official:true}],rows:[{type:'legislative',electorate:'regional',level:'town',county:'甲县',town:'甲乡',number:'1',name:'甲',votes:9}]};
 const ev={year:2024,office:'legislative',county:'甲县',kind:'regional_votes',label:'有效票',expected:9,source:'https://example.org'};
 const r=C.analyze(s,'legislative',undefined,{evidence:{entries:[],verifiedChecks:[ev]}}).counties[0];
 assert.equal(r.verifiedFieldCount,1);assert.equal(r.sourceState,'partial_verified');assert.equal(r.rosterVerified,false);assert.notEqual(r.status,'recorded');
 const wrong=C.analyze(s,'legislative',undefined,{evidence:{entries:[],verifiedChecks:[{...ev,expected:10}]}}).counties[0];
 assert.equal(wrong.verifiedFieldCount,0);assert.equal(wrong.verificationChecks[0].passed,false);
 const conflict=C.analyze(s,'legislative',undefined,{evidence:{entries:[{year:2024,office:'legislative',county:'甲县',sourceConflict:true}],verifiedChecks:[ev]}}).counties[0];
 assert.equal(conflict.status,'conflict');assert.equal(conflict.verifiedFieldCount,1);
});
test('2020 and 2024 county party ballot profile evidence matches the archived profiles',()=>{
 const e=require('../reports/coverage-evidence-v2.json');
 for(const y of [2020,2024]){
 const p=require('../assets/history-legislative-turnout-'+y+'.json').ballots.party;
 const checks=e.verifiedChecks.filter(x=>x.year===y&&x.kind==='party_profile');
 assert.equal(checks.length,23);
 for(const c of checks)assert.deepEqual(c.expected,c.county==='全部地区'?p.national:p.county[c.county]);
 }
});
