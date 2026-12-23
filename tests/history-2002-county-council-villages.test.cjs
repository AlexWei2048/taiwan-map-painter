const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
const source=JSON.parse(zlib.gunzipSync(fs.readFileSync('reports/research-handoffs/20261222-2002-county-council-preflight/preflight-tv.json.gz')));
test('2002 election-day three council ballots preserve actual official source scope, every published candidate vote and partial printed statistics',()=>{
 let units=0,cells=0,known=0,missing=0,partial=0,maps=0,regional=0,parents=0;const keys=new Set();
 for(const d of m.datasets.filter(x=>x.id.startsWith('2002-council-')))for(const entry of d.counties.filter(e=>!['63000','64000'].includes(e.code))){
  const s=require('../'+entry.file);assert.deepEqual(C.validate(s),[]);assert.equal(s.electionDate,'2002-01-26');
  const q=R.reconcile(s);assert.ok(q.checks>0);assert.deepEqual(q.issues.filter(i=>i.state==='conflict'),[]);
  const plan=C.shardGeometrySelection(g,s),ref=plan.files.flatMap(f=>require('../'+f)); const matches=originalReferenceMatches(C,s,ref);maps+=matches.size;assert.equal(matches.size,Object.keys(s.historicalReferenceScope.unitCodes).length);
  for(const u of s.units){units++;cells+=u.votes.length;known+=Object.values(u.statistics).filter(Number.isSafeInteger).length;missing+=Object.values(u.statistics).filter(x=>x===null).length;const k=s.ballot+'|'+u.contestId+'|'+u.townCode;keys.add(k);
   if(u.statisticsCoverage==='partial_original'){partial++;assert.equal(u.originalMissingStatisticsAsPrinted,'--');if(u.statistics.valid_votes===null){assert.ok(u.votes.every(([,n])=>n===0));const v=C.result(u,s.candidates);assert.notEqual(v.status,'zero-votes');assert.equal(v.leaders.length,0);}}
   if(s.ballot==='regional'){regional++;if(s.coverageScope==='council2002_changhua_nccu_tv_parent_checked'){assert.equal(s.countyCode,'10007');assert.equal(u.originalReportingKey,null);assert.equal(u.directCECOriginalVillageVotesCrosschecked,false);assert.equal(u.taiwanVotesVillageVotesCrosschecked,true);}else assert.ok(u.originalReportingKey&&(s.coverageScope==='matsu2002_official_station_scope_corrected'?u.sourceGrain==='explicit_station_village_mapping':u.directCECOriginalVillageVotesCrosschecked));}else assert.equal(u.originalReportingKey,null);
   assert.equal(u.sourceCode,null);
  }parents+=q.checks;
 }
 assert.deepEqual([keys.size,units,cells,known,missing,partial,maps,regional],[725,13980,113407,43090,12830,3539,5877,5452]);assert.ok(parents>0);assert.equal(source.bad.length,139);
});
test('Historical 2002 scope gate rejects altered dates, unknown source keys or candidate votes',()=>{
 const d=m.datasets.find(x=>x.id==='2002-council-regional'),s=require('../'+d.counties.find(x=>x.code==='10002').file);
 assert.equal(C.shardGeometrySelection(g,{...s,electionDate:'2002-12-07'}).status,'boundary_pending');
 const u=structuredClone(s);u.units[0].originalReportingKey='bad';assert.ok(R.reconcile(u).issues.some(x=>x.state==='conflict'));
 const v=structuredClone(s);v.units[0].votes[0][1]+=1;assert.ok(C.validate(v).length&&R.reconcile(v).issues.some(x=>x.state==='conflict'));
});

test('2002 same-day council village names and original code offsets preserve 854 independently mapped whole records',()=>{
 const p=require('../reports/research-handoffs/20261223-2002-council-same-day-map-candidate.json');let count=0,votes=0,stats=0,leaders=0,ties=0;
 for(const [co,rec] of Object.entries(p.counties)){const t=require('../assets/village-elections/2002-township-regional/'+co+'.json'),s=require('../assets/village-elections/2002-council-regional/'+co+'.json'),plan=C.shardGeometrySelection(g,s),ref=plan.files.flatMap(f=>require('../'+f)),matches=originalReferenceMatches(C,s,ref);assert.deepEqual(C.validate(s),[]);assert.equal(plan.exactElectionDayBoundary,false);
  assert.ok(t.provenance.some(x=>x.sha256===rec.townshipSource.sha256));assert.ok(s.provenance.some(x=>x.sha256===rec.councilSource.sha256));
  for(const town of rec.towns){const cu=s.units.filter(u=>u.townCode===town.tc),tu=t.units.filter(u=>u.townCode===town.tc);assert.equal(cu.length,tu.length);assert.equal(new Set(cu.map(u=>u.contestId)).size,1);const by=new Map(tu.map(u=>[u.nameOfficial,u]));assert.equal(by.size,tu.length);for(const u of cu){const x=by.get(u.nameOfficial);assert.ok(x);assert.equal(Number(x.originalReportingCode)-Number(u.originalReportingCode),town.off);assert.equal(u.originalCECRISTownCode,town.tc);assert.ok(u.directCECOriginalVillageVotesCrosschecked);}
   for(const [id,tid,mid,name,nv,ns] of town.rows){const u=cu.find(x=>x.id===id),x=tu.find(x=>x.id===tid),f=matches.get(id);assert.equal(u.nameOfficial,name);assert.equal(x.nameOfficial,name);assert.equal(t.historicalReferenceScope.unitCodes[tid],mid);assert.equal(f.id,mid);assert.equal(f.townId,town.tc);assert.equal(u.boundaryStatus,'missing');assert.equal(u.votes.length,nv);assert.equal(Object.values(u.statistics).filter(Number.isSafeInteger).length,ns);const z=C.result(u,s.candidates);assert.ok(['record','tie'].includes(z.status));if(z.leaders.length===1)leaders++;else ties++;count++;votes+=nv;stats+=ns;}
  }
 }assert.deepEqual([count,votes,stats,leaders,ties],[854,13665,3416,849,5]);
});
