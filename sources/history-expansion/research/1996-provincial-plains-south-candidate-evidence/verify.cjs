// node sources/history-expansion/research/1996-provincial-plains-south-candidate-evidence/verify.cjs
const a=require('node:assert/strict');
const e=require('./evidence.json');
const d=require('../1994-1996-provincial-direct-and-by-election/by-election-staging.json');
const r=d.records.find(x=>x.id===e.task_id);
a.ok(r);a.equal(r.date,e.date);a.equal(r.seats,1);a.equal(r.candidates.length,2);
a.equal(r.statistics.registered_voters,44337);a.equal(r.statistics.ballots_cast,16507);
a.equal((100*r.statistics.ballots_cast/r.statistics.registered_voters).toFixed(2),"37.23");
a.deepEqual(r.candidates.map(c=>c.name).sort(), e.candidates.map(c=>c.name).sort());
for(const c of r.candidates){const source=e.candidates.find(x=>x.name===c.name);a.equal(c.gender,source.gender_proposed);a.equal(c.genderEvidence.source,source.source);a.equal(c.genderEvidence.sha256,source.source_sha256);}
for (const c of e.candidates){a.equal(c.gender_proposed,"男"); a.ok(/^[a-f0-9]{64}$/.test(c.source_sha256)); a.ok(!Object.hasOwn(c,"votes")&&!Object.hasOwn(c,"number")&&!Object.hasOwn(c,"party"));}
console.log("2 candidate identities matched; existing turnout reconciled without additions; 2 genders sourced and recorded");
