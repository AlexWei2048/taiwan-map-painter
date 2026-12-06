// Run from the repo root.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const evidence=require('./registration-and-winners.json');
const d=require(p.resolve('assets/history-local-1994-council.json')).districts.filter(d=>d.county==='連江縣');
const t=require(p.resolve('assets/history-local-1994.json'));
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const reg=evidence.registration, winners=evidence.winners.rows;
assert.equal(reg.rows.length,4);assert.equal(d.length,4);
assert.equal(sum(reg.rows,'council_registered'),reg.printed_county_council_registered);
assert.equal(sum(reg.rows,'township_head_registered'),reg.printed_county_township_head_registered);
assert.equal(reg.printed_county_council_registered,3528);
assert.equal(reg.printed_county_township_head_registered,3514);
assert.equal(reg.council_ballots_cast,null);
assert.equal(reg.council_invalid_votes,null);
assert.equal(winners.length,9);
for (const r of reg.rows){
 const area=d.find(x=>x.number===r.district);
 assert.equal(area.scope,r.raw_area);
 assert.equal(area.registered_voters,r.council_registered);
 assert.equal(area.ballots_cast,null); assert.equal(area.invalid_votes,null);
 const a=area.candidates.filter(x=>x[5]).map(x=>JSON.stringify([area.number,x[1],x[2]])).sort();
 const b=winners.filter(x=>x[0]===r.district).map(x=>JSON.stringify(x)).sort();
 assert.deepEqual(a,b);
}
assert.equal(sum(d,'valid_votes'),2822);
assert.ok(JSON.stringify(t).includes(evidence.registration.source));
console.log('4 council denominators and 9 county-council winners match; raw township and council registries are separate.');
