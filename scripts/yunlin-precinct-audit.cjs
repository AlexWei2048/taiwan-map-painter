'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..'),file='assets/village-precincts/2026-yunlin-regional-intake.json',F=['registered_voters','ballots_cast','valid_votes','invalid_votes'],HASH='2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f',BASE='611307d54ecf108dd913fb5f5fe8e535f657eb06',expected={"mayor":{"pr":698,"head":"125c267c15e4b27c3d2636f906eeb1d94f9dfffd","count":2552,"ncont":1,"hash":"1138f057d0002a9812e04b4f2bdd7e9516c4cd2a5805a57af5273419a283aaf0"},"township":{"pr":699,"head":"90be1f3bc581ec9d5b2aa04114b56c8ba112b8ef","count":1568,"ncont":20,"hash":"7e0e2c787fa3e52f9b8ab3b3c151238d221f7aa85752c1178af96c67ce94c61a"},"council":{"pr":700,"head":"44ccd08e55cbdeb7d2d822fbae3058804d0fc12c","count":7150,"ncont":6,"hash":"28dfa1b0ea1da86d9580ebfe7b910adab5dfcd7eb23e6f4baa5d271ee32034a8"}};
const digest=s=>crypto.createHash('sha256').update(s).digest('hex'),sha=p=>digest(fs.readFileSync(path.join(ROOT,p)));
function audit(read){
 const m=read(file),h=read('assets/history-2026.json'),groups={},denoms={};const add=(a,k,n)=>a.set(k,(a.get(k)||0)+n);
 assert.equal(m.countyCode,'10009');assert.equal(m.date,'2026-11-28');assert.deepEqual([m.newVillageVoteCells,m.newVillageMappings,m.newExactBoundaries],[0,0,0]);assert.deepEqual(Object.keys(m.groups).sort(),['council','mayor','township']);
 for(const [office,e] of Object.entries(expected)){
  const g=m.groups[office],p='assets/village-precincts/2026-'+office+'-regional-yunlin.json',d=read(p),v=read('assets/village-elections/2026-'+office+'-regional/10009.json');
  assert.equal(g.file,p);assert.equal(sha(p),g.sha256);assert.equal(d.status,'station_archive');assert.equal(d.units,'polling_station');assert.equal(d.office,office);assert.equal(d.countyCode,'10009');assert.equal(d.ballot,'regional');assert.equal(d.date,m.date);assert.equal(d.baselineMain,BASE);assert.equal(d.noNewVillageMapping,true);
  const restored={...d,status:'candidate_not_production'};delete restored.units;assert.equal(digest(JSON.stringify(restored)+'\n'),e.hash);assert.equal(g.candidateSha256,e.hash);
  assert.equal(d.source.pr,e.pr);assert.equal(d.source.head,e.head);assert.equal(d.source.sha256,HASH);assert.deepEqual(d.primary,{cec:'record',nccu:'unchecked',taiwanvotes:'unchecked'});
  const ix=new Map(),ids=new Set(v.units.map(u=>u.contestId));for(const u of v.units){assert.equal(u.sourceId,String(e.pr));assert.equal(u.sourceGrain,'explicit_station_village_mapping');for(const s of u.stationIds){assert.ok(!ix.has(s));ix.set(s,u);}}
  assert.equal(v.units.length,392);assert.equal(ix.size,638);assert.equal(ids.size,e.ncont);
  const c=h.contests.filter(x=>ids.has(x.contest_id)),roster=h.candidacies.filter(x=>ids.has(x.contest_id)),byId=new Map(roster.map(x=>[x.candidacy_id,x]));assert.equal(c.length,e.ncont);assert.equal(byId.size,roster.length);
  const us=new Map(),cs=new Map(),seen=new Set();denoms[office]=new Map();let cells=0;
  for(const s of d.stations){const u=ix.get(s.station);assert.ok(u&&!seen.has(s.station));seen.add(s.station);assert.equal(s.countyCode,'10009');assert.equal(s.contestId,u.contestId);assert.equal(s.existingVillageId,u.id);assert.equal(s.townOfficial,u.townOfficial);assert.equal(s.townCode,u.townCode);assert.equal(s.villageOriginal,u.nameOfficial);assert.equal(s.scopeStatus,'already_published_same_ballot_station_reference');
   const t=s.statistics;assert.deepEqual(Object.keys(t).sort(),[...F].sort());for(const k of F){assert.ok(Number.isSafeInteger(t[k])&&t[k]>=0);add(us,u.id+'|'+k,t[k]);add(cs,u.contestId+'|'+k,t[k]);}
   assert.equal(t.valid_votes+t.invalid_votes,t.ballots_cast);assert.ok(t.ballots_cast<=t.registered_voters);denoms[office].set(s.station,t.registered_voters);
   const loc=s.statisticsSource;assert.equal(loc.sha256,HASH);assert.equal(loc.station,s.station);assert.ok(loc.url.startsWith('https://web.cec.gov.tw/api/file/38395c23-7329-43d1-a4ea-2d9740370e8d.pdf'));assert.ok(Number.isSafeInteger(loc.pdfPage)&&loc.pdfPage>0);
   let valid=0;const nums=new Set();for(const x of s.votes){const k=byId.get(x.candidateId);assert.ok(k&&k.contest_id===u.contestId&&!nums.has(x.number));nums.add(x.number);assert.equal(Number(k.ballot_number),x.number);assert.ok(Number.isSafeInteger(x.votes)&&x.votes>=0);assert.equal(x.source.sha256,HASH);assert.equal(x.source.station,s.station);assert.equal(x.source.columnBallotNumber??x.source.printedBallotNumber,x.number);add(us,u.id+'|'+x.candidateId,x.votes);add(cs,u.contestId+'|'+x.candidateId,x.votes);valid+=x.votes;cells++;}
   assert.equal(nums.size,roster.filter(x=>x.contest_id===u.contestId).length);assert.equal(valid,t.valid_votes);
  }
  assert.equal(d.stations.length,638);assert.equal(seen.size,638);assert.equal(cells,e.count);
  for(const u of v.units){for(const k of F)assert.equal(us.get(u.id+'|'+k),u.statistics[k]);for(const [id,n] of u.votes)assert.equal(us.get(u.id+'|'+id),n);}
  for(const x of c)for(const k of F)assert.equal(cs.get(x.contest_id+'|'+k),x[k]);for(const x of roster)assert.equal(cs.get(x.contest_id+'|'+x.candidacy_id),x.votes);
  assert.deepEqual([g.stationRows,g.voteCells,g.statisticsFields,g.villageControls,g.contestCount],[638,e.count,2552,392,e.ncont]);groups[office]={file:p,stationRows:638,voteCells:cells,statisticsFields:2552};
 }
 assert.equal([...denoms.mayor].filter(([s,n])=>denoms.township.get(s)!==n).length,335);
 return {file,groups,stationRows:1914,voteCells:11270,statisticsFields:7656,differentRegisteredStationCount:335};
}
module.exports={audit};if(require.main===module)console.log(JSON.stringify(audit(p=>JSON.parse(fs.readFileSync(path.join(ROOT,p),'utf8')))));
