'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),root=path.resolve(__dirname,'..');
const {scan,scanRoster,scanCouncilTownCoverage,scanCouncilTownProfiles,extra,scanVerification,render}=require('./audit_data_completeness_core.cjs');
const L=require('../history-local.js'),P=require('../history-presidential.js'),G=require('../history-legislative.js'),T=require('../history-legislative-turnout.js'),party=require('../history-legislative-party.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const read=p=>fs.readFile(path.join(root,p),'utf8'),json=async p=>JSON.parse(await read(p)),fetcher=async p=>({ok:true,json:()=>json(p.split('?')[0])});
(async()=>{const reports=[],run=async(y,kind,source,f)=>{try{reports.push(await f())}catch(e){reports.push({issues:[{year:y,office:kind,level:'file',status:'unscanned',fields:'read_or_runtime',source,note:String(e)}],coverage:[],errors:[y+' '+kind+': '+e]})}};
for(const y of [1993,1994,1997,1998,2001,2002,2005,2006,2009,2010,2014,2018,2022]){const source=y===2022?'assets/history-2022.json':'assets/history-local-'+y+'.json';await run(y,'local',source,async()=>{let s=y===2022?L.reconcile2022Council(await json(source),await json('assets/history-council-districts-2022.json'),norm):await L.load(y,fetcher);if(y===1994){const m=await L.loadCycle(y,'council',fetcher),eid='1994-council-counties',ds=m.contests.filter(d=>d.election_id===eid),ids=new Set(ds.map(d=>d.contest_id));s={...s,elections:[...s.elections,...m.elections.filter(e=>e.election_id===eid)],contests:[...s.contests,...ds],candidacies:[...s.candidacies,...m.candidacies.filter(c=>ids.has(c.contest_id))]}}return scan(s,y,'local',source,{norm})})}
for(const y of [1994,1998,2002,2005,2006,2009,2010,2014,2018,2022]){
 const source=y===1994?'1994 independent council town archives':'assets/history-council-town-'+y+'.json + validated turnout supplements';
 await run(y,'council',source,async()=>{
  const m=y===1994?await L.loadCycle(y,'council',fetcher):y===2022?L.reconcile2022Council(await json('assets/history-2022.json'),await json('assets/history-council-districts-2022.json'),norm):await L.load(y,fetcher);
  const by=await L.loadCouncilTownArchive(m,fetcher);
  const votes=scanCouncilTownCoverage(m,by,source),profiles=scanCouncilTownProfiles(m,by,source);
  return {issues:[...votes.issues,...profiles.issues],coverage:[...votes.coverage,...profiles.coverage]};
 });
}
for(const y of [1996,2000,2004,2008,2012,2016,2020,2024]){const source='assets/history-president-'+y+'.json';await run(y,'president',source,async()=>scan(await P.load(y,fetcher),y,'president',source,{norm}))}
for(const y of [1992,1995,1998,2001,2004,2008,2012,2016,2020,2024]){const source='assets/history-legislative-'+y+'.json';await run(y,'legislative',source,async()=>{const s=await G.load(y,fetcher);await T.load(y,fetcher);return scan(s,y,'legislative',source,{turnout:T,districtNumber:G.districtNumber,party})})}
const availability=await json('assets/history-2026-availability.json');
const rosterText=await read('assets/election-2026.js');
const roster=JSON.parse(rosterText.slice(rosterText.indexOf('=')+1,rosterText.lastIndexOf(';')));
let published2026=null;
await run(2026,'roster','assets/election-2026.js',async()=>{const r=scanRoster(roster,'assets/election-2026.js');if(availability.status==='published')r.coverage=[];return r});
if(availability.status==='published')await run(2026,'local','assets/history-2026.json',async()=>{
 const Core=require('../history-core.js'),{webcrypto}=require('node:crypto');
 const bytes=await fs.readFile(path.join(root,availability.file));
 published2026=await Core.decodeOfficial2026(bytes,availability,roster,webcrypto);
 const r=scan(published2026,2026,'local',availability.file,{norm});
 const townSource='2026 reconciled official council town profiles (local commission tables and CEC election-overview tables)';
 const verifiedProfiles=await L.loadCouncilTownArchive(published2026,fetcher);
 const p=scanCouncilTownProfiles(published2026,verifiedProfiles,townSource);
 r.issues.push(...p.issues);r.coverage.push(...p.coverage);
 const townRows=published2026.rows.filter(x=>x.type==='council'&&x.level==='town');
 const byContest=new Map();
 for(const c of published2026.candidacies){if(!byContest.has(c.contest_id))byContest.set(c.contest_id,[]);byContest.get(c.contest_id).push(c)}
 for(const d of published2026.contests.filter(x=>x.election_id==='2026-council')){
  const members=byContest.get(d.contest_id)||[],ids=new Set(members.map(c=>c.candidate_id||c.candidacy_id)),rows=townRows.filter(x=>ids.has(x.candidateId));
  const a={...published2026,contests:[d]},by=rows.length?{[d.contest_id]:{rows}}:{};
  const v=scanCouncilTownCoverage(a,by,availability.file);
  r.issues.push(...v.issues);
 }
 return r;
});
reports.push(extra(await json('sources/history-1994-township.json'),await json('sources/history-1994-kinmen-partial.json'),availability,await json('reports/1994-township-backfill-queue.json')));
const C=require('../history-coverage.js');
const Expansion=require('./audit_data_completeness_expansion.cjs');
const By=require('../history-by-election-core.js');
let byElection=null,byElectionError=null;
try{byElection=By.completeness(By.activeManifest(await json('assets/history-by-elections.json')))}catch(e){byElectionError=String(e);console.warn('Independent by-election audit unavailable: '+byElectionError)}
const Geo=require('./audit_data_completeness_geography.cjs'),geoParts=[];
const geoEvidence=await json('reports/historical-electorate-source-reconciliation-20261201.json');
const evidence=await json('reports/coverage-evidence-v2.json');
const matrix={schemaVersion:3,revision:require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),offices:{},evidence:'reports/coverage-evidence-v2.json'};
for(const office of ['mayor','council','township','president','legislative',...Expansion.expandedOffices]){
 const years=require('../history-election-catalog.js').coverageYears(office,!!published2026),results=[],baselineAll=[];
 for(const year of years){try{
  if(Expansion.expandedOffices.includes(office)){
   const r=await Expansion.loadExpansionCoverage(office,year,norm,fetcher);
   reports.push(Expansion.scanExpansionCoverage(r));baselineAll.push({year,...r.all});results.push(r);continue;
  }
  if(office==='legislative'&&year===1989){
   const r=await C.loadLegislative1989Coverage(norm,fetcher),source='sources/history-expansion/legislative-1989-secondary-staging.json';
   const issues=[...r.counties,r.all].flatMap(c=>c.metrics.filter(m=>m.total===null||m.complete<m.total).map(m=>({year,office,level:c===r.all?'national':'county',county:c.county,electorate:'',district:'',id:m.label,name:'',status:m.group==='core'?'conflict':'unverified',fields:m.auditField||(m.label.includes('现任')?'incumbent_at_election':m.label.includes('性别')?'gender':m.label.includes('推荐')?'party':m.label.includes('乡镇')?'town_returns':m.label.includes('当选')?'elected':m.group==='core'?'source_conflict':m.group==='statistics'?'turnout':'independent_roster'),source,note:m.label+'：'+m.complete+' / '+(m.total??'待核')})));
   reports.push({issues,coverage:[{year,office,electorate:'secondary_staging',contests:r.all.contests,candidateRecords:r.all.candidates,source}]});baselineAll.push({year,...r.all});results.push(r);continue;
  }
  if(C.isEarlyLocalCycle(office,year)){
   const r=await C.loadEarlyLocalCoverage(office,year,norm,fetcher);
   const issues=r.counties.flatMap(c=>(c.earlyAuditGaps||[]).map(g=>({year,office,electorate:'',level:'county',county:c.county,district:g.district||'',id:g.id||g.field,name:g.name||'',status:g.status||'unverified',fields:g.field,source:g.source,note:g.note})));
   reports.push({issues,coverage:[]});baselineAll.push({year,...r.all});results.push(r);continue;
  }
  const snapshot=office==='president'?await P.load(year,fetcher):office==='legislative'?await G.load(year,fetcher):year===2026?published2026:year===2022?L.reconcile2022Council(await json('assets/history-2022.json'),await json('assets/history-council-districts-2022.json'),norm):await L.loadCycle(year,office,fetcher);
  const turnout=office==='legislative'?await T.load(year,fetcher):null;
  const options=await C.prepareOptions(snapshot,office,{turnout,evidence,local:L,party,fetcher});
  const result=C.analyze(snapshot,office,norm,options);
  baselineAll.push({year,...(result.all.composedCountyRoster?C.analyze(snapshot,office,norm,{...options,disableCountyRosterUnion:true}).all:result.all)});
  geoParts.push(Geo.collect(snapshot,office,{turnout,norm,explicitTownScope:C.explicitTownScope,councilTown:options.councilTown,source:office==='legislative'?'assets/history-legislative-turnout-'+year+'.json':'effective historical '+office+' '+year+' snapshot'}));
  reports.push(scanVerification(result,year,office,'reports/coverage-evidence-v2.json'));
  results.push(result);
 }catch(e){baselineAll.push({year,status:'error'});results.push({error:String(e),year});reports.push({issues:[{year,office,level:'file',status:'unscanned',fields:'coverage_runtime',source:'reports/coverage-evidence-v2.json',note:String(e)}],coverage:[],errors:[year+' '+office+' coverage: '+e]})}}
 const names=C.countyRows(results),counts={},dataCounts={},verificationCounts={};
 const rows=names.map(county=>({county,years:years.map((year,i)=>{const cell=C.matrixEntry(results[i],county,year,office);counts[cell.status]=(counts[cell.status]||0)+1;const ds=cell.dataStatus||cell.status,vs=cell.verificationStatus||(['na','error'].includes(cell.status)?cell.status:'unverified');dataCounts[ds]=(dataCounts[ds]||0)+1;verificationCounts[vs]=(verificationCounts[vs]||0)+1;return{year,status:cell.status,regionView:cell.regionView,countyVoteView:cell.countyVoteView,reason:cell.reason||'',rosterVerified:cell.rosterVerified??null,sourceState:cell.sourceState||null,dataStatus:cell.dataStatus||cell.status,verificationStatus:cell.verificationStatus||null,evidenceDimensions:cell.evidenceDimensions||null,verificationSummary:cell.verificationSummary||null,rosterDifferences:cell.rosterDifferences||null,geographyGaps:cell.geographyGaps||[],metrics:cell.metrics||[],notes:cell.coverageNotes||[],verifiedFieldCount:cell.verifiedFieldCount||0,verificationChecks:cell.verificationChecks||[]}})}));
 matrix.offices[office]={years,counts,dataCounts,verificationCounts,rows,baselineAll,all:results.map((r,i)=>({year:years[i],...(r.all||{status:'error'})})),errors:results.filter(r=>r.error)};
}
await fs.mkdir(path.join(root,'reports'),{recursive:true});
const geo=Geo.summarize(geoParts,geoEvidence);reports.push(geo);
matrix.geographicCorrespondence={...geo.summary,evidence:'reports/historical-electorate-source-reconciliation-20261201.json',issues:geo.issues};
const revision=require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),out=render(reports,revision),result=JSON.parse(out.json);
// Apply the same geographic evidence rules used by the live dialog before
// counting/exporting statuses. Previously the JSON matrix retained old badges.
for(const [office,table] of Object.entries(matrix.offices)){
 for(let i=0;i<table.years.length;i++){
  const checked=C.applyGeographicReport({all:table.all[i],counties:table.rows.map(row=>({...row.years[i],county:row.county}))},table.years[i],office,result);
  table.all[i]=checked.all;
  table.baselineAll[i]=C.applyGeographicReport({all:table.baselineAll[i],counties:[]},table.years[i],office,result).all;
  checked.counties.forEach(({county,...cell},j)=>{table.rows[j].years[i]=cell});
 }
 table.counts={};table.dataCounts={};table.verificationCounts={};
 for(const row of table.rows)for(const cell of row.years){
  for(const [counts,status] of [[table.counts,cell.status],[table.dataCounts,cell.dataStatus||cell.status],[table.verificationCounts,cell.verificationStatus||(['na','error'].includes(cell.status)?cell.status:'unverified')]])counts[status]=(counts[status]||0)+1;
 }
}
// Keep the aggregate row audit separate from the county denominator.
const aggregateRows=[],aggregateBefore={},aggregateAfter={};
const good=s=>['core','recorded','na'].includes(s);
for(const [office,table] of Object.entries(matrix.offices))for(let i=0;i<table.years.length;i++){
 const c=table.all[i],prev=table.baselineAll[i],year=table.years[i];
 aggregateBefore[prev.status]=(aggregateBefore[prev.status]||0)+1;aggregateAfter[c.status]=(aggregateAfter[c.status]||0)+1;
 aggregateRows.push({office,year,scope:'所有县市',before:prev.status,status:c.status,conflictScope:c.conflictScope||null,conflictBreakdown:c.conflictBreakdown||null,rosterVerified:c.rosterVerified,composedCountyRoster:!!c.composedCountyRoster,source:c.sourceReference||null,conflictNote:c.sourceConflictNote||'',coverageGaps:(c.metrics||[]).filter(x=>x.group==='coverage'&&(!Number.isInteger(x.total)||x.complete<x.total)),coreGaps:(c.metrics||[]).filter(x=>x.group==='core'&&x.complete<x.total),otherGaps:(c.metrics||[]).filter(x=>x.group!=='core'&&x.group!=='coverage'&&x.complete<x.total),conflicts:(c.verificationChecks||[]).filter(x=>!x.passed&&x.actual!=null).map(x=>({county:x.county,kind:x.kind,expected:Array.isArray(x.expected)?x.expected.length+' records':x.expected,actual:Array.isArray(x.actual)?x.actual.length+' records':x.actual,source:x.source})),geographicConflicts:(c.geographicCorrespondence?.findings||[]).filter(x=>x.status==='conflict'),countyBlockers:table.rows.filter(r=>!good(r.years[i].status)).map(r=>({county:r.county,status:r.years[i].status}))});
}
for(const table of Object.values(matrix.offices))delete table.baselineAll;
const conflictScopeCounts={core:0,ancillary:0,unclassified:0};for(const r of aggregateRows)if(r.status==='conflict')conflictScopeCounts[r.conflictScope||'unclassified']++;
const agg={schemaVersion:1,revision:matrix.revision,scope:'所有县市',before:aggregateBefore,after:aggregateAfter,conflictScopeCounts,rows:aggregateRows};
await fs.writeFile(path.join(root,'reports/core-aggregate-completeness-20261202.json'),JSON.stringify(agg,null,2)+'\n');
console.log('AGGREGATE_COVERAGE '+JSON.stringify({before:aggregateBefore,after:aggregateAfter,remaining:aggregateRows.filter(r=>!good(r.status)).map(r=>({office:r.office,year:r.year,status:r.status,rosterVerified:r.rosterVerified,coreGaps:r.coreGaps.map(x=>[x.key,x.complete,x.total]),countyBlockers:r.countyBlockers.length,conflictNote:r.conflictNote}))}));
// Full external record arrays live once in the evidence file. The generated
// matrix records outcomes and differences rather than copying each roster four
// times (expected/actual, county/all areas).
for(const table of Object.values(matrix.offices))for(const cell of [...table.all,...table.rows.flatMap(row=>row.years)]){
 cell.verificationChecks=(cell.verificationChecks||[]).map(c=>{
  if(c.kind==='council_district_notice'&&Array.isArray(c.expected)){
   const actual=Array.isArray(c.actual)?new Map(c.actual.map(r=>[r[0],r])):null;
   const expected=new Map(c.expected.map(r=>[r[0],r]));
   const short={...c,expected:c.expected.length+' 个选区',actual:actual?actual.size+' 个选区':c.actual};
   if(!c.passed&&actual)short.recordDifferences=[...new Set([...expected.keys(),...actual.keys()])].filter(id=>JSON.stringify(expected.get(id))!==JSON.stringify(actual.get(id))).map(id=>({expected:expected.get(id)||null,actual:actual.get(id)||null}));
   return short;
  }
  if(c.kind!=='candidate_records'||!Array.isArray(c.expected))return c;
  const short={...c,expectedRecords:c.expected.length,actualRecords:Array.isArray(c.actual)?c.actual.length:null,expected:c.expected.length+' 条逐人记录',actual:Array.isArray(c.actual)?c.actual.length+' 条逐人记录':null};
  if(!c.passed&&Array.isArray(c.actual)){const actual=new Map(c.actual.map(row=>[row[0],row]));short.recordDifferences=c.expected.filter(row=>JSON.stringify(row)!==JSON.stringify(actual.get(row[0]))).map(row=>({expected:row,actual:actual.get(row[0])||null}));short.extraRecords=c.actual.filter(row=>!c.expected.some(e=>e[0]===row[0]));}
  return short;
 });
}
if(byElection){
matrix.byElection=byElection;
result.byElection={report:'reports/by-election-completeness.json',catalog:byElection.catalog,total:byElection.total,offices:byElection.offices,taskCount:byElection.tasks.length};
out.json=JSON.stringify(result,null,2)+'\n';
out.md+='\n## 补选完整度（独立评价）\n\n'+
 '已确认 '+byElection.total.known+' 场，候选人票表 '+byElection.total.tickets.checked+' / '+byElection.total.tickets.expected+
 '，投票概况 '+byElection.total.turnout.checked+' / '+byElection.total.turnout.expected+
 '，已核验分乡镇明细 '+byElection.total.town.checked+' / '+byElection.total.town.expected+' 个适用场次。适用场次不含本级即乡镇的乡镇市区长补选。完整历史目录的应有总量仍未知，不据缺项认定未举行。\n\n'+
 '逐场核验与待补优先级见 [补选完整度报告](by-election-completeness.json)。\n';
}else{
 result.byElection={report:'reports/by-election-completeness.json',status:'unavailable',error:byElectionError};
 out.json=JSON.stringify(result,null,2)+'\n';
 out.md+='\n## 补选完整度（独立评价）\n\n本次补选读取失败，不计入定期选举缺口；请运行独立补选审计。\n';
}
// Specialized cross-county provincial contests remain outside the four-office manifest denominator.
const provincialSpecialized=C.provincialByElectionAudit(await json('sources/history-expansion/provincial-council-yilan-1989-1998-official.json'),await json('sources/history-expansion/research/1994-1996-provincial-direct-and-by-election/by-election-staging.json'));
result.byElection.specializedProvincial= {report:'reports/provincial-council-by-election-completeness.json',known:provincialSpecialized.known,catalogExpected:null,taskCount:provincialSpecialized.tasks.length};
if(matrix.byElection)matrix.byElection.specializedProvincial=result.byElection.specializedProvincial;
out.json=JSON.stringify(result,null,2)+'\n';out.md+='\n另列台湾省议员已发现补选 '+provincialSpecialized.known+' 场，完整历史目录总量未知。专项待办见 [台湾省议员补选完整度](provincial-council-by-election-completeness.json)。\n';
await fs.writeFile(path.join(root,'reports/provincial-council-by-election-completeness.json'),JSON.stringify(provincialSpecialized,null,2)+'\n');
// The standalone by-election generator owns its report and task queue.
await fs.writeFile(path.join(root,'reports/data-completeness.matrix.json'),JSON.stringify(matrix,null,2)+'\n');
 // Keep the county-level outstanding list on the same audited revision.
 const remaining=[];
 for(const [office,table] of Object.entries(matrix.offices))for(const row of table.rows)for(const cell of row.years){
  if(['core','recorded','na'].includes(cell.status))continue;
  remaining.push({office,county:row.county,year:cell.year,status:cell.status,conflictScope:cell.conflictScope||null,coreGaps:(cell.metrics||[]).filter(x=>x.group==='core'&&x.complete<x.total).map(x=>[x.key||null,x.complete,x.total]),rosterVerified:cell.rosterVerified??null});
 }
 await fs.writeFile(path.join(root,'reports/core-completeness-remaining-20261202.json'),JSON.stringify({revision:matrix.revision,remaining},null,2)+'\n');
console.log('Administrative coverage matrix: '+JSON.stringify(Object.fromEntries(Object.entries(matrix.offices).map(([k,v])=>[k,v.counts]))));
await fs.mkdir(path.join(root,'reports'),{recursive:true});for(const [ext,data] of Object.entries(out))await fs.writeFile(path.join(root,'reports/data-completeness.'+ext),data);
console.log(JSON.stringify({counts:result.counts,errors:result.errors},null,2));if(result.errors.length)process.exitCode=2;
})().catch(e=>{console.error(e);process.exitCode=1});
