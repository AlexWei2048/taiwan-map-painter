'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Core=require('../history-core.js'),Local=require('../history-local.js'),Geometry=require('../history-town-geometry.js');
const OpenCC=require('../assets/opencc.js'),convert=OpenCC.Converter({from:'t',to:'cn'}),norm=x=>convert(String(x||'')).trim();
const shard=JSON.parse(fs.readFileSync('assets/history-2026.json','utf8'));
const contests=shard.contests.filter(d=>d.election_id==='2026-council');
shard.councilTownData=Local.councilTownViewData(shard,{},norm);
const history=fs.readFileSync('history-2022.js','utf8');
test('all published 2026 council contests expose their reconciled town detail, including valid zero votes',()=>{
 assert.equal(contests.length,221);
 let count=0;
 for(const d of contests){
  const item=Local.councilTownDetail2026(shard,d.contest_id)[d.contest_id];
  assert.ok(item);assert.equal(item.rows.reduce((n,r)=>n+r.votes,0),d.valid_votes);
  for(const c of shard.candidacies.filter(c=>c.contest_id===d.contest_id))assert.equal(item.rows.filter(r=>r.candidacy_id===c.candidacy_id).reduce((n,r)=>n+r.votes,0),c.votes);
  count+=item.rows.length;
 }
 assert.equal(count,shard.rows.filter(r=>r.type==='council'&&r.level==='town').length);
});
test('2026 minority electorate qualifications do not imply a split village boundary',()=>{
 const base=JSON.parse(fs.readFileSync('assets/map-base.json','utf8')),map=JSON.parse(fs.readFileSync('assets/map-council.json','utf8'));
 const src=history.slice(history.indexOf(' let fragmentIndex=null;'),history.indexOf(' function historyItems(){'));
 const metadata=contests.map(d=>({county:norm(d.county_name),name:norm(d.district_name),electorate:d.electorate,scope:norm(d.scope_names.join('、')),scopeTowns:[]}));
 const features=[...map.council,...map.councilIndigenous].map(f=>({...f,townClipVerified:true}));
 const setup="let townFocus='',localYear=2026,legislativeYear=2024;const ensureHistoryGeometry=()=>{},councilTownRows=()=>snapshotData.councilTownData.districtRows,districtFocus=()=>'',districtNumber=s=>HistoryCore.districtNumber(s);";
 const run=new Function('norm','HistoryCore','HistoryTownGeometry','snapshotData','historicalFeatures','districtMetadata',setup+src+';return constituencyTownItems')(norm,Core,Geometry,shard,features,metadata);
 for(const id of ['regional','plains','mountain'])assert.equal(run(base.towns,id).filter(f=>f.unresolvedHistorical).length,0);
 assert.ok(run(base.towns,'regional').some(f=>f.partialTown&&!f.unresolvedHistorical));
});
test('history parent navigation climbs town focus, constituency level and county overview separately',()=>{
 const src=history.slice(history.indexOf(' function historyParentScope('),history.indexOf(' function currentHistoryParent('));
 const parent=new Function(src+';return historyParentScope')();
 const q={office:'council',ballot:'',county:'台北市',scale:'town',focus:'district:regional|第1选区',townFocus:'士林区'};
 assert.equal(parent(q).townFocus,'');assert.equal(parent(q).focus,q.focus);
 assert.equal(parent({...q,townFocus:''}).scale,'district');assert.equal(parent({...q,townFocus:'',focus:'',scale:'district'}).county,'');
 assert.equal(parent({...q,townFocus:'',focus:'',county:'',scale:'county'}),null);
 assert.equal(parent({...q,office:'legislative',ballot:'party',townFocus:'',focus:''}).scale,'county');
 assert.equal(parent({...q,office:'township',townFocus:'',focus:''}).county,'');
});
