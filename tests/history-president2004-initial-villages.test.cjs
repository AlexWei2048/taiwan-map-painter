const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),V=require('../history-village-core.js'),rec=require('../scripts/village-reconciliation.cjs');
// This file pins the original pre-supplement proof scope; the independently validated 46-map supplement is tested in history-2004-2005-central-glyph-reference.test.cjs.
const read=p=>{const d=JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));if(d?.earlyCentralGlyphReference)delete d.earlyCentralGlyphReference;if(d?.pingtungEarlyWayaoReference)delete d.pingtungEarlyWayaoReference;if(d?.westNorth2004HistoricalReference)delete d.westNorth2004HistoricalReference;return d;};
const manifest=read('assets/village-elections/manifest.json'),registry=read('assets/village-geography.json'),proof=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof-expanded.json.gz'))));
const d=manifest.datasets.find(d=>d.id==='2004-president-regional');
test('2004 bracketed roster audit hashes raw bytes after legislative parsed-cache reuse in a single process',()=>{
 for(const co of ['10006','10001']){
  const legislative=read('assets/village-elections/2004-legislative-regional/'+co+'.json'),president=read('assets/village-elections/2004-president-regional/'+co+'.json');
  assert.deepEqual(rec.reconcile(legislative).issues,[]);
  assert.deepEqual(rec.reconcile(president).issues,[]);
 }
});

test('2004 presidential original village records retain whole verified towns and exact references without reallocating judicial totals',()=>{
 let rows=0,votes=0,stats=0,maps=0,groups=0,checks=0;assert.equal(d.counties.length,25);
 for(const co of fs.readdirSync(path.join(__dirname,'../assets/village-elections/2004-president-regional'))){
  const s=read('assets/village-elections/2004-president-regional/'+co),r=rec.reconcile(s);assert.deepEqual(V.validate(s),[]);assert.deepEqual(r.issues,[],s.county);checks+=r.checks;
  const p=V.shardGeometrySelection(registry,s), features=p.files.flatMap(read),m=V.shardReferenceMatches(s,features);
  assert.equal(m.size,Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.penghuHistoricReferenceSupplement?.unitCodes||{}).length+Object.keys(s.taipeiPre2010ReferenceSupplement?.unitCodes||{}).length+Object.keys(s.chiayi2004HistoricalReferenceSupplement?.unitCodes||{}).length+(s.penghuShiliReferenceSupplement?1:0)+(s.countyCode==='10015'?2:0));
  if(s.penghuShiliReferenceSupplement){const q=s.penghuShiliReferenceSupplement;assert.equal(s.countyCode,'10016');assert.equal(q.unitId,'10:016:00:010:0031');assert.equal(q.mapId,'10016010031');assert.equal(m.get(q.unitId)?.id,q.mapId);}
  if(m.size){assert.equal(p.exactElectionDayBoundary,false);assert.equal(p.date,s.chiayi2004HistoricalReferenceSupplement?'2006-03-11':'2011-01-01');}
  const combined=V.shardCombinedReferences(s,features);assert.equal(combined.size,s.countyCode==='09007'?6:0);if(s.countyCode==='09007'){assert.equal(s.units.filter(u=>u.unitType==='combined').length,7);assert.equal([...combined.values()].flatMap(g=>g.memberIds).length,15);assert.equal(s.units.filter(u=>!m.has(u.id)&&!combined.has(u.id)).length,1);}groups+=combined.size;
  rows+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.reduce((n,u)=>n+Object.values(u.statistics).filter(Number.isInteger).length,0);maps+=m.size;
 }
 assert.deepEqual([rows,votes,stats,maps,groups,checks],[7772,15544,31088,5075,6,43419]);
 assert.equal(proof.heldOriginalUnits,24);assert.equal(proof.heldOriginalUnits-read('assets/village-elections/2004-president-regional/09007.json').units.length,16);assert.equal(Object.keys(proof.orthographyAdjudications).length,40);assert.deepEqual(proof.initialAccepted.units,6287);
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

test('2004 Taichung West 23 independent original village rows and 22 references, two duplicate labels stay outside production',()=>{
 const s=read('assets/village-elections/2004-president-regional/10019.json'),p=read('reports/research-handoffs/20261223-2004-taichung-west-partial/proof.json'),units=s.units.filter(u=>u.townCode==='10019040');
 assert.equal(units.length,23);assert.equal(s.coverage.excludedOriginalUnits,2);assert.deepEqual(s.coverage.remainingTowns,['西區']);assert.deepEqual(rec.reconcile(s),{checks:1135,issues:[]});
 const plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));assert.equal(m.size,174);assert.equal(plan.exactElectionDayBoundary,false);
 for(const u of units){const r=p.admitted[u.originalReportingCode];assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.votes.map(x=>x[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);assert.equal(m.get(u.id)?.id??null,r.mapId);}
 assert.equal(units.filter(u=>m.has(u.id)).length,22);assert.ok(!units.some(u=>['0039','0050'].includes(u.originalReportingCode)));assert.deepEqual(p.heldCombined,[3001,3510,8239,6632,6511,121]);
 for(const change of [x=>x.units.at(-1).votes[0][1]++,x=>x.units.at(-1).nameOfficial='吉龍里',x=>x.units.at(-1).westPartialOriginalEvidence.decRosterId='bad',x=>x.coverage.excludedOriginalUnits=0,x=>x.units.at(-1).originalReportingCode='0050']){const x=structuredClone(s);change(x);assert(rec.reconcile(x).issues.some(i=>i.state==='conflict'));}
});

