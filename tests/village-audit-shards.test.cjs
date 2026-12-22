const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
test('audit issue storage round trips without loss and rejects missing or corrupted shards',()=>{
 const A=require('../scripts/village-audit-shards.cjs'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'village-audit-'));
 try{
  const report={schemaVersion:1,scope:'supplemental_village_only',datasets:[{dataset:'1996-national-assembly-regional',counties:[{county:'甲',towns:[{town:'乙',sourceUnits:1}]}],issues:[{county:'甲',town:'乙',unitId:'a',fields:['official_village_code'],reason:'原始记录缺代码'}],sourceUnits:1},{dataset:'2002-mayor-regional',counties:[],issues:[],sourceUnits:0}],errors:[],summary:{units:1}};
  A.write(dir,report);const index=JSON.parse(fs.readFileSync(path.join(dir,'village-completeness.json'),'utf8'));assert.equal(index.schemaVersion,2);assert.equal(index.datasets[0].issues.count,1);assert.equal(index.datasets[1].issues.count,0);assert.deepEqual(A.read(dir),report);assert.deepEqual(A.read(dir),report);
  const file=path.join(dir,index.datasets[0].issues.file);const original=fs.readFileSync(file);fs.writeFileSync(file,'[]\n');assert.throws(()=>A.read(dir),/SHA-256/);fs.writeFileSync(file,original);fs.unlinkSync(file);assert.throws(()=>A.read(dir),/ENOENT/);
  assert.throws(()=>A.write(dir,{...report,datasets:[{dataset:'../escape',issues:[]}]}),/dataset/);assert.throws(()=>A.write(dir,{...report,datasets:[report.datasets[0],report.datasets[0]]}),/dataset/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
