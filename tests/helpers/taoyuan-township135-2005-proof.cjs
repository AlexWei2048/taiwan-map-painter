'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 135-row Taoyuan Township annotation.
function priorTaoyuan135Township(s){
 if(!s.taoyuan2005Township135Reference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-taoyuan-township135/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.taoyuan2005Township135Reference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10003','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'bfc1059aade914c04f9c4eae08a4e9d4450abcf255a908724c8e9276c4df01c3');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'7bf66fd0bef071b74eef5c1cbe6e5d4666ad168eefa3170f4eb4b972d464515e');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,135);a.equal(new Set(p.rows.map(r=>r.id)).size,135);a.equal(m.exactElectionDayBoundary,false);
 const raw=q=>fs.readFileSync(path.resolve(__dirname,'../..',q)),parent=raw(p.geometry.parentOldCodedReference),subset=raw(p.geometry.geometryFiles[3]),prior=raw(p.geometry.priorReference);a.equal(hash(parent),p.geometry.parentOldCodedReferenceSHA256);a.equal(hash(subset),m.selectedGeometrySHA256);a.equal(hash(prior),p.geometry.priorReferenceSHA256);const f=JSON.parse(subset),ids=new Set(Object.values(m.unitCodes));a.equal(f.length,135);a.deepEqual(f,JSON.parse(parent).filter(x=>ids.has(x.id)));for(const x of f){a.equal(x.d,JSON.parse(prior).find(y=>y.id===x.id).d);a.ok(['10003020','1000304A','10003090'].includes(x.townId));}
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,r.townCode);a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.taoyuan2005Township135Reference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);a.ok(old.taoyuan2005Township64Reference);return old;
}
module.exports={priorTaoyuan135Township};
