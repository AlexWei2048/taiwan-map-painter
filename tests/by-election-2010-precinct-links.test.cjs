'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const load=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const core=require('../history-by-election-core.js');
const manifest=load('assets/history-by-elections.json');
const mirror=load('sources/history-by-election-gazette-returns.json');
const archive=load('reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json');
test('2010 precinct links preserve valid formal records and identify exactly three contests',()=>{
 assert.deepEqual(core.validate(manifest),[]);
 assert.equal(manifest.contests.filter(c=>core.precinctArchiveReference(c)).length,3);
 assert.equal(archive.stations.length,505);
});
for(const summary of archive.summaries){
 test('fixed source and station/town totals '+summary.id,()=>{
  const c=manifest.contests.find(r=>r.id===summary.id),e=c.precinctReturnEvidence,ref=core.precinctArchiveReference(c);
  assert.deepEqual(e,mirror[c.id].precinctReturnEvidence);
  assert.equal(ref.count,summary.stations);
  const rows=archive.stations.filter(z=>z.contest_id===c.id);
  assert.equal(rows.length,summary.stations);
  assert.equal(new Set(rows.map(z=>z.station)).size,rows.length);
  const accumulate=rs=>{const t={electorate:0,ballots:0,valid:0,invalid:0,candidateVotes:e.totals.candidateVotes.map(()=>0)};for(const r of rs){
   const vs=t.candidateVotes.map((_,i)=>r['vote_'+(i+1)]);
   assert.ok(vs.every(v=>Number.isInteger(v)&&v>=0));assert.equal(vs.reduce((a,b)=>a+b,0),r.valid);assert.equal(r.cast,r.valid+r.invalid);assert.ok(r.registered>=r.cast);
   t.electorate+=r.registered;t.ballots+=r.cast;t.valid+=r.valid;t.invalid+=r.invalid;vs.forEach((v,i)=>t.candidateVotes[i]+=v);
  }return t;};
  assert.deepEqual(accumulate(rows),e.totals);
  for(const t of c.town_results)assert.deepEqual(accumulate(rows.filter(r=>r.town===t.name)),{...t.turnout,candidateVotes:t.candidates.slice().sort((a,b)=>a.number-b.number).map(r=>r.votes)});
  for(const patch of [{precinctCount:summary.stations+1},{evidenceReport:'../bad'},{source:'https://example.com/file.pdf#page=1'},{totals:{...e.totals,candidateVotes:[0]}}]){
   const modified={...c,precinctReturnEvidence:{...e,...patch}};
   assert.equal(core.precinctArchiveReference(modified),null);
   assert.ok(core.validate({...manifest,contests:manifest.contests.map(r=>r.id===c.id?modified:r)}).some(x=>x.includes('2010逐所档案引用无法对账')));
  }
 });
}
test('UI links only from whole-contest view, uses safe static archive and parses',()=>{
 const ui=fs.readFileSync(path.join(root,'history-by-election-ui.js'),'utf8');
 assert.doesNotThrow(()=>new Function(ui));
 assert.ok(ui.includes('const archive=!town&&(core.precinctArchiveReference(c)||core.chiayiPrecinctArchiveReference(c));'));
 assert.ok(ui.includes("link.href=archive.path;link.target='_blank';link.rel='noopener noreferrer';"));
 assert.ok(ui.includes('不代表村里票表或历史边界已完整核实'));
});
