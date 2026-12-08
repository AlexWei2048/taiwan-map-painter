"use strict";
const assert = require("node:assert/strict");
const e = require("./evidence.json");
const add = (a,b) => a.map((v,i)=>v+b[i]);
const sum = (a) => a.reduce((n,v)=>n+v,0);
for (const [type, s] of Object.entries(e.buckets)) {
  assert.equal(Object.keys(s.countyRows).length,22);
  const province = Object.entries(s.countyRows).filter(([k])=>k!=="台北市").map(([,v])=>v.thesis).reduce(add,[0,0,0]);
  assert.deepEqual(province,s.province.profile);
  const city = s.kaohsiung;
  assert.equal(city.thesisAppendixPrintedProfile.filter(v=>v!==null).length,0);
  assert.equal(sum(s.national.votes),s.national.profile[2]);
  const derived = s.national.profile.map((v,i)=>v-province[i]-s.countyRows["台北市"].thesis[i]-(s.outsideProvinceExisting?.profile[i]??0));
  const [registered,cast,valid] = derived;
  assert.deepEqual([...derived,cast-valid],city.derivedCandidateProfile);
  assert.equal(registered,city.thesisChapterPrintedRegistered);
  assert.equal(valid,sum(city.thesisAppendixCandidateVotes));
  const r=city.thesisChapterPrintedTurnoutPercentTimes100;
  const fits=n=>2*10000*n >= (2*r-1)*registered && 2*10000*n < (2*r+1)*registered;
  const compatible=Array.from({length:registered+1},(_,n)=>n).filter(fits);
  assert.deepEqual(compatible,[cast]);
  const countyDelta=Object.values(s.countyRows).map(x=>x.thesis.map((v,i)=>v-x.main[i])).reduce(add,[0,0,0]);
  const [regDelta]=countyDelta;
  assert.deepEqual(countyDelta,type==="plains"?[7,0,0]:[27,0,0]);
  assert.deepEqual([regDelta,cast-city.baseline[1],valid-city.baseline[2],cast-valid-city.baseline[3]],type==="plains"?[7,33,0,33]:[27,15,0,15]);
  console.log(type,city.derivedCandidateProfile.join(","),"matches both reconstruction checks");
}
