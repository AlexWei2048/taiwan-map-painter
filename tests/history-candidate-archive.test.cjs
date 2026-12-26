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
 assert(r.filter(x=>x.sourceStatus.startsWith('二手票表')).every(x=>x.incumbent===null&&(x.initialElectedEvidence?typeof x.elected==='boolean':x.elected===null)));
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

test('1991 initial winner overlay is limited to 172 evidence-matched records and preserves every other field',async()=>{
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const proof=read('sources/history-expansion/national-assembly-1991-initial-winner-runtime-review.json'),raw=fs.readFileSync(path.join(root,proof.rawPath));
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),proof.sha256);
 assert.equal(proof.entries.length,43);assert.equal(proof.entries.filter(x=>x.elected===true).length,42);
 const fetcher=async p=>({ok:true,json:async()=>read(p)});
 // The pre-overlay pipeline is the same inventory assembly and registration annotation.
 // Compare against that pipeline even in CI's shallow checkout. The isolated run
 // independently compared the old fixed commit's actual loader (49540383091).
 const inventory=read('reports/history-expansion-national-assembly-1991-roster-inventory.json');
 const paths=[...new Set([...inventory.districts.map(d=>d.sourceFile),'sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json'])];
 const files=Object.fromEntries(paths.map(p=>[p,read(p)]));
 const bulletins=['east-islands','keelung-hsinchu-chiayi','miaoli-nantou-yunlin','taichung','taoyuan-changhua','tainan','pingtung-kaohsiung-city'].map(x=>read('sources/history-expansion/research/1991-assembly-'+x+'-bulletins/evidence.json'));
 const old=A.annotateAssembly1991(A.assemble1991(inventory,files),bulletins),next=await A.load1991(fetcher);
 assert.equal(old.length,468);assert.equal(next.length,old.length);
 const key=r=>[r.county,r.district,r.number,r.name,r.votes,r.sourcePath].join('|');
 const supplement=proof.centralSupplement169;assert.equal(supplement.entries.length,74);
 const entries=new Map([...proof.entries,...supplement.entries,...supplement.variantAdjudication.entries,...proof.cityVariantAdjudication170.entries].map(x=>[[x.county,x.district===null?x.county:'第'+x.district+'选区',x.number,x.name,x.votes,x.sourcePath].join('|'),x]));
 const se=read("sources/history-expansion/research/1991-assembly-original-elected-south-east/runtime-adoption-review.json"),seMap=new Map(se.entries.map(x=>[[x.county,x.district,x.number,x.name,x.votes,x.sourcePath].join('|'),x]));
 assert.equal(seMap.size,50);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,se.source.rawPath))).digest('hex'),se.source.sha256);
 assert.equal(entries.size,122);let changed=0,seChanged=0;
 for(const [i,r] of old.entries()){
  const n=next[i],x=entries.get(key(r));
  if(!x){
   const z=seMap.get(key(r));
   if(z){assert.equal(r.elected,null);assert.equal(r.reportedElected,true);assert.equal(r.ballot,z.ballot);
    const archive=read(z.proofPath);assert.equal(archive.source.sha256,se.source.sha256);
    const match=archive.records.filter(p=>(p.county??'')===z.county&&(p.referenceBallotNumber??p.ballotNumberInReference)===z.number&&(p.candidateName??p.referenceName??p.name)===z.name&&p.votes===z.votes&&p.elected===true&&p.printedPage===z.printedPage);
    assert.equal(match.length,1);assert.deepEqual(n,{...r,elected:true,initialElectedEvidence:z.proofPath,initialElectedNotice:se.noticeNumber,sourceStatus:r.sourceStatus.replace('正式当选及推荐待核','首次当选公告逐人核验；正式推荐仍待核')});seChanged++;continue;
   }
   if(r.county==='連江縣'&&r.ballot==='regional'){
    const q=read('reports/research-handoffs/20261223-lienchiang1991-original-winners.json'),v=q.records.find(k=>k.number===r.number&&k.name===r.name&&k.votes===r.votes);assert(v);
    assert.deepEqual(n,{...r,elected:v.elected,initialElectedEvidence:'reports/research-handoffs/20261223-lienchiang1991-original-winners.json',initialElectedNotice:q.noticeNumber,sourceStatus:r.sourceStatus+'；当届登记全名册与首次当选公告印54页逐人核验'});continue
   }
   assert.deepEqual(n,r);continue
  }
  const source=read(x.sourcePath),group=source.districts.filter(d=>d.county===x.county&&d.number===x.district);
  assert.equal(group.length,1);assert.equal(group[0].candidates.filter(p=>p.number===x.number&&p.name===x.name&&p.votes===x.votes&&p.elected===x.elected).length,1);
  const archive=read(x.proofPath),has516=x.proofPath.endsWith('/1991-assembly-gazette-winners-page49/evidence.json');
  if(!has516)assert.equal(archive.source.sha256,proof.sha256);
  const match=archive.records.filter(p=>p.county===x.county&&p.district===x.district&&(p.referenceBallotNumber??p.ballotNumberInReference)===x.number&&(p.candidateName??p.referenceName??p.name)===x.name&&p.votes===x.votes&&p.elected===true);
  assert.equal(match.length,Number(x.elected));if(x.elected&&!has516)assert.equal(match[0].printedPage,x.printedPage);
  else if(has516){const c=group[0].candidates.find(p=>p.number===x.number);assert.equal(c.officialWinnerNotice.printedPage,x.printedPage);assert.equal(c.officialWinnerNotice.pdfPage,x.pdfPage);}
  else{assert.equal(group[0].candidates.find(p=>p.number===x.number).electedVerification,'official-initial-announcement');assert.deepEqual(archive.records.filter(p=>p.county==='臺中縣'&&p.district===3).map(p=>p.referenceBallotNumber).sort((a,b)=>a-b),[1,2,3,5]);}
  assert.equal(r.elected,null);assert.equal(r.reportedElected,x.elected);
  assert.deepEqual(n,{...r,elected:x.elected,initialElectedEvidence:x.proofPath,initialElectedNotice:proof.noticeNumber,sourceStatus:r.sourceStatus.replace('正式当选及推荐待核','首次当选公告逐人核验；正式推荐仍待核')});
  changed++;
 }
 assert.equal(changed,122);assert.equal(seChanged,50);
 for(const h of proof.held){const match=next.filter(x=>x.county===h.county&&x.district==='第'+h.district+'选区'&&x.number===h.number&&x.name===h.name&&x.votes===h.votes);assert.equal(match.length,1);assert.equal(match[0].elected,['楊嘉猷','曾憲棨'].includes(h.name)?true:null);}
 const variantBad=structuredClone(proof);variantBad.centralSupplement169.variantAdjudication.entries[0].votes++;
 await assert.rejects(A.load1991(async p=>({ok:true,json:async()=>p==='sources/history-expansion/national-assembly-1991-initial-winner-runtime-review.json'?variantBad:read(p)})),/异文补件键错误/);
 const cityBad=structuredClone(proof);cityBad.cityVariantAdjudication170.entries[0].votes++;
 await assert.rejects(A.load1991(async p=>({ok:true,json:async()=>p==='sources/history-expansion/national-assembly-1991-initial-winner-runtime-review.json'?cityBad:read(p)})),/台北首次当选异文核验键错误/);
 const bad=structuredClone(proof);bad.entries[0].votes++;
 await assert.rejects(A.load1991(async p=>({ok:true,json:async()=>p==='sources/history-expansion/national-assembly-1991-initial-winner-runtime-review.json'?bad:read(p)})),/核验不符/);
 const seBad=structuredClone(se);seBad.entries[0].votes++;
 await assert.rejects(A.load1991(async p=>({ok:true,json:async()=>p==="sources/history-expansion/research/1991-assembly-original-elected-south-east/runtime-adoption-review.json"?seBad:read(p)})),/东南首次当选补件键错误/);
 const dup=structuredClone(se);dup.entries[1]=dup.entries[0];
 await assert.rejects(A.load1991(async p=>({ok:true,json:async()=>p==="sources/history-expansion/research/1991-assembly-original-elected-south-east/runtime-adoption-review.json"?dup:read(p)})),/东南首次当选补件键错误/);
 console.log('Exact runtime delta: 172 elected fields (171 true, 1 false), 293 other records unchanged plus 3 Lienchiang exact results; raw SHA-256 verified; 50 southeast records exact');
});

