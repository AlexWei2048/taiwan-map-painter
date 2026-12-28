const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json');
const P=require('../reports/research-handoffs/20261224-president2004-broad-ris-reference/proof.json');
// Preserve the original proof scope; the independent 46-map supplement is separately verified.
const read=p=>{const d=JSON.parse(fs.readFileSync(p));if(d?.earlyCentralGlyphReference)delete d.earlyCentralGlyphReference;if(d?.pingtungEarlyWayaoReference)delete d.pingtungEarlyWayaoReference;if(d?.westNorth2004HistoricalReference)delete d.westNorth2004HistoricalReference;return d;};const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
test('672 independent whole-town bracketed source references, 50 new displays, 622 existing display upgrades, no vote rewrites',()=>{
 let n=0,net=0,upgrade=0,votes=0,stats=0;
 for(const [co,x] of Object.entries(P.counties)){
  const s=read(x.file),prior=structuredClone(s),plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(read),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),di=C.displayLocations(s,plan,f,m,g,G);
  a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.date,'2011-01-01');a.equal(sha(fs.readFileSync(plan.files[0])),x.geometrySHA256);
  const later=co==='10015'?2:0; a.deepEqual([m.size,di.size,m.size+di.size+g.size],[x.afterRuntime.strict+later,x.afterRuntime.displayOnly,x.afterRuntime.total+later]); if(later){const extra=require('../reports/research-handoffs/20261225-hualien-early-shared-retrace/proof.json').cases['2004-president-regional'];for(const r of extra.rows)a.equal(m.get(r.unit.id)?.id,r.geoId);}
  if(co==='10013'){const full=JSON.parse(fs.readFileSync(x.file)),proof=require('../reports/research-handoffs/20261228-1995-2005-pingtung-wayao6/proof.json'),row=proof.shards['10013:2004-president-regional'].rows[0],restored={...full};delete restored.pingtungEarlyWayaoReference;if(restored.earlyCentralGlyphReference)delete restored.earlyCentralGlyphReference;
   a.deepEqual(restored,s);a.equal(sha(Buffer.from(JSON.stringify(restored)+'\n')),'f028edc07981fa5745390750b21f3fe757481abea43f8032f5c1fd8da1917ada');a.deepEqual(R.reconcile(full).issues,[]);const np=C.shardGeometrySelection(G,full),nf=np.files.flatMap(read),nm=C.shardReferenceMatches(full,nf),ng=C.shardCombinedReferences(full,nf),ndi=C.displayLocations(full,np,nf,nm,ng,G);a.equal(np.exactElectionDayBoundary,false);a.deepEqual([m.size,di.size,m.size+di.size+g.size,nm.size,ndi.size,nm.size+ndi.size+ng.size],[307,121,428,308,121,429]);a.deepEqual([...nm].filter(([id])=>m.has(id)),[...m]);a.deepEqual([...ndi],[...di]);a.deepEqual([...ng],[...g]);a.deepEqual([...nm].filter(([id])=>!m.has(id)).map(([id,g])=>[id,g.id]),[[row.unit.id,row.geoId]]);a.deepEqual(full.units.find(u=>u.id===row.unit.id),row.unit);a.equal(row.geoId,'10013170001');a.equal(nm.get(row.unit.id).nameOfficial,'瓦窯村');a.equal(nm.get(row.unit.id).exactElectionDayBoundary,false);}

  for(const [id,ref] of Object.entries(x.added)){
   const u=s.units.find(u=>u.id===id),old=prior.units.find(u=>u.id===id);
   a.equal(m.get(id)?.id,ref.mapId);a.equal(u.tallyBasis,'initial_opening_2004_03_20');a.equal(u.boundaryStatus,'missing');a.equal(u.comparability,'unverified');a.equal(u.votes.reduce((n,v)=>n+v[1],0),u.statistics.valid_votes);a.equal(u.votes.length,2);a.equal(u.statistics.valid_votes+u.statistics.invalid_votes,u.statistics.ballots_cast);
   delete old.historicalHouseholdVillageCode;delete old.sameYearLegislativeUnitId;delete old.historicalHouseholdVillageCodeEvidence;delete prior.historicalReferenceScope.unitCodes[id];n++;votes+=2;stats+=4;
  }
  a.equal(sha(Buffer.from(JSON.stringify(prior)+'\n')),x.sourceSHA256,co);
  const bad=structuredClone(s);bad.historicalReferenceScope.unitCodes[Object.keys(x.added)[0]]='invented';a.ok(R.reconcile(bad).issues.length);
  net+=x.afterRuntime.total-x.priorRuntime.total;upgrade+=x.priorRuntime.displayOnly-x.afterRuntime.displayOnly;
 }
 a.deepEqual([n,net,upgrade,votes,stats],[672,50,622,1344,2688]);
});
