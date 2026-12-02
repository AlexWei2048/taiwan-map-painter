'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('history-compare.js','utf8');
const exp=source.slice(source.indexOf("async function multiExport(fmt){"),source.lastIndexOf("})(typeof window"));
const sync=source.slice(source.indexOf("function syncCard(c){"),source.indexOf("function startSync()"));
const create=vm.runInNewContext('(initial)=>{let cards=initial,exportingMulti=false,exportStatus="",renders=0,saved=[];const root={},officeNames={mayor:"县市长"},csvCell=v=>String(v??""),saveFile=(blob,name)=>saved.push(name),Blob=class{},renderSummary=()=>renders++;'+exp+';return {run:multiExport,replace:v=>cards=v,state:()=>({exportingMulti,exportStatus,renders,saved})}}');
const make=(exportMap=async()=>{throw Error('模拟导出错误')})=>{const snap={route:{office:'mayor',year:2022},title:'县市长',rows:[]};return {snapshot:snap,frame:{isConnected:true,contentWindow:{IslandComparisonCard:{snapshot:()=>snap,exportMap}}}}};
test('comparison export error remains available and busy state is cleared',async()=>{const a=create([make()]);await a.run('svg');assert.match(a.state().exportStatus,/模拟导出错误/);assert.equal(a.state().exportingMulti,false)});
test('comparison refuses export after maps are replaced during preparation',async()=>{let resolve;const card=make(()=>new Promise(r=>resolve=r)),a=create([card]);const pending=a.run('svg');a.replace([make()]);resolve('<svg/>');await pending;assert.match(a.state().exportStatus,/地图已变化/);assert.equal(a.state().saved.length,0)});
test('comparison CSV still exports with unchanged maps',async()=>{const a=create([make()]);await a.run('csv');assert.equal(a.state().saved[0],'选举地图对比-1场.csv');assert.equal(a.state().exportStatus,'已生成 CSV')});
test('comparison clears stale snapshots and exposes failed loading state',()=>{const run=vm.runInNewContext('(c)=>{'+sync+';return syncCard(c)}');const c={snapshot:{title:'old'},key:'old',status:{hidden:true},frame:{contentWindow:{document:{getElementById:()=>({hidden:false,textContent:'载入失败'})}},getBoundingClientRect:()=>({height:0}),style:{}}};assert.equal(run(c),true);assert.equal(c.snapshot,null);assert.equal(c.status.hidden,false);assert.match(c.status.textContent,/重试/)});

test('comparison refreshes changed votes even when the number of records is unchanged',()=>{
 let snap={route:{office:'mayor'},title:'县市长',rows:[{votes:10}]};
 const c={snapshot:null,key:'',heading:{},status:{},frame:{contentWindow:{IslandComparisonCard:{height:()=>0,snapshot:()=>snap}}}};
 const run=vm.runInNewContext('(c)=>{const mapRoute=r=>r;'+sync+';return syncCard(c)}');
 assert.equal(run(c),true);snap={...snap,rows:[{votes:10}]};assert.equal(run(c),false);
 snap={...snap,rows:[{votes:11}]};assert.equal(run(c),true);assert.equal(c.snapshot.rows[0].votes,11);
});
test('comparison row projection is cached only while analysis, route and source are unchanged',()=>{
 const history=fs.readFileSync('history-2022.js','utf8'),projection=history.slice(history.indexOf(' let comparisonCache=null;'),history.indexOf(' function exportRows(){'));
 const model=vm.runInNewContext('(()=>{let currentResult={},snapshotData={},legislativeMode=false,kind="mayor",route={county:"A"},calls=0;const routeSelection=()=>route,recordsInView=()=>{calls++;return [{votes:calls,name:"甲"}]},displayedCandidateName=r=>r.name,isOfficialWinner=()=>true;'+projection+';return {rows:comparisonRows,calls:()=>calls,change:()=>currentResult={},route:()=>route={county:"B"},source:()=>snapshotData={}}})()');
 const first=model.rows();assert.equal(model.rows(),first);assert.equal(model.calls(),1);
 model.change();assert.notEqual(model.rows(),first);assert.equal(model.calls(),2);
 model.route();model.rows();model.source();model.rows();assert.equal(model.calls(),4);
});
test('comparison summary avoids rebuilding on export-only changes or while hidden',()=>{
 const summary=source.slice(source.indexOf('function renderSummary(){'),source.indexOf('const Import=root.HistoryCompareImport;'));
 const ui=vm.runInNewContext('(()=>{let cards=[],exportStatus="",exportingMulti=false,summaryKey=null,count=0;const showTable={checked:true},showDetail={checked:false},tableHost={querySelectorAll:()=>[],replaceChildren:()=>count++},multiStatus={textContent:""},exportButtons=[];'+summary+';return {run:renderSummary,count:()=>count,status:()=>multiStatus.textContent,change:()=>exportStatus="导出成功",hide:()=>showTable.checked=false,show:()=>showTable.checked=true,detail:()=>showDetail.checked=true}})()');
 ui.run();ui.change();ui.run();assert.equal(ui.count(),1);assert.match(ui.status(),/导出成功/);
 ui.hide();ui.detail();ui.run();assert.equal(ui.count(),1);ui.show();ui.run();assert.equal(ui.count(),2);
});
