const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const {priorSanchong}=require('./helpers/sanchong2005-proof.cjs');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('2002 and 2005 township chief village returns preserve original scope and only verified historical reference colors',()=>{
 for(const [year,n,v,m,held] of [[2002,5577,16396,2769,403],[2005,5991,15484,2949+81+525,75]]){
  const d=M.datasets.find(x=>x.id===year+'-township-regional');a.ok(d);a.equal(d.counties.length,18);a.equal(d.unitCount,n);a.equal(d.candidateVoteCells,v);
  let count=0,h=0,derived=0;for(const e of d.counties){const s=require('../'+e.file);a.deepEqual(C.validate(s),[],e.file);a.deepEqual(reconcile(s).issues,[],e.file);const p=C.shardGeometrySelection(G,s),codes=s.historicalReferenceScope.unitCodes;
   const g=p.files.flatMap(x=>require('../'+x)),r=originalReferenceMatches(C,s,g);a.equal(r.size,Object.keys(codes).length,e.file);count+=r.size;h+=s.coverage.excludedOriginalUnits;
   a.equal(p.status,r.size?'historical_reference':'boundary_pending');if(r.size){a.equal(p.exactElectionDayBoundary,false);a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2004-12-11'}).status,'boundary_pending');a.ok(s.units.filter(x=>x.unitType!=='village').every(x=>!r.has(x.id)));}
   for(const u of s.units)if(u.invalidVotesBasis==='derived_from_printed_cast_minus_valid'){derived++;a.equal(u.statistics.invalid_votes,0);a.equal(u.statistics.ballots_cast,u.statistics.valid_votes);}
   if(s.units.length){const bad=structuredClone(s);bad.units[0].votes[0][1]++;a.ok(reconcile(bad).issues.length>0);}
  }a.equal(count,m);a.equal(h,held);a.equal(derived,year===2002?31:0);
 }
});

test('2005 Jinshan official two-ballot full roster links all 15 whole village references with no vote changes',()=>{
 const proof=require('../reports/research-handoffs/20261223-2005-jinshan-same-day-town-map.json'),t0=require('../assets/village-elections/2005-township-regional/10001.json'),t=priorSanchong(require('./helpers/banqiao-township2005-proof.cjs').priorBanqiaoTownship(require('./helpers/zhonghe-township2005-proof.cjs').priorZhongheTownship(require('./helpers/yonghe-township2005-proof.cjs').priorYongheTownship(require('./helpers/shulin-township2005-proof.cjs').priorShulinTownship(require('./helpers/ruifang-township2005-proof.cjs').priorRuifangTownship(require('./helpers/zhonghe-topology-township2005-proof.cjs').priorZhongheTopologyTownship(require('./helpers/pinglin-township2005-proof.cjs').priorPinglinTownship(t0)))))))),m=require('../assets/village-elections/2005-mayor-regional/10001.json'),p=C.shardGeometrySelection(G,{...t,westNorth2004HistoricalReference:undefined}),g=p.files.flatMap(x=>require('../'+x)),matches=C.shardReferenceMatches({...t,westNorth2004HistoricalReference:undefined},g);
 a.equal(proof.exactElectionDayBoundary,false);a.equal(proof.rows.length,15);a.equal(t.units.filter(u=>u.townCode===proof.townCode).length,15);a.equal(m.units.filter(u=>u.townCode===proof.townCode).length,15);a.equal(matches.size,266+123);
 for(const row of proof.rows){const u=t.units.find(x=>x.id===row.townshipId),v=m.units.find(x=>x.id===row.mayorId);a.equal(u.nameOfficial,row.nameOfficial);a.equal(v.nameOfficial,row.nameOfficial);a.equal(u.originalReportingCode,v.originalReportingCode);a.deepEqual(u.votes,row.townshipVotes);a.deepEqual(v.votes,row.mayorVotes);a.deepEqual(u.statistics,row.townshipStatistics);a.deepEqual(v.statistics,row.mayorStatistics);a.equal(m.historicalReferenceScope.unitCodes[v.id],row.referenceId);a.equal(matches.get(u.id).id,row.referenceId);a.equal(u.boundaryStatus,'missing');a.equal(C.result(u,t.candidates).status,'record');}
 a.deepEqual(reconcile(t0),reconcile(t));a.deepEqual(reconcile(t).issues,[]);
});

