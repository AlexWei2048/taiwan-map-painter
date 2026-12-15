'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-candidate-archive.js');
test('staged rows preserve the raw vote but do not certify nomination or elected outcome',()=>{
 const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),r=A.stagedRecords(raw,'legislative',1989);
 assert.equal(r.length,302);assert(r.every(x=>x.archiveOnly&&x.elected===null&&x.incumbent===null&&x.listedParty));assert(r.filter(x=>x.ballot==='occupation').every(x=>x.share===null));assert.equal(r.find(x=>x.name==='趙少康').votes,139641);
 assert(A.years('legislative').includes(1989));assert(A.years('provincial-council').includes(1989));assert(A.years('national-assembly').includes(1991));
});
test('2005 final nominees have documented ranks and no personal votes',()=>{
 const raw=require('../assets/history-national-assembly-2005.json'),r=A.assemblyLists(raw);assert.equal(r.length,686);assert.equal(r.filter(x=>x.elected===true).length,300);assert(r.every(x=>x.votes===null&&x.share===null&&Number.isInteger(x.number)&&!x.archiveOnly&&x.national&&Number.isInteger(x.partyVotes)&&Number.isInteger(x.partySeats)&&Number.isInteger(x.partyNominations)));
});
test('1996 list rows require explicit evidence for elected status',()=>{
 const l=require('../sources/history-expansion/national-assembly-1996-list-roster-staging.json'),e=require('../sources/history-expansion/national-assembly-1996-list-election-evidence.json'),r=A.assemblyLists({year:1996,listGroups:l.groups,listEvidence:e});
 assert.equal(r.length,159);assert(r.every(x=>x.votes===null&&x.share===null&&x.archiveOnly));assert(r.some(x=>x.elected===null));assert(r.some(x=>x.elected===true||x.elected===false));
});

test('1991 inventory chooses one archive per district and preserves unknowns',async()=>{
 const fs=require('node:fs/promises'),path=require('node:path');
 const r=await A.load1991(async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))}));
 assert.equal(r.length,468);assert.equal(r.filter(x=>x.ballot==='regional').length,459);assert.equal(r.filter(x=>x.ballot!=='regional').length,9);
 assert.equal(r.filter(x=>x.sourceStatus.startsWith('当届选委会原件')).length,100);
 assert(r.filter(x=>x.sourceStatus.startsWith('二手票表')).every(x=>x.elected===null&&x.incumbent===null));
 assert.equal(r.filter(x=>x.bulletinSource).length,306);assert.equal(r.filter(x=>x.bulletinNameVariant).length,5);assert.equal(r.filter(x=>x.bulletinSource&&!x.bulletinNameVariant&&x.gender!==null).length,301);assert.equal(r.filter(x=>x.registrationRecommendationVerified).length,265);
 assert(r.filter(x=>x.bulletinNameVariant).every(x=>x.gender===null));const conflict=r.find(x=>x.name==='許家琛');assert.equal(conflict.party,'無黨籍');assert.equal(conflict.bulletinRecommendation,'中國國民黨');assert.equal(conflict.registrationRecommendationVerified,false);
 const cancelled=r.filter(x=>x.sourceStatus.includes('撤销登记'));assert.equal(cancelled.length,1);assert.equal(cancelled[0].votes,null);assert.equal(cancelled[0].elected,null);
 assert(r.every(x=>x.archiveOnly));assert(!r.some(x=>x.listCandidate));
 assert.equal(new Set(r.map(x=>JSON.stringify([x.ballot,x.county,x.district,x.number]))).size,r.length);
});


test('candidate spectrum reports one reconciled national result per ticket, preserving unknown metadata',()=>{
 const D=require('../history-discovery.js'), C=require('../history-observation-core.js');
 for(const year of [1996,2000,2004,2008,2012,2016,2020,2024]){
  const shard=require('../assets/history-president-'+year+'.json'), official=D.presidentSearchRecords(shard), local=C.candidateRecords(shard,'president');
  const rows=A.nationalCandidateRecords(local,official);assert.equal(rows.length,official.length);assert.equal(rows.reduce((sum,r)=>sum+r.votes,0),shard.national.valid_votes);assert.ok(rows.every(r=>r.national&&r.district==='所有县市汇总'&&r.reportingCounties.length>0));
  assert.ok(rows.every(r=>r.share===r.votes/shard.national.valid_votes*100));
  if(year===2012){const ma=rows.find(r=>r.name==='马英九');assert.equal(ma.votes,6891139);assert.equal(ma.share.toFixed(2),'51.60');assert.equal(ma.elected,true)}
  if(year===2008){const ma=rows.find(r=>r.name==='马英九');assert.equal(ma.votes,7659014);assert.equal(ma.share.toFixed(2),'58.45')}
 }
 assert.throws(()=>A.nationalCandidateRecords([],[]),/未能对账/);
 const row={name:'甲',number:1,national:true};assert.equal(A.nationalCandidateRecords([{...row,incumbent:true},{...row,incumbent:false}],[row])[0].incumbent,null);
});

test('Candidate archives keep exact contest dates instead of a merged cycle year',()=>{
 const C=require('../history-observation-core.js');
 const s={year:2022,elections:[{election_id:'mayor',office:'mayor',election_date:'2022-11-26'}],contests:[{contest_id:'a',election_id:'mayor',county_name:'嘉义市',election_date:'2022-12-18'},{contest_id:'b',election_id:'mayor',county_name:'台北市'},{contest_id:'c',election_id:'mayor',county_name:'台南市',election_date:'2022-11-26'}],candidacies:['a','b','c'].map(contest_id=>({contest_id,candidate_name:'甲'}))};
 const rows=A.withPollingDates(C.candidateRecords(s,'mayor'),'mayor',2022,s);
 assert.deepEqual(rows.map(r=>r.date),['2022-12-18','2022-11-26','2022-11-26']);
 assert.equal(A.candidateDateLabel(rows[0]),'2022-12-18');
 assert.equal(C.timelineRecords(rows)[0].records.at(-1).date,'2022-12-18');
 const combined={year:2006,elections:[{election_id:'a',office:'mayor',election_date:'2005-12-03'},{election_id:'b',office:'mayor',election_date:'2006-12-09'}],contests:[{contest_id:'a',election_id:'a'},{contest_id:'b',election_id:'b'}]};
 assert.deepEqual(A.withPollingDates([{contestId:'a'},{contestId:'b'},{contestId:'missing'}],'mayor',2006,combined).map(r=>r.date),['2005-12-03','2006-12-09',null]);
});
test('Candidate archive dates cover missing single-day snapshots, historical rosters and by-elections without guessing',()=>{
 for(const [office,year,date] of [['president',2024,'2024-01-13'],['legislative',2016,'2016-01-16'],['legislative',2012,'2012-01-14'],['council',1989,'1989-12-02'],['township',1990,'1990-01-20'],['national-assembly',1991,'1991-12-21'],['national-assembly',2005,'2005-05-14']]){
  assert.equal(A.withPollingDates([{year}],office,year)[0].date,date);
 }
 assert.equal(A.withPollingDates([{date:'2020-08-15',nature:'by-election'}],'mayor',2020)[0].date,'2020-08-15');
 assert.equal(A.withPollingDates([{nature:'by-election'}],'legislative',2020)[0].date,null);
 assert.equal(A.candidateDateLabel({year:1994,date:null}),'1994 · 投票日期待核');
 assert.equal(A.validPollingDate('2022-02-30'),null);
 assert.equal(A.validPollingDate('2022'),null);
});
