'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const a=require('../assets/historical-election-returns/2004-penghu-legislative-regional.json'),proof=require('../reports/research-handoffs/20261218-penghu-2004-111-precinct-regional-replay.json'),f=require('../assets/history-legislative-2004.json');
test('2004 Penghu county 111 original polling places reconcile without importing turnout or claiming village scope',()=>{
 const r=a.precincts,form=f.rows.filter(x=>x.county==='澎湖县'&&x.electorate==='regional'),groups=[[1,45,"马公市"],[46,68,"湖西乡"],[69,83,"白沙乡"],[84,95,"西屿乡"],[96,105,"望安乡"],[106,111,"七美乡"]];
 assert.deepEqual(r.map(x=>+x.station),Array.from({length:111},(_,i)=>i+1));
 assert.deepEqual(r.map(x=>x.votes.reduce((s,v)=>s+v,0)),proof.replay.printedSubtotals);
 assert.ok(r.every(x=>x.scope==='polling-place-only'&&x.votes.length===3&&x.votes.every(v=>Number.isSafeInteger(v)&&v>=0)));
 const sums=rows=>a.candidates.map((_,i)=>rows.reduce((n,x)=>n+x.votes[i],0));
 for(const [lo,hi,town] of groups){const rows=r.filter(x=>x.town===town);
  assert.deepEqual(rows.map(x=>+x.station),Array.from({length:hi-lo+1},(_,i)=>lo+i));
  assert.deepEqual(sums(rows),a.candidates.map(c=>form.find(x=>x.level==='town'&&x.town===town&&+x.number===c.number).votes));
 }
 assert.deepEqual(sums(r),proof.printedCountyCandidateVotes);
 assert.deepEqual(sums(r),a.candidates.map(c=>form.find(x=>x.level==='county'&&+x.number===c.number).votes));
 assert.equal(sums(r).reduce((n,x)=>n+x,0),proof.printedCountyCandidateSubtotal);
 assert.doesNotMatch(JSON.stringify(a),/registered_voters|ballots_cast|valid_votes|invalid_votes|issued_not_cast|villageAsPrinted|领票未投|已領未投/);
});

test('2004 Penghu county download exposes original vote-only archive only for the regional ballot',()=>{
 const h=require('../history-legislative.js'),q={year:2004,office:'legislative',ballot:'regional',county:'澎湖县',town:'',scope:'county'};
 assert.deepEqual(h.regionalPrecinctDownload(q),{path:'assets/historical-election-returns/2004-penghu-legislative-regional.json',count:111,label:'下载澎湖县逐所候选人票数（JSON）'});
 for(const x of [{ballot:'plains'},{ballot:'mountain'},{county:'连江县'},{town:'白沙乡'},{scope:'town'}])assert.equal(h.regionalPrecinctDownload({...q,...x}),null);
 assert.equal(h.regionalPrecinctDownload({...q,year:2001}).path,'assets/historical-election-returns/2001-penghu-legislative-regional.json');
 assert.equal(h.regionalPrecinctDownload({...q,year:1998}).count,110);
 assert.equal(h.regionalPrecinctDownload({...q,year:2020}).count,119);
});
