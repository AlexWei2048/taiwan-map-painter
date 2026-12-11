'use strict';
const {auditSourceReview}=require('./election_source_review.cjs');
// Village-only audit: do not alter the legacy completeness matrix or queue denominators.
function applicable(config,office,year){
 return Object.entries(config.rules[office]||{}).filter(([ballot,rule])=>rule.villageLevel==="applicable_when_territorial"&&(!rule.years||rule.years.includes(year))&&(ballot!=="party_since_2008"||year>=2008)).map(([ballot])=>ballot);
}

function scopeAudit(matrix,by,config,registry,ledger,nature){
 if(!["regular","by-election"].includes(nature))throw Error("invalid nature");
 if(registry.schemaVersion!==1||!Array.isArray(registry.scopes)||!ledger||typeof ledger!=="object")throw Error("invalid village registry/ledger");
 if(nature==="regular"&&(!matrix?.revision||!matrix.offices))throw Error("regular audit revision required");
 if(nature==="by-election"&&(by?.nature!=="by-election"||!Array.isArray(by.records)))throw Error("independent by-election audit required");
 const buckets=[], seen=new Set(),tasks=[],dimensions=config.villageGeography.dimensions;
 const add=(x)=>{if(seen.has(x.id))throw Error("duplicate village discovery scope "+x.id);seen.add(x.id);buckets.push(x)};
 if(nature==="regular"){
  for(const [office,o] of Object.entries(matrix.offices))for(const row of o.rows||[])for(const cell of row.years||[]){
   if(cell.status==="na"||cell.status==="not_yet_available"||!applicable(config,office,cell.year).length)continue;
   add({id:JSON.stringify([nature,office,cell.year,row.county]),nature,office,year:cell.year,county:row.county,contestId:null,pollingDate:null,possibleBallots:applicable(config,office,cell.year),scopeStatus:cell.status==="error"?"error":"unknown"});
  }
 }else{
  for(const c of by.records){
   if(!c.id?.startsWith("by:")||!c.date||c.date<config.cutoffInclusive||!applicable(config,c.office,c.year).length)continue;
   add({id:c.id,nature,office:c.office,year:c.year,county:c.county,district:c.district,contestId:c.id,pollingDate:c.date,possibleBallots:applicable(config,c.office,c.year),scopeStatus:c.status==="error"?"error":"unknown"});
  }
 }
 const scopeIds=new Set();
 for(const s of registry.scopes){if(!s?.id||scopeIds.has(s.id))throw Error("duplicate or missing village scope ID");scopeIds.add(s.id)}
 const addTask=(b,field,status,scope=null,v=null)=>{
  const taskId="village:"+JSON.stringify([b.id,scope?.id||null,v?.id||null,field]);
  tasks.push({taskId,nature,office:b.office,year:b.year,county:b.county,district:scope?.district||b.district||null,contestId:scope?.contestId||b.contestId,pollingDate:scope?.pollingDate||b.pollingDate,electorate:scope?.electorate||null,townId:v?.townId||null,villageId:v?.id||null,level:"village",field,auditStatus:status,priority:status==="conflict"?"P0":status==="error"?"P0":"P2",research:ledger[taskId]||null,acceptance:"取得当届同票种、同选区原件及证据；按统一规范第5节审核、入库及逐级对账；未知不补零，不分摊。"});
 };
 const records=buckets.map(b=>{
  const scopes=registry.scopes.filter(s=>s.nature===nature&&s.bucketId===b.id);
  // The higher-level matrix contains cycle labels, not a verified village or ballot census.
  // Only an independently evidenced exhaustive scope manifest can close discovery.
  const manifest=(registry.catalogs||[]).find(c=>c.bucketId===b.id&&c.nature===nature);
  const ids=scopes.map(s=>s.id).sort();
  const manifestOk=!!(manifest?.complete===true&&located(manifest.evidence)&&Array.isArray(manifest.scopeIds)&&manifest.scopeIds.length>0&&JSON.stringify([...manifest.scopeIds].sort())===JSON.stringify(ids));
  if(!manifestOk)addTask(b,"actual_polling_date_ballot_scope",b.scopeStatus);
  const details=[];
  for(const s of scopes){
   if(s.office!==b.office||s.year!==b.year||s.county!==b.county||!/^\d{4}-\d{2}-\d{2}$/.test(s.pollingDate||"")||s.pollingDate<config.cutoffInclusive||Number(s.pollingDate.slice(0,4))>b.year||Number(s.pollingDate.slice(0,4))<b.year-1||!b.possibleBallots.includes(s.electorate)||!s.contestId||(nature==="by-election"&&(s.contestId!==b.contestId||s.pollingDate!==b.pollingDate)))throw Error("village scope identity mismatch: "+s.id);
   const detail=validateScope(s,config);
   details.push({id:s.id,pollingDate:s.pollingDate,electorate:s.electorate,contestId:s.contestId,...detail});
   for(const [field,status] of Object.entries(detail.dimensions))if(!["complete","na"].includes(status)){
    const specific=detail.gaps.filter(g=>g.field===field);
    if(specific.length)for(const g of specific)addTask(b,field,status==="conflict"?"conflict":g.status,s,g.village);
    else addTask(b,field,status,s);
   }
  }
  if(!scopes.length)for(const field of dimensions)addTask(b,field,b.scopeStatus);
  const states=Object.fromEntries(dimensions.map(f=>[f,details.some(d=>d.dimensions[f]==="conflict")?"conflict":details.some(d=>d.dimensions[f]==="error")?"error":!manifestOk||!details.length?b.scopeStatus:details.every(d=>["complete","na"].includes(d.dimensions[f]))?(details.every(d=>d.dimensions[f]==="na")?"na":"complete"):"partial"]));
  return {...b,scopeStatus:manifestOk?"complete":b.scopeStatus,expectedVillages:null,dimensions:states,scopes:details};
 });
 const taskIds=new Set(tasks.map(t=>t.taskId));if(taskIds.size!==tasks.length)throw Error("duplicate village task ID");
 tasks.sort((a,b)=>b.year-a.year||a.priority.localeCompare(b.priority)||a.taskId.localeCompare(b.taskId));
 return {schemaVersion:1,nature,revision:nature==="regular"?matrix.revision:null,sourceUpdated:nature==="by-election"?by.updated:null,catalogUniverse:"unknown",expectedVillages:null,scopeCount:records.length,taskCount:tasks.length,records,tasks,inactiveLedger:Object.entries(ledger).filter(([id])=>{if(taskIds.has(id)||!id.startsWith("village:"))return false;try{const bucket=JSON.parse(id.slice(8))[0];return nature==="by-election"?bucket.startsWith("by:"):JSON.parse(bucket)[0]==="regular"}catch{return false}}).map(([taskId,research])=>({taskId,research,state:"not_in_current_audit_needs_acceptance"})),limitations:["县市届次是发现范围，不是已核实实际场次；村里分母未知，不计算百分比。","登记接口之外原始研究档不自动入库；本报告不改原有层级核心状态。","合并统计单元不得计作独立村里结果；现行图资不等于历史地图。"]};
}

