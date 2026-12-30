const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('2020–2025 provenance preserves confirmed returns, actual Lanyu winner notice and source parity',()=>{
 const a=read('assets/history-by-elections.json'),g=read('sources/history-by-election-gazette-returns.json');
 const l=read('sources/by-election-backfill-research-ledger.json');
 const get=id=>a.contests.find(x=>x.id===id);
 const notices=a.contests.filter(x=>[592,593,594,595].includes(x.winnerAnnouncement?.researchPR));
 assert.equal(notices.length,15);
 for(const x of notices){assert.deepEqual(x.winnerAnnouncement,g[x.id].winnerAnnouncement);assert.ok(l.tasks[x.id+'#winner-announcement']);if(x.winnerAnnouncement.winnerAsPrinted)assert.equal(x.candidates.find(c=>c.elected).votes,x.winnerAnnouncement.winnerAsPrinted.votes);}
 const lan=get('by:township:2025-02-15:台东县:兰嶼鄉');assert.equal(lan.winnerAnnouncement.date,'2025-02-20');assert.equal(lan.winnerAnnouncement.plannedPublicationDate,'2025-02-20');assert.equal(lan.winnerAnnouncement.documentNumber,'東選一字第1143150017號');assert.equal(lan.winnerAnnouncement.evidenceLevel,'sealed-original-notice');assert.equal(lan.winnerAnnouncement.previousEvidence.evidenceLevel,'planned-publication-only');assert.equal(lan.winnerAnnouncement.previousEvidence.date,null);assert.deepEqual(lan.winnerAnnouncement.winnerAsPrinted,{name:'吳清美',gender:'女',party_recommendation:'無',votes:623});assert.equal(lan.winner_source,'https://web.cec.gov.tw/api/file/d0be47b5-59da-48da-b093-8fabc3e018a7.pdf#page=1');assert.equal(lan.winnerAnnouncement.sourceSha256,'34efbdb29255a2d93b8d83f33a3abbb0a843eb968460d96ff5757113dc8a86f3');assert.equal(lan.winnerAnnouncement.independentReview.visualReview,true);assert.equal(l.tasks[lan.id+'#winner-announcement'].state,'resolved');assert.equal(l.tasks[lan.id+'#precinct-provenance'].state,'pending');
 for(const [id,count] of [[lan.id,4],['by:township:2020-07-11:屏东县:崁頂鄉',12]]){const x=get(id),e=x.precinctReturnEvidence;assert.equal(e.precinctCount,count);assert.deepEqual(e,g[id].precinctReturnEvidence);for(const k of ['electorate','ballots','valid','invalid'])assert.equal(e.totals[k],x.turnout[k]);assert.deepEqual(e.totals.candidateVotes,x.candidates.slice().sort((a,b)=>a.number-b.number).map(c=>c.votes));}
});
