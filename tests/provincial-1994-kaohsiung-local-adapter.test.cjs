const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-provincial-council.js');
const raw=require('../assets/history-provincial-council-1994.json');
const proof=require('../reports/history-expansion-provincial-council-1994-kaohsiung-minority-original.json');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
test('1994 local minority adapter preserves 27 source towns per ballot and does not allocate county candidate values across conflicting sources',()=>{
 const x=C.kaohsiung1994LocalReporting(raw,proof,norm);
 a.deepEqual(x.groups.map(g=>[g.towns.length,g.candidates.length,g.statistics.ballots_cast]),[[27,3,384],[27,5,4009]]);
 a.deepEqual(x.groups[1].towns[0].votes,[1,0,9,21,77]);
 a.deepEqual(x.groups[1].held.map(k=>[k.countyPrint,k.townAggregate]),[[21,22],[40,39]]);
 a.equal(raw.rows.length,3344);a.equal(raw.townProfiles.length,336);
 const copy=structuredClone(proof);copy.minority[1].towns[0].votes[0]++;
 a.throws(()=>C.kaohsiung1994LocalReporting(raw,copy,norm),/原表/);
});
