'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const proofFile="reports/research-handoffs/20270101-hsinchu-776-three-whole-groups/proof.json",file="assets/village-elections/2026-council-plains/10004.json",sourceId='20270101-hsinchu-776-three-whole-groups',ids=["2026-11-28:council:10004:12:竹東鎮:東華里、中山里","2026-11-28:council:10004:12:竹東鎮:柯湖里、二重里","2026-11-28:council:10004:12:芎林鄉:永興村、石潭村"];
const OLD='634e954d1d471a90fb581aaa056ffe35d49fca65f3985ef62774d2744f6e6bf6',NEW='e2fcd7a246dbab03a238f2c11a7929503fcc955952fab4293c417f6d69fe7ea9',PROOF='aa464a74b5edeca8824f0d9ad6ce71d2f9f1d35590f8feba36b1eb71ee1c7d27',GEOMETRY='bab13b515ee2e89a84e0e680b6f6fa0cd1466a3917226a61c0725df39e648ed6';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const root=path.resolve(__dirname,'..'),bytes=f=>fs.readFileSync(path.join(root,f)),hash=x=>sha(JSON.stringify(x)+'\n');
function target(s){return s?.year===2026&&s.electionDate==='2026-11-28'&&s.nature==='regular'&&s.countyCode==='10004'&&s.office==='council'&&s.ballot==='plains'&&(s.acceptance?.threeWholeGroupEvidence!==undefined||s.coverage?.threeWholeGroupRows!==undefined||s.units?.some(u=>ids.includes(u.id)||u.sourceId===sourceId));}
function prior776(s){
 if(!target(s))return s;
 const raw={...s};if(Object.hasOwn(raw,'file')){assert.equal(raw.file,file);delete raw.file;}
 assert.equal(hash(raw),NEW);assert.deepEqual([s.acceptance.threeWholeGroupEvidence,s.acceptance.threeWholeGroupRows,s.coverage.threeWholeGroupRows],[proofFile,3,3]);
 const old={...raw,units:raw.units.filter(u=>!ids.includes(u.id)),coverage:{...raw.coverage},acceptance:{...raw.acceptance},wholeGroupReference2026:{...raw.wholeGroupReference2026,unitCodes:{...raw.wholeGroupReference2026.unitCodes}}};
 delete old.coverage.threeWholeGroupRows;delete old.acceptance.threeWholeGroupRows;delete old.acceptance.threeWholeGroupEvidence;for(const id of ids)delete old.wholeGroupReference2026.unitCodes[id];
 assert.equal(hash(old),OLD);assert.equal(old.units.length,174);return Object.hasOwn(s,'file')?{...old,file:s.file}:old;
}
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const C=['council:10004:12:002','council:10004:12:001'];
const CID='council:10004:12';
const labels=x=>x.originalLabels.join('').split(/[、，,]/).filter(Boolean);

