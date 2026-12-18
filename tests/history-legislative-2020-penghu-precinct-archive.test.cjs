'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const H=require('../history-legislative.js'),path='assets/historical-election-returns/2020-penghu-legislative-regional.json',d=require('../'+path);
test('Penghu download applies only to 2020 regular regional county scope',()=>{
 const args={year:2020,office:'legislative',ballot:'regional',county:'澎湖县',town:''};
 a.deepEqual(H.regionalPrecinctDownload(args),{path,count:119,label:'下载澎湖县逐所票表（JSON）'});
 for(const patch of [{year:2024},{office:'president'},{ballot:'party'},{county:''},{county:'金门县'},{town:'马公市'}])
   a.equal(H.regionalPrecinctDownload({...args,...patch}),null);
 const ui=fs.readFileSync('history-2022.js','utf8');
 a.ok(ui.includes('HistoryLegislative.regionalPrecinctDownload('));
});
test('119 public stations match formal county, district and six township totals',()=>{
 const raw=fs.readFileSync(path,'utf8');
 a.doesNotMatch(raw,/领票未投|領票未投|issued_not_cast|issuedNotCast|ballots_issued|unused/);
 a.deepEqual(d.rows.map(r=>r.station),Array.from({length:119},(_,i)=>String(i+1).padStart(4,'0')));
 const groups=new Map();
 for(const r of d.rows){a.equal(r.villageId,null);a.equal(r.ballotVotes.reduce((x,y)=>x+y,0),r.valid);a.equal(r.valid+r.invalid,r.ballots);a.ok(r.electorate>=r.ballots);if(!groups.has(r.town))groups.set(r.town,[]);groups.get(r.town).push(r);}
 a.equal(groups.size,6);
 const total=rows=>({votes:[0,1,2].map(i=>rows.reduce((n,r)=>n+r.ballotVotes[i],0)),...Object.fromEntries(['electorate','ballots','valid','invalid'].map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]))});
 const aggregate=require('../assets/history-legislative-turnout-2020.json').ballots.regional;
 const official=require('../assets/history-legislative-2020.json').rows;
 for(const [town,rs] of [...groups,['',d.rows]]){
  const v=total(rs);a.deepEqual(v,town?d.townTotals[town]:d.countyTotals);
  a.deepEqual([v.electorate,v.ballots,v.valid,v.invalid],town?aggregate.town['澎湖县'][town]:aggregate.county['澎湖县']);
  a.deepEqual(v.votes,official.filter(r=>r.county==='澎湖县'&&r.electorate==='regional'&&r.town===town&&r.level===(town?'town':'county')).sort((x,y)=>x.number-y.number).map(r=>r.votes));
 }
 a.deepEqual(aggregate.district['澎湖县']['1'],[87287,51013,49722,1291]);
 a.deepEqual(official.filter(r=>r.county==='澎湖县'&&r.electorate==='regional'&&r.level==='district').sort((x,y)=>x.number-y.number).map(r=>r.votes),d.countyTotals.votes);
});
