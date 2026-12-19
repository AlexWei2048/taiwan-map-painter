'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const main=path.resolve(process.argv[2]),live=path.resolve(process.argv[3]);
const hs=(v,algo='sha256')=>crypto.createHash(algo).update(v).digest('hex');
const b=(d,n)=>fs.readFileSync(path.join(d,n)); const j=(d,n)=>JSON.parse(b(d,n));
const proof=j(main,'reports/pr-backlog/20261219-pr868-scope-closure.json');
for(const v of proof.archives){
 const raw=b(main,v.path);
 a.equal(hs(Buffer.concat([Buffer.from('blob '+raw.length+'\0'),raw]),'sha1'),v.blob,v.path);
}
for(const [p,h] of Object.entries(proof.publicFiles)){
 a.equal(hs(b(main,p)),h,p);a.equal(hs(b(live,p)),h,p);
}
const base='sources/history-expansion/research/2026-hsinchu-city-indigenous-paper-precinct-scope';
const scope=j(main,base+'/scope-evidence-crosswalk.json'), buckets={};
for(const [ballot,n,valid] of [['plains',108,840],['mountain',112,1002]]){
 const raw=j(live,'assets/village-elections/2026-council-'+ballot+'/10018.json');
 buckets[ballot]=raw.units;
 a.equal(raw.units.length,n);
 a.equal(raw.units.reduce((x,y)=>x+y.statistics.valid_votes,0),valid);
 a.equal(raw.units.filter(x=>x.unitType==='combined').length,4);
}
for(const x of scope.transfers){
 const found=[];
 for(const u of buckets[x.ballot])if(u.contestId===x.contestId)for(const s of u.stationEvidence)for(const v of s.source.scopeRecords){
  if(v.village===x.village)found.push([s.id,v.status]);
 }
 a.deepEqual(found,[[x.destination,'included_transferred']]);
}
for(const x of scope.retainedJointGroups){
 const units=buckets[x.ballot].filter(y=>y.stationIds.includes(x.station));
 a.equal(units.length,1);const [u]=units;
 a.equal(u.unitType,'combined');a.deepEqual(u.statistics,x.statistics);
 a.deepEqual([...u.printedVillageLabels].sort(),x.members.map(m=>m.village).sort());
 a.equal(u.boundaryStatus,'missing');
}
a.equal(scope.transfers.length,10);a.equal(scope.retainedJointGroups.length,8);
a.equal(scope.retainedJointGroups.reduce((n,x)=>n+x.statistics.valid_votes,0),47);
console.log(JSON.stringify({archive:proof.archives.length,files:Object.keys(proof.publicFiles).length,moves:10,joint:8,validInJoint:47,netNewVotes:0}));
