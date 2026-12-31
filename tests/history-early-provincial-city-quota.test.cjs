const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs/promises'),path=require('node:path'),C=(()=>{const fsSync=require('node:fs'),M=require('node:module'),file=require.resolve('../history-coverage.js'),src=fsSync.readFileSync(file,'utf8'),call='   appendProvincialLegalQuotaOriginal(result,d,await readPath(provincialLegalQuotaPath),norm);\n';assert.equal(src.split(call).length,2,'invert exactly one new legal scope; keep old original-source regression');const inverse=new M(file,module);inverse.filename=file;inverse.paths=module.paths;inverse._compile(src.replace(call,''),file);return inverse.exports})(),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..');const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
for(const year of [1989,1994])test('regional provincial quotas '+year+' distinguish known values and original notice',async()=>{const x=await C.loadExpansionCoverage('provincial-council',year,norm,fetcher),m=x.all.metrics.find(m=>m.key==='reserved_seats_regional');assert.deepEqual([m.complete,m.total],[21,21]);assert.equal(x.all.earlyStatutoryQuotaEvidence.reduce((n,r)=>n+r.womenReservedSeats,0),9);assert.equal(x.all.metrics.find(m=>m.key==='reserved_seats_original_notice').complete,year===1989?9:0);assert.equal(x.counties.filter(e=>e.earlyStatutoryQuotaEvidence?.length===1).length,21);});
test('1989 Kaohsiung city quota, keep Taipei evidence and resolve only official vote conflicts',async()=>{const x=await C.loadEarlyLocalCoverage('council',1989,norm,fetcher),e=x.counties.find(e=>e.county==='原高雄市');assert.deepEqual(e.earlyStatutoryQuotaEvidence.map(r=>r.womenReservedSeats),[1,1,1,0,1,1]);assert.equal(e.status,'partial_verified');assert.equal((e.earlyAuditGaps||[]).filter(g=>g.status==='conflict'&&g.field==='votes').length,0);assert.equal(e.city1989Evidence.record.districts[0].statutory_womens_quota,null);assert.equal(x.counties.find(e=>e.county==='台北市').taipei1989TurnoutEvidence.actualBallotsCast,1215160);});

test('1989 preserves explicit original-positive values, never upgrades a blank to an original zero',async()=>{
 const x=await C.loadExpansionCoverage('provincial-council',1989,norm,fetcher);
 const has=x.counties.filter(e=>e.metrics.find(m=>m.key==='reserved_seats_original_notice').complete===1);
 assert.equal(has.length,9);
 assert.ok(has.every(e=>e.earlyStatutoryQuotaEvidence[0].womenReservedSeats===1));
 const city=await C.loadEarlyLocalCoverage('council',1989,norm,fetcher),e=city.counties.find(e=>e.county==='原高雄市');
 const m=e.metrics.find(m=>m.key==='reserved_seats_original_notice');
 assert.deepEqual([m.complete,m.total],[5,6]);
 const blank=e.earlyStatutoryQuotaEvidence.find(r=>r.district===4);
 assert.equal(blank.womenReservedSeats,0);assert.equal(blank.originalNotice,null);
 assert.ok(e.earlyStatutoryQuotaEvidence.filter(r=>r.district!==4).every(r=>r.originalNotice.value===1));
});
test('tampered original positive district or invented zero rejects the published overlay',async()=>{
 for(const change of [p=>{p.positiveRows[0].actual=0},p=>{p.positiveRows.find(x=>x.scopeAsPrinted==='高雄市第1選舉區').scopeAsPrinted='高雄市第4選舉區'}]){
  const altered=async url=>{const a=await fetcher(url);return {ok:a.ok,json:async()=>{const p=await a.json();if(url.includes('1989-september-original-seat-announcement/independent-replay.json'))change(p);return p;}}};
  await assert.rejects(()=>C.loadExpansionCoverage('provincial-council',1989,norm,altered),/1989.*婦保|1989.*妇保/);
 }
});

test('task audit clears only the nine explicitly reprinted regional source rows',async()=>{
 const E=require('../scripts/audit_data_completeness_expansion.cjs');
 for(const [year,n] of [[1989,13],[1994,22]]){
  const x=await C.loadExpansionCoverage('provincial-council',year,norm,fetcher),v=E.scanExpansionCoverage(x);
  const pending=v.issues.filter(r=>r.fields==='reserved_seats_original_notice');
  assert.equal(pending.length,n);
  assert.equal(pending.find(r=>r.level==='national').status,year===1989?'partial':'unverified');
  const kin=v.issues.find(r=>r.fields==='historical_boundary');assert.ok(kin);
 }
});
