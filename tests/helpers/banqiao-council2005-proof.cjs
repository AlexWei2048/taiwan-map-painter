'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 125-row BanqiaoCouncil annotation.
function priorBanqiaoCouncil(s){
 if(!s.banqiao2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261229-2005-banqiao-council125/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.banqiao2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'council','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'c3e8927b10094332c5e8a2eab3e239bf1e7f9f96d25856ae17ecb43885803176');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'27a6676fa6c18af631a223b1cc270c9a023f933c45ce5a70d53bd226580e2876');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,125);a.equal(new Set(p.rows.map(r=>r.id)).size,125);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001010');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.banqiao2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);return old;
}
module.exports={priorBanqiaoCouncil};
