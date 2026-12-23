const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),V=require('../history-village-core.js'),rec=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
const manifest=read('assets/village-elections/manifest.json'),registry=read('assets/village-geography.json'),proof=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof-expanded.json.gz'))));
const d=manifest.datasets.find(d=>d.id==='2004-president-regional');
test('2004 presidential original village records retain whole verified towns and exact references without reallocating judicial totals',()=>{
 let rows=0,votes=0,stats=0,maps=0,groups=0,checks=0;assert.equal(d.counties.length,25);
 for(const co of fs.readdirSync(path.join(__dirname,'../assets/village-elections/2004-president-regional'))){
  const s=read('assets/village-elections/2004-president-regional/'+co),r=rec.reconcile(s);assert.deepEqual(V.validate(s),[]);assert.deepEqual(r.issues,[],s.county);checks+=r.checks;
  const p=V.shardGeometrySelection(registry,s), features=p.files.flatMap(read),m=V.shardReferenceMatches(s,features);
  assert.equal(m.size,Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.penghuHistoricReferenceSupplement?.unitCodes||{}).length+Object.keys(s.taipeiPre2010ReferenceSupplement?.unitCodes||{}).length);
  if(m.size){assert.equal(p.exactElectionDayBoundary,false);assert.equal(p.date,'2011-01-01');}
  const combined=V.shardCombinedReferences(s,features);assert.equal(combined.size,s.countyCode==='09007'?6:0);if(s.countyCode==='09007'){assert.equal(s.units.filter(u=>u.unitType==='combined').length,7);assert.equal([...combined.values()].flatMap(g=>g.memberIds).length,15);assert.equal(s.units.filter(u=>!m.has(u.id)&&!combined.has(u.id)).length,1);}groups+=combined.size;
  rows+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.reduce((n,u)=>n+Object.values(u.statistics).filter(Number.isInteger).length,0);maps+=m.size;
 }
 assert.deepEqual([rows,votes,stats,maps,groups,checks],[6970,13940,27880,3394,6,36936]);
 assert.equal(proof.heldOriginalUnits,826);assert.equal(proof.heldOriginalUnits-read('assets/village-elections/2004-president-regional/09007.json').units.length,818);assert.equal(Object.keys(proof.orthographyAdjudications).length,32);assert.deepEqual(proof.initialAccepted.units,6287);
 const h=read('assets/history-president-2004.json'),j=h.judicialRecount;assert.deepEqual(h.national.candidate_totals.map(c=>c.votes),[6471970,6442452]);assert.deepEqual(j.candidateVotes,[6461177,6435614]);assert.equal(j.margin,25563);assert.equal(j.validVotesDerived,12896791);assert.equal(j.courtLocalVoteTables,null);assert.equal(j.courtCast,null);assert.equal(j.courtInvalid,null);assert.equal(h.national.valid_votes,12914422);assert.deepEqual(j.initialNational,proof.initialNational);
});
test('2004 presidential audit rejects changed original figures, geographic scope, references and lower-level recount claim',()=>{
 const readSample=()=>read('assets/village-elections/2004-president-regional/63000.json');
 for(const mutate of [s=>s.units[0].votes[0][1]++,s=>s.units[0].statistics.valid_votes++,s=>s.units[0].nameOfficial='錯誤里',s=>s.units[0].archiveReportingKey='wrong',s=>delete s.historicalReferenceScope.unitCodes[Object.keys(s.historicalReferenceScope.unitCodes)[0]],s=>s.judicialRecountLowerLevelAvailable=true,s=>s.coverage.excludedOriginalUnits+=1,s=>{const u=s.units.find(u=>u.nccuNameVariant);u.nccuNameVariant.nccuName='wrong'}]){
  const s=readSample();mutate(s);assert.ok(rec.reconcile(s).issues.some(i=>i.state==='conflict'));
 }
});

