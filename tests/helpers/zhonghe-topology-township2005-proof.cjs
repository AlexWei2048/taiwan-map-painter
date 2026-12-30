'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 2-row Zhonghe topology Township annotation.
function priorZhongheTopologyTownship(s){
 if(!s.zhongheTopologyTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-zhonghe-township2-topology/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.zhongheTopologyTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'36ad7f25b483cb6d8304395bb745c96b43a96a405adb3c79e7d31dc434b6e7ee');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'2dac9d72e96a5ec071701a669977e6e596beaf541b5b249044d34679f8e78cb3');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,2);a.equal(new Set(p.rows.map(r=>r.id)).size,2);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001030');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.zhongheTopologyTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./ruifang-township2005-proof.cjs').priorRuifangTownship(old);return old;
}
module.exports={priorZhongheTopologyTownship};
