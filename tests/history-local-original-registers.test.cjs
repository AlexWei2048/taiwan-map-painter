'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{matchCounty}=require('../scripts/import_local_original_rosters.cjs');
const ds=[{contest_id:'a',electorate:'regional',district_number:1,district_name:'第1选举区'},{contest_id:'b',electorate:'plains',district_number:2,district_name:'第2选举区'}];
const cs=[{contest_id:'a',candidacy_id:'a1',ballot_number:1,candidate_name:'王明',elected_official:true},{contest_id:'b',candidacy_id:'b1',ballot_number:1,candidate_name:'李明',elected_official:false}];
const rows=[{electorate:'regional',district:1,number:1,name:'王明',elected:true},{electorate:'plains',district:2,number:1,name:'李明',elected:false}];
test('exact scope roster matches',()=>assert.equal(matchCounty(rows,ds,cs,'council').complete,true));
test('same count, wrong district, name, ballot, electorate, winner, or unknown winner never passes',()=>{for(const patch of [{district:2},{name:'王华'},{number:2},{electorate:'mountain'},{elected:false},{elected:null}])assert.equal(matchCounty([{...rows[0],...patch},rows[1]],ds,cs,'council').complete,false)});
test('missing, duplicate, additional rows never pass',()=>{for(const r of [[rows[0]],[rows[0],rows[0]], [...rows,rows[0]]])assert.equal(matchCounty(r,ds,cs,'council').complete,false)});
test('township join requires town name not just candidate and number',()=>{const d=[{...ds[0],district_name:'乌来区'}],r=[{...rows[0],district:'烏來區'}];assert.equal(matchCounty(r,d,[cs[0]],'township').complete,true);assert.equal(matchCounty([{...r[0],district:'新店区'}],d,[cs[0]],'township').complete,false)});

test('winner discrepancy is accepted only with exact scoped source evidence and votes',()=>{const r=[{...rows[0],elected:false},rows[1]],c=[{...cs[0],votes:172},cs[1]],p={year:1994,office:'council',county:'台北市',electorate:'regional',district:1,number:1,name:'王明',registerWinner:false,certifiedWinner:true,votes:172};assert.equal(matchCounty(r,ds,c,'council',{year:1994,county:'台北市',proofs:[p]}).complete,true);assert.equal(matchCounty(r,ds,c,'council',{year:1994,county:'台北市',proofs:[{...p,votes:173}]}).complete,false);});
