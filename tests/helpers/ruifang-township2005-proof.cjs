'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 30-row Ruifang Township annotation.
function priorRuifangTownship(s){
 if(!s.ruifangTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-ruifang-township30/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.ruifangTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'7d730e21e219c7a5fd837381784cce326dc39d1cec60ddbbf843f305b321e0b7');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'93b1581cc3021b61fc8280459418e30d0e25e0cecba530e7b42b023e76e4e8bb');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,30);a.equal(new Set(p.rows.map(r=>r.id)).size,30);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001120');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.ruifangTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./shulin-township2005-proof.cjs').priorShulinTownship(old);return old;
}
module.exports={priorRuifangTownship};
