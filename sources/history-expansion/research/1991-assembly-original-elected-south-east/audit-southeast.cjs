'use strict';
const fs=require('node:fs'),p=require('node:path'),a=require('node:assert/strict'),h=require('node:crypto');
const root=p.resolve(process.argv[2]),read=f=>JSON.parse(fs.readFileSync(p.join(root,f),'utf8')),
  local=f=>JSON.parse(fs.readFileSync(p.join(__dirname,f),'utf8'));
const pdf=fs.readFileSync(p.join(__dirname,'raw/cec-38157.pdf'));
const original=local('intake-evidence.json');
a.equal(h.createHash('sha256').update(pdf).digest('hex'),original.sha256);
a.equal(pdf.subarray(0,5).toString(),'%PDF-');
const hold=new Map(Object.entries(local('intake-remaining.json').excluded));
const notes=local('notice-structured.json');
const seen=new Set(), candidates=[], holdRows=[], already=[];
const useArchive=read('sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json');
const archiveKey=(b,c,n,v)=>[b,c,n,v].join('|'), key=(c,n,name,v)=>[c,n,name,v].join('|');
(async()=>{
const data=await require(p.join(root,'history-candidate-archive.js')).load1991(async f=>({ok:true,json:async()=>read(f)}));
a.equal(data.length,468);
a.equal(notes.length,71);
for (const n of notes){
 const county=n.ballot==='regional'?n.county_as_printed.replace('台','臺'):'';
 const d=n.ballot==='regional'?(n.district?'第'+n.district+'选区':county):(n.ballot==='plains'?'平地少数民族':'山地少数民族');
 const ballot=n.ballot,name=n.name_as_printed,votes=n.votes_as_read?Number(n.votes_as_read):null;
 if(hold.has(name)){holdRows.push({name,reason:hold.get(name),pdfPage:Number(n.pdf_page),votes});continue;}
 a.ok(Number.isSafeInteger(votes));
 const m=data.filter(v=>v.county===county&&v.district===d&&v.ballot===ballot&&v.name===name&&v.votes===votes);
 a.equal(m.length,1,JSON.stringify(n));const [r]=m; a.equal(r.reportedElected,true);
 const k=archiveKey(ballot,county,d,r.number);a.ok(!seen.has(k),k);seen.add(k);
 const row={ballot,county,district:d,referenceBallotNumber:r.number,candidateName:name,votes,pdfPage:Number(n.pdf_page),
              printedPage:Number(n.pdf_page)+46,targetSourcePath:r.sourcePath};
 if(r.elected===true){already.push(row);continue;}
 a.equal(r.elected,null);
 candidates.push({...row,expectedElected:null,proposedInitialElected:true,evidenceId:original.id});
}
a.equal(holdRows.length,6);a.equal(already.length+candidates.length,65);
const peer=local('merged-516-crosscheck-source.json');
const combined=new Map([...notes,...peer].filter(x=>x.ballot==='regional'&&x.votes_as_read)
 .map(x=>[key(x.county_as_printed.replace('台','臺'),Number(x.district),x.name_as_printed,Number(x.votes_as_read)),Number(x.pdf_page)]));
const archived=useArchive.records.map(x=>{
 const d=x.district==null?x.county:'第'+x.district+'选区';
 const m=data.filter(y=>y.county===x.county&&y.district===d&&y.ballot==='regional'&&y.name===x.name&&y.votes===x.votes&&y.number===x.ballotNumberInReference);
 a.equal(m.length,1,x.name);a.equal(m[0].reportedElected,true);
 const page=combined.get(key(x.county,x.district??0,x.name,x.votes));a.ok([5,6,8].includes(page),x.name);
 return {county:x.county,district:x.district,name:x.name,referenceBallotNumber:x.ballotNumberInReference,
         votes:x.votes,oldEvidencePrintedPage:x.printedPage,pdfPage:page,correctPrintedPage:page+46,
         archivedResearchPR:516,currentlyCertified:m[0].elected,inThisPR:candidates.some(y=>y.candidateName===x.name&&y.county===x.county&&y.votes===x.votes)};
});
a.equal(archived.length,26);
console.log(JSON.stringify({candidates,alreadyCertified:already,held:holdRows,merged516:archived},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
