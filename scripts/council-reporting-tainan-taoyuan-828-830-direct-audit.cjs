'use strict';
const A=require('node:assert/strict'),{createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const dir='reports/research-handoffs/20261224-tainan-taoyuan-828-830-direct/';
const spec={'67000-mountain':{n:2,zeros:0,votes:4,old:463,single:422,combined:43,hash:'d4ff40e49f53937e60b2db71a2f8399433bd09d2d28c9d3e2d0b554afa6fc2e2',archiveHash:'18f371c7037d53e34243e2a495e996abc6eba8e4ef629fc4a4f0d2109ad84c40',workbook:'e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047',pr:828},'68000-plains':{n:7,zeros:1,votes:42,old:430,single:437,combined:0,hash:'552edbddd9c86710297652117dd712575b858734e9df3982a02703f6f9a74616',archiveHash:'3fe527cb76a2eaf97ef9763c6c6dce7d74630b434cd65b41934a0470149b116f',workbook:'953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54',pr:830},'68000-mountain':{n:21,zeros:2,votes:168,old:358,single:378,combined:1,hash:'5370aac5069e66c7e3566fa622daefa9eebd73e4b5dbc0632a5ff9d5845ab04f',archiveHash:'3fe527cb76a2eaf97ef9763c6c6dce7d74630b434cd65b41934a0470149b116f',workbook:'953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54',pr:830}};
const key=(...x)=>JSON.stringify(x),sort=x=>[...x].sort(),hash=x=>createHash('sha256').update(x).digest('hex');
function auditDirect(read,s,parent,auditPrior){
 const c=s.countyCode,d=spec[c+'-'+s.ballot],direct=s.units.filter(x=>x.sourceId==='828-830-direct-20261224'),old=s.units.filter(x=>x.sourceId!=='828-830-direct-20261224');
 A.deepEqual([old.length,direct.length,s.acceptance.directExtensionUnits,s.acceptance.directExtensionEvidence],[d.old,d.n,d.n,dir+c+'-proof-'+s.ballot+'.json']);
 A.deepEqual(s.units,[...old,...direct]);
 const scopeFile=dir+c+'-scope-'+s.ballot+'.json',proof=read(dir+c+'-proof-'+s.ballot+'.json'),scope=read(scopeFile);
 A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..',scopeFile))),d.hash);
 A.deepEqual([proof.ballot,proof.groups.length,proof.geometryHeld.length],[s.ballot,d.n,0]);
 const oldPins=Object.fromEntries(old.filter(u=>u.unitType==='village').map(u=>[u.id,s.scopedReference.unitCodes[u.id]]));
 const acceptance={...s.acceptance};delete acceptance.directExtensionUnits;delete acceptance.directExtensionEvidence;
 const prior=auditPrior(read,{...s,acceptance,units:old,scopedReference:{...s.scopedReference,unitCodes:oldPins}},parent,s);
 const archiveFile='sources/pr-archive/printed-2026/828/'+c+'-candidate-original-reporting-units-v2.json.gz',archive=fs.readFileSync(path.resolve(__dirname,'..',archiveFile));
 A.equal(hash(archive),d.archiveHash);
 A.deepEqual([proof.archiveSHA256,proof.scopeSHA256,proof.originalWorkbookSHA256,proof.countyCode,proof.sourcePR],[d.archiveHash,d.hash,d.workbook,c,d.pr]);
 const activeFile=c==='67000'?'assets/village-precincts/2026-council-reporting-67000-mountain-positive-originals.json':'assets/village-precincts/2026-council-reporting-68000-'+s.ballot+'.json';
 const active=read(activeFile).units;
 const rows=JSON.parse(require('node:zlib').gunzipSync(archive)).filter(x=>x.ballot===s.ballot),raw=new Map(read('assets/village-precincts/2026-council-'+s.ballot+'.json').stations.filter(x=>x.countyCode===c).map(x=>[key(x.contestId,x.station),x]));
 const mayor=read('assets/village-elections/2026-mayor-regional/'+c+'.json').units;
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
 A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..',plan.files[0]))),proof.geometrySHA256);
 A.equal(hash(fs.readFileSync(path.resolve(__dirname,'..','assets/village-precincts/2026-council-'+s.ballot+'.json'))),proof.precinctSHA256);
 A.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary,map.size,groups.size],['current_reference','2026-11-26',false,d.single,d.combined]);
 const geomUsed=new Set([...groups.values()].flatMap(f=>f.memberIds).concat(old.filter(u=>u.unitType==='village').map(u=>map.get(u.id).id)));
 const seen=new Set();let cells=0,zeros=0;
 for(const q of proof.groups){
  const u=direct.find(x=>x.contestId===q.contestId&&x.townOfficial===q.town&&x.nameOfficial===q.name),matching=rows.filter(x=>x.contestId===q.contestId&&x.townOfficial===q.town&&x.originalMembers.length===1&&x.originalMembers[0]===q.name&&JSON.stringify(sort(x.stationEvidence.map(e=>e.station)))===JSON.stringify(q.stationIds));
  const included=active.filter(x=>x.contestId===q.contestId&&x.townOfficial===q.town&&x.originalMembers.length===1&&x.originalMembers[0]===q.name&&JSON.stringify(sort(x.stationEvidence.map(e=>e.station)))===JSON.stringify(q.stationIds));
  A.equal(included.length,1);A.deepEqual(included[0].statisticsAfter,q.stats);A.deepEqual(included[0].candidateVotesControlOnly,q.votes);
  A.ok(u&&matching.length===1&&!seen.has(u.id)&&q.geometryValid&&q.scopeVerified);seen.add(u.id);const a=matching[0],nk=key(u.contestId,u.townOfficial,u.nameOfficial);
  A.ok(!names.has(nk));names.add(nk);
  A.deepEqual([u.unitType,u.sourceCode,u.boundaryStatus,u.verification],['village',null,'missing','source_and_parent_reconciled']);
  A.deepEqual(u.stationIds,q.stationIds);A.deepEqual(u.statistics,a.statisticsAfter);A.deepEqual(u.statistics,q.stats);A.deepEqual(Object.fromEntries(u.votes),a.candidateVotesControlOnly);A.deepEqual(Object.fromEntries(u.votes),q.votes);
  const matches=mayor.filter(x=>x.townOfficial===q.town&&x.nameOfficial===q.name);A.equal(matches.length,1);const m=matches[0];
  A.deepEqual([u.cecTownId,u.cecVillageId,u.town,u.name,u.referenceMapId],[m.cecTownId,m.cecVillageId,m.town,m.name,m.referenceMapId]);
  const k=key(u.cecTownId,u.cecVillageId,u.nameOfficial);A.deepEqual(sort(byVillage.get(k)||[]),u.stationIds);
  const sr=[];for(const station of u.stationIds){const sk=key(u.contestId,station);A.ok(!used.has(sk)&&!bad.has(station));used.add(sk);A.deepEqual([...byStation.get(station)||[]],[k]);const r=raw.get(sk),e=a.stationEvidence.find(x=>x.station===station);A.ok(r&&e&&r.unitId===null);A.deepEqual([r.townOfficial,r.originalVillageLabel,r.sourceSheet,[r.sourceRow,...r.continuationRows]],[u.townOfficial,u.nameOfficial,e.sheet,e.rows]);A.deepEqual(e.originalLabelLines,[u.nameOfficial]);sr.push(r);}
  A.deepEqual(u.sourceRows,sr.map(r=>r.sourceRow));A.deepEqual(u.stationEvidence.map(e=>[e.id,e.sourcePR,e.originalWorkbookSha256,e.worksheet,e.workbookRows,e.scopeFile]),sr.map(r=>[r.station,d.pr,d.workbook,r.sourceSheet,[r.sourceRow,...r.continuationRows],scopeFile]));
  for(const f of K)A.equal(sr.reduce((n,x)=>n+x.statistics[f],0),u.statistics[f]);for(const [id,v] of u.votes)A.equal(sr.reduce((n,x)=>n+x.votes.find(z=>z[0]===id)[2],0),v);
  const f=map.get(u.id);A.ok(f&&!geomUsed.has(f.id));geomUsed.add(f.id);A.deepEqual([f.id,f.name,f.town,hash(f.d)],[q.mapId,q.displayName,q.displayTown,q.mapPathSha256]);A.deepEqual(s.scopedReference.unitCodes[u.id],[f.id,f.name]);
  zeros+=u.statistics.registered_voters===0;cells+=u.votes.length;
 }
 A.deepEqual([seen.size,zeros,cells],[d.n,d.zeros,d.votes]);A.deepEqual(C.validate(s),[]);
 // Prior accounting already covers the archived source groups; their new legal village mapping must not be added a second time to parent totals.
 return {...prior,directExtensionGroups:d.n,formalGroups:d.old+d.n};
}
module.exports={auditDirect};
