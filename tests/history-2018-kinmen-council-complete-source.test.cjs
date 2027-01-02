'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const local=process.env.KINMEN2018_COMPLETE_LOCAL,root=local||path.resolve(__dirname,'..'),sourceDir=local?root:path.join(root,'sources/history-expansion/research/2018-kinmen-council-complete-source');
const C=require(path.join(root,local?'history-coverage-patched.js':'history-coverage.js')),s=require(path.join(root,local?'formal.json':'assets/history-local-2018.json')),t=require(path.join(root,local?'council-town.json':'assets/history-council-town-2018.json')),p0=require(path.join(root,local?'council-profiles.json':'sources/history-council-town-profiles-2018.json')),e=require(path.join(root,local?'coverage-evidence-v2.json':'reports/coverage-evidence-v2.json')),p=require(path.join(sourceDir,'proof.json'));
const prevDir=local?root:path.join(root,'sources/history-expansion/research/2018-kinmen-council-source-replay'),prev=require(path.join(prevDir,local?'previous-proof.json':'evidence.json')),direct=require(path.join(prevDir,local?'previous-direct.json':'root-direct-crosscheck.json'));
const archive=Object.fromEntries(t.contests.filter(x=>x.county==='金门县').map(x=>[x.contest_id,{...x,town_profiles:p0.contests.find(y=>y.contest_id===x.contest_id).town_profiles}]));
const before=C.appendKinmen2018Replay(s,'council',e,archive,prev,direct),apply=(ss=s,ev=before,aa=archive,pp=p,of='council')=>C.appendKinmen2018CompleteCouncilSource(ss,of,ev,aa,pp),clone=x=>structuredClone(x);
const target=x=>x.entries.find(r=>r.year===2018&&r.office==='council'&&r.county==='金门县'),verified=x=>target(x)?.sourceVerified===true;
test('exact newly complete source without mutating formal assets or geography',()=>{
 const src=JSON.stringify(s),a=JSON.stringify(archive);assert(!verified(before));const out=apply();assert(verified(out));assert.equal(target(out).rosterVerified,true);
 assert.deepEqual(out.entries.filter(x=>x!==target(out)),before.entries.filter(x=>x!==target(before)));
 assert.equal(JSON.stringify(s),src);assert.equal(JSON.stringify(archive),a);const checks=out.verifiedChecks.filter(x=>x.year===2018&&x.office==='council'&&x.county==='金门县');
 assert.equal(checks.filter(x=>x.kind==='candidate_records').length,1);assert.equal(checks.filter(x=>x.kind==='council_district_profiles').length,1);
 const analyze=ev=>C.analyze(s,'council',undefined,{evidence:ev,councilTown:archive}).counties,old=analyze(before),nw=analyze(out);
 for(const row of nw){const o=old.find(x=>x.county===row.county);if(row.county==='金门县'){assert.equal(row.sourceState,'verified');assert.equal(row.status,'core');assert.equal(row.verificationSummary.conflicts,0);assert.deepEqual(row.verificationSummary,{passed:8,conflicts:0,unread:0,total:8});assert.deepEqual(row.geographyGaps,o.geographyGaps);assert.equal(row.evidenceDimensions.boundary,false);}else assert.deepEqual(row,o);}
 assert.equal(p.announcement.winners.length,19);assert.equal(p.candidates.length,35);assert.equal(p.stations.length,78);
});
test('strict proof refuses edits to original discrepancy, signatory and village station evidence',()=>{
 for(const change of [q=>q.adjudication.difference[0][4]='N',q=>q.announcement.winners.pop(),q=>q.sources['elcand.csv'].sha256='tamper',q=>q.stations[0][4][0]++,q=>q.nccuDistrictRows[0][2]='0']){
  const bad=clone(p);change(bad);assert(!verified(apply(s,before,archive,bad)));
 }
 assert(!verified(apply({...s,year:2014})));assert(!verified(apply(s,before,archive,p,'mayor')));
});
test('runtime copied vote, original candidate name/identity, party, winner and district statistics changes reject',()=>{
 for(const change of [v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).votes++,v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).candidate_name_official='tamper',v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).incumbent_at_election=false,
 v=>v.candidacies.find(x=>x.candidacy_id.endsWith('第2选举区:11')&&x.contest_id.includes('金门县')).elected_official=true,v=>v.contests.find(x=>x.contest_id===p.contests[0][0]).registered_voters++,v=>v.rows.find(x=>x.type==='council'&&x.county==='金门县').party='tamper']){
 const v=clone(s);change(v);assert(!verified(apply(v)));
 }
 for(const change of [a=>a[p.contests[0][0]].rows[0].votes++,a=>a[p.contests[0][0]].town_profiles[0].registered_voters++,a=>a[p.contests[0][0]].rows.push({...a[p.contests[0][0]].rows[0]})]){
 const a=clone(archive);change(a);assert(!verified(apply(s,before,a)));
 }
});
test('actual prepareOptions keeps other old checks and only marks exact new county source',async()=>{
 const o=await C.prepareOptions(s,'council',{evidence:e,local:{loadCouncilTownArchive:async()=>archive},fetcher:async u=>({ok:u.endsWith('2018-kinmen-council-complete-source/proof.json')||u.endsWith('2018-kinmen-council-source-replay/evidence.json')||u.endsWith('root-direct-crosscheck.json'),json:async()=>u.endsWith('2018-kinmen-council-complete-source/proof.json')?p:u.endsWith('root-direct-crosscheck.json')?direct:prev})});
 assert(verified(o.evidence));assert.deepEqual(o.evidence.entries.filter(x=>x!==target(o.evidence)),before.entries.filter(x=>x!==target(before)));
});
test('source files hashes and explicit formal loser despite raw NCCU Y',()=>{
 for(const f of Object.keys(p.sources)){const path0=path.join(sourceDir,f);if(!fs.existsSync(path0)){// full PDF originals remain publicly linked, not needed for runtime replay; required originals documented below
  assert(['bulletin12.pdf','bulletin3.pdf','meeting.pdf','stations.pdf','towns.pdf','register.pdf'].includes(f),'missing mandatory original '+f);continue;}
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path0)).digest('hex'),p.sources[f].sha256);assert.equal(fs.statSync(path0).size,p.sources[f].bytes);
 }
 const loser=p.candidates.find(x=>x[3]==='謝東龍'),winner=p.candidates.find(x=>x[3]==='王秀玉');assert.deepEqual([loser[9],loser[10],loser[13],loser[14][8]],[false,1767,'-','Y']);assert.deepEqual([winner[9],winner[10],winner[13]],[true,949,'!']);
 assert.equal(p.stations.reduce((n,x)=>n+x[4].length,0),1206);assert.equal(p.extent.rawVillageCells,538);
});

test('complete Kinmen scope passes the actual production OpenCC source audit, not just an identity converter',()=>{
 const productionNorm=require(path.join(path.resolve(__dirname,'..'),'assets/opencc.js')).Converter({from:'t',to:'cn'});
 const analyze=ev=>C.analyze(s,'council',productionNorm,{evidence:ev,councilTown:archive}).counties;
 const old=analyze(before),nw=analyze(apply());
 for(const row of nw){const prior=old.find(x=>x.county===row.county);if(row.county==='金门县'){assert.equal(row.sourceState,'verified');assert.equal(row.status,'core');assert.deepEqual(row.verificationSummary,{passed:8,conflicts:0,unread:0,total:8});assert.deepEqual(row.geographyGaps,prior.geographyGaps);assert.equal(row.evidenceDimensions.boundary,false);const q=row.verificationChecks.find(x=>x.kind==='candidate_records');assert(q?.passed);assert.deepEqual(q.actual,q.expected);}else assert.deepEqual(row,prior);}
 const loser=p.candidates.find(x=>x[3]==='謝東龍');assert.deepEqual([loser[9],loser[10],loser[13],loser[14][8]],[false,1767,'-','Y']);
});
