'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),T=require('../history-trends.js');
const s={year:2024,elections:[{office:'legislative',election_id:'e'}],contests:[{election_id:'e',contest_id:'p',electorate:'plains',seats:3}],candidacies:[1,2,3,4].map(i=>({contest_id:'p',ballot_number:i,candidate_name:'人'+i,party_name:i===4?'乙党':'甲党',elected_official:i<4,votes:null}))};
const model={matchesOfficial:true,totalAssigned:34,parties:[{party:'甲党',seats:20},{party:'乙党',seats:14}]};
test('national minority seat trends require statutory quota and verified winner identity, independently of votes',()=>{
 const r=T.legislativeBallotSeats(s,'plains');assert.equal(r.complete,true);assert.equal(r.total,3);assert.equal(r.parties['甲党'],3);assert.equal(r.parties['乙党'],0);
 for(const bad of [{...s,candidacies:s.candidacies.slice(1)},{...s,candidacies:[...s.candidacies,{...s.candidacies[0]}]},{...s,candidacies:s.candidacies.map((r,i)=>i===0?{...r,party_name:'—'}:r)},{...s,contests:[{...s.contests[0],seats:2}]},{...s,contests:[]}])assert.equal(T.legislativeBallotSeats(bad,'plains').complete,false);
 const cache=T.createLegislativeTrendCache({buildList:()=>model});assert.equal(cache.read(s,{electorate:'plains',county:'',level:'county'}).seats[0].total,3);
});
test('unverified party-list allocation is missing, not a complete zero-seat result',()=>{
 const good=T.legislativeBallotSeats(s,'party',model);assert.equal(good.complete,true);assert.equal(good.total,34);assert.equal(good.parties['乙党'],14);
 for(const bad of [null,{...model,matchesOfficial:false},{...model,totalAssigned:33},{...model,parties:[{party:'甲党',seats:33}]},{...model,parties:[{party:'—',seats:34}]}]){const r=T.legislativeBallotSeats(s,'party',bad);assert.equal(r.complete,false);assert.equal(r.total,null);assert.equal(Object.keys(r.parties).length,0)}
 const cache=T.createLegislativeTrendCache({buildList:()=>({...model,matchesOfficial:false})});assert.equal(cache.read(s,{electorate:'party',county:'',level:'county'}).seats[0].complete,false);
 const old=T.legislativeBallotSeats({...s,year:1992},'party',{...model,totalAssigned:36,parties:[{party:'甲党',seats:36}]});assert.equal(old.total,36);
});
