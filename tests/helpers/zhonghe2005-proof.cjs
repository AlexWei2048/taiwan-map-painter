'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 89-row Zhonghe annotation.
function priorZhonghe(s){
 if(!s.zhonghe2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261229-2005-zhonghe-assembly89/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.zhonghe2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'national-assembly','party','10001','2005-05-14']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'05ecca46ebcdaf48b93b4647057314bb8670215a32f06c21f40d184cf374647c');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'f2e3f8a0ae7d15e73a39379970ed874f07db8b36243918d50661f208a06c19c2');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,89);a.equal(new Set(p.rows.map(r=>r.id)).size,89);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001030');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.zhonghe2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);return old;
}
module.exports={priorZhonghe};
