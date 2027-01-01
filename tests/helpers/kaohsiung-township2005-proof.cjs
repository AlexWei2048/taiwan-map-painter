'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=path.resolve(__dirname,'../..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const key='kaohsiung2005Township71Reference',proof='reports/research-handoffs/20261231-2005-kaohsiung-township-sameday71/proof.json';
function verifyAndPriorKaohsiung71(s,V,registry){
 if(!s[key])return s;
 const raw=fs.readFileSync(path.join(root,proof));A.equal(sha(raw),'93045abb1cbe7c92fcf039da6b87003f1777353ab4f6f512e60423b2f51edc9f');const P=JSON.parse(raw),r=P.pin,old={...s};delete old[key];
 A.deepEqual([s.countyCode,s.year,s.electionDate,s.office,s.ballot,s.nature],['10012',2005,'2005-12-03','township','regional','regular']);A.deepEqual(s[key],r);A.equal(sha(JSON.stringify(old)+'\n'),r.oldShardSHA256);
 const G=registry||read('assets/village-geography.json'),p0=V.shardGeometrySelection(G,old),pn=V.shardGeometrySelection(G,s);A.deepEqual(pn.files,r.files);A.deepEqual(p0.files,r.files.slice(0,-1));A.equal(pn.date,'2011-01-01');A.equal(pn.exactElectionDayBoundary,false);
 const F0=p0.files.flatMap(read),F=pn.files.flatMap(read);A.equal(sha(JSON.stringify(F0)+'\n'),r.oldGeometrySHA256);A.equal(sha(JSON.stringify(F)+'\n'),r.geometrySHA256);A.equal(F.length,417);
 const before=V.shardReferenceMatches(old,F0),after=V.shardReferenceMatches(s,F),g0=V.shardCombinedReferences(old,F0),g=V.shardCombinedReferences(s,F),l0=V.displayLocations(old,p0,F0,before,g0,G),l=V.displayLocations(s,pn,F,after,g,G);
 A.deepEqual([before.size,after.size,g0.size,g.size,l0.size,l.size],[334,405,0,0,21,3]);A.deepEqual([...after].filter(([id])=>before.has(id)),[...before]);A.deepEqual([...g],[...g0]);A.deepEqual([...l],[...l0].filter(([id])=>!Object.hasOwn(r.unitCodes,id)));
 A.deepEqual(new Map([...after].filter(([id])=>!before.has(id)).map(([id,g])=>[id,g.id])),new Map(Object.entries(r.unitCodes)));A.equal(P.rows.length,71);A.equal(P.hold.length,15);
 for(const row of P.rows){const u=old.units.find(x=>x.id===row.id),m=after.get(row.id),f=F.find(x=>x.id===row.mapId);A.ok(u&&m&&f);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.equal(m.exactElectionDayBoundary,false);A.equal(m.id,row.mapId);A.equal(m.geoOriginalId,row.geoOriginalId);A.equal(m.nameOfficial,row.name);A.equal(m.townId,row.townCode);A.equal(m.sourceReportingKey,row.sourceReportingKey);A.equal(m.d,f.d);A.deepEqual(u.votes,row.votes);A.deepEqual(u.statistics,row.statistics);}
 for(const [id,town,name] of P.hold){const u=s.units.find(x=>x.id===id);A.ok(u);A.equal(u.townOfficial,town);A.equal(u.nameOfficial,name);A.ok(!after.has(id));}
 A.deepEqual(V.validate(s),[]);return old;
}
module.exports={verifyAndPriorKaohsiung71};
