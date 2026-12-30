'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 125-row Banqiao Township annotation.
function priorBanqiaoTownship(s){
 if(!s.banqiaoTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261229-2005-banqiao-township125/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.banqiaoTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'bb852981fa7994252cb5094b4b5640ba201a5943c61aa7503d3b277f666d28b1');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'d1490ba70260575e6ff20ff1be58076c844e860b813bfb7de6b1583efd54cd54');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,125);a.equal(new Set(p.rows.map(r=>r.id)).size,125);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001010');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.banqiaoTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./sanchong2005-proof.cjs').priorSanchong(old);return old;
}
module.exports={priorBanqiaoTownship};
