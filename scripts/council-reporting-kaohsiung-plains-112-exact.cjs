'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const C=require('../history-village-core.js'),K=['registered_voters','ballots_cast','valid_votes','invalid_votes'],S='20261225-kaohsiung-plains-112-exact',P='reports/research-handoffs/'+S+'/proof.json',hash=x=>createHash('sha256').update(x).digest('hex');
const key=(...x)=>JSON.stringify(x);
function check(read,s,main){
 const rows=s.units.filter(u=>u.sourceId===S),old=s.units.filter(u=>u.sourceId!==S),p=read(P);
 A.deepEqual([rows.length,old.length,p.rows.length,s.acceptance.plains112Extension.sourceId,s.acceptance.plains112Extension.evidence],[112,669,112,S,P]);A.deepEqual(s.units,[...old,...rows]);
 const archive=read(p.archive.path).units,raw=read('assets/village-precincts/2026-council-plains.json').stations.filter(x=>x.countyCode==='64000'),mayor=read('assets/village-elections/2026-mayor-regional/64000.json').units;
 const scope=read(p.cecScope.path),geos=read(p.geometry.path),map=C.shardReferenceMatches(s,geos),combined=C.shardCombinedReferences(s,geos);
 A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..',p.cecScope.path))),p.cecScope.sha256);A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..',p.geometry.path))),p.geometry.sha256);
 A.equal(archive.length,296);A.equal(raw.length,2089);A.equal(map.size,747);A.equal(combined.size,34);A.deepEqual(C.validate(s),[]);
 const ids=new Set(old.map(u=>u.id)),used=new Set(old.flatMap(u=>u.stationIds.map(z=>key(u.contestId,z)))),oldCodes=new Set(old.map(u=>map.get(u.id)?.id));for(const f of combined.values())for(const id of f.memberIds)oldCodes.add(id);
 const newCodes=new Set(),totals=[0,0,0,0],count={},opposite={'1316':['南港里','1315',1431],'1307':['興昌里','1306',1422]},note='山地原住民投票所異動至編號1294投票所';let active=0,zero=0,cells=0,exceptions=0;
 A.deepEqual(p.notice.oppositeBallotNoteExceptions.map(x=>[x.activeStation,x.town,x.name,x.ordinaryZeroStation,x.physicalODSRow,x.role,x.scope,x.note]),[['1316','新興區','南港里','1315',1431,'平地原住民','全里',note],['1307','新興區','興昌里','1306',1422,'平地原住民','全里',note]]);
 const rawMap=new Map(raw.map(r=>[key(r.contestId,r.station),r])),scopeByStation=new Map();
 for(const d of scope.depts)for(const v of d.lis)for(const x of v.tboxs){const a=scopeByStation.get(x.tboxNo)||[];a.push([d.deptCode,v.liCode,v.liName,x.ScopeLiName]);scopeByStation.set(x.tboxNo,a);}
 for(const u of rows){
  const q=p.rows.find(x=>x.id===u.id),a=archive.filter(x=>x.contestId===u.contestId&&x.townOfficial===u.townOfficial&&JSON.stringify(x.originalMembers)===JSON.stringify(u.printedVillageLabels));
  A.ok(q&&!ids.has(u.id));ids.add(u.id);A.deepEqual(u,q.row);A.equal(a.length,1);
  A.deepEqual([u.statistics,Object.fromEntries(u.votes),u.stationIds],[a[0].statisticsAfter,a[0].candidateVotesControlOnly,a[0].stationEvidence.map(x=>x.station)]);
  A.ok(u.stationIds.every(x=>!used.has(key(u.contestId,x))));for(const x of u.stationIds)used.add(key(u.contestId,x));
  const m=mayor.filter(x=>x.townOfficial===u.townOfficial&&x.nameOfficial===u.nameOfficial);A.equal(m.length,1);A.deepEqual([u.cecTownId,u.cecVillageId,u.referenceMapId,u.stationIds],[m[0].cecTownId,m[0].cecVillageId,m[0].referenceMapId,m[0].stationIds]);
  const dep=scope.depts.find(d=>d.deptCode===u.cecTownId),v=dep.lis.find(x=>x.liCode===u.cecVillageId);A.equal(v.liName,u.nameOfficial);A.deepEqual(v.tboxs.map(x=>x.tboxNo),q.active);A.equal(q.active.length,1);
  for(const [i,station] of u.stationIds.entries()){
   const r=rawMap.get(key(u.contestId,station)),e=q.originalStations[i],n=q.notice[i];A.ok(r&&r.unitId===null);A.deepEqual([r.townOfficial,r.originalVillageLabel,r.sourceRow],[u.townOfficial,u.nameOfficial,e.rows[0]]);
   A.deepEqual(r.statistics,e.stats);A.deepEqual(Object.fromEntries(r.votes.map(x=>[x[0],x[2]])),e.votes);
   A.equal(n.station,station);A.ok(!Object.hasOwn(p.amendment.allStationMentionPages,station));A.equal(n.rows[0].general,u.nameOfficial);A.equal(n.rows[0].town,u.townOfficial);
   const special=n.rows.filter(x=>x.role.includes('平地'));
   if(q.active.includes(station)){A.deepEqual(scopeByStation.get(station),[[u.cecTownId,u.cecVillageId,u.nameOfficial,u.nameOfficial]]);A.equal(special.length,1);A.deepEqual([special[0].indigenous,special[0].indigenousNeighbors],[u.nameOfficial,'全里']);if(Object.hasOwn(opposite,station)){const x=opposite[station];A.deepEqual([u.townOfficial,u.nameOfficial,u.stationIds,special[0].row,special[0].role,special[0].note],['新興區',x[0],[x[1],station],x[2],'平地原住民',note]);exceptions++;}else A.ok(!special[0].note.includes('異動'));A.ok(r.statistics.registered_voters>0);active++;}
   else{A.ok(!scopeByStation.has(station));A.equal(special.length,0);A.ok(Object.values(e.stats).concat(Object.values(e.votes)).every(x=>x===0));zero++;}
  }
  for(const [id,n] of u.votes)A.equal(q.originalStations.reduce((z,x)=>z+x.votes[id],0),n);
  for(const [i,k] of K.entries()){A.equal(q.originalStations.reduce((z,x)=>z+x.stats[k],0),u.statistics[k]);totals[i]+=u.statistics[k];}
  const g=map.get(u.id);A.ok(g&&!oldCodes.has(g.id)&&!newCodes.has(g.id));newCodes.add(g.id);A.deepEqual([g.id,g.name,hash(g.d),g.canonicalSource],[q.geometry.code,u.name,q.geometry.pathSHA256,'nlsc-2026-11-26-unsimplified']);
  A.deepEqual(s.plains112Reference.unitCodes[u.id],[g.id,g.name]);cells+=u.votes.length;count[u.districtCode]=(count[u.districtCode]||0)+1;
 }
 A.equal(exceptions,2);A.deepEqual([rows.length,newCodes.size,cells,active,zero,totals,count],[112,112,336,112,304,[1754,924,906,18],{12:112}]);
 for(const d of ['12']){
  const id='council:64000:'+d,par=main.contests.find(x=>x.contest_id===id),a=raw.filter(x=>x.contestId===id),p0=p.parent[d];A.equal(a.length,p0.stations);A.deepEqual(K.map(k=>par[k]),K.map(k=>p0.stats[k]));
  for(const k of K)A.equal(a.reduce((n,r)=>n+r.statistics[k],0),par[k]);
  for(const c of main.candidacies.filter(x=>x.contest_id===id))A.equal(a.reduce((n,r)=>n+r.votes.find(x=>x[0]===c.candidacy_id)[2],0),c.votes);
 }
 const acceptance={...s.acceptance};delete acceptance.plains112Extension;const base={...s,units:old,acceptance};delete base.plains112Reference;
 const oldmap=C.shardReferenceMatches(base,geos),oldgroup=C.shardCombinedReferences(base,geos);A.equal(oldmap.size,635);A.equal(oldgroup.size,34);for(const [k,v] of oldmap)A.deepEqual(map.get(k),v);A.deepEqual([...combined],[...oldgroup]);
 return {base,checks:784};
}
module.exports={check};
