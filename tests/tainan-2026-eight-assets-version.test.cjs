'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),loader=require('../history-loader.js');
test('Tainan D13 eight formal scopes update only the intended shared and specific cache keys',async()=>{
 const read=f=>fs.readFileSync(f,'utf8'),m=JSON.parse(read('assets/village-elections/manifest.json')).datasets.find(x=>x.id==='2026-council-mountain'),s=JSON.parse(read('assets/village-elections/2026-council-mountain/67000.json'));
 const c=m.counties.find(x=>x.code==='67000'),y=m.counties.find(x=>x.code==='10002');
 A.deepEqual([c.units,c.villages,c.combined,c.unresolved,c.towns,s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0)],[473,427,46,0,37,473,946]);
 A.deepEqual([m.unitCount,m.candidateVoteCells,m.parentChecks,y.units,y.villages,y.combined,y.towns],[6198,25264,12892,209,199,10,12]);
 const ui=read('history-villages.js'),needle="['assets/village-elections/2026-council-mountain/67000.json'].includes(entry.file)?'?v=20261225-tainan2026-eight-v1'";
 A.ok(ui.includes(needle));A.ok(ui.includes("['assets/village-elections/2026-council-plains/10002.json','assets/village-elections/2026-council-mountain/10002.json'].includes(entry.file)?'?v=20261225-yilan2026-141-v1'"));
 A.ok(ui.includes("['assets/village-elections/2026-council-plains/10004.json','assets/village-elections/2026-council-mountain/10004.json'].includes(entry.file)?'?v=20261225-hsinchu2026-six-v1'"));
 A.ok(ui.includes('manifest.json?v=20261224-verified-indigenous-v8-matsu1992-group-v1-matsu1998-group-v1-hsinchu2026-six-v1-yilan2026-141-v1-tainan2026-eight-v1'));
 const entry=['index.html','map-v60.html'].map(x=>read(x).match(/history-loader[.]js[?]v=([^"']+)/)?.[1]);A.ok(entry[0].endsWith('-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-taipei1989-tenure-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-assembly96-changhua-occupation-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-keelung1994-wu-baoyu-v1-taoyuan2014-kanglang-display-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1'));A.equal(entry[0],entry[1]);
 const actual=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};const files=['history-village-core.js','history-villages.js'];
 loader.domScriptPreloader(doc)(files);for(const f of files)await loader.domScriptLoader(doc)(f);
 A.equal(actual.length,2);A.ok(actual.every((x,i)=>x.endsWith('-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1'+(i===1?'-taoyuan2014-kanglang-display-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1':'-chiayi2024-rows1'))));A.deepEqual(actual,pre);
});
