'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto');
const root=p.resolve(process.argv[2]), R=f=>JSON.parse(fs.readFileSync(p.join(root,f),'utf8')), L=f=>JSON.parse(fs.readFileSync(p.join(__dirname,f),'utf8'));
const doc=fs.readFileSync(p.join(__dirname,'raw/cec-38157.pdf'));
const ev=L('north-runtime-evidence.json'), rows=L('north-notice-rows.json');
assert.equal(doc.subarray(0,5).toString(),'%PDF-');
assert.equal(crypto.createHash('sha256').update(doc).digest('hex'),ev.sha256);
const official=R(ev.cityArchivePath);
assert.equal(official.source.sha256,ev.sha256);
const seen=new Set(), score={}, result=[];
(async()=>{
const live=await require(p.join(root,'history-candidate-archive.js')).load1991(async f=>({ok:true,json:async()=>R(f)}));
assert.equal(rows.length,78);
for(const x of rows){
 const county=x.county_as_printed.replace('台','臺'), n=Number(x.district), votes=Number(x.votes_as_read), raw=x.name_as_printed, printedPage=46+Number(x.pdf_page);
 const c=live.filter(y=>y.county===county&&y.district==='第'+n+'选区'&&y.votes===votes&&y.ballot==='regional');
 const identity=c.filter(y=>y.name===raw);
 const id=[county,n,raw,votes].join('|');assert.ok(!seen.has(id));seen.add(id);
 score[county]??={alreadyCertified:0,eligibleRuntimeNull:0,heldNameVariant:0};
 if(!identity.length){
   assert.equal(id,'臺北市|1|曾憲榮|38611');
   assert.deepEqual(c.map(x=>x.name),['曾憲棨']);
   assert.ok(official.records.some(x=>x.county===county&&x.district===n&&x.referenceBallotNumber===2&&x.votes===votes&&x.candidateName==='曾憲棨'));
   score[county].heldNameVariant++;continue;
 }
 assert.equal(identity.length,1);
 const [a]=identity;
 assert.equal(a.reportedElected,true);
 if(a.elected===true){score[county].alreadyCertified++;continue;}
 assert.equal(a.elected,null);
 const all=official.records.filter(z=>z.county===county&&z.district===n&&z.referenceBallotNumber===a.number&&z.votes===votes&&z.candidateName===raw&&z.printedPage===printedPage&&z.elected);
 assert.equal(all.length,1,id);
 score[county].eligibleRuntimeNull++;
 result.push({county,district:n,ballotNumber:a.number,candidateName:raw,votes,expectedElected:null,proposedInitialElected:true,pdfPage:Number(x.pdf_page),printedPage,evidenceId:ev.id,targetSourcePath:a.sourcePath});
}
const out={electionDate:'1991-12-21',office:'national-assembly',ballot:'regional',scope:'exact-name (no variants), inherited archive winner certified in initial notice; published runtime field only',counts:score,candidates:result};
console.log(JSON.stringify(out,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
