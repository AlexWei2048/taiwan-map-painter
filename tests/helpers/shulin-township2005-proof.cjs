'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 41-row Shulin Township annotation.
function priorShulinTownship(s){
 if(!s.shulinTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-shulin-township41/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.shulinTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'aeb1820e881f9035994d7b936a870fb5b3cd05ce774496e71d122e688fbb0cec');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'6a0fe2ab751ccf2d0776382b8defc4959eab025715d07e665fddf2d8458992bb');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,41);a.equal(new Set(p.rows.map(r=>r.id)).size,41);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001070');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.shulinTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./yonghe-township2005-proof.cjs').priorYongheTownship(old);return old;
}
module.exports={priorShulinTownship};
