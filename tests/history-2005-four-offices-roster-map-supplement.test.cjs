const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),G=require('../assets/village-geography.json');
const proof=require('../reports/research-handoffs/20261224-2005-four-offices-roster-maps/proof.json');
const read=p=>JSON.parse(fs.readFileSync(p)),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('2005 four office 2141 exact reference links, votes and legal boundaries remain unchanged',()=>{
 a.equal(sha(proof.sourceRoster),proof.rosterSha256);a.equal(proof.sourceSnapshotCount,13);a.equal(proof.exactElectionDayBoundary,false);
 let n=0,v=0,s=0;
 for(const [p,x] of Object.entries(proof.files)){
  const d=read(p),plan=C.shardGeometrySelection(G,d);a.equal(plan.date,'2011-01-01');a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.files.length,1);a.equal(sha(plan.files[0]),x.geometrySha256);a.deepEqual(C.validate(d),[],p);
  const shapes=read(plan.files[0]),maps=C.shardReferenceMatches(d,shapes),by=new Map(d.units.map(u=>[u.id,u]));a.equal(Object.keys(d.historicalReferenceScope.unitCodes).length,x.referenceCountAfter);
  for(const [uid,m] of Object.entries(x.additions)){const u=by.get(uid);a.equal(maps.get(uid)?.id,m.mapId);a.equal(u.nameOfficial,m.nameOfficial);a.equal(u.townCode,m.townCode);a.equal(u.unitType,'village');a.equal(u.sourceCode,null);a.equal(u.historicalHouseholdVillageCode,m.mapId);a.equal(u.votes.length,m.voteCells);a.equal(u.votes.reduce((t,x)=>t+x[1],0),u.statistics.valid_votes);a.equal(u.statistics.valid_votes+u.statistics.invalid_votes,u.statistics.ballots_cast);n++;v+=m.voteCells;s+=4}
 }
 a.deepEqual([n,v,s],[2141,16347,8564]);
});
