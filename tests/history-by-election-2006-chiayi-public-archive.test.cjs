'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const data=require('../assets/history-by-elections.json'),core=require('../history-by-election-core.js');
const id='by:legislative:2006-03-11:嘉义市:all', path='assets/historical-by-election-returns/2006-chiayi-city-legislative.json';
const c=data.contests.find(x=>x.id===id);
test('2006 Chiayi by-election links only the matching, fixed polling-station archive',()=>{
  const link=core.chiayiPrecinctArchiveReference(c);
  a.equal(link?.path,path);a.equal(link?.count,189);a.match(link?.label,/嘉义市/);
  for(const mutate of [x=>x.date='2006-03-12',x=>x.precinctReturnEvidence.sourceSha256='a'.repeat(64),x=>x.precinctReturnEvidence.precinctCount=188,x=>x.turnout.valid--,x=>x.candidates[1].votes--]){
    const wrong=structuredClone(c);mutate(wrong);a.equal(core.chiayiPrecinctArchiveReference(wrong),null);
  }
});
test('all 189 public rows reconcile individually, by district, and citywide, with no ballot-control fields',()=>{
  const raw=fs.readFileSync(path,'utf8'),d=JSON.parse(raw);
  a.doesNotMatch(raw,/issuedNotCast|issuedBallots|unusedBallots|領票未投|领票未投/);
  a.equal(d.contestId,id);a.equal(d.source.sha256,c.precinctReturnEvidence.sourceSha256);
  a.deepEqual(d.rows.map(r=>r.station),Array.from({length:189},(_,i)=>i+1));
  const take=['votes1','votes2','electorate','ballots','valid','invalid'];
  const sums=rows=>take.map(k=>rows.reduce((n,x)=>n+x[k],0));
  for(const r of d.rows){a.equal(r.votes1+r.votes2,r.valid);a.equal(r.valid+r.invalid,r.ballots);a.ok(r.ballots<=r.electorate);a.equal(r.villageId,null)}
  a.deepEqual(sums(d.rows),[39841,42879,195641,83109,82720,389]);
  const east=d.rows.filter(r=>r.districtAsPrinted==='東區'),west=d.rows.filter(r=>r.districtAsPrinted==='西區');
  a.equal(east.length,90);a.equal(west.length,99);
  a.deepEqual(sums(east),[17782,21753,92724,39721,39535,186]);a.deepEqual(sums(west),[22059,21126,102917,43388,43185,203]);
  a.deepEqual(d.rows.filter(r=>r.villageLabelAsPrinted==='磚').map(r=>r.station),[126,127,128]);
});
