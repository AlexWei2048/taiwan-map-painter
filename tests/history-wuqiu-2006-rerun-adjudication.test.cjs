const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../sources/history-by-election-independent-audit-20261203.json'),e=require('../sources/history-expansion/research/20261211-wuqiu-rerun-turnout-discrepancy/wu-evidence.json'),b=require('../assets/history-by-elections.json');
test('2006 Wuqiu rerun preserves original turnout discrepancy and notice without creating a by-election',()=>{
 const w=a.leads.filter(x=>x.date==='2006-12-23'&&x.nature==='re-election'&&x.county==='金门县');
 assert.equal(w.length,1);const r=w[0],v=r.turnoutAdjudication;
 assert.deepEqual(r.turnout,{electorate:355,ballots:92,valid:91,invalid:1});
 assert.deepEqual(r.candidates.map(x=>x.votes),[26,65]);
 assert.equal(v.value,Number((100*92/355).toFixed(2)));
 assert.equal(v.rawOverviewPercent,Number((100*92/474).toFixed(2)));
 assert.equal(v.rawCountPercent,25.92);assert.equal(v.rawOverviewPercent,e.observations.overview.printedElectorateBasedTurnout);
 assert.deepEqual(r.electionNotice,{date:'2006-11-15',documentNumber:'金選一字第0952650250號',source:e.sources[2].url,kind:'re-election',seats:1,districtScopeOriginal:'烏坵鄉該鄉行政區域為選舉區',pollDate:'2006-12-23'});
 assert(!JSON.stringify(b).includes('by:township:2006-12-23:金门县'));
});
