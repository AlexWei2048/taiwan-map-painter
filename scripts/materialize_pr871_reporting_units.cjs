'use strict';
// Only the named release may materialize the independently verified original-print shard extension.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const dir='assets/village-precincts/2026-council-reporting-';
const req=JSON.parse(fs.readFileSync('reports/release-preparation-request.json'));
assert.equal(req.applyPr871OriginalReportingUnits,true);
assert.equal(req.release,'release/20261217-indigenous-original-statistics-871');
assert.equal(process.env.GITHUB_REF_NAME,req.release);
const m=JSON.parse(fs.readFileSync(dir+'extension-871.json'));
assert.equal(m.baselineMain,req.base);assert.equal(m.researchPR,871);
const bytes=fs.readFileSync('sources/villages/2026-council-reporting-871-replay.json');assert.equal(sha(bytes),m.receipt.sha256);
const r=JSON.parse(bytes);
const planned=m.files.map(f=>{
 const k=f.countyCode+'-'+f.ballot,base=dir+k+'.json';
 assert.match(k,/^(66000|67000|64000|10007)-(plains|mountain)$/);
 assert.equal(f.file,base.replace(/\.json$/,f.baseFile?'-expanded.json':'.json'));
 let p;
 if(f.baseFile){
  assert.equal(f.baseFile,base);const old=fs.readFileSync(base);assert.equal(sha(old),f.baseSha256);p=JSON.parse(old);
 }else p={schemaVersion:1,date:r.date,office:r.office,grain:r.grain,countyCode:f.countyCode,ballot:f.ballot,sourceArchive:r.sourceArchive,statisticsFields:['registered_voters','ballots_cast','valid_votes','invalid_votes'],units:[]};
 assert.equal(p.units.length,f.oldRows);
 const additions=r.additions.filter(u=>u.countyCode===f.countyCode&&u.ballot===f.ballot);
 assert.equal(additions.length,f.counts.rows);assert.ok(additions.length);
 p.units.push(...additions);
 const rendered=Buffer.from(JSON.stringify(p,null,2)+'\n');
 assert.equal(sha(rendered),f.sha256);
 if(fs.existsSync(f.file))assert.ok(fs.readFileSync(f.file).equals(rendered));
 return [f.file,rendered];
});
assert.equal(planned.length,6);assert.equal(new Set(planned.map(x=>x[0])).size,6);
for(const [p,b] of planned){fs.writeFileSync(p,b);console.log(p);}
