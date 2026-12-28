'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const raw=[require('../assets/historical-election-returns/1989-penghu-legislative-regional-partial.json'),require('../assets/historical-election-returns/1989-penghu-provincial-council-regional-partial.json')];
const staging=[require('../sources/history-expansion/legislative-1989-secondary-staging.json'),require('../sources/history-expansion/provincial-council-1989-secondary-staging.json')];
const proof=require('../reports/research-handoffs/20261227-186-penghu-1989-printed-town-corrections/proof.json');
const expectedCells=[['legislative','七美鄉',102,2,'洪條根',12,22,'二二'],['legislative','七美鄉',103,2,'洪條根',22,23,'二三'],['provincial-council','西嶼鄉',81,2,'許麗音',216,226,'二二六'],['provincial-council','西嶼鄉',83,1,'許素葉',223,233,'二三三'],['provincial-council','西嶼鄉',85,1,'許素葉',210,220,'二二〇'],['provincial-council','西嶼鄉',87,2,'許麗音',131,132,'一三二']];
const sourcePaths=['sources/history-expansion/legislative-1989-secondary-staging.json','sources/history-expansion/provincial-council-1989-secondary-staging.json'];
const expectedRanges=[[42,63,"湖西鄉",571],[64,78,"白沙鄉",570],[79,90,"西嶼鄉",570],[91,99,"望安鄉",569],[100,105,"七美鄉",569]];
test('Penghu 1989 newspaper vote-only precinct returns cover exactly 64 of 105 original stations across five towns, per office',()=>{
 for(const [i,d] of raw.entries()){
  assert.equal(staging[i].office,d.office);assert.equal(d.ballot,'regional');
  assert.equal(d.electionDate,'1989-12-02');assert.equal(d.countyCoverage,'partial');assert.equal(d.level,'polling-place');
  assert.deepEqual(d.precincts.map(r=>Number(r.station)),Array.from({length:64},(_,i)=>i+42));
  assert.ok(d.precincts.every(r=>r.scope==='polling-place-only'&&r.votes.length===2&&r.votes.every(v=>Number.isSafeInteger(v)&&v>=0)));
  const g=staging[i].localResearch.townGroups.find(x=>x.county==='澎湖縣'&&x.researchPRs?.includes(569));
  assert.deepEqual(proof.cells.map(c=>[c.office,c.town,c.station,c.number,c.name,c.old,c.next,c.printed]),expectedCells);
  assert.equal(proof.counts.correctedPrintedCells,6);assert.equal(proof.counts.newFormalBallotCells,0);assert.equal(proof.counts.taskKeysRemoved,0);
  const prior=proof.priorGroups[sourcePaths[i]];assert.deepEqual(g.researchPRs,[...prior.researchPRs,186]);assert.deepEqual(g.sourcePaths,[...prior.sourcePaths,'reports/research-handoffs/20261227-186-penghu-1989-printed-town-corrections/proof.json']);assert.equal(g.level,prior.level);assert.equal(g.countyStatistics,null);
  assert.deepEqual(staging[i].contests.find(x=>x.county==='澎湖縣'&&x.electorate==='regional'),proof.originalCountyContests[sourcePaths[i]]);
  const oldArchive=structuredClone(d),audit=oldArchive.sourceCorrectionEvidence;assert.equal(audit.sourcePR,186);assert.equal(audit.researchHead,proof.researchHead);assert.equal(audit.independentOfficialReturn,false);assert.equal(audit.scope,'contemporary-press-transcription-correction-only');assert.equal(audit.proofPath,'reports/research-handoffs/20261227-186-penghu-1989-printed-town-corrections/proof.json');const oldBlob=['8c9ac0fbe7e4cf2aa2dd9ec7461b3de8e012b9f9','6f04d8ebdfedf9c0fce79fdd4e1b44c32d5f9fff'][i];assert.equal(audit.oldArchiveBlob,oldBlob);assert.deepEqual(audit.cells.map(c=>[d.office,c.town,c.station,c.number,c.name,c.old,c.next,c.printed]),expectedCells.filter(c=>c[0]===d.office));for(const r of audit.cells){const row=oldArchive.precincts.find(x=>Number(x.station)===r.station&&x.townAsPrinted===r.town);assert.equal(row.votes[r.number-1],r.next);row.votes[r.number-1]=r.old;}delete oldArchive.sourceCorrectionEvidence;const originalBytes=Buffer.from(JSON.stringify(oldArchive,null,2)+'\n');assert.equal(crypto.createHash('sha1').update('blob '+originalBytes.length+'\0').update(originalBytes).digest('hex'),oldBlob);
  let originalSum=0,reviewedSum=0;
  for(const [lo,hi,town,pr] of expectedRanges){
   const rows=d.precincts.filter(r=>r.townAsPrinted===town);
   const formal=g.towns.find(x=>x.town===town);
   assert.equal(formal.sourcePR,pr);assert.equal(formal.precincts,hi-lo+1);
   assert.deepEqual(rows.map(r=>Number(r.station)),Array.from({length:hi-lo+1},(_,i)=>i+lo));
   assert.deepEqual(d.candidates.map(c=>c.nameAsPrinted),formal.candidates.map(c=>c.name));
   const oldRows=oldArchive.precincts.filter(r=>r.townAsPrinted===town),original=oldRows[0]&&d.candidates.map((_,k)=>oldRows.reduce((n,r)=>n+r.votes[k],0)),priorTown=prior.towns.find(t=>t.town===town);
   assert.deepEqual(original,priorTown.candidates.map(c=>c.votes));assert.deepEqual(formal.candidates.map(c=>[c.number,c.name]),priorTown.candidates.map(c=>[c.number,c.name]));
   const deltas=[0,0];for(const [office,t,station,num,name,old,next] of expectedCells.filter(([office,t])=>office===d.office&&t===town)){const rawRow=rows.find(r=>Number(r.station)===station);assert.equal(rawRow.votes[num-1],next);assert.equal(oldRows.find(r=>Number(r.station)===station).votes[num-1],old);assert.equal(d.candidates[num-1].nameAsPrinted,name);deltas[num-1]+=next-old;}
   const reviewed=original.map((v,k)=>v+deltas[k]);assert.deepEqual(reviewed,formal.candidates.map(c=>c.votes));assert.deepEqual(rows[0]&&d.candidates.map((_,k)=>rows.reduce((n,r)=>n+r.votes[k],0)),reviewed);
   originalSum+=original.reduce((n,v)=>n+v,0);reviewedSum+=reviewed.reduce((n,v)=>n+v,0);
  }
  assert.equal(originalSum,[10048,17218][i]);assert.equal(reviewedSum,[10059,17249][i]);assert.equal(g.derivedCandidateVoteSum,reviewedSum);assert.equal(prior.derivedCandidateVoteSum,originalSum);
  assert.doesNotMatch(JSON.stringify(d),/registered_voters|ballots_cast|valid_votes|invalid_votes|issued_not_cast|领票未投|已領未投|villagesAsPrinted/);
 }
});

