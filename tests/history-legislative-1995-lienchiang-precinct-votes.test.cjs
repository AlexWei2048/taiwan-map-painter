'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const archive=require('../assets/historical-election-returns/1995-lienchiang-legislative-regional.json');
const formal=require('../assets/history-legislative-1995.json');
const turnout=require('../assets/history-legislative-turnout-1995.json');
test('1995 Lienchiang seven precinct vote rows reconcile to exact county and township candidate vote totals',()=>{
 const f=formal.rows.filter(x=>x.electorate==='regional'&&x.county==='连江县');
 const r=archive.precincts;
 const counts=(rows,i)=>rows.reduce((s,x)=>s+x.votes[i],0);
 assert.deepEqual([archive.electionDate,archive.office,archive.ballot,archive.level],['1995-12-02','legislative','regional','polling-place']);
 assert.equal(r.length,7);assert.equal(new Set(r.map(x=>x.station)).size,7);
 assert.equal(r.flatMap(x=>x.villagesAsPrinted).length,22);
 for(const x of r){assert.equal(x.scope,'combined-villages');assert.ok(x.villagesAsPrinted.length>1);assert.equal(x.votes.length,4);assert.ok(x.votes.every(v=>Number.isSafeInteger(v)&&v>=0));}
 for(const [i,c] of archive.candidates.entries()){
  assert.equal(c.number,i+1);
  const county=f.filter(x=>x.level==='county'&&+x.number===c.number);
  assert.equal(county.length,1); assert.equal(counts(r,i),county[0].votes);
  for(const town of new Set(r.map(x=>x.town))){
   const expected=f.filter(x=>x.level==='town'&&x.town===town&&+x.number===c.number);
   assert.equal(expected.length,1);assert.equal(counts(r.filter(x=>x.town===town),i),expected[0].votes);
  }
 }
 assert.deepEqual(turnout.ballots.regional.county['连江县'],[3781,3153,3113,40]);
 assert.doesNotMatch(JSON.stringify(archive),/registered_voters|ballots_cast|valid_votes|invalid_votes|issued_not_cast|领票未投|已領未投/);
});

test('1995 archive download is only for the Lienchiang county regional ballot and states votes-only scope',()=>{
 const helper=require('../history-legislative.js').regionalPrecinctDownload;
 const request={year:1995,office:'legislative',ballot:'regional',county:'连江县',scope:'county',town:''};
 assert.deepEqual(helper(request),{count:7,path:'assets/historical-election-returns/1995-lienchiang-legislative-regional.json',label:'下载连江县逐所候选人票数（JSON）'});
 for(const change of [{scope:'town'},{scope:'town',town:'南竿乡'},{scope:undefined},{town:'南竿乡'},{ballot:'plains'},{ballot:'mountain'},{office:'national-assembly'},{county:'金门县'},{year:1992}])assert.equal(helper({...request,...change}),null);
});
