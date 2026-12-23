const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),V=require('../history-village-core.js'),rec=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
const manifest=read('assets/village-elections/manifest.json'),registry=read('assets/village-geography.json'),proof=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof-expanded.json.gz'))));
const d=manifest.datasets.find(d=>d.id==='2004-president-regional');
test('2004 presidential original village records retain whole verified towns and exact references without reallocating judicial totals',()=>{
 let rows=0,votes=0,stats=0,maps=0,groups=0,checks=0;assert.equal(d.counties.length,25);
 for(const co of fs.readdirSync(path.join(__dirname,'../assets/village-elections/2004-president-regional'))){
  const s=read('assets/village-elections/2004-president-regional/'+co),r=rec.reconcile(s);assert.deepEqual(V.validate(s),[]);assert.deepEqual(r.issues,[],s.county);checks+=r.checks;
  const p=V.shardGeometrySelection(registry,s), features=p.files.flatMap(read),m=V.shardReferenceMatches(s,features);
  assert.equal(m.size,Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.penghuHistoricReferenceSupplement?.unitCodes||{}).length);
  if(m.size){assert.equal(p.exactElectionDayBoundary,false);assert.equal(p.date,'2011-01-01');}
  const combined=V.shardCombinedReferences(s,features);assert.equal(combined.size,s.countyCode==='09007'?6:0);if(s.countyCode==='09007'){assert.equal(s.units.filter(u=>u.unitType==='combined').length,7);assert.equal([...combined.values()].flatMap(g=>g.memberIds).length,15);assert.equal(s.units.filter(u=>!m.has(u.id)&&!combined.has(u.id)).length,1);}groups+=combined.size;
  rows+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.reduce((n,u)=>n+Object.values(u.statistics).filter(Number.isInteger).length,0);maps+=m.size;
 }
 assert.deepEqual([rows,votes,stats,maps,groups,checks],[6890,13780,27560,3003,6,36468]);
 assert.equal(proof.heldOriginalUnits,906);assert.equal(proof.heldOriginalUnits-read('assets/village-elections/2004-president-regional/09007.json').units.length,898);assert.equal(Object.keys(proof.orthographyAdjudications).length,31);assert.deepEqual(proof.initialAccepted.units,6287);
 const h=read('assets/history-president-2004.json'),j=h.judicialRecount;assert.deepEqual(h.national.candidate_totals.map(c=>c.votes),[6471970,6442452]);assert.deepEqual(j.candidateVotes,[6461177,6435614]);assert.equal(j.margin,25563);assert.equal(j.validVotesDerived,12896791);assert.equal(j.courtLocalVoteTables,null);assert.equal(j.courtCast,null);assert.equal(j.courtInvalid,null);assert.equal(h.national.valid_votes,12914422);assert.deepEqual(j.initialNational,proof.initialNational);
});
test('2004 presidential audit rejects changed original figures, geographic scope, references and lower-level recount claim',()=>{
 const readSample=()=>read('assets/village-elections/2004-president-regional/63000.json');
 for(const mutate of [s=>s.units[0].votes[0][1]++,s=>s.units[0].statistics.valid_votes++,s=>s.units[0].nameOfficial='錯誤里',s=>s.units[0].archiveReportingKey='wrong',s=>delete s.historicalReferenceScope.unitCodes[Object.keys(s.historicalReferenceScope.unitCodes)[0]],s=>s.judicialRecountLowerLevelAvailable=true,s=>s.coverage.excludedOriginalUnits=0,s=>{const u=s.units.find(u=>u.nccuNameVariant);u.nccuNameVariant.nccuName='wrong'}]){
  const s=readSample();mutate(s);assert.ok(rec.reconcile(s).issues.some(i=>i.state==='conflict'));
 }
});

test('2004 Lienchiang preserves whole original groups and rejects altered membership, figures or NCCU source label',()=>{for(const change of [s=>s.units[1].referenceMemberNames.pop(),s=>s.units[1].votes[0][1]++,s=>s.units[1].nccuOriginalLabel='錯誤',s=>s.historicalReferenceScope.combinedCodes[Object.keys(s.historicalReferenceScope.combinedCodes)[0]].pop()]){const s=read('assets/village-elections/2004-president-regional/09007.json');change(s);assert.ok(rec.reconcile(s).issues.some(x=>x.state==='conflict'));}});
