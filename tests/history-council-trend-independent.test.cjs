'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),T=require('../history-trends.js');
const contests=[1,2].map(i=>({contest_id:'c'+i,election_id:'e',electorate:'regional',county_name:'台南县',district_name:'第'+i+'选区',seats:1,valid_votes:100}));
const candidacies=contests.flatMap(c=>[1,2].map(i=>({contest_id:c.contest_id,candidacy_id:c.contest_id+'-'+i,ballot_number:i,candidate_name:'人'+i,party_name:i===1?'甲党':'乙党',votes:i===1?60:40,elected_official:i===1})));
const s={year:1994,elections:[{office:'council',election_id:'e'}],contests,candidacies};
const row=s=>T.councilBallotRows(s,{office:'council',county:'台南县',electorate:'regional'})[0];
test('council seats and shares independently verify official outcomes and vote returns',()=>{
 const r=row(s);assert.equal(r.complete,true);assert.equal(r.seatComplete,true);assert.equal(r.seats['甲党'],2);assert.equal(r.parties['甲党'],60);
 for(const altered of [candidacies.map((c,i)=>i===1?{...c,votes:null}:c),candidacies.map((c,i)=>i===1?{...c,party_name:'—'}:c),candidacies.map((c,i)=>i===0?{...c,votes:59}:i===2?{...c,votes:61}:c)]){
  const a=row({...s,candidacies:altered});assert.equal(a.complete,false);assert.equal(a.seatComplete,true);assert.equal(T.councilSeatRow(a).complete,true);assert.equal(T.councilSeatRow(a).parties['甲党'],2);
 }
 const b=row({...s,candidacies:candidacies.map((c,i)=>i===0?{...c,elected_official:false}:c)});
 assert.equal(b.complete,true);assert.equal(b.seatComplete,false);assert.equal(T.councilSeatRow(b).complete,false);assert.equal(b.parties['甲党'],60);
 const unknown=row({...s,candidacies:candidacies.map((c,i)=>i===0?{...c,party_name:'—'}:c)});assert.equal(unknown.seatComplete,false);assert.equal(unknown.complete,false);
 const noQuota=row({...s,contests:contests.map((c,i)=>i===0?{...c,seats:null}:c)});assert.equal(noQuota.seatComplete,false);assert.equal(noQuota.complete,true);
});
test('known incomplete scope does not display a complete seat or vote trend',()=>{
 const r=T.councilBallotRows(s,{office:'council',electorate:'regional'})[0];
 assert.equal(r.complete,false);assert.equal(r.seatComplete,false);assert.equal(T.councilSeatRow(r).complete,false);
});