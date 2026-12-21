'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core.js');
const specs=[{"id":"by:township:2023-08-05:彰化县:北斗鎮","date":"2023-08-05","office":"township","ballot":"regional","county":"10007","version":"2022 年 11 月 18 日版","count":15,"scopeTowns":{"北斗鎮":["10007190",15]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2023-08-05-beidou-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10007-beidou-local.json","sha256":"fb941da4cc05c6218ec7351bdc7a8ee3fa7d123729706896f7a4059a105f0632","proof":"reports/research-handoffs/20261221-beidou-village-final-replay.json","stations":30},{"id":"by:township:2023-06-18:花蓮县:富里鄉","date":"2023-06-18","office":"township","ballot":"regional","county":"10015","version":"2022 年 11 月 18 日版","count":13,"scopeTowns":{"富里鄉":["10015100",13]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2023-06-18-fuli-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10015-fuli-local.json","sha256":"f33c50cc1aa8c8937f6b1ca07d72754ca4cdef4bdab098c1588e97bbbe68afd4","proof":"reports/research-handoffs/20261221-fuli-village-reference.json","stations":13},{"id":"by:township:2025-01-11:屏东县:新埤鄉","date":"2025-01-11","office":"township","ballot":"regional","county":"10013","version":"2022 年 11 月 18 日版","count":7,"scopeTowns":{"新埤鄉":["10013150",7]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2025-01-11-xinpi-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10013-xinpi-local.json","sha256":"9cb202d7746849f249fe5359b48f9a2ac3b15e163f0959d50c3a679e5a042748","proof":"reports/research-handoffs/20261221-xinpi-village-final-replay.json","stations":13}];
const stats=['electorate','ballots','valid','invalid'];
const num=x=>Number.isSafeInteger(x)&&x>=0;
function verify(read,c,s){
 const d=read(s.returns),p=read(s.proof),m=C.villageReference(s.id);
 A.equal(c.id,s.id);A.equal(d.contestId,s.id);A.equal(p.contestId,s.id);A.equal(c.date,s.date);
 A.equal(d.date,c.date);A.equal(d.office,c.office);A.equal(d.ballot,c.electorate);
 A.equal(d.publicationStatus,'official-cec-database-village-results');A.deepEqual(d.source,p.source);
 A.equal(d.source.sha256,'84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a');
 A.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 A.equal(p.remainingScopeNotice,!s.file);A.equal(p.reference.exactElectionDayBoundary,false);
 if(!s.file){A.equal(m,null);A.equal(d.mapRenderable,false);}
 else {
  const f=read(s.file),b=new Map(read(p.reference.source).map(r=>[r.id,r]));
  A.equal(m.sha256,p.reference.shapeSha256);A.equal(C.villageReferenceRows(d,f)?.length,s.count);
  for(const x of f){const r=b.get(x.id);A.equal(x.d,r.d);A.deepEqual(x.box,r.box);A.equal(x.townId,r.townId);}
 }
 A.equal(d.units.length,s.count);A.equal(p.rows.length,s.stations);A.deepEqual(p.rows.map(r=>r.station),Array.from({length:s.stations},(_,i)=>i+1));A.equal(p.stationScope.length,s.stations);
 const seen=new Set();
 for(const u of d.units){
  const rr=p.rows.filter(r=>r.name===u.villageNameAsPrinted);A.ok(rr.length);
  A.deepEqual(u.originalRowReferences,rr.map(x=>({id:x.station})));
  for(const q of rr){A.ok(!seen.has(q.station));seen.add(q.station);A.equal(p.stationScope[q.station-1],u.villageNameAsPrinted);
   A.ok(q.votes.every(num)&&stats.every(k=>num(q.turnout[k])));
   A.equal(q.votes.reduce((a,b)=>a+b,0),q.turnout.valid);A.equal(q.turnout.valid+q.turnout.invalid,q.turnout.ballots);A.ok(q.turnout.ballots<=q.turnout.electorate);
  }
  A.deepEqual(u.ballotVotes,d.ballotOrder.map((_,i)=>rr.reduce((a,x)=>a+x.votes[i],0)));
  A.deepEqual(u.turnout,Object.fromEntries(stats.map(k=>[k,rr.reduce((a,x)=>a+x.turnout[k],0)])));
 }
 A.equal(seen.size,s.stations);
 stats.forEach(k=>A.equal(d.units.reduce((a,x)=>a+x.turnout[k],0),c.turnout[k]));
 c.candidates.forEach((x,i)=>A.equal(d.units.reduce((a,y)=>a+y.ballotVotes[i],0),x.votes));
 return {file:s.returns,units:s.count,voteCells:s.count*d.ballotOrder.length,statisticsFields:s.count*4,grain:'official_direct_village_rollup',fields:['original_returns','statistics'],mapRenderable:false};
}
function apply(read,by,special){
 for(const s of specs){
  const r=special.find(t=>t.id==='village:'+s.id);A.ok(r,s.id);
  r.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===s.id),s);
  if(s.file)r.verifiedActualScope={file:s.proof,scope:'official_published_residential_scope',fields:['actual_scope','mapping'],mapRenderable:false};
  r.state='partial';r.status.votes=r.status.statistics='recorded';
 }
}
module.exports={verify,apply,specs};
