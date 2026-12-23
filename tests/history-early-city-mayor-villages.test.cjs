const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('2002/2006 direct city mayor village rows retain all reconciled ballots and only pinned historical references',()=>{
 const reg=read('assets/village-geography.json');
 for(const [y,c,n,v,m] of [[2002,'63000',449,898,224],[2002,'64000',463,2315,289],[2006,'63000',449,2694,182]]){
  const s=read('assets/village-elections/'+y+'-mayor-regional/'+c+'.json');assert.equal(s.units.length,n);assert.equal(s.units.reduce((a,u)=>a+u.votes.length,0),v);assert.deepEqual(C.validate(s),[]);
  const plan=C.shardGeometrySelection(reg,s);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);assert.equal(originalReferenceMatches(C,s,plan.files.flatMap(read)).size,m);
  const bad={...s,historicalReferenceScope:{...s.historicalReferenceScope,unitCodes:{}}};assert.equal(C.shardGeometrySelection(reg,bad).status,'boundary_pending');
 }
});
test('2006 Taipei Wanhua restores the original 36 village rows without changing the 413 already admitted',()=>{
 const crypto=require('node:crypto'),s=read('assets/village-elections/2006-mayor-regional/63000.json'),p=read('reports/research-handoffs/20261223-2006-taipei-wanhua/proof.json'),h=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const before=s.units.filter(u=>u.townOfficial!=='萬華區'),now=s.units.filter(u=>u.townOfficial==='萬華區');assert.equal(before.length,413);assert.equal(h(before),p.original413SHA256);assert.equal(now.length,36);assert.equal(p.rows.length,36);assert.equal(s.coverage.status,'complete');assert.deepEqual(s.coverage.remainingTowns,[]);
 const council=read('assets/village-elections/2006-council-regional/63000.json'),parent=Array(10).fill(0),city=Array(10).fill(0),reg=read('assets/village-geography.json'),plan=C.shardGeometrySelection(reg,s),maps=C.shardReferenceMatches(s,plan.files.flatMap(read));
 const values=u=>[...u.votes.map(x=>x[1]),...Object.values(u.statistics)];
 for(const u of s.units)values(u).forEach((v,i)=>city[i]+=v);
 for(const u of now){const r=p.rows.find(x=>x.id===u.id);assert.ok(r);assert.equal(u.nameOfficial,r.nameOfficial);assert.deepEqual(u.archiveReportingKey,['01','010',r.code]);assert.deepEqual(values(u),[...r.votes,...r.statistics]);assert.equal(council.units.find(x=>x.id===r.councilUnit).nameOfficial,u.nameOfficial);assert.equal(maps.get(u.id).id,r.mapId);assert.equal(maps.get(u.id).nameOfficial,u.nameOfficial);values(u).forEach((v,i)=>parent[i]+=v)}
 assert.deepEqual(parent,[563,324,46339,4424,47822,279,154863,100590,99751,839]);assert.deepEqual(parent,p.parent);assert.deepEqual(city,[7795,3372,525869,53281,692085,3687,2008434,1295790,1286089,9701]);assert.deepEqual(city,p.city);assert.equal(maps.size,442);assert.equal(plan.exactElectionDayBoundary,false);const r=now.find(x=>x.archiveReportingKey[2]==='0334');assert.equal(r.nameOfficial,'糖廍里');assert.equal(r.sourceNameAdjudication.nccuVariant,'糖部里');
});

test('2006 Wanhua formal audit retains the original immutable 413-row proof and independently verifies the exact 36-row supplement',()=>{
 const rec=require('../scripts/village-reconciliation.cjs'),s=read('assets/village-elections/2006-mayor-regional/63000.json');assert.deepEqual(rec.reconcile(s),{checks:130,issues:[]});
 for(const change of [x=>x.units[0].votes[0][1]++,x=>x.units.find(u=>u.archiveReportingKey[2]==='0334').votes[0][1]++,x=>x.taipeiPre2010ReferenceSupplement.unitCodes['2006:city-mayor:01:010:0334']='wrong',x=>x.coverage.status='partial',x=>x.units.find(u=>u.archiveReportingKey[2]==='0334').sourceNameAdjudication.nccuVariant='wrong']){
  const x=structuredClone(s);change(x);assert.ok(rec.reconcile(x).issues.some(i=>i.state==='conflict'));
 }
});
