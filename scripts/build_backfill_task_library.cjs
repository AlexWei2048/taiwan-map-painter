'use strict';
const {policyRef}=require('./election_source_review.cjs');
const crypto=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const active=new Set(['missing','partial','unverified','conflict','unscanned']); // not yet available is not a missing historical record
const norm=s=>String(s??'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('鄉','乡').replaceAll('鎮','镇').replaceAll('區','区').replaceAll('連','连').replaceAll('門','门').replaceAll('東','东').replaceAll('蓮','莲').replaceAll('雲','云').replaceAll('園','园');
const identityFields=new Set(['gender','incumbent','incumbent_at_election','deputy_gender','nominee_gender','nominee_incumbent']);
const priority=t=>t.auditStatus==='unscanned'?'P0':t.auditStatus==='conflict'&&t.conflictScope!=='ancillary'?'P0':identityFields.has(t.field)?'P4':t.auditStatus==='conflict'?'P2':t.year===1994&&t.office==='council'?'P0':t.year===1994&&t.office==='township'?'P1':/town|profile|registered|ballots|invalid|valid_votes|turnout/.test(t.field)?'P2':'P3';
const verificationFields=/^(external_evidence|source_conflict|roster_identity_difference|independent_roster|source_verification|geography_verification|boundary_verification|historical_boundary)$/;
function buildTaskLibrary(a,m,policy,ledger={}){
 if(a.nature==='by-election'||m.nature==='by-election')throw Error('expected regular election audit and matrix');
 if(!a.revision||a.revision!==m.revision)throw Error('audit and matrix must share one revision');
 if(a.errors?.length||Object.values(m.offices||{}).some(o=>o.errors?.length))throw Error('incomplete audit; do not replace task library');
 const optional=new Set([...(policy.optionalElectorateFields||[]),...(policy.optionalBallotAccountingFields||[])]),tasks=new Map();
 const push=(r,field)=>{
  if(!field||optional.has(field))return;
  const key=JSON.stringify([r.year,r.office,r.electorate||'',r.level||'',norm(r.county),norm(r.district),r.id||r.name||'',r.level==='town'?norm(r.name):'',field]);
  const taskId=crypto.createHash('sha256').update(key).digest('hex').slice(0,24);
  let t=tasks.get(taskId);
  if(!t){t={taskId,year:r.year,office:r.office,electorate:r.electorate||'',level:r.level||'',county:r.county||'',district:r.district||'',recordId:r.id||'',name:r.name||'',field,auditStatus:r.status,collectionState:verificationFields.test(field)||r.status==='unverified'?'not_determined':r.status==='conflict'?'conflict':r.status==='unscanned'?'unread':'gap',verificationState:r.status==='conflict'?'conflict':'pending',sources:[],notes:[]};tasks.set(taskId,t)}
  if(r.status==='conflict'){t.auditStatus='conflict';t.verificationState='conflict';t.conflictScope=t.conflictScope==='core'||r.conflictScope!=='ancillary'?'core':'ancillary'}
  if(r.source&&!t.sources.includes(r.source))t.sources.push(r.source);
  if(r.note&&!t.notes.includes(r.note))t.notes.push(r.note);
 };
 for(const row of a.issues){const r=Object.fromEntries(a.columns.map((k,i)=>[k,row[i]]));if(active.has(r.status))for(const field of String(r.fields||'').split(';'))push(r,field)}
 // Only emit county-level verification tasks once per applicable cell. National
 // list verification remains a separate all-area task because it has no county.
 for(const [office,o] of Object.entries(m.offices||{})){
  for(const row of o.rows||[])for(const cell of row.years||[]){
   if(cell.status==='na'||cell.status==='error')continue;
   const r={year:cell.year,office,county:row.county,level:'county',status:'unverified',source:'reports/coverage-evidence-v2.json'};
   for(const [dimension,field] of Object.entries({roster:'independent_roster',source:'source_verification',geography:'geography_verification',boundary:'boundary_verification'}))if(cell.evidenceDimensions?.[dimension]!==true)push({...r,note:'独立证据尚未通过；不等于原始票表缺失'},field);
  }
  if(['legislative','governor','provincial-council','national-assembly'].includes(office))for(const cell of o.all||[]){if(cell.status==='na'||cell.status==='error')continue;for(const [dimension,field] of Object.entries({roster:'independent_roster',source:'source_verification',geography:'geography_verification',boundary:'boundary_verification'}))if(cell.evidenceDimensions?.[dimension]!==true)push({year:cell.year,office,county:'全部地区',level:'national',status:'unverified',source:'reports/coverage-evidence-v2.json',note:'全区及不分区名录独立证据待核'},field)}
 }
 const byPriority={},byYear={},byOffice={},byAuditStatus={},conflictBreakdown={core:0,ancillary:0};
 const records=[...tasks.values()].map(t=>({...t,priority:priority(t),research:ledger[t.taskId]||null,acceptance:t.auditStatus==='conflict'?'三源差异及原值留档，按证据裁定并对账；证据不足不关闭冲突':verificationFields.test(t.field)?'按新版核验规范查三源，必要时外查，证据与现行记录匹配并通过审计':'按新版核验规范取得适用字段；三源无记录主动外查，保留来源并通过重审'})).sort((a,b)=>a.priority.localeCompare(b.priority)||a.year-b.year||a.office.localeCompare(b.office)||a.taskId.localeCompare(b.taskId));
 for(const t of records){for(const [obj,k] of [[byPriority,t.priority],[byYear,t.year],[byOffice,t.office],[byAuditStatus,t.auditStatus]])obj[k]=(obj[k]||0)+1}
 for(const t of records)if(t.auditStatus==='conflict')conflictBreakdown[t.conflictScope||'core']++;
 const inactiveLedger=Object.entries(ledger).filter(([id])=>!tasks.has(id)).map(([taskId,research])=>({taskId,research,state:'not_in_current_audit_needs_acceptance'}));
 return {schemaVersion:1,revision:a.revision,sourceVerification:policyRef(),taskCount:records.length,byPriority,byYear,byOffice,byAuditStatus,conflictBreakdown,records,inactiveLedger,limitations:['任务按字段拆分，任务数量不是候选人数或缺失选区数。','县级核验证据任务可能与专项核验任务并存，层级不同不可相加为缺失人数。','任务未出现在新审计不等于已验收；历史研究记录保留，需独立确认。']};
}
function csv(data){const columns=['taskId','priority','year','office','electorate','level','county','district','recordId','name','field','auditStatus','collectionState','verificationState','conflictScope','sources','notes','research','acceptance'];const q=x=>'"'+String(x??'').replaceAll('"','""')+'"';return '\ufeff'+columns.map(q).join(',')+'\n'+data.records.map(t=>columns.map(k=>q(typeof t[k]==='object'&&t[k]!==null?JSON.stringify(t[k]):t[k])).join(',')).join('\n')+'\n'}
if(require.main===module){const matrix=read('reports/data-completeness.matrix.json');const report=buildTaskLibrary(read('reports/data-completeness.json'),matrix,read('sources/backfill-priority.json'),read('sources/backfill-research-ledger.json').tasks);const village=require('./audit_village_completeness.cjs'),sections=village.auditVillage('regular',matrix);Object.assign(report,sections);village.writeVillageReports('regular',sections);fs.writeFileSync(path.join(root,'reports/backfill-task-library.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(root,'reports/backfill-task-library.csv'),csv(report));console.log('BACKFILL_TASKS '+JSON.stringify({revision:report.revision,taskCount:report.taskCount,byPriority:report.byPriority,byYear:report.byYear,byOffice:report.byOffice}));}
module.exports={buildTaskLibrary,csv};
