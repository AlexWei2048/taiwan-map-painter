'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 89-row Zhonghe Township annotation.
function priorZhongheTownship(s){
 if(!s.zhongheTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-zhonghe-township89/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.zhongheTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'e050e8fa39b5a7d1cd7ea9d100771494aa6c5ab482f562d860f7d1a07fe37f27');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'4f73dbb09717745d0a350de0d7815568c44d02ba4ce080181e68e7eaf9aaf980');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,89);a.equal(new Set(p.rows.map(r=>r.id)).size,89);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001030');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.zhongheTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./banqiao-township2005-proof.cjs').priorBanqiaoTownship(old);return old;
}
module.exports={priorZhongheTownship};
