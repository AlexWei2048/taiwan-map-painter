'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const C=require('../history-coverage.js'),A=require('../history-candidate-archive.js');
const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json');
const base=structuredClone(raw);delete base.localResearch.initialWinnerNotice;
const proof=raw.localResearch.initialWinnerNotice,sourcePath='sources/history-expansion/legislative-1989-secondary-staging.json';
function metric(r,label){return r.all.metrics.find(x=>x.label===label).complete}
async function loadArchive(variant){
 const original=global.fetch;try{
  global.fetch=async u=>{const key=String(u).split('?')[0];let v=JSON.parse(await fs.readFile(path.resolve(__dirname,'..',key),'utf8'));
   if(key===sourcePath&&variant==='without')v=base;
   if(key===sourcePath&&variant==='tamper')v.localResearch.initialWinnerNotice.rows[0].votes++;
   return {ok:true,json:async()=>v};};
  return await A.records('legislative',1989);
 }finally{global.fetch=original}
}
test('1989 initial announcement: exact 83 of 83, archived regional/minority winner fields only',async()=>{
 const before=await loadArchive('without'),after=await loadArchive('normal'),bad=await loadArchive('tamper');
 a.equal(before.length,302);a.equal(after.length,302);a.deepEqual(bad,before);
 a.equal(before.filter(x=>x.elected===true).length,0);a.equal(after.filter(x=>x.elected===true).length,83);
 a.equal(before.filter(x=>x.gender!=null).length,71);a.equal(after.filter(x=>x.gender!=null).length,150);
 a.equal(after.filter(x=>x.elected===false).length,0);
 const entries=C.legislative1989InitialWinners(raw);a.equal(entries.size,83);
 let changedGender=0;
 for(let i=0;i<before.length;i++){
  const p=before[i],n=after[i],x=entries.get(n.district+':'+n.number);
  if(!x){a.deepEqual(n,p);continue;}
  a.equal(n.gender,x.gender);a.equal(n.elected,true);a.equal(n.initialElectedNotice,proof.noticeNumber);
  a.equal(n.archiveOnly,true);a.equal(n.listedParty,true);if(p.gender==null)changedGender++;
  const {gender,elected,initialElectedNotice,initialElectedEvidence,sourceStatus,...rest}=n;
  const {gender:oldGender,elected:oldElected,sourceStatus:oldSource,...oldRest}=p;a.deepEqual(rest,oldRest);
 }
 a.equal(changedGender,79);a.equal(after.reduce((n,x)=>n+x.votes,0),8878152);
 a.ok(after.filter(x=>x.ballot==='occupation').every(x=>x.elected===null));
});
test('1989 actual coverage: gender +71 (12 already known in coverage), initial positive winner +83; no fabricated negative',()=>{
 const before=C.legislative1989Coverage(base),after=C.legislative1989Coverage(raw),labels=['候选人号次','正式推荐政党','当届现任身份'];
 a.equal(metric(before,'候选人性别'),84);a.equal(metric(after,'候选人性别'),155);
 a.equal(metric(before,'正式当选标记独立核实'),0);a.equal(metric(after,'正式当选标记独立核实'),83);
 for(const label of labels)a.equal(metric(before,label),metric(after,label));
 a.equal(before.all.candidates,after.all.candidates);a.equal(before.all.townRows,after.all.townRows);
 a.equal(before.all.countyVoteRows,after.all.countyVoteRows);a.deepEqual(before.all.legislative1989LocalResearch,after.all.legislative1989LocalResearch);
 a.equal(after.all.earlyLegislative1989.flatMap(x=>x.candidates).filter(x=>x.initialElectedVerified===true).length,83);
 for(const patch of [{name:'异文'},{votes:1},{gender:'未知'},{pdfPage:4},{district:'异区'}]){
  const x=structuredClone(raw);Object.assign(x.localResearch.initialWinnerNotice.rows[0],patch);
  a.throws(()=>C.legislative1989Coverage(x),/首次当选公告/);
 }
});
