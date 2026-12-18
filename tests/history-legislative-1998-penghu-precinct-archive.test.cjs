'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const a=require('../assets/historical-election-returns/1998-penghu-legislative-regional.json'),f=require('../assets/history-legislative-1998.json'),s=require('../assets/history-legislative-turnout-1998.json').ballots.regional;
test('1998 Penghu official precinct numbers and independent original return columns reconcile across all six towns and county',()=>{
 const r=a.precincts,names=['马公市','湖西乡','白沙乡','西屿乡','望安乡','七美乡'],fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const sum=(rs,k)=>rs.reduce((n,x)=>n+(typeof k==='function'?k(x):x[k]),0);
 assert.deepEqual(r.map(x=>+x.station),Array.from({length:110},(_,i)=>i+1));
 assert.equal(r.reduce((t,x)=>t+x.neighborRangesInclusive.length,0),111);
 assert.deepEqual([...new Set(r.map(x=>x.town))],names);
 const neighbors=new Map();
 for(const x of r){
  assert.ok(x.villageAsPrinted&&x.scope==='official-village-neighbor-range');
  assert.equal(x.votes.length,3);assert.ok([...x.votes,...fields.map(k=>x[k])].every(v=>Number.isSafeInteger(v)&&v>=0));
  assert.equal(x.votes.reduce((a,b)=>a+b,0),x.valid_votes);
  assert.equal(x.valid_votes+x.invalid_votes,x.ballots_cast);
  assert.ok(x.ballots_cast<=x.registered_voters);
  const key=x.town+'|'+x.villageAsPrinted,s=neighbors.get(key)||[];
  for(const [first,last] of x.neighborRangesInclusive){assert.ok(first>=1&&first<=last);s.push([first,last]);}neighbors.set(key,s);
 }
 assert.equal(neighbors.size,97);
 for(const [label,ranges] of neighbors){
  let last=0;for(const [start,end] of ranges.sort((a,b)=>a[0]-b[0])){assert.equal(start,last+1,label);last=end;}
 }
 assert.deepEqual(r.find(x=>x.station==='0008').neighborRangesInclusive,[[1,15],[29,29]]);
 assert.deepEqual(r.filter(x=>x.villageAsPrinted==='外垵村').map(x=>x.neighborRangesInclusive),[[[1,17]],[[18,35]]]);
 assert.deepEqual(r.filter(x=>x.villageAsPrinted==='將軍村').map(x=>x.neighborRangesInclusive),[[[1,7]],[[8,21]]]);
 const form=f.rows.filter(x=>x.county==='澎湖县'&&x.electorate==='regional');
 for(const town of names){
  const rr=r.filter(x=>x.town===town),tt=form.filter(x=>x.level==='town'&&x.town===town);
  assert.equal(tt.length,3);
  assert.deepEqual(fields.map(k=>sum(rr,k)),s.town['澎湖县'][town]);
  assert.deepEqual(a.candidates.map((_,i)=>sum(rr,x=>x.votes[i])),a.candidates.map(c=>tt.find(x=>+x.number===c.number).votes));
 }
 assert.deepEqual(fields.map(k=>sum(r,k)),s.county['澎湖县']);
 assert.deepEqual(a.candidates.map((_,i)=>sum(r,x=>x.votes[i])),[22342,11079,2169]);
 assert.deepEqual(a.candidates.map((_,i)=>sum(r,x=>x.votes[i])),a.candidates.map(c=>form.find(x=>x.level==='county'&&+x.number===c.number).votes));
 assert.doesNotMatch(JSON.stringify(a),/issued_not_cast|领票未投|已領未投/);
});

test('1998 Penghu download is county-only, regional-only, and preserves the other year selectors',()=>{
 const h=require('../history-legislative.js');
 const q={year:1998,office:'legislative',ballot:'regional',county:'澎湖县',town:'',scope:'county'};
 assert.deepEqual(h.regionalPrecinctDownload(q),{path:'assets/historical-election-returns/1998-penghu-legislative-regional.json',count:110,label:'下载澎湖县逐所票表（JSON）'});
 for(const v of [{year:1995},{ballot:'plains'},{ballot:'mountain'},{county:''},{scope:'town'},{town:'西屿乡'},{office:'national-assembly'}])assert.equal(h.regionalPrecinctDownload({...q,...v}),null);
 assert.equal(h.regionalPrecinctDownload({...q,year:2020}).count,119);
 assert.equal(h.regionalPrecinctDownload({...q,county:'连江县'}).count,8);
});
