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
  // This exact election-day announcement supersedes one whole-town reverse-split fallback.
  if(k==='1998-council-regional-09007'){
   const plan=C.shardGeometrySelection(reg,s);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);
   const features=plan.files.flatMap(f=>require('../'+f)),m=C.shardReferenceMatches(s,features),g=C.shardCombinedReferences(s,features);
   assert.equal(m.size,1);assert.equal(g.size,7);assert.equal(spec.links.length,1);
   const [id,code,town,name,type,shape,level]=spec.links[0],u=s.units.find(u=>u.id===id),current=g.get(id);
   assert.equal(u.originalScopeLabel,name);assert.equal(u.unitType,'combined');assert.equal(u.townCode,code);
   assert.ok(current);assert.deepEqual(current.memberIds.slice().sort(),pack.geos[shape].parts.slice().sort());assert.notEqual(current.exactElectionDayBoundary,true);
   const replay=R.reconcile(s);assert.ok(replay.checks>0);assert.deepEqual(replay.issues,[]);
   totals[s.countyCode]=(totals[s.countyCode]||0)+spec.links.length;assert.equal(JSON.stringify(s),old);continue;
  }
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
 assert.deepEqual(totals,{'10003':693,'10018':471,'10019':248,'10021':20,'09007':2,'10017':288,'10005':9});
 assert.ok(partial>0);
});
test('Reject wrong date, changed member, duplicate claim and absent shape',()=>{
 const k='1996-president-regional-10003';
 for(const change of [(s)=>s.electionDate='1996-01-01',(s,p)=>p.cases[k].links[0][3]='错里',(s,p)=>p.cases[k].links.push(p.cases[k].links[0]),(s,p)=>p.geos={}]){
  const s=structuredClone(read(k)),p=structuredClone(pack);change(s,p);
  assert.throws(()=>C.reconstructedReferences(s,p));
 }
});
test('Generated audit records reconstructed singles and unsplit groups without upgrading legal boundaries',()=>{
 const audit=readAudit();let singles=0,combined=0,cases=0;
 for(const d of audit.datasets)for(const c of d.counties){
  if(c.geometryStatus!=='reconstructed'||c.geometryVersion!=='reverse-split-reference')continue;
  const k=d.dataset+'-'+c.countyCode,spec=pack.cases[k];assert.ok(spec);cases++;
  const sm=c.towns.reduce((n,t)=>n+t.referenceMatched,0),gm=c.towns.flatMap(t=>t.combinedReferenceUnits||[]);
  assert.equal(sm+gm.length,spec.links.length);assert.equal(sm,spec.links.filter(x=>x[6]==='village').length);
  assert.deepEqual(gm.sort(),spec.links.filter(x=>x[6]!=='village').map(x=>x[0]).sort());
  assert.equal(c.towns.reduce((n,t)=>n+t.exactBoundaryCount,0),0);singles+=sm;combined+=gm.length;
 }
 assert.deepEqual([cases,singles,combined],[23,1461,1]);
 const matsu=audit.datasets.find(d=>d.dataset==='1998-council-regional').counties.find(c=>c.countyCode==='09007');
 assert.equal(matsu.geometryStatus,'historical_reference');assert.equal(matsu.towns.reduce((n,t)=>n+t.referenceMatched,0),1);
 assert.equal(matsu.towns.flatMap(t=>t.combinedReferenceUnits||[]).length,7);
 assert.equal(matsu.towns.reduce((n,t)=>n+t.exactBoundaryCount,0),0);
 const replacements=Object.keys(pack.cases).filter(k=>k.endsWith('-10021'));
 assert.equal(replacements.length,12);
 const ann=require('../assets/village-history/partial-10021.json');
 for(const k of replacements){
  const d=audit.datasets.find(d=>d.dataset===k.slice(0,-6)),c=d.counties.find(c=>c.countyCode==='10021');
  assert.equal(c.geometryVersion,'partial-historical-10021');
  const ids=new Set(ann.cases[k][2].map(x=>x[0]));
  for(const [id] of pack.cases[k].links)assert.ok(ids.has(id));
  assert.equal(c.towns.reduce((n,t)=>n+t.referenceMatched,0),ids.size);
  assert.equal(c.towns.reduce((n,t)=>n+t.exactBoundaryCount,0),0);
 }
 for(const d of audit.datasets.filter(x=>/^202[04]-legislative-(plains|mountain)$/.test(x.dataset))){
  const c=d.counties.find(x=>x.countyCode==='10020');assert.equal(c.towns.reduce((n,t)=>n+t.referenceMatched,0),0);
  assert.equal(c.towns.flatMap(t=>t.combinedReferenceUnits||[]).length,2);
 }
 function readAudit(){return JSON.parse(fs.readFileSync(path.join(__dirname,'../reports/village-completeness.json'),'utf8'))}
});
