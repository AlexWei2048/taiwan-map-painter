'use strict';
const A=require('node:assert/strict'),{createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const core=require('../history-village-core.js'),K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const dir='reports/research-handoffs/20261225-tainan-mountain-eight-exact/',src='20261225-tainan-mountain-eight-exact';
const J=JSON.stringify,sort=x=>[...x].sort(),hash=x=>createHash('sha256').update(x).digest('hex'),readBytes=f=>fs.readFileSync(path.resolve(__dirname,'..',f));
function auditEight(read,s,parent,oldAudit){
 if(!s.acceptance?.tainanEightExtension)return oldAudit(read,s,parent);
 const p=read(dir+'proof.json'),rows=s.units.filter(u=>u.sourceId===src),old=s.units.filter(u=>u.sourceId!==src);
 A.deepEqual([s.countyCode,s.ballot,s.office,s.electionDate,s.units.length,old.length,rows.length],['67000','mountain','council','2026-11-28',473,465,8]);A.deepEqual(s.units,[...old,...rows]);
 A.deepEqual(s.acceptance.tainanEightExtension,{sourceId:src,units:8,evidence:dir+'proof.json',currentArchiveOnlyGroups:115,currentMadouUnallocatedValidVotes:12});
 A.deepEqual([p.archive.sha256,p.cecScope.sha256,p.workbook.sha256,p.geometry.sha256,p.geometry.electionDayLegalBoundary],['2edae87a398cc65e0d193d96c3169b0d718840fa77a95a6de7e7e166ad80da5c','d4ff40e49f53937e60b2db71a2f8399433bd09d2d28c9d3e2d0b554afa6fc2e2','e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047','5de852791d52f284c180643b54a4bfafb166d1dbeec1a61659a2a57a30b76ce4',false]);
 for(const f of [p.archive,p.cecScope,p.geometry])A.equal(hash(readBytes(f.path)),f.sha256);
 const wb=readBytes(p.workbook.path);A.equal(hash(wb),p.workbook.gzipSHA256);A.equal(hash(zlib.gunzipSync(wb)),p.workbook.sha256);
 const pins={...s.scopedReference.unitCodes},gp={...s.wholeGroupReference2026.unitCodes};
 for(const u of rows){delete pins[u.id];delete gp[u.id];}
 const acceptance={...s.acceptance};delete acceptance.tainanEightExtension;
 const prior=oldAudit(read,{...s,acceptance,units:old,scopedReference:{...s.scopedReference,unitCodes:pins},wholeGroupReference2026:{...s.wholeGroupReference2026,unitCodes:gp}},parent);
 A.deepEqual([Object.keys(pins).length,Object.keys(gp).length],[422,43]);
 const scope=read(p.cecScope.path),archive=read(p.archive.path).units,mayor=read('assets/village-elections/2026-mayor-regional/67000.json').units;
 const stations=new Map(read('assets/village-precincts/2026-council-mountain.json').stations.filter(r=>r.contestId==='council:67000:13').map(r=>[r.station,r]));A.equal(stations.size,1563);
 const byStation=new Map(),byVillage=new Map(),bad=new Set(),role='山地原住民';function add(m,k,v){if(!m.has(k))m.set(k,new Set());m.get(k).add(v);}
 for(const t of scope.depts)for(const v of t.lis)for(const x of v.tboxs){
  const id=String(x.tboxNo).padStart(4,'0'),n=v.liName,l=x.ScopeLiName.replace(/<\/?span(?: [^>]*)?>/gi,''),ex='（不含'+role+'議員）',chg=role+'議員異動至本所';
  if(l.startsWith(n)&&l.endsWith(ex)&&/^[\d,、，－–\-至鄰]*$/.test(l.slice(n.length,-ex.length)))continue;
  if(!(l===n||l.endsWith(chg)&&l.slice(0,-chg.length).split('、').includes(n))){bad.add(id);continue;}
  const key=J([t.deptCode,v.liCode,n]);add(byStation,id,key);add(byVillage,key,id);
 }
 const used=new Set(old.flatMap(u=>u.stationIds)),named=new Set(old.flatMap(u=>(u.printedVillageLabels??[u.nameOfficial]).map(n=>J([u.townOfficial,n]))));
 const features=read(p.geometry.path),fBy=new Map(features.map(f=>[f.id,f]));A.equal(fBy.size,650);
 const plan=core.shardGeometrySelection(read('assets/village-geography.json'),s),singles=core.shardReferenceMatches(s,features),groups=core.shardCombinedReferences(s,features);
 A.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary,singles.size,groups.size],['current_reference','2026-11-26',false,427,46]);
 const geoUsed=new Set(old.flatMap(u=>u.unitType==='combined'?groups.get(u.id).memberIds:[singles.get(u.id).id]));
 const seen=new Set(),sum=Object.fromEntries(K.map(k=>[k,0]));let cells=0,stationCount=0;
 for(const q of p.rows){
  const u=rows.find(u=>u.id===q.id),match=archive.filter(o=>o.townOfficial===q.townOfficial&&J(o.originalMembers)===J(q.members)&&J(o.stationEvidence.map(e=>e.station))===J(q.stationIds));
  A.ok(u&&match.length===1&&!seen.has(q.id)&&q.scopeVerified&&q.geometryValid);seen.add(q.id);
  A.deepEqual([u.contestId,u.townOfficial,u.printedVillageLabels,u.sourceCode,u.boundaryStatus,u.verification],['council:67000:13',q.townOfficial,q.members,null,'missing','source_and_parent_reconciled']);
  A.deepEqual(u.statistics,match[0].statisticsAfter);A.deepEqual(u.statistics,q.statistics);A.deepEqual(Object.fromEntries(u.votes),match[0].candidateVotesControlOnly);A.deepEqual(u.votes,q.votes);
  A.deepEqual(u.stationIds,q.stationIds);A.ok(!u.stationIds.includes('0423'));
  A.deepEqual(u.sourceRows,q.stationEvidence.map(e=>e.rows[0]));
  const keys=[],codes=[],gs=[];
  for(const n of q.members){const m=mayor.filter(x=>x.townOfficial===q.townOfficial&&x.nameOfficial===n);A.equal(m.length,1);const z=m[0];A.ok(!named.has(J([q.townOfficial,n])));named.add(J([q.townOfficial,n]));const key=J([z.cecTownId,z.cecVillageId,n]);keys.push(key);codes.push([z.referenceMapId,z.name,n]);gs.push([n,z.stationIds]);A.deepEqual(sort(byVillage.get(key)||[]),[q.activeStation]);}
  A.deepEqual(codes,q.mapCodes);A.deepEqual(gs,q.officialGeneralStations);
  A.deepEqual(sort(byStation.get(q.activeStation)||[]),sort(keys));A.ok(!bad.has(q.activeStation));
  const raw=[];
  for(const id of q.stationIds){A.ok(!used.has(id)&&!bad.has(id));used.add(id);const r=stations.get(id),e=q.stationEvidence.find(x=>x.station===id);A.ok(r&&r.unitId===null&&r.townOfficial===q.townOfficial);A.deepEqual([r.sourceRow,...r.continuationRows],e.rows);raw.push(r);if(id!==q.activeStation){A.equal(q.members.length,1);A.ok(gs[0][1].includes(id)&&!byStation.get(id)?.size);A.ok(K.every(k=>r.statistics[k]===0)&&r.votes.every(v=>v[2]===0));}}
  if(q.members.length===1)A.deepEqual(sort(gs[0][1]),sort(q.stationIds));else A.deepEqual(q.stationIds,[q.activeStation]);
  A.deepEqual(u.stationEvidence.map(e=>[e.id,e.workbookRows,e.originalLabelLines,e.originalWorkbookSha256,e.noticePage]),q.stationEvidence.map(e=>[e.station,e.rows,e.originalLabelLines,p.workbook.sha256,q.noticePage]));
  for(const k of K){A.equal(raw.reduce((n,r)=>n+r.statistics[k],0),u.statistics[k]);sum[k]+=u.statistics[k];}for(const [id,v] of u.votes)A.equal(raw.reduce((n,r)=>n+r.votes.find(x=>x[0]===id)[2],0),v);
  A.deepEqual(u.unitType,q.members.length===1?'village':'combined');const f=u.unitType==='combined'?groups.get(u.id):singles.get(u.id);A.ok(f);
  A.deepEqual(u.unitType==='combined'?f.memberIds:[f.id],codes.map(z=>z[0]));
  for(let i=0;i<codes.length;i++){const z=codes[i],g=fBy.get(z[0]);A.ok(g&&!geoUsed.has(z[0])&&g.canonicalSource==='nlsc-2026-11-26-unsimplified');geoUsed.add(z[0]);A.deepEqual([g.county,g.town,g.name,hash(g.d)],[u.county,u.town,z[1],q.mapPathSHA256[i]]);}
  cells+=u.votes.length;stationCount+=u.stationIds.length;
 }
 A.deepEqual([seen.size,cells,stationCount,sum],[8,16,13,{registered_voters:40,ballots_cast:26,valid_votes:25,invalid_votes:1}]);
 const dad=parent.contests.find(x=>x.contest_id==='council:67000:13');for(const k of K)A.equal([...stations.values()].reduce((n,r)=>n+r.statistics[k],0),dad[k]);
 A.deepEqual(core.validate(s),[]);
 // Current archive-only count is the exact original same-contest/town/member/station set not now present in formal data. Preserve the historical witness counts unchanged.
 const scopeKey=(r,archived)=>J([r.contestId,r.townOfficial,sort(archived?r.originalMembers:r.printedVillageLabels??[r.nameOfficial]),sort(archived?r.stationEvidence.map(e=>e.station):r.stationIds)]);
 const formalKeys=new Set(s.units.map(r=>scopeKey(r,false))),currentOnly=archive.filter(r=>!formalKeys.has(scopeKey(r,true)));
 const currentMadou=currentOnly.filter(r=>r.townOfficial==='麻豆區'&&r.statisticsAfter.valid_votes>0);
 A.deepEqual([currentOnly.length,currentMadou.reduce((n,r)=>n+r.statisticsAfter.valid_votes,0)],[115,12]);
 A.deepEqual(currentMadou.map(r=>[r.originalMembers.join('、'),r.statisticsAfter.valid_votes]),p.summary.remainingMadouGroups);
 A.deepEqual([s.acceptance.tainanEightExtension.currentArchiveOnlyGroups,s.acceptance.tainanEightExtension.currentMadouUnallocatedValidVotes],[currentOnly.length,12]);
 // Prior audit already reconciles the archived original 125 units with district and township parents. New data are a formal scope promotion, not a second parent vote.
 return {...prior,checks:prior.checks+cells+8*4,formalGroups:473,tainanEightExtensionGroups:8,currentArchiveOnlyGroups:currentOnly.length,currentUnallocatedToLegalVillages:12,currentUnallocatedScope:'麻豆區未接入正式地理范围的原印有效票'};
}
module.exports={auditEight};
