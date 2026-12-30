'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 24-row Sanxia Township annotation.
function priorSanxiaTownship(s){
 if(s.tamsuiTownship2005DisplayReference)s=require("./tamsui-township2005-proof.cjs").priorTamsuiTownship(s);
 if(!s.sanxiaTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-sanxia-township24/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.sanxiaTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'dc46a80cd19fc539b1651ee5231f73da2e2344ac84f3d29a41b9f9db11a55eb5');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'14d9b7de46320927db1b33ce0cf166a87ba55575d26a6f828a5ea262916e2909');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,24);a.equal(new Set(p.rows.map(r=>r.id)).size,24);a.equal(m.exactElectionDayBoundary,false);
 const raw=q=>fs.readFileSync(path.resolve(__dirname,'../..',q)),parent=raw(p.geometry.parentOldCodedReference),subset=raw(p.geometry.geometryFiles[2]),prior=raw(p.geometry.priorReference);a.equal(hash(parent),p.geometry.parentOldCodedReferenceSHA256);a.equal(hash(subset),m.selectedGeometrySHA256);a.equal(hash(prior),p.geometry.priorReferenceSHA256);const f=JSON.parse(subset),ids=new Set(Object.values(m.unitCodes));a.equal(f.length,24);a.deepEqual(f,JSON.parse(parent).filter(x=>ids.has(x.id)));for(const x of f){a.equal(x.d,JSON.parse(prior).find(y=>y.id===x.geoOriginalId).d);a.ok(!['龍埔里','永舘里'].includes(x.nameOfficial));}
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001090');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.sanxiaTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./pinglin-township2005-proof.cjs').priorPinglinTownship(old);return old;
}
module.exports={priorSanxiaTownship};
