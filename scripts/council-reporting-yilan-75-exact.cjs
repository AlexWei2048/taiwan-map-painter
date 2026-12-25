'use strict';
// 75 newly admitted complete original single-village scopes; old 807/820 and whole groups stay separately replayed.
const A=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const P='reports/research-handoffs/20261225-yilan-mountain-seventyfive/proof.json',SRC='20261225-yilan-mountain-807-exact',CIDS=['council:10002:12','council:10002:13'];
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'],C='sources/villages/2026-council-reporting-control-919-920.json';
const ARCH='assets/village-precincts/2026-council-reporting-10002-mountain-807-original-expanded.json',SCOPE='sources/villages/2026-yilan-original-scope-807/20261218-807-ballot-scope-replay.json';
const rawProfile='sources/villages/2026-yilan-original-scope-807/scope-mountain.json.gz',ROOT=path.resolve(__dirname,'..');
const clean=v=>String(v).replace(/<[^>]*>/g,'');
const names=r=>r.lines.join('').split(/[、，,]+/).filter(Boolean);
const acc=(rr,f,ks)=>Object.fromEntries(ks.map(k=>[k,rr.reduce((n,r)=>n+(r[f][k]??0),0)]));
const voteIds=cid=>[cid+':001',cid+':002'];
const affected=['0018','0074','0257','0348','0349'];
function check(read,s,parent,profileBytes=null){
 const fresh=s.units.filter(u=>u.sourceId===SRC);
 if(s.countyCode!=='10002'||s.ballot!=='mountain'){A.equal(fresh.length,0);return {base:s,fresh};}
 const proof=read(P);A.equal(proof.sourceId,SRC);A.deepEqual([fresh.length,proof.rows.length,s.acceptance.extraExactSingleUnits,s.acceptance.extraExactSingleEvidence],[75,75,75,P]);
 A.deepEqual(proof.summary,{newUnits:75,oldSingles:124,oldCombined:10,candidateCells:150,statisticsFields:300,registered:5608,cast:4274,valid:4151,invalid:123});
 A.deepEqual([proof.sources.workbookSHA256,proof.sources.officialProfileSHA256,proof.sources.noticeSHA256,proof.sources.amendmentSHA256],['e0c5eb10ffea94abf4a61e4c913e2a02ffa509736f3609cdba823b9f90c67579','4e6bdc720028eaa32f2fd1d550c9f8a2056bd150180a0f0e2a47822d7849da8e','7b603a8a02ba990ec96e9b2d3ff3f64315e83453fea916a5b7206a6f597c18d7','12bbb1b2578cf524e2753892e2a52b1f91ea4ba6ae774af473bfd96186c07f82']);
 const pr=profileBytes??zlib.gunzipSync(fs.readFileSync(path.join(ROOT,rawProfile)));
 A.equal(crypto.createHash('sha256').update(pr).digest('hex'),proof.sources.officialProfileSHA256);
 const all=new Map(),byMember=new Map();for(const d of JSON.parse(pr).depts)for(const l of d.lis)for(const t of l.tboxs){const x={dept:d.deptCode,code:l.liCode,name:l.liName,scope:clean(t.ScopeLiName),archivedProfileNeighbor:clean(t.neighbor)};const a=all.get(t.tboxNo)||[];a.push(x);all.set(t.tboxNo,a);const k=d.deptCode+':'+l.liCode,z=byMember.get(k)||[];z.push(t.tboxNo);byMember.set(k,z);}
 const controls=read(C).contests.filter(x=>CIDS.includes(x.contestId)),arch=read(ARCH).units,scopes=read(SCOPE).rows;
 A.deepEqual(controls.map(x=>[x.contestId,x.rows.length]).sort(),[[CIDS[0],242],[CIDS[1],194]]);A.ok(controls.every(x=>x.workbookSha256===proof.sources.workbookSHA256));
 const base=structuredClone(s),ids=new Set(fresh.map(u=>u.id));A.equal(ids.size,75);
 base.units=base.units.filter(u=>!ids.has(u.id));delete base.acceptance.extraExactSingleUnits;delete base.acceptance.extraExactSingleEvidence;
 for(const id of ids){if(base.scopedReference?.unitCodes)delete base.scopedReference.unitCodes[id];}
 A.equal(base.units.filter(u=>u.unitType==='village').length,124);A.equal(base.units.filter(u=>u.unitType==='combined').length,10);
 const used=new Set();
 for(const r of proof.rows){
  const CID=r.contest,V=voteIds(CID),raw=controls.find(x=>x.contestId===CID);A.ok(raw);const u=fresh.find(x=>x.id===r.id),a=arch.find(x=>x.reportingKey===r.key),rr=raw.rows.filter(x=>x.town===r.town&&names(x).includes(r.name));A.ok(u&&a);A.ok(rr.length&&rr.every(x=>names(x).length===1));
  A.equal(arch.filter(x=>x.townOfficial===r.town&&x.contestId===CID&&x.originalMembers.includes(r.name)).length,1);
  A.deepEqual([u.id,u.contestId,u.townOfficial,u.townCode,u.town,u.nameOfficial,u.name,u.unitType,u.sourceCode,u.sourceReportingKey,u.originalReportingKey,u.sourceGrain],[r.id,CID,r.town,r.townCode,r.displayTown,r.name,r.displayName,'village',null,r.key,r.key,'original_single_village_reporting_unit']);
  A.deepEqual([u.stationIds,u.sourceRows,u.printedVillageLabels,u.statistics,Object.fromEntries(u.votes)],[rr.map(x=>x.station),rr.flatMap(x=>x.rows),[r.name],r.stat,r.votes]);
  A.deepEqual([a.contestId,a.townOfficial,a.originalMembers,a.statisticsAfter,a.candidateVotesControlOnly,a.stationEvidence.map(x=>x.station)],[CID,r.town,[r.name],r.stat,r.votes,u.stationIds]);
  A.deepEqual(rr.map(x=>({contest:CID,town:x.town,station:x.station,members:names(x),votes:x.votes,statistics:x.statistics,rows:x.rows})),r.stations);
  A.deepEqual(u.stationEvidence.map(x=>[x.id,x.originalWorkbookSha256,x.worksheet,x.workbookRows]),rr.map(x=>[x.station,proof.sources.workbookSHA256,x.sheet,x.rows]));
  const code=r.referenceMapCode.slice(5),member=code.slice(0,3)+':'+code.slice(3);A.equal(r.referenceMapCode.slice(0,5),'10002');
  A.deepEqual([...new Set(byMember.get(member))].sort(),u.stationIds.slice().sort());
  for(const z of rr){A.ok(!used.has(z.station)&&!affected.includes(z.station));used.add(z.station);const p=all.get(z.station),q=scopes.find(x=>x.ballot==='mountain'&&x.reportingKey===r.key&&x.station===z.station);A.ok(p?.length&&q&&p.every(x=>x.name===r.name&&x.scope===r.name&&x.dept+':'+x.code===member));A.deepEqual(p,r.scopeProfiles[z.station]);A.deepEqual(p.map(x=>[x.dept,x.code,x.name,x.scope,x.archivedProfileNeighbor]),q.ballotProfileRows.map(x=>[x.deptCode,x.liCode,x.name,x.scope,x.neighbor]));}
  A.deepEqual(acc(rr,'statistics',F),r.stat);A.deepEqual(acc(rr,'votes',V),r.votes);A.equal(r.stat.valid_votes+r.stat.invalid_votes,r.stat.ballots_cast);A.ok(r.stat.ballots_cast<=r.stat.registered_voters);A.equal(Object.values(r.votes).reduce((n,v)=>n+v,0),r.stat.valid_votes);
  A.ok(s.units.filter(x=>x.id!==u.id&&x.contestId===CID).every(x=>!(x.stationIds||[]).some(st=>u.stationIds.includes(st))&&(x.townOfficial!==r.town||![x.nameOfficial,...(x.printedVillageLabels||[])].includes(r.name))));
  const town=raw.rows.filter(x=>x.town===r.town);A.deepEqual({statistics:acc(town,'statistics',F),votes:acc(town,'votes',V)},r.parent);
  A.deepEqual(Object.fromEntries(parent.rows.filter(x=>x.level==='town'&&x.town===r.displayTown&&V.includes(x.candidateId)).map(x=>[x.candidateId,x.votes])),r.parent.votes);
  if(s.scopedReference?.unitCodes?.[u.id])A.deepEqual(s.scopedReference.unitCodes[u.id],[r.referenceMapCode,r.displayName]);
 }
 for(const raw of controls){const CID=raw.contestId,V=voteIds(CID),p=proof.county[CID],c=parent.contests.find(x=>x.contest_id===CID);A.deepEqual(acc(raw.rows,'statistics',F),p.statistics);for(const k of F)A.equal(c[k],p.statistics[k]);A.deepEqual(acc(raw.rows,'votes',V),p.votes);for(const v of V)A.equal(parent.candidacies.find(x=>x.candidacy_id===v).votes,p.votes[v]);}
 A.deepEqual(F.map(f=>fresh.reduce((n,u)=>n+u.statistics[f],0)),[5608,4274,4151,123]);
 return {base,fresh,checks:75*6};
}
module.exports={check};
