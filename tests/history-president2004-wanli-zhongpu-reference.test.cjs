const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json');
const P=require('../reports/research-handoffs/20261224-president2004-wanli-zhongpu-reference/proof.json');
const broad=require('../reports/research-handoffs/20261224-president2004-broad-ris-reference/proof.json');
const read=p=>{const d=JSON.parse(fs.readFileSync(p));if(d?.westNorth2004HistoricalReference)delete d.westNorth2004HistoricalReference;return d;};const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
test('2004 Wanli and Zhongpu authentic original returns get 29 bracketed reference links, no changes to votes or judicial totals',()=>{
 let n=0,newDisplay=0,upgraded=0;
 for(const [co,x] of Object.entries(P.counties)){
  const s=read(x.file),prior=structuredClone(s),plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(read),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),display=C.displayLocations(s,plan,f,m,g,G);
  a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.date,'2011-01-01');a.equal(sha(fs.readFileSync(plan.files[0])),x.geometrySHA256);
  const next=broad.counties[co];a.deepEqual(next.priorRuntime,x.afterRuntime);a.deepEqual([m.size,display.size,m.size+display.size+g.size],[next.afterRuntime.strict,next.afterRuntime.displayOnly,next.afterRuntime.total]);for(const id of Object.keys(next.added)){const u=prior.units.find(u=>u.id===id);delete u.historicalHouseholdVillageCode;delete u.sameYearLegislativeUnitId;delete u.historicalHouseholdVillageCodeEvidence;delete prior.historicalReferenceScope.unitCodes[id];}a.equal(x.afterRuntime.total-x.priorRuntime.total,co==='10001'?9:0);
  for(const [id,ref] of Object.entries(x.added)){
   const u=s.units.find(u=>u.id===id);a.equal(m.get(id)?.id,ref.mapId);a.equal(u.nameOfficial,ref.name);a.equal(u.townCode,ref.townCode);a.equal(u.tallyBasis,'initial_opening_2004_03_20');a.equal(u.boundaryStatus,'missing');a.equal(u.comparability,'unverified');a.equal(u.votes.reduce((n,v)=>n+v[1],0),u.statistics.valid_votes);
   const v=prior.units.find(u=>u.id===id);delete v.historicalHouseholdVillageCode;delete v.sameYearLegislativeUnitId;delete v.historicalHouseholdVillageCodeEvidence;delete prior.historicalReferenceScope.unitCodes[id];n++;
  }
  // Source bytes are original compact JSON; stripping only reference fields must restore them.
  a.equal(sha(Buffer.from(JSON.stringify(prior)+'\n')),x.sourceSHA256);
  const id=Object.keys(x.added)[0],bad=structuredClone(s);bad.historicalReferenceScope.unitCodes[id]='invented';a.ok(R.reconcile(bad).issues.length);newDisplay+=x.afterRuntime.total-x.priorRuntime.total;upgraded+=x.priorRuntime.displayOnly-x.afterRuntime.displayOnly;
 }
 a.deepEqual([n,newDisplay,upgraded],[29,9,20]);
});