test('early history offers distinct partial downloads only for the 1989 Penghu regional county results',()=>{
 const {historicalPrecinctDownload}=require('../history-early-workspace.js');
 for(const [i,office] of ['legislative','provincial-council'].entries()){
  const query={year:1989,office,county:'澎湖县',ballot:'regional',level:'county'};
  const archive=historicalPrecinctDownload(query);
  assert.equal(archive.count,64);assert.equal(archive.revision,'20261228-penghu1989-printed-replay-v1');
  assert.equal(archive.path,'assets/historical-election-returns/1989-penghu-'+office+'-regional-partial.json');
  assert.match(archive.label,/仅五乡/);
  for(const t of [{year:1994},{county:''},{county:'台东县'},{office:'mayor'},{ballot:'plains'},{ballot:'all'},{level:'town'}])assert.equal(historicalPrecinctDownload({...query,...t}),null);
 }
});

// Independent re-read of the same 1989 printed table: no official county total changed.
test('Penghu 1989 station 92 reading is 116, not historical transcription 126',()=>{const row=raw[0].precincts.find(r=>r.station==='0092');assert.deepEqual(row.votes,[116,8]);const group=staging[0].localResearch.townGroups.find(x=>x.county==='澎湖縣'&&x.researchPRs?.includes(569));assert.equal(group.towns.find(x=>x.town==='望安鄉').candidates[0].votes,798);assert.equal(proof.priorGroups[sourcePaths[0]].derivedCandidateVoteSum,10048);assert.equal(group.derivedCandidateVoteSum,10059);assert.equal(group.towns.find(x=>x.town==='七美鄉').candidates[1].votes,127);assert.equal(staging[0].contests.find(x=>x.county==='澎湖縣'&&x.electorate==='regional').candidates[0].votes,19516);});