test('2004 north Taipei 16 towns exact, Wugu overlap preserved as two original groups without double-counting or false coloring',()=>{
 const s=read('assets/village-elections/2004-president-regional/10001.json'),r=rec.reconcile(s),p=read('reports/research-handoffs/20261223-2004-north-taipei-original-town-reconciliation/proof.json');
 assert.deepEqual(r,{checks:5726,issues:[]});assert.deepEqual(V.validate(s),[]);assert.equal(s.units.length,1013);assert.equal(s.units.filter(u=>u.northTaipeiOriginalEvidence).length,208);
 assert.equal(s.coverage.status,'partial');assert.deepEqual(s.coverage.remainingTowns,['五股鄉']);assert.equal(s.coverage.excludedOriginalUnits,0);
 const a=s.units.find(u=>u.originalReportingCode==='0852'),b=s.units.find(u=>u.originalReportingCode==='0853');assert.equal(a.unitType,'unresolved');assert.equal(b.unitType,'combined');assert.deepEqual(a.votes.map(v=>v[1]),[606,575]);assert.deepEqual(b.votes.map(v=>v[1]),[716,607]);assert.deepEqual(a.statistics,{registered_voters:1610,ballots_cast:1206,valid_votes:1181,invalid_votes:25});assert.deepEqual(b.statistics,{registered_voters:1610,ballots_cast:1339,valid_votes:1323,invalid_votes:16});
 const plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));assert.equal(plan.exactElectionDayBoundary,false);assert.equal(m.size,380);assert.ok(!m.has(a.id)&&!m.has(b.id));assert.deepEqual(s.units.reduce((acc,u)=>acc.map((n,i)=>n+[...u.votes.map(v=>v[1]),...Object.values(u.statistics)][i]),[0,0,0,0,0,0]),[1000265,1130615,2685778,2183828,2130880,52948]);
 for(const mutate of [x=>x.units.find(u=>u.originalReportingCode==='0852').unitType='village',x=>x.units.find(u=>u.originalReportingCode==='0853').votes[0][1]++,x=>x.units.find(u=>u.originalReportingCode==='0853').originalVillageMembers.pop(),x=>x.units.find(u=>u.northTaipeiOriginalEvidence).northTaipeiOriginalEvidence.decRosterCode='wrong',x=>x.coverage.status='complete']){const x=structuredClone(s);mutate(x);assert.ok(rec.reconcile(x).issues.some(i=>i.state==='conflict'));}
});

test('2004 Mai-liao, Hu-nei and Wuqiu: 27 newly verified villages and 13 historical references, never split held duplicates',()=>{
 const p=read('reports/research-handoffs/20261223-2004-mailiao-hunei-wuqiu-preflight/next-proof.json');
 for(const [co,x] of Object.entries(p.scopes)){
  const s=read('assets/village-elections/2004-president-regional/'+co+'.json'),units=s.units.filter(u=>u.multiTownOriginalEvidence),plan=V.shardGeometrySelection(registry,s),maps=V.shardReferenceMatches(s,plan.files.flatMap(read));
  assert.equal(units.length,x.good.length);assert.equal(plan.exactElectionDayBoundary,false);assert.deepEqual(rec.reconcile(s).issues,[]);
  assert.equal(units.filter(u=>maps.has(u.id)).length,co==='10009'?11:co==='09020'?2:0);
  for(const r of x.good){const u=units.find(u=>u.originalReportingCode===r.code);assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);assert.equal(maps.get(u.id)?.id??null,r.mapId)}
  assert.ok(x.held.every(r=>!units.some(u=>u.originalReportingCode===r.code)));
  for(const mutate of [s=>s.units.at(-1).votes[0][1]++,s=>s.units.at(-1).multiTownOriginalEvidence.nccuStats[0]++,s=>s.units.at(-1).multiTownOriginalEvidence.decRosterId='bad',s=>s.coverage.excludedOriginalUnits++]){const z=structuredClone(s);mutate(z);assert.ok(rec.reconcile(z).issues.length)}
 }
});

