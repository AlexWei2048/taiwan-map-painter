const test=require('node:test'),assert=require('node:assert/strict'),Local=require('../history-local.js');
const evidence=require('../sources/history-expansion/research/20261211-1994-chiayi-city-council-bracketing-rolls/evidence.json'),archive=require('../assets/history-local-1994-council.json'),ledger=require('../sources/backfill-research-ledger.json');
test('1994 Chiayi City accepts 15 dated full-roster nonmatches without resolving ambiguous identity',()=>{
 const ds=archive.districts.filter(d=>d.county==='嘉義市');
 assert.equal(ds.length,2);
 assert.deepEqual(ds.map(d=>d.candidates.length),[18,17]);
 assert.deepEqual(ds.map(d=>d.candidates.reduce((s,c)=>s+c[2],0)),[56965,61029]);
 assert.equal(ds.reduce((s,d)=>s+Object.keys(d.incumbent_sources).length,0),34);
 for(const x of evidence.records){const d=ds.find(d=>d.number===x.districtNumber),c=d.candidates.find(c=>c[0]===x.candidate.ballotNumber);assert.equal(c[1],x.candidate.originalName);const source=d.incumbent_sources[c[0]];assert.equal(source?.value??null,x.newValue);assert.equal(ledger.tasks[x.taskId].state,x.newValue===null?'unresolved':'resolved');if(x.newValue===false){assert.equal(source.source_report,'sources/history-expansion/research/20261211-1994-chiayi-city-council-bracketing-rolls/evidence.json');assert.equal(source.votes,c[2]);assert.equal(source.method,'bracketing_full_council_rosters_nonmatch');}}
 assert.equal(ds[0].candidates.find(c=>c[0]===5)[1],'馮日舒');
});
