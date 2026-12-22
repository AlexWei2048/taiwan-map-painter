'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const INDEX='village-completeness.json',SUBDIR='village-completeness-issues',safe=/^[0-9]{4}-[a-z0-9-]+$/;
const serial=x=>JSON.stringify(x)+'\n',sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const limit=80*1024*1024;
function validateDatasets(datasets){
 if(!Array.isArray(datasets))throw Error('Invalid audit datasets');
 const ids=new Set();
 for(const d of datasets){if(!safe.test(d.dataset)||ids.has(d.dataset))throw Error('Invalid or duplicate dataset '+d.dataset);ids.add(d.dataset)}
 return ids;
}
function write(dir,report){
 if(report.schemaVersion!==1)throw Error('Expected full village audit schemaVersion 1');
 const ids=validateDatasets(report.datasets),shards=[];
 for(const d of report.datasets){
  if(!Array.isArray(d.issues))throw Error('Invalid audit issues for dataset '+d.dataset);
  const file=SUBDIR+'/'+d.dataset+'.json',bytes=serial(d.issues);
  if(Buffer.byteLength(bytes)>=limit)throw Error('Audit issue dataset exceeds safe file size: '+d.dataset);
  shards.push({file,bytes,descriptor:{file,count:d.issues.length,sha256:sha(bytes)}});
 }
 const index={...report,schemaVersion:2,datasets:report.datasets.map((d,i)=>({...d,issues:shards[i].descriptor})),issueStorage:{format:'dataset-json-array-v1',fullSchemaVersion:1,fullSha256:sha(serial(report))}};
 const bytes=serial(index);if(Buffer.byteLength(bytes)>=limit)throw Error('Village audit index exceeds safe file size');
 fs.mkdirSync(path.join(dir,SUBDIR),{recursive:true});
 for(const {file,bytes}of shards)fs.writeFileSync(path.join(dir,file),bytes);
 fs.writeFileSync(path.join(dir,INDEX),bytes);
 // Only obsolete generated JSON arrays within this dedicated output directory.
 for(const f of fs.readdirSync(path.join(dir,SUBDIR))){if(f.endsWith('.json')&&safe.test(f.slice(0,-5))&&!ids.has(f.slice(0,-5)))fs.unlinkSync(path.join(dir,SUBDIR,f));}
 return index;
}
function read(dir){
 const index=JSON.parse(fs.readFileSync(path.join(dir,INDEX),'utf8'));
 if(index.schemaVersion===1)return index;
 if(index.schemaVersion!==2||index.issueStorage?.format!=='dataset-json-array-v1'||index.issueStorage.fullSchemaVersion!==1)throw Error('Unsupported village audit storage');
 validateDatasets(index.datasets);
 const full={...index,schemaVersion:1,datasets:index.datasets.map(d=>{
  const desc=d.issues,expected=SUBDIR+'/'+d.dataset+'.json';
  if(desc?.file!==expected||!Number.isSafeInteger(desc.count)||desc.count<0||!(/^[0-9a-f]{64}$/.test(desc.sha256)))throw Error('Invalid issue descriptor '+d.dataset);
  const bytes=fs.readFileSync(path.join(dir,expected));if(sha(bytes)!==desc.sha256)throw Error('Issue shard SHA-256 mismatch '+d.dataset);
  const issues=JSON.parse(bytes);if(!Array.isArray(issues)||issues.length!==desc.count)throw Error('Issue shard count mismatch '+d.dataset);
  return {...d,issues};
 })};delete full.issueStorage;
 if(sha(serial(full))!==index.issueStorage.fullSha256)throw Error('Reconstructed full audit SHA-256 mismatch');
 return full;
}
if(require.main===module){
 const report=read(process.argv[2]||path.resolve(__dirname,'../reports'));
 if(process.argv.includes('--verify'))console.log(JSON.stringify({datasets:report.datasets.length,issues:report.datasets.reduce((n,d)=>n+d.issues.length,0),errors:report.errors.length,sha256:sha(serial(report))}));
 else process.stdout.write(serial(report));
}
module.exports={write,read};
