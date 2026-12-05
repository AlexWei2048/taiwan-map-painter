'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..'),fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
const row=(r,c)=>r.counties.find(x=>x.county===c);
test('shared early local loader preserves earlier archives and official Hualien roster',async()=>{
 const city=await C.loadEarlyLocalCoverage('council',1989,norm,fetcher);a.equal(row(city,'原高雄市').city1989Evidence.record.candidates.length,94);a.equal(C.matrixEntry(city,'原台中市',1989,'council').status,'na');
 const r=await C.loadEarlyLocalCoverage('council',1990,norm,fetcher);a.equal(row(r,'原台中县').centralEarlySections[1].rows.length,55);a.equal(row(r,'原台中市').centralEarlySections[0].rows.length,43);a.equal(row(r,'原台中县').candidates,0);
 a.equal(row(r,'花莲县').centralEarlySections[0].rows.length,33);a.ok(row(r,'花莲县').coverageNotes.some(x=>x.includes('原图复核12项一致')));a.ok(row(r,'南投县').earlyResearch);a.ok(row(r,'云林县').earlyResearch);a.ok(row(r,'桃园市／桃园县').taoyuanEarlyEvidence);
});
test('county statistics and township clues retain actual scope and null values',async()=>{
 const m=await C.loadEarlyLocalCoverage('mayor',1989,norm,fetcher);a.equal(row(m,'原台中县').centralEarlySections[0].rows[2][1],588319);
 const t=await C.loadEarlyLocalCoverage('township',1990,norm,fetcher);a.equal(row(t,'原台中县').centralEarlySections[0].rows[2][1],573014);a.equal(row(t,'原台中县').centralEarlySections[1].rows[0][2],20218);a.equal(row(t,'原台中县').contests,0);a.ok(row(t,'云林县').earlyResearch);a.equal(row(t,'云林县').centralEarlySections[0].rows[0][2],null);a.ok(row(t,'花莲县').earlyAuditGaps.some(x=>x.field==='candidate_results'));
});
test('unread sources do not become historical gaps',async()=>{await a.rejects(C.loadEarlyLocalCoverage('council',1990,norm,async()=>({ok:false})),/档案读取失败/)});
