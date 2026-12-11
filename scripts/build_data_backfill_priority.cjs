'use strict';
const {policyRef}=require('./election_source_review.cjs');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const statuses=new Set(['missing','partial','unverified','conflict','unscanned']);
function build(a,p){
 if(a.nature==='by-election')throw Error('expected regular election audit');
 const optional=new Set([...(p.optionalElectorateFields||[]),...(p.optionalBallotAccountingFields||[])]);
 const open=a.issues.filter(r=>statuses.has(r[8])).map(r=>{const row=[...r];row[9]=String(row[9]).split(';').filter(f=>!optional.has(f)).join(';');return row}).filter(r=>r[9]);
 const active=open.filter(r=>!p.deferredYears.includes(r[0])),deferred=open.filter(r=>p.deferredYears.includes(r[0]));
 const byYear={};for(const r of active)byYear[r[0]]=(byYear[r[0]]||0)+1;
 return {schemaVersion:1,revision:a.revision,sourceVerification:policyRef(),auditErrors:a.errors,policy:p,activeCount:active.length,deferredCount:deferred.length,byYear,columns:a.columns,activeIssues:active};
}
if(require.main===module){
 const report=build(read('reports/data-completeness.json'),read('sources/backfill-priority.json'));
 fs.writeFileSync(path.join(root,'reports/data-backfill-priority.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({revision:report.revision,activeCount:report.activeCount,deferredCount:report.deferredCount,byYear:report.byYear,auditErrors:report.auditErrors}));
 if(report.auditErrors.length)process.exitCode=2;
}
module.exports={build};