function total(rows){let a=Object.fromEntries([...K,...C].map(k=>[k,0]));for(let r of rows){for(let k of K)a[k]+=r.statistics[k];for(let v of r.votes)a[v[0]]+=v.length===4?v[2]:v[1];}return a;}
function gate(r,data){
 const u=r.unit, members=u.printedVillageLabels;
 assert.equal(u.contestId,CID);assert.equal(u.unitType,'combined');assert.equal(u.sourceCode,null);assert.equal(u.sourceCodeStatus,'combined_original_reporting_unit_no_member_allocation');
 const related=data.stations.filter(y=>y.contestId===CID&&y.townOfficial===u.townOfficial&&labels(y).some(x=>members.includes(x)));
 assert.deepEqual(related.map(x=>x.station).sort(),r.allStations.map(x=>x.station).sort());
 assert.ok(related.every(x=>labels(x).every(y=>members.includes(y))));
 assert.deepEqual(related.filter(x=>x.statistics.registered_voters>0).map(x=>x.station),u.stationIds);
 assert.deepEqual(related.filter(x=>x.statistics.registered_voters===0).map(x=>x.station).sort(),r.zeroOutside.map(x=>x.station).sort());
 for(const x of related){let a=r.allStations.find(y=>y.station===x.station);assert.deepEqual(x.sourceLocator,a.sourceLocator);assert.deepEqual(x.originalLabels,a.rawLabelLines);assert.deepEqual(x.statistics,a.stats);assert.deepEqual(Object.fromEntries(x.votes.map(y=>[y[0],y[2]])),a.votes);if(x.statistics.registered_voters===0){assert.ok(Object.values(x.statistics).every(n=>n===0));assert.ok(x.votes.every(y=>y[2]===0));}}
 const z=total(related);
 assert.deepEqual(Object.fromEntries(K.map(k=>[k,z[k]])),u.statistics);assert.deepEqual(Object.fromEntries(C.map(k=>[k,z[k]])),Object.fromEntries(u.votes));assert.deepEqual(Object.fromEntries(r.originalTaiwanVotes.votes.map(v=>[v.candidateId,v.votes])),Object.fromEntries(u.votes));assert.deepEqual([...r.originalTaiwanVotes.villages].sort(),[...members].sort());
 const proofScope=new Set(Object.values(r.officialScope).flat().map(y=>y.station));assert.deepEqual([...proofScope].sort(),related.map(x=>x.station).sort());
 assert.equal(z.valid_votes,z[C[0]]+z[C[1]]);assert.equal(z.valid_votes+z.invalid_votes,z.ballots_cast);assert.ok(z.registered_voters>=z.ballots_cast);
}

