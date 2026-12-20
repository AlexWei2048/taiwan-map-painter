'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),D=require('../assets/history-local-2014.json');
test('2014 Chiayi East and West retain final votes and report enacted reserved seats separately',()=>{
 const rs=D.contests.filter(x=>x.election_id==='2014-council'&&x.county_name_official==='嘉義市').sort((a,b)=>a.district_number-b.district_number);
 A.deepEqual(rs.map(x=>[x.district_number,x.scope_names,x.seats,x.reserved_seats,x.registered_voters,x.ballots_cast,x.valid_votes,x.invalid_votes]),[[1,['东区'],11,2,95157,65767,64403,1364],[2,['西区'],13,3,112568,81719,80165,1554]]);
 A.equal(D.contests.find(x=>x.election_id==='2014-mayor'&&x.county_name_official==='嘉義市').reserved_seats,0);
});
