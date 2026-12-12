'use strict';
const assert=require('node:assert/strict');
function attachPrecincts(dataset,s,layer,info){
 assert.equal(layer.dataset,dataset.id);
 for(const k of ['year','office','ballot'])assert.equal(layer[k],s[k]);
 assert.equal(layer.date,s.electionDate);
 assert.equal(layer.sources.length,2);
 for(const f of layer.sources)assert.ok(s.provenance.some(p=>p.file===f.file&&p.sha256===f.sha256));
 const ids=new Set(),rows=new Set(),cells=new Set();
 for(const u of s.units){
  const records=layer.byUnit[u.id];
  assert.ok(records?.length,u.id);
  u.stationIds=[];u.sourceRows=[];u.sourceGrain='explicit_station_village_mapping';
  const totals=[0,0,0,0],votes=Array(u.votes.length).fill(0);
  for(const [id,row,loc,valid,invalid,cast,registered,counts] of records){
   assert.ok(/^\d+$/.test(id)&&Number(id)>0&&!ids.has(Number(id)));
   assert.ok(Number.isSafeInteger(row)&&row>0&&!rows.has(row));
   assert.equal(counts.length,votes.length);assert.equal(loc.length,counts.length);
   assert.ok([valid,invalid,cast,registered,...counts].every(n=>Number.isSafeInteger(n)&&n>=0));
   assert.equal(counts.reduce((a,b)=>a+b,0),valid);assert.equal(valid+invalid,cast);assert.ok(cast<=registered);
   for(const line of loc){assert.ok(Number.isSafeInteger(line)&&line>0&&!cells.has(line));cells.add(line)}
   ids.add(Number(id));rows.add(row);u.stationIds.push(id);u.sourceRows.push(row);
   [valid,invalid,cast,registered].forEach((n,i)=>totals[i]+=n);
   counts.forEach((n,i)=>votes[i]+=n);
  }
  for(const [cid,n] of u.votes)assert.equal(votes[Number(cid.split(':').at(-1))-1],n,u.id);
  assert.deepEqual(totals,['valid_votes','invalid_votes','ballots_cast','registered_voters'].map(k=>u.statistics[k]),u.id);
 }
 assert.equal(ids.size,info.stations);
 for(const key of ['nccu','taiwanvotes'])if(info[key]?.status==='record')s.verification[key]=info[key];
}
module.exports={attachPrecincts};
