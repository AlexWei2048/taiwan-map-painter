const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
const wayaoProof=require('../reports/research-handoffs/20261228-2004-pingtung-indigenous-wayao2/proof.json');
function wayaoOld(s){const r=wayaoProof.shards['10013:2004-legislative-'+s.ballot],z=r.rows[0],old={...s,coverage:r.originalCoverage,units:s.units.map(u=>u.id===z.unit.id?z.oldUnit:u)};delete old.pingtungWayaoIndigenousReference;a.deepEqual(s.units.find(u=>u.id===z.unit.id),{...z.oldUnit,unitType:'village'});a.deepEqual(s.coverage,{...r.originalCoverage,unresolvedUnits:r.originalCoverage.unresolvedUnits-1});a.deepEqual(s.pingtungWayaoIndigenousReference.unitCodes,{[z.unit.id]:z.geoId});return old;}
test('2004 Pingtung indigenous village rows retain explicit scope and only verified reference colors',()=>{
 for(const [b,n,m,t,held] of [['plains',387,359,32,9],['mountain',419,327,31,22]]){
  const d=M.datasets.find(x=>x.id==='2004-legislative-'+b);a.ok(d);const county=d.counties.find(q=>q.code==='10013');a.ok(county);
  const s=require('../'+county.file),p=C.shardGeometrySelection(G,s);
  a.equal(s.electionDate,'2004-12-11');a.equal(s.units.length,n);a.equal(s.coverage.status,'partial');a.equal(s.coverage.includedTowns,t);const old=wayaoOld(s);a.equal(old.units.filter(u=>u.unitType==='unresolved').length,held);a.equal(s.units.filter(u=>u.unitType==='unresolved').length,held-1);a.deepEqual(C.validate(s),[]);a.deepEqual(reconcile(s).issues,[]);
  a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);a.equal(p.date,'2011-01-01');const g=p.files.flatMap(f=>require('../'+f)),match=C.shardReferenceMatches(s,g);
  const op=C.shardGeometrySelection(G,old),of=op.files.flatMap(f=>require('../'+f)),om=C.shardReferenceMatches(old,of);a.equal(om.size,m);a.equal(match.size,m+1);a.deepEqual([...match].filter(([id])=>om.has(id)),[...om]);a.deepEqual([...match].filter(([id])=>!om.has(id)).map(([id,g])=>[id,g.id]),[[wayaoProof.shards['10013:2004-legislative-'+b].rows[0].unit.id,'10013170001']]);a.ok(s.units.filter(u=>u.unitType!=='village').every(u=>!match.has(u.id)));a.equal(C.shardCombinedReferences(s,g).size,0);
  a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2008-01-12'}).status,'boundary_pending');a.equal(C.shardGeometrySelection(G,{...s,ballot:'regional'}).status,'boundary_pending');
  const fake=structuredClone(s);fake.units[0].votes[0][1]++;a.ok(reconcile(fake).issues.length>0);
 }
});
test('2026-12-24 original replay resolves only seven complete ballot-town scopes',()=>{
 const R=require('../reports/research-handoffs/20261222-pingtung-2004-indigenous/20261224-replay.json');
 a.equal(R.noElectionDayBoundaryCertified,true);a.equal(Object.keys(R.sourceUrls).length,9);
 const idx=[15,11,9,10],fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 for(const [b,newN,nRaw,nMaps] of [['plains',8,8,0],['mountain',140,206,36]]){
  const s=require('../assets/village-elections/2004-legislative-'+b+'/10013.json'),p=R.ballots[b];
  a.equal(p.ids.length,newN);a.equal(p.rawStationEvidence.length,nRaw);a.equal(Object.keys(p.newMaps).length,nMaps);
  const raw=new Map(p.rawStationEvidence.map(r=>[JSON.stringify([r.printedStation,r.name,r.page]),r.raw]));a.equal(raw.size,nRaw);
  const found=s.units.filter(u=>p.ids.includes(u.id));a.equal(found.length,newN);
  const used=new Set();
  for(const u of found){
   const rows=u.sourceRows.map(k=>{const k0=JSON.stringify(k);a.ok(!used.has(k0));used.add(k0);a.ok(raw.has(k0));return raw.get(k0);});
   const tot=Array.from({length:16},(_,i)=>rows.reduce((n,r)=>n+r[i],0));
   a.deepEqual(u.votes.map(x=>x[1]),tot.slice(0,9));a.deepEqual(fields.map(k=>u.statistics[k]),idx.map(i=>tot[i]));
   a.equal(u.sourceCode,null);
   if(u.unitType!=='village')a.ok(!Object.hasOwn(p.newMaps,u.id));
  }
  a.equal(used.size,nRaw);
  for(const [town,q] of Object.entries(p.townProof)){
   const units=found.filter(u=>u.townOfficial===town);a.equal(units.length,q.villageGroups);
   a.deepEqual(fields.map(k=>units.reduce((n,u)=>n+u.statistics[k],0)),q.officialStatistics);
   a.deepEqual(Array.from({length:9},(_,i)=>units.reduce((n,u)=>n+u.votes[i][1],0)),Object.values(q.officialVotes));
   a.deepEqual(q.officialVotes,q.taiwanVotesTownVotes);
   a.deepEqual(q.sumPrintedRows.slice(0,9),q.sourcePage2TownTotals.slice(0,9));
   a.deepEqual(idx.map(i=>q.sumPrintedRows[i]),idx.map(i=>q.sourcePage2TownTotals[i]));
  }
  a.deepEqual(s.coverage.remainingTowns,b==='plains'?['屏东市']:['内埔乡','狮子乡']);
  const aliases=p.rawStationEvidence.filter(r=>r.printedStation!==r.regionalStation).map(r=>[r.printedStation,r.regionalStation]);
  a.deepEqual(aliases,b==='mountain'?[[37,77],[235,435]]:[]);
 }
});
test('two original raw town rosters are byte-identical in 13 official versions; unreadable codes stay gray',()=>{
 const R=require('../reports/research-handoffs/20261222-pingtung-2004-indigenous/20261224-map-raw-roster-proof.json');
 a.equal(R.noElectionDayBoundaryCertified,true);a.equal(R.sourcePins.length,13);
 a.deepEqual(R.undecodableCodes,{'10013050':['10013050012','10013050013'],'10013240':['10013240005']});
 for(const [tc,rows] of Object.entries(R.townSnapshotDigests)){a.equal(rows.length,13);a.equal(new Set(rows.map(x=>x[1])).size,1);a.equal(Object.keys(R.rawRosters[tc]).length,tc==='10013050'?30:8);}
 for(const [b,maps] of [['regional',361],['plains',359],['mountain',327]]){
  const s=require('../assets/village-elections/2004-legislative-'+b+'/10013.json'),r=R.ballots[b],geo=C.shardGeometrySelection(G,s),f=geo.files.flatMap(q=>require('../'+q)),m=C.shardReferenceMatches(s,f);
  a.deepEqual(C.validate(s),[]);a.deepEqual(reconcile(s).issues,[]);a.equal(geo.exactElectionDayBoundary,false);if(b==='regional'){const proof=require('../reports/research-handoffs/20261228-1995-2005-pingtung-wayao6/proof.json'),row=proof.shards['10013:2004-legislative-regional'].rows[0],old={...s};delete old.pingtungEarlyWayaoReference;const op=C.shardGeometrySelection(G,old),of=op.files.flatMap(q=>require('../'+q)),om=C.shardReferenceMatches(old,of),og=C.shardCombinedReferences(old,of),ng=C.shardCombinedReferences(s,f),ol=C.displayLocations(old,op,of,om,og,G),nl=C.displayLocations(s,geo,f,m,ng,G);
   a.equal(require('node:crypto').createHash('sha256').update(JSON.stringify(old)+'\n').digest('hex'),'5158bb15cd2300007da71f1138282298c9c3b9870d675a9efadc938bbf3a8022');a.equal(om.size,maps);a.equal(m.size,maps+1);a.deepEqual([...m].filter(([id])=>om.has(id)),[...om]);a.deepEqual([...nl],[...ol]);a.deepEqual([...ng],[...og]);a.deepEqual([...m].filter(([id])=>!om.has(id)).map(([id,g])=>[id,g.id]),[[row.unit.id,row.geoId]]);a.deepEqual(s.units.find(u=>u.id===row.unit.id),row.unit);a.equal(row.geoId,'10013170001');a.equal(m.get(row.unit.id).nameOfficial,'瓦窯村');a.equal(m.get(row.unit.id).exactElectionDayBoundary,false);
  }else{const old=wayaoOld(s),op=C.shardGeometrySelection(G,old),of=op.files.flatMap(q=>require('../'+q)),om=C.shardReferenceMatches(old,of);a.equal(om.size,maps);a.equal(m.size,maps+1);a.deepEqual([...m].filter(([id])=>om.has(id)),[...om]);a.deepEqual([...m].filter(([id])=>!om.has(id)).map(([id,g])=>[id,g.id]),[[wayaoProof.shards['10013:2004-legislative-'+b].rows[0].unit.id,'10013170001']]);}a.equal(r.newCount-r.oldCount,35);
  for(const [id,code] of Object.entries(r.newMaps)){
   const u=s.units.find(x=>x.id===id),g=m.get(id),p=R.rawRosters[u.townCode][code];
   a.equal(u.unitType,'village');a.equal(u.nameOfficial,p.decoded);a.equal(g.nameOfficial,p.decoded);a.equal(u.historicalHouseholdVillageCode,code);
   a.ok(!R.undecodableCodes[u.townCode].includes(code));a.ok(!p.decoded.includes('�'));
  }
 }
});
