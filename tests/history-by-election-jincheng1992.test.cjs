'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const core=require('../history-by-election-core.js');
const manifest=require('../assets/history-by-elections.json');
const source=require('../sources/history-by-election-gazette-returns.json');
const queue=require('../reports/by-election-backfill-queue.json');
const local=require('../assets/history-local-1994.json');
const id='by:township:1992-03-28:金门县:金城鎮';
test('1992 Jincheng has a documented roster but not a complete ticket',()=>{
 const c=manifest.contests.find(x=>x.id===id);assert.ok(c);assert.equal(manifest.contests.filter(x=>x.id===id).length,1);
 assert.equal(c.status,'catalog-only');assert.equal(c.term,5);assert.equal(c.scheduledSeats,1);assert.equal(c.candidates,null);assert.equal(c.turnout,null);
 assert.equal(c.partial_candidate_returns.rosterComplete,true);assert.deepEqual(c.partial_candidate_returns.rows.map(x=>[x.name,x.votes,x.elected,x.incumbent,x.party,x.number]),[['許永鎮',3281,true,false,null,null],['許金象',null,false,false,null,null]]);
 assert.deepEqual(c.partial_candidate_returns,source[id].catalog.partial_candidate_returns);
 assert.ok(queue.records.some(t=>t.taskId===id+'#tickets'));
 assert.deepEqual(core.validate(manifest),[]);
 const bad=structuredClone(c);bad.source_url='https://example.com/fake';assert.ok(core.validate({...manifest,contests:[bad]}).length);
});
test('1994 Kinhu tenure cross-check does not supply missing election results',()=>{
 const w=local.partialTownshipReturns.find(x=>x.county==='金門縣').winners.find(x=>x.name==='蔡福祿');
 assert.equal(w.incumbent_at_election,false);assert.equal(w.votes,3135);assert.equal(w.party_recommendation,undefined);assert.ok(w.incumbent_evidence_report);
});
