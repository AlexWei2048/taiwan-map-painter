'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const L=require('../history-local.js'),C=require('../history-coverage.js'),Geo=require('../scripts/audit_data_completeness_geography.cjs');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const json=p=>JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>json(p.split('?')[0])});
const proof=json('sources/history-council-nccu-town-verification-20261201.json');

test('48 named council profiles and all 136 candidate originals agree with the effective archive',async()=>{
 let profiles=0,candidates=0;
 for(const year of [1998,2002]){
  const s=await L.load(year,fetcher),by=await L.loadCouncilTownArchive(s,fetcher),r=C.analyze(s,'council',norm,{councilTown:by,evidence:json('reports/coverage-evidence-v2.json')});
  const checks=r.all.verificationChecks.filter(c=>c.report==='sources/history-council-nccu-town-verification-20261201.json');
  assert.ok(checks.length);assert.ok(checks.every(c=>c.passed));
  for(const p of proof.contests.filter(p=>p.year===year)){
   const a=by[p.contest_id];profiles+=a.town_profiles.length;
   for(const src of p.candidate_sources)for(const x of src.rows){
    const actual=a.rows.filter(r=>r.town===x.town&&Number(r.ballot_number)===x.number);
    assert.equal(actual.length,1);assert.equal(actual[0].name,x.name);assert.equal(actual[0].votes,x.votes);candidates++;
   }
   for(const f of ['registered_voters','ballots_cast','valid_votes','invalid_votes'])assert.equal(a.town_profiles.reduce((n,r)=>n+r[f],0),p.district_profile[f]);
  }
  for(const p of proof.rejected.filter(p=>p.year===year)){
   const a=by[p.contest_id],profiles=a.town_profiles;
   // Keep the source conflict even after a later independent original resolves
   // district 10's electorate field. The other 2002 overview differences remain.
   assert.ok(profiles.every(x=>x.source_conflict===(year===1998)));
   assert.equal(profiles.filter(x=>x.registered_voters===null).length,year===1998?1:0);
   if(year===2002){
    const original=json('reports/2002-taipei-district10-original-electorate-20261201.json');
    for(const x of profiles){assert.equal(x.registered_voters,original.towns.find(t=>t.town===x.town).registered_voters);assert.equal(x.registered_voters_corroboration_url,original.sourceUrl)}
   }
   for(const x of profiles){
    assert.equal(x.valid_votes,a.rows.filter(r=>r.town===x.town).reduce((n,r)=>n+r.votes,0));
    assert.equal(x.ballots_cast,x.valid_votes+x.invalid_votes);
    if(x.registered_voters!==null)assert.ok(x.ballots_cast<=x.registered_voters);
   }
   const district=s.contests.find(x=>x.contest_id===p.contest_id);
   for(const f of ['ballots_cast','valid_votes','invalid_votes'])assert.equal(profiles.reduce((n,x)=>n+x[f],0),district[f]);
  }
 }
 assert.equal(profiles,48);assert.equal(candidates,136);
});

test('geographic reconciliation rejects changed votes, missing independent originals, duplicate towns and wrong district totals',async()=>{
 const s=await L.load(2002,fetcher),raw=L.validateCouncilTownArchive(s,json('assets/history-council-town-2002.json'));
 const id='2002-council:台北市:indigenous:原住民选区',original=JSON.stringify(raw[id]);
 for(const change of [p=>p.candidate_sources.pop(),p=>p.candidate_sources[0].rows[0].votes++,p=>p.mappings[0].candidate_rows[0][2]++,p=>p.mappings[0].town=p.mappings[1].town,p=>p.district_profile.registered_voters++]){
  const e=structuredClone(proof);change(e.contests.find(p=>p.contest_id===id));
  assert.equal(L.mergeNccuCouncilTownVerification(s,raw,e)[id],raw[id]);
 }
 assert.equal(JSON.stringify(raw[id]),original);
 const fixed=L.mergeNccuCouncilTownVerification(s,raw,proof);
 assert.equal(fixed[id].rows.find(r=>r.town==='内湖区'&&Number(r.ballot_number)===1).votes,proof.contests.find(p=>p.contest_id===id).candidate_sources[0].rows.find(r=>r.town==='内湖区').votes);
 assert.deepEqual(L.mergeNccuCouncilTownVerification(s,fixed,proof),fixed);
});