test('2004 Penghu and Chiayi 99 original villages and 46 historical references with four verified zero invalid returns',()=>{
 const p=read('reports/research-handoffs/20261223-2004-penghu-chiayi-preflight/proof-expanded.json');let n=0,maps=0,zero=0;
 for(const [key,x] of Object.entries(p.scopes)){
  const co=key.split(':')[0],s=read('assets/village-elections/2004-president-regional/'+co+'.json'),units=s.units.filter(u=>u.pengChiayiOriginalEvidence&&u.townOfficial===x.town),plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));
  assert.equal(units.length,x.good.length);assert.deepEqual(rec.reconcile(s).issues,[]);
  for(const r of x.good){const u=units.find(u=>u.originalReportingCode===r.code);assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);assert.equal(m.get(u.id)?.id??null,r.mapId||r.penghuSupplementMapId||s.chiayi2004HistoricalReferenceSupplement?.unitCodes?.[u.id]||null);if(m.has(u.id))assert.equal(plan.exactElectionDayBoundary,false);if(r.nccuStats[3]===null){assert.equal(u.statistics.invalid_votes,0);zero++;}n++;if(m.has(u.id))maps++;}
  for(const mutate of [s=>s.units.at(-1).votes[0][1]++,s=>s.units.at(-1).pengChiayiOriginalEvidence.nccuStats[0]++,s=>s.units.at(-1).pengChiayiOriginalEvidence.decRosterId='bad',s=>s.coverage.excludedOriginalUnits++]){const z=structuredClone(s);mutate(z);assert.ok(rec.reconcile(z).issues.length)}
 }
 assert.deepEqual([n,maps,zero],[99,97,4]);
});

test('Chiayi 2004 historical map matches 100 original reporting names, holds eight changed or missing boundaries and two legal roster gaps',()=>{
 const s=read('assets/village-elections/2004-president-regional/10020.json'),p=read('reports/research-handoffs/20261223-2004-chiayi-stable-reference/proof.json'),plan=V.shardGeometrySelection(registry,s),f=plan.files.flatMap(read),m=V.shardReferenceMatches(s,f);
 assert.equal(s.units.length,108);assert.equal(m.size,100);assert.equal(plan.exactElectionDayBoundary,false);assert.equal(plan.sha256,p.sourcePins.map06.sha256);assert.match(plan.displayDate,/具体测绘日期未明/);assert.deepEqual(rec.reconcile(s).issues,[]);
 assert.deepEqual(s.chiayi2004HistoricalReferenceSupplement.unresolvedRosterNames,['致遠里','翠岱里']);assert.equal(Object.keys(p.held).length,8);assert.ok(Object.keys(p.held).every(id=>!m.has(id)));assert.ok(p.rosterMissingIn2004Original.every(n=>!s.units.some(u=>u.nameOfficial===n)));
 for(const [id,r]of Object.entries(p.matches))assert.equal(m.get(id)?.id,r.mapId);
 for(const mutate of [x=>x.chiayi2004HistoricalReferenceSupplement.unitCodes[Object.keys(p.matches)[0]]='wrong',x=>x.chiayi2004HistoricalReferenceSupplement.proofSHA256='bad',x=>x.chiayi2004HistoricalReferenceSupplement.unresolvedRosterNames.pop()]){const v=structuredClone(s);mutate(v);assert.equal(V.shardGeometrySelection(registry,v).status,'boundary_pending');}
});

