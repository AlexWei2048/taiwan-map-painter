'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),path=require('node:path'),{execFileSync}=require('node:child_process');
const core=require('../history-by-election-core.js'),data=require('../assets/history-by-elections.json');
const id='by:council:2007-12-22:台中市:7',get=d=>d.contests.find(c=>c.id===id);
test('2007 Taichung joint return retains source label and candidate totals',()=>{
 const c=get(data),t=c.town_results.find(t=>t.name==='中西區');
 a.deepEqual(t.reporting_group.members.map(m=>m.electorate),[14,83]);a.equal(t.turnout.electorate,97);a.equal(t.turnout.ballots,13);a.deepEqual(t.candidates.map(r=>r.votes),[11,2]);a.equal(t.code,null);
 a.equal(c.town_results.length,7);a.ok(c.town_results.every(t=>t.candidates[0].party==='無黨籍'));a.deepEqual(c.candidates.map(r=>r.votes),[211,273]);a.deepEqual(core.validate(data),[]);
 const bad=structuredClone(data);get(bad).town_results[0].reporting_group.members[0].electorate++;
 a.ok(core.validate(bad).some(e=>String(e).includes('共同汇报组')));
});
test('Independent 2007 joint-return original transcription reconciles',()=>execFileSync('python3',[path.resolve(__dirname,'../sources/history-expansion/research/2007-taichung-council-by-election-d7-geography/verify.py')],{cwd:path.resolve(__dirname,'..'),stdio:'pipe'}));
