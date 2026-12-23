'use strict';
const A=require('node:assert/strict'),{createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const dir='reports/research-handoffs/20261224-kaohsiung-829-direct/';
const spec={plains:{n:151,zeros:78,votes:453,old:518,single:635,combined:34,scope:'03',hash:'3cbec86ba6ed0bab22ecc0edc2ddc2e75ab743c569a40efe0d13ebe095cd862e',archive:'assets/village-precincts/2026-council-reporting-64000-plains.json'},mountain:{n:106,zeros:61,votes:250,old:520,single:586,combined:40,scope:'02',hash:'9491dd0ee9422109aaf7856ba6c7725675357cf0f1aef665999b3c0b39bcc000',archive:'assets/village-precincts/2026-council-reporting-64000-mountain-expanded.json'}};
const key=(...x)=>JSON.stringify(x),sort=x=>[...x].sort(),hash=x=>createHash('sha256').update(x).digest('hex');
function auditDirect(read,s,parent,auditPrior){
 const d=spec[s.ballot],direct=s.units.filter(x=>x.sourceId==='829-direct-20261224'),old=s.units.filter(x=>x.sourceId!=='829-direct-20261224');
 A.deepEqual([old.length,direct.length,s.acceptance.directExtensionUnits,s.acceptance.directExtensionEvidence],[d.old,d.n,d.n,dir+'proof-'+s.ballot+'.json']);
 A.deepEqual(s.units,[...old,...direct]);
 const scopeFile=dir+'scope-'+d.scope+'.json',proof=read(dir+'proof-'+s.ballot+'.json'),scope=read(scopeFile);
 A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..',scopeFile))),d.hash);
 A.deepEqual([proof.ballot,proof.groups.length,proof.geometryHeld.length],[s.ballot,d.n,0]);
 const oldPins=Object.fromEntries(old.filter(u=>u.unitType==='village').map(u=>[u.id,s.scopedReference.unitCodes[u.id]]));
 const prior=auditPrior(read,{...s,units:old,scopedReference:{...s.scopedReference,unitCodes:oldPins}},parent,s);
 const rows=read(d.archive).units,raw=new Map(read('assets/village-precincts/2026-council-'+s.ballot+'.json').stations.filter(x=>x.countyCode==='64000').map(x=>[key(x.contestId,x.station),x]));
 const mayor=read('assets/village-elections/2026-mayor-regional/64000.json').units;
 const byStation=new Map(),byVillage=new Map(),bad=new Set(),role=s.ballot==='plains'?'平地原住民':'山地原住民';
 function add(m,k,v){if(!m.has(k))m.set(k,new Set());m.get(k).add(v)}
 for(const t of scope.depts)for(const v of t.lis)for(const x of v.tboxs){
  const id=String(x.tboxNo).padStart(4,'0'),n=v.liName,label=x.ScopeLiName.replace(/<\/?span(?: [^>]*)?>/gi,''),excluded='（不含'+role+'議員）',changed=role+'議員異動至本所';
  if(label.startsWith(n)&&label.endsWith(excluded)&&/^[\d,、，－–\-至鄰]*$/.test(label.slice(n.length,-excluded.length)))continue;
  if(!(label===n||label.endsWith(changed)&&label.slice(0,-changed.length).split('、').includes(n))){bad.add(id);continue;}
  const k=key(t.deptCode,v.liCode,n);add(byStation,id,k);add(byVillage,k,id);
 }
 const used=new Set(old.flatMap(u=>u.stationIds.map(i=>key(u.contestId,i)))),names=new Set(old.flatMap(u=>(u.printedVillageLabels??[u.nameOfficial]).map(n=>key(u.contestId,u.townOfficial,n))));
 const plan=C.shardGeometrySelection(read('assets/village-geography.json'),s),features=plan.files.flatMap(read).filter(x=>x.county===s.county),map=C.shardReferenceMatches(s,features),groups=C.shardCombinedReferences(s,features);
 A.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary,map.size,groups.size],['current_reference','2026-11-26',false,d.single,d.combined]);
 const geomUsed=new Set([...groups.values()].flatMap(f=>f.memberIds).concat(old.filter(u=>u.unitType==='village').map(u=>map.get(u.id).id)));
 const seen=new Set();let cells=0,zeros=0;
 for(const q of proof.groups){
  const u=direct.find(x=>x.contestId===q.contestId&&x.townOfficial===q.town&&x.nameOfficial===q.name),matching=rows.filter(x=>x.contestId===q.contestId&&x.townOfficial===q.town&&x.originalMembers.length===1&&x.originalMembers[0]===q.name&&JSON.stringify(sort(x.stationEvidence.map(e=>e.station)))===JSON.stringify(q.stationIds));
  A.ok(u&&matching.length===1&&!seen.has(u.id)&&q.geometryValid&&q.scopeVerified);seen.add(u.id);const a=matching[0],nk=key(u.contestId,u.townOfficial,u.nameOfficial);
  A.ok(!names.has(nk));names.add(nk);
  A.deepEqual([u.unitType,u.sourceCode,u.boundaryStatus,u.verification],['village',null,'missing','source_and_parent_reconciled']);
  A.deepEqual(u.stationIds,q.stationIds);A.deepEqual(u.statistics,a.statisticsAfter);A.deepEqual(u.statistics,q.stats);A.deepEqual(Object.fromEntries(u.votes),a.candidateVotesControlOnly);A.deepEqual(Object.fromEntries(u.votes),q.votes);
  const matches=mayor.filter(x=>x.townOfficial===q.town&&x.nameOfficial===q.name);A.equal(matches.length,1);const m=matches[0];
  A.deepEqual([u.cecTownId,u.cecVillageId,u.town,u.name,u.referenceMapId],[m.cecTownId,m.cecVillageId,m.town,m.name,m.referenceMapId]);
  const k=key(u.cecTownId,u.cecVillageId,u.nameOfficial);A.deepEqual(sort(byVillage.get(k)||[]),u.stationIds);
  const sr=[];for(const station of u.stationIds){const sk=key(u.contestId,station);A.ok(!used.has(sk)&&!bad.has(station));used.add(sk);A.deepEqual([...byStation.get(station)||[]],[k]);const r=raw.get(sk),e=a.stationEvidence.find(x=>x.station===station);A.ok(r&&e&&r.unitId===null);A.deepEqual([r.townOfficial,r.originalVillageLabel,r.sourceSheet,[r.sourceRow,...r.continuationRows]],[u.townOfficial,u.nameOfficial,e.sheet,e.rows]);A.deepEqual(e.originalLabelLines,[u.nameOfficial]);sr.push(r);}
  A.deepEqual(u.sourceRows,sr.map(r=>r.sourceRow));A.deepEqual(u.stationEvidence.map(e=>[e.id,e.sourcePR,e.originalWorkbookSha256,e.worksheet,e.workbookRows,e.scopeFile]),sr.map(r=>[r.station,829,a.workbookSha256,r.sourceSheet,[r.sourceRow,...r.continuationRows],scopeFile]));
  for(const f of K)A.equal(sr.reduce((n,x)=>n+x.statistics[f],0),u.statistics[f]);for(const [id,v] of u.votes)A.equal(sr.reduce((n,x)=>n+x.votes.find(z=>z[0]===id)[2],0),v);
  const f=map.get(u.id);A.ok(f&&!geomUsed.has(f.id));geomUsed.add(f.id);A.deepEqual([f.id,f.name,f.town,hash(f.d)],[q.mapId,q.displayName,q.displayTown,q.mapPathSha256]);A.deepEqual(s.scopedReference.unitCodes[u.id],[f.id,f.name]);
  zeros+=u.statistics.registered_voters===0;cells+=u.votes.length;
 }
 A.deepEqual([seen.size,zeros,cells],[d.n,d.zeros,d.votes]);A.deepEqual(C.validate(s),[]);
 return {...prior,newGroups:d.old+d.n,archiveOnlyGroups:(s.ballot==='plains'?296:294)-d.n,directExtensionGroups:d.n};
}
module.exports={auditDirect};
