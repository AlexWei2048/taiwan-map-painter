'use strict';
// Independent offline audit of station-ballot archives. Never alters village mapping or vote totals.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),reportFile='assets/village-precincts/2026-council-intake.json';
const FIELDS=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
const sum=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
function audit(read){
 const report=read(reportFile),history=read('assets/history-2026.json');
 assert.equal(report.date,'2026-11-28');assert.equal(report.office,'council');
 assert.equal(report.held.contestId,'council:66000:04');assert.equal(report.held.voteCells,1440);assert.equal(report.held.stationRows,160);
 assert.equal(report.newVillageVoteCells,0);assert.equal(report.newVillageMappings,0);assert.equal(report.newExactBoundaries,0);
 const codes=new Set(report.counties.map(c=>c.code));
 assert.deepEqual([...codes].sort(),['10002','10005','10007','10013','63000','64000','65000','66000','67000','68000']);
 const contests=new Map(history.contests.filter(c=>c.election_id==='2026-council'&&codes.has(c.contest_id.split(':')[1])&&c.contest_id!==report.held.contestId).map(c=>[c.contest_id,c]));
 const roster=new Map();
 for(const c of history.candidacies)if(contests.has(c.contest_id)){
  if(!roster.has(c.contest_id))roster.set(c.contest_id,new Map());
  const candidates=roster.get(c.contest_id),n=Number(c.ballot_number);
  assert.ok(!candidates.has(n));candidates.set(n,c);
 }
 const units=new Map(),expectedStations=new Map();
 for(const code of codes){
  const shard=read('assets/village-elections/2026-council-regional/'+code+'.json');
  for(const u of shard.units){
   if(u.contestId===report.held.contestId)continue;
   assert.ok(!units.has(u.id));units.set(u.id,u);
   for(const station of u.stationIds){
    const key=code+':'+station;assert.ok(!expectedStations.has(key));expectedStations.set(key,u.id);
   }
  }
 }
 const ids=new Set(),sourceRows=new Set(),seenUnits=new Set(),unitStats=new Map(),unitVotes=new Map(),contestStats=new Map(),contestVotes=new Map(),groups=new Map();
 let stationRows=0,voteCells=0;
 assert.equal(report.files.length,3);
 for(const f of report.files){
  const layer=read(f.file);assert.equal(sha(f.file),f.sha256);
  assert.equal(layer.date,report.date);assert.equal(layer.office,'council');assert.equal(layer.ballot,f.ballot);
  assert.equal(layer.source.sha256,report.sourceArchive.sha256);
  assert.deepEqual(layer.voteFields,['candidateId','ballotNumber','votes','sourceColumn']);
  let n=0;
  for(const r of layer.stations){
   const c=contests.get(r.contestId);assert.ok(c,r.contestId);assert.equal(c.electorate,f.ballot);
   assert.equal(r.countyCode,r.contestId.split(':')[1]);
   const key=r.contestId+':'+r.station,physical=r.countyCode+':'+f.ballot+':'+r.station;
   assert.ok(/^\d{4}$/.test(r.station)&&!ids.has(physical));ids.add(physical);
   const loc=r.countyCode+':'+r.sourceSheet+':'+r.sourceRow;
   assert.ok(Number.isSafeInteger(r.sourceRow)&&r.sourceRow>=6&&!sourceRows.has(loc));sourceRows.add(loc);
   assert.equal(r.sourceSheet,'第'+Number(r.contestId.split(':').at(-1))+'選舉區');
   assert.ok(Array.isArray(r.continuationRows)&&r.continuationRows.every((v,i)=>v===r.sourceRow+i+1));
   assert.equal(typeof r.originalVillageLabel,'string');
   const values=FIELDS.map(k=>r.statistics[k]);
   assert.ok(values.every(v=>Number.isSafeInteger(v)&&v>=0));assert.equal(values[0]+values[1],values[2]);assert.ok(values[2]<=values[3]);
   const candidates=roster.get(r.contestId),seen=new Set();
   assert.equal(r.votes.length,candidates.size);let valid=0;
   if(f.ballot==='regional'){
    const uid=expectedStations.get(r.countyCode+':'+r.station),u=units.get(uid);
    assert.ok(u);assert.equal(r.unitId,uid);assert.equal(u.contestId,r.contestId);assert.equal(u.townOfficial,r.townOfficial);
    seenUnits.add(uid);expectedStations.delete(r.countyCode+':'+r.station);
    FIELDS.forEach((k,i)=>sum(unitStats,uid+'\0'+k,values[i]));
   }else{assert.equal(r.unitId,null);assert.equal(r.scopeStatus,'raw_scope_only_no_village_allocation')}
   for(const [id,no,v,col] of r.votes){
    assert.equal(candidates.get(no)?.candidate_id,id);assert.ok(!seen.has(id));seen.add(id);
    assert.ok(Number.isSafeInteger(v)&&v>=0);assert.ok(/^[A-Z]+$/.test(col));valid+=v;
    sum(contestVotes,r.contestId+'\0'+id,v);
    if(r.unitId)sum(unitVotes,r.unitId+'\0'+id,v);
   }
   assert.equal(valid,values[0]);FIELDS.forEach((k,i)=>sum(contestStats,r.contestId+'\0'+k,values[i]));
   const g=r.countyCode+':'+f.ballot;
   if(!groups.has(g))groups.set(g,{file:f.file,stationRows:0,voteCells:0,contests:new Set()});
   const group=groups.get(g);group.stationRows++;group.voteCells+=r.votes.length;group.contests.add(r.contestId);
   n+=r.votes.length;
  }
  assert.equal(layer.stations.length,f.stationRows);assert.equal(n,f.voteCells);
  stationRows+=f.stationRows;voteCells+=n;
 }
 assert.equal(expectedStations.size,0);assert.equal(seenUnits.size,5686);
 for(const [id,u] of units){
  for(const k of FIELDS)assert.equal(unitStats.get(id+'\0'+k),u.statistics[k],id);
  for(const [cid,n] of u.votes)assert.equal(unitVotes.get(id+'\0'+cid),n,id);
 }
 for(const [cid,c] of contests){
  for(const k of FIELDS)assert.equal(contestStats.get(cid+'\0'+k),c[k],cid);
  for(const candidate of roster.get(cid).values())assert.equal(contestVotes.get(cid+'\0'+candidate.candidate_id),candidate.votes,cid);
 }
 assert.equal(contests.size,126);assert.equal(groups.size,30);
 for(const county of report.counties)for(const [ballot,counts] of Object.entries(county.ballots)){
  const g=groups.get(county.code+':'+ballot);assert.equal(g.stationRows,counts.stationRows);assert.equal(g.voteCells,counts.voteCells);
 }
 assert.equal(stationRows,43040);assert.equal(voteCells,254834);
 assert.equal(report.totals.stationRows,stationRows);assert.equal(report.totals.voteCells,voteCells);
 return {file:reportFile,stationRows,voteCells,regionalUnitsChecked:seenUnits.size,heldStationRows:160,heldVoteCells:1440,
  groups:Object.fromEntries([...groups].map(([k,g])=>[k,{...g,contests:[...g.contests],coverage:k==='66000:regional'?'partial_district_4_held':'all_contests_in_county_ballot'}]))};
}
module.exports={audit};
