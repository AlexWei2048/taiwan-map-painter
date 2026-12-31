'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 64-row Taoyuan Township annotation.
function priorTaoyuan64Township(s){
 if(s.taoyuan2005Township135Reference)s=require("./taoyuan-township135-2005-proof.cjs").priorTaoyuan135Township(s);
 if(!s.taoyuan2005Township64Reference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-taoyuan-township64/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.taoyuan2005Township64Reference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10003','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'48bc33de27bbf6b4dad506341bac6cb3b152ae3db106ff0ceeb1f72ccd86eccb');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'3ad32c3fd2e9d402002faeebb55446db5870bc2a6f225288afc68a7d60bb96c1');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,64);a.equal(new Set(p.rows.map(r=>r.id)).size,64);a.equal(m.exactElectionDayBoundary,false);
 const raw=q=>fs.readFileSync(path.resolve(__dirname,'../..',q)),parent=raw(p.geometry.parentOldCodedReference),subset=raw(p.geometry.geometryFiles[2]),prior=raw(p.geometry.priorReference);a.equal(hash(parent),p.geometry.parentOldCodedReferenceSHA256);a.equal(hash(subset),m.selectedGeometrySHA256);a.equal(hash(prior),p.geometry.priorReferenceSHA256);const f=JSON.parse(subset),ids=new Set(Object.values(m.unitCodes));a.equal(f.length,64);a.deepEqual(f,JSON.parse(parent).filter(x=>ids.has(x.id)));for(const x of f){a.equal(x.d,JSON.parse(prior).find(y=>y.id===x.id).d);a.ok(['1000305A','10003060','10003110'].includes(x.townId));}
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,r.townCode);a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.taoyuan2005Township64Reference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);a.ok(old.taoyuan2005Township63Reference);return old;
}
module.exports={priorTaoyuan64Township};
