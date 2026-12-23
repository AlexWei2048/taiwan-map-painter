'use strict';
const fs=require('node:fs'),p=require('node:path'),a=require('node:assert/strict'),h=require('node:crypto');
const root=p.resolve(process.argv[2]),read=f=>JSON.parse(fs.readFileSync(p.join(root,f),'utf8')),
 local=f=>JSON.parse(fs.readFileSync(p.join(__dirname,f),'utf8'));
const evidence=local('central-batch-evidence.json');
const pdf=fs.readFileSync(p.join(__dirname,'raw/cec-38157.pdf'));
a.equal(pdf.subarray(0,5).toString(),'%PDF-');
a.equal(h.createHash('sha256').update(pdf).digest('hex'),evidence.sha256);
const rows=local('central-batch-notice-rows.json'), holds=local('central-batch-remaining.json').held;
a.equal(rows.length,76);
const ar=read('sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json').records;
a.equal(ar.length,26);
const central=read('sources/history-expansion/national-assembly-1991-central-winner-review.json');
a.equal(central.source.sha256,evidence.sha256);
const seen=new Set(), candidates=[], excluded=[], deferred=[], already=[], archived=[];
(async()=>{
const data=await require(p.join(root,'history-candidate-archive.js')).load1991(async f=>({ok:true,json:async()=>read(f)}));
a.equal(data.length,468);
for(const x of rows){
 const county=x.county_as_printed.replace('台','臺'), n=x.district?Number(x.district):null,
   district=n==null?county:'第'+n+'选区', name=x.name_as_printed, votes=Number(x.votes_as_read),
   pdfPage=Number(x.pdf_page), printedPage=pdfPage+46;
 a.ok(Number.isSafeInteger(votes)&&votes>0);
 const paperKey=[county,n,name,votes].join('|');
 a.ok(!seen.has(paperKey));seen.add(paperKey);
 const pool=data.filter(v=>v.county===county&&v.district===district&&v.ballot==='regional'&&v.votes===votes);
 const hold=holds[name];
 if(hold){
  const v=pool.filter(v=>v.name===hold||v.name===name); a.equal(v.length,1,name);
  if(v[0].name===name) a.ok(central.records.some(q=>q.county===county&&q.district===n&&q.referenceName===name&&q.announcementName===hold&&q.votes===votes),name);
  deferred.push({county,n,originalName:name,rosterName:v[0].name,otherTranscription:hold,votes,pdfPage,printedPage});continue;
 }
 const strict=pool.filter(v=>v.name===name);a.equal(strict.length,1,paperKey);
 const [r]=strict;a.equal(r.reportedElected,true);
 const row={county,districtNumber:n,district,referenceBallotNumber:r.number,candidateName:name,votes,pdfPage,printedPage,targetSourcePath:r.sourcePath};
 if(r.elected===true){already.push(row);continue;}
 a.equal(r.elected,null);
 if(county==='臺中縣'&&n===3&&r.number===3&&name==='張文儀'){excluded.push(row);continue;}
 const merged=ar.filter(y=>y.county===county&&y.district===n&&y.name===name&&y.votes===votes&&y.ballotNumberInReference===r.number);
 a.ok(merged.length<=1);
 if(merged.length){
  const ref=read(r.sourcePath);
  const raw=ref.archive1991||ref;
  const d=raw.districts.filter(v=>(v.county||raw.county)===county&&(v.number??null)===n);a.equal(d.length,1);
  const node=d[0].candidates.find(v=>v.number===r.number);
  a.equal(node.officialWinnerNotice.noticeDate,'1991-12-28');
  a.equal(node.officialWinnerNotice.notice,'八十中選一字第三八一五七號');
  a.equal(node.officialWinnerNotice.printedPage,printedPage);
  a.equal(node.officialWinnerNotice.pdfPage,pdfPage);
  archived.push({...row,previousArchivePrintedPage:merged[0].printedPage,alreadyArchivedByPR:516});
 }
 candidates.push({...row,expectedElected:null,proposedInitialElected:true,evidenceId:evidence.id,alreadyArchivedByPR:merged.length?516:null});
}
a.equal(excluded.length,1);
a.equal(deferred.length,4);
a.equal(candidates.length+already.length,71);
a.equal(archived.length,23);
console.log(JSON.stringify({candidates,alreadyCertified:already,held:deferred,excludedAlreadyHandedOff:excluded,merged516EvidenceAlreadyPresent:archived},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
