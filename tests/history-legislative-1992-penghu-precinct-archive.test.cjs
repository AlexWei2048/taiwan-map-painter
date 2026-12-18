const test=require('node:test');
const assert=require('node:assert/strict');
const a=require('../assets/historical-election-returns/1992-penghu-legislative-regional-partial.json');
const formal=require('../assets/history-legislative-1992-local.json');
test('1992 Penghu published scope reconciles 42 polling places in four complete towns',()=>{
 const towns=formal.ballots.regional.districts.find(d=>d.county==='澎湖县').towns;
 assert.equal(a.countyCoverage,'partial');
 assert.deepEqual(a.precincts.map(p=>+p.station),Array.from({length:42},(_,i)=>66+i));
 for(const [town,start,end] of [['白沙乡',66,80],['西屿乡',81,92],['望安乡',93,101],['七美乡',102,107]]){
  const rows=a.precincts.filter(p=>p.town===town);
  assert.deepEqual(rows.map(p=>+p.station),Array.from({length:end-start+1},(_,i)=>start+i));
  assert.ok(rows.every(p=>p.scope==='polling-place-only'&&p.votes.length===3&&p.votes.every(n=>Number.isInteger(n)&&n>=0)));
  assert.deepEqual(a.candidates.map((_,j)=>rows.reduce((sum,p)=>sum+p.votes[j],0)),towns.find(t=>t[0]===town)[1]);
 }
 assert.deepEqual(a.precincts[0].votes,[167,120,21]);
 assert.doesNotMatch(JSON.stringify(a),/registered_voters|ballots_cast|valid_votes|invalid_votes|villageAsPrinted|issued_not_cast|领票未投/);
});
test('1992 county download identifies four-town partial scope and stays on the regional ballot',()=>{
 const h=require('../history-legislative.js');
 const q={year:1992,office:'legislative',ballot:'regional',county:'澎湖县',scope:'county',town:''};
 const r=h.regionalPrecinctDownload(q);
 assert.equal(r.count,42);
 assert.match(r.label,/仅四乡/);
 assert.match(r.path,/1992-penghu-legislative-regional-partial\.json$/);
 for(const x of [{scope:'district'},{scope:'town',town:'白沙乡'},{ballot:'mountain'},{county:'连江县'}]) assert.equal(h.regionalPrecinctDownload({...q,...x}),null);
 assert.equal(h.regionalPrecinctDownload({...q,year:2001}).count,110);
 assert.equal(h.regionalPrecinctDownload({...q,year:2004}).count,111);
});
