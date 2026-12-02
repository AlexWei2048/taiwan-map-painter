'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Local=require('../history-local.js'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const years=[1998,2002,2005,2006,2009,2010,2014,2018,2022];
for(const year of years)test('Council town detail validates all candidates and preserves base '+year,()=>{
 const raw=fs.readFileSync(path.join(root,'assets',year===2022?'history-2022.json':'history-local-'+year+'.json'));
 const s=JSON.parse(raw),a=JSON.parse(fs.readFileSync(path.join(root,'assets','history-council-town-'+year+'.json')));
 assert.equal(a.baseSnapshotSha256,crypto.createHash('sha256').update(raw).digest('hex'));
 const before=JSON.stringify(s);const by=Local.validateCouncilTownArchive(s,a);
 assert.equal(Object.keys(by).length,a.contests.length);assert.equal(JSON.stringify(s),before);
 assert.equal(Object.values(by).reduce((n,c)=>n+c.rows.length,0),a.contests.reduce((n,c)=>n+c.rows.length,0));
 const bad=structuredClone(a);bad.contests[0].rows[0].votes++;
 assert.throws(()=>Local.validateCouncilTownArchive(s,bad),/对账/);
 const dup=structuredClone(a);dup.contests[0].rows.push(dup.contests[0].rows[0]);
 assert.throws(()=>Local.validateCouncilTownArchive(s,dup),/重复/);
});

 test('1994 partial council town archives reconcile 63 contests and 1033 rows without inventing split-town data',async()=>{
  const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
  const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
  const shard=await Local.loadCycle(1994,'council',fetcher);
  const before=JSON.stringify(shard);
  const municipal=read('sources/history-1994-municipal-council-town.json'),single=read('sources/history-1994-single-town-council.json');
  const a=Local.assemble1994CouncilTownArchive(shard,municipal,single),by=Local.validateCouncilTownArchive(shard,a);
  assert.equal(Object.keys(by).length,63);
  assert.equal(Object.values(by).reduce((n,c)=>n+c.rows.length,0),1033);
  for(const [n,votes,scope] of [[7,3202,['尖石乡','关西镇','新埔镇','横山乡','芎林乡','北埔乡','峨眉乡']],[8,2808,['五峰乡','竹北市','湖口乡','新丰乡','竹东镇','宝山乡']]]){
   const d=shard.contests.find(c=>c.election_id==='1994-council-counties'&&c.county_name==='新竹县'&&c.district_number===n);
   assert.equal(d.electorate,'mountain');assert.equal(d.valid_votes,votes);assert.deepEqual(d.scope_names,scope);assert.ok(d.scope_source);assert.equal(by[d.contest_id],undefined);
   assert.equal(shard.candidacies.filter(c=>c.contest_id===d.contest_id).reduce((s,c)=>s+c.votes,0),votes);
  }
  for(const [n,scope] of [[4,['横山乡','芎林乡','尖石乡']],[5,['竹东镇','宝山乡','五峰乡']]]){const d=shard.contests.find(c=>c.election_id==='1994-council-counties'&&c.county_name==='新竹县'&&c.district_number===n);assert.equal(d.electorate,'regional');assert.deepEqual(d.scope_names,scope);assert.ok(d.scope_source)}
  // Official Yilan register: districts 7 and 8 each include voters in a
  // second township. Preserve district results, withhold invalid town totals.
  for(const [n,scope,votes,count] of [[7,['三星乡','大同乡'],11976,4],[8,['苏澳镇','南澳乡'],24894,8]]){
   const d=shard.contests.find(c=>c.election_id==='1994-council-counties'&&c.county_name==='宜兰县'&&c.district_number===n&&c.electorate==='regional');
   assert.ok(d);assert.deepEqual(d.scope_names,scope);
   assert.equal(d.valid_votes,votes);
   assert.equal(shard.candidacies.filter(c=>c.contest_id===d.contest_id).length,count);
   assert.equal(by[d.contest_id],undefined);
  }
  assert.equal(JSON.stringify(shard),before);
  const uncovered=shard.contests.find(c=>c.election_id==='1994-council-counties'&&!by[c.contest_id]);assert.ok(uncovered);
  const bad=structuredClone(a);bad.contests[0].rows[0].votes++;
  assert.throws(()=>Local.validateCouncilTownArchive(shard,bad),/对账/);
  const dropped=structuredClone(a);dropped.contests.pop();
  assert.throws(()=>Local.validateCouncilTownArchive(shard,dropped),/覆盖/);
  const renamed=structuredClone(single);renamed.districts[0].candidates[0].name+='误';
  assert.throws(()=>Local.assemble1994CouncilTownArchive(shard,municipal,renamed),/对账/);
  assert.deepEqual(await Local.loadCouncilTownArchive(shard,fetcher),by);
 });

 test('1994 municipal regional council township turnout reconciles all 23 profiles and retains the erroneous Xinxing subtotal',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=await Local.loadCycle(1994,'council',fetcher);
 const municipal=read('sources/history-1994-municipal-council-town.json'),single=read('sources/history-1994-single-town-council.json');
 const archive=Local.assemble1994CouncilTownArchive(shard,municipal,single),by=Local.validateCouncilTownArchive(shard,archive);
 const profiles=Object.values(by).filter(a=>a.geographic_method==='official_town_subtotals'&&a.electorate==='regional').flatMap(a=>a.town_profiles||[]);
 assert.equal(profiles.length,23);assert.equal(profiles.reduce((n,p)=>n+p.station_count,0),901);
 assert.equal(Object.values(by).flatMap(a=>a.town_profiles||[]).length,54);
 const x=profiles.find(p=>p.town==='新兴区');assert.deepEqual([x.registered_voters,x.ballots_cast,x.valid_votes,x.invalid_votes],[47784,38306,37360,946]);assert.equal(x.original_town_subtotal.valid_votes,111266);
 const bad=structuredClone(archive);bad.contests[0].town_profiles[0].registered_voters++;
 assert.throws(()=>Local.validateCouncilTownArchive(shard,bad),/投票统计/);
 });

