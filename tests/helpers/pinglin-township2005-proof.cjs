'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// This prior replay is valid only for the authenticated 6-row Pinglin Township annotation.
function priorPinglinTownship(s){
 if(s.sanxiaTownship2005DisplayReference)s=require("./sanxia-township2005-proof.cjs").priorSanxiaTownship(s);
 if(!s.pinglinTownship2005DisplayReference)return s;
 const proofFile='reports/research-handoffs/20261230-2005-pinglin-township6/proof.json',b=fs.readFileSync(path.resolve(__dirname,'../..',proofFile)),p=JSON.parse(b),m=s.pinglinTownship2005DisplayReference;
 a.deepEqual([s.year,s.office,s.ballot,s.countyCode,s.electionDate],[2005,'township','regional','10001','2005-12-03']);a.equal(m.proofFile,proofFile);a.equal(hash(b),'c99c858f8f146ebcd5f97136777fc61ca8805cae1be7ca4380f8eec8d88d254a');a.equal(m.proofSHA256,hash(b));a.equal(m.oldShardSHA256,p.oldShardSHA256);a.equal(p.oldShardSHA256,'f7e95586256f9c01a4ed8b9fe4fe8071ff25f3c46858e9e763282afd60a3b8ef');a.deepEqual(m.unitCodes,p.unitCodes);a.equal(p.rows.length,6);a.equal(new Set(p.rows.map(r=>r.id)).size,6);a.equal(m.exactElectionDayBoundary,false);
 for(const r of p.rows){const u=s.units.find(x=>x.id===r.id);a.ok(u);a.equal(u.townCode,'10001200');a.equal(u.nameOfficial,r.name);a.equal(m.unitCodes[r.id],r.mapId);a.deepEqual(u.votes,r.votes);a.deepEqual(u.statistics,r.statistics);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
 const old={...s};delete old.pinglinTownship2005DisplayReference;a.equal(hash(JSON.stringify(old)+'\n'),p.oldShardSHA256);require('./zhonghe-topology-township2005-proof.cjs').priorZhongheTopologyTownship(old);return old;
}
module.exports={priorPinglinTownship};
