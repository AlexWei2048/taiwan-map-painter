'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 125-row BanqiaoMayor annotation.
function priorBanqiaoMayor(s){
 if(!s.banqiaoMayor2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261229-2005-banqiao-mayor125/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.banqiaoMayor2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'mayor','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'0ed689d32c904214b1185882bd2a2f3dc38093dccb53ce4d7a660b43cc6064d6');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'aca26859d6d4c816d0aee6de5900564e42429075e1996dcdd55cd52183e1e622');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,125);a.equal(new Set(p.rows.map(r=>r.id)).size,125);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001010');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.banqiaoMayor2005DisplayReference;a.ok(old.ruifang2005DisplayReference);const bare=require('./ruifang2005-proof.cjs').priorRuifang(old);a.equal(hash(JSON.stringify(bare)+'\n'),p.oldShardSHA256);return old;
}
module.exports={priorBanqiaoMayor};
