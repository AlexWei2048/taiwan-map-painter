/* Read-only candidate records; staged votes and formally certified results are separate. */
(function(root){
'use strict';
const catalog=typeof module!=='undefined'&&module.exports?require('./history-election-catalog.js'):root.HistoryElectionCatalog;
const valid=v=>Number.isSafeInteger(v)&&v>=0;
const yesno=v=>typeof v==='boolean'?v:null;
const text=v=>String(v??'').trim();
const stagePaths={'legislative|1989':'sources/history-expansion/legislative-1989-secondary-staging.json','provincial-council|1989':'sources/history-expansion/provincial-council-1989-secondary-staging.json'};
function stagedRecords(raw,office,year){
 if(raw?.office!==office||raw.year!==year||!Array.isArray(raw.contests))throw Error('档案类别或年份不符');
 return raw.contests.flatMap(c=>{
  if(!Array.isArray(c.candidates))throw Error('候选人表缺失');
  const total=c.statistics?.valid_votes,ok=valid(total)&&total>0&&c.candidates.every(p=>valid(p.votes))&&c.candidates.reduce((n,p)=>n+p.votes,0)===total;
  return c.candidates.filter(p=>text(p.name)).map(p=>({office,year,routeYear:year,ballot:c.electorate,county:c.county||'',district:c.district||c.county||'',name:p.name,party:p.party_as_listed||'',number:valid(p.number)?p.number:null,votes:valid(p.votes)?p.votes:null,share:ok?p.votes/total*100:null,elected:null,incumbent:null,gender:null,archiveOnly:true,listedParty:true,sourceStatus:'二手表列记录，未作正式裁定'+(ok?'':'；票数合计待核'),reportedElected:yesno(p.elected_as_listed??p.elected)}));
 });
}
function assemblyLists(s){
 if(s.year===2005){
  return (s.lists||[]).flatMap(g=>(g.members||[]).filter(p=>text(p.name)).map(p=>({office:'national-assembly',year:2005,routeYear:2005,ballot:'party',listCandidate:true,county:'',district:'名单当选公告',name:p.name,party:g.name,number:p.nominationRank??null,votes:null,share:null,elected:true,incumbent:null,gender:p.genderMarker||null,archiveOnly:true,sourceStatus:'正式当选公告；最终提名顺序及原件仍需逐项核验'})));
 }
 const evidence=s.listEvidence?.groups||[];
 return (s.listGroups||[]).flatMap(g=>(g.candidates||[]).filter(p=>text(p.name)).map(p=>{
  const proof=evidence.find(e=>e.ballot===g.ballot&&e.party===g.party)?.checks?.find(e=>e.rank===p.rank&&e.stagedName===p.name&&e.nameDirectlyConfirmed===true);
  return {office:'national-assembly',year:1996,routeYear:1996,ballot:'party',listCandidate:true,county:'',district:g.ballot==='overseas'?'侨选代表':'不分区代表',name:p.name,party:g.party,number:p.rank??null,votes:null,share:null,elected:proof?yesno(proof.originalElected):null,incumbent:null,gender:proof?.gender||null,archiveOnly:true,sourceStatus:proof?'当届会议文本明确姓名及当选状态；最终公告待核':'旧制提名名录暂存，正式当选待核'};
 }));
}
function years(office,published2026=false){const base=catalog.mapYears(office,published2026);return Object.hasOwn(stagePaths,office+'|1989')?[1989,...base]:base}
async function snapshot(office,year){
 if(office==='governor')return root.HistoryGovernor.load(year);
 if(office==='provincial-council')return root.HistoryProvincialCouncil.workspaceSnapshot(await root.HistoryProvincialCouncil.load(year),root.simplify||String);
 if(office==='national-assembly')return year===1996?root.HistoryAssembly1996.workspaceSnapshot(await root.HistoryAssembly1996.load(),root.simplify||String):root.HistoryNationalAssembly.workspaceSnapshot(await root.HistoryNationalAssembly.load(year));
 return root.HistoryQuery.snapshot(office,year);
}
async function records(office,year){
 const source=stagePaths[office+'|'+year];if(source){const res=await root.fetch(source,{cache:'no-cache'});if(!res.ok)throw Error('历史档案读取失败');return stagedRecords(await res.json(),office,year)}
 const s=await snapshot(office,year),core=root.HistoryObservationCore;
 let rows=core.candidateRecords(s,office);
 if(office==='governor')rows=rows.map(r=>({...r,county:'',district:'台湾省',sourceStatus:'全省法定选区'}));
 if(office==='provincial-council'||office==='national-assembly')rows=rows.map(r=>({...r,archiveOnly:r.ballot!=='regional',sourceStatus:'已收录结果；独立来源核验见完整度'}));
 if(office==='national-assembly')rows.push(...assemblyLists(s));
 if(office==='legislative')rows.push(...core.listCandidateRecords(root.HistoryLegislativeParty.build(year,s)));
 return rows;
}
const api={years,stagedRecords,assemblyLists,records,offices:catalog.offices};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryCandidateArchive=api;
})(typeof globalThis!=='undefined'?globalThis:this);