test('1989 PR291 education ballot 5 shows the already-staged incumbent only',()=>{
 const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),proof=require('../reports/research-handoffs/20261226-pr291-chen-incumbent-runtime-proof.json'),prior=require('../reports/research-handoffs/20261207-legislative1989-registration-291-292.json'),meta=require('../assets/legislative-1989-bulletin-metadata-176.json');
 const before=A.annotateLegislative1989Bulletins(A.stagedRecords(raw,'legislative',1989),meta,raw),after=A.annotateLegislative1989PR291Incumbent(before,proof,raw,prior);
 const idx=before.findIndex(r=>r.district==='教育團體'&&r.number===5);assert(idx>=0);assert.equal(before[idx].incumbent,null);assert.equal(after[idx].elected,null);assert.deepEqual(after[idx],{...before[idx],incumbent:true,incumbentSource:proof.registration.source,sourceStatus:before[idx].sourceStatus+'；当届公报职业栏明载立法委员，同年院会质询记录佐证'});assert.deepEqual(after.filter((x,i)=>i!==idx),before.filter((x,i)=>i!==idx));
 const bad=structuredClone(prior);bad.evidence.find(e=>e.pr===291).roster.find(r=>r.district==='教育團體'&&r.ballot==='5').printed_public_office='教師';assert.throws(()=>A.annotateLegislative1989PR291Incumbent(before,proof,raw,bad),/教育团体现任证据不符/);
});
