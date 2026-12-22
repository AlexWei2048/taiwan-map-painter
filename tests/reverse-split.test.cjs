const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),pack=require('../assets/reverse-split-references.json');
const reg=require('../assets/village-geography.json'),R=require('../scripts/village-reconciliation.cjs');
const read=k=>require('../assets/village-elections/'+k.slice(0,-6)+'/'+k.slice(-5)+'.json');
test('Pre-split footprints use only checked source geometries and reconciled historical returns',()=>{
 const original=new Map();
 for(const [file,sha] of Object.entries(pack.sources)){
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',file))).digest('hex'),sha);
  for(const f of require('../'+file))original.set(f.id,f);
 }
 const totals={};let partial=0;
 for(const [k,spec] of Object.entries(pack.cases)){
  const s=read(k),old=JSON.stringify(s);
  assert.equal(C.shardGeometrySelection(reg,s).status,'boundary_pending');
  const {single,combined}=C.reconstructedReferences(s,pack);
  const replay=R.reconcile(s);assert.ok(replay.checks>0);
  for(const x of replay.issues){assert.ok(s.year===1992||s.year===1998&&s.office==='council');assert.equal(x.state,'unknown');partial++}
  assert.equal(single.size+combined.size,spec.links.length);
  for(const [id,code,town,name,type,shape,level] of spec.links){
   const f=single.get(id)||combined.get(id);assert.ok(f.boundaryApproximate&&f.reconstructed);
   for(const part of pack.geos[shape].parts)assert.equal(original.get(part).townId,code.replace(/^source:/,''));
   if(level==='town')assert.equal(s.units.filter(u=>u.townCode===code).length,1);
   if(level==='combined')assert.equal(type,'combined');
  }
  totals[s.countyCode]=(totals[s.countyCode]||0)+spec.links.length;
  assert.equal(JSON.stringify(s),old);
 }
 assert.deepEqual(totals,{'10003':693,'10018':471,'10019':248,'10021':20,'09007':11,'10017':288,'10005':9});
 assert.ok(partial>0);
});
test('Reject wrong date, changed member, duplicate claim and absent shape',()=>{
 const k='1996-president-regional-10003';
 for(const change of [(s)=>s.electionDate='1996-01-01',(s,p)=>p.cases[k].links[0][3]='错里',(s,p)=>p.cases[k].links.push(p.cases[k].links[0]),(s,p)=>p.geos={}]){
  const s=structuredClone(read(k)),p=structuredClone(pack);change(s,p);
  assert.throws(()=>C.reconstructedReferences(s,p));
 }
});
