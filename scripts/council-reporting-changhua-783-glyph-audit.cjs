'use strict';
// Applies eight pinned workbook glyph readings at original reporting grain only.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),prefix='assets/village-precincts/2026-council-reporting-',file=prefix+'extension-783-glyphs.json';
const proofFile=prefix+'changhua-783-scoped-glyphs.json',raw=p=>fs.readFileSync(path.join(root,p));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const sort=x=>[...x].sort(), split=s=>s.split(/[、,，\n]+/u).map(t=>t.trim()).filter(Boolean);
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const k=(t,m)=>JSON.stringify([t,sort(m)]), oldPath=b=>prefix+'10007-'+b+'-783-positive-expanded.json';
const newPath=b=>prefix+'10007-'+b+'-783-glyph-expanded.json';
const slots=['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'];
function build(read,b){
 const proof=read(proofFile), old=read(oldPath(b)), judge=proof.aliasCandidates[b],cid='council:10007:'+(b==='plains'?'09':'10');
 A.equal(judge.length,b==='plains'?3:5);
 const ctrl='assets/village-precincts/2026-council-'+b+'.json';
 const stationed=new Map(read(ctrl).stations.filter(x=>x.countyCode==='10007'&&x.contestId===cid).map(x=>[x.station,x]));
 A.equal(stationed.size,1087);
 const seen=new Set(old.units.flatMap(x=>x.stationEvidence.map(s=>s.station)));
 const groups=new Set(old.units.map(x=>k(x.townOfficial,x.originalMembers)));
 const ids=new Set(old.units.map(x=>x.reportingKey));
 const delta=Object.fromEntries(slots.map(f=>[f,0]));
 const add=judge.map(g=>{
  const official=sort(g.members.map(o=>o.name)), group=k(g.town,official), ws=[];
  A.ok(!groups.has(group));groups.add(group);
  const rawGroup=k(g.town,g.rawWorkbookLabels);A.ok(!groups.has(rawGroup));groups.add(rawGroup);
  A.deepEqual(sort(new Set(g.signedRows.map(w=>w.member))),official);
  A.deepEqual(sort(new Set(g.signedRows.map(w=>w.station))),sort(g.stations));
  A.deepEqual(sort(g.rawWorkbookLabels.map(n=>n.replaceAll('\uE02D','廍').replaceAll('\uE008','磘'))),official);
  const labels=new Set(),votes={},stats=Object.fromEntries(fields.map(x=>[x,0]));
  for(const n of g.stations){
   A.ok(n!=='0247'&&!seen.has(n));seen.add(n);
   const v=stationed.get(n);A.ok(v&&v.unitId===null);A.equal(v.townOfficial,g.town);
   const original=split(v.originalVillageLabel);original.forEach(x=>labels.add(x));
   const signed=g.signedRows.filter(t=>t.station===n);
   for(const s of signed){A.equal(s.scope,b==='plains'?'平地原住民':'山地原住民');A.ok(Number.isInteger(s.row)&&s.row>=s.roleAnchorRow&&s.roleAnchorRow>0&&s.sheet&&official.includes(s.member));}
   for(const f of fields){A.ok(Number.isSafeInteger(v.statistics[f])&&v.statistics[f]>=0);stats[f]+=v.statistics[f];}
   for(const [id,,num] of v.votes){A.ok(Number.isSafeInteger(num)&&num>=0);votes[id]=(votes[id]??0)+num;}
   ws.push({station:n,sheet:v.sourceSheet,rows:[v.sourceRow,...v.continuationRows],originalLabelLines:original,signedNoticeRows:signed});
  }
  A.deepEqual(sort(labels),sort(g.rawWorkbookLabels));A.deepEqual(stats,g.statistics);A.deepEqual(votes,g.candidateVoteControl);
  A.ok(stats.registered_voters>=stats.ballots_cast);
  A.equal(stats.ballots_cast,stats.valid_votes+stats.invalid_votes);A.equal(stats.valid_votes,Object.values(votes).reduce((a,x)=>a+x,0));
  const date='2026-11-28',reportingKey=hash(JSON.stringify([date,cid,g.town,official])).slice(0,24);
  A.ok(!ids.has(reportingKey));ids.add(reportingKey);
  delta.rows++;delta.statisticsFields+=4;delta.stationRows+=ws.length;delta.controls+=Object.keys(votes).length;delta.zero+=+(stats.registered_voters===0);delta.combined+=+(official.length>1);delta.noPriorPartial++;
  return {reportingKey,nature:'regular',office:'council',electionDate:date,countyCode:'10007',ballot:b,contestId:cid,townOfficial:g.town,
  originalMembers:official,originalWorkbookLabels:g.rawWorkbookLabels,scopeStatus:'original_printed_reporting_unit_not_legal_village_mapping',
  originalScope:official.length>1?'combined':'village',mappingNotProposed:true,boundaryNotProposed:true,unitId:null,priorPartialStatistics:null,fullyMappedStatisticsBefore:null,
  researchPR:783,researchHead:'edef440e629fae524a5ecfd80d02a526f4b1b07e',taskId:'village:2026-council-'+b+':10007',
  scopeProof:proofFile,stationEvidence:ws,statisticsAfter:stats,candidateVotesControlOnly:votes};
 });
 return {old,output:{...old,units:[...old.units,...add]},delta,ctrl};
}
function audit(read,prior){
 const m=read(file),proof=read(proofFile),groups={},totals=Object.fromEntries(slots.map(x=>[x,0]));
 A.equal(m.proof,proofFile);A.equal(hash(raw(proofFile)),m.proofSha256);
 A.deepEqual(m.sourceFingerprints,proof.inputSHA256);
 A.deepEqual(m.files.map(x=>x.ballot),['plains','mountain']);
 A.deepEqual([m.researchPR,m.newVotes,m.newVillageMappings,m.newBoundaries,m.fenyuan0247Included],[783,0,0,0,false]);
 for(const a of m.files){
  const b=a.ballot,g=prior.groups['10007:'+b],x=build(read,b);
  A.deepEqual([g.file,a.baseFile,a.file,a.controlFile],[oldPath(b),oldPath(b),newPath(b),x.ctrl]);
  A.equal(g.rows,a.oldRows);A.equal(x.old.units.length,a.oldRows);
  for(const [p,h] of [[a.file,a.sha256],[a.baseFile,a.baseSha256],[a.controlFile,a.controlSha256]])A.equal(hash(raw(p)),h);
  A.deepEqual(read(a.file),x.output);A.deepEqual(a.counts,x.delta);
  groups['10007:'+b]={...g,file:a.file};for(const x0 of slots){totals[x0]+=x.delta[x0];groups['10007:'+b][x0]=(groups['10007:'+b][x0]??0)+x.delta[x0];}
 }
 A.deepEqual([totals.rows,totals.statisticsFields,totals.stationRows,totals.combined],[8,32,11,1]);
 return {file,groups,...totals};
}
function generate(){
 const read=p=>JSON.parse(raw(p));const manifest={schemaVersion:1,baselineMain:'aecfbab1f85f342d4f39304af0471fc62e854146',researchPR:783,researchHead:'edef440e629fae524a5ecfd80d02a526f4b1b07e',proof:proofFile,proofSha256:hash(raw(proofFile)),sourceFingerprints:read(proofFile).inputSHA256,newVotes:0,newVillageMappings:0,newBoundaries:0,fenyuan0247Included:false,files:[]};
 for(const b of ['plains','mountain']){
  const x=build(read,b),a=newPath(b);fs.writeFileSync(path.join(root,a),JSON.stringify(x.output)+'\n');
  manifest.files.push({ballot:b,oldRows:x.old.units.length,baseFile:oldPath(b),file:a,controlFile:x.ctrl,baseSha256:hash(raw(oldPath(b))),sha256:hash(raw(a)),controlSha256:hash(raw(x.ctrl)),counts:x.delta});
 }
 fs.writeFileSync(path.join(root,file),JSON.stringify(manifest)+'\n');
 console.log(manifest.files.map(x=>[x.ballot,x.counts]));
}
if(require.main===module)generate();
module.exports={audit};
