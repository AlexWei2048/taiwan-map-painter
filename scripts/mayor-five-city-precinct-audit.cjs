'use strict';
// Offline station archive audit. Reconciles existing village assignments, never invents mappings.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),file='assets/village-precincts/2026-mayor-five-city-intake.json';
const FIELDS=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
const add=(m,k,v)=>m.set(k,(m.get(k)||0)+v);
const {assertHistorySHA}=require('./history-2026-snapshot-digest.cjs');
function audit(read){
 const report=read(file),data=read(report.file),history=read('assets/history-2026.json');
 assert.equal(sha(report.file),report.sha256);assertHistorySHA(fs.readFileSync(path.join(ROOT,'assets/history-2026.json')),history,report.historySha256);
 assert.equal(data.office,'mayor');assert.equal(data.date,'2026-11-28');assert.equal(data.ballot,'regional');
 assert.equal(data.source.sha256,report.sourceArchive.sha256);
 assert.deepEqual(data.voteFields,['candidateId','ballotNumber','votes','sourceColumn']);
 assert.deepEqual(data.statisticsFields,FIELDS);
 assert.equal(report.newVillageVoteCells,0);assert.equal(report.newVillageMappings,0);assert.equal(report.newExactBoundaries,0);
 const codes=['63000','64000','66000','67000','68000'];
 assert.deepEqual(Object.keys(report.counties).sort(),codes);
 const contests=new Map(history.contests.filter(c=>c.election_id==='2026-mayor'&&codes.includes(c.contest_id.split(':')[1])).map(c=>[c.contest_id,c]));
 assert.equal(contests.size,5);
 const roster=new Map();
 for(const c of history.candidacies)if(contests.has(c.contest_id)){
  if(!roster.has(c.contest_id))roster.set(c.contest_id,new Map());
  const a=roster.get(c.contest_id);assert.ok(!a.has(Number(c.ballot_number)));a.set(Number(c.ballot_number),c);
 }
 const units=new Map(),stations=new Map();
 for(const code of codes){
  const shard=read('assets/village-elections/2026-mayor-regional/'+code+'.json');
  for(const u of shard.units){
   assert.ok(!units.has(u.id));units.set(u.id,u);
   for(const sid of u.stationIds){const key=code+':'+sid;assert.ok(!stations.has(key));stations.set(key,u.id);}
  }
 }
 const unitStats=new Map(),unitVotes=new Map(),contestStats=new Map(),contestVotes=new Map(),towns=new Set(),seenUnits=new Set(),locs=new Set(),groups={};
 let voteCells=0,exceptionRows=0;
 for(const r of data.stations){
  const c=contests.get(r.contestId);assert.ok(c,r.contestId);assert.equal(r.contestId,'mayor:'+r.countyCode);
  const key=r.countyCode+':'+r.station,uid=stations.get(key),u=units.get(uid);
  assert.ok(/^\d{4}$/.test(r.station)&&u,key);stations.delete(key);seenUnits.add(uid);
  assert.equal(r.unitId,uid);assert.equal(r.scopeStatus,'existing_regional_mapping');assert.equal(r.townOfficial,u.townOfficial);
  assert.equal(u.contestId,r.contestId);towns.add(r.countyCode+':'+u.townCode);
  const loc=r.countyCode+':'+r.sourceSheet+':'+r.sourceRow;assert.ok(Number.isSafeInteger(r.sourceRow)&&r.sourceRow>=6&&!locs.has(loc));locs.add(loc);
  assert.equal(r.sourceSheet,report.counties[r.countyCode].originalWorkbook.sheet);assert.equal(typeof r.originalVillageLabel,'string');
  const vals=FIELDS.map(k=>r.statistics[k]);assert.ok(vals.every(v=>Number.isSafeInteger(v)&&v>=0));
  assert.equal(vals[0]+vals[1],vals[2]);assert.ok(vals[2]<=vals[3]);
  FIELDS.forEach((k,i)=>{add(unitStats,uid+'\0'+k,vals[i]);add(contestStats,r.contestId+'\0'+k,vals[i]);});
  const candidates=roster.get(r.contestId),seen=new Set();assert.equal(r.votes.length,candidates.size);let valid=0;
  for(const [id,no,v,col] of r.votes){assert.equal(candidates.get(no)?.candidate_id,id);assert.ok(!seen.has(id));seen.add(id);assert.ok(Number.isSafeInteger(v)&&v>=0&&/^[A-Z]+$/.test(col));valid+=v;add(unitVotes,uid+'\0'+id,v);add(contestVotes,r.contestId+'\0'+id,v);}
  assert.equal(valid,vals[0]);
  if(r.adjudicatedVotes){
   exceptionRows++;assert.equal(key,'63000:0929');assert.equal(r.adjudicatedVotes.length,2);
   assert.deepEqual(r.adjudicatedVotes.map(x=>x.slice(0,4)),[['mayor:63000:004',4,353,0],['mayor:63000:001',5,0,353]]);
   for(const [id,no,raw,chosen,url,digest] of r.adjudicatedVotes){assert.ok(r.votes.some(v=>v[0]===id&&v[1]===no&&v[2]===chosen));assert.ok(/^https:\/\//.test(url)&&/^[a-f0-9]{64}$/.test(digest));}
  }
  const group=groups[r.countyCode]??={file:report.file,stationRows:0,voteCells:0,coverage:'all_stations_in_county_ballot'};
  group.stationRows++;group.voteCells+=r.votes.length;voteCells+=r.votes.length;
 }
 assert.equal(exceptionRows,1);assert.equal(stations.size,0);assert.equal(seenUnits.size,3153);assert.equal(towns.size,129);
 for(const [id,u] of units){for(const k of FIELDS)assert.equal(unitStats.get(id+'\0'+k),u.statistics[k],id);for(const [cid,n] of u.votes)assert.equal(unitVotes.get(id+'\0'+cid),n,id);}
 for(const [cid,c] of contests){for(const k of FIELDS)assert.equal(contestStats.get(cid+'\0'+k),c[k],cid);for(const candidate of roster.get(cid).values())assert.equal(contestVotes.get(cid+'\0'+candidate.candidate_id),candidate.votes,cid);}
 for(const code of codes){assert.equal(groups[code].stationRows,report.counties[code].stationRows);assert.equal(groups[code].voteCells,report.counties[code].voteCells);}
 assert.equal(data.stations.length,8901);assert.equal(voteCells,36335);
 assert.equal(report.totals.stations,8901);assert.equal(report.totals.candidateCells,36335);
 return {file,stationRows:data.stations.length,voteCells,regionalUnitsChecked:seenUnits.size,townsChecked:towns.size,groups};
}
module.exports={audit,assertHistorySHA};
