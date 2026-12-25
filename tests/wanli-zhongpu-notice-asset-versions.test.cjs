const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const by='20261224-wanli-zhongpu-notices-v1',v='20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1',priorShard='20261224-taoyuan2009-yangmei-v1',read=p=>fs.readFileSync(p,'utf8');
test('New historical map and official announcement data are loaded without stale asset revisions',async()=>{
 for(const f of ['index.html','map-v60.html'])assert.ok(read(f).includes('history-loader.js?v=20261224-miaoli2009-toufen-v1'),f);
 const loader=read('history-loader.js'),map=read('history-villages.js');
 for(const name of ['history-village-core.js','history-villages.js','history-by-election-core.js','history-by-election-ui.js']){
  const last=[...loader.matchAll(new RegExp("'"+name.replaceAll('.','\\.')+"':'([^']+)'",'g'))].at(-1);assert.equal(last?.[1],name==='history-by-election-core.js'?'20261224-chiayi2006-scope-hold-v1':name.includes('by-election')?by:name==='history-village-core.js'?v+'-pingtung2009-single-v1-2020-zero-area-spur-v1-2018-zero-area-spur-v1-2018-rounded-spur-v1-matsu1992-group-v1-matsu1998-group-v1-hualien2008-shared-retrace-v1-hsinchu2026-six-v1-nantou2008-retrace-v1-yilan2026-141-v1-2012-shared-retrace-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1':name==='history-villages.js'?v+'-matsu1992-group-v1-matsu1998-group-v1-hsinchu2026-six-v1-yilan2026-141-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-taoyuan2014-kanglang-display-v1':v,name);
 }
 for(const c of ['10001', '10004', '10005', '10008', '10010', '10011', '10012', '10013', '10014', '10015', '10019'])assert.ok(map.includes('assets/village-elections/2004-president-regional/'+c+'.json'));
 for(const office of ['mayor','council'])assert.ok(map.includes('assets/village-elections/2006-'+office+'-regional/64000.json'));
 for(const r of Object.values(JSON.parse(read('reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json')).files))assert.ok(map.includes(r.path),r.path);
 for(const r of Object.values(JSON.parse(read('reports/research-handoffs/20261224-taoyuan2009-roster-reference/proof.json')).files))assert.ok(map.includes(r.path),r.path);
 assert.ok(map.includes(".includes(entry.file)?'?v="+priorShard+"'"));
 let url;const l=require('../history-loader.js').createHistoryLoader({loadStyle:async()=>{},loadScript:async()=>{},getView:()=>({activate(){}}),getByElectionCore:()=>({completeness(){},activeManifest:x=>x,validate:()=>[]}),fetchByElection:async p=>{url=p;return {ok:true,json:async()=>({contests:[]})}}});
 await l.loadByElectionData();assert.equal(url,'assets/history-by-elections.json?v='+by);
});