test('Historical township profile supplements reconcile every accepted town and all four district totals',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const expected={1998:204,2006:12,2009:144,2010:69,2014:217},fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
 for(const year of Object.keys(expected).map(Number)){
  const shard=read('assets/history-local-'+year+'.json'),before=JSON.stringify(shard);
  const supplement=read('sources/history-council-town-profiles-'+year+'.json'),archive=read('assets/history-council-town-'+year+'.json');
  assert.equal(supplement.contests.length,expected[year]);
  const base=Local.validateCouncilTownArchive(shard,archive),merged=Local.mergeCouncilTownProfiles(shard,base,supplement);
  const accepted=Object.values(merged).filter(x=>x.town_profiles?.length);
  const missing=supplement.contests.filter(a=>!merged[a.contest_id]?.town_profiles?.length).map(a=>a.contest_id);
  assert.ok(accepted.length>0&&accepted.length<=expected[year]);
  if(year===2006)assert.equal(accepted.length,12);
  assert.equal(Object.keys(merged).length,Object.keys(base).length);assert.equal(JSON.stringify(shard),before);
  for(const a of accepted){const d=shard.contests.find(x=>x.contest_id===a.contest_id);
   for(const f of fields)assert.equal(a.town_profiles.reduce((n,p)=>n+p[f],0),d[f]);
   for(const p of a.town_profiles){assert.equal(p.valid_votes,a.rows.filter(r=>r.town===p.town).reduce((n,r)=>n+r.votes,0));assert.equal(p.valid_votes+p.invalid_votes,p.ballots_cast);assert.ok(p.ballots_cast<=p.registered_voters)}
  }
  const invalid=structuredClone(supplement),target=accepted[0].contest_id;invalid.contests.find(a=>a.contest_id===target).town_profiles[0].registered_voters++;
  assert.ok(!Local.mergeCouncilTownProfiles(shard,base,invalid)[target].town_profiles?.length);
  let expectedLoaded=year===1998?Local.mergeNccuCouncilTownVerification(shard,merged,read('sources/history-council-nccu-town-verification-20261201.json')):merged;
  expectedLoaded=Local.merge2006KaohsiungCouncilTownProfiles(shard,expectedLoaded);
  expectedLoaded=Local.mergeConflictTownProfiles(shard,expectedLoaded);
  const loaded=await Local.loadCouncilTownArchive(shard,fetcher);
  assert.deepEqual(loaded,expectedLoaded);
  if(year===1998){
   const id='1998-council:新竹县:mountain:第11选举区',p=loaded[id].town_profiles;
   assert.deepEqual(p.map(x=>[x.town,x.registered_voters,x.ballots_cast,x.valid_votes,x.invalid_votes]),[['竹东镇',951,438,430,8],['芎林乡',54,23,21,2],['北埔乡',15,11,11,0],['宝山乡',null,7,5,2],['峨眉乡',1,1,1,0],['五峰乡',2991,2420,2359,61]]);
   assert.equal(p.find(x=>x.town==='宝山乡').source_reported_registered_voters,6);
   assert.ok(p.every(x=>x.source_conflict===true));
   assert.deepEqual(loaded[id].rows,base[id].rows);
  }
  console.log('COUNCIL_TOWN_PROFILE_VERIFIED',JSON.stringify({year,contests:accepted.length,profiles:accepted.reduce((n,a)=>n+a.town_profiles.length,0),rejectedAtRuntime:missing}));
 }
});
test('Historical combined council cycles load both constituent-year vote archives',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 for(const [end,first,expected] of [[2006,2005,209],[2010,2009,213]]){
  const shard=await Local.loadCycle(end,'council',fetcher),by=await Local.loadCouncilTownArchive(shard,fetcher);
  assert.equal(Object.keys(by).length,expected);
  assert.ok(Object.keys(by).some(id=>id.startsWith(first+'-council:')));
  assert.ok(Object.keys(by).some(id=>id.startsWith(end+'-council:')));
 }
});

