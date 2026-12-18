const test=require('node:test'),assert=require('node:assert/strict');
const evidence=require('../sources/history-expansion/research/20261211-1994-chiayi-city-council-bracketing-rolls/evidence.json'),archive=require('../assets/history-local-1994-council.json'),ledger=require('../sources/backfill-research-ledger.json'),review=require('../reports/research-handoffs/20261218-638-feng-original-name-candidate.json');
test('1994 Chiayi City retains all 15 dated roster nonmatches and independently resolves only Feng',()=>{
 const ds=archive.districts.filter(d=>d.county==='嘉義市');
 assert.equal(ds.length,2);
 assert.deepEqual(ds.map(d=>d.candidates.length),[18,17]);
 assert.deepEqual(ds.map(d=>d.candidates.reduce((s,c)=>s+c[2],0)),[56965,61029]);
 assert.equal(ds.reduce((s,d)=>s+Object.keys(d.incumbent_sources).length,0),35);
 const prior=evidence.records.filter(x=>x.newValue===false);
 assert.equal(prior.length,15);
 for(const x of prior){const d=ds.find(d=>d.number===x.districtNumber),cand=d.candidates.find(y=>y[0]===x.candidate.ballotNumber),source=d.incumbent_sources[cand[0]];assert.equal(cand[1],x.candidate.originalName);assert.equal(source.value,false);assert.equal(ledger.tasks[x.taskId].state,'resolved');assert.equal(source.source_report,'sources/history-expansion/research/20261211-1994-chiayi-city-council-bracketing-rolls/evidence.json');assert.equal(source.votes,cand[2]);assert.equal(source.method,'bracketing_full_council_rosters_nonmatch');}
 const [held]=evidence.records.filter(x=>x.newValue===null);assert.equal(evidence.records.filter(x=>x.newValue===null).length,1);assert.equal(held.taskId,review.taskId);assert.equal(held.candidate.originalName,'馮日舒');
 const east=ds.find(d=>d.number===1),feng=east.candidates.find(x=>x[0]===5),source=east.incumbent_sources['5'];
 assert.deepEqual(feng,[5,'馮百舒',1776,'中國國民黨','男',false]);assert.equal(east.name_sources['5'].variant,held.candidate.originalName);assert.equal(source.value,true);
 assert.equal(ledger.tasks[held.taskId].state,'resolved');assert.equal(ledger.tasks[held.taskId].evidenceReport,source.source_report);assert.ok(ledger.tasks[held.taskId].checkedSources.some(s=>s.sha256===review.source.sha256));
});
