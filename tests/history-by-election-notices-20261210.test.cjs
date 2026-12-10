const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('2020–2025 provenance preserves confirmed returns, planned notice dates and source parity',()=>{
 const a=read('assets/history-by-elections.json'),g=read('sources/history-by-election-gazette-returns.json');
 const l=read('sources/by-election-backfill-research-ledger.json');
 const get=id=>a.contests.find(x=>x.id===id);
 const notices=a.contests.filter(x=>[592,593,594,595].includes(x.winnerAnnouncement?.researchPR));
 assert.equal(notices.length,15);
 for(const x of notices){assert.deepEqual(x.winnerAnnouncement,g[x.id].winnerAnnouncement);assert.ok(l.tasks[x.id+'#winner-announcement']);if(x.winnerAnnouncement.winnerAsPrinted)assert.equal(x.candidates.find(c=>c.elected).votes,x.winnerAnnouncement.winnerAsPrinted.votes);}
 const lan=get('by:township:2025-02-15:台东县:兰嶼鄉');assert.equal(lan.winnerAnnouncement.date,null);assert.equal(lan.winnerAnnouncement.plannedPublicationDate,'2025-02-20');assert.equal(lan.winnerAnnouncement.documentNumber,null);
 for(const [id,count] of [[lan.id,4],['by:township:2020-07-11:屏东县:崁頂鄉',12]]){const x=get(id),e=x.precinctReturnEvidence;assert.equal(e.precinctCount,count);assert.deepEqual(e,g[id].precinctReturnEvidence);for(const k of ['electorate','ballots','valid','invalid'])assert.equal(e.totals[k],x.turnout[k]);assert.deepEqual(e.totals.candidateVotes,x.candidates.slice().sort((a,b)=>a.number-b.number).map(c=>c.votes));}
});
