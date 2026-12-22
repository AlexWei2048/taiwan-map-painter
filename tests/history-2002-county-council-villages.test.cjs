const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
const source=JSON.parse(zlib.gunzipSync(fs.readFileSync('reports/research-handoffs/20261222-2002-county-council-preflight/preflight-tv.json.gz')));
test('2002 election-day three council ballots preserve actual official source scope, every published candidate vote and partial printed statistics',()=>{
 let units=0,cells=0,known=0,missing=0,partial=0,maps=0,regional=0,parents=0;const keys=new Set();
 for(const d of m.datasets.filter(x=>x.id.startsWith('2002-council-')))for(const entry of d.counties.filter(e=>!['63000','64000'].includes(e.code))){
  const s=require('../'+entry.file);assert.deepEqual(C.validate(s),[]);assert.equal(s.electionDate,'2002-01-26');
  const q=R.reconcile(s);assert.ok(q.checks>0);assert.deepEqual(q.issues.filter(i=>i.state==='conflict'),[]);
  const plan=C.shardGeometrySelection(g,s),ref=plan.files.flatMap(f=>require('../'+f)); const matches=C.shardReferenceMatches(s,ref);maps+=matches.size;assert.equal(matches.size,Object.keys(s.historicalReferenceScope.unitCodes).length);
  for(const u of s.units){units++;cells+=u.votes.length;known+=Object.values(u.statistics).filter(Number.isSafeInteger).length;missing+=Object.values(u.statistics).filter(x=>x===null).length;const k=s.ballot+'|'+u.contestId+'|'+u.townCode;keys.add(k);
   if(u.statisticsCoverage==='partial_original'){partial++;assert.equal(u.originalMissingStatisticsAsPrinted,'--');if(u.statistics.valid_votes===null){assert.ok(u.votes.every(([,n])=>n===0));const v=C.result(u,s.candidates);assert.notEqual(v.status,'zero-votes');assert.equal(v.leaders.length,0);}}
   if(s.ballot==='regional'){regional++;assert.ok(u.originalReportingKey&&(s.coverageScope==='matsu2002_official_station_scope_corrected'?u.sourceGrain==='explicit_station_village_mapping':u.directCECOriginalVillageVotesCrosschecked));}else assert.equal(u.originalReportingKey,null);
   assert.equal(u.sourceCode,null);
  }parents+=q.checks;
 }
 assert.deepEqual([keys.size,units,cells,known,missing,partial,maps,regional],[649,12009,97921,36969,11067,3027,4316,4866]);assert.ok(parents>0);assert.equal(source.bad.length,139);
});
test('Historical 2002 scope gate rejects altered dates, unknown source keys or candidate votes',()=>{
 const d=m.datasets.find(x=>x.id==='2002-council-regional'),s=require('../'+d.counties.find(x=>x.code==='10002').file);
 assert.equal(C.shardGeometrySelection(g,{...s,electionDate:'2002-12-07'}).status,'boundary_pending');
 const u=structuredClone(s);u.units[0].originalReportingKey='bad';assert.ok(R.reconcile(u).issues.some(x=>x.state==='conflict'));
 const v=structuredClone(s);v.units[0].votes[0][1]+=1;assert.ok(C.validate(v).length&&R.reconcile(v).issues.some(x=>x.state==='conflict'));
});
