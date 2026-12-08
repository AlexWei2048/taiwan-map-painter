const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../history-by-election-core.js');
const asset=require('../assets/history-by-elections.json');
const source=require('../sources/history-by-election-gazette-returns.json');
const ledger=require('../sources/by-election-backfill-research-ledger.json');
test('Chiayi 1997 contemporaneous turnout remains provisional',()=>{const id="by:legislative:1997-11-29:嘉义市:all",c=asset.contests.find(x=>x.id===id),p=c.partial_turnout;assert.equal(c.turnout,null);assert.equal(p.status,'secondary-primary-pending');assert.deepEqual([p.electorate,p.ballots,p.valid,p.invalid,p.reportedTurnoutPercent],[177171,118243,114417,3826,66.74]);assert.equal(p.valid+p.invalid,p.ballots);assert.equal(c.candidates.reduce((n,r)=>n+r.votes,0),p.valid);assert.deepEqual(source[id].partial_turnout,p);const report=core.completeness(core.activeManifest(asset));assert.equal(report.records.find(r=>r.id===id).turnout,'pending');assert.ok(report.tasks.some(t=>t.id===id&&t.field==='turnout'));assert.equal(ledger.tasks[id+'#turnout'].state,'pending');});
