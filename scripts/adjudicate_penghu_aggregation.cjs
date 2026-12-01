'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),L=require('../history-local.js');
const reportFile='reports/penghu-aggregation-diagnosis-20261202.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
function calculate(snapshot){
 const year=snapshot.year,ds=snapshot.contests.filter(d=>d.county_name==='澎湖县'&&d.election_id.includes('council'));
 assert.equal(ds.length,6);
 const districts=ds.map(d=>{
  const cs=snapshot.candidacies.filter(c=>c.contest_id===d.contest_id),votes=[0,0,0,0];
  for(const c of cs){assert.ok(Number.isSafeInteger(c.votes)&&c.votes>=0);const i=c.party_name==='中国国民党'?0:c.party_name==='民主进步党'?1:c.party_name===(year===2002?'亲民党':'新党')?2:3;votes[i]+=c.votes}
  return {contestId:d.contest_id,district:d.district_number,candidates:cs.length,validVotes:cs.reduce((n,c)=>n+c.votes,0),partyVotes:votes};
 });
 const validVotes=districts.reduce((n,d)=>n+d.validVotes,0),partyVotes=[0,1,2,3].map(i=>districts.reduce((n,d)=>n+d.partyVotes[i],0));
 return {year,districts,validVotes,partyVotes,weightedPercent:partyVotes.map(n=>100*n/validVotes),unweightedPercent:[0,1,2,3].map(i=>districts.reduce((n,d)=>n+100*d.partyVotes[i]/d.validVotes/6,0))};
}
function validate(report,computed){
 assert.deepEqual(computed.map(y=>y.year),[1994,1998,2002]);
 for(const actual of computed){
  const accepted=report.years.find(y=>y.year===actual.year);assert.ok(accepted);
  for(const k of ['districts','validVotes','partyVotes'])assert.deepEqual(actual[k],accepted[k],'changed underlying data requires source review');
  for(const k of ['weightedPercent','unweightedPercent'])for(let i=0;i<4;i++)assert.ok(Math.abs(actual[k][i]-accepted[k][i])<1e-10);
 }
 const round=v=>Number(v.toFixed(2)),a=report.years.find(y=>y.year===1994),b=report.years.find(y=>y.year===1998),c=report.years.find(y=>y.year===2002);
 assert.deepEqual(b.unweightedPercent.map(round),b.paperPercent);
 assert.deepEqual(c.weightedPercent.map(round),c.paperPercent);
 assert.deepEqual(a.weightedPercent.map(round),[47.64,6.19,2.69,43.48]);
 assert.deepEqual(a.unweightedPercent.map(round),[65.44,6.64,0.81,27.12]);
 assert.deepEqual(a.paperPercent,[65.44,6.63,0.81,27.12]);
 // Keep the residual explicit; floating-point tie behavior is not evidence of an author's method.
 assert.ok(Math.abs(a.unweightedPercent[1]-a.paperPercent[1])>0.005);
 assert.ok(Math.abs(a.unweightedPercent[1]-a.paperPercent[1])<0.01);
 assert.equal(report.reusedVerification.newCandidateVerificationCount,0);
}
function adjudicate(evidence,report,computed){
 validate(report,computed);
 const out=structuredClone(evidence),entry=out.entries.find(e=>e.year===1994&&e.office==='council'&&['澎湖縣','澎湖县'].includes(e.county));assert.ok(entry);
 assert.ok(!entry.resolvedSourceConflict||entry.resolvedSourceConflict.report===reportFile,'later adjudication must survive');
 assert.ok(!(entry.sourceConflict&&entry.resolvedSourceConflict?.report===reportFile),'a reopened conflict needs review');
 if(!entry.resolvedSourceConflict){
  assert.equal(entry.sourceConflict,true);assert.equal(entry.conflictNote,'原始逐人转录与学术论文政党比例存在差异。');
  entry.resolvedSourceConflict={report:reportFile,resolvedAt:'2026-12-02',previousNote:entry.conflictNote,scope:'aggregation-comparability-only',method:'county vote-weighted aggregation retained; paper early rows diagnosed against district-unweighted averages',precisionResidualRetained:{year:1994,party:'民主进步党',paperPercent:6.63,exactUnweightedPercent:6.636303057417432,roundedUnweightedPercent:6.64},limitation:report.limitations};
 }
 entry.sourceConflict=false;
 entry.conflictNote='统计口径已裁定：全县采用总票加权；论文早年行近似六选区等权平均，1994民进党0.01个百分点精度差仍存于原报告，未反推票数。证据：'+reportFile;
 entry.aggregationResolutionReport=reportFile;
 if(!entry.note?.includes(reportFile))entry.note=[entry.note,'统计口径裁定见 '+reportFile+'；本次未改原始记录，也不等于1994逐人原件已独立核验。'].filter(Boolean).join(' ');
 return out;
}
async function main(){
 const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])}),computed=[];
 for(const year of [1994,1998,2002])computed.push(calculate(await L.loadCycle(year,'council',fetcher)));
 const next=adjudicate(read('reports/coverage-evidence-v2.json'),read(reportFile),computed);
 fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(next,null,2)+'\n');
 console.log(JSON.stringify({aggregationConflictAdjudicated:1,newCandidateRecords:0,changedVoteOrPartyFields:0,precisionResidualPreserved:true}));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={calculate,validate,adjudicate};
