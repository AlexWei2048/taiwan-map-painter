const assert = require('node:assert/strict');
const fs = require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
const root = process.argv[2] || process.cwd();
const p=read(path.join(__dirname,'evidence.json'));
const data=read(path.join(root,'assets/history-local-1994-council.json'));
const tasks=read(path.join(root,'reports/backfill-task-library.json'));
const districts=data.districts.filter(d=>d.county==='臺北縣');
const orig=fs.readFileSync(path.join(root,p.reconciliation.priorWinnerNameFile),'utf8').trim().split(/\n/).map(line=>line.trim().split(/\s+/)[2]);
assert.equal(new Set(orig).size,65); assert.equal(districts.reduce((n,d)=>n+d.candidates.length,0),145);
const pre=p.source.pages.slice(0,4).flatMap(x=>x.rosterNamesAsPrinted);
const post=p.source.pages.slice(4).flatMap(x=>x.rosterNamesAsPrinted);
assert.deepEqual(pre,post); assert.equal(new Set(pre).size,61);
assert.deepEqual(orig.filter(x=>!pre.includes(x)),p.reconciliation.priorWinnerNamesNotExactInRoll);
assert.equal(new Set(p.rows.map(x=>x.taskId)).size,83);
assert.equal(new Set(p.rows.map(x=>x.recordId)).size,83);
for(const x of p.rows){
 const d=districts.find(d=>d.number===x.district&&d.electorate===x.electorate);
 const c=d.candidates.find(c=>c[0]===x.ballotNumber);
 assert.equal(c[1],x.name); assert.equal(c.length,6);
 assert.equal(d.incumbent_sources?.[x.ballotNumber]?.value??null,null);
 assert.equal(pre.includes(x.name),false); assert.equal(orig.includes(x.name),false);
 const t=tasks.records.find(t=>t.taskId===x.taskId);
 assert.equal(t.recordId,x.recordId); assert.equal(t.auditStatus,'missing'); assert.equal(t.field,'incumbent_at_election');
 for(const n of x.nearNameChecks||[]){
  assert(orig.includes(n.name));
  assert.equal(districts.some(d=>d.candidates.some(c=>c[1]===n.name)),n.listedSeparatelyInSame1994Election);
 }
 if(x.suggestedValue===false)assert((x.nearNameChecks||[]).every(n=>n.listedSeparatelyInSame1994Election));
}
assert.equal(p.rows.filter(r=>r.suggestedValue===false).length,82);
assert.equal(p.rows.find(r=>r.suggestedValue===null).name,'陳萬田');
if(process.argv[3])for(const s of p.source.pages){
 const f=path.join(process.argv[3],s.archiveRecord+'-'+s.viewerPage+'.jpg');
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),s.sha256);
}
console.log('两份61人出缺席表一致；145名当届候选人中83个缺值已核对，建议82非现任、保留1项；未改票表。');
