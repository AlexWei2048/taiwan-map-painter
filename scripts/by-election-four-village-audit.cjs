'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core.js');
const specs=[{"id":"by:council:2008-04-12:澎湖县:3","date":"2008-04-12","office":"council","ballot":"regional","county":"10016","version":"2015 年 10 月 01 日版","count":15,"scopeTowns":{"白沙鄉":["10016030",15]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2008-04-12-baisha-verified-village-results.json","file":"assets/by-election-village-reference/2015-10-01/10016030-baisha.json","sha256":"c84eb209eb78eb8a69d536fa328be73fd429c2ee2a9e9b71394152d173f030d7","proof":"reports/research-handoffs/20261221-baisha-village-official-replay.json","sourceSha":"598ec2019ea3bb21a50ebf88163a713e7f92cf38c0e71ff52fc815b1335cee97","keys":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]},{"id":"by:township:2024-07-27:屏东县:長治鄉","date":"2024-07-27","office":"township","ballot":"regional","county":"10013","version":"2022 年 11 月 18 日版","count":16,"scopeTowns":{"長治鄉":["10013060",16]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-07-27-changzhi-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10013060-changzhi.json","sha256":"00995dd43046f97b96fb78d537f527c0aa30ec5fad23c133035a3cec900f6407","proof":"reports/research-handoffs/20261221-changzhi-village-official-replay.json","sourceSha":"c0e3aaa6461e8915939f5053f463edba8c89f8e37476be4ab28e16b474dcd64e","keys":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]},{"id":"by:township:2024-04-13:苗栗县:苗栗市","date":"2024-04-13","office":"township","ballot":"regional","county":"10005","version":"2022 年 11 月 18 日版","count":28,"scopeTowns":{"苗栗市":["10005010",28]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-miaoli-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10005010-miaoli.json","sha256":"bca512738e2b0c495aab774faa5fe42f9e1246403875d2db3b362edb86bb9416","proof":"reports/research-handoffs/20261221-miaoli-village-official-replay.json","sourceSha":"7db204cee56705a3d7a7132ab1064b59efe3f0ab8abfdc8877a17cb7ef44ec6c","keys":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69]},{"id":"by:township:2024-04-13:云林县:虎尾鎮","date":"2024-04-13","office":"township","ballot":"regional","county":"10009","version":"2022 年 11 月 18 日版","count":29,"scopeTowns":{"虎尾鎮":["10009030",29]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-huwei-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10009030-huwei.json","sha256":"f2fa72b1a6bf6994fd4154732233d6bf9e82b5673d370d2a5fd76715fb18c2cc","proof":"reports/research-handoffs/20261221-huwei-village-official-replay.json","sourceSha":"0014a54d841c236df85943fc8aa3c77b9925555198128a09a586c3336c16dc78","keys":[122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175]}];
const stat=['electorate','ballots','valid','invalid'];
const n=x=>Number.isSafeInteger(x)&&x>=0;
function verify(read,contest,s){
 const d=read(s.returns),e=read(s.proof),m=C.villageReference(s.id),f=read(s.file);
 A.ok(contest?.id===s.id&&contest.office===s.office&&contest.electorate===s.ballot&&contest.date===s.date&&contest.nature==='by-election');
 A.ok(d.contestId===s.id&&e.contestId===s.id&&d.publicationStatus==='official-form8-village-results');
 A.equal(d.source.sha256,s.sourceSha);A.deepEqual(d.source,e.source); A.equal(e.reference.exactElectionDayBoundary,false);
 A.equal(m.sha256,e.reference.shapeSha256);A.equal(C.villageReferenceRows(d,f)?.length,s.count);
 A.deepEqual(d.ballotOrder,contest.candidates.map(({number,name})=>({number,name})));
 const raw=read(e.reference.source).filter(x=>x.townId===e.reference.townCode);
 const geom=({id,d,box})=>({id,d,box});A.deepEqual(f.map(geom),raw.map(geom));
 A.deepEqual(e.rows.map(x=>x.station),s.keys);
 const seen=new Set();
 for(const u of d.units){
  const r=e.rows.filter(x=>x.name===u.villageNameAsPrinted);A.ok(r.length>0);
  A.equal(u.villageOfficialCode,e.reference.codes[u.villageNameAsPrinted]);
  A.deepEqual(u.originalRowReferences,r.map(x=>({id:x.station,pdfPage:x.page})));
  for(const x of r){A.ok(!seen.has(x.station));seen.add(x.station);A.ok(stat.every(k=>n(x.turnout[k]))&&x.votes.length===d.ballotOrder.length&&x.votes.every(n));A.equal(x.votes.reduce((a,b)=>a+b,0),x.turnout.valid);A.equal(x.turnout.valid+x.turnout.invalid,x.turnout.ballots);A.ok(x.turnout.ballots<=x.turnout.electorate);}
  A.deepEqual(u.ballotVotes,d.ballotOrder.map((_,i)=>r.reduce((a,x)=>a+x.votes[i],0)));
  A.deepEqual(u.turnout,Object.fromEntries(stat.map(k=>[k,r.reduce((a,x)=>a+x.turnout[k],0)])));
 }
 A.equal(seen.size,e.rows.length);
 stat.forEach(k=>A.equal(d.units.reduce((a,x)=>a+x.turnout[k],0),contest.turnout[k]));
 contest.candidates.forEach((x,i)=>A.equal(d.units.reduce((a,y)=>a+y.ballotVotes[i],0),x.votes));
 return {file:s.returns,units:s.count,voteCells:s.count*d.ballotOrder.length,statisticsFields:s.count*4,grain:'official_printed_whole_village_rollup',fields:['original_returns','statistics'],mapRenderable:false};
}
function apply(read,by,special){
 for(const s of specs){
  const row=special.find(x=>x.id==='village:'+s.id);A.ok(row,s.id);
  row.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===s.id),s);
  row.verifiedActualScope={file:s.proof,scope:'official_printed_village_and_station_names',fields:['actual_scope','mapping'],mapRenderable:false};
  row.state='partial';row.status.votes=row.status.statistics='recorded';
 }
}
module.exports={verify,apply,specs};