test('2004 Nantou, Tainan and Taitung five complete original township returns, 86 villages and 51 reference matches',()=>{
 const p=read('reports/research-handoffs/20261223-2004-nantou-tainan-taitung-preflight/proof.json');let n=0,maps=0,aliases=0;
 for(const [scope,x] of Object.entries(p.scopes)){
  const co=scope.split(':')[0],s=read('assets/village-elections/2004-president-regional/'+co+'.json'),units=s.units.filter(u=>u.nantouTainanTaitungOriginalEvidence&&u.townOfficial===x.town),plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));
  assert.equal(units.length,x.good.length);assert.deepEqual(rec.reconcile(s).issues,[]);assert.equal(plan.exactElectionDayBoundary,false);
  for(const r of x.good){const u=units.find(u=>u.originalReportingCode===r.code);assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);assert.equal(m.get(u.id)?.id??null,r.mapId||u.nttMapSupplementEvidence?.mapId||null);if(r.name!==r.nccuName){assert.ok(!m.has(u.id));aliases++;}n++;if(r.mapId&&m.has(u.id))maps++;}
  for(const mut of [u=>u.votes[0][1]++,u=>u.nantouTainanTaitungOriginalEvidence.nccuStats[0]++,u=>u.nantouTainanTaitungOriginalEvidence.decRosterId='wrong']){const z=structuredClone(s);mut(z.units.find(u=>u.nantouTainanTaitungOriginalEvidence&&u.townOfficial===x.town));assert.ok(rec.reconcile(z).issues.length);}
 }
 assert.deepEqual([n,maps,aliases],[86,51,2]);
});

test('2004 five partially reconciled town returns retain 17 excluded source rows; 50 original full villages and 49 references',()=>{
 const p=read('reports/research-handoffs/20261223-2004-ntt-partial/proof.json');let n=0,maps=0,hold=0;
 for(const [scope,x] of Object.entries(p.scopes)){
  const co=scope.split(':')[0],s=read('assets/village-elections/2004-president-regional/'+co+'.json'),units=s.units.filter(u=>u.nttPartialOriginalEvidence&&u.townOfficial===x.town),plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));
  assert.equal(units.length,x.good.length);assert.deepEqual(rec.reconcile(s).issues,[]);assert.deepEqual(V.validate(s),[]);assert.equal(plan.exactElectionDayBoundary,false);assert.equal(s.coverage.status,'partial');assert.ok(s.coverage.remainingTowns.includes(x.town));
  assert.ok(x.held.every(r=>!s.units.some(u=>u.townOfficial===x.town&&u.originalReportingCode===r.code&&(u.unitType==='village'||!u.groupOriginalEvidence||m.has(u.id)))));
  assert.ok(x.good.every(r=>!x.held.some(h=>h.name.split('、').includes(r.name))));
  for(const r of x.good){const u=units.find(u=>u.originalReportingCode===r.code);assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);assert.equal(m.get(u.id)?.id??null,r.mapId);n++;if(m.has(u.id))maps++;}
  hold+=x.held.length;
  for(const mut of [u=>u.votes[0][1]++,u=>u.nttPartialOriginalEvidence.nccuStats[0]++,u=>u.nttPartialOriginalEvidence.decRosterId='wrong']){const z=structuredClone(s);mut(z.units.find(u=>u.nttPartialOriginalEvidence&&u.townOfficial===x.town));assert.ok(rec.reconcile(z).issues.length);}
 }
 assert.deepEqual([n,maps,hold],[50,49,17]);
});

test('2004 five counties ten full/partial towns:278 original complete village rows, 89 references, 4 original same-code aliases and 26 held rows',()=>{
 const p=read('reports/research-handoffs/20261223-2004-five-county-original/proof.json');let n=0,maps=0,hold=0,aliases=0,full=0;
 for(const [scope,x] of Object.entries(p.scopes)){
  const co=scope.split(':')[0],s=read('assets/village-elections/2004-president-regional/'+co+'.json'),units=s.units.filter(u=>u.remaining2004OriginalEvidence&&u.townOfficial===x.town),plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));
  assert.equal(units.length,x.good.length);assert.deepEqual(rec.reconcile(s).issues,[]);assert.deepEqual(V.validate(s),[]);assert.equal(s.coverage.status,'partial');assert.equal(s.coverage.remainingTowns.includes(x.town),x.held.length>0);
  assert.ok(x.held.every(r=>!s.units.some(u=>u.townOfficial===x.town&&u.originalReportingCode===r.code&&(u.unitType==='village'||!u.groupOriginalEvidence||m.has(u.id)))));
  assert.ok(x.good.every(r=>!x.held.some(h=>h.name.split('、').includes(r.name))));
  for(const r of x.good){const u=units.find(u=>u.originalReportingCode===r.code);assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);const extra=read('reports/research-handoffs/20261224-president2004-wanli-zhongpu-reference/proof.json').counties[co]?.added[u.id];assert.equal(m.get(u.id)?.id??null,r.mapId??extra?.mapId??null);n++;if(m.has(u.id)){maps++;assert.equal(plan.exactElectionDayBoundary,false);}if(r.name!==r.nccuName){aliases++;assert.ok(!m.has(u.id));}}
  hold+=x.held.length;if(!x.held.length)full++;
  for(const mut of [u=>u.votes[0][1]++,u=>u.remaining2004OriginalEvidence.nccuStats[0]++,u=>u.remaining2004OriginalEvidence.decRosterId='wrong']){const z=structuredClone(s);mut(z.units.find(u=>u.remaining2004OriginalEvidence&&u.townOfficial===x.town));assert.ok(rec.reconcile(z).issues.length);}
 }
 assert.deepEqual([n,maps,hold,aliases,full],[278,109,26,4,5]);
});

