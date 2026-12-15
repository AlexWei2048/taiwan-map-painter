'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file='assets/village-precincts/2026-changhua-executive-intake.json',FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const ROOT=path.resolve(__dirname,'..'), sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
function audit(read){
 const m=read(file),h=read('assets/history-2026.json'),groups={},denoms={};
 assert.equal(m.countyCode,'10007');assert.equal(m.date,'2026-11-28');assert.deepEqual([m.newVillageVoteCells,m.newVillageMappings,m.newExactBoundaries],[0,0,0]);
 assert.deepEqual(Object.keys(m.groups).sort(),['mayor','township']);
 const add=(map,k,v)=>map.set(k,(map.get(k)||0)+v);
 for(const [office,want,ncont,expectedHash] of [['mayor',4348,1,'69007e944afd6dd3e87b61001681095f5807b1cb292efc733daa9602af4b41f7'],['township',2317,26,'2f1bfde01f23bc120a289fe874dbaf5ff2bb6f8c37a8d644007bf133092cfe81']]){
  const g=m.groups[office],p='assets/village-precincts/2026-'+office+'-regional-changhua.json',d=read(p),v=read('assets/village-elections/2026-'+office+'-regional/10007.json');
  assert.equal(g.file,p);assert.equal(g.sha256,expectedHash);assert.equal(d.office,office);assert.equal(d.countyCode,'10007');assert.equal(d.date,m.date);assert.equal(d.status,'station_archive');assert.equal(d.ballot,'regional');assert.equal(d.noNewVillageMapping,true);
  const units=new Map(v.units.map(u=>[u.id,u])),stations=new Map(),ids=new Set(),seen=new Set();denoms[office]=new Map();
  for(const u of v.units){ids.add(u.contestId);for(const s of u.stationIds){assert.ok(!stations.has(s));stations.set(s,u);}}
  assert.equal(units.size,591);assert.equal(stations.size,1087);assert.equal(d.stations.length,1087);assert.equal(ids.size,ncont);
  const cs=new Map(h.contests.filter(c=>ids.has(c.contest_id)).map(c=>[c.contest_id,c]));
  const candidates=new Map(h.candidacies.filter(c=>ids.has(c.contest_id)).map(c=>[c.candidacy_id,c]));
  assert.equal(cs.size,ncont);const us=new Map(),uv=new Map(),st=new Map(),ct=new Map();let cells=0;
  for(const s of d.stations){
   const u=stations.get(s.station);assert.ok(u&&!seen.has(s.station));seen.add(s.station);
   const cid=u.contestId;assert.equal(s.contestId,cid);assert.equal(s.existingVillageId,u.id);assert.equal(s.townOfficial,u.townOfficial);assert.equal(s.townCode,u.townCode);assert.equal(s.villageOriginal,u.nameOfficial);assert.equal(s.scopeStatus,'already_published_same_ballot_station_reference');assert.equal(s.countyCode,'10007');
   const t=s.statistics;for(const k of FIELDS){assert.ok(Number.isSafeInteger(t[k])&&t[k]>=0);add(us,u.id+'|'+k,t[k]);add(st,cid+'|'+k,t[k]);}
   assert.equal(t.valid_votes+t.invalid_votes,t.ballots_cast);assert.ok(t.ballots_cast<=t.registered_voters);
   assert.ok(/^[a-f0-9]{64}$/.test(s.statisticsSource.sha256));assert.ok(s.statisticsSource.url.startsWith('https://vote.cec.gov.tw/2026-local/zh-TW/'));
   denoms[office].set(s.station,t.registered_voters);
   let sum=0;const voted=new Set();
   for(const x of s.votes){const c=candidates.get(x.candidateId);assert.ok(c&&c.contest_id===cid&&!voted.has(x.candidateId));voted.add(x.candidateId);assert.equal(Number(c.ballot_number),x.number);assert.ok(Number.isSafeInteger(x.votes)&&x.votes>=0);assert.ok(/^[a-f0-9]{64}$/.test(x.source.sha256));assert.ok(x.source.url.startsWith('https://vote.cec.gov.tw/2026-local/zh-TW/'));add(uv,u.id+'|'+x.candidateId,x.votes);add(ct,x.candidateId,x.votes);sum+=x.votes;cells++;}
   assert.equal(voted.size,[...candidates.values()].filter(c=>c.contest_id===cid).length);assert.equal(sum,t.valid_votes);
  }
  assert.equal(seen.size,1087);assert.equal(cells,want);
  for(const [id,u] of units){for(const k of FIELDS)assert.equal(us.get(id+'|'+k),u.statistics[k]);for(const [c,n] of u.votes)assert.equal(uv.get(id+'|'+c),n);}
  for(const [id,c] of cs)for(const k of FIELDS)assert.equal(st.get(id+'|'+k),c[k]);for(const [id,c] of candidates)assert.equal(ct.get(id),c.votes);
  assert.deepEqual([g.stationRows,g.voteCells,g.statisticsFields,g.villageControls,g.contestCount,g.originalHTMLFiles],[1087,want,4348,591,ncont,1113]);
  groups[office]={file:p,stationRows:1087,voteCells:cells,statisticsFields:4348};
 }
 assert.deepEqual([...denoms.mayor.keys()].sort(),[...denoms.township.keys()].sort());assert.equal([...denoms.mayor].filter(([s,n])=>denoms.township.get(s)!==n).length,716);
 return {file,groups,stationRows:2174,voteCells:6665,statisticsFields:8696,differentRegisteredStationCount:716};
}
function verifyBytes(read){const m=read(file);for(const g of Object.values(m.groups))assert.equal(sha(g.file),g.sha256);return true;}
module.exports={audit,verifyBytes};
if(require.main===module){const read=p=>JSON.parse(fs.readFileSync(path.join(ROOT,p),'utf8'));verifyBytes(read);console.log(JSON.stringify(audit(read)));}
