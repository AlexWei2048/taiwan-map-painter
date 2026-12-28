'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),file='assets/village-precincts/2026-miaoli-executive-intake.json',FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
const add=(m,k,v)=>m.set(k,(m.get(k)||0)+v);
const {assertHistorySHA}=require('./history-2026-snapshot-digest.cjs');
function audit(read){
 const manifest=read(file),history=read('assets/history-2026.json'),groups={};
 assert.equal(manifest.schemaVersion,1);assert.equal(manifest.countyCode,'10005');
 assert.equal(manifest.date,'2026-11-28');assertHistorySHA(fs.readFileSync(path.join(ROOT,'assets/history-2026.json')),history,manifest.historySha256);
 assert.deepEqual(Object.keys(manifest.groups).sort(),['mayor','township']);
 assert.equal(manifest.newVillageVoteCells,0);assert.equal(manifest.newVillageMappings,0);assert.equal(manifest.newExactBoundaries,0);
 for(const [office,expectedVotes,expectedContests] of [['mayor',1016,1],['township',1177,18]]){
  const g=manifest.groups[office],p='assets/village-precincts/2026-'+office+'-regional-miaoli.json';
  assert.equal(g.file,p);assert.equal(sha(p),g.sha256);
  const d=read(p),s=read('assets/village-elections/2026-'+office+'-regional/10005.json');
  assert.equal(d.status,'station_archive');assert.equal(d.office,office);assert.equal(d.date,manifest.date);assert.equal(d.ballot,'regional');assert.equal(d.noNewVillageMapping,true);
  assert.equal(d.units,'polling_station');assert.equal(s.units.length,277);assert.equal(d.stations.length,508);assert.equal(d.sources.length,2);
  const units=new Map(s.units.map(u=>[u.id,u])),stations=new Map(),contestIds=new Set(s.units.map(u=>u.contestId));
  assert.equal(units.size,277);assert.equal(contestIds.size,expectedContests);
  const contests=new Map(history.contests.filter(c=>contestIds.has(c.contest_id)).map(c=>[c.contest_id,c]));
  assert.equal(contests.size,expectedContests);
  const candidates=new Map(history.candidacies.filter(c=>contestIds.has(c.contest_id)).map(c=>[c.candidacy_id,c]));
  for(const u of units.values())for(const station of u.stationIds){const k=u.contestId+'|'+station;assert.ok(!stations.has(k));stations.set(k,u.id);}
  assert.equal(stations.size,508);
  const sums=new Map(),voteSums=new Map(),contestSums=new Map(),contestVotes=new Map(),sourceUrls=new Map();let cells=0;
  for(const src of d.sources){
   const manifestPath=src.path+'/source-manifest.json';
   assert.equal(sha(src.path+'/'+src.csv),src.csvSha256);assert.equal(sha(manifestPath),src.sourceManifestSha256);
   sourceUrls.set(src.pr,new Map(Object.values(read(manifestPath)).map(x=>[x.url,x.sha256])));
  }
  const validSource=(x,station,pr)=>{assert.equal(x.station,station);assert.equal(x.pr,pr);assert.equal(sourceUrls.get(x.pr)?.get(x.url),x.sha256);assert.match(x.sha256,/^[a-f0-9]{64}$/);};
  for(const row of d.stations){
   assert.equal(row.countyCode,'10005');assert.match(row.station,/^\d{4}$/);
   const k=row.contestId+'|'+row.station,uid=stations.get(k),u=units.get(uid);
   assert.ok(u,k);stations.delete(k);assert.equal(row.existingVillageId,uid);assert.equal(row.townCode,u.townCode);assert.equal(row.scopeStatus,'already_published_same_ballot_station_reference');
   const stats=row.statistics;for(const f of FIELDS){assert.ok(Number.isSafeInteger(stats[f])&&stats[f]>=0);add(sums,uid+'|'+f,stats[f]);add(contestSums,row.contestId+'|'+f,stats[f]);}
   assert.equal(stats.valid_votes+stats.invalid_votes,stats.ballots_cast);assert.ok(stats.ballots_cast<=stats.registered_voters);validSource(row.statisticsSource,row.station,731);
   const seen=new Set();let valid=0;
   for(const v of row.votes){const c=candidates.get(v.candidateId);assert.ok(c&&c.contest_id===row.contestId);assert.equal(Number(c.ballot_number),v.number);assert.ok(!seen.has(v.candidateId));seen.add(v.candidateId);assert.ok(Number.isSafeInteger(v.votes)&&v.votes>=0);valid+=v.votes;cells++;add(voteSums,uid+'|'+v.candidateId,v.votes);add(contestVotes,v.candidateId,v.votes);validSource(v.source,row.station,office==='mayor'?732:734);assert.equal(v.source.candidateNumber,v.number);}
   assert.equal(seen.size,[...candidates.values()].filter(c=>c.contest_id===row.contestId).length);assert.equal(valid,stats.valid_votes);
  }
  assert.equal(stations.size,0);assert.equal(cells,expectedVotes);
  for(const [uid,u] of units){for(const f of FIELDS)assert.equal(sums.get(uid+'|'+f),u.statistics[f],uid);for(const [cid,n] of u.votes)assert.equal(voteSums.get(uid+'|'+cid),n,uid);}
  for(const [cid,c] of contests){for(const f of FIELDS)assert.equal(contestSums.get(cid+'|'+f),c[f],cid);}
  for(const [cid,c] of candidates)assert.equal(contestVotes.get(cid),c.votes,cid);
  assert.equal(g.stationRows,508);assert.equal(g.voteCells,cells);assert.equal(g.statisticsFields,2032);
  groups[office]={file:p,stationRows:508,voteCells:cells,statisticsFields:2032};
 }
 return {file,groups,stationRows:1016,voteCells:2193,statisticsFields:4064,registeredVoterControlsAlreadyArchived:1016};
}
module.exports={audit};
