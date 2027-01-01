'use strict';
const config=require('../config/election-data-requirements.json');
const C=require('../history-coverage.js');
const expandedOffices=Object.keys(config.expandedRegularYears);
const labels=[
 [/当届原始选区边界|历史.*边界/,'historical_boundary'],
 [/分乡镇|乡镇.*得票|乡镇投票数据|少数民族分地区票表/,'town_returns'],
 [/投票概况|投票统计/,'turnout'],
 [/完整票表|已存选区票表/,'candidate_results'],
 [/现任/,'incumbent_at_election'],[/性别/,'gender'],[/推荐/,'party'],
 [/号次/,'ballot_number'],[/当选人姓名|当选标记/,'elected'],[/提名名录|提名记录/,'nomination_rank']
];
function scanExpansionCoverage(result){
 const issues=[],coverage=[],{office,year}=result;
 if(!config.expandedRegularYears[office]?.includes(year)||!result.all||!Array.isArray(result.counties))throw Error('扩展选举规范范围错误');
 const source='config/election-data-requirements.json';
 for(const [all,e] of [[true,result.all],...result.counties.map(e=>[false,e])]){
  const seen=new Set();
  const push=(field,status,note,id=['source_verification','independent_roster'].includes(field)?'':field)=>{if(seen.has(field))return;seen.add(field);issues.push({year,office,electorate:'',level:all?'national':'county',county:all?'全部地区':e.county,district:'',id,name:'',status,fields:field,source:field==='source_conflict'&&e.sourceConflictReference?e.sourceConflictReference:e.verificationReports?.[0]||source,note});};
  if(['na','error'].includes(e.status))continue;
  for(const m of e.metrics||[]){
   if(all&&!m.auditField&&!/少数民族|不分区|侨选|名单|提名|全省|全域/.test(m.label))continue;
   if(all&&/^reserved_seats_regional$/.test(m.auditField||''))continue; // county tasks already represent each regional contest
   if(!m.auditField&&m.total===null&&!/分乡镇|乡镇投票数据|分地区票表/.test(m.label))continue; // unknown denominator is not a numerical gap
   if(m.total!==null&&m.complete>=m.total)continue;
   const field=m.auditField||labels.find(([re])=>re.test(m.label))?.[1];
   if(!field)continue;
   push(field,m.auditState||'unverified',m.label+'：'+m.complete+' / '+(m.total??'待确认分母')+'；专项统计及来源核查，不等同缺失候选人数。');
  }
  if(e.status==='conflict'||e.verificationStatus==='conflict')push('source_conflict','conflict',[e.sourceConflictNote,...(e.coverageNotes||[])].filter(Boolean).join('；'));
  // A pending boundary does not invalidate a complete, independent source replay.
  const summary=e.verificationSummary,dims=e.evidenceDimensions;
  const boundaryOnly=e.status==='core'&&e.verificationStatus==='partial'&&
   dims?.source===true&&dims.roster===true&&dims.geography===true&&dims.boundary===false&&
   Number.isSafeInteger(summary?.total)&&summary.total>0&&summary.total===e.verifiedFieldCount&&
   summary.passed===summary.total&&summary.conflicts===0&&summary.unread===0;
  if(e.verificationStatus!=='verified'&&!boundaryOnly)push('source_verification','unverified','依当届原件独立核实；已收录、暂存和已核实分别记录。');
  if(all)push('historical_boundary','unverified','适用的历史测绘边界待独立核查；非地域名单不绘制边界。');
 }
 // Do not mix list groups with individual candidates or repeat county totals.
 coverage.push({year,office,electorate:'specialized_coverage',contests:null,candidateRecords:null,source,geographyGroups:{countyEntries:result.counties.length,scope:'see matrix; mixed list and direct records are not a common denominator'}});
 return {issues,coverage};
}
module.exports={expandedOffices,loadExpansionCoverage:C.loadExpansionCoverage,scanExpansionCoverage,config};
