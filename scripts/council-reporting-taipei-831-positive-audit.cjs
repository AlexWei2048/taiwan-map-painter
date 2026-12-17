'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prefix='assets/village-precincts/2026-council-reporting-';
const manifest=prefix+'extension-831-positive.json',proofRoot='sources/history-expansion/research/2026-taipei-indigenous-official-report-unit-statistics/';
const candidateFile=proofRoot+'positive-original-reporting-candidate.json',scopeFile=proofRoot+'verified-scope-addendum.json';
const scopeDigest='6b3da5abe8f7bd82d211ad049a3cf62c241e38bc7618fecc69a4d040dd2320ed',candidateDigest='47797ec00fb8c84fd937202509bff3b123e3691aaa168a245aa710aaa6b5f6e9';
const heads=['05dd0a2c04db9dd5059a30a180359148abe745fc','623c81cd5fd51c0763c0d7873d0c0e97203c5fce'],grain='original_printed_reporting_unit_not_legal_village_mapping';
const hash=data=>crypto.createHash('sha256').update(data).digest('hex'),sha=p=>hash(fs.readFileSync(path.join(root,p)));
const code='63000',date='2026-11-28',stat=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const count=['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'];
const names=s=>s.replaceAll('糖\ue02d里','糖廍里').split(/[、，,\n]+/u).map(s=>s.trim()).filter(Boolean).sort();
const sv=x=>JSON.stringify(x);
function audit(read,prior){
 const m=read(manifest),c=read(candidateFile),p=read(scopeFile);
 assert.equal(m.researchPR,831);assert.equal(m.researchHead,heads[1]);assert.equal(m.grain,grain);assert.equal(m.date,date);
 assert.equal(m.office,'council');assert.equal(m.candidate.file,candidateFile);assert.equal(m.candidate.sha256,candidateDigest);assert.equal(sha(candidateFile),candidateDigest);
 assert.equal(m.scope.file,scopeFile);assert.equal(m.scope.sha256,scopeDigest);assert.equal(c.sourceProof.sha256,scopeDigest);assert.equal(sha(scopeFile),scopeDigest);
 assert.equal(c.units.length,21);assert.equal(p.researchPR,831);assert.equal(p.verifiedCombinedStations.length,19);assert.equal(p.verifiedSingleVillageScope.length,2);
 assert.equal(c.netNewPrecinctVotes,0);assert.equal(m.newVotes,0);assert.equal(m.newVillageMappings,0);assert.equal(m.newBoundaries,0);assert.equal(p.rejectedWholeVillageZeroCount,37);
 const groups={},totals=Object.fromEntries(count.map(k=>[k,0])),seenKeys=new Set();
 let existingValidVotes=0;
 assert.equal(m.files.length,2);
 for(const f of m.files){
  const b=f.ballot,k=code+':'+b,z={plains:'07',mountain:'08'}[b],cid='council:63000:'+z;
  assert.ok(z&&!groups[k]&&prior.groups[k]);assert.equal(f.countyCode,code);
  assert.equal(f.baseFile,prefix+code+'-'+b+'.json');assert.equal(prior.groups[k].file,f.baseFile);
  assert.equal(f.file,prefix+code+'-'+b+'-positive-expanded.json');assert.equal(f.controlFile,'assets/village-precincts/2026-council-'+b+'.json');
  for(const [file,expect] of [[f.baseFile,f.baseSha256],[f.file,f.sha256],[f.controlFile,f.controlSha256]])assert.equal(sha(file),expect);
  assert.deepEqual(c.dependencies.find(d=>d.file===f.controlFile),{file:f.controlFile,sha256:f.controlSha256});
  assert.deepEqual(c.dependencies.find(d=>d.file===f.baseFile),{file:f.baseFile,sha256:f.baseSha256});
  const old=read(f.baseFile),published=read(f.file),raw=read(f.controlFile);
  assert.equal(old.units.length,4);assert.deepEqual({...published,units:old.units},old);
  assert.deepEqual(published.units.slice(0,old.units.length),old.units);
  assert.equal(old.units.length,f.oldRows);
  const added=published.units.slice(f.oldRows);
  assert.deepEqual(added,c.units.filter(r=>r.ballot===b).map(u=>({...u,researchHead:heads[1]})));
  assert.equal(added.length,b==='plains'?9:12);
  const precincts=raw.stations.filter(s=>s.countyCode===code&&s.contestId===cid);
  const by=new Map(precincts.map(r=>[r.station,r]));
  assert.equal(by.size,precincts.length);assert.equal(precincts.length,1790);
  const oldMembers=new Set(old.units.flatMap(r=>r.originalMembers.map(n=>sv([r.townOfficial,n]))));
  const used=new Set(old.units.flatMap(r=>r.stationEvidence.map(s=>s.station)));const batch=Object.fromEntries(count.map(x=>[x,0]));
  for(const u of added){
   assert.equal(u.contestId,cid);assert.equal(u.office,'council');assert.equal(u.countyCode,code);assert.equal(u.ballot,b);assert.equal(u.electionDate,date);
   assert.equal(u.researchPR,831);assert.equal(u.researchHead,heads[1]);assert.equal(u.scopeStatus,grain);assert.equal(u.unitId,null);
   assert.equal(u.mappingNotProposed,true);assert.equal(u.boundaryNotProposed,true);assert.equal(u.oldReportingUnit,null);
   const members=[...u.originalMembers].sort(),memberSet=new Set(members),scope=u.scopeEvidence;
   assert.ok(memberSet.size===members.length&&members.length>=1);
   const rid=hash(sv([date,cid,u.townOfficial,members])).slice(0,24);
   assert.equal(u.reportingKey,rid);assert.ok(!seenKeys.has(rid));seenKeys.add(rid);
   for(const n of members){const k=sv([u.townOfficial,n]);assert.ok(!oldMembers.has(k));oldMembers.add(k);}
   const s=by.get(scope.originalCountStation);assert.ok(s&&s.statistics.registered_voters>0);
   const pc=(members.length>1?p.verifiedCombinedStations:p.verifiedSingleVillageScope)
    .filter(q=>q.ballot===b&&q.station===s.station&&q.town===u.townOfficial);
   assert.equal(pc.length,1);
   const row=pc[0];assert.deepEqual(scope.page,row.pages??[row.attachmentPage]);
   assert.deepEqual(members,row.confirmedPaperMembers??[row.officialVillage]);
   assert.equal(s.originalVillageLabel,row.printedCountLabel);assert.equal(u.originalPositiveStationLabel,s.originalVillageLabel);
   assert.equal(u.scopeType,members.length>1?'combined_original_village_labels':'single_original_village_label');
   const vicinity=precincts.filter(r=>r.townOfficial===u.townOfficial);
   const exact=vicinity.filter(r=>sv(names(r.originalVillageLabel))===sv(members));
   assert.ok(exact.length);
   assert.deepEqual(vicinity.filter(r=>r.statistics.registered_voters>0&&names(r.originalVillageLabel).some(n=>memberSet.has(n))).map(r=>r.station),[s.station]);
   assert.deepEqual(exact.map(r=>r.station).sort(),u.stationEvidence.map(r=>r.station).sort());
   const stats=Object.fromEntries(stat.map(k=>[k,0])),votes={};
   for(const e of u.stationEvidence){
    const r=by.get(e.station);assert.ok(r&&!used.has(e.station));used.add(e.station);
    assert.equal(r.unitId,null);assert.equal(r.townOfficial,u.townOfficial);assert.equal(e.sheet,r.sourceSheet);
    assert.deepEqual(e.rows,[r.sourceRow,...r.continuationRows]);assert.deepEqual(e.originalLabelLines,r.originalVillageLabel.split('\n'));
    for(const k of stat){assert.ok(Number.isSafeInteger(r.statistics[k])&&r.statistics[k]>=0);stats[k]+=r.statistics[k];}
    assert.deepEqual(r.votes.map(v=>v[0]).sort(),Object.keys(row.candidateVotes).sort());
    for(const [id,,v] of r.votes){assert.ok(Number.isSafeInteger(v)&&v>=0);votes[id]=(votes[id]??0)+v;}
   }
   assert.deepEqual(stats,u.statisticsAfter);assert.deepEqual(stats,row.statistics);
   assert.deepEqual(votes,u.candidateVotesControlOnly);assert.deepEqual(votes,row.candidateVotes);
   assert.equal(Object.values(votes).reduce((a,v)=>a+v,0),stats.valid_votes);
   assert.equal(stats.valid_votes+stats.invalid_votes,stats.ballots_cast);assert.ok(stats.ballots_cast<=stats.registered_voters);
   existingValidVotes+=stats.valid_votes;
   batch.rows++;batch.statisticsFields+=4;batch.stationRows+=exact.length;batch.controls+=Object.keys(votes).length;
   batch.combined+=Number(members.length>1);batch.noPriorPartial++;
  }
  assert.deepEqual(batch,f.counts);
  groups[k]={...prior.groups[k],file:f.file};for(const n of count){groups[k][n]=(groups[k][n]??0)+batch[n];totals[n]+=batch[n];}
 }
 assert.deepEqual(totals,m.totals);assert.deepEqual(totals,{rows:21,statisticsFields:84,stationRows:27,controls:54,zero:0,combined:19,noPriorPartial:21});
 assert.equal(existingValidVotes,145);assert.equal(m.existingValidVotes,existingValidVotes);
 return {file:manifest,groups,...totals};
}
module.exports={audit};
