'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'), file='assets/village-precincts/2026-kinmen-local-intake.json', FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const add=(m,k,v)=>m.set(k,(m.get(k)||0)+v);
function audit(read){
 const manifest=read(file),h=read('assets/history-2026.json'),groups={};
 assert.equal(manifest.countyCode,'09020');assert.equal(manifest.date,'2026-11-28');assert.deepEqual(Object.keys(manifest.groups).sort(),['council','mayor','township']);
 assert.deepEqual([manifest.newVillageVoteCells,manifest.newVillageMappings,manifest.newExactBoundaries],[0,0,0]);
 for(const [office,want,ncontests] of [['mayor',707,1],['township',274,6],['council',1519,3]]){
  const g=manifest.groups[office],p='assets/village-precincts/2026-'+office+'-regional-kinmen.json',d=read(p),v=read('assets/village-elections/2026-'+office+'-regional/09020.json');
  assert.equal(g.file,p);assert.equal(d.office,office);assert.equal(d.status,'station_archive');assert.equal(d.date,manifest.date);assert.equal(d.ballot,'regional');assert.equal(d.noNewVillageMapping,true);
  const original=read(d.source.path);const origins=new Map(original.precincts.map(s=>[s.id,s]));
  const units=new Map(v.units.map(u=>[u.id,u])),stations=new Map(),contestIds=new Set();
  for(const u of v.units){const cid=u.contestId||'mayor:09020';contestIds.add(cid);for(const station of u.stationIds){assert.ok(!stations.has(station));stations.set(station,u);}}
  assert.equal(stations.size,101);assert.equal(units.size,37);assert.equal(contestIds.size,ncontests);assert.equal(d.stations.length,101);assert.equal(origins.size,101);
  const contests=new Map(h.contests.filter(c=>contestIds.has(c.contest_id)).map(c=>[c.contest_id,c]));
  const candidates=new Map(h.candidacies.filter(c=>contestIds.has(c.contest_id)).map(c=>[c.candidacy_id,c]));
  assert.equal(contests.size,ncontests);
  const sums=new Map(),vsums=new Map(),cts=new Map(),cv=new Map();let cells=0;
  for(const s of d.stations){const u=stations.get(s.station),o=origins.get(s.station);assert.ok(u&&o);stations.delete(s.station);origins.delete(s.station);
   const cid=u.contestId||'mayor:09020';assert.equal(s.contestId,cid);assert.equal(s.existingVillageId,u.id);assert.equal(s.townOfficial,u.townOfficial);assert.equal(s.villageOriginal,u.nameOfficial);assert.equal(s.townCode,u.townCode);assert.equal(s.scopeStatus,'already_published_same_ballot_station_reference');assert.equal(s.countyCode,'09020');
   assert.equal(o.town,s.townOfficial);assert.equal(o.village??o.village_raw,s.villageOriginal);
   const st=s.statistics;
   for(const [i,k] of FIELDS.entries()){assert.ok(Number.isSafeInteger(st[k])&&st[k]>=0);assert.equal(st[k],office==='council'?o.turnout[i]:o.statistics[k]);add(sums,u.id+'|'+k,st[k]);add(cts,cid+'|'+k,st[k]);}
   assert.equal(st.valid_votes+st.invalid_votes,st.ballots_cast);assert.ok(st.ballots_cast<=st.registered_voters);
   let sum=0;const seen=new Set();
   for(const x of s.votes){const c=candidates.get(x.candidateId);assert.ok(c&&c.contest_id===cid);assert.equal(Number(c.ballot_number),x.number);assert.ok(!seen.has(x.candidateId));seen.add(x.candidateId);assert.ok(Number.isSafeInteger(x.votes)&&x.votes>=0);assert.equal(x.votes,office==='council'?o.votes[x.number-1]:o.votes_by_ballot[String(x.number)]);sum+=x.votes;cells++;add(vsums,u.id+'|'+x.candidateId,x.votes);add(cv,x.candidateId,x.votes);}
   assert.equal(seen.size,[...candidates.values()].filter(c=>c.contest_id===cid).length);assert.equal(sum,st.valid_votes);
   if(s.unqualifiedBallotSlotsRaw){assert.equal(office,'township');assert.equal(s.townOfficial,'金湖鎮');assert.deepEqual(s.unqualifiedBallotSlotsRaw,{'2':0});assert.ok(!s.votes.some(x=>x.number===2));}
  }
  assert.equal(stations.size,0);assert.equal(origins.size,0);assert.equal(cells,want);
  for(const [id,u] of units){for(const k of FIELDS)assert.equal(sums.get(id+'|'+k),u.statistics[k]);for(const [c,n] of u.votes)assert.equal(vsums.get(id+'|'+c),n);}
  for(const [id,c] of contests)for(const k of FIELDS)assert.equal(cts.get(id+'|'+k),c[k],id);
  for(const [id,c] of candidates)assert.equal(cv.get(id),c.votes,id);
  assert.deepEqual([g.stationRows,g.voteCells,g.statisticsFields],[101,want,404]);
  groups[office]={file:p,stationRows:101,voteCells:cells,statisticsFields:404};
 }
 return {file,groups,stationRows:303,voteCells:2500,statisticsFields:1212};
}
module.exports={audit};
if(require.main===module) console.log(JSON.stringify(audit(p=>JSON.parse(fs.readFileSync(path.join(ROOT,p),'utf8')))));
