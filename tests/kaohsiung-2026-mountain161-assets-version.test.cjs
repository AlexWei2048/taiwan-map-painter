'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),loader=require('../history-loader.js');
test('Kaohsiung mountain161 exact manifest and ballot-specific caches',async()=>{
 const read=f=>fs.readFileSync(f,'utf8'),m=JSON.parse(read('assets/village-elections/manifest.json')).datasets.find(x=>x.id==='2026-council-mountain'),s=JSON.parse(read('assets/village-elections/2026-council-mountain/64000.json')),c=m.counties.find(x=>x.code==='64000');
 A.deepEqual([c.units,c.villages,c.combined,c.unresolved,c.towns,s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0)],[787,747,40,0,38,787,1771]);
 A.deepEqual([m.unitCount,m.candidateVoteCells,m.parentChecks],[6198,25264,12892]);
 const ui=read('history-villages.js');A.ok(ui.includes("['assets/village-elections/2026-council-mountain/64000.json'].includes(entry.file)?'?v=20261225-kaohsiung2026-mountain161-v1'"));A.ok(ui.includes("['assets/village-elections/2026-council-mountain/68000.json'].includes(entry.file)?'?v=20261225-taoyuan2026-mountain137-v1'"));
 const entry=['index.html','map-v60.html'].map(x=>read(x).match(/history-loader[.]js[?]v=([^"']+)/)?.[1]);A.ok(entry[0].endsWith('-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1'));A.equal(entry[0],entry[1]);
 const actual=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};const files=['history-village-core.js','history-villages.js'];loader.domScriptPreloader(doc)(files);for(const f of files)await loader.domScriptLoader(doc)(f);A.equal(actual.length,2);A.ok(actual.every(x=>x.endsWith('-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1')));A.deepEqual(actual,pre);
});