test('all 279 Tainan plains candidate rows and 31 profiles match independent originals; county totals remain unchanged',()=>{
 const s=json('assets/history-legislative-2004.json'),t=json('assets/history-legislative-turnout-2004.json'),p=json('reports/2004-tainan-plains-source-verification-20261201.json');
 assert.equal(p.candidateRowsChecked,279);assert.equal(p.changedCandidateCells,111);assert.equal(p.changedTowns,30);
 const rows=s.rows.filter(r=>r.level==='town'&&r.county==='台南县'&&r.electorate==='plains');
 for(const src of p.sources){
  for(const x of src.rows){const r=rows.find(r=>r.town===x.town&&Number(r.number)===x.number);assert.equal(r.votes,x.votes);assert.equal(r.name,x.name)}
  const number=src.rows[0].number;assert.equal(rows.filter(r=>Number(r.number)===number).reduce((n,r)=>n+r.votes,0),p.changes.reduce((n,r)=>n+r.oldVotes[number-1],0));
 }
 assert.deepEqual([0,1,2,3].map(i=>Object.values(t.ballots.plains.town.台南县).reduce((n,p)=>n+p[i],0)),p.county);
 for(const r of p.changes)assert.deepEqual(t.ballots.plains.town.台南县[r.town],r.profile);
 const e=json('reports/coverage-evidence-v2.json'),r=C.analyze(s,'legislative',norm,{turnout:t,evidence:{entries:[],verifiedChecks:e.verifiedChecks.filter(c=>c.report==='reports/2004-tainan-plains-source-verification-20261201.json')}});
 assert.equal(r.all.verificationChecks.length,2);assert.ok(r.all.verificationChecks.every(c=>c.passed));
});

test('original-table confirmation removes only the matching temporal warning and expires when data or scope changes',()=>{
 const e=json('reports/historical-electorate-source-reconciliation-20261201.json'),p=e.verifiedTemporalProfiles[0];
 const record=(year,rv)=>({...p,year,profile:[rv,415,411,4]});
 const records=[record(1998,1106),record(2002,647),record(2006,1241)];
 const other={year:2002,office:'council',county:'连江县',fields:'geographic_scope_mismatch',status:'conflict'};
 const run=rr=>Geo.summarize([{records:rr,issues:[other]}],e);
 assert.equal(run(records).issues.some(r=>r.fields==='geographic_electorate_temporal_anomaly'),false);
 assert.ok(run(records).issues.includes(other));
 assert.equal(run(records).summary.externalMatches.filter(r=>r.status==='matches_external_profile').length,1);
 assert.ok(run(records.map(r=>r.year===2002?{...r,profile:[648,415,411,4]}:r)).issues.some(r=>r.fields==='geographic_electorate_temporal_anomaly'));
 assert.equal(run(records.map(r=>r.year===2002?{...r,scope:'另一乡'}:r)).summary.externalMatches.filter(r=>r.status==='matches_external_profile').length,0);
});

test('unresolved source contradictions remain explicit and adjudicated sources retain their rejected values',async()=>{
 const e=json('reports/coverage-evidence-v2.json');
 for(const [year,county] of [[1998,'新竹县'],[2002,'台北县']]){
  const s=await L.load(year,fetcher),by=await L.loadCouncilTownArchive(s,fetcher),r=C.analyze(s,'council',norm,{evidence:e,councilTown:by});
  const c=r.counties.find(c=>c.county===C.countyKey(county,year));
  if(year===1998){assert.equal(c.status,'conflict');assert.equal(c.sourceConflictDeclared,true);assert.ok(c.sourceConflictNote.includes('116.67%'))}
  else {assert.notEqual(c.status,'conflict');assert.equal(c.sourceConflictDeclared,false);const entry=e.entries.find(x=>x.year===2002&&x.office==='council'&&x.county==='台北县');assert.equal(entry.resolvedSourceConflict.report,'sources/history-2002-taipei-nccu-adjudication-20261201.json');assert.ok(entry.resolvedSourceConflict.previousNote.includes('182'))}
 }
});
