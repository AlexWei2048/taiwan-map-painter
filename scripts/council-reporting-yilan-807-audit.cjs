'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const ROOT=path.resolve(__dirname,'..'), PRE='assets/village-precincts/2026-council-reporting-',FILE=PRE+'extension-807-yilan.json', DIR='sources/villages/2026-yilan-original-scope-807/';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'],K=['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'];
const GRAIN='original_printed_reporting_unit_not_legal_village_mapping',HEAD='7f5df6a0cc62024431deef97d450a46dfbc3d7c8';
const bytes=p=>fs.readFileSync(path.join(ROOT,p)), H=x=>crypto.createHash('sha256').update(x).digest('hex'), sha=p=>H(bytes(p));
const uniq=x=>[...new Set(x)].sort();
const rawMembers=r=>uniq(r.lines.join('').split(/[、，,]+/u).map(x=>x.trim()).filter(Boolean));
const ordered=o=>Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]]));
const profileHashes={plains:'3b35e947527714bf1575ecf8252368490bfaecd4515d9d4abb6afa00c141827a',mountain:'4e6bdc720028eaa32f2fd1d550c9f8a2056bd150180a0f0e2a47822d7849da8e'};
function profile(ballot){
 const raw=zlib.gunzipSync(bytes(DIR+'scope-'+ballot+'.json.gz'));assert.equal(H(raw),profileHashes[ballot]);
 const map=new Map();
 for(const d of JSON.parse(raw).depts)for(const l of d.lis)for(const t of l.tboxs){
  if(String(t.ScopeLiName).includes('不含')||String(t.neighbor).includes('不含'))continue;
  if(!map.has(t.tboxNo))map.set(t.tboxNo,new Set());
  map.get(t.tboxNo).add(l.liName);
 }
 return map;
}
function audit(read,previous){
 const m=read(FILE);assert.deepEqual([m.date,m.grain,m.researchPR,m.researchHead,m.newVotes,m.newVillageMappings,m.newBoundaries,m.heldPriorProposals],['2026-11-28',GRAIN,807,HEAD,0,0,0,45]);
 assert.equal(m.control.file,'sources/villages/2026-council-reporting-control-919-920.json');assert.equal(m.control.sha256,sha(m.control.file));
 assert.equal(m.signedNotice.file,'sources/villages/2026-yilan-original-scope-820/signed-notice.pdf');assert.equal(m.signedNotice.sha256,'7b603a8a02ba990ec96e9b2d3ff3f64315e83453fea916a5b7206a6f597c18d7');assert.equal(sha(m.signedNotice.file),m.signedNotice.sha256);
 assert.equal(m.priorOfficialExtension.file,PRE+'extension-820-yilan.json');assert.equal(m.priorOfficialExtension.sha256,sha(m.priorOfficialExtension.file));
 const names=['20261218-807-ballot-scope-replay.json','20261218-807-ballot-scope-replay.py','20261218-807-original-reporting-scope-candidate.json','20261218-807-original-workbook-control-proof.json','20261218-807-original-workbook-control-replay.cjs','scope-mountain.json.gz','scope-plains.json.gz'];
 assert.deepEqual(Object.keys(m.evidence).sort(),names.slice().sort());for(const p of names)assert.equal(sha(DIR+p),m.evidence[p]);
 const control=new Map(read(m.control.file).contests.filter(c=>c.countyCode==='10002').map(c=>[c.contestId,c]));assert.equal(control.size,3);
 const expected={plains:[68,134,202],mountain:[81,127,208]},groups={},totals=Object.fromEntries(K.map(k=>[k,0]));
 let validVotes=0;const contests={};
 assert.equal(m.files.length,2);
 for(const f of m.files){
  const b=f.ballot,k='10002:'+b,g=previous.groups[k];assert.ok(Object.hasOwn(expected,b)&&g&&!Object.hasOwn(groups,k));
  assert.equal(f.priorFile,PRE+'10002-'+b+'-820-original-expanded.json');assert.equal(g.file,f.priorFile);
  assert.equal(f.file,PRE+'10002-'+b+'-807-original-expanded.json');assert.equal(sha(f.priorFile),f.priorSha256);assert.equal(sha(f.file),f.sha256);
  const a=read(f.priorFile),z=read(f.file),inc=z.units.slice(a.units.length),ref=profile(b);
  assert.deepEqual([inc.length,a.units.length,z.units.length],expected[b]);assert.deepEqual([f.increment,f.total,g.rows],[inc.length,z.units.length,a.units.length]);
  assert.deepEqual(z,{...a,units:[...a.units,...inc]});
  const keys=new Set(a.units.map(u=>u.reportingKey)),used=new Set(a.units.flatMap(u=>u.stationEvidence.map(s=>u.contestId+':'+s.station)));
  const extra=Object.fromEntries(K.map(k=>[k,0]));
  for(const u of inc){
   const c=control.get(u.contestId);assert.ok(c&&!keys.has(u.reportingKey));keys.add(u.reportingKey);
   assert.equal(u.reportingKey,H(JSON.stringify([m.date,u.contestId,u.townOfficial,u.originalMembers])).slice(0,24));
   assert.deepEqual([u.scopeStatus,u.ballot,u.countyCode,u.electionDate,u.researchPR,u.researchHead,u.unitId,u.allocateToMemberVillage,u.mappingNotProposed,u.boundaryNotProposed],[GRAIN,b,'10002',m.date,807,HEAD,null,false,true,true]);
   assert.equal(u.scopeType,u.originalMembers.length>1?'combined_original_village_labels':'original_single_village_reporting_unit');
   assert.deepEqual(u.targetFields,F);assert.equal(u.priorPartialStatistics,null);assert.equal(u.workbookSha256,c.workbookSha256);assert.equal(c.ballot,b);
   const raw=c.rows.filter(r=>r.town===u.townOfficial&&JSON.stringify(rawMembers(r))===JSON.stringify(u.originalMembers));
   assert.ok(raw.length);assert.deepEqual(u.stationEvidence,raw.map(r=>({station:r.station,rows:r.rows,sheet:r.sheet,originalLabelLines:r.lines})));
   const stats=Object.fromEntries(F.map(x=>[x,0])),votes={};
   for(const r of raw){
    const id=u.contestId+':'+r.station;assert.ok(!used.has(id));used.add(id);
    assert.deepEqual([...ref.get(r.station)||[]].sort(),u.originalMembers);
    for(const f of F){assert.ok(Number.isSafeInteger(r.statistics[f])&&r.statistics[f]>=0);stats[f]+=r.statistics[f]}
    for(const [id,n] of Object.entries(r.votes)){assert.ok(Number.isSafeInteger(n)&&n>=0);votes[id]=(votes[id]??0)+n;}
   }
   assert.deepEqual(ordered(stats),ordered(u.statisticsAfter));assert.deepEqual(ordered(votes),ordered(u.candidateVotesControlOnly));
   assert.ok(stats.registered_voters>0&&stats.registered_voters>=stats.ballots_cast);assert.equal(stats.ballots_cast,stats.valid_votes+stats.invalid_votes);assert.equal(stats.valid_votes,Object.values(votes).reduce((s,x)=>s+x,0));
   validVotes+=stats.valid_votes;contests[u.contestId]=(contests[u.contestId]??0)+1;
   extra.rows++;extra.statisticsFields+=4;extra.stationRows+=raw.length;extra.controls+=Object.keys(votes).length;extra.combined+=+(u.originalMembers.length>1);extra.noPriorPartial++;
  }
  assert.deepEqual(extra,f.counts);groups[k]={...g,file:f.file};for(const x of K){totals[x]+=extra[x];groups[k][x]=(groups[k][x]??0)+extra[x];}
 }
 assert.deepEqual(contests,{'council:10002:11':68,'council:10002:12':28,'council:10002:13':53});
 assert.deepEqual(totals,{rows:149,statisticsFields:596,stationRows:254,controls:230,zero:0,combined:8,noPriorPartial:149});
 assert.deepEqual(totals,m.totals);assert.equal(validVotes,4653);assert.equal(m.existingValidVotes,validVotes);
 return {file:FILE,groups,...totals};
}
module.exports={audit,FILE};
