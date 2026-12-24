const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('three historical supplement notices retain original recommendation and preserve return totals',()=>{
 const a=read('assets/history-by-elections.json'),g=read('sources/history-by-election-gazette-returns.json'),l=read('sources/by-election-backfill-research-ledger.json');
 const expected=[["by:township:2011-01-15:屏东县:三地門鄉","2011-01-19","屏選一字第10031500141號",2082,"中國國民黨"],["by:township:2011-04-09:屏东县:枋山鄉","2011-04-15","屏選一字第10031500821號",1720,null],["by:council:2016-01-16:台东县:12","2016-01-22","中選務字第1053150022號",774,"無"]];
 for(const [id,date,number,votes,party] of expected){const c=a.contests.find(c=>c.id===id),n=c.winnerAnnouncement;assert.deepEqual(n,g[id].winnerAnnouncement);assert.equal(n.date,date);assert.equal(n.documentNumber,number);assert.equal(n.winnerAsPrinted.party_recommendation,party);assert.equal(c.candidates.find(v=>v.elected).votes,votes);assert.equal(c.candidates.reduce((s,v)=>s+v.votes,0),c.turnout.valid);assert.equal(c.turnout.valid+c.turnout.invalid,c.turnout.ballots);assert.equal(l.tasks[id+'#winner-announcement'].state,'resolved');assert.equal(n.independentReview.visualReview,true);assert.equal(n.independentReview.sha256,n.sourceSha256);}
});
test('1992 old Kaohsiung ward placeholders do not become official turnout',()=>{const e=read('sources/history-expansion/research/1992-kaohsiung-nccu-turnout-placeholders/evidence.json'),l=read('sources/backfill-research-ledger.json');let count=0;for(const g of e.kaohsiung1992){assert.equal(g.wards.reduce((s,w)=>s+w.valid,0),g.storedProfile[2]);for(const w of g.wards){assert.equal(w.suggestedCast,null);assert.equal(w.suggestedInvalid,null);for(const id of Object.values(w.taskIds)){assert.equal(l.tasks[id].researchPR,601);assert.notEqual(l.tasks[id].state,'resolved');count++;}}}assert.equal(count,22);});
