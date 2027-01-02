'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const local=process.env.NANTOU2014_COMPLETE_LOCAL,root=local||path.resolve(__dirname,'..'),sourceDir=local||path.join(root,'sources/history-expansion/research/2014-nantou-council-complete-source');
const C=require(local?path.join(root,'history-coverage-patched.js'):path.join(root,'history-coverage.js')),s=require(path.join(root,local?'../chiayi2014-council/formal.json':'assets/history-local-2014.json')),t=require(path.join(root,local?'../chiayi2014-council/council-town.json':'assets/history-council-town-2014.json')),p0=require(path.join(root,local?'../chiayi2014-council/council-profiles.json':'sources/history-council-town-profiles-2014.json')),e=require(local?path.join(root,'../penghu2018-council/coverage-evidence-v2.json'):path.join(root,'reports/coverage-evidence-v2.json')),p=require(path.join(sourceDir,'proof.json'));
const archive=Object.fromEntries(t.contests.filter(x=>x.county==='南投县').map(x=>[x.contest_id,{...x,town_profiles:p0.contests.find(y=>y.contest_id===x.contest_id).town_profiles}]));
const before=e,apply=(ss=s,ev=before,aa=archive,pp=p,of='council')=>C.appendNantou2014CompleteCouncilSource(ss,of,ev,aa,pp),clone=x=>structuredClone(x);
const target=x=>x.entries.find(r=>r.year===2014&&r.office==='council'&&r.county==='南投县'),verified=x=>target(x)?.sourceVerified===true;
test('exact source-only complete with all other county and boundary unchanged',()=>{
 const src=JSON.stringify(s),a=JSON.stringify(archive);assert(!verified(before));const out=apply();assert(verified(out));assert.equal(target(out).rosterVerified,true);
 assert.deepEqual(out.entries.filter(x=>x!==target(out)),before.entries.filter(x=>x!==target(before)));assert.equal(JSON.stringify(s),src);assert.equal(JSON.stringify(archive),a);
 const checks=out.verifiedChecks.filter(x=>x.year===2014&&x.office==='council'&&x.county==='南投县');assert.equal(checks.length,18);
 const analyze=ev=>C.analyze(s,'council',undefined,{evidence:ev,councilTown:archive}).counties,old=analyze(before),nw=analyze(out);
 for(const row of nw){const o=old.find(x=>x.county===row.county);if(row.county==='南投县'){assert.equal(row.sourceState,'verified');assert.equal(row.status,'core');assert.deepEqual(row.verificationSummary,{passed:18,conflicts:0,unread:0,total:18});assert.deepEqual(row.geographyGaps,o.geographyGaps);assert.equal(row.evidenceDimensions.boundary,false);}else assert.deepEqual(row,o);}
});
test('modified proof, exact alias, party or other election scopes reject',()=>{
 for(const change of [q=>q.announcement.winners.pop(),q=>q.gazetteWrappedRow.votes++,q=>q.candidateDisplaySeparatorAlias.existingDisplay="tampered",q=>q.villageDisplayAliases.pop(),q=>q.sources['regional-A-tickets.json'].sha256='tamper',q=>q.villages[0][2][0]++,q=>q.nccuOriginal.byParty['中國國民黨']++,q=>q.nccuArchivedAudit.result.records.pop(),q=>q.contests[5][3][2]++]){const bad=clone(p);change(bad);assert(!verified(apply(s,before,archive,bad)));}
 assert(!verified(apply({...s,year:2018})));assert(!verified(apply(s,before,archive,p,'mayor')));
});
test('altered runtime candidate identity, votes, winner, party and archive fields reject',()=>{
 for(const change of [v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).votes++,v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).candidate_name_official='tamper',v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).incumbent_at_election=!v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).incumbent_at_election,v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).elected_official=!v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).elected_official,v=>v.contests.find(x=>x.contest_id===p.contests[0][0]).registered_voters++,v=>v.rows.find(x=>x.type==='council'&&x.county==='南投县').party='tamper']){const v=clone(s);change(v);assert(!verified(apply(v)));}
 for(const change of [a=>a[p.contests[0][0]].rows[0].votes++,a=>a[p.contests[0][0]].town_profiles[0].registered_voters++,a=>a[p.contests[0][0]].rows.push({...a[p.contests[0][0]].rows[0]})]){const a=clone(archive);change(a);assert(!verified(apply(s,before,a)));}
});
test('actual prepareOptions verifies one county and no other entries',async()=>{
 const o=await C.prepareOptions(s,'council',{evidence:e,local:{loadCouncilTownArchive:async()=>archive},fetcher:async u=>({ok:u.endsWith('2014-nantou-council-complete-source/proof.json'),json:async()=>p})});
 assert(verified(o.evidence));assert.deepEqual(o.evidence.entries.filter(x=>x!==target(o.evidence)),before.entries.filter(x=>x!==target(before)));
});
test('source bytes, actual NCCU aggregate, signed winners and original village totals',()=>{
 for(const f of Object.keys(p.sources)){const path0=local&&['nccu.pdf','gazette.pdf'].includes(f)?path.join(root,'../chiayi2014-council',f):path.join(sourceDir,f);const spec=p.sources[f],packed=spec.packed;let raw;if(packed){const gz=fs.readFileSync(path.join(sourceDir,packed.file));assert.equal(gz.length,packed.bytes);assert.equal(crypto.createHash('sha256').update(gz).digest('hex'),packed.sha256);raw=require('node:zlib').gunzipSync(gz);}else{assert(fs.existsSync(path0),'missing mandatory original '+f);raw=fs.readFileSync(path0);}assert.equal(raw.length,spec.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),spec.sha256);}
 const v1=require(path.join(root,local?'regional-village.json':'assets/village-elections/2014-council-regional/10008.json')),v2=require(path.join(root,local?'mountain-village.json':'assets/village-elections/2014-council-mountain/10008.json'));const v3=require(path.join(root,local?'plains-village.json':'assets/village-elections/2014-council-plains/10008.json'));assert.equal(v1.units.length,262);assert.equal(v2.units.length,262);assert.equal(v3.units.length,262);
 assert.equal(p.announcement.winners.length,37);assert.equal(p.candidates.length,68);assert.equal(p.villages.length,786);assert.equal(p.villages.reduce((n,x)=>n+x[2].length,0),5020);assert.equal(p.villages.reduce((n,x)=>n+x[3][2],0),294467);assert.equal(Object.values(p.nccuOriginal.byParty).reduce((a,b)=>a+b,0),294467);
 assert.equal(p.townStats.length,39);assert.equal(p.townRows.length,236);assert.equal(p.townStats.filter(x=>x[0].includes(':mountain:')).length,13);
});
