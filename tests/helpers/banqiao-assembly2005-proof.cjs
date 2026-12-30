'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 125-row BanqiaoAssembly annotation.
function priorBanqiaoAssembly(s){
 if(!s.banqiaoAssembly2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-banqiao-assembly125/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.banqiaoAssembly2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'national-assembly','party','10001','2005-05-14']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'a073a5f27e3823183ae7760cfe31895dc326875999cbac6e30aeb2d7a0e0d85a');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'39fd5f58f6de8d4cb7a67466e9b665d4ee174a3b4523c3a2bab92383314244f1');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,125);a.equal(new Set(p.rows.map(r=>r.id)).size,125);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001010');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.banqiaoAssembly2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./sanchong-assembly2005-proof.cjs').priorSanchongAssembly(old);return old;
}
module.exports={priorBanqiaoAssembly};
