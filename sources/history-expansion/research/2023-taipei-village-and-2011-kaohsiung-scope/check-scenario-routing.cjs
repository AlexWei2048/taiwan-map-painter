'use strict';
// An isolated integration contract for the first by-election village shard.
// This is not the website router; only the shared production validator/summarizer is exercised.
const fs=require('node:fs'),p=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const repo=p.resolve(process.argv[2]||'');
assert.ok(process.argv[2], 'Usage: node check-scenario-routing.cjs <pinned snapshot> [--json]');
const manifestFile='assets/village-elections/manifest.json',regularQueue='reports/village-backfill-queue.json';
const byQueue='reports/village-by-election-queue.json',contestFile='assets/history-by-elections.json';
const files=[manifestFile,regularQueue,byQueue,contestFile,'history-village-core.js','history-villages.js'];
const read=f=>fs.readFileSync(p.join(repo,f));
const get=f=>JSON.parse(read(f));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const digests=Object.fromEntries(files.map(f=>[f,sha(read(f))]));
const regular=get(manifestFile),vq=get(regularQueue),bq=get(byQueue);
const active=get(contestFile).contests;
assert.equal(regular.nature,'regular');
assert.equal(regular.byElectionCoverage,'not_yet_catalogued');
assert.equal(vq.nature,'regular'); assert.equal(bq.nature,'by-election');
const county='63000',cid='by:legislative:2023-01-08:台北市:3',poll='2023-01-08',job='village:'+cid;
const [task]=bq.tasks.filter(x=>x.id===job);
assert.equal(task.state,'missing');assert.equal(task.expectedVillages,null);
assert.equal(vq.tasks.some(x=>x.id===job),false);
const [target]=active.filter(c=>c.id===cid);
assert.equal(target.date,poll);
assert.equal(target.nature,'by-election');
assert.equal(target.office,'legislative');
assert.equal(target.districtNumber,3);
assert.equal(target.county,'台北市');
const sameYear=active.filter(x=>x.date.startsWith('2023-')&&x.office==='legislative'&&x.id!==cid);
assert.ok(sameYear.length>=1);
const scratch=fs.mkdtempSync(p.join(os.tmpdir(),'by-election-contract-'));
try {
 const preview='taipei-2023-by-election-preview.json';
 cp.execFileSync(process.execPath,[p.join(__dirname,'preview-by-election-loader.cjs'),repo,scratch]);
 const bytes=fs.readFileSync(p.join(scratch,preview));
 const shard=JSON.parse(bytes);
 const Core=require(p.join(repo,'history-village-core.js'));
 const keyFields=['nature','office','date','contestId','ballot','countyCode'];
 const header={nature:'by-election',office:'legislative',date:poll,contestId:cid,ballot:'regional',countyCode:county};
 const indexEntry={...header,file:'by-election-villages/2023-01-08/taipei-d3/63000.json',sha256:sha(bytes)};
 const experimentalIndex={schemaVersion:1,nature:'by-election',kind:'research-contract-only',entries:[indexEntry]};
 const key=(r)=>JSON.stringify(keyFields.map(k=>r[k]));
 function resolve(index,request,payload) {
   if(index.nature!=='by-election'||keyFields.some(k=>typeof request[k]!=='string'||!request[k]))return null;
   const results=index.entries.filter(r=>key(r)===key(request));
   if(!results.length)return null;
   assert.equal(results.length,1,'duplicate exact route');
   const e=results[0];
   assert.equal(e.file,indexEntry.file,'unreviewed logical path');
   assert.equal(e.sha256,sha(payload),'shard digest mismatch');
   const s=JSON.parse(payload);
   assert.equal(key({...s,date:s.electionDate}),key(e),'scope mismatch under same index');
   assert.deepEqual(Core.validate(s),[],'invalid vote/stat shard');
   const names=new Set(s.candidates.map(c=>c.id));
   assert.ok(s.candidates.every(c=>c.contestId===cid));
   assert.ok(s.units.every(u=>u.districtCode==='03'&&u.countyCode===county&&u.sourceCode===null&&u.boundaryStatus==='missing'&&u.memberSourceCodes.length===0&&u.votes.every(([c])=>names.has(c))),'unreviewed map link, code, district or candidate');
   assert.ok(!Object.hasOwn(s,'stations'),'precinct returns were not supplied');
   return {key:key(e),sourceVillageRows:s.units.length,
           candidateVoteCells:s.units.reduce((a,u)=>a+u.votes.length,0),
           statisticsCells:s.units.reduce((a,u)=>a+Object.keys(u.statistics).length,0),
           mapRenderable:false, certifiedHistoricalVillageCodeCount:0,
           precinctReturns:null, catalogCoverage:'not_yet_catalogued',
           originalTaskState:task.state, acceptedTrialEvidenceOnly:true};
 }
 const good=resolve(experimentalIndex,header,bytes);
 assert.deepEqual([good.sourceVillageRows,good.candidateVoteCells,good.statisticsCells],[62,186,248]);
 const badHeaders=[['regular mode',{nature:'regular'}],['annual/no-contest',{contestId:undefined}],
   ['date-only fallback',{contestId:''}],['other date',{date:sameYear[0].date}],
   ['other contest same year and office',{date:sameYear[0].date,contestId:sameYear[0].id}],
   ['other county',{countyCode:'65000'}],['indigenous ballot',{ballot:'plains'}],
   ['wrong office',{office:'council'}]];
 for(const [name,delta] of badHeaders)assert.equal(resolve(experimentalIndex,{...header,...delta},bytes),null,name);
 const invalid=[];
 function reject(name,action,regex){ assert.throws(action,regex);invalid.push(name); }
 reject('duplicate registration',()=>resolve({...experimentalIndex,entries:[indexEntry,indexEntry]},header,bytes),/duplicate/);
 reject('wrong directory',()=>resolve({...experimentalIndex,entries:[{...indexEntry,file:'assets/village-elections/2023-legislative-regional/63000.json'}]},header,bytes),/unreviewed logical path/);
 reject('changed bytes',()=>resolve(experimentalIndex,header,Buffer.concat([bytes,Buffer.from('\n')])),/digest mismatch/);
 function mutated(s){
   const b=Buffer.from(JSON.stringify(s));
   return ()=>resolve({...experimentalIndex,entries:[{...indexEntry,sha256:sha(b)}]},header,b);
 }
 reject('cross-contest data with valid digest',mutated({...shard,contestId:sameYear[0].id}),/scope mismatch/);
 const borrowed=structuredClone(shard);borrowed.units[0].sourceCode='6300001';
 reject('unverified village code with valid digest',mutated(borrowed),/unreviewed map link|invalid vote/);
 const original=structuredClone(shard);original.stations=[{id:'0001'}];
 reject('unverified station rows',mutated(original),/precinct returns/);
 const broken=structuredClone(shard);broken.units[0].statistics.valid_votes+=1;
 reject('unreconciled vote totals',mutated(broken),/invalid vote/);
 // Real regular selector uses year/office/ballot only. The alternative index must not be spliced into that list.
 const siteLoader=read('history-villages.js').toString('utf8');
 assert.ok(siteLoader.includes('d.year===context.year&&d.office===context.office&&d.ballot===ballot'));
 const annual={year:2024,office:'legislative',ballot:'regional'};
 const control=regular.datasets.find(d=>d.year===annual.year&&d.office===annual.office&&d.ballot===annual.ballot);
 assert.equal(control.id,'2024-legislative-regional');
 assert.ok(!regular.datasets.some(d=>d.contestId===cid));
 assert.ok(!vq.tasks.some(t=>t.id===job));
 assert.deepEqual(Object.fromEntries(files.map(f=>[f,sha(read(f))])),digests);
 const result={schemaVersion:1,mode:'detached-route-contract-only',
  baseMain:'472d60f9f0ee0511d0cc67e45836276f3a650d93',
  retainedOriginalDigests:digests,experimentalIndex,trialResult:good,
  nonMatches:badHeaders.map(x=>x[0]),rejections:invalid,
  controls:{otherByElection:sameYear[0].id,realAnnualControl:control.id,regularDatasets:regular.datasets.length,
      unchangedRegularQueue:vq.tasks.length,unchangedByElectionQueue:bq.tasks.length,
      formalCatalogCoverage:regular.byElectionCoverage,formalTaskState:task.state}};
 if(process.argv[3]==='--json')console.log(JSON.stringify(result,null,2));
 else {
    assert.deepEqual(result,JSON.parse(fs.readFileSync(p.join(__dirname,'scenario-routing-receipt.json'))));
    console.log('PASS: exact by-election route, 8 non-matches, 7 rejections; regular route and both audit queues untouched.');
 }
} finally {fs.rmSync(scratch,{recursive:true,force:true})}
