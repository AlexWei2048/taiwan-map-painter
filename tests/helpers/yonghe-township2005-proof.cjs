'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 61-row Yonghe Township annotation.
function priorYongheTownship(s){
 if(!s.yongheTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-yonghe-township61/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.yongheTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'5082f96f2b0be57a7bdbda2e0c4dc95f7a9cab641d52e3e46ffb86b83ad4a097');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'0b7f5408e13dc21cda0c50bf26125959d8c08b33abefa5fc0b74e7a960f5ae1e');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,61);a.equal(new Set(p.rows.map(r=>r.id)).size,61);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001040');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.yongheTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./zhonghe-township2005-proof.cjs').priorZhongheTownship(old);return old;
}
module.exports={priorYongheTownship};
