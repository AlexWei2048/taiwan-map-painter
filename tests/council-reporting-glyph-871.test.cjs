'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),test=require('node:test');
const {audit}=require('../scripts/council-reporting-glyph-871-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
const manifest=read('assets/village-precincts/2026-council-reporting-extension-871.json');
const prior={groups:Object.fromEntries(manifest.files.filter(f=>f.baseFile).map(f=>[f.countyCode+':'+f.ballot,{file:f.baseFile,rows:f.oldRows,statisticsFields:4*f.oldRows}]))};
test('publish only seven original-print units without changing prior accepted statistics',()=>{
 const r=audit(read,prior);
 assert.equal(r.rows,7);assert.equal(r.statisticsFields,28);assert.equal(r.stationRows,10);assert.equal(r.combined,0);
 for(const f of manifest.files){
  const g=r.groups[f.countyCode+':'+f.ballot];assert.equal(g.rows,f.oldRows+f.counts.rows);assert.equal(g.file,f.file);
 }
 const idx=read('reports/village-evaluation.json');
 for(const f of manifest.files){
  const entry=idx.regular.find(x=>x.id==='2026-council-'+f.ballot+':'+f.countyCode);
  if(f.countyCode==='67000'&&f.ballot==='mountain'){
   const extension=read('assets/village-precincts/2026-council-reporting-extension-828.json');
   assert.equal(extension.baseFile,f.file);assert.equal(extension.baseSha256,f.sha256);
   const final=read('assets/village-precincts/2026-council-reporting-extension-828-positive.json').files.find(x=>x.ballot==='mountain');
   assert.equal(final.baseFile,extension.file);assert.equal(final.baseSha256,extension.sha256);
   assert.equal(entry.reportingUnitsFile,final.file);
   assert.equal(entry.reportingUnitRows,f.oldRows+f.counts.rows+1+4);
   assert.equal(entry.reportingStatisticsFields,4*(f.oldRows+f.counts.rows+1+4));
  }else if(f.countyCode==='67000'&&f.ballot==='plains'){
   const final=read('assets/village-precincts/2026-council-reporting-extension-828-positive.json').files.find(x=>x.ballot==='plains');
   assert.equal(final.baseFile,f.file);assert.equal(final.baseSha256,f.sha256);
   assert.equal(entry.reportingUnitsFile,final.file);assert.equal(entry.reportingUnitRows,f.oldRows+f.counts.rows+6);
   assert.equal(entry.reportingStatisticsFields,4*(f.oldRows+f.counts.rows+6));
  }else if(f.countyCode==='10007'&&f.ballot==='mountain'){
   const extension=read('assets/village-precincts/2026-council-reporting-extension-783-positive.json').files.find(x=>x.ballot==='mountain');
   assert.equal(extension.baseFile,f.file);assert.equal(extension.baseSha256,f.sha256);
   assert.equal(extension.counts.rows,330);
   assert.deepEqual(read(extension.file).units.slice(0,extension.oldRows),read(f.file).units);
   const next=read('assets/village-precincts/2026-council-reporting-extension-783-glyphs.json').files.find(x=>x.ballot==='mountain');
   assert.equal(next.baseFile,extension.file);assert.equal(next.baseSha256,extension.sha256);
   assert.deepEqual(read(next.file).units.slice(0,next.oldRows),read(extension.file).units);
   assert.equal(entry.reportingUnitsFile,next.file);assert.equal(entry.reportingUnitRows,f.oldRows+f.counts.rows+330+5);
   assert.equal(entry.reportingStatisticsFields,4*(f.oldRows+f.counts.rows+330+5));
  }else{
   assert.equal(entry.reportingUnitsFile,f.file);assert.equal(entry.reportingUnitRows,f.oldRows+f.counts.rows);
  }
  if(f.countyCode==='66000'){assert.ok(entry.file);assert.equal(entry.status.statistics,'partial');}
 }
});
test('refuse removed precinct evidence, changed old records, or fabricated mapped precinct assignment',()=>{
 const alter=(glob,cb)=>p=>{const x=read(p);if(p.includes(glob))cb(x);return x;};
 assert.throws(()=>audit(alter('66000-plains.json',x=>{if(x.units?.[0]?.stationEvidence)x.units[0].stationEvidence.pop();}),prior));
 assert.throws(()=>audit(alter('67000-plains-expanded.json',x=>x.units[0].statisticsAfter.registered_voters++),prior));
 assert.throws(()=>audit(alter('2026-council-plains.json',x=>{x.stations.find(s=>s.countyCode==='66000'&&s.station==='0066').unitId='unsupported';}),prior));
});

