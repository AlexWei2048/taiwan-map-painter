const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('Nantou and three precinct scopes preserve source parity and original returns',()=>{
 const a=read('assets/history-by-elections.json'),g=read('sources/history-by-election-gazette-returns.json'),l=read('sources/by-election-backfill-research-ledger.json');
 const n=read('sources/history-expansion/research/2011-2016-nantou-by-election-notices/evidence.json');
 const get=id=>{const r=a.contests.filter(x=>x.id===id);assert.equal(r.length,1);return r[0]};
 const notices=a.contests.filter(x=>[596,597,598].includes(x.winnerAnnouncement?.researchPR));
 assert.equal(notices.length,4);
 for(const c of notices){const e=c.winnerAnnouncement;assert.deepEqual(e,g[c.id].winnerAnnouncement);assert.equal(e.winnerAsPrinted.votes,c.candidates.find(x=>x.elected).votes);if(e.independentReview){assert.equal(e.independentReview.sha256,e.sourceSha256);assert.equal(e.independentReview.visualReview,true);}assert.equal(l.tasks[c.id+'#winner-announcement'].state,e.evidenceLevel==='official-text-checked'||e.independentReview?.visualReview===true?'resolved':'pending');}
 for(const [id,count] of [['by:township:2020-08-22:台中市:和平區',17],['by:township:2020-07-11:屏东县:崁頂鄉',12],['by:township:2025-02-15:台东县:兰嶼鄉',4]]){const c=get(id),e=c.precinctScopeEvidence;assert.equal(e.precinctCount,count);assert.deepEqual(e,g[id].precinctScopeEvidence);assert.equal(l.tasks[id+'#precinct-scope'].state,'pending');}
 const c=get(n.precinctReturn.contestId),e=c.precinctReturnEvidence,rows=n.precinctReturn.rows;
 assert.equal(rows.length,61);assert.deepEqual(e,g[c.id].precinctReturnEvidence);
 rows.forEach((r,i)=>{assert.equal(r.precinct,i+1);assert.equal(r.valid,r.votes1+r.votes2+r.votes3+r.votes4);assert.equal(r.ballots,r.valid+r.invalid);assert.equal(r.issued,r.ballots+r.issuedNotCast);assert.equal(r.electorate,r.issued+r.unused);});
 for(const k of ['electorate','ballots','valid','invalid'])assert.equal(rows.reduce((s,r)=>s+r[k],0),c.turnout[k]);
 for(let i=1;i<=4;i++)assert.equal(rows.reduce((s,r)=>s+r['votes'+i],0),c.candidates.find(x=>x.number===i).votes);
 assert.equal(get('by:township:2025-02-15:台东县:兰嶼鄉').winnerAnnouncement.date,'2025-02-20');assert.equal(get('by:township:2025-02-15:台东县:兰嶼鄉').winnerAnnouncement.previousEvidence.date,null);assert.equal(l.tasks['by:township:2025-02-15:台东县:兰嶼鄉#winner-announcement'].state,'resolved');
 assert.equal(l.tasks['by:township:2011-09-17:南投县:集集鎮#primary-source'].state,'pending');
});
