#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),save=(p,x,compact=false)=>fs.writeFileSync(path.join(root,p),JSON.stringify(x,null,compact?0:2)+'\n');
const {attachPrecincts}=require('./village-precinct-audit.cjs');
const hsinchuCityStationAudit=require('./hsinchu-city-indigenous-station-intake.cjs');
hsinchuCityStationAudit.audit();
require('./taitung-indigenous-station-intake.cjs').audit();
const intake=read('reports/village-precinct-intake.json');
const V=require('./village-evaluation.cjs'),recorded=[];
const reviews=read('sources/villages/accepted-scope-reviews.json').scopes;
const m=read('assets/village-elections/manifest.json'),registry=read('assets/village-geography.json'),geometryCache=new Map(),reconstructed=read('assets/reverse-split-references.json'),chiayiRaster=read('assets/chiayi-pre2010-reference.json'),taichungArchive=read('assets/taichung-1996-archive-reference.json');
function readGeometry(plan){return plan.files.flatMap(file=>{if(!geometryCache.has(file)){const rows=read(file);if(!Array.isArray(rows)||!rows.length)throw Error('地图分片无效：'+file);geometryCache.set(file,rows)}return geometryCache.get(file)})}
// Share the exact same reference matching contract as the browser.
const report={schemaVersion:1,scope:'supplemental_village_only',nature:'regular',byElectionCoverage:'not_yet_catalogued',policy:'不改变原县市/乡镇/选区核心完整度；参考匹配不计当届边界完整；应有数量未知时不计100%。',datasets:[],errors:[]},tasks=[];
for(const d of m.datasets){const total={dataset:d.id,year:d.year,office:d.office,ballot:d.ballot,expectedVillageCount:null,sourceUnits:0,individualVillages:0,combinedUnits:0,unresolvedUnits:0,candidateVoteCells:0,referenceMatched:0,exactBoundaryCount:0,independentVerified:0,crossYearComparable:0,officialVillageCodeMissing:0,explicitStationMappings:0,counties:[],issues:[]};
 const layers=new Map();
 for(const entry of d.counties){
  const p=entry.precinctFile||d.precinctFile;
  if(p&&!layers.has(p)){
   const layer=read(p),n=d.counties.filter(c=>(c.precinctFile||d.precinctFile)===p).reduce((sum,c)=>sum+c.units,0);
   if(Object.keys(layer.byUnit).length!==n)throw Error('投开票所统计单元数不符 '+d.id);
   layers.set(p,layer);
  }
 }
 for(const entry of d.counties){const start=tasks.length,precinctFile=entry.precinctFile||d.precinctFile,layer=layers.get(precinctFile);
  const base={id:d.id+':'+entry.code,year:d.year,office:d.office,ballot:d.ballot};
  let s;
  try{
   s=read(entry.file);
   if(layer)attachPrecincts(d,s,layer,intake.datasets.find(r=>r.file===precinctFile).counties[entry.code]);
   if(s.countyCode!==entry.code||s.county!==entry.name||s.office!==d.office||s.year!==d.year||s.ballot!==d.ballot||s.units.length!==entry.units)throw Error('目录或数量不符');
  }catch(e){
   report.errors.push({file:entry.file,state:'error',error:e.message});
   recorded.push({...base,county:entry.name,state:'error',status:{},file:entry.file});
   tasks.push({...base,county:entry.name,state:'error',fields:['read_failure'],dataFile:entry.file});continue;
  }
  let plan=C.shardGeometrySelection(registry,s),matches=new Map(),combined=new Map();try{if(plan.status!=='boundary_pending'){const geo=readGeometry(plan).filter(f=>f.county===s.county);if(!geo.length)throw Error('地图县市范围缺失');matches=C.shardReferenceMatches(s,geo);combined=C.shardCombinedReferences(s,geo)}else if(C.supplementalPlan(s)){
    plan=C.supplementalPlan(s);
    const partial=C.supplementalMatches(s,read(plan.files[0]));
    matches=partial.single;combined=partial.combined;
  }else{const raster=s.countyCode==='10020',archive=s.countyCode==='10019'&&Boolean(taichungArchive.cases[[s.year,s.office,s.ballot,s.countyCode].join('-')]),joined=C.reconstructedReferences(s,archive?taichungArchive:raster?chiayiRaster:reconstructed);if(joined){matches=joined.single;combined=joined.combined;plan={status:archive?'archived_reference':'reconstructed',version:archive?'taichung-1996-official-archive':raster?'chiayi-pre2010-raster':'reverse-split-reference',date:archive?'1996年典藏版':raster?'2010-02-01之前':s.countyCode==='09007'?'2015-10-01':'2011-01-01',exactElectionDayBoundary:false,files:[archive?'assets/taichung-1996-archive-reference.json':raster?'assets/chiayi-pre2010-reference.json':'assets/reverse-split-references.json']}}}}catch(e){report.errors.push({file:entry.file,state:'error',field:'geometry',version:plan.version,error:e.message});plan={...plan,status:'read_failure'}}
  const errors=C.validate(s);if(errors.length)report.errors.push({file:entry.file,errors});const county={county:s.county,countyCode:entry.code,geometryVersion:plan.version,geometryDate:plan.date,geometryStatus:plan.status,towns:[]},groups=new Map(),counts=new Map();for(const u of s.units){const k=[u.county,u.town,u.name].join('|');counts.set(k,(counts.get(k)||0)+1)}
  for(const u of s.units){if(!groups.has(u.townCode))groups.set(u.townCode,[]);groups.get(u.townCode).push(u)}
  for(const [townCode,units] of groups){const town={townCode,town:units[0].town,sourceUnits:units.length,individualVillages:units.filter(u=>u.unitType==='village').length,combinedUnits:units.filter(u=>u.unitType==='combined').length,unresolvedUnits:units.filter(u=>u.unitType==='unresolved').length,referenceMatched:0,officialVillageCodeMissing:units.filter(u=>!u.sourceCode).length,explicitStationMappings:units.reduce((n,u)=>n+(u.stationIds?.length||0),0),candidateVoteCells:units.reduce((n,u)=>n+u.votes.length,0),expectedVillageCount:null,exactBoundaryCount:0,independentVerification:'pending',crossYearComparability:'unverified'};
   for(const u of units){if(u.statisticsCoverage==='partial_original')total.issues.push({county:s.county,town:u.town,unitId:u.id,name:u.name,sourceCode:u.sourceCode,unitType:u.unitType,fields:u.missingStatisticsFields.map(k=>'village_statistics:'+k),reason:'当届原表未印统计，不以0替代；候选票及有效票独立核验'});if(!u.sourceCode)total.issues.push({county:s.county,town:u.town,unitId:u.id,name:u.name,sourceCode:null,unitType:u.unitType,fields:['official_village_code'],reason:'original table has explicit village names but no official village code; not inferred from names or reference geometry'});const k=[u.county,u.town,u.name].join('|'),match=matches.has(u.id);if(match)town.referenceMatched++;else total.issues.push({county:s.county,town:u.town,unitId:u.id,name:u.name,sourceCode:u.sourceCode,unitType:u.unitType,fields:u.unitType==='village'?['reference_geometry_match']:u.scopeReason==='published_station_scope_differs'?['ballot_specific_scope_difference','historical_geometry']:u.unitType==='unresolved'?['shared_village_partial_return','historical_geometry']:['unsplit_combined_source_unit','historical_geometry'],reason:plan.status==='read_failure'?'selected geometry could not be read':counts.get(k)>1?'same village appears in multiple source electoral districts; no whole-village assignment':u.unitType==='combined'?'original combined statistics preserved without allocation':u.scopeReason==='published_station_scope_differs'?'station 0105 nominal and ballot scopes differ':u.unitType==='unresolved'?'single line also present in merged scope, no whole-village assignment':'reference matching absent or ambiguous'});}
   const changes=units.flatMap(u=>C.divisionChanges(registry,u).map(e=>[u.id,e.id,e.effectiveFrom]));
   if(changes.length)town.administrativeChanges=changes;
   const grouped=units.filter(u=>combined.has(u.id)).map(u=>u.id);
   if(grouped.length)town.combinedReferenceUnits=grouped;
   county.towns.push(town);for(const f of ['sourceUnits','individualVillages','combinedUnits','unresolvedUnits','referenceMatched','candidateVoteCells','officialVillageCodeMissing','explicitStationMappings'])total[f]+=town[f];tasks.push({...(changes.length?{administrativeChanges:changes}:{}),id:['village',d.id,entry.code,townCode].join(':'),year:d.year,office:d.office,ballot:d.ballot,county:s.county,town:town.town,townCode,fields:['independent_source_review','election_date_boundary','cross_year_comparability',...(town.officialVillageCodeMissing?['official_village_code']:[])],expectedVillageCount:null,state:'pending',...(grouped.length?{combinedReferenceUnits:grouped}:{}),dataFile:entry.file});
  }
  try{recorded.push({...base,...(layer?{precinctFile}:{}),combinedReferences:combined.size,...V.evaluate({...s,file:entry.file},total,tasks.slice(start),report.errors,reviews[base.id])})}
  catch(e){
   report.errors.push({file:entry.file,state:'error',error:e.message});
   recorded.push({...base,county:entry.name,state:'error',status:{},file:entry.file});
   for(const task of tasks.slice(start))task.fields.push('read_failure');
  }
  total.counties.push(county);
 }total.referenceMatchRate=total.sourceUnits?total.referenceMatched/total.sourceUnits:null;total.boundaryCompleteness=null;total.dataCompleteness=null;total.independentStatus='source_and_parent_reconciled; independent review pending';report.datasets.push(total);
}
const summary=['# 村里专项完整度审计','','单独统计，不改变上级核心完整度。应有村里数与当届边界未核时，完整度为未知。参考匹配只用于定位。','','| 数据集 | 原始单元 | 单村里 | 合并单元 | 范围待核 | 票格 | 参考匹配 | 当届准确边界 |','|---|---:|---:|---:|---:|---:|---:|---:|',...report.datasets.map(d=>`| ${d.dataset} | ${d.sourceUnits} | ${d.individualVillages} | ${d.combinedUnits} | ${d.unresolvedUnits} | ${d.candidateVoteCells} | ${d.referenceMatched} | ${d.exactBoundaryCount} |`),'','缺口逐县市→乡镇→村里见 `village-completeness.json` 索引及其逐数据集 `village-completeness-issues/*.json`（完整原字段可按哈希无损重建）；村里级原始行保留 `boundaryStatus`、`verification`、`comparability`。乡镇认领任务见 `village-backfill-queue.json`。三源记录与差异裁定见 `sources/villages/`。'];
V.publish(read,save,report,tasks,recorded,summary);
// Keep every audit field while avoiding GitHub's 100 MiB single-file limit.
const store=require('./village-audit-shards.cjs');store.write(path.join(root,'reports'),report);
fs.writeFileSync(path.join(root,'reports/village-completeness.md'),summary.join('\n')+'\n');
console.log(JSON.stringify({datasets:report.datasets.length,units:report.datasets.reduce((n,d)=>n+d.sourceUnits,0),voteCells:report.datasets.reduce((n,d)=>n+d.candidateVoteCells,0),tasks:tasks.length,errors:report.errors}));if(report.errors.length)process.exitCode=1;
