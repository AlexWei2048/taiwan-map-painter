'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const proof=require('../reports/research-handoffs/20261206-pingtung-1998-2002-original-acceptance.json');
test('Pingtung 1998 and 2002 original vote tables match every production town key, without erasing registration discrepancies',()=>{
 for(const r of proof.records){
  const base=require('../assets/history-local-'+r.year+'.json'),shard=require('../assets/history-council-town-'+r.year+'.json'),profiles=require('../sources/history-council-town-profiles-'+r.year+'.json');
  const contests=base.contests.filter(c=>c.election_id===r.year+'-council'&&c.county_name==='屏东县'),ids=new Map(contests.map(c=>[c.contest_id,c.district_number]));
  a.equal(contests.length,16);
  const v=new Map(),p=new Map();for(const c of shard.contests.filter(c=>ids.has(c.contest_id)))for(const row of c.rows)v.set([ids.get(c.contest_id),row.town,Number(row.ballot_number)].join(':'),row.votes);
  for(const c of profiles.contests.filter(c=>ids.has(c.contest_id)))for(const row of c.town_profiles)p.set([ids.get(c.contest_id),row.town].join(':'),row);
  a.equal(v.size,r.year===1998?691:614);a.equal(r.votes.length,v.size);a.equal(p.size,99);
  const seen=new Set();for(const x of r.votes){const key=[x.district,x.town,x.number].join(':');a.ok(!seen.has(key));seen.add(key);a.equal(v.get(key),x.votes)}
  const checked=new Set(),conflicts=[];for(const x of r.statistics){const row=x.town===null?contests.find(c=>c.district_number===x.district):p.get([x.district,x.town].join(':'));a.ok(row);if(x.town!==null)checked.add([x.district,x.town].join(':'));for(const [field,n] of Object.entries(x.printed)){a.equal(row[field],x.existing[field]);if(n!==row[field])conflicts.push({district:x.district,town:x.town,field,printed:n,existing:row[field]})}}
  a.equal(checked.size,p.size);a.deepEqual(conflicts,r.conflicts);a.equal(conflicts.length,r.year===1998?4:1);
 }
});
test('Sandimen 2002 district 9 correction uses one scope, vote row and statistical row, with unchanged counts',()=>{
 const q=proof.correction,b=require('../assets/history-local-2002.json'),s=require('../assets/history-council-town-2002.json'),p=require('../sources/history-council-town-profiles-2002.json');
 const c=b.contests.find(x=>x.contest_id===q.contestId);a.ok(c.scope_names.includes(q.newTown));a.ok(!c.scope_names.includes(q.oldTown));
 const vs=s.contests.find(x=>x.contest_id===q.contestId).rows; a.equal(vs.filter(x=>x.town===q.newTown).length,1);a.ok(!vs.some(x=>x.town===q.oldTown));const v=vs.find(x=>x.town===q.newTown);a.equal(v.town_official,q.newOfficialTown);a.equal(v.votes,q.votes);
 const ps=p.contests.find(x=>x.contest_id===q.contestId).town_profiles; a.equal(ps.filter(x=>x.town===q.newTown).length,1);a.ok(!ps.some(x=>x.town===q.oldTown));const x=ps.find(x=>x.town===q.newTown);a.deepEqual([x.official_town,x.registered_voters,x.ballots_cast,x.valid_votes,x.invalid_votes],[q.newOfficialTown,q.registered,q.ballots,q.votes,q.invalid]);
});
