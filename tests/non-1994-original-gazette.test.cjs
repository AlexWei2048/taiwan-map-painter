'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Party=require('../history-legislative-party.js');
const evidence=require('../sources/non-1994-original-gazette-20261130.json');
test('1998 and 2001 original gazettes restore all seven missing candidate sex fields and two names',()=>{
 for(const year of [1998,2001]){
  const rs=evidence.records.filter(r=>r.year===year);
  const parties=[...new Set(rs.map(r=>r.party))];
  const snapshot={rows:parties.map((party,i)=>({electorate:'party',level:'national',party,votes:1000000-i*100000}))};
  const built=Party.build(year,snapshot);
  for(const r of rs){
   const p=built.parties.find(p=>p.party===r.party);
   assert.ok(p,r.party);
   if(r.category==='nominee'){
    const n=p.winners.find(n=>n.rank===r.rank);
    assert.equal(n.name,r.name);assert.equal(n.gender,r.gender);
   }else{
    assert.equal(p.overseasNominees[r.rank-1],r.name);
    assert.equal(p.overseasGender[r.name],r.gender);
   }
  }
  assert.equal(Party.nominationCount(year),year===1998?101:129);
 }
});
