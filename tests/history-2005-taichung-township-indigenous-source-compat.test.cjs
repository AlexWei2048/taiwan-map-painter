'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-village-core'),{reconcile,restoreTaichung2005TownshipSource,restoreTaichung2005DayaIndigenousSource}=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8')),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),sourcePath='assets/village-elections/2005-township-regional/10006.json',geoPath='assets/village-history/2011-01-01/10006-2008-reference.json';
const proof=read('reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json'),pin=proof.files['plains|10006'].towns['10006040'].matchedSourceFiles.find(p=>p.path===sourcePath),live=read(sourcePath),geo=read(geoPath),source=require('./helpers/daya-stable12-proof.cjs').verifyAndPriorDayaStable12(live,C,geo);
test('Taichung 2005 township-only reference preserves frozen indigenous original source and map objects',()=>{
 const before=restoreTaichung2005TownshipSource(source,pin,geo);assert.ok(before);assert.equal(hash(JSON.stringify(before)+'\n'),pin.sha256);assert.deepEqual(restoreTaichung2005DayaIndigenousSource(live,pin),before);
 const older=C.shardReferenceMatches(before,geo),later=C.shardReferenceMatches(source,geo);assert.equal(older.size,275);assert.equal(later.size,367);for(const [id,f] of older)assert.deepEqual(later.get(id),f);
 for(const [id,mapId] of Object.entries(source.taichung2005Township92Reference.unitCodes)){assert.equal(later.get(id).id,mapId);assert.equal(later.get(id).exactElectionDayBoundary,false);}
 for(const ballot of ['plains','mountain']){
  const p=proof.files[ballot+'|10006'],s=read(p.path),old=structuredClone(s);delete old.council2005IndRosterReference;
  assert.deepEqual(reconcile({...s,file:p.path}),reconcile(old));
  assert.ok(reconcile(s).issues.every(x=>x.state==='unknown'));
  const maps=C.shardReferenceMatches(s,read(p.geometryPath));assert.equal(maps.size,p.after);for(const [id,r]of Object.entries(p.additions))assert.equal(maps.get(id).id,r.mapId);
 }
});
test('frozen source compatibility rejects altered raw fields, marker, geometry and old proof pin',()=>{
 const bad=(mutate)=>{const s=structuredClone(source);mutate(s);assert.equal(restoreTaichung2005TownshipSource(s,pin,geo),null)};
 bad(s=>s.units[0].votes[0][1]++);bad(s=>s.units[0].statistics.valid_votes++);bad(s=>s.units[0].boundaryStatus='original');bad(s=>s.electionDate='2005-12-04');
 bad(s=>s.taichung2005Township92Reference.unitCodes[Object.keys(s.taichung2005Township92Reference.unitCodes)[0]]='00000000000');
 bad(s=>s.taichung2005Township92Reference.geometrySHA256='0'.repeat(64));bad(s=>s.taichung2005Township92Reference.files=['other.json']);bad(s=>s.taichung2005Township92Reference.extra=true);
 assert.equal(restoreTaichung2005TownshipSource(source,{...pin,blob:'0'.repeat(40)},geo),null);
 assert.equal(restoreTaichung2005TownshipSource(source,{...pin,sha256:'0'.repeat(64)},geo),null);
 const badDaya=structuredClone(live);badDaya.daya2004to2005Stable12Reference.proofSHA256='bad';assert.equal(restoreTaichung2005DayaIndigenousSource(badDaya,pin),null);
 const badGeo=structuredClone(geo);badGeo[0].d+='Z';assert.equal(restoreTaichung2005TownshipSource(source,pin,badGeo),null);
});
