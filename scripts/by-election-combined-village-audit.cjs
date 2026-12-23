'use strict';
const C=require('../history-by-election-core.js');
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const file='assets/by-election-combined-village-returns.json';
const F='by:legislative:2010-02-27:花蓮县:all',M='by:legislative:2015-02-07:苗栗县:2',P='by:legislative:2015-02-07:屏东县:3';
const slugs={[F]:'2010-hualien',[M]:'2015-miaoli-d2',[P]:'2015-pingtung-d3','by:legislative:2009-12-05:南投县:1':'2009-nantou-d1'};
const fingerprint='43ce4d99eb3ea478f02f6f2344daa014146cbf10749f07628e0dd9055244a33f';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), check=(v,why)=>{if(!v)throw new Error('补选原表合报：'+why)};
function auditYangmeiLegacy(read,by){
 const id='by:legislative:2010-01-09:桃園县:2',c=by.contests.find(x=>x.id===id),legacyFile=C.legacyVillageReportReference(id),singleFile='assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json',proofFile='reports/research-handoffs/20261224-yangmei-legacy-whole-group-reference/yangmei-proof.json',legacy=read(legacyFile),single=read(singleFile),p=read(proofFile),ref=C.legacyVillageMapReference(id),m=read(ref.file),geo=C.legacyVillageMapRows(legacy,c,single,m);
 const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',f))).digest('hex');
 check(geo&&geo.length===4&&hash(ref.file)===ref.sha256&&hash(legacyFile)===p.sources.formalLegacy.sha256&&hash(singleFile)===p.sources.formalSingles.sha256&&p.contestId===id&&p.electionDayLegalBoundary===false&&p.sources.officialElectionPDF.sha256===ref.form8SHA256&&p.sources.December2009PopulationPDF.sha256===ref.populationSHA256&&p.sources.referenceAtlas.sha256===ref.sourceSHA256,'楊梅原表及同版参考图指纹');
 const seen=new Set(),members=new Set(),names=new Set(single.units.filter(r=>r.townNameAsPrinted==='楊梅鎮').map(r=>r.villageNameAsPrinted)),ids=new Set(single.units.flatMap(r=>r.originalRowReferences.map(v=>v.id)));
 const all=[...p.groups,...p.held];check(all.length===6&&p.groups.length===4&&same(p.held.map(x=>x.labelAsPrinted),m.heldPrintedLabels),'完整6个旧里组，4参考2待核');
 for(const r of all){
  const orig=legacy.rows.find(x=>x.labelAsPrinted===r.labelAsPrinted);check(orig&&same(r.stations,orig.officialReferences.map(x=>x.sourceRow))&&same(r.ballotVotes,orig.ballotVotes)&&same(r.turnout,orig.turnout),'原印旧里组保留 '+r.labelAsPrinted);
  const ns=r.assignment.flatMap(x=>x.neighbors).sort((a,b)=>a-b);
  check(same(ns,Array.from({length:r.neighborsAsOf200912},(_,i)=>i+1))&&same(r.assignment.map(x=>x.station),r.stations)&&same(r.originalRows.map(x=>x.station),r.stations),'2009年12月全部旧辖邻 '+r.labelAsPrinted);
  check(r.stations.every(x=>!seen.has(x)&&!ids.has(x)&&seen.add(x))&&r.members.every(([k,n])=>!members.has(k)&&!names.has(n)&&members.add(k)&&names.add(n)),'不重复分票 '+r.labelAsPrinted);
  check(r.originalRows.every(x=>x.ballotVotes.reduce((a,b)=>a+b,0)===x.valid&&x.valid+x.invalid===x.ballots&&x.ballots<=x.electorate)&&same(r.ballotVotes,r.ballotVotes.map((_,i)=>r.originalRows.reduce((a,x)=>a+x.ballotVotes[i],0)))&&Object.keys(r.turnout).every(k=>r.turnout[k]===r.originalRows.reduce((a,x)=>a+x[k],0)),'独立官方原表数值 '+r.labelAsPrinted);
 }
 for(const [i,r] of m.groups.entries()){const e=p.groups[i];check(same([r.printedLabel,r.members,r.stations,r.shape.d,r.shape.box,r.shape.center,r.shape.labelAnchor],[e.labelAsPrinted,e.members,e.stations,e.render.d,e.render.box,e.render.center,e.render.labelAnchor]),'同版整组原形 '+r.printedLabel)}
 check(seen.size===16&&members.size===12&&names.size===41&&ids.size===161&&same([...ids,...seen].sort((a,b)=>a-b),Array.from({length:177},(_,i)=>i+1)),'全区177所闭合；已入库93单里与6旧组不重复计');
 return {contestId:id,date:c.date,file:legacyFile,units:6,voteCells:18,statisticsFields:24,grain:'original_pre_split_reporting_groups_not_individual',alreadyPublishedOriginalReturns:true,mapRenderable:true,coverage:'partial',referenceGroups:4,referenceMemberCount:8,heldGroups:2,heldPrintedLabels:ref.heldPrintedLabels,referenceFile:ref.file,exactElectionDayBoundary:false};
}
function audit(read, by){
 const pack=read(file),id='by:council:2024-04-13:台中市:15',old={...pack,cases:{...pack.cases}};delete old.cases[id];for(const k of Object.keys(slugs)){old.cases[k]={...old.cases[k]};delete old.cases[k].groupReference;}
 check(Object.keys(pack.cases).length===Object.keys(slugs).length+1,'场次数');
 check(crypto.createHash('sha256').update(JSON.stringify(old)).digest('hex')===fingerprint,'固定中选会历史合报原值指纹');
 const prior=Object.entries(slugs).map(([id,slug])=>{
  const c=by.contests.find(r=>r.id===id),v=C.combinedVillageCase(pack,c);
  check(v,'同届候选与原印统计结构 '+id);
  const prefix='assets/historical-by-election-returns/'+slug;
  const raw=read(prefix+'-legislative.json'), single=read(prefix+'-village-results.json');
  check(raw.contestId===id&&single.contestId===id&&same(raw.ballotOrder,v.ballotOrder)&&same(single.ballotOrder,v.ballotOrder)&&raw.source.url===v.form8&&raw.source.sha256===v.form8SHA256,'原表出处及候选次序 '+id);
  const station=new Map(raw.rows.map(r=>[r.station,r]));check(station.size===raw.rows.length,'所控制台无重复');
  const independentlyPublished=new Set(single.units.flatMap(r=>r.originalRowReferences.map(r=>r.id)));
  for(const g of v.groups){
   const rows=g.stations.map(k=>station.get(k));
   check(g.stations.every(k=>!independentlyPublished.has(k)),'合报未计入单村里 '+g.printedGroup);
   check(rows.every(x=>x?.townAsPrinted===g.town),'对应乡镇 '+g.printedGroup);
   check(same(g.ballotVotes,v.ballotOrder.map((_,i)=>rows.reduce((n,r)=>n+r.ballotVotes[i],0))),'候选票格原表 '+g.printedGroup);
   for(const f of ['electorate','ballots','valid','invalid'])check(g.turnout[f]===rows.reduce((n,r)=>n+r[f],0),'四项统计原表 '+g.printedGroup);
  }
  const proof=read('reports/research-handoffs/20261224-four-by-election-whole-group-maps/whole-group-reference-proof.json')[id],ref=v.groupReference,m=read(ref.file),geo=C.combinedVillageReferenceRows(v,m),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',f))).digest('hex');
  check(proof&&!proof.held.length&&hash(ref.file)===ref.sha256&&proof.sourceGeometrySHA256===ref.sourceSHA256&&proof.officialForm8SHA256===v.form8SHA256&&hash(prefix+'-legislative.json')===proof.formalSourceArchiveSHA256&&hash(prefix+'-village-results.json')===proof.formalSinglesSHA256&&geo&&geo.length===v.groups.length&&geo.flatMap(x=>x.memberIds).length===ref.memberCount,'整组参考原件及指纹 '+id);
  const fields=['valid','invalid','ballots','electorate'],memberIds=new Set(),seen=new Set();let expanded=0,additionalStations=0,derivedVotes=0,derivedStats=0;
  const coveredTowns=new Set();
  for(let i=0;i<m.groups.length;i++){
   const g=m.groups[i],p=proof.accepted[i],orig=v.groups[i];
   check(same([g.town,g.printedGroup,g.members,g.stations,g.originalGroupStations,g.derivedWholeGroup],[p.town,p.printedGroup,p.mapCodes.map((k,j)=>[k,p.members[j]]),p.stations,p.originalGroupStations,p.derivedWholeGroup])&&same(g.originalGroupStations,orig.stations)&&g.stations.every(k=>!independentlyPublished.has(k)&&!seen.has(k)&&seen.add(k))&&g.members.every(([k])=>!memberIds.has(k)&&memberIds.add(k)),'范围完整且与单村及其他组合不重叠 '+g.printedGroup);
   const rows=g.stations.map(k=>station.get(k));check(rows.every((x,j)=>x&&x.townAsPrinted===g.town&&p.sourceRows[j].independentPDFNumericCheck===true&&same([x.station,x.ballotVotes,...fields.map(k=>x[k])],[p.sourceRows[j].station,p.sourceRows[j].ballotVotes,...fields.map(k=>p.sourceRows[j][k])])),'逐所原表独立复放 '+g.printedGroup);
   check(same(g.ballotVotes,v.ballotOrder.map((_,i)=>rows.reduce((n,r)=>n+r.ballotVotes[i],0)))&&fields.every(k=>g.turnout[k]===rows.reduce((n,r)=>n+r[k],0)),'整组数值 '+g.printedGroup);
   check(same([g.shape.d,g.shape.box,g.shape.center,g.shape.labelAnchor],[p.render.d,p.render.box,p.render.center,p.render.labelAnchor]),'同图资原始并集 '+g.printedGroup);
   coveredTowns.add(g.town);
   if(g.derivedWholeGroup){expanded++;additionalStations+=g.stations.length-g.originalGroupStations.length;derivedVotes+=g.ballotVotes.length;derivedStats+=4;}
  }
  for(const town of coveredTowns){const expected=raw.rows.filter(r=>r.townAsPrinted===town).map(r=>r.station),covered=[...single.units.filter(u=>u.townNameAsPrinted===town).flatMap(u=>u.originalRowReferences.map(r=>r.id)),...m.groups.filter(r=>r.town===town).flatMap(r=>r.stations)];check(same([...covered].sort(),[...expected].sort()),'该乡镇完整合计 '+town);}
  const parentTotals=[...c.candidates.map(x=>x.votes),...fields.map(k=>c.turnout[k])];check(same(parentTotals,proof.parentTotals),'全选区独立对账 '+id);
  return {contestId:id,date:c.date,file,units:v.groups.length,voteCells:v.groups.length*v.ballotOrder.length,statisticsFields:v.groups.length*4,grain:'original_combined_village_units_not_individual',mapRenderable:true,referenceGroups:geo.length,referenceMemberCount:memberIds.size,referenceFile:ref.file,exactElectionDayBoundary:false,derivedWholeGroupReturns:expanded,derivedWholeGroupVoteCells:derivedVotes,derivedWholeGroupStatisticsFields:derivedStats,additionalOriginalStationRowsUsed:additionalStations};
 });
 const c=by.contests.find(r=>r.id===id),v=C.combinedVillageCase(pack,c),p=read('reports/research-handoffs/20261221-taichung-d15-original-scope-and-statistics.json'),single=read('assets/historical-by-election-returns/2024-04-13-taichung-verified-village-results.json');
 check(v&&p.contest===id&&single.contestId===id&&same(single.ballotOrder,v.ballotOrder),'台中补选同届原件及候选次序');
 check(v.archiveSHA256===p.sources.archive.sha256&&v.memberSha256===p.sources.archive.memberSha256&&v.scopeNoticeSHA256===p.sources.notice.sha256,'台中原件指纹');
 const station=new Map(p.rows.map(r=>[r.station,r])),independent=new Set(single.units.flatMap(r=>r.originalRowReferences.map(r=>r.id)));
 check(station.size===35&&independent.size===2,'台中35原印所和2独立村');
 for(const g of v.groups){const row=station.get(g.sourceRow);check(row&&!independent.has(g.sourceRow)&&same([g.town,g.printedGroup,g.rawCombinedLabels,g.ballotVotes,g.turnout],[row.adoptedDistrict,row.scopeNotice,row.rawCombinedLabels,row.votes,row.turnout]),'台中整组票表原件 '+g.sourceRow);}
 const ref=v.groupReference,m=read(ref.file),geo=C.combinedVillageReferenceRows(v,m),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',f))).digest('hex');
 check(hash(ref.file)===ref.sha256&&hash(ref.sourceMap)===ref.sourceSHA256&&hash(ref.comparisonMap)===ref.comparisonSHA256,'台中同版原始图资和整组合并图固定指纹');
 const dated=read(ref.sourceMap),older=read(ref.comparisonMap),byCode=new Map(dated.map(f=>[f.id,f])),byOldCode=new Map(older.map(f=>[f.id,f]));
 check(geo&&geo.length===9&&geo.flatMap(x=>x.memberIds).length===112&&new Set(geo.flatMap(x=>x.memberIds)).size===112,'9合报112个不同历史参考成员');
 for(const z of m.groups){for(const [code,name] of z.members){const f=byCode.get(code),old=byOldCode.get(code);check(f&&old&&f.nameOfficial===name&&old.nameOfficial===name&&f.townId===z.shape.townId&&old.townId===f.townId,'同名同码同乡两版 '+code);}}
 return [...prior,{contestId:id,date:c.date,file,units:9,voteCells:45,statisticsFields:36,grain:'original_combined_village_units_not_individual',mapRenderable:true,referenceGroups:9,referenceMemberCount:112,referenceFile:ref.file,exactElectionDayBoundary:false},auditYangmeiLegacy(read,by)];
}
module.exports={audit,auditYangmeiLegacy};