test('2004 explicitly printed 31 original reporting units remain table only; no regrouped or inferred full village map',()=>{
 const p=read('reports/research-handoffs/20261223-2004-original-group-table/proof.json');let n=0,combined=0,partial=0;
 for(const [key,x] of Object.entries(p.scopes)){
  const co=key.split(':')[0],s=read('assets/village-elections/2004-president-regional/'+co+'.json'),plan=V.shardGeometrySelection(registry,s),features=plan.files.flatMap(read),m=V.shardReferenceMatches(s,features),g=V.shardCombinedReferences(s,features),units=s.units.filter(u=>u.groupOriginalEvidence&&u.townOfficial===x.town);
  assert.equal(units.length,x.groups.length);assert.deepEqual(rec.reconcile(s).issues,[]);assert.deepEqual(V.validate(s),[]);
  for(const r of x.groups){const u=units.find(u=>u.originalReportingCode===r.code);assert.equal(u.unitType,r.unitType);assert.equal(u.nameOfficial,r.name);assert.deepEqual(u.originalVillageMembers,r.originalVillageMembers);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.deepEqual(Object.values(u.statistics),r.stats);assert.ok(!m.has(u.id)&&!g.has(u.id));n++;if(u.unitType==='combined')combined++;else partial++;}
  for(const mutate of [u=>u.originalVillageMembers.push('错误'),u=>u.groupOriginalEvidence.nccuAggregateVotes[0]++,u=>u.unitType='village',u=>u.votes[0][1]++]){const z=structuredClone(s);mutate(z.units.find(u=>u.groupOriginalEvidence&&u.townOfficial===x.town));assert.ok(rec.reconcile(z).issues.length);}
 }
 assert.deepEqual([n,combined,partial],[31,19,12]);
});

test('2004 Newing and Daren 30 historical reference links match original roster; known split and glyph uncertainties stay gray',()=>{
 const p=read('reports/research-handoffs/20261223-2004-newing-daren-reference/proof.json');let n=0;
 for(const [co,x] of Object.entries(p.scopes)){const s=read('assets/village-elections/2004-president-regional/'+co+'.json'),plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));assert.equal(plan.exactElectionDayBoundary,false);assert.deepEqual(rec.reconcile(s).issues,[]);
  for(const [id,r]of Object.entries(x.matches)){const u=s.units.find(u=>u.id===id);assert.deepEqual(u.votes.map(v=>v[1]),r.votes);assert.equal(m.get(id)?.id,r.mapId);assert.equal(u.nameOfficial,r.name);n++;}
  assert.ok(x.held.every(name=>s.units.filter(u=>u.townOfficial===x.town&&u.nameOfficial===name).every(u=>!m.has(u.id))));
  const z=structuredClone(s);z.units.find(u=>u.nttMapSupplementEvidence).nttMapSupplementEvidence.mapId='wrong';assert.ok(rec.reconcile(z).issues.length);
 }
 assert.equal(n,30);
});

test('2004 bracketed original March and December rosters use only fixed whole-town references, not judicial recount',()=>{
 const proof=read('reports/research-handoffs/20261224-president2004-bracketed-map-supplement/proof.json');let n=0;
 for(const [co,r] of Object.entries(proof.counties)){
  const s=read('assets/village-elections/2004-president-regional/'+co+'.json'),plan=V.shardGeometrySelection(registry,s),m=V.shardReferenceMatches(s,plan.files.flatMap(read));
  assert.equal(plan.exactElectionDayBoundary,false);assert.equal(s.tallyBasis,'initial_opening_2004_03_20');assert.equal(s.judicialRecountLowerLevelAvailable,false);assert.equal(Object.keys(r.added).length,r.mapsAfter-r.mapsBefore);
  for(const [id,q] of Object.entries(r.added)){assert.equal(m.get(id)?.id,q.mapId);n++}
  const bad=structuredClone(s);const id=Object.keys(r.added)[0];bad.historicalReferenceScope.unitCodes[id]='invented';assert.ok(rec.reconcile(bad).issues.some(x=>x.state==='conflict'));
 }
 assert.equal(n,462);
});
