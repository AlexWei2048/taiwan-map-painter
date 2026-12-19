'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));
const fields=['electorate','ballots','valid','invalid'];
const id='by:legislative:2023-01-08:台北市:3';
const data=()=>read('assets/historical-by-election-returns/2023-taipei-d3-village-tabulation.json');
const sum=(rows)=>({votes:[0,1,2].map(i=>rows.reduce((n,r)=>n+r.ballotVotes[i],0)),turnout:Object.fromEntries(fields.map(k=>[k,rows.reduce((n,r)=>n+r.turnout[k],0)]))});
test('release is a standalone official village tabulation, not a station or map dataset',()=>{
 const d=data();
 assert.equal(d.publicationStatus,'official-printed-village-download-only');
 assert.equal(d.contestId,id);
 assert.equal(d.nature,'by-election');
 assert.equal(d.ballot,'regional');
 assert.equal(d.mapRenderable,false);
 assert.equal(d.precinctVotes,null);
 assert.equal(d.units.length,62);
 assert.equal(new Set(d.units.map(u=>JSON.stringify([u.townNameAsPrinted,u.villageNameAsPrinted]))).size,62);
 for(const u of d.units){
  assert.deepEqual(Object.keys(u.turnout),fields);
  assert.equal(u.villageOfficialCode,undefined);
  assert(u.pdfPage>=1&&u.pdfPage<=3);
  assert(u.ballotVotes.every(v=>Number.isInteger(v)&&v>=0));
  assert.equal(u.ballotVotes.reduce((x,y)=>x+y,0),u.turnout.valid);
  assert.equal(u.turnout.valid+u.turnout.invalid,u.turnout.ballots);
 }
});
test('all seven fields roll up independently to the two district subtotals and full constituency',()=>{
 const d=data();
 const baseline=read('assets/history-by-elections.json').contests.find(c=>c.id===id);
 for(const [town,n] of [['中山區',42],['松山區',20]]){
  const rows=d.units.filter(u=>u.townNameAsPrinted===town);
  assert.equal(rows.length,n);
  const t=baseline.town_results.find(r=>r.name===town);
  const a=sum(rows);
  assert.deepEqual(a.votes,t.candidates.map(x=>x.votes));
  assert.deepEqual(a.turnout,Object.fromEntries(fields.map(k=>[k,t.turnout[k]])));
 }
 const a=sum(d.units);
 assert.deepEqual(a,d.total);
 assert.deepEqual(a.votes,baseline.candidates.map(x=>x.votes));
 assert.deepEqual(a.turnout,Object.fromEntries(fields.map(k=>[k,baseline.turnout[k]])));
});
