'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 118-row SanchongAssembly annotation.
function priorSanchongAssembly(s){
 if(!s.sanchongAssembly2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261229-2005-sanchong-assembly118/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.sanchongAssembly2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'national-assembly','party','10001','2005-05-14']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'8f645e3b735b59624df56463ae00c33204d526d4f298b78d826f99c4a46b182b');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'b9fd4425921085928ef268314270af6657f337c1149319aa447c71a9d073c855');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,118);a.equal(new Set(p.rows.map(r=>r.id)).size,118);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001020');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.sanchongAssembly2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./zhonghe2005-proof.cjs').priorZhonghe(old);return old;
}
module.exports={priorSanchongAssembly};
