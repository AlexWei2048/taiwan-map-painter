'use strict';
const A=require('node:assert/strict'), C=require('../history-by-election-core.js');
const id='by:mayor:2020-08-15:高雄市:all', date='2020-08-15';
const pre='reports/research-handoffs/20261221-kaohsiung-2020-';
const digest='6a9b9493ef5ab39d4af48456a75330d4054027cb98c90d8a94ce5b94098f6d81';
const fields=['valid','invalid','ballots','electorate'];
const count=x=>Number.isSafeInteger(x)&&x>=0;
function verify(read,c){
 const p=read(pre+'mountain-village-evidence.json'), e=read(pre+'four-more-districts.json'), q=read(pre+'qishan-meinong.json');
 const k=read(pre+'alian-tianliao-yongan.json'); A.equal(k.officialReportSHA256,digest); A.equal(k.quarantinedRows.length,0);
 const m=C.villageReference(id), d=read(m.returns), shapes=read(m.file);
 A.equal(c.id,id); A.equal(c.date,date); A.equal(c.office,'mayor'); A.equal(c.electorate,'regional');
 A.equal(d.source.sha256,digest); A.equal(p.source.sha256,digest); A.equal(q.officialReportSHA256,digest);
 A.equal(d.source.url,p.source.url); A.equal(d.publicationStatus,'official-printed-form4-partial-village-results');
 A.deepEqual(d.ballotOrder,c.candidates.map(({name,number})=>({name,number})));
 A.equal(q.quarantinedRows.length,0);
 const stations=[...p.acceptedScope.stations,...e.scope,...q.scopeVerifiedRows,...k.scopeVerifiedRows];
 A.deepEqual(stations.map(x=>x.station).sort((a,b)=>a-b),[...Array.from({length:129},(_,i)=>i+1),...Array.from({length:45},(_,i)=>i+216)]);
 const sourceShapes=new Map(read('assets/village-history/2019-11-21/64000.json').map(x=>[x.id,x]));
 A.equal(C.villageReferenceRows(d,shapes)?.length,127);
 const repair=read(pre+'yuemei-reference-repair.json');
 A.equal(repair.sourceSHA256,'cc7e99ad01b3d1377d34c8e8ee89dafaabb4f3def2cb5ac1451125d737dd0ffd');
 A.equal(repair.datedReference,'2019-11-21'); A.equal(repair.electionDayExact,false);
 A.equal(repair.neighborPairsNoAreaOverlap,12); A.equal(repair.moon.code,'64000340006');
 A.equal(repair.candidateMapSHA256,m.sha256); A.equal(repair.reprojectedCodes.length,7);
 for(const s of shapes){
   const prior=sourceShapes.get(s.id); A.ok(prior);
   if(!repair.reprojectedCodes.includes(s.id)){A.deepEqual(s,{...prior,town:s.town});continue;}
   A.equal(s.nameOfficial,prior.nameOfficial); A.equal(s.townId,prior.townId);
   A.ok(s.box.every((v,i)=>Math.abs(v-prior.box[i])<=0.012));
 }
 const seen=new Set(), by=new Set();
 for(const u of d.units){
  const s=stations.filter(x=>x.code===u.villageOfficialCode);
  A.ok(s.length); A.ok(s.every(x=>(x.village??x.villageInScope)===u.villageNameAsPrinted&&x.district===u.townNameAsPrinted));
  A.deepEqual(u.originalRowReferences,s.map(x=>({id:x.station,pdfPage:x.returnsPage,scopePage:x.scopePage,officialGazetteScope:x.scope})));
  const totals=Array(7).fill(0); by.add(u.townNameAsPrinted);
  for(const x of s){
   A.ok(!seen.has(x.station)); seen.add(x.station);
   A.ok(x.values.length===7&&x.values.every(count));
   A.equal(x.values[0]+x.values[1]+x.values[2],x.values[3]); A.equal(x.values[3]+x.values[4],x.values[5]); A.ok(x.values[5]<=x.values[6]);
   x.values.forEach((v,i)=>{totals[i]+=v});
  }
  A.deepEqual(u.ballotVotes,totals.slice(0,3));
  A.deepEqual(u.turnout,Object.fromEntries(fields.map((k,i)=>[k,totals[i+3]])));
 }
 A.equal(seen.size,174); A.equal(by.size,12); A.equal(d.units.length,127);
 c.candidates.forEach((x,i)=>A.ok(d.units.reduce((a,u)=>a+u.ballotVotes[i],0)<x.votes));
 for(const k of fields)A.ok(d.units.reduce((a,u)=>a+u.turnout[k],0)<c.turnout[k]);
 return {file:m.returns,units:127,verifiedDistricts:12,expectedDistricts:38,voteCells:381,statisticsFields:508,referenceMapUnits:127,grain:'official_whole_village_partial_city',mapRenderable:false,fields:[]};
}
function apply(read,by,special){
 const row=special.find(x=>x.id==='village:'+id),c=by.contests.find(x=>x.id===id);
 A.ok(row); row.verifiedVillageReturns=verify(read,c);
 row.state='partial'; row.status.votes=row.status.statistics='partial_verified';
}
module.exports={id,verify,apply};

