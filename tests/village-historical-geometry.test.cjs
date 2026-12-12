const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('Imported 2023 official village snapshot covers 22 counties, unique geometry and 368 towns',()=>{
 const r=read('assets/village-geography.json'),v=r.versions.find(v=>v.date==='2023-09-28'),metadata=read('assets/village-history/2023-09-28/metadata.json');
 assert.equal(v.status,'historical_reference');assert.equal(v.available,true);
 assert.equal(v.sha256,'4ab0c97114524a0f159f25356aaf74dfe6cb486fb4dfcc3a30d4e9934daa09ab');
 assert.equal(v.coordinateEvidence.prjPresent,false);assert.deepEqual(v,metadata);
 assert.equal(Object.keys(v.countyFiles).length,22);
 const rows=Object.values(v.countyFiles).flatMap(read);
 assert.equal(rows.length,7747);assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);
 assert.equal(new Set(rows.map(x=>x.townId)).size,368);
 for(const f of rows){assert.match(f.id,/^\d{11}$/);assert.ok(f.d.startsWith('M')&&f.d.endsWith('Z'));assert.ok(f.box.every(Number.isFinite));}
 assert.ok(!r.versions.some(x=>x.date==='2024-09-28'&&x.available));
});
test('Actual 2024 data selects the 2023 snapshot and preserves combined units and unresolved Sanhe',()=>{
 const r=read('assets/village-geography.json'),m=read('assets/village-elections/manifest.json'),d=m.datasets.find(d=>d.id==='2024-president-regional'),historical=r.versions.find(v=>v.date==='2023-09-28');
 const registry={...r,versions:[historical]};let total=0,singles=0,combined=0,matched=0;const missing=[];
 for(const e of d.counties){const s=read(e.file),plan=C.geometrySelection(registry,s.electionDate,s.countyCode);assert.equal(plan.date,'2023-09-28');assert.equal(plan.status,'historical_reference');const geometry=plan.files.flatMap(read),map=C.referenceMatches(s.units,geometry);
 total+=s.units.length;singles+=s.units.filter(u=>u.unitType==='village').length;combined+=s.units.filter(u=>u.unitType==='combined').length;matched+=map.size;
 for(const u of s.units){if(u.unitType!=='village')assert.equal(map.has(u.id),false);else if(!map.has(u.id))missing.push([u.county,u.town,u.name,u.sourceCode]);}}
 assert.equal(total,7738);assert.equal(singles,7727);assert.equal(combined,11);assert.equal(matched,7726);
 assert.deepEqual(missing,[['屏东县','玛家乡','三和村','100132800006']]);
});
