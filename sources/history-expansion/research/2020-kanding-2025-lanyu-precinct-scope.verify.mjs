import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const [e,k,l,m]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p)));
const sourceRows=[k.kanding.rows,l.lanyu.precinctRows];
for(const [i,{stations,contestId}] of e.precinctScopes.entries()){
 const rows=sourceRows[i];
 const ids=stations.map(x=>x.precinct);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(ids, rows.map(x=>x.precinct));
 const contest=m.contests.find(x=>x.id===contestId);
 assert.ok(contest);
 for(const key of ['valid','invalid','ballots','electorate']) assert.equal(rows.reduce((s,x)=>s+x[key],0),contest.turnout[key]);
 for(const c of contest.candidates) assert.equal(rows.reduce((s,x)=>s+(x.candidateVotes?.[c.number-1]??x['vote'+c.number]),0),c.votes);
 assert.equal(contest.precinctScopeEvidence??null,null);
}
for(const n of e.winnerNotices){
 const c=m.contests.find(x=>x.id===n.contestId);
 assert.equal(c.winnerAnnouncement??null,null);
 const w=c.candidates.find(x=>x.elected);
 assert.deepEqual([w.name,w.gender,w.party,w.votes],[n.name,n.gender,'無黨籍',n.votes]);
}
assert.equal(e.precinctScopes[0].stations[3].village,'園寮村');
assert.equal(e.precinctScopes[0].stations[3].venueTown,'南州鄉');
console.log('16 station IDs, 2 contest balances and 1 winner match; no duplicate scope/notice in baseline.');
