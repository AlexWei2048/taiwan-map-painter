'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const raw=[require('../assets/historical-election-returns/1989-penghu-legislative-regional-partial.json'),require('../assets/historical-election-returns/1989-penghu-provincial-council-regional-partial.json')];
const staging=[require('../sources/history-expansion/legislative-1989-secondary-staging.json'),require('../sources/history-expansion/provincial-council-1989-secondary-staging.json')];
const expectedRanges=[[42,63,"湖西鄉",571],[64,78,"白沙鄉",570],[79,90,"西嶼鄉",570],[91,99,"望安鄉",569],[100,105,"七美鄉",569]];
test('Penghu 1989 newspaper vote-only precinct returns cover exactly 64 of 105 original stations across five towns, per office',()=>{
 for(const [i,d] of raw.entries()){
  assert.equal(staging[i].office,d.office);assert.equal(d.ballot,'regional');
  assert.equal(d.electionDate,'1989-12-02');assert.equal(d.countyCoverage,'partial');assert.equal(d.level,'polling-place');
  assert.deepEqual(d.precincts.map(r=>Number(r.station)),Array.from({length:64},(_,i)=>i+42));
  assert.ok(d.precincts.every(r=>r.scope==='polling-place-only'&&r.votes.length===2&&r.votes.every(v=>Number.isSafeInteger(v)&&v>=0)));
  const g=staging[i].localResearch.townGroups.find(x=>x.county==='澎湖縣'&&x.researchPRs?.includes(569));
  for(const [lo,hi,town,pr] of expectedRanges){
   const rows=d.precincts.filter(r=>r.townAsPrinted===town);
   const formal=g.towns.find(x=>x.town===town);
   assert.equal(formal.sourcePR,pr);assert.equal(formal.precincts,hi-lo+1);
   assert.deepEqual(rows.map(r=>Number(r.station)),Array.from({length:hi-lo+1},(_,i)=>i+lo));
   assert.deepEqual(d.candidates.map(c=>c.nameAsPrinted),formal.candidates.map(c=>c.name));
   assert.deepEqual(d.candidates.map((_,k)=>rows.reduce((n,r)=>n+r.votes[k],0)),formal.candidates.map(c=>c.votes));
  }
  assert.doesNotMatch(JSON.stringify(d),/registered_voters|ballots_cast|valid_votes|invalid_votes|issued_not_cast|领票未投|已領未投|villagesAsPrinted/);
 }
});

test('early history offers distinct partial downloads only for the 1989 Penghu regional county results',()=>{
 const {historicalPrecinctDownload}=require('../history-early-workspace.js');
 for(const [i,office] of ['legislative','provincial-council'].entries()){
  const query={year:1989,office,county:'澎湖县',ballot:'regional',level:'county'};
  const archive=historicalPrecinctDownload(query);
  assert.equal(archive.count,64);
  assert.equal(archive.path,'assets/historical-election-returns/1989-penghu-'+office+'-regional-partial.json');
  assert.match(archive.label,/仅五乡/);
  for(const t of [{year:1994},{county:''},{county:'台东县'},{office:'mayor'},{ballot:'plains'},{ballot:'all'},{level:'town'}])assert.equal(historicalPrecinctDownload({...query,...t}),null);
 }
});

// Independent re-read of the same 1989 printed table: no official county total changed.
test('Penghu 1989 station 92 reading is 116, not historical transcription 126',()=>{const row=raw[0].precincts.find(r=>r.station==='0092');assert.deepEqual(row.votes,[116,8]);const group=staging[0].localResearch.townGroups.find(x=>x.county==='澎湖縣'&&x.researchPRs?.includes(569));assert.equal(group.towns.find(x=>x.town==='望安鄉').candidates[0].votes,798);assert.equal(group.derivedCandidateVoteSum,10048);assert.equal(staging[0].contests.find(x=>x.county==='澎湖縣'&&x.electorate==='regional').candidates[0].votes,19516);});
