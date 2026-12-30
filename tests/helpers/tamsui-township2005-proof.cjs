'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 28-row Tamsui Township annotation.
function priorTamsuiTownship(s){
 if(s.taishanTownship2005DisplayReference)s=require("./taishan-township2005-proof.cjs").priorTaishanTownship(s);
 if(!s.tamsuiTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-tamsui-township28/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.tamsuiTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'fd8e86c5aa60401d8ff1d02920b9895b2768c06f87de8edffb019242ba49b846');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'f81d1e574c8fcc57770b0380f71321d8d69a808d7864522f08afa246002b3480');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,28);a.equal(new Set(p.rows.map(r=>r.id)).size,28);a.equal(m.exactElectionDayBoundary,false);
 const raw=q=>fs.readFileSync(path.resolve(__dirname,'../..',q)),parent=raw(p.geometry.parentOldCodedReference),subset=raw(p.geometry.geometryFiles[3]),prior=raw(p.geometry.priorReference);a.equal(hash(parent),p.geometry.parentOldCodedReferenceSHA256);a.equal(hash(subset),m.selectedGeometrySHA256);a.equal(hash(prior),p.geometry.priorReferenceSHA256);const f=JSON.parse(subset),ids=new Set(Object.values(m.unitCodes));a.equal(f.length,28);a.deepEqual(f,JSON.parse(parent).filter(x=>ids.has(x.id)));for(const x of f){a.equal(x.d,JSON.parse(prior).find(y=>y.id===x.geoOriginalId).d);a.ok(![...p.officialSplitEvidence.splitParents,...p.officialSplitEvidence.newDescendantsExcluded].includes(x.nameOfficial));}
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001100');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.tamsuiTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./sanxia-township2005-proof.cjs').priorSanxiaTownship(old);return old;
}
module.exports={priorTamsuiTownship};
