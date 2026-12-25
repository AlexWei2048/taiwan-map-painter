'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),loader=require('../history-loader.js');
test('Bade 47 source and geometry links update exact counts and scoped cache keys',async()=>{
 const read=f=>fs.readFileSync(f,'utf8'),m=JSON.parse(read('assets/village-elections/manifest.json')).datasets.find(x=>x.id==='2026-council-plains'),s=JSON.parse(read('assets/village-elections/2026-council-plains/68000.json')),c=m.counties.find(x=>x.code==='68000'),ch=m.counties.find(x=>x.code==='10007');
 A.deepEqual([c.units,c.villages,c.combined,c.unresolved,c.towns,s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0),ch.units],[527,527,0,0,13,527,3162,434]);
 A.deepEqual([m.unitCount,m.candidateVoteCells,m.parentChecks],[5944,20180,9087]);
 const ui=read('history-villages.js');A.ok(ui.includes("['assets/village-elections/2026-council-plains/68000.json'].includes(entry.file)?'?v=20261225-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1'"));A.ok(ui.includes("tainan2026-eight-v1-taoyuan2026-bade47-v1"));
 const entry=['index.html','map-v60.html'].map(x=>read(x).match(/history-loader[.]js[?]v=([^"']+)/)?.[1]);A.ok(entry[0].endsWith('-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-taipei1989-tenure-v1'));A.equal(entry[0],entry[1]);
 const actual=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};const files=['history-village-core.js','history-villages.js'];loader.domScriptPreloader(doc)(files);for(const f of files)await loader.domScriptLoader(doc)(f);
 A.equal(s.units.filter(u=>u.sourceId==='20261225-taoyuan-bade-plains-exact').length,47);A.equal(s.units.filter(u=>u.sourceId==='20261225-taoyuan-pingzhen-plains-exact').length,43);A.equal(actual.length,2);A.ok(actual.every(x=>x.endsWith('-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1')));A.deepEqual(actual,pre);
});