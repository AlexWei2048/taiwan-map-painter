const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8'), json=p=>JSON.parse(read(p));
const r=json('reports/research-handoffs/20261226-priority-47-part3-18-adoption-triage.json'), rows=new Map(r.rows.map(x=>[x.number,x]));
test('18 fixed historical PRs: no new or online completion asserted',()=>{
 assert.deepEqual([...rows.keys()],[51,53,54,84,104,107,110,148,203,274,275,277,278,280,281,282,283,284]);
 assert.equal(r.baseCandidate,'53b1127251b371068a8a0ab2a823153e00901fc7');
 for(const x of rows.values()){
  assert.equal(x.githubState,'Closed'); assert.match(x.fixedHead,/^[a-f0-9]{40}$/);
  assert.equal(x.scopeNotExhaustive,true); assert.deepEqual([x.newDataFields,x.newMaps,x.taskClosures,x.closureApproved,x.freshOriginalRefetch,x.onlineVerifiedByThisReceipt],[0,0,0,false,false,false]);
  assert.ok(x.originalPins.some(p=>p.originalBlob)); assert.ok(x.currentDependencies.length>=2);
  for(const p of x.originalPins){assert.equal(p.head,x.fixedHead); for(const s of [p.originalBlob,p.currentBlob])if(s!==null)assert.match(s,/^[a-f0-9]{40}$/);assert.equal(p.exact,Boolean(p.originalBlob&&p.currentBlob===p.originalBlob))}
  for(const p of x.currentDependencies) assert.match(p.blob,/^[a-f0-9]{40}$/);
  for(const p of x.originalSourceFingerprints) assert.match(p.sha256,/^[a-f0-9]{64}$/);
 }
 assert.equal(rows.get(51).classification,'candidate_correction_pending_release');
 assert.deepEqual(rows.get(51).details.changes,[[2,7,'賈先德',11636,11836],[5,4,'陳田錨',19623,19622]]);
 assert.deepEqual([r.summary.netNewDataFields,r.summary.netNewMaps,r.summary.netTaskClosures,r.summary.netClosedPR],[0,0,0,0]);
});
test('1991 Taipei split original registration maintains 62 records and two old variants',()=>{
 const p=json('sources/history-expansion/research/1991-assembly-taipei-city-d1-d3-bulletins/evidence.json'), q=json('sources/history-expansion/research/1991-assembly-taipei-city-d2-bulletin/evidence.json');
 const rec=[...p.districts,{district:2,records:q.records}].flatMap(d=>d.records.map(x=>({...x,district:d.district})));
 assert.equal(rec.length,62); assert.equal(new Set(rec.map(x=>x.district+':'+x.number)).size,62);
 const x=rows.get(84).details;assert.deepEqual([x.nameEqual,x.genderEqual,x.printedRecommendationEqual,x.recommendationEqual],[60,62,62,62]);
 assert.deepEqual(x.variants,[[1,15,'李成獄','李成嶽'],[3,23,'楊裕灝','楊裕瀨']]);
 for(const [d,n,old,current] of x.variants)assert.equal(rec.find(x=>x.district===d&&x.number===n).name,current);
});
test('Pingtung former five return sets independently scoped and not doubled',()=>{
 const p=json('reports/research-handoffs/20261207-pingtung-five-returns-acceptance.json');
 for(const n of [274,275,277])assert.equal(p.research.find(x=>x.pr===n).head,rows.get(n).fixedHead);
 assert.deepEqual(p.records.map(x=>[x.year,x.office,x.contests.length,x.rows.length,x.townProfiles.length,x.townVotes.length,x.registration.length]),[[1993,'mayor',1,4,33,132,4],[1997,'mayor',1,3,33,99,3],[1998,'township',33,83,0,0,0],[2001,'mayor',1,3,33,99,3],[2002,'township',33,88,0,0,0]]);
 assert.equal(r.summary.existingPingtungMayorTownVoteCells,330);assert.equal(r.summary.existingPingtungMayorTownStatistics,396);
 assert.equal(rows.get(274).details.existingTownVoteCells+rows.get(275).details.existingTownVoteCells,330);
 assert.equal(rows.get(277).details.existingStatistics,264);
 assert.match(read('history-coverage.js'),/function appendPingtungFive/);
});
test('33 positively adjudicated original identities and one unproved negative hold',()=>{
 const p=json('reports/research-handoffs/20261207-assembly96-incumbency-34.json');
 for(const n of [280,281,282,283,284]){
 const actual=p.records.filter(x=>x.pr===n).map(x=>({key:x.district_code+'|'+x.number,name:x.name,sourceSha256:x.source.sha256,decision:x.proposed_incumbent}));
 assert.deepEqual(rows.get(n).details.records,actual);
 }
 assert.deepEqual([280,281,282,283,284].map(n=>rows.get(n).details.records.length),[4,4,10,12,3]);
 assert.deepEqual(rows.get(280).details.pending,p.pending.filter(x=>x.pr===280).map(x=>({key:x.district_code+'|'+x.number,name:x.name,sourceSha256:x.source.sha256,decision:x.proposed_incumbent})));
 assert.equal(rows.get(280).details.pending[0].decision,null);
 assert.match(read('history-assembly-1996.js'),/function incumbentAdjudications/);
});
test('1999 Yilan staging original scope is intact, no public promotion claim',()=>{
 const a=json('sources/history-expansion/national-assembly-by-elections-staging.json').records.find(x=>x.date==='1999-03-27'&&x.county==='宜蘭縣');
 assert.equal(a.townVotes.length,6);
 const sum=[1,2].map(n=>a.townVotes.reduce((s,t)=>s+t.candidates.find(c=>c.number===n).votes,0));
 assert.deepEqual(sum,[21924,17697]);assert.equal(sum[0]+sum[1],39621);
 assert.deepEqual(a.candidates.map(x=>[x.gender,x.incumbent]),[['男',null],['女',null]]);
 assert.equal(rows.get(148).details.onlinePromoted,false);
});
test('1997 Pingtung catalog-only original notice gap not presented as verified',()=>{
 const x=rows.get(278), c=json('assets/history-by-elections.json').contests.find(x=>x.id==='by:council:1997-01-19:屏东县:16'), row=c.partial_candidate_returns.rows[0];
 assert.equal(x.classification,'catalog_only_original_notice_missing');
 assert.equal(c.status,'catalog-only');assert.deepEqual([row.name,row.reportedElected,row.elected,row.votes,row.number,row.party,row.incumbent],['沙本賞',true,null,null,null,null,null]);
 assert.equal(x.relatedRemainingTasks[0].taskId,'by:council:1997-01-19:屏东县:16#tickets');
});
