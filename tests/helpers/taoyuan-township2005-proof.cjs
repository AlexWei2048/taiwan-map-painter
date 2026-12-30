'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 63-row Taoyuan Township annotation.
function priorTaoyuanTownship(s){
 if(s.taoyuan2005Township135Reference)s=require("./taoyuan-township135-2005-proof.cjs").priorTaoyuan135Township(s);
 if(s.taoyuan2005Township64Reference)s=require("./taoyuan-township64-2005-proof.cjs").priorTaoyuan64Township(s);
 if(!s.taoyuan2005Township63Reference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-taoyuan-township63/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.taoyuan2005Township63Reference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10003','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'5e62ffb3ec1b5710e568ceae8b485bceaaeb85349a7847c5cff3237f97fd6841');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'3a9440034519693c6c587748cf911b1971b2545cd5c5f14b7026cdac65a5305e');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,63);a.equal(new Set(p.rows.map(r=>r.id)).size,63);a.equal(m.exactElectionDayBoundary,false);
 const raw=q=>fs.readFileSync(path.resolve(__dirname,'../..',q)),parent=raw(p.geometry.parentOldCodedReference),subset=raw(p.geometry.geometryFiles[1]),prior=raw(p.geometry.priorReference);a.equal(hash(parent),p.geometry.parentOldCodedReferenceSHA256);a.equal(hash(subset),m.selectedGeometrySHA256);a.equal(hash(prior),p.geometry.priorReferenceSHA256);const f=JSON.parse(subset),ids=new Set(Object.values(m.unitCodes));a.equal(f.length,63);a.deepEqual(f,JSON.parse(parent).filter(x=>ids.has(x.id)));for(const x of f){a.equal(x.d,JSON.parse(prior).find(y=>y.id===x.id).d);a.ok(['10003070','10003120','10003130'].includes(x.townId));}
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,r.townCode);a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.taoyuan2005Township63Reference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);return old;
}
module.exports={priorTaoyuanTownship};
