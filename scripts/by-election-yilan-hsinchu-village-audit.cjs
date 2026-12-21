'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core.js');
const specs=[{"id":"by:council:2024-04-13:宜兰县:4","date":"2024-04-13","office":"council","ballot":"regional","county":"10002","version":"2022 年 11 月 18 日版","count":16,"scopeTowns":{"員山鄉":["10002070",16]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-yilan-council-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10002070-yilan.json","sha256":"c40208a2c6eccb1d44187172f803384f8fea719000b8ec06bd61be27b54ef94f","proof":"reports/research-handoffs/20261221-yilan-council-village-verified.json","stationCount":34},{"id":"by:council:2024-06-01:新竹县:7","date":"2024-06-01","office":"council","ballot":"regional","county":"10004","version":"2022 年 11 月 18 日版","count":12,"scopeTowns":{"芎林鄉":["10004070",12]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-06-01-hsinchu-council-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10004070-hsinchu.json","sha256":"45c2a612a6a483bbc5ef0eb5bb60ba1a1ccf1fcbebf89be2297f04a2081dec6c","proof":"reports/research-handoffs/20261221-hsinchu-council-village-verified.json","stationCount":19}];
const stat=['electorate','ballots','valid','invalid'];
function verify(read,contest,s){
 const d=read(s.returns),e=read(s.proof),m=C.villageReference(s.id),f=read(s.file);
 A.ok(contest?.id===s.id&&contest.office==='council'&&contest.electorate==='regional'&&contest.date===s.date&&contest.nature==='by-election');
 A.ok(d.contestId===s.id&&e.contestId===s.id&&d.publicationStatus==='official-cec-database-village-results');A.deepEqual(d.source,e.source);
 A.equal(d.source.sha256,'84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a');
 A.equal(d.source.members.length,2);A.equal(e.reference.exactElectionDayBoundary,false);
 A.equal(m.sha256,e.reference.shapeSha256);A.equal(C.villageReferenceRows(d,f)?.length,s.count);
 A.deepEqual(d.ballotOrder,contest.candidates.map(({number,name})=>({number,name})));
 const raw=read(e.reference.source).filter(x=>x.townId===e.reference.townCode);
 const geom=({id,d,box})=>({id,d,box});A.deepEqual(f.map(geom),raw.map(geom));
 A.deepEqual(e.rows.map(x=>x.station),Array.from({length:s.stationCount},(_,i)=>i+1));A.equal(Object.keys(e.stationsFromNotice).length,s.stationCount);
 const seen=new Set();const valid=x=>Number.isSafeInteger(x)&&x>=0;
 for(const u of d.units){
  const rr=e.rows.filter(x=>x.name===u.villageNameAsPrinted);A.ok(rr.length>0);
  A.equal(u.villageOfficialCode,e.reference.codes[u.villageNameAsPrinted]);
  A.deepEqual(u.originalRowReferences,rr.map(({station,csvRow,scopePage})=>({station,csvRow,scopePage})));
  for(const x of rr){A.ok(!seen.has(x.station));seen.add(x.station);A.equal(e.stationsFromNotice[x.station],x.name);
    A.equal(x.csvRow,x.station+1);A.ok(d.source.scopeNotice.pageRange.includes(x.scopePage));
    A.ok(stat.every(k=>valid(x.turnout[k]))&&x.votes.length===d.ballotOrder.length&&x.votes.every(valid));
    A.equal(x.votes.reduce((a,b)=>a+b,0),x.turnout.valid);A.equal(x.turnout.valid+x.turnout.invalid,x.turnout.ballots);A.ok(x.turnout.ballots<=x.turnout.electorate);
  }
  A.deepEqual(u.ballotVotes,d.ballotOrder.map((_,i)=>rr.reduce((a,x)=>a+x.votes[i],0)));
  A.deepEqual(u.turnout,Object.fromEntries(stat.map(k=>[k,rr.reduce((a,x)=>a+x.turnout[k],0)])));
 }
 A.equal(seen.size,s.stationCount);
 stat.forEach(k=>A.equal(d.units.reduce((a,x)=>a+x.turnout[k],0),contest.turnout[k]));
 contest.candidates.forEach((x,i)=>A.equal(d.units.reduce((a,y)=>a+y.ballotVotes[i],0),x.votes));
 return {file:s.returns,units:s.count,voteCells:s.count*d.ballotOrder.length,statisticsFields:s.count*4,grain:'official_whole_village_original_rollup',fields:['original_returns','statistics'],mapRenderable:false};
}
function apply(read,by,special){
 for(const s of specs){
  const row=special.find(x=>x.id==='village:'+s.id);A.ok(row,s.id);
  row.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===s.id),s);
  row.verifiedActualScope={file:s.proof,scope:'contemporaneous_published_voter_jurisdiction_column',fields:['actual_scope','mapping'],mapRenderable:false};
  row.state='partial';row.status.votes=row.status.statistics='recorded';
 }
}
module.exports={verify,apply,specs};
