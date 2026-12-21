'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),l=require('../assets/history-legislative-2020.json'),t=require('../assets/history-legislative-turnout-2020.json'),p=require('../assets/history-president-2020.json'),tc=require('../sources/history-expansion/research/2020-taichung-four-ballots/evidence.json'),ph=require('../sources/history-expansion/research/2020-penghu-local-election-night/evidence.json');
test('2020 local originals reconcile exact candidate keys, profiles, and precinct sums',()=>{assert.equal(C.verifyTaichung2020(l,t,tc),true);assert.equal(C.verifyPenghu2020(p,'president',null,ph),true);assert.equal(C.verifyPenghu2020(l,'legislative',t,ph),true);const bad=structuredClone(tc);bad.groups[0].rows[1].candidateOrPartyVotes[0]++;assert.equal(C.verifyTaichung2020(l,t,bad),false);const bad2=structuredClone(ph);bad2.ballots.president.precincts.pop();assert.equal(C.verifyPenghu2020(p,'president',null,bad2),false);const ev={entries:[{year:2020,office:'legislative',county:'台中市',rosterVerified:true},{year:2020,office:'legislative',county:'澎湖县',rosterVerified:true}]};const out=C.append2020LocalOriginals(l,'legislative',ev,t,tc,ph);assert.equal(out.entries[0].geographyVerified,true);assert.notEqual(out.entries[1].geographyVerified,true);assert.notEqual(out.entries[0].sourceVerified,true);});

test('2020 primary proof never certifies a boundary, other ballot, or conflicted coverage',()=>{
 const verified={year:2020,office:'president',county:'澎湖县',rosterVerified:true},unverified={...verified,rosterVerified:false},
 conflict={...verified,sourceConflict:true},unrelated={...verified,year:2024};
 const out=C.append2020LocalOriginals(p,'president',{entries:[verified,unverified,conflict,unrelated]},null,null,ph);
 assert.equal(out.entries[0].geographyVerified,true);
 assert.equal(out.entries[0].boundaryVerified,undefined);
 assert.equal(out.entries[0].sourceVerified,undefined);
 assert.deepEqual(out.entries.slice(1),[unverified,conflict,unrelated]);
});