test('2005 Hsinchu district-only town profiles use NCCU totals without duplicating whole town electorate',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=read('assets/history-local-2005.json');
 const before=JSON.stringify(shard);
 const archive=read('assets/history-council-town-2005.json');
 const base=Local.validateCouncilTownArchive(shard,archive);
 const merged=Local.merge2005HsinchuCouncilTownProfiles(shard,base);
 const expected=[[1,52581,1095,53676,89694],[2,20281,469,20750,38685],[3,13683,340,14023,24465],[4,46139,718,46857,74196]];
 const fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
 const loaded=await Local.loadCouncilTownArchive(shard,fetcher);
 for(const [n,...values] of expected){
  const id='2005-council:新竹市:regional:第'+n+'选举区';
  assert.equal(merged[id].town_profiles.length,1);
  assert.deepEqual(fields.map(f=>merged[id].town_profiles[0][f]),values);
  assert.deepEqual(loaded[id].town_profiles,merged[id].town_profiles);
  assert.equal(base[id].town_profiles?.length||0,0);
 }
 assert.equal(JSON.stringify(shard),before);
 assert.equal(merged['2005-council:新竹市:regional:第1选举区'].town_profiles[0].registered_voters+merged['2005-council:新竹市:regional:第2选举区'].town_profiles[0].registered_voters,128379);
 assert.equal(merged['2005-council:新竹市:regional:第3选举区'].town_profiles[0].registered_voters+merged['2005-council:新竹市:regional:第4选举区'].town_profiles[0].registered_voters,98661);
 const invalid=structuredClone(shard),id='2005-council:新竹市:regional:第1选举区';invalid.contests.find(x=>x.contest_id===id).registered_voters++;
 assert.ok(!Local.merge2005HsinchuCouncilTownProfiles(invalid,base)[id].town_profiles?.length);
});

test('2002 Lienchiang source column permutation reconciles four single-town council districts',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=read('assets/history-local-2002.json'),before=JSON.stringify(shard);
 const base=Local.validateCouncilTownArchive(shard,read('assets/history-council-town-2002.json'));
 const merged=Local.merge2002LienchiangCouncilTownProfiles(shard,base);
 const loaded=await Local.loadCouncilTownArchive(shard,fetcher),fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
 const supplement=read('sources/history-council-town-profiles-2002.json');
 for(const [n,...values] of [[1,2752,49,2801,3923],[2,476,48,524,1426],[3,411,4,415,647],[4,459,8,467,592]]){
  const id='2002-council:连江县:regional:第'+n+'选举区',p=merged[id].town_profiles[0];
  assert.deepEqual(fields.map(f=>p[f]),values);
  assert.deepEqual(p.source_original_values,supplement.rejected.find(a=>a.contest_id===id).errors[0].source[0]);
  assert.deepEqual(loaded[id].town_profiles,merged[id].town_profiles);
  assert.equal(base[id].town_profiles?.length||0,0);
 }
 assert.equal(JSON.stringify(shard),before);
 const invalid=structuredClone(shard),id='2002-council:连江县:regional:第1选举区';invalid.contests.find(x=>x.contest_id===id).registered_voters++;
 assert.ok(!Local.merge2002LienchiangCouncilTownProfiles(invalid,base)[id].town_profiles?.length);
});

