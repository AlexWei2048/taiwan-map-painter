'use strict';
const assert=require('node:assert/strict'), C=require('../history-by-election-core.js');
const id='by:township:2024-04-13:台东县:大武鄉', proof='reports/research-handoffs/20261221-dawu-village-intake-proof.json';
const stat=['electorate','ballots','valid','invalid'];
const original=[
 [1,'南興村','全村',[209,97,3],[535,312,309,3]],
 [2,'尚武村','全村',[396,157,20],[1263,579,573,6]],
 [3,'大武村','全村',[365,155,33],[1192,557,553,4]],
 [4,'大鳥村','全村',[256,262,6],[1024,526,524,2]],
 [5,'大竹村','10–17鄰',[88,121,5],[343,215,214,1]],
 [6,'大竹村','1–9鄰',[50,163,6],[364,220,219,1]]
];
const returnsHash='0ad99bf3d2b8e70b9c78ea6aceb2c0fadcdb9ace5996baccc5bed99e4804d7c4',gazetteHash='965171b07ecee827db06dffc60d90ae2908de82cee8f9f34d2b87897c678a214';
function verify(read,c){
 const m=C.villageReference(id),d=read(m.returns),p=read(proof),features=read(m.file);
 assert.ok(c?.id===id&&c.date===m.date&&c.office==='township'&&c.electorate==='regional'&&c.nature==='by-election');
 assert.equal(p.contest,id);assert.equal(d.contestId,id);assert.equal(d.source.sha256,returnsHash);assert.equal(p.source.returns.sha256,returnsHash);
 assert.equal(d.source.scopeNotice.sha256,gazetteHash);assert.equal(p.source.roster.sha256,gazetteHash);
 assert.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 const mapPoints=x=>({id:x.id,d:x.d,box:x.box});
 assert.deepEqual(features.map(mapPoints),read(p.referenceGeometry.path).filter(x=>x.townId==='10014100').map(mapPoints));
 assert.equal(p.referenceGeometry.exactElectionDayBoundary,false);assert.equal(C.villageReferenceRows(d,features)?.length,5);
 const seen=new Set();
 for(const u of d.units){
  const xs=original.filter(r=>r[1]===u.villageNameAsPrinted);assert.ok(xs.length);
  assert.deepEqual(u.originalRowReferences,xs.map(([id,,officialGazetteScope])=>({id,pdfPage:1,officialGazetteScope})));
  xs.forEach(([x])=>{assert.ok(!seen.has(x));seen.add(x)});
  assert.deepEqual(u.ballotVotes,c.candidates.map((_,i)=>xs.reduce((n,r)=>n+r[3][i],0)));
  assert.deepEqual(u.turnout,Object.fromEntries(stat.map((k,i)=>[k,xs.reduce((n,r)=>n+r[4][i],0)])));
 }
 assert.equal(seen.size,6);
 stat.forEach(k=>assert.equal(d.units.reduce((n,u)=>n+u.turnout[k],0),c.turnout[k]));
 c.candidates.forEach((v,i)=>assert.equal(d.units.reduce((n,u)=>n+u.ballotVotes[i],0),v.votes));
 return {file:m.returns,units:5,voteCells:15,statisticsFields:20,grain:'official_whole_village',mapRenderable:false,fields:['original_returns','statistics']};
}
function apply(read,by,special){
 const row=special.find(x=>x.id==='village:'+id);assert.ok(row);
 row.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===id));
 row.verifiedActualScope={file:proof,scope:'official_whole_village_and_disjoint_neighborhood_ranges',fields:['actual_scope','mapping'],mapRenderable:false};
 row.state='partial';row.status.votes=row.status.statistics='recorded';
}
module.exports={verify,apply,id};