function check(read,s,parent){
 if(!target(s))return {base:s,additional:[],checks:0};
 const old=prior776(s),rawProof=bytes(proofFile);assert.equal(sha(rawProof),PROOF);const P=JSON.parse(rawProof);assert.deepEqual(P.summary,{newUnits:3,newCandidateCells:6,newStatisticCells:12,newVotesSum:33,newElectorate:82,wholeReferenceAssociations:3,individualVillageMapsAdded:0,legalBoundaryIncrease:0,zeroEligibleStationsRetained:4,sourceStations:19,positiveEligibleStations:15});
 const folder=path.posix.dirname(proofFile),rawFile='assets/village-precincts/2026-council-plains-10004.json',rawBytes=bytes(rawFile),raw=JSON.parse(rawBytes);assert.equal(sha(rawBytes),P.sources[rawFile].sha256);
 const workbook='sources/history-expansion/research/2026-hsinchu-county-council-original/official-precinct-workbook-10004.xls.gz',wb=bytes(workbook);assert.equal(sha(wb),P.sources[workbook].sha256);assert.equal(sha(zlib.gunzipSync(wb)),P.workbookSHA256);
 const scopeBytes=bytes(folder+'/official-scope.json'),dirBytes=bytes(folder+'/official-directory.json'),tvBytes=bytes(folder+'/taiwanvotes-original-village-units.json.gz'),tvKey='sources/history-expansion/research/2026-hsinchu-county-plains-council-village-returns/taiwanvotes-original-village-units.json.gz';
 assert.equal(sha(scopeBytes),P.sources.scope.sha256);assert.equal(sha(dirBytes),P.sources.directory.sha256);assert.equal(sha(tvBytes),P.sources[tvKey].sha256);
 const scope=JSON.parse(scopeBytes),directory=JSON.parse(dirBytes),tv=JSON.parse(zlib.gunzipSync(tvBytes));assert.equal(tv.length,182);
 const g=read('assets/village-history/2026-11-26-council-canonical/10004.json');assert.equal(hash(g),GEOMETRY);
 const newUnits=s.units.filter(u=>ids.includes(u.id)),used=new Set(old.units.flatMap(u=>u.stationIds)),oldMembers=new Set(old.units.flatMap(u=>(u.printedVillageLabels??u.nameOfficial.split('、')).map(n=>u.townOfficial+':'+n))),previousReferenceIds=new Set([...Object.values(old.wholeGroupReference2026.unitCodes).flatMap(x=>x.map(v=>v[0])),...Object.values(old.scopedReference.unitCodes).map(x=>x[0])]);
 assert.deepEqual(newUnits.map(u=>u.id),ids);assert.equal(s.wholeGroupReference2026.electionDayLegalBoundary,false);
 for(const r of P.rows){
  gate(r,raw);const u=newUnits.find(x=>x.id===r.unit.id);assert.deepEqual(u,r.unit);assert.deepEqual(s.wholeGroupReference2026.unitCodes[u.id],r.referenceMembers);
  for(const id of u.stationIds){assert.ok(!used.has(id));used.add(id);}for(const n of u.printedVillageLabels){assert.ok(!oldMembers.has(u.townOfficial+':'+n));oldMembers.add(u.townOfficial+':'+n);}
  const dept=scope.depts.find(x=>x.deptCode===u.cecTownId),dir=directory.depts.find(x=>x.deptCode===u.cecTownId);assert.equal(dir.deptName,u.townOfficial);
  const original=tv.filter(x=>x.town===u.townOfficial&&[...x.villages].sort().join() === [...u.printedVillageLabels].sort().join());assert.equal(original.length,1);assert.deepEqual(original[0],r.originalTaiwanVotes);
  for(const [code,display,name]of r.referenceMembers){assert.ok(!previousReferenceIds.has(code));previousReferenceIds.add(code);const li=dir.lis.filter(x=>x.liName===name);assert.equal(li.length,1);assert.equal(u.townCode+li[0].liCode,code);
   const ss=dept.lis.flatMap(x=>x.tboxs).filter(x=>x.ScopeLiName.includes(name)).map(x=>({station:x.tboxNo,scopeOriginal:x.ScopeLiName,neighborOriginal:x.neighbor}));assert.deepEqual(ss,r.officialScope[name]);const f=g.filter(x=>x.id===code);assert.equal(f.length,1);assert.equal(f[0].name,display);assert.equal(f[0].townId,u.townCode);assert.equal(f[0].canonicalSource,'nlsc-2026-11-26-unsimplified');}
 }
 const archive=read('assets/village-precincts/2026-council-reporting-10004-plains-expanded.json');for(const u of newUnits)assert.ok(!archive.units.some(x=>x.contestId===u.contestId&&(x.stationEvidence?.some(e=>u.stationIds.includes(e.station))||x.townOfficial===u.townOfficial&&x.originalMembers?.some(n=>u.printedVillageLabels.includes(n)))));
 const core=parent??read('assets/history-2026.json');
 for(const [town,display]of [['竹東鎮','竹东镇'],['芎林鄉','芎林乡']]){const rt=total(raw.stations.filter(x=>x.townOfficial===town&&x.contestId===CID)),ft=total(s.units.filter(x=>x.townOfficial===town&&x.contestId===CID));assert.deepEqual(rt,ft);assert.deepEqual(rt,P.parentChecks[town].raw);assert.deepEqual(Object.fromEntries(core.rows.filter(x=>x.level==='town'&&x.town===display&&x.candidateId.startsWith(CID+':')).map(x=>[x.candidateId,x.votes])),P.parentChecks[town].coreParentVotes);}
 const ct=total(raw.stations),cc=core.contests.find(x=>x.contest_id===CID);assert.deepEqual(ct,P.parentChecks.county.raw);for(const k of K)assert.equal(ct[k],cc[k]);for(const x of core.candidacies.filter(x=>x.contest_id===CID))assert.equal(ct[x.candidacy_id],x.votes);
 return {base:old,additional:newUnits,checks:newUnits.reduce((n,u)=>n+u.votes.length+K.length,0)};
}
module.exports={target,prior776,check};