test('2004 Lienchiang preserves whole original groups and rejects altered membership, figures or NCCU source label',()=>{for(const change of [s=>s.units[1].referenceMemberNames.pop(),s=>s.units[1].votes[0][1]++,s=>s.units[1].nccuOriginalLabel='錯誤',s=>s.historicalReferenceScope.combinedCodes[Object.keys(s.historicalReferenceScope.combinedCodes)[0]].pop()]){const s=read('assets/village-elections/2004-president-regional/09007.json');change(s);assert.ok(rec.reconcile(s).issues.some(x=>x.state==='conflict'));}});

test('2004 Neihu preserves all 37 original code records and six corrected labels with independent exact roster values',()=>{
 const s=read('assets/village-elections/2004-president-regional/63000.json'),p=read('reports/research-handoffs/20261223-president2004-neihu-roster-adjudication/proof.json');
 const rows=s.units.filter(u=>u.townCode==='63000100'),r=rec.reconcile(s);assert.deepEqual(r.issues,[]);assert.equal(rows.length,37);assert.equal(p.sixFieldChecks,222);assert.equal(p.adjudicatedLabelCount,6);
 assert.deepEqual(rows.filter(u=>u.neihuRosterAdjudication.originalNameAdjudicated).map(u=>[u.originalReportingCode,u.neihuRosterAdjudication.originalCECName,u.nameOfficial]),[['0285','週美里','安泰里'],['0286','行善里','週美里'],['0287','石潭里','行善里'],['0288','湖興里','石潭里'],['0289','湖元里','湖興里'],['0290','東湖里','湖元里']]);
 assert.deepEqual(s.coverage.remainingTowns,[]);assert.equal(s.judicialRecountLowerLevelAvailable,false);
 for(const mut of [u=>u.nameOfficial=u.neihuRosterAdjudication.originalCECName,u=>u.neihuRosterAdjudication.originalCECName='wrong',u=>u.neihuRosterAdjudication.sameYearRosterCode='9999',u=>u.votes[0][1]++]){
  const x=structuredClone(s),u=x.units.find(u=>u.originalReportingCode==='0285'&&u.townCode==='63000100');mut(u);assert.ok(rec.reconcile(x).issues.some(i=>i.state==='conflict'));
 }
});

test('2004 Taichung preserves 43 original rows and corrects only archive parent assignment, never numbers',()=>{
 const p=read('reports/research-handoffs/20261223-2004-taichung-parent-roster/preflight.json'),crypto=require('node:crypto');assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../reports/research-handoffs/20261223-2004-taichung-parent-roster/preflight.json'))).digest('hex'),proof.taichungParentAdjudication.sha256);assert.equal(p.newUnits,43);assert.equal(p.newReferences,42);
 for(const [scope,x]of Object.entries(p.rows)){const [co,town]=scope.split(':');const s=read('assets/village-elections/2004-president-regional/'+co+'.json'),units=s.units.filter(u=>u.townOfficial===town),geo=V.shardGeometrySelection(registry,s),maps=V.shardReferenceMatches(s,geo.files.flatMap(read));assert.equal(units.length,x.rows.length);assert.deepEqual(rec.reconcile(s).issues,[]);
  for(const r of x.rows){const u=units.find(u=>u.originalReportingCode===r.code);assert.ok(u);assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);assert.equal(maps.get(u.id)?.id??null,r.mapId);assert.equal(geo.exactElectionDayBoundary,false)}
 }
 const s=read('assets/village-elections/2004-president-regional/10006.json'),u=s.units.find(u=>u.nameOfficial==='和盛村');assert.equal(u.townOfficial,'石岡鄉');assert.match(u.archiveReportingKey,/:015:0289$/);assert.match(u.profileArchiveReportingKey,/:014:0289$/);
 u.archiveTownCodeAdjudication.officialTown='外埔鄉';assert.ok(rec.reconcile(s).issues.some(x=>x.field==='original_archive_parent_adjudication'));assert.deepEqual(read('assets/village-elections/2004-president-regional/10019.json').coverage.remainingTowns,['西區']);
});
