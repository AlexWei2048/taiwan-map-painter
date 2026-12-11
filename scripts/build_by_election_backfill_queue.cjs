'use strict';
const {policyRef}=require('./election_source_review.cjs');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
function buildQueue(report,ledger={}){
 if(report.nature!=='by-election'||!Array.isArray(report.records)||!Array.isArray(report.tasks))throw Error('expected independent by-election audit');
 const contests=new Map(report.records.map(r=>[r.id,r]));
 if(contests.size!==report.records.length||report.total.known!==contests.size)throw Error('duplicate or inconsistent by-election contests');
 const records=[],seen=new Set(),byOffice={},byYear={},byField={},byPriority={};
 for(const t of report.tasks){
  const r=contests.get(t.id);
  if(!r||!t.id.startsWith('by:')||r.office!==t.office||r.date!==t.date||r.county!==t.county||r.district!==t.district)throw Error('invalid by-election task identity');
  const taskId=t.id+'#'+t.field;
  if(seen.has(taskId))throw Error('duplicate by-election task '+taskId);
  seen.add(taskId);
  const field=t.field,missingCount=['number','gender','party','incumbent'].includes(field)?r[field].expected-r[field].checked:null;
  const source=field==='turnout'?r.turnoutSource||t.source:field==='town'?r.townSource||t.source:t.source;
  const acceptance=field==='tickets'?'完整候选人名录、逐人票数与当选结果通过对账；随后重审下游字段':field==='turnout'?'选举人数、投票人数、有效票、无效票与候选人得票核对':field==='town'?'适用乡镇市区候选人得票和投票统计通过对账':field==='primary-source'?'取得独立可靠原件并核实已有结果':'取得当届候选人字段直接证据并重审';
  records.push({taskId,nature:'by-election',contestId:t.id,year:r.year,date:t.date,office:t.office,county:t.county,district:t.district,field,priority:t.priority,missingCount,source:source||null,research:ledger[taskId]||null,acceptance:acceptance+'；三源无固定排序，部分缺失或冲突按证据裁定，均无记录主动外查，证据不足不关闭任务'});
  for(const [obj,k] of [[byOffice,t.office],[byYear,r.year],[byField,field],[byPriority,t.priority]])obj[k]=(obj[k]||0)+1;
 }
 if(records.length!==report.total.pendingTasks)throw Error('by-election task total differs from audit');
 return {schemaVersion:1,nature:'by-election',sourceVerification:policyRef(),source:report.source,sourceUpdated:report.updated,taskCount:records.length,affectedContests:new Set(records.map(t=>t.contestId)).size,byOffice,byYear,byField,byPriority,catalog:report.catalog,total:report.total,offices:report.offices,records,inactiveLedger:Object.entries(ledger).filter(([id])=>!seen.has(id)).map(([taskId,research])=>({taskId,research,state:'not_in_current_audit_needs_acceptance'})),limitations:['仅统计补选；历史完整目录应有总量未知，不得作为100%完整。','任务单位为场次及字段类别，不是缺失人数或缺失字段值；缺完整票表的场次只先排票表任务，其他字段待取得票表后重审。','选举人男女分项与票券管理字段不列任务；村里明细在独立 villageTasks 分区；乡镇市区长本级不重复统计分乡镇明细。','保留原始资料和人工检索记录；任务消失不等于自动验收。','优先级仅供分类，按原件可得性、证据充分性、修复成本与实际增益动态选批，由易到难。']};
}
function csv(data){
 const columns=['taskId','nature','contestId','year','date','office','county','district','field','priority','missingCount','source','research','acceptance'];
 const q=x=>'"'+String(x??'').replaceAll('"','""')+'"';
 return '\ufeff'+columns.map(q).join(',')+'\n'+data.records.map(t=>columns.map(k=>q(typeof t[k]==='object'&&t[k]!==null?JSON.stringify(t[k]):t[k])).join(',')).join('\n')+'\n';
}
if(require.main===module){
 const core=require('../history-by-election-core.js');
 const audit=core.completeness(core.activeManifest(read('assets/history-by-elections.json')));
 audit.sourceVerification=policyRef();
 const queue=buildQueue(audit,read('sources/by-election-backfill-research-ledger.json').tasks);const village=require('./audit_village_completeness.cjs'),sections=village.auditVillage('by-election',audit);Object.assign(queue,sections);village.writeVillageReports('by-election',sections);
 const outputs={'reports/by-election-completeness.json':JSON.stringify(audit,null,2)+'\n','reports/by-election-backfill-queue.json':JSON.stringify(queue,null,2)+'\n','reports/by-election-backfill-queue.csv':csv(queue)};
 for(const [p,c] of Object.entries(outputs))fs.writeFileSync(path.join(root,p),c);
 console.log('BY_ELECTION_TASKS '+JSON.stringify({taskCount:queue.taskCount,affectedContests:queue.affectedContests,byOffice:queue.byOffice,byField:queue.byField}));
}
module.exports={buildQueue,csv};
