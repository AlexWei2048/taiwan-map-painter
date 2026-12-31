'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=path.resolve(__dirname,'../..');
const bytes=p=>fs.readFileSync(path.join(root,p)),read=p=>JSON.parse(bytes(p)),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const proofPath='reports/research-handoffs/20261231-2005-taoyuan-mayor262/proof.json',key='taoyuan2005Mayor262Reference';
function verifyAndPriorTaoyuanMayor262(s,C,provided){
 if(!s[key])return {shard:s,features:provided};
 const raw=bytes(proofPath),P=JSON.parse(raw),r=s[key],old={...s};delete old[key];
 a.equal(sha(raw),'defd6a3ad581b5685a994e89db36efde68d68f23ac0d827f6e677dfc3ecdf8b3');
 a.deepEqual([s.countyCode,s.year,s.electionDate,s.nature,s.office,s.ballot],['10003',2005,'2005-12-03','regular','mayor','regional']);
 a.equal(r.proofFile,proofPath);a.equal(r.proofSHA256,sha(raw));a.equal(r.date,'2011-01-01');a.equal(r.exactElectionDayBoundary,false);
 a.equal(r.oldShardSHA256,P.oldShardSHA256);a.equal(sha(JSON.stringify(old)+'\n'),'77a27c1dccfd6127872670505c5c0c3e3cea096a152c735e8b004bdb654ff8f8');
 a.deepEqual(r.geometryFiles,P.geometry.files);a.deepEqual(r.geometryLengths,[149,63,64,135]);a.deepEqual(r.geometryLengths,P.geometry.lengths);a.deepEqual(r.geometrySHA256s,P.geometry.sha256s);a.deepEqual(r.unitCodes,P.unitCodes);a.deepEqual(r.oldRuntime,{matched:73,groups:0,locations:69});
 const reg=read('assets/village-geography.json'),oldPlan=C.shardGeometrySelection(reg,old),plan=C.shardGeometrySelection(reg,s);a.equal(oldPlan.status,'historical_reference');a.equal(oldPlan.exactElectionDayBoundary,false);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.date,'2011-01-01');a.deepEqual(oldPlan.files,[r.geometryFiles[0]]);a.deepEqual(plan.files,r.geometryFiles);
 const data=r.geometryFiles.map((f,i)=>{const b=bytes(f);a.equal(sha(b),r.geometrySHA256s[i]);const j=JSON.parse(b);a.equal(j.length,r.geometryLengths[i]);return j});const rows=data.flat(),oldFeatures=data[0];a.equal(rows.length,411);a.equal(oldFeatures.length,149);if(provided!==undefined)a.deepEqual(provided,rows);
 for(const e of P.geometry.priorProofs)a.equal(sha(bytes(e.path)),e.sha256);
 const rawTownship=bytes(P.townshipSourceFile);a.equal(sha(rawTownship),'e4848f73b7ab106f72fd33bdc45b3f3fa5833aae640f3cee4dc909fcf7da81b3');a.equal(sha(rawTownship),P.townshipSourceSHA256);
 const township=JSON.parse(rawTownship),tm=C.shardReferenceMatches(township,rows);a.equal(tm.size,335);a.equal(C.shardGeometrySelection(reg,township).exactElectionDayBoundary,false);
 const b=C.shardReferenceMatches(old,oldFeatures),m=C.shardReferenceMatches(s,rows),g0=C.shardCombinedReferences(old,oldFeatures),g=C.shardCombinedReferences(s,rows);a.deepEqual([b.size,m.size,g0.size,g.size],[73,335,0,0]);a.deepEqual([...m].filter(([id])=>b.has(id)),[...b]);a.deepEqual([...g],[...g0]);
 const l0=C.displayLocations(old,oldPlan,oldFeatures,b,g0,reg),l=C.displayLocations(s,plan,rows,m,g,reg);a.deepEqual([l0.size,l.size],[69,69]);a.deepEqual([...l],[...l0]);
 const added=new Map([...m].filter(([id])=>!b.has(id)).map(([id,x])=>[id,x.id]));a.deepEqual(added,new Map(Object.entries(r.unitCodes)));a.equal(P.rows.length,262);a.equal(new Set(P.rows.map(x=>x.id)).size,262);
 for(const q of P.rows){const u=s.units.find(x=>x.id===q.id),v=township.units.find(x=>x.id===q.townshipReferenceId),f=m.get(q.id);a.ok(u&&v&&f);a.equal(u.archiveReportingKey,v.id);a.equal(u.archiveReportingKey,q.archiveReportingKey);a.equal(u.originalReportingKey,q.originalReportingKey);a.equal(u.nameOfficial,q.nameOfficial);a.equal(v.nameOfficial,q.nameOfficial);a.equal(u.townOfficial,q.townOfficial);a.equal(u.townCode,q.townCode);a.equal(f.id,q.mapId);a.equal(f.nameOfficial,u.nameOfficial);a.equal(f.townId,u.townCode);a.equal(f.sourceReportingKey,u.originalReportingKey);a.equal(f.exactElectionDayBoundary,false);a.deepEqual(u.votes,q.votes);a.deepEqual(u.statistics,q.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.equal(tm.get(v.id)?.id,q.mapId);a.deepEqual(rows.find(x=>x.id===f.id)?.d,f.d);}
 a.deepEqual([P.summary.selected,P.summary.selectedVoteCells,P.summary.selectedStatisticsCells,P.summary.countyUnits,P.summary.townAggregatesExact],[262,786,1048,462,13]);a.equal(s.units.length,462);a.deepEqual(C.validate(s),[]);
 return {shard:old,features:oldFeatures};
}
module.exports={verifyAndPriorTaoyuanMayor262};
