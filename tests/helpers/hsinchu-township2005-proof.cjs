'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 18-row Hsinchu Township annotation.
function priorHsinchuTownship(s){
 if(!s.hsinchu2005Township18Reference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-hsinchu-township18/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.hsinchu2005Township18Reference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10004','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'e785b9e0553c19484c96e0ab31ecdf3ee306f6613e6b5ee75a90a17e82c02bf5');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'37d2c038986fedc897e37045d5542fc80f5c1a72af14a9119944f150ef89f8c3');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,18);a.equal(new Set(p.rows.map(r=>r.id)).size,18);a.equal(m.exactElectionDayBoundary,false);
 const raw=q=>fs.readFileSync(path.resolve(__dirname,'../..',q)),parent=raw(p.geometry.parentOldCodedReference),subset=raw(p.geometry.geometryFiles[1]),prior=raw(p.geometry.priorReference);a.equal(hash(parent),p.geometry.parentOldCodedReferenceSHA256);a.equal(hash(subset),m.selectedGeometrySHA256);a.equal(hash(prior),p.geometry.priorReferenceSHA256);const f=JSON.parse(subset),ids=new Set(Object.values(m.unitCodes));a.equal(f.length,18);a.deepEqual(f,JSON.parse(parent).filter(x=>ids.has(x.id)));for(const x of f){a.equal(x.d,JSON.parse(prior).find(y=>y.id===x.geoOriginalId).d);a.ok(![...p.officialSplitEvidence.splitParents,...p.officialSplitEvidence.newDescendantsExcluded].includes(x.nameOfficial));}
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,r.townCode);a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.hsinchu2005Township18Reference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);return old;
}
module.exports={priorHsinchuTownship};
