'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const local=process.env.LIENCHIANG2018_COMPLETE_LOCAL,root=local?path.join(local,'../kinmen2018-council'):path.resolve(__dirname,'..'),sourceDir=local||path.join(root,'sources/history-expansion/research/2018-lienchiang-council-complete-source');
const C=require(local?path.join(sourceDir,'history-coverage-patched.js'):path.join(root,'history-coverage.js')),s=require(path.join(root,local?'formal.json':'assets/history-local-2018.json')),t=require(path.join(root,local?'council-town.json':'assets/history-council-town-2018.json')),p0=require(path.join(root,local?'council-profiles.json':'sources/history-council-town-profiles-2018.json')),e=require(path.join(root,local?'coverage-evidence-v2.json':'reports/coverage-evidence-v2.json')),p=require(path.join(sourceDir,'proof.json'));
const archive=Object.fromEntries(t.contests.filter(x=>x.county==='连江县').map(x=>[x.contest_id,{...x,town_profiles:p0.contests.find(y=>y.contest_id===x.contest_id).town_profiles}]));
const before=e,apply=(ss=s,ev=before,aa=archive,pp=p,of='council')=>C.appendLienchiang2018CompleteCouncilSource(ss,of,ev,aa,pp),clone=x=>structuredClone(x);
const target=x=>x.entries.find(r=>r.year===2018&&r.office==='council'&&r.county==='连江县'),verified=x=>target(x)?.sourceVerified===true;
test('exact source-only complete with all other county and boundary unchanged',()=>{
 const src=JSON.stringify(s),a=JSON.stringify(archive);assert(!verified(before));const out=apply();assert(verified(out));assert.equal(target(out).rosterVerified,true);
 assert.deepEqual(out.entries.filter(x=>x!==target(out)),before.entries.filter(x=>x!==target(before)));assert.equal(JSON.stringify(s),src);assert.equal(JSON.stringify(archive),a);
 const checks=out.verifiedChecks.filter(x=>x.year===2018&&x.office==='council'&&x.county==='连江县');assert.equal(checks.length,10);
 const analyze=ev=>C.analyze(s,'council',undefined,{evidence:ev,councilTown:archive}).counties,old=analyze(before),nw=analyze(out);
 for(const row of nw){const o=old.find(x=>x.county===row.county);if(row.county==='连江县'){assert.equal(row.sourceState,'verified');assert.equal(row.status,'core');assert.deepEqual(row.verificationSummary,{passed:10,conflicts:0,unread:0,total:10});assert.deepEqual(row.geographyGaps,o.geographyGaps);assert.equal(row.evidenceDimensions.boundary,false);}else assert.deepEqual(row,o);}
});
test('modified proof, combined station values and other election scopes reject',()=>{
 for(const change of [q=>q.announcement.winners.pop(),q=>q.sources['elcand.csv'].sha256='tamper',q=>q.stations[0][4][0]++,q=>q.nccuDistrictRows[0][2]='0',q=>q.signedRoster.namesByDistrictAndBallot[0].pop(),q=>q.rawCountyOriginals['elctks.csv'][0][7]='0']){const bad=clone(p);change(bad);assert(!verified(apply(s,before,archive,bad)));}
 assert(!verified(apply({...s,year:2014})));assert(!verified(apply(s,before,archive,p,'mayor')));
});
test('altered runtime candidate identity, votes, winner, party and archive fields reject',()=>{
 for(const change of [v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).votes++,v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).candidate_name_official='tamper',v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).incumbent_at_election=false,v=>v.candidacies.find(x=>x.candidacy_id===p.candidates[0][0]).elected_official=true,v=>v.contests.find(x=>x.contest_id===p.contests[0][0]).registered_voters++,v=>v.rows.find(x=>x.type==='council'&&x.county==='连江县').party='tamper']){const v=clone(s);change(v);assert(!verified(apply(v)));}
 for(const change of [a=>a[p.contests[0][0]].rows[0].votes++,a=>a[p.contests[0][0]].town_profiles[0].registered_voters++,a=>a[p.contests[0][0]].rows.push({...a[p.contests[0][0]].rows[0]})]){const a=clone(archive);change(a);assert(!verified(apply(s,before,a)));}
});
test('actual prepareOptions verifies one county and no other entries',async()=>{
 const o=await C.prepareOptions(s,'council',{evidence:e,local:{loadCouncilTownArchive:async()=>archive},fetcher:async u=>({ok:u.endsWith('2018-lienchiang-council-complete-source/proof.json'),json:async()=>p})});
 assert(verified(o.evidence));assert.deepEqual(o.evidence.entries.filter(x=>x!==target(o.evidence)),before.entries.filter(x=>x!==target(before)));
});
test('source bytes, winner and original combined groups preserved',()=>{
 for(const f of Object.keys(p.sources)){const path0=path.join(sourceDir,f);const path1=local&&!fs.existsSync(path0)?path.join(root,f):path0;if(!fs.existsSync(path1)){assert(['bulletin.pdf','register.pdf','elbase.csv','elprof.csv','elctks.csv'].includes(f),'missing mandatory original '+f);continue;}assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path1)).digest('hex'),p.sources[f].sha256);assert.equal(fs.statSync(path1).size,p.sources[f].bytes);}
 assert.equal(p.announcement.winners.length,9);assert.equal(p.candidates.length,13);assert.equal(p.stations.length,9);assert.equal(p.stations.filter(x=>x[7]==='combined').length,8);assert.equal(p.stations.reduce((n,x)=>n+x[4].length,0),39);assert.equal(p.stations.reduce((n,x)=>n+x[5][2],0),7489);
});

test('complete Lienchiang scope passes actual production OpenCC without changing other county audits or original groups',()=>{
 const productionNorm=require(path.join(path.resolve(__dirname,'..'),'assets/opencc.js')).Converter({from:'t',to:'cn'});
 const analyze=ev=>C.analyze(s,'council',productionNorm,{evidence:ev,councilTown:archive}).counties;
 const old=analyze(before),nw=analyze(apply());
 for(const row of nw){const prior=old.find(x=>x.county===row.county);if(row.county==='连江县'){assert.equal(row.sourceState,'verified');assert.equal(row.status,'core');assert.deepEqual(row.verificationSummary,{passed:10,conflicts:0,unread:0,total:10});assert.deepEqual(row.geographyGaps,prior.geographyGaps);assert.equal(row.evidenceDimensions.boundary,false);const q=row.verificationChecks.find(x=>x.kind==='candidate_records');assert(q?.passed);assert.deepEqual(q.actual,q.expected);}else assert.deepEqual(row,prior);}
 assert.deepEqual([p.candidates.length,p.announcement.winners.length,p.stations.length,p.stations.filter(x=>x[7]==='combined').length],[13,9,9,8]);
});
