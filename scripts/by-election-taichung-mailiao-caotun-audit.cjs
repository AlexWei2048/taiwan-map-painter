'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core.js');
const specs=[{"id":"by:council:2024-04-13:台中市:15","date":"2024-04-13","office":"council","ballot":"plains","county":"66000","version":"2022 年 11 月 18 日版","count":2,"scopeTowns":{"大肚區":["66000240",1],"南區":["66000030",1]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-taichung-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/66000-taichung-2024-25.json","sha256":"bdd255f46c33081eeec88772f4faab6df1fae8b37a76898c1417df89fcca90d8","proof":"reports/research-handoffs/20261221-taichung-village-scope-replay.json","stations":[9,26],"partialCoverage":true},{"id":"by:township:2024-04-13:云林县:麥寮鄉","date":"2024-04-13","office":"township","ballot":"regional","county":"10009","version":"2022 年 11 月 18 日版","count":13,"scopeTowns":{"麥寮鄉":["10009130",13]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-mailiao-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10009-mailiao-2024-25.json","sha256":"8347a2a42360624653464f16084aacb62bcdf8490e5753e8893964725a4079be","proof":"reports/research-handoffs/20261221-mailiao-village-scope-replay.json","stations":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37]},{"id":"by:township:2025-01-18:南投县:草屯鎮","date":"2025-01-18","office":"township","ballot":"regional","county":"10008","version":"2022 年 11 月 18 日版","count":27,"scopeTowns":{"草屯鎮":["10008030",27]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2025-01-18-caotun-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10008-caotun-2024-25.json","sha256":"b12087f078d748cc65927d8f6e98b13b0968cbc5b93ea57b392b686b93191f99","proof":"reports/research-handoffs/20261221-caotun-village-scope-replay.json","stations":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77]}];
const stat=['electorate','ballots','valid','invalid'];
const good=x=>Number.isSafeInteger(x)&&x>=0;
const townProof='reports/research-handoffs/20261221-taichung-d15-original-scope-and-statistics.json';
function verifyTown(read,c){
 const p=read(townProof),g=read('sources/history-by-election-gazette-returns.json')[c.id];
 A.equal(p.contest,c.id);A.equal(c.town_results.length,29);A.equal(c.partial_town_results,undefined);
 A.equal(c.town_result_evidence,townProof);A.deepEqual(g.town_results,c.town_results);
 A.equal(p.rows.length,35);A.deepEqual(p.rows.map(x=>x.station),Array.from({length:35},(_,i)=>i+1));
 A.deepEqual(p.rows.filter(r=>r.rawDistrict!==r.adoptedDistrict).map(r=>[r.station,r.rawDistrict,r.adoptedDistrict,r.turnout.electorate]),[[21,'北屯區','北區',434]]);
 const previous=new Map(c.precinct_electorate_evidence.precincts.map(r=>[r.precinct,r]));
 for(const q of p.rows){
  const x=previous.get(q.station);A.equal(q.adoptedDistrict,x.name);A.equal(q.turnout.electorate,x.electorate);
  A.ok(q.votes.every(good)&&stat.every(k=>good(q.turnout[k])));A.equal(q.votes.reduce((a,b)=>a+b,0),q.turnout.valid);
  A.equal(q.turnout.valid+q.turnout.invalid,q.turnout.ballots);A.ok(q.turnout.ballots<=q.turnout.electorate);
 }
 for(const u of c.town_results){
  const r=p.rows.filter(x=>x.adoptedDistrict===u.name);A.ok(r.length);
  A.deepEqual(u.turnout,Object.fromEntries(stat.map(k=>[k,r.reduce((a,x)=>a+x.turnout[k],0)])));
  A.deepEqual(u.candidates.map(x=>x.votes),c.candidates.map((_,i)=>r.reduce((a,x)=>a+x.votes[i],0)));
 }
 stat.forEach(k=>A.equal(c.town_results.reduce((n,x)=>n+x.turnout[k],0),c.turnout[k]));
 c.candidates.forEach((x,i)=>A.equal(c.town_results.reduce((n,u)=>n+u.candidates[i].votes,0),x.votes));
}
function verify(read,c,s){
 const d=read(s.returns),e=read(s.proof),m=C.villageReference(s.id),f=read(s.file);
 A.equal(c.id,d.contestId);A.equal(c.date,d.date);A.equal(c.office,d.office);A.equal(c.electorate,d.ballot);
 A.equal(d.source.sha256,'84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a');A.deepEqual(d.source,e.source);
 A.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 A.equal(e.reference.exactElectionDayBoundary,false);A.equal(m.sha256,e.reference.shapeSha256);A.equal(C.villageReferenceRows(d,f)?.length,s.count);
 const g=read(e.reference.path),k=x=>({id:x.id,d:x.d,box:x.box});
 for(const a of f){const t=g.find(x=>x.id===a.id);A.ok(t);A.deepEqual(k(a),k(t));}
 A.deepEqual(e.rows.map(x=>x.station),s.stations);A.equal(Object.keys(e.stationScope).length,s.stations.length);
 const used=new Set();
 for(const u of d.units){
  const r=e.rows.filter(x=>x.name===u.villageNameAsPrinted&&x.town===u.townNameAsPrinted);A.ok(r.length);
  A.deepEqual(u.originalRowReferences,r.map(x=>({id:x.station})));
  for(const q of r){A.ok(!used.has(q.station));used.add(q.station);A.equal(e.stationScope[q.station],q.name);
   A.ok(q.votes.length===d.ballotOrder.length&&q.votes.every(good)&&stat.every(k=>good(q.turnout[k])));A.equal(q.votes.reduce((a,b)=>a+b,0),q.turnout.valid);
   A.equal(q.turnout.valid+q.turnout.invalid,q.turnout.ballots);A.ok(q.turnout.ballots<=q.turnout.electorate);
  }
  A.deepEqual(u.ballotVotes,d.ballotOrder.map((_,i)=>r.reduce((a,x)=>a+x.votes[i],0)));
  A.deepEqual(u.turnout,Object.fromEntries(stat.map(k=>[k,r.reduce((a,x)=>a+x.turnout[k],0)])));
 }
 A.equal(used.size,s.stations.length);
 if(s.partialCoverage){
  verifyTown(read,c);const p=read(townProof);
  A.deepEqual([...used],[9,26]);A.deepEqual(e.rows.map(({station,town,name,votes,turnout})=>({station,town,name,votes,turnout})),p.verifiedOneVillageOnly.map(({station,adoptedDistrict,scopeNotice,votes,turnout})=>({station,town:adoptedDistrict,name:scopeNotice,votes,turnout})));
 }else{
  stat.forEach(k=>A.equal(d.units.reduce((a,x)=>a+x.turnout[k],0),c.turnout[k]));
  c.candidates.forEach((x,i)=>A.equal(d.units.reduce((a,y)=>a+y.ballotVotes[i],0),x.votes));
 }
 return {file:s.returns,units:s.count,voteCells:s.count*d.ballotOrder.length,statisticsFields:s.count*4,grain:s.partialCoverage?'partial_independent_whole_villages':'whole_village_complete_rollup',fields:s.partialCoverage?[]:['original_returns','statistics'],mapRenderable:false};
}
function apply(read,by,special){
 for(const s of specs){
  const row=special.find(x=>x.id==='village:'+s.id);A.ok(row,s.id);
  row.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===s.id),s);
  row.verifiedActualScope={file:s.proof,scope:s.partialCoverage?'two_independent_villages_only_no_combined_values':'contemporaneous_voter_jurisdiction',fields:s.partialCoverage?[]:['actual_scope','mapping'],mapRenderable:false};
  row.state='partial';row.status.votes=row.status.statistics=s.partialCoverage?'partial_verified':'recorded';
 }
}
module.exports={verifyTown,verify,apply,specs};
