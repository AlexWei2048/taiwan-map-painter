const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require(process.cwd()+'/history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p));
const src=fs.readFileSync('history-villages.js','utf8');
const geo=read('assets/village-history/2023-09-28/10020.json');
for(const b of ['plains','mountain','party'])test('Chiayi 2024 '+b,()=>{
 const s=read('assets/village-elections/2024-legislative-'+b+'/10020.json');
 assert.deepEqual(C.validate(s),[]);
 const shown=C.reportingUnits(s);
 assert.equal(s.units.length,86);
 if(b==='party')return assert.equal(shown.length,86);
 assert.equal(shown.length,2);
 const m=C.shardCombinedReferences(s,geo);
 assert.deepEqual(shown.map(u=>m.get(u.id).memberIds.length),[39,45]);
 assert.deepEqual(shown.map(u=>u.statistics.valid_votes),b==='plains'?[84,96]:[200,122]);
 s.units[0].statistics.registered_voters=1;
 assert.equal(C.reportingUnits(s).length,86);
 assert.ok(src.includes('units=shards.flatMap(s=>C.reportingUnits(s)'));
});
test('mixed map and export warnings',()=>{
 const loaded={geometryByCounty:new Map([[1,{status:'historical_reference',date:'2023-09-28'}],[2,{status:'read_failure'}],[3,{status:'boundary_pending'}]])};
 const label=new Function('loaded','C',src.slice(src.indexOf('function compactBoundaryLabel('),src.indexOf('function compactTallyLabel('))+';return compactBoundaryLabel()')(loaded,C);
 assert.match(label,/2023-09-28.*部分图资读取失败.*部分边界待核/);
});
test('party shards remain valid and retain published counts',()=>{
 let count=0;
 for(const f of fs.readdirSync('assets/village-elections/2024-legislative-party')){
 const s=read('assets/village-elections/2024-legislative-party/'+f);
 assert.deepEqual(C.validate(s),[]);
 for(const k of ['nccu','taiwanvotes'])assert.equal(s.verification[k].status,'record');
 count+=C.reportingUnits(s).length;
 }
 assert.equal(count,7738);
});
test('party notes follow actual scope and keep the two eastern and western totals distinct',()=>{
 const a=src.indexOf(' const party2024='),b=src.indexOf(" if(d.office==='national-assembly'",a);
 assert.ok(a>0&&b>a);
 const notes=new Function('loaded','state','units','const result=[],scopeNotes={append:x=>result.push(x)},note=x=>x;'+src.slice(a,b)+';return result');
 const units=['10008','10020'].flatMap(k=>read('assets/village-elections/2024-legislative-party/'+k+'.json').units);
 const data={units,d:{year:2024,office:'legislative',ballot:'party'}};
 assert.match(notes(data,{},units).join(''),/331.*283.*220/);
 assert.deepEqual(notes(data,{town:'10008010'},units),[]);
 assert.equal(notes({panels:[{ballot:'party',data}]},{town:'10020010'},units).length,1);
});
