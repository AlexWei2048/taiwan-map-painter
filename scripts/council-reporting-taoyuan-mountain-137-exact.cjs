'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const C=require('../history-village-core.js'),K=['registered_voters','ballots_cast','valid_votes','invalid_votes'],S='20261225-taoyuan-mountain-137-exact',P='reports/research-handoffs/'+S+'/proof.json',hash=x=>createHash('sha256').update(x).digest('hex');
function check(read,s,main){
 const rows=s.units.filter(u=>u.sourceId===S),old=s.units.filter(u=>u.sourceId!==S);
 if(s.ballot!=='mountain')return {base:s,checks:0};
 const p=read(P);A.deepEqual([rows.length,old.length,p.rows.length,s.acceptance.mountainExactExtension.sourceId,s.acceptance.mountainExactExtension.evidence],[137,379,137,S,P]);
 A.deepEqual(s.units,[...old,...rows]);
 const archive=read(p.archive.path).units,raw=read('assets/village-precincts/2026-council-mountain.json').stations.filter(x=>x.contestId==='council:68000:14'),mayor=read('assets/village-elections/2026-mayor-regional/68000.json').units;
 const scope=read(p.cecScope.path),geos=read(p.geometry.path),map=C.shardReferenceMatches(s,geos);
 A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..',p.cecScope.path))),p.cecScope.sha256);
 A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..',p.geometry.path))),p.geometry.sha256);
 A.equal(archive.length,170);A.equal(raw.length,1479);A.equal(map.size,515);A.deepEqual(C.validate(s),[]);
 const ids=new Set(old.map(u=>u.id)),used=new Set(old.flatMap(u=>u.stationIds)),oldCodes=new Set(old.map(u=>map.get(u.id)?.id)),newCodes=new Set(),all=[0,0,0,0],totals=[0,0,0,0];let active=0,zero=0,cells=0;
 const whole=C.shardCombinedReferences(s,geos),g0=whole.get(p.summary.oldWholeGroupId);A.equal(whole.size,1);A.deepEqual(g0.memberIds,p.summary.oldWholeGroupMemberIds);for(const id of g0.memberIds)oldCodes.add(id);
 function neighbors(t){return t.replace(/－/g,'-').split(',').flatMap(z=>{const v=z.split('-').map(Number);return v.length===1?v:Array.from({length:v[1]-v[0]+1},(_,i)=>v[0]+i)});}
 const sort=x=>[...x].sort((a,b)=>a-b),sum=(a,b)=>a+b,changed={'1172':'17-24,29,32','1174':'9-16,25,27','1178':'1-14,30','1179':'15-29,31'};
 for(const u of rows){
  const q=p.rows.find(x=>x.id===u.id),a=archive.filter(x=>x.townOfficial===u.townOfficial&&JSON.stringify(x.originalMembers)===JSON.stringify(u.printedVillageLabels));
  A.ok(q&&!ids.has(u.id));ids.add(u.id);A.deepEqual(u,q.row);A.equal(a.length,1);
  A.deepEqual([u.statistics,Object.fromEntries(u.votes),u.stationIds],[a[0].statisticsAfter,a[0].candidateVotesControlOnly,a[0].stationEvidence.map(x=>x.station)]);
  A.ok(u.stationIds.every(x=>!used.has(x)));for(const x of u.stationIds)used.add(x);
  const m=mayor.filter(x=>x.townOfficial===u.townOfficial&&x.nameOfficial===u.nameOfficial);A.equal(m.length,1);
  A.deepEqual([u.cecTownId,u.cecVillageId,u.referenceMapId,u.stationIds],[m[0].cecTownId,m[0].cecVillageId,m[0].referenceMapId,m[0].stationIds]);
  const dep=scope.depts.find(x=>x.deptCode===u.cecTownId),byStation=new Map();for(const v of dep.lis)for(const x of v.tboxs){if(!byStation.has(x.tboxNo))byStation.set(x.tboxNo,[]);byStation.get(x.tboxNo).push(v.liName);}
  const v=dep.lis.find(x=>x.liCode===u.cecVillageId);A.equal(v.liName,u.nameOfficial);A.deepEqual(v.tboxs.map(x=>x.tboxNo).sort(),q.active.slice().sort());A.ok(v.tboxs.every(x=>x.ScopeLiName===u.nameOfficial));
  for(const n of q.notice){if(changed[n.station])A.equal(n.ordinaryAmended,changed[n.station]);if(['1299','1300'].includes(n.station))A.equal(n.addressOnlyAmendment,true);}
  if(q.notice.some(n=>n.ordinaryAmended)){A.deepEqual(sort(new Set(q.notice.flatMap(n=>neighbors(n.ordinary)))),sort(new Set(q.notice.flatMap(n=>neighbors(n.ordinaryAmended??n.ordinary)))));A.equal(q.active.length,1);}
  const activeNotices=q.notice.filter(x=>q.active.includes(x.station));A.ok(q.notice.every(x=>x.ordinaryName===u.nameOfficial)&&activeNotices.length===q.active.length&&activeNotices.every(x=>x.name===u.nameOfficial));
  if(activeNotices.length===1)A.equal(activeNotices[0].neighbors,'全里');
  else {const ns=activeNotices.flatMap(x=>neighbors(x.neighbors));A.equal(new Set(ns).size,ns.length);A.deepEqual(sort(ns),sort(new Set(q.notice.flatMap(x=>neighbors(x.ordinary)))));}
  for(const [i,station] of u.stationIds.entries()){
   const r=raw.find(x=>x.station===station),e=q.originalStations[i];A.ok(r&&r.unitId===null);A.deepEqual([r.townOfficial,r.originalVillageLabel,r.sourceRow],[u.townOfficial,u.nameOfficial,e.row]);
   const n=[...u.votes.map(([id])=>r.votes.find(x=>x[0]===id)[2]),...K.map(k=>r.statistics[k])];A.deepEqual(n,e.n);
   if(q.active.includes(station)){A.deepEqual(byStation.get(station),[u.nameOfficial]);A.ok(r.statistics.registered_voters>0);active++;}
   else{A.ok(!byStation.has(station));A.ok(n.every(x=>x===0));zero++;}
  }
  for(const [id,n] of u.votes)A.equal(q.originalStations.map(x=>x.n[u.votes.findIndex(y=>y[0]===id)]).reduce(sum,0),n);
  for(const [i,k] of K.entries()){A.equal(q.originalStations.map(x=>x.n[8+i]).reduce(sum,0),u.statistics[k]);totals[i]+=u.statistics[k];}
  const g=map.get(u.id);A.ok(g&&!oldCodes.has(g.id)&&!newCodes.has(g.id));newCodes.add(g.id);A.deepEqual([g.id,g.name,hash(g.d),g.canonicalSource],[q.geometry.code,u.name,q.geometry.pathSHA256,'nlsc-2026-11-26-unsimplified']);
  A.deepEqual(s.mountain137Reference.unitCodes[u.id],[g.id,g.name]);cells+=u.votes.length;
 }
 A.deepEqual([rows.length,newCodes.size,cells,active,zero,totals],[137,137,1096,144,254,[6200,2938,2875,63]]);
 for(const u of p.held)A.ok(!s.units.some(x=>x.townOfficial===u.town&&x.nameOfficial===u.name));
 const parent=main.contests.find(x=>x.contest_id==='council:68000:14');A.deepEqual(K.map(k=>parent[k]),K.map(k=>p.parent.stats[k]));
 for(const [i,k] of K.entries())A.equal(raw.reduce((n,r)=>n+r.statistics[k],0),parent[k]);
 const acceptance={...s.acceptance};delete acceptance.mountainExactExtension;
 const base={...s,units:old,acceptance};delete base.mountain137Reference;
 return {base,checks:1644};
}
module.exports={check};