test('2002 Nantou district 3 NCCU township overview resolves mirror row permutation without changing candidate votes',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=read('assets/history-local-2002.json'),before=JSON.stringify(shard),id='2002-council:南投县:regional:第3选举区';
 const base=Local.validateCouncilTownArchive(shard,read('assets/history-council-town-2002.json'));
 const merged=Local.merge2002NantouCouncilTownProfiles(shard,base);
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 assert.deepEqual(merged[id].town_profiles.map(p=>[p.town,...fields.map(f=>p[f])]),[['集集镇',9131,5701,5636,65],['鱼池乡',13429,8402,8323,79],['水里乡',16606,10206,10110,96],['信义乡',6029,3741,3695,46]]);
 assert.equal(base[id].town_profiles?.length||0,0);
 assert.deepEqual(merged[id].rows,base[id].rows);
 assert.deepEqual((await Local.loadCouncilTownArchive(shard,fetcher))[id].town_profiles,merged[id].town_profiles);
 assert.equal(JSON.stringify(shard),before);
 const invalid=structuredClone(shard);invalid.contests.find(d=>d.contest_id===id).registered_voters++;
 assert.ok(!Local.merge2002NantouCouncilTownProfiles(invalid,base)[id].town_profiles?.length);
});

test('2002 Yunlin district 2 source spelling alias preserves three town and district totals',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=read('assets/history-local-2002.json'),id='2002-council:云林县:regional:第2选举区';
 const archive=read('assets/history-council-town-2002.json'),base=Local.validateCouncilTownArchive(shard,archive);
 const supp=read('sources/history-council-town-profiles-2002.json'),merged=Local.mergeCouncilTownProfiles(shard,base,supp);
 const p=merged[id].town_profiles,fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
 assert.deepEqual(p.map(x=>x.town),['斗南镇','古坑乡','大埤乡']);
 assert.deepEqual(fields.map(f=>p.reduce((s,x)=>s+x[f],0)),[51383,824,52207,77797]);
 assert.equal(p[2].source_original_town,'大碑鄉');
 assert.deepEqual((await Local.loadCouncilTownArchive(shard,fetcher))[id].town_profiles,p);
 assert.deepEqual(merged[id].rows,base[id].rows);
 const invalid=structuredClone(supp);invalid.contests.find(x=>x.contest_id===id).town_profiles[2].registered_voters++;
 assert.ok(!Local.mergeCouncilTownProfiles(shard,base,invalid)[id].town_profiles?.length);
});

test('2006 Kaohsiung official 25 polling station results reconcile 11 towns and correct electorate with provenance',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const raw=read('assets/history-local-2006.json'),before=JSON.stringify(raw),id='2006-council:高雄市:indigenous:原住民选区';
 const shard=Local.reconcile2006KaohsiungIndigenous(raw),d=shard.contests.find(x=>x.contest_id===id);
 assert.equal(d.registered_voters,6187);assert.equal(d.registered_voters_original,6189);
 assert.equal(JSON.stringify(raw),before);assert.deepEqual(shard.candidacies,raw.candidacies);
 const base=Local.validateCouncilTownArchive(shard,read('assets/history-council-town-2006.json'));
 const merged=Local.merge2006KaohsiungCouncilTownProfiles(shard,base),p=merged[id].town_profiles;
 assert.equal(p.length,11);assert.equal(p.reduce((n,x)=>n+x.stations.length,0),25);
 assert.deepEqual(['valid_votes','invalid_votes','ballots_cast','registered_voters'].map(f=>p.reduce((n,x)=>n+x[f],0)),[3325,64,3389,6187]);
 assert.deepEqual((await Local.loadCouncilTownArchive(shard,fetcher))[id].town_profiles,p);
 const bad=structuredClone(base);bad[id].rows[0].votes++;
 assert.ok(!Local.merge2006KaohsiungCouncilTownProfiles(shard,bad)[id].town_profiles?.length);
 const loaded=await Local.loadCycle(2006,'council',fetcher);
 assert.equal(loaded.contests.find(x=>x.contest_id===id).registered_voters,6187);
 assert.deepEqual((await Local.loadCouncilTownArchive(loaded,fetcher))[id].town_profiles,p);
});

