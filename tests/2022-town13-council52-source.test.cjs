const assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>JSON.parse(fs.readFileSync(f));
const v=require(process.cwd()+'/scripts/village-evaluation.cjs'),C=require(process.cwd()+'/history-village-core.js');
const src=fs.readFileSync('history-villages.js','utf8');
const source=s=>new Function('loaded',src.slice(src.indexOf('function sourceInfo(u)'),src.indexOf('function sourceFor(u)'))+';return sourceInfo')({shards:[s]});
const test=require('node:test');
test('2022 exact source archive and derivative statuses preserve all previous audit states',()=>{
const counts={council:0,township:0,links:0};
const old=new Map(read('reports/village-evaluation.json').regular.map(x=>[x.id,x]));
for(const d of read('assets/village-elections/manifest.json').datasets.filter(d=>d.year===2022&&(d.office==='council'||d.id==='2022-township-regional'))){
 for(const c of d.counties){
 const s=read(c.file),r=v.evaluate({...s,file:c.file},{issues:[]},[],[]);
 assert.deepEqual(C.validate(s),[]);
 const original=old.get(d.id+':'+c.code);
 assert.equal(r.state,original.state);
 assert.equal(r.source.cec,'record');
 counts[s.office]++;
 if(s.office==='township'){
  assert.equal(r.source.taiwanvotes,'record');
  const lookup=source(s);
  for(const u of s.units){assert.match(lookup(u).url,/\/D1\/elctks\.csv$/);counts.links++}
  const clone=structuredClone(s);clone.provenance.forEach(x=>x.sha256='');assert.equal(source(clone)(s.units[0]),null);
 }else{
  assert.equal(r.source.nccu,'unavailable');
  assert.equal(r.source.taiwanvotes,'same_cec_derivative_crosscheck');
  const missing={...s,provenance:[]};
  assert.equal(v.evaluate(missing,{issues:[]},[],[]).source.cec,'unchecked');
  const bad=structuredClone(s);bad.provenance[0].members[0].sha256='0'.repeat(64);assert.equal(v.evaluate(bad,{issues:[]},[],[]).source.cec,'unchecked');
 }
 }
}
assert.deepEqual(counts,{council:52,township:13,links:3204});console.log(counts)

});
