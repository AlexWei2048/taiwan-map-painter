'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),H=require('../history-local.js'),C=require('../history-by-election-core.js');
const raw=require('../assets/history-local-1998.json'),sup=require('../assets/history-local-council-supplement.json'),proof=require('../sources/history-expansion/research/1998-metro-council-statutory-notice/evidence.json'),db=require('../assets/history-by-elections.json');
test('1998 metro original notice overrides statutory quota source only for eleven regional districts',()=>{
 const result=H.fillRegionalCouncilQuotas(H.applyCouncilSupplement(raw,sup));
 const rows=proof.council.filter(x=>x.electorate==='regional');assert.equal(rows.length,11);
 for(const row of rows){const c=result.contests.find(x=>x.contest_id===row.contestId);assert.equal(c.seats,row.seats);assert.equal(c.reserved_seats,1);assert.equal(c.reserved_seats_source,proof.sources[0].url);assert.equal(c.reserved_seats_method,'official_notice');assert.deepEqual([...c.scope_names].sort(),[...row.scopeNames].sort());}
 for(const row of proof.council.filter(x=>x.electorate==='indigenous'))assert.equal(result.contests.find(x=>x.contest_id===row.contestId).reserved_seats,0);
});
test('2008 Douliu remaining gender evidence does not upgrade partial return',()=>{assert.deepEqual(C.validate(db),[]);const c=db.contests.find(x=>x.id==="by:township:2008-01-26:云林县:斗六市");const row=c.partial_candidate_returns.rows.find(x=>x.name==='高孟定');assert.equal(row.gender,'男');assert.equal(row.votes,6407);assert.equal(c.candidates,null);assert.equal(c.turnout,null);assert.equal(c.status,'catalog-only');assert.equal(c.partial_candidate_returns.rows.find(x=>x.name==='陳慶興').gender,null);});
