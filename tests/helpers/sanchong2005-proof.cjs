'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 118-row Sanchong annotation.
function priorSanchong(s){
 if(!s.sanchong2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261229-2005-sanchong-township118/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.sanchong2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'3146752a38e23391e95eb727681b6868191d13e68e4d94b05cf7bd8efc1f84d3');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'981068339d1078c1dd3e87ebccff5fa8bc42c300ebb9d5df1ff62b89bd272b21');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,118);a.equal(new Set(p.rows.map(r=>r.id)).size,118);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001020');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.sanchong2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);return old;
}
module.exports={priorSanchong};
