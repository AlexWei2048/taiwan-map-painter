'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const p=require('../sources/history-1994-lanyu-council-partial-town-returns-20261202.json');
const archive=require('../assets/history-local-1994-council.json');
const township=require('../sources/history-1994-township.json');
const d=archive.districts.find(x=>x.county===p.county&&x.number===p.district_number&&x.electorate===p.electorate);
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const observed=p.observed_town, rem=p.derived_unallocated_remainder;
test('Lanyu 1994 mountain council four precincts reconcile with printed totals',()=>{
 assert.equal(p.date,'1994-01-29');
 assert.deepEqual(p.precinct_returns.map(r=>r[0]),['椰油村','紅頭村','東清村','朗島村']);
 for(const r of p.precinct_returns){
  assert(r.slice(1).every(v=>Number.isSafeInteger(v)&&v>=0));
  assert(r[1]>=r[2]);assert.equal(r[2],r[3]+r[4]);assert.equal(r[3],r[5]+r[6]);
 }
 const cols=[...fields.map(f=>observed[f]),...observed.candidates.map(c=>c.votes)];
 assert.deepEqual(cols,[1652,1158,1103,55,643,460]);
 for(let i=0;i<cols.length;i++)assert.equal(p.precinct_returns.reduce((n,r)=>n+r[i+1],0),cols[i]);
});
test('Lanyu partial town source matches district candidates and preserves unallocated two-town remainder',()=>{
 assert.deepEqual(d.scope_names,p.scope_names);
 assert.deepEqual(d.scope_names,['蘭嶼鄉','臺東市','綠島鄉']);
 assert.deepEqual(d.candidates.map(c=>[c[0],c[1],c[2],c[5]]),[[1,'郭健平',683,false],[2,'周雅雯',533,true]]);
 assert.deepEqual(observed.candidates.map(c=>[c.ballot_number,c.name]),d.candidates.map(c=>[c[0],c[1]]));
 assert.deepEqual(p.observed_district_note.candidate_votes,d.candidates.map(c=>c[2]));
 for(const f of fields){assert.equal(observed[f]+rem[f],d[f]);assert(rem[f]>=0);}
 assert.deepEqual(rem.candidate_votes,[40,73]);
 observed.candidates.forEach((c,i)=>assert.equal(c.votes+rem.candidate_votes[i],d.candidates[i][2]));
 assert.equal(rem.valid_votes,rem.candidate_votes.reduce((n,v)=>n+v,0));
 assert.equal(rem.ballots_cast,rem.valid_votes+rem.invalid_votes);
 assert(rem.registered_voters>=rem.ballots_cast);
 assert.deepEqual(p.missing_towns.map(t=>t.town),rem.scope_names);
 assert(p.missing_towns.every(t=>fields.every(f=>t[f]===null)&&t.candidate_votes.every(v=>v===null)));
 assert.equal(p.status,'partial_research_staging');
});
test('Reused Lanyu newspaper is not an independent second publication',()=>{
 const old=township.counties.find(c=>c.county===p.county).districts.find(t=>t.town===observed.town);
 assert.equal(old.source_image_url,p.source.image_url);
 assert.equal(old.source_sha256,p.source.prior_image_sha256);
 assert.equal(old.profile[2],1183);
 assert.notEqual(old.profile[2],observed.valid_votes);
});