function located(e){return !!(e&&typeof e.url==="string"&&e.url.trim()&&typeof e.locator==="string"&&e.locator.trim())}

function exactSet(a,b){return Array.isArray(a)&&a.length===new Set(a).size&&JSON.stringify([...a].sort())===JSON.stringify([...b].sort())}

function validCounts(x,ids,fields){
 if(!x||!x.votes||!exactSet(Object.keys(x.votes),ids))return false;
 const ints=[...fields.map(k=>x[k]),...Object.values(x.votes)];
 return ints.every(v=>Number.isSafeInteger(v)&&v>=0)&&x.registered_voters>=x.ballots_cast&&x.ballots_cast===x.valid_votes+x.invalid_votes&&Object.values(x.votes).reduce((a,b)=>a+b,0)===x.valid_votes;
}

function equalCounts(a,b,ids,fields){return fields.every(k=>a[k]===b[k])&&ids.every(k=>a.votes[k]===b.votes[k])}

function sumCounts(list,ids,fields){return Object.assign(Object.fromEntries(fields.map(k=>[k,list.reduce((n,x)=>n+x[k],0)])),{votes:Object.fromEntries(ids.map(id=>[id,list.reduce((n,x)=>n+x.votes[id],0)]))})}

function validateScope(s,config){
 const dims=Object.fromEntries(config.villageGeography.dimensions.map(k=>[k,"unknown"])),gaps=[];
 const ids=s.optionIds||[],fields=config.villageGeography.statisticsFields;
 const roster=s.villages||[],vmap=new Map(roster.map(v=>[v.id,v])),units=s.units||[],used=new Set(),unitIds=new Set(),precinctIds=new Set(),accepted=[];
 if(vmap.size!==roster.length||roster.some(v=>!v.id||!v.townId)||new Set(ids).size!==ids.length)throw Error("duplicate or incomplete village/option identity: "+s.id);
 const rosterOk=s.rosterComplete===true&&located(s.rosterEvidence)&&roster.length>0;
 if(rosterOk)dims.village_roster="complete";
 let conflict=false,mappingConflict=false,precinctUsed=false;
 for(const u of units){
  const members=u.villageIds||[],method=u.method;
  if(!u.id||unitIds.has(u.id)||!members.length||new Set(members).size!==members.length||members.some(id=>!vmap.has(id)||used.has(id))) {conflict=true;continue}
  unitIds.add(u.id);for(const id of members)used.add(id);
  if(!config.villageGeography.mappingMethods.includes(method)||(method==="direct_village"&&members.length!==1)||(method==="verified_precinct_aggregation"&&members.length!==1)||(method==="combined_reporting_unit"&&members.length<2)){conflict=true;continue}
  if(!located(u.evidence)||!u.review?.reviewer||!u.review?.date||!u.review?.reason||!ids.length||!located(s.optionEvidence))continue;
  if(fields.some(k=>u[k]==null)||ids.some(id=>u.votes?.[id]==null))continue;
  if(!validCounts(u,ids,fields)){conflict=true;continue}
  const reviewed=[...fields.map(k=>[k,u[k]]),...ids.map(id=>["votes:"+id,u.votes[id]])].map(([k,value])=>auditSourceReview(u.sourceReviews?.[k],value));
  if(reviewed.some(x=>x.status==="conflict")){conflict=true;continue}
  if(reviewed.some(x=>x.status!=="verified"))continue;
  const precincts=u.precincts||[];
  if(method==="verified_precinct_aggregation"||precincts.length){
   precinctUsed=true;
   if(!precincts.length||!located(u.mappingEvidence)||precincts.some(p=>!p.id||precinctIds.has(p.id)||!located(p.evidence)||!located(p.mappingEvidence)||!Array.isArray(p.villageIds)||!p.villageIds.length||new Set(p.villageIds).size!==p.villageIds.length||p.villageIds.some(id=>!members.includes(id))||!validCounts(p,ids,fields))||new Set(precincts.map(p=>p.id)).size!==precincts.length||!exactSet([...new Set(precincts.flatMap(p=>p.villageIds))],members)||!equalCounts(u,sumCounts(precincts,ids,fields),ids,fields)){mappingConflict=true;continue}
   for(const p of precincts)precinctIds.add(p.id);
  }else if(method==="direct_village"&&u.mappingEvidence){/* direct source needs no precinct inference */}
  accepted.push(u);
 }
 const acceptedSingle=new Set(accepted.filter(u=>u.villageIds.length===1).map(u=>u.villageIds[0]));
 const knownMembers=new Set(accepted.flatMap(u=>u.villageIds));
 for(const v of roster){
  if(!acceptedSingle.has(v.id))for(const field of ["village_votes","village_statistics"])gaps.push({field,status:knownMembers.has(v.id)?"unknown":"partial",village:v});
  const geoOk=located(v.historyEvidence)&&typeof v.validFrom==="string"&&v.validFrom<=s.pollingDate&&(!v.validTo||v.validTo>s.pollingDate)&&located(v.contestEvidence);
  if(!geoOk)gaps.push({field:"historical_geography",status:"unknown",village:v});
  // Metadata alone is not proof that the geometry asset is present or spatially correct.
  const g=v.geometry;
  if(!(geoOk&&g?.historical===true&&g.asset&&!/^assets\/map-villages-current(?:-|\.)/.test(g.asset)&&located(g.evidence)&&g.asset&&g.version&&g.validFrom<=s.pollingDate&&(!g.validTo||g.validTo>s.pollingDate)&&g.validation?.status==="passed"&&located(g.validation.evidence)))gaps.push({field:"village_boundary",status:"unknown",village:v});
  if(!(v.comparability?.status==="verified"&&located(v.comparability.evidence)))gaps.push({field:"cross_year_comparability",status:"unknown",village:v});
 }
 for(const field of ["village_votes","village_statistics"])dims[field]=conflict||mappingConflict?"conflict":rosterOk&&acceptedSingle.size===roster.length?"complete":accepted.length?"partial":"unknown";
 for(const field of ["historical_geography","village_boundary","cross_year_comparability"])dims[field]=rosterOk&&!gaps.some(g=>g.field===field)?"complete":roster.length?"partial":"unknown";
 dims.precinct_mapping=mappingConflict?"conflict":rosterOk&&knownMembers.size===roster.length?precinctUsed?"complete":"na":precinctUsed?"partial":"unknown";
 // Independent controls are required for every town, plus county/contest/all intersections.
 // A combined unit spanning towns remains stored but cannot supply individual town totals.
 const parents=s.parents||[],allCovered=rosterOk&&knownMembers.size===roster.length&&!conflict&&!mappingConflict;
 if(allCovered){
  const towns=[...new Set(roster.map(v=>v.townId))],required=[...towns.map(id=>({level:"town",id})),{level:"county_contest_intersection",id:s.county}];
  let incomplete=false,mismatch=false;
  for(const p of required){
   const matches=parents.filter(x=>x.level===p.level&&x.id===p.id);
   if(matches.length>1){mismatch=true;continue}
   const control=matches[0];
   const rows=p.level==="town"?accepted.filter(u=>u.villageIds.every(id=>vmap.get(id).townId===p.id)):accepted;
   if(p.level==="town"&&accepted.some(u=>u.villageIds.some(id=>vmap.get(id).townId===p.id)&&!u.villageIds.every(id=>vmap.get(id).townId===p.id))){incomplete=true;continue}
   if(!control||!located(control.evidence)||control.scopeId!==s.id||!validCounts(control,ids,fields)){incomplete=true;continue}
   if(!equalCounts(control,sumCounts(rows,ids,fields),ids,fields))mismatch=true;
  }
  // County/contest intersections do not establish global totals across separate scopes.
  dims.reconciliation=mismatch?"conflict":incomplete?"partial":s.fullContestAndAllScope===true&&located(s.fullScopeEvidence)&&parents.some(p=>p.level==="all"&&p.id===s.electorate&&p.scopeId===s.id&&located(p.evidence)&&validCounts(p,ids,fields)&&equalCounts(p,sumCounts(accepted,ids,fields),ids,fields))?"complete":"partial";
 }else if(conflict||mappingConflict)dims.reconciliation="conflict";
 return {expectedVillages:rosterOk?roster.length:null,acceptedSingleVillages:acceptedSingle.size,acceptedCombinedUnits:accepted.filter(u=>u.villageIds.length>1).length,dimensions:dims,gaps};
}
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
function auditVillage(nature,input){
 const config=read('config/election-data-requirements.json');
 const registry=read(config.villageGeography.registry),ledger=read('sources/village-research-ledger.json').tasks;
 const result=scopeAudit(nature==='regular'?input:null,nature==='by-election'?input:null,config,registry,ledger,nature);
 const {tasks,inactiveLedger,...audit}=result;
 const map=read("assets/map-villages-current.json");
 audit.currentCanvasReference={date:map.date,count:map.count,countyCount:map.countyCount,townCount:map.townCount,source:map.source,sha256:map.sha256,historicalDenominator:false};
 const samples=nature==="regular"?["assets/history-2022.json","assets/history-2026.json","assets/history-president-2024.json","assets/history-legislative-2024.json"]:[];
 audit.runtimeAssetSamples=samples.map(asset=>{const d=read(asset);if(!Array.isArray(d.rows))throw Error("unreadable runtime rows: "+asset);return {asset,year:d.year,totalRows:d.rows.length,villageRows:d.rows.filter(r=>r.level==="village").length,levels:[...new Set(d.rows.map(r=>r.level))]}});
 return {villageAudit:audit,villageTasks:{schemaVersion:1,nature,revision:audit.revision,sourceUpdated:audit.sourceUpdated,taskCount:tasks.length,records:tasks,inactiveLedger}};
}
function writeVillageReports(nature,sections){
 const {villageAudit:a,villageTasks:t}=sections;
 if(a.nature!==nature||t.nature!==nature)throw Error('village report nature mismatch');
 const prefix='reports/village-'+nature;
 fs.writeFileSync(path.join(root,prefix+'-audit.json'),JSON.stringify(a,null,2)+'\n');
 const columns=['taskId','nature','office','year','pollingDate','electorate','county','district','contestId','townId','villageId','field','auditStatus','priority','research','acceptance'];
 const q=v=>'"'+String(typeof v==='object'&&v!==null?JSON.stringify(v):v??'').replaceAll('"','""')+'"';
 fs.writeFileSync(path.join(root,prefix+'-tasks.csv'),'\ufeff'+columns.map(q).join(',')+'\n'+t.records.map(r=>columns.map(k=>q(r[k])).join(',')).join('\n')+'\n');
 console.log('VILLAGE_AUDIT '+JSON.stringify({nature,revision:a.revision,scopeCount:a.scopeCount,taskCount:t.taskCount,expectedVillages:a.expectedVillages,runtimeAssetSamples:a.runtimeAssetSamples}));
}
module.exports={auditVillage,writeVillageReports,scopeAudit,validateScope,applicable};
