'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),V=require('../../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'../..',p))),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),bytes=p=>fs.readFileSync(path.resolve(__dirname,'../..',p));
const proofFile='reports/research-handoffs/20261229-2009-yuanlin-dafeng/proof.json',P=read(proofFile),q=P.geometry;
const expectedIds={'mayor-regional':'10:007:00:10A:0260','township-regional':'10:007:00:10A:0260','council-regional':'10:007:04:10A:0260','council-plains':'10:007:09:10A:0260'};
function assertYL2009Unit(s,u,x){
 const key=s.office+'-'+s.ballot,z=P.shards[key],id=expectedIds[key],row=z?.rows?.[id],d=s.yuanlin2009DafengReference;
 a.equal(s.countyCode,'10007');a.equal(s.year,2009);a.equal(s.electionDate,'2009-12-05');a.equal(s.nature,'regular');
 a.equal(u.id,id);a.equal(u.townCode,'1000710A');a.equal(u.nameOfficial,'大峯里');a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');
 a.equal(row.mapId,'10007100030');a.equal(d.unitCodes[u.id],row.mapId);a.equal(x.id,row.mapId);a.equal(x.townId,u.townCode);a.equal(x.sourceTownId,'10007100');a.equal(x.nameOfficial,row.officialName);a.equal(x.sourceReportingKey,u.originalReportingKey);a.equal(u.originalReportingKey,row.originalReportingKey);a.equal(x.exactElectionDayBoundary,false);a.deepEqual(u.votes,row.votes);a.deepEqual(u.statistics,row.statistics);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));
}
function prior2009Yuanlin(s,g){
 const key=s.office+'-'+s.ballot,target=s.countyCode==='10007'&&s.year===2009&&s.electionDate==='2009-12-05'&&s.nature==='regular'&&Object.hasOwn(expectedIds,key);
 if(!target){a.ok(!s.yuanlin2009DafengReference);return s}
 const d=s.yuanlin2009DafengReference,z=P.shards[key],id=expectedIds[key],old={...s};a.ok(d);delete old.yuanlin2009DafengReference;
 a.equal(d.proofFile,proofFile);a.equal(d.proofSHA256,'dbae2ade3dbfaa3c77a3cea43c7ae4acd8347e906facd74a65f17e52e30d34d3');a.equal(sha(bytes(proofFile)),d.proofSHA256);a.equal(z.shard,'assets/village-elections/2009-'+key+'/10007.json');a.equal(sha(JSON.stringify(old)+'\n'),z.oldShardSHA256);a.deepEqual(d.unitCodes,{[id]:'10007100030'});a.deepEqual(Object.keys(z.rows),[id]);a.equal(P.exactElectionDayBoundary,false);a.equal(P.officialRISArchive.members.length,8);a.ok(P.officialRISArchive.members.every(x=>x.rawCode==='10007100030'));a.equal(sha(bytes(P.officialRISArchive.path)),P.officialRISArchive.sha256);
 for(const [file,hash] of [[q.oldFile,q.oldSHA256],[q.priorExtraFile,q.priorExtraSHA256],[q.priorGlyphFile,q.priorGlyphSHA256],[q.extraFile,q.extraSHA256]])a.equal(sha(bytes(file)),hash);
 const po=V.shardGeometrySelection(g,old),pn=V.shardGeometrySelection(g,s),mo=V.shardReferenceMatches(old,po.files.flatMap(read)),mn=V.shardReferenceMatches(s,pn.files.flatMap(read));
 a.deepEqual(po.files,[q.oldFile,q.priorExtraFile,q.priorGlyphFile]);a.deepEqual(pn,{...po,files:[...po.files,q.extraFile],yuanlin2009DafengReferenceSHA256:q.extraSHA256});a.equal(pn.exactElectionDayBoundary,false);a.deepEqual([mo.size,mn.size],[588,589]);a.deepEqual([...mn].filter(([id])=>mo.has(id)),[...mo]);assertYL2009Unit(s,s.units.find(u=>u.id===id),mn.get(id));
 return old;
}
module.exports={prior2009Yuanlin,assertYL2009Unit};