test('2005 seven indigenous districts: regional original code crosswalk restores every town without changing votes',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=read('assets/history-local-2005.json'),before=JSON.stringify(shard),base=Local.validateCouncilTownArchive(shard,read('assets/history-council-town-2005.json')),evidence=read('sources/history-2005-indigenous-town-code-reconciliation.json');
 const corrected=Local.reconcile2005IndigenousTownCodes(shard,base,evidence),loaded=await Local.loadCouncilTownArchive(shard,fetcher),fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
 assert.equal(evidence.contests.length,7);let n=0,candidates=0,moved=0;
 for(const a of evidence.contests){
  const id=a.contest_id,old=base[id],x=corrected[id],d=shard.contests.find(c=>c.contest_id===id);
  assert.equal(x.town_profiles.length,a.mappings.length);n+=x.town_profiles.length;candidates+=x.rows.length;
  assert.deepEqual(loaded[id],x);assert.equal(x.rows.length,old.rows.length);
  assert.deepEqual(x.rows.map(r=>[r.candidacy_id,r.votes]),old.rows.map(r=>[r.candidacy_id,r.votes]));
  for(const r of x.rows){assert.equal(r.source_original_town,old.rows[x.rows.indexOf(r)].town);if(r.town!==r.source_original_town)moved++}
  for(const f of fields)assert.equal(x.town_profiles.reduce((s,p)=>s+p[f],0),d[f]);
  for(const p of x.town_profiles){assert.equal(x.rows.filter(r=>r.town===p.town).reduce((s,r)=>s+r.votes,0),p.valid_votes);assert.equal(p.valid_votes+p.invalid_votes,p.ballots_cast);assert.ok(p.ballots_cast<=p.registered_voters)}
 }
 assert.equal(n,146);assert.equal(candidates,483);assert.equal(moved,evidence.coverage.relocated_candidate_rows);
 assert.equal(Object.values(loaded).reduce((s,a)=>s+(a.town_profiles?.length||0),0),797);
 assert.equal(JSON.stringify(shard),before);
 const broken=structuredClone(evidence);broken.contests[0].mappings[0].candidate_rows[0].votes++;
 assert.equal(Local.reconcile2005IndigenousTownCodes(shard,base,broken)[broken.contests[0].contest_id],base[broken.contests[0].contest_id]);
 const invalid=structuredClone(evidence);invalid.contests[0].mappings[0].profile.registered_voters++;
 assert.equal(Local.reconcile2005IndigenousTownCodes(shard,base,invalid)[invalid.contests[0].contest_id],base[invalid.contests[0].contest_id]);
 const combined=await Local.loadCycle(2006,'council',fetcher),both=await Local.loadCouncilTownArchive(combined,fetcher);
 for(const a of evidence.contests)assert.deepEqual(both[a.contest_id].town_profiles,loaded[a.contest_id].town_profiles);
});

test('2002 Hualien district 4 exact original administrative code join resolves reversed township rows',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=read('assets/history-local-2002.json'),id='2002-council:花莲县:regional:第4选举区',base=Local.validateCouncilTownArchive(shard,read('assets/history-council-town-2002.json')),supp=read('sources/history-council-town-profiles-2002.json');
 const merged=Local.mergeCouncilTownProfiles(shard,base,supp),p=merged[id].town_profiles;
 assert.equal(p.length,4);assert.deepEqual(p.map(x=>[x.town,x.valid_votes,x.invalid_votes,x.ballots_cast,x.registered_voters,x.line,x.source_elbase_line]),[['瑞穗乡',3843,80,3923,7256,473,473],['玉里镇',9811,235,10046,17709,475,474],['富里乡',5164,87,5251,9064,474,475],['卓溪乡',162,10,172,327,476,476]]);
 assert.deepEqual(merged[id].rows,base[id].rows);assert.deepEqual((await Local.loadCouncilTownArchive(shard,fetcher))[id].town_profiles,p);
 const invalid=structuredClone(supp);invalid.contests.find(c=>c.contest_id===id).town_profiles[1].registered_voters++;
 assert.ok(!Local.mergeCouncilTownProfiles(shard,base,invalid)[id].town_profiles?.length);
});
