/* Isolated village workspace. County/town result models remain authoritative. */
(function(root){
'use strict';
const C=root.HistoryVillageCore,$=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=String(text);if(cls)x.className=cls;return x};
const svg=(tag,attrs={},text)=>{const x=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))x.setAttribute(k,v);if(text!==undefined)x.textContent=String(text);return x};
const color=p=>predictionParty(p).color,num=n=>Number.isFinite(n)?n.toLocaleString('zh-CN'):'—',pct=n=>Number.isFinite(n)?n.toFixed(2)+'%':'—';
let manifest=null,manifestPromise=null,context=null,host=null,request=0,currentKey='',loaded=null,error='',pending=false;
let preparedBuilder=null;
let mapLabelObservers=[],allData=null,combinedRailBallot='regional';
const ballotPages=new Map();
function clearMapObservers(){for(const observer of mapLabelObservers)observer.disconnect();mapLabelObservers=[]}
let state={town:'',unit:'',district:'',ballot:'',metric:'party',metricExplicit:false,unknownTownshipScope:null,basis:'party',candidate:'',party:'',view:'results',query:'',page:0},selected=null;
const shardCache=new Map(),geometryCache=new Map();

const button=(text,fn)=>{const b=el('button',text,'button quiet');b.type='button';b.onclick=fn;return b};
function select(parent,title,id,options,value,fn){const label=el('label',title,'label'),s=parent.savedControls?.get(id)||el('select');s.id=id;label.htmlFor=id;for(const [v,t]of options)s.add(new Option(t,v));s.value=value;s.onchange=()=>fn(s.value);parent.append(label,s);return s}
function changed(){state.page=0;ballotPages.clear();draw();root.dispatchEvent(new Event('site-route-commit'))}
function setRange(town='',unit='',county=''){
 // A county shard already contains all its towns. Only a new county needs another load.
 if(context?.county!==county){state.candidate='';state.party='';state.district='';currentKey=''}
 state.town=town;state.unit=unit;selected=unit||null;if(!town)state.district='';state.query='';state.page=0;
}
function chooseRange(county='',town='',unit=''){if(root.History2022View.setVillageRange({county,town,unit}))root.dispatchEvent(new Event('site-route-commit'))}
function fullCountyCoverage(d){
 const n=d?.coverage?.expectedCounties;
 return Number.isInteger(n)&&n>0&&d.coverage.includedCounties===n&&new Set(d.counties.map(c=>c.code)).size===n;
}
function coverageNotice(d,detail=false){
 if(d.coverage?.status!=='partial')return '';
 const {includedCounties,expectedCounties}=d.coverage, n=Number.isInteger(includedCounties)?includedCounties:d.counties.length,scope=Number.isInteger(expectedCounties)&&expectedCounties>0?n+'/'+expectedCounties+' 县市':n+' 县市';
 if(fullCountyCoverage(d))return '已收录 '+scope+' 的村里资料；部分合报、历史边界或个别字段仍待核。';
 if(!detail)return '仅已收录 '+scope+'，其他县市待核。';
 return (d.office==='council'?officeLabel(d)+'。':'')+'本数据集仅收录 '+d.counties.map(c=>c.name).join('、')+'（'+scope+'）；其余县市待核。全部地区表示已收录范围，不代表全台完整结果。';
}
function syncRangeChoices(){
 const s=$('historyCounty'),scope=dataset();
 s.value=context.county;
 const partial=scope?.coverage?.status==='partial',included=new Set(scope?.counties.map(c=>c.name));
 for(const option of s.options){
  if(!option.value)continue;
  const caption=option.value+(partial&&!included.has(option.value)?'（村里待核）':'');
  if(option.textContent!==caption)option.textContent=caption;
 }
 s.options[0].textContent=partial&&!fullCountyCoverage(scope)?'所有县市（仅已收录范围）':'所有县市';s.dataset.villageScope='true'}
function backActions(){
 const parent=C.parentScope({county:context.county,town:state.town,unit:state.unit});
 if(!parent)return null;
 const bar=el('nav',undefined,'village-back-actions');bar.setAttribute('aria-label','地图返回导航');
 const back=button('← 返回上一级地图',()=>chooseRange(parent.county,parent.town,parent.unit)),all=button('↖ 返回所有县市地图',()=>chooseRange());
 back.id='villageReturnParent';all.id='villageReturnAll';bar.append(back);if(parent.county)bar.append(all);return bar;
}
async function json(url){const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),30000);try{const r=await fetch(url,{signal:ctrl.signal});if(!r.ok)throw Error('资料读取失败 HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
async function getManifest(){if(manifest)return manifest;if(!manifestPromise)manifestPromise=json('assets/village-elections/manifest.json?v=20261224-verified-indigenous-v8-kh862-tongde-v1-matsu1992-group-v1-matsu1998-group-v1-hsinchu2026-six-v1-hsinchu777-baoshan-group-v1-yilan2026-141-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-hsinchu776-whole-groups3-v1-hsinchu777-five-scope-v1-changhua783-five-whole-scope-v1-changhua783-ten-whole-scope-v1-yilan807-three-whole-scope-v1-cy2026-mountain64-exact-v1').then(m=>{if(m.schemaVersion!==1||!Array.isArray(m.datasets))throw Error('村里目录版本错误');return manifest=m}).catch(e=>{manifestPromise=null;throw e});return manifestPromise}
function villageDistrictLabel(code,county=''){const name=String(code??'').trim();if(name==='county')return String(county).endsWith('市')?'全市选区':'全县选区';if(/^\d+$/.test(name)&&Number(name)>0)return '第'+Number(name)+'选区';return '选区未编号'}
function ballotOptions(office=context.office){if(office==='national-assembly'&&context.year===2005)return [['party','名单票（政党或联盟）']];if(office==='township'&&[2014,2018,2022,2026].includes(context.year))return [['regional','乡镇市长'],['mountain','山地少数民族区长']];if(office==='council'){const present=root.History2022View?.combinedIdentities?.()||[],pooled=present.includes('indigenous')&&!present.includes('plains')&&!present.includes('mountain');return [['all','所有议员'],['regional','区域议员'],...(!pooled?[['plains','平地少数民族议员'],['mountain','山地少数民族议员']]:[]),...(present.includes('indigenous')?[['indigenous','少数民族（合设）议员']]:[])]}return office==='legislative'?[['all','所有民代'],['regional','区域民代'],...(context.year>=2008?[['party','不分区政党票']]:[]),['plains','平地少数民族民代'],['mountain','山地少数民族民代']]:[]}
function effectiveBallot(){const ids=ballotOptions().map(([id])=>id);const selected=ids.includes(state.ballot)?state.ballot:ids.includes('all')?'all':ids[0]||'regional';if(context.office==='township'&&context.county&&selected==='regional'&&typeof manifest!=='undefined'&&manifest){const ordinary=datasetFor('regional'),indigenous=datasetFor('mountain');if(indigenous?.counties.some(x=>x.name===context.county)&&!ordinary?.counties.some(x=>x.name===context.county))return 'mountain';}return selected}
function cycleDataset(m,office,year,ballot){
 const rows=m?.datasets||[],base=rows.find(d=>d.year===year&&d.office===office&&d.ballot===ballot);
 if(office==='mayor'&&[1994,1998,2002,2006].includes(year)||office==='council'&&year===2006){
  const previous=rows.find(d=>d.year===year-1&&d.office===office&&d.ballot===ballot);if(!previous)return base;
  const counties=[...new Map([...previous.counties,...(base?.counties||[])].map(c=>[c.code,c])).values()];
  return {...(base||previous),counties,coverage:{...(base||previous).coverage,expectedCounties:25,includedCounties:counties.length,status:counties.length===25?'complete':'partial'}};
 }
 if(!['mayor','council'].includes(office)||year!==2010)return base;
 const prior=rows.find(d=>d.year===2009&&d.office===office&&d.ballot===ballot);
 if(!prior)return base;if(!base)return prior;
 // Original election years are preserved on the county shards. 2009/10 is a combined display cycle.
 const counties=[...new Map([...prior.counties,...base.counties].map(c=>[c.code,c])).values()];
 const expected=(prior.coverage?.expectedCounties||prior.counties.length)+(base.coverage?.expectedCounties||base.counties.length);return {...base,counties,coverage:{...base.coverage,expectedCounties:expected,includedCounties:counties.length,status:counties.length===expected?'complete':'partial'}};
}
function datasetFor(ballot){return cycleDataset(manifest,context.office,context.year,ballot)}
function dataset(){if(effectiveBallot()!=='all')return datasetFor(effectiveBallot());const ds=ballotOptions().slice(1).map(([id])=>datasetFor(id)),counties=[...new Map(ds.filter(Boolean).flatMap(d=>d.counties).map(c=>[c.code,c])).values()];return {year:context.year,office:context.office,ballot:'all',counties,coverage:{status:ds.some(d=>!d||d.coverage?.status==='partial')?'partial':'complete'}}}
function villageScopeKey(u){return u.unitType==='village'?JSON.stringify([u.countyCode,u.townCode,u.nameOfficial||u.name]):''}
function allRangeUnits(panels){const unique=new Map();for(const p of panels)for(const u of p.data?.units||[]){const key=villageScopeKey(u)||p.ballot+'|'+u.id;if(!unique.has(key))unique.set(key,{...u,id:p.ballot+'|'+u.id,scopeKey:villageScopeKey(u),originalId:u.id,scopeBallot:p.ballot})}return [...unique.values()]}
function rangeUnitId(u,ballot){if(!allData)return u.id;return allRangeUnits(allData).find(v=>v.scopeKey&&v.scopeKey===villageScopeKey(u)||!v.scopeKey&&v.scopeBallot===ballot&&v.originalId===u.id)?.id||ballot+'|'+u.id}
function withPanel(panel,fn){const prior={loaded,state,host,selected,singleRegionalContest,preparedBuilder};loaded=panel.data;state=panel.state;host=panel.host;selected=panel.selected;singleRegionalContest=panel.singleRegionalContest||false;try{return fn()}finally{({loaded,state,host,selected,singleRegionalContest,preparedBuilder}=prior)}}
// Resolve against the actual election shard, not current administrative codes.
async function resolveTownScope({office,year,ballot='regional',county,town,district=''}){
 const m=await getManifest(),d=cycleDataset(m,office,Number(year),ballot),entry=d?.counties.find(c=>c.name===county);
 let units=entry?C.reportingUnits(await shard(entry)).filter(u=>u.town===town):[];
 if(!units.length&&office==='township'&&ballot==='regional'){const alt=m.datasets.find(x=>x.office===office&&x.year===Number(year)&&x.ballot==='mountain')?.counties.find(c=>c.name===county);if(alt){units=(await shard(alt)).units.filter(u=>u.town===town);if(units.length)ballot='mountain';}}
 if(!units.length)return null;
 const codes=[...new Set(units.map(u=>u.townCode))];
 if(codes.length!==1)return null;
 let districtCode='';
 if(office==='legislative'&&ballot==='regional'&&district){
  const n=String(district).match(/\d+/);
  if(!n)return null;
  const districts=[...new Set(units.map(u=>u.districtCode).filter(code=>Number(code)===Number(n[0])))];
  if(districts.length!==1)return null;
  districtCode=districts[0];
 }
 return {villageTown:codes[0],villageDistrict:districtCode,villageBallot:ballot};
}
const historicReferenceRevisionFiles=new Set(["assets/village-elections/2004-president-regional/10001.json","assets/village-elections/2004-president-regional/10006.json","assets/village-elections/2004-president-regional/10019.json","assets/village-elections/2002-council-regional/63000.json","assets/village-elections/2002-mayor-regional/63000.json","assets/village-elections/2004-legislative-regional/63000.json","assets/village-elections/2005-national-assembly-party/63000.json","assets/village-elections/2004-president-regional/63000.json","assets/village-elections/2006-mayor-regional/63000.json","assets/village-elections/2006-council-regional/63000.json","assets/village-elections/2008-president-regional/63000.json","assets/village-elections/2008-legislative-regional/63000.json","assets/village-elections/2008-legislative-party/63000.json","assets/village-elections/2008-legislative-plains/63000.json","assets/village-elections/2008-legislative-mountain/63000.json","assets/village-elections/1992-legislative-regional/10016.json","assets/village-elections/1994-governor-regional/10016.json","assets/village-elections/1994-provincial-council-regional/10016.json","assets/village-elections/1995-legislative-regional/10016.json","assets/village-elections/1996-national-assembly-regional/10016.json","assets/village-elections/1996-president-regional/10016.json","assets/village-elections/1997-mayor-regional/10016.json","assets/village-elections/1998-council-regional/10016.json","assets/village-elections/1998-legislative-regional/10016.json","assets/village-elections/1998-township-regional/10016.json","assets/village-elections/2000-president-regional/10016.json","assets/village-elections/2001-legislative-regional/10016.json","assets/village-elections/2001-mayor-regional/10016.json","assets/village-elections/2002-council-regional/10016.json","assets/village-elections/2002-township-regional/10016.json","assets/village-elections/2004-legislative-regional/10016.json","assets/village-elections/2004-president-regional/10016.json","assets/village-elections/2005-council-regional/10016.json","assets/village-elections/2005-mayor-regional/10016.json","assets/village-elections/2005-national-assembly-party/10016.json","assets/village-elections/2005-township-regional/10016.json","assets/village-elections/2008-legislative-mountain/10016.json","assets/village-elections/2008-legislative-party/10016.json","assets/village-elections/2008-legislative-plains/10016.json","assets/village-elections/2008-legislative-regional/10016.json","assets/village-elections/2008-president-regional/10016.json"]);
const penghuShiliRevisionFiles=new Set(["assets/village-elections/1992-legislative-regional/10016.json","assets/village-elections/1994-governor-regional/10016.json","assets/village-elections/1994-provincial-council-regional/10016.json","assets/village-elections/1995-legislative-regional/10016.json","assets/village-elections/1996-national-assembly-regional/10016.json","assets/village-elections/1996-president-regional/10016.json","assets/village-elections/1997-mayor-regional/10016.json","assets/village-elections/1998-council-regional/10016.json","assets/village-elections/1998-legislative-regional/10016.json","assets/village-elections/1998-township-regional/10016.json","assets/village-elections/2000-president-regional/10016.json","assets/village-elections/2001-legislative-regional/10016.json","assets/village-elections/2001-mayor-regional/10016.json","assets/village-elections/2002-township-regional/10016.json","assets/village-elections/2004-legislative-regional/10016.json","assets/village-elections/2004-president-regional/10016.json","assets/village-elections/2005-council-regional/10016.json","assets/village-elections/2005-mayor-regional/10016.json","assets/village-elections/2005-national-assembly-party/10016.json","assets/village-elections/2005-township-regional/10016.json","assets/village-elections/2008-legislative-mountain/10016.json","assets/village-elections/2008-legislative-party/10016.json","assets/village-elections/2008-legislative-plains/10016.json","assets/village-elections/2008-legislative-regional/10016.json","assets/village-elections/2008-president-regional/10016.json"]);
async function shard(entry){if(shardCache.has(entry.file))return shardCache.get(entry.file);const revision=({"assets/village-elections/2026-council-plains/64000.json":"?v=20261225-kaohsiung2026-plains112-v1-kh2026-indigenous-ris-code-v1","assets/village-elections/2026-council-mountain/65000.json":"?v=20270101-ntp2026-indigenous-ris-code-v1","assets/village-elections/2026-council-plains/65000.json":"?v=20270101-ntp2026-indigenous-ris-code-v1","assets/village-elections/2026-council-mountain/10010.json":"?v=20270101-cy2026-mountain64-exact-v1-cy2026-mountain32-ris-code-v1","assets/village-elections/2026-council-mountain/10002.json":"?v=20270101-yilan807-three-whole-scope-v1","assets/village-elections/2026-council-mountain/10007.json":"?v=20270101-changhua783-ten-whole-scope-v1-ch2026-indigenous-ris-code-v1","assets/village-elections/2026-council-plains/10007.json":"?v=20270101-changhua783-five-whole-scope-v1-ch2026-indigenous-ris-code-v1","assets/village-elections/2026-council-plains/10004.json":"?v=20261226-council-rows1-hsinchu776-whole-groups3-v1","assets/village-elections/2026-mayor-regional/67000.json":"?v=20270101-ris2026-tainan-official-village1290-v1","assets/village-elections/2026-council-regional/67000.json":"?v=20270101-ris2026-tainan-official-village1290-v1","assets/village-elections/2005-national-assembly-party/10021.json":"?v=20270101-tainancity2005-stable85-v1","assets/village-elections/2005-council-regional/10021.json":"?v=20270101-tainancity2005-stable85-v1","assets/village-elections/2005-mayor-regional/10021.json":"?v=20270101-tainancity2005-stable85-v1","assets/village-elections/2026-mayor-regional/64000.json":"?v=20270101-ris2026-kaohsiung-official-village1786-v1","assets/village-elections/2026-council-regional/64000.json":"?v=20270101-ris2026-kaohsiung-official-village1786-v1","assets/village-elections/2026-mayor-regional/10015.json":"?v=20270101-ris2026-hualien-official-village534-v1","assets/village-elections/2026-council-regional/10015.json":"?v=20270101-ris2026-hualien-official-village534-v1","assets/village-elections/2026-township-regional/10015.json":"?v=20270101-ris2026-hualien-official-village534-v1","assets/village-elections/2026-mayor-regional/10002.json":"?v=20270101-ris2026-yilan-official-village701-v1","assets/village-elections/2026-council-regional/10002.json":"?v=20270101-ris2026-yilan-official-village701-v1","assets/village-elections/2026-township-regional/10002.json":"?v=20270101-ris2026-yilan-official-village701-v1","assets/village-elections/2005-national-assembly-party/10017.json":"?v=20270101-keelung2005-stable59-v1","assets/village-elections/2005-council-regional/10017.json":"?v=20270101-keelung2005-stable59-v1","assets/village-elections/2005-mayor-regional/10017.json":"?v=20270101-keelung2005-stable59-v1","assets/village-elections/2026-council-regional/63000.json":"?v=20270101-ris2026-taipei-official-village911-v1","assets/village-elections/2026-mayor-regional/63000.json":"?v=20270101-ris2026-taipei-official-village911-v1","assets/village-elections/2026-council-regional/68000.json":"?v=20270101-ris2026-taoyuan-official-village1058-v1","assets/village-elections/2026-mayor-regional/68000.json":"?v=20270101-ris2026-taoyuan-official-village1058-v1","assets/village-elections/2026-council-regional/66000.json":"?v=20270101-ris2026-taichung-official-village1248-v1","assets/village-elections/2026-mayor-regional/66000.json":"?v=20270101-ris2026-taichung-official-village1248-v1","assets/village-elections/2026-council-mountain/67000.json":"?v=20261225-tainan2026-eight-v1-tn2026-indigenous-ris-code-v1","assets/village-elections/2026-council-plains/67000.json":"?v=20261224-verified-indigenous-v8-tn2026-indigenous-ris-code-v1","assets/village-elections/2026-council-regional/65000.json":"?v=20261231-ntp2026-ordinary-ris-code-v1","assets/village-elections/2026-mayor-regional/65000.json":"?v=20261231-ntp2026-ordinary-ris-code-v1","assets/village-elections/2005-mayor-regional/10012.json":"?v=20261231-fengshan2005-mayor-council148-v1-kaohsiung2005-exec71-v1","assets/village-elections/2005-council-regional/10012.json":"?v=20261231-fengshan2005-mayor-council148-v1-kaohsiung2005-exec71-v1","assets/village-elections/2026-council-regional/10014.json":"?v=20261231-ris2026-taitung-official-village417-v1","assets/village-elections/2026-mayor-regional/10014.json":"?v=20261231-ris2026-taitung-official-village417-v1","assets/village-elections/2026-township-regional/10014.json":"?v=20261231-ris2026-taitung-official-village417-v1","assets/village-elections/2026-council-regional/10013.json":"?v=20261231-ris2026-pingtung-official-village1326-v1","assets/village-elections/2026-mayor-regional/10013.json":"?v=20261231-ris2026-pingtung-official-village1326-v1","assets/village-elections/2026-township-regional/10013.json":"?v=20261231-ris2026-pingtung-official-village1326-v1","assets/village-elections/2026-council-regional/10009.json":"?v=20261231-ris2026-yunlin-official-village1161-v1","assets/village-elections/2026-mayor-regional/10009.json":"?v=20261231-ris2026-yunlin-official-village1161-v1","assets/village-elections/2026-township-regional/10009.json":"?v=20261231-ris2026-yunlin-official-village1161-v1","assets/village-elections/2005-mayor-regional/10003.json":"?v=20261222-rebuild1-20261231-taoyuan2005-mayor262-v1","assets/village-elections/2026-council-plains/10017.json":"?v=20261231-keelung2026-indigenous-official-village117-v1","assets/village-elections/2026-council-mountain/10017.json":"?v=20261231-keelung2026-indigenous-official-village117-v1","assets/village-elections/2026-council-regional/10004.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-mayor-regional/10004.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-township-regional/10004.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-council-regional/10005.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-mayor-regional/10005.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-township-regional/10005.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-council-regional/10010.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-mayor-regional/10010.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-township-regional/10010.json":"?v=20261231-ris2026-three-counties-official-village2484-v1","assets/village-elections/2026-council-regional/10007.json":"?v=20261231-ris2026-changhua-official-village1773-v1","assets/village-elections/2026-mayor-regional/10007.json":"?v=20261231-ris2026-changhua-official-village1773-v1","assets/village-elections/2026-township-regional/10007.json":"?v=20261231-ris2026-changhua-official-village1773-v1","assets/village-elections/2026-mayor-regional/10008.json":"?v=20261231-ris2026-official-village938-v1","assets/village-elections/2026-mayor-regional/10018.json":"?v=20261231-ris2026-official-village938-v1","assets/village-elections/2026-mayor-regional/10020.json":"?v=20261231-ris2026-official-village938-v1","assets/village-elections/2026-council-regional/10018.json":"?v=20261231-ris2026-official-village938-v1","assets/village-elections/2026-council-regional/10020.json":"?v=20261231-ris2026-official-village938-v1","assets/village-elections/2026-township-regional/10008.json":"?v=20261231-ris2026-official-village938-v1","assets/village-elections/2005-township-regional/10006.json":"?v=20261223-1993-mayor-v2-20261231-taichung-pingtung2005-township178-v1-daya2004to2005-stable12-v1","assets/village-elections/2005-township-regional/10013.json":"?v=20261227-2004-2005-central-glyph46-v1-20261231-taichung-pingtung2005-township178-v1","assets/village-elections/2005-township-regional/10008.json":"?v=20261223-1993-mayor-v2-20261231-nantou-hualien2005-township117-v1","assets/village-elections/2005-township-regional/10015.json":"?v=20261223-1993-mayor-v2-20261231-nantou-hualien2005-township117-v1","assets/village-elections/2005-township-regional/10009.json":"?v=20261227-2004-2005-central-glyph46-v1-20261231-yunlin2005-township93-v1","assets/village-elections/2005-township-regional/10012.json":"?v=20261230-fengshan2005-township74-v1-20261231-kaohsiung2005-township71-v1","assets/village-elections/2005-township-regional/10005.json":"?v=20261230-mc2005-township61-v1","assets/village-elections/2005-township-regional/10003.json":"?v=20261230-taoyuan2005-township135-v1","assets/village-elections/2005-township-regional/10004.json":"?v=20261230-hsinchu2005-township18-v1","assets/village-elections/2026-council-mountain/10004.json":"?v=20261230-hsinchu777-baoshan-group-v1-hsinchu777-five-scope-v1","assets/village-elections/2012-president-regional/10007.json":"?v=20261229-yuanlin-dafeng-v1","assets/village-elections/2012-legislative-regional/10007.json":"?v=20261229-yuanlin-dafeng-v1","assets/village-elections/2012-legislative-party/10007.json":"?v=20261229-yuanlin-dafeng-v1","assets/village-elections/2012-legislative-mountain/10007.json":"?v=20261229-yuanlin-dafeng-v1","assets/village-elections/2012-legislative-plains/10007.json":"?v=20261229-yuanlin-dafeng-v1","assets/village-elections/2004-legislative-regional/10010.json":"?v=20261229-chiayi0405-county-glyph4-v1","assets/village-elections/2005-mayor-regional/10010.json":"?v=20261229-chiayi0405-county-glyph4-v1","assets/village-elections/2005-council-regional/10010.json":"?v=20261229-chiayi0405-county-glyph4-v1","assets/village-elections/2005-township-regional/10010.json":"?v=20261229-chiayi0405-county-glyph4-v1","assets/village-elections/2008-president-regional/10010.json":"?v=20261229-chiayi2008-county-glyph4-v1","assets/village-elections/2008-legislative-regional/10010.json":"?v=20261229-chiayi2008-county-glyph4-v1","assets/village-elections/2008-legislative-party/10010.json":"?v=20261229-chiayi2008-county-glyph4-v1","assets/village-elections/2008-legislative-mountain/10010.json":"?v=20261229-chiayi2008-county-glyph4-v1","assets/village-elections/2008-legislative-plains/10010.json":"?v=20261229-chiayi2008-county-glyph4-v1","assets/village-elections/2012-legislative-mountain/10010.json":"?v=20261229-chiayi2012-county-glyph4-v1","assets/village-elections/2012-legislative-party/10010.json":"?v=20261229-chiayi2012-county-glyph4-v1","assets/village-elections/2012-legislative-plains/10010.json":"?v=20261229-chiayi2012-county-glyph4-v1","assets/village-elections/2012-legislative-regional/10010.json":"?v=20261229-chiayi2012-county-glyph4-v1","assets/village-elections/2012-president-regional/10010.json":"?v=20261229-chiayi2012-county-glyph4-v1","assets/village-elections/2009-council-mountain/10010.json":"?v=20261229-chiayi2009-county-glyph4-v1","assets/village-elections/2009-council-regional/10010.json":"?v=20261229-chiayi2009-county-glyph4-v1","assets/village-elections/2009-mayor-regional/10010.json":"?v=20261229-chiayi2009-county-glyph4-v1","assets/village-elections/2009-township-regional/10010.json":"?v=20261229-chiayi2009-county-glyph4-v1","assets/village-elections/2005-council-regional/10013.json":"?v=20261227-2004-2005-central-glyph46-v1-20261229-pttd2005-display68-v1","assets/village-elections/2005-council-regional/10014.json":"?v=20261229-pttd2005-display68-v1-taitungcity2005-stable46-v1","assets/village-elections/2005-council-regional/10004.json":"?v=20261228-hsinchu2005-council22-v1","assets/village-elections/2005-council-regional/10005.json":"?v=20261228-mc2005-council61-v1","assets/village-elections/2005-council-regional/10003.json":"?v=20261228-taoyuan2005-council195-v1","assets/village-elections/2026-council-mountain/64000.json":"?v=20261225-kaohsiung2026-mountain161-v1-20261228-kh862-tongde-v1-kh2026-indigenous-ris-code-v1","assets/village-elections/2005-council-regional/10007.json":"?v=20261227-2004-2005-central-glyph46-v1-20261228-2005-central-council-glyph4-v1-20261228-mc2005-council61-v1","assets/village-elections/2005-council-regional/10009.json":"?v=20261227-2004-2005-central-glyph46-v1-20261228-2005-central-council-glyph4-v1-yunlin2005-mailiao11-v1","assets/village-elections/2005-council-regional/10001.json":"?v=20261228-2005-taipei-council-glyph3-v1-banqiao2005-council125-v1-ruifang2005-council30-v1-taipeicounty2004to2005-five125-v1","assets/village-elections/2005-national-assembly-party/10001.json":"?v=20261222-rebuild1-20261228-2005-assembly-party-glyph5-v1-zhonghe2005-assembly89-v1-sanchong2005-assembly118-v1-banqiao2005-assembly125-v1-taipeicounty2004to2005-five125-v1","assets/village-elections/2005-national-assembly-party/10007.json":"?v=20261227-2004-2005-central-glyph46-v1-20261228-2005-assembly-party-glyph5-v1","assets/village-elections/2005-national-assembly-party/10011.json":"?v=20261222-rebuild1-20261228-2005-assembly-party-glyph5-v1-tainancounty2005-stable53-v1","assets/village-elections/2005-mayor-regional/10007.json":"?v=20261227-2004-2005-central-glyph46-v1-20261228-2004-2005-regional-mayor-glyph8-v1","assets/village-elections/2005-mayor-regional/10001.json":"?v=20261222-rebuild1-20261228-2004-2005-regional-mayor-glyph8-v1-ruifang2005-mayor30-v1-banqiao2005-mayor125-v1-taipeicounty2004to2005-five125-v1","assets/village-elections/2005-mayor-regional/10011.json":"?v=20261222-rebuild1-20261228-2004-2005-regional-mayor-glyph8-v1-tainancounty2005-stable53-v1","assets/village-elections/2004-legislative-regional/10007.json":"?v=20261227-2004-2005-central-glyph46-v1-20261228-2004-2005-regional-mayor-glyph8-v1","assets/village-elections/2004-legislative-regional/10011.json":"?v=20261222-rebuild1-20261228-2004-2005-regional-mayor-glyph8-v1","assets/village-elections/2004-legislative-regional/10001.json":"?v=20261222-rebuild1-20261228-2004-2005-regional-mayor-glyph8-v1-taipeicounty2004to2005-five125-v1","assets/village-elections/2005-township-regional/10011.json":"?v=20261223-1993-mayor-v2-20261228-2004-2005-west-north-glyph12-v1-20261231-tainan2005-township78-v1-tainancounty2005-stable53-v1","assets/village-elections/2004-president-regional/10011.json":"?v=20261224-taoyuan2009-yangmei-v1-20261228-2004-2005-west-north-glyph12-v1","assets/village-elections/2004-president-regional/10001.json":"?v=20261224-taoyuan2009-yangmei-v1-20261228-2004-2005-west-north-glyph12-v1","assets/village-elections/2005-township-regional/10001.json":"?v=20261223-1993-mayor-v2-20261228-2004-2005-west-north-glyph12-v1-sanchong2005-township118-v1-banqiao2005-township125-v1-zhonghe2005-township89-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1","assets/village-elections/2004-president-regional/10007.json":"?v=20261227-2004-2005-central-glyph46-v1-20261228-2004-2005-west-north-glyph12-v1","assets/village-elections/2005-township-regional/10007.json":"?v=20261227-2004-2005-central-glyph46-v1-20261228-2004-2005-west-north-glyph12-v1-20261230-mc2005-township61-v1","assets/village-elections/2005-national-assembly-party/10018.json":"?v=20270101-hsinchueast2005-stable104-v1","assets/village-elections/2005-council-regional/10018.json":"?v=20270101-hsinchueast2005-stable104-v1","assets/village-elections/2005-mayor-regional/10018.json":"?v=20270101-hsinchueast2005-stable104-v1","assets/village-elections/2005-council-regional/10011.json":"?v=20270101-tainancounty2005-stable53-v1","assets/village-elections/2005-national-assembly-party/10014.json":"?v=20270101-taitungcity2005-stable46-v1","assets/village-elections/2005-township-regional/10014.json":"?v=20270101-taitungcity2005-stable46-v1","assets/village-elections/2005-mayor-regional/10014.json":"?v=20270101-taitungcity2005-stable46-v1","assets/village-elections/2005-mayor-regional/10006.json":"?v=20270101-daya2004to2005-stable12-v1","assets/village-elections/2005-council-regional/10006.json":"?v=20270101-daya2004to2005-stable12-v1","assets/village-elections/2005-national-assembly-party/10006.json":"?v=20270101-daya2004to2005-stable12-v1","assets/village-elections/2004-legislative-regional/10006.json":"?v=20270101-daya2004to2005-stable12-v1","assets/village-elections/2026-mayor-regional/09020.json":"?v=20270101-ris2026-kinmen-official-village111-v1","assets/village-elections/2026-council-regional/09020.json":"?v=20270101-ris2026-kinmen-official-village111-v1","assets/village-elections/2026-township-regional/09020.json":"?v=20270101-ris2026-kinmen-official-village111-v1","assets/village-elections/2026-mayor-regional/09007.json":"?v=20270101-ris2026-lienchiang-official-village12-v1","assets/village-elections/2026-council-regional/09007.json":"?v=20270101-ris2026-lienchiang-official-village12-v1","assets/village-elections/2026-township-regional/09007.json":"?v=20270101-ris2026-lienchiang-official-village12-v1","assets/village-elections/2026-mayor-regional/10016.json":"?v=20270101-ris2026-penghu-official-village285-v1","assets/village-elections/2026-council-regional/10016.json":"?v=20270101-ris2026-penghu-official-village285-v1","assets/village-elections/2026-township-regional/10016.json":"?v=20270101-ris2026-penghu-official-village285-v1","assets/village-elections/2004-legislative-regional/10003.json":"?v=20270101-taoyuan2004to2005-stable515-v1","assets/village-elections/2005-national-assembly-party/10003.json":"?v=20270101-taoyuan2004to2005-stable515-v1","assets/village-elections/2026-council-plains/10013.json":"?v=20261226-council-rows1-pt2026-indigenous-ris-code-v1","assets/village-elections/2026-council-mountain/10013.json":"?v=20261226-council-rows1-pt2026-indigenous-ris-code-v1","assets/village-elections/2005-national-assembly-party/10012.json":"?v=20270101-kaohsiungcounty2004to2005-stable145-v1","assets/village-elections/2004-legislative-regional/10012.json":"?v=20270101-kaohsiungcounty2004to2005-stable145-v1","assets/village-elections/2005-council-plains/10003.json":"?v=20270101-taoyuan2005-indigenous262-v1","assets/village-elections/2005-council-mountain/10003.json":"?v=20270101-taoyuan2005-indigenous262-v1"})[entry.file]||(["assets/village-elections/2004-legislative-plains/10013.json","assets/village-elections/2004-legislative-mountain/10013.json"].includes(entry.file)?'?v=20261228-2004-pingtung-indigenous-wayao2-v1':entry.file==="assets/village-elections/1993-mayor-regional/10013.json"?'?v=20261228-1993-pingtung-wayao1-v1':["assets/village-elections/1997-mayor-regional/10013.json","assets/village-elections/1998-council-regional/10013.json","assets/village-elections/1994-provincial-council-regional/10013.json","assets/village-elections/1994-governor-regional/10013.json","assets/village-elections/2002-council-regional/10013.json","assets/village-elections/1996-national-assembly-regional/10013.json","assets/village-elections/1998-township-regional/10013.json","assets/village-elections/2002-township-regional/10013.json","assets/village-elections/1992-legislative-regional/10013.json"].includes(entry.file)?'?v=20261228-1992-2002-pingtung-wayao9-v1':["assets/village-elections/2005-national-assembly-party/10013.json","assets/village-elections/1995-legislative-regional/10013.json","assets/village-elections/1996-president-regional/10013.json","assets/village-elections/2004-president-regional/10013.json","assets/village-elections/1998-legislative-regional/10013.json","assets/village-elections/2004-legislative-regional/10013.json"].includes(entry.file)?'?v=20261228-1995-2005-pingtung-wayao6-v1':["assets/village-elections/1993-mayor-regional/10001.json","assets/village-elections/1993-mayor-regional/10007.json","assets/village-elections/1993-mayor-regional/10009.json","assets/village-elections/1993-mayor-regional/10011.json"].includes(entry.file)?'?v=20261228-1993-mayor-glyph11-v1':entry.file==="assets/village-elections/1992-legislative-regional/10001.json"?'?v=20261227-1992-taipei-glyph2-v1':["assets/village-elections/1994-governor-regional/10001.json","assets/village-elections/1994-governor-regional/10009.json","assets/village-elections/1994-governor-regional/10011.json","assets/village-elections/1994-governor-regional/10007.json","assets/village-elections/1994-provincial-council-regional/10007.json","assets/village-elections/1994-provincial-council-regional/10011.json","assets/village-elections/1994-provincial-council-regional/10001.json","assets/village-elections/1994-provincial-council-regional/10009.json"].includes(entry.file)?'?v=20261227-1994-provincial-glyph22-v1':["assets/village-elections/1997-mayor-regional/10007.json","assets/village-elections/1997-mayor-regional/10009.json","assets/village-elections/1998-township-regional/10007.json","assets/village-elections/1998-township-regional/10009.json","assets/village-elections/1998-council-regional/10007.json","assets/village-elections/1998-council-regional/10009.json","assets/village-elections/1996-national-assembly-regional/10007.json","assets/village-elections/1996-national-assembly-regional/10009.json"].includes(entry.file)?'?v=20261227-1996-1998-local-glyph24-v1':["assets/village-elections/1996-president-regional/10001.json","assets/village-elections/1996-president-regional/10011.json","assets/village-elections/1998-legislative-regional/10001.json","assets/village-elections/1998-legislative-regional/10011.json"].includes(entry.file)?'?v=20261227-1996-1998-metro-glyph10-v1':["assets/village-elections/2000-president-regional/10001.json","assets/village-elections/2000-president-regional/10007.json","assets/village-elections/2000-president-regional/10008.json","assets/village-elections/2000-president-regional/10009.json","assets/village-elections/2000-president-regional/10011.json","assets/village-elections/2000-president-regional/10013.json","assets/village-elections/1995-legislative-regional/10001.json","assets/village-elections/1995-legislative-regional/10007.json","assets/village-elections/1995-legislative-regional/10008.json","assets/village-elections/1995-legislative-regional/10009.json","assets/village-elections/1995-legislative-regional/10011.json"].includes(entry.file)?'?v=20261227-1995-2000-historical-glyph24-v1':["assets/village-elections/1996-president-regional/10007.json","assets/village-elections/1996-president-regional/10009.json","assets/village-elections/1998-legislative-regional/10007.json","assets/village-elections/1998-legislative-regional/10009.json"].includes(entry.file)?'?v=20261227-1996-1998-central-glyph14-v1':["assets/village-elections/2001-mayor-regional/10007.json","assets/village-elections/2001-mayor-regional/10009.json","assets/village-elections/2001-legislative-regional/10007.json","assets/village-elections/2001-legislative-regional/10008.json","assets/village-elections/2001-legislative-regional/10009.json","assets/village-elections/2001-legislative-regional/10013.json","assets/village-elections/2002-township-regional/10007.json","assets/village-elections/2002-township-regional/10009.json","assets/village-elections/2002-council-regional/10007.json","assets/village-elections/2002-council-regional/10009.json","assets/village-elections/2002-council-plains/10007.json"].includes(entry.file)?'?v=20261227-2001-2002-central-glyph26-v1':["assets/village-elections/2004-legislative-regional/10007.json","assets/village-elections/2004-legislative-regional/10009.json","assets/village-elections/2005-mayor-regional/10007.json","assets/village-elections/2005-mayor-regional/10008.json","assets/village-elections/2005-mayor-regional/10009.json","assets/village-elections/2005-national-assembly-party/10007.json","assets/village-elections/2005-national-assembly-party/10008.json","assets/village-elections/2005-national-assembly-party/10009.json","assets/village-elections/2005-township-regional/10007.json","assets/village-elections/2005-township-regional/10009.json","assets/village-elections/2005-council-regional/10007.json","assets/village-elections/2005-council-regional/10008.json","assets/village-elections/2005-council-regional/10009.json","assets/village-elections/2005-council-regional/10013.json","assets/village-elections/2004-president-regional/10007.json","assets/village-elections/2004-president-regional/10008.json","assets/village-elections/2004-president-regional/10009.json","assets/village-elections/2005-mayor-regional/10013.json","assets/village-elections/2005-township-regional/10013.json"].includes(entry.file)?'?v=20261227-2004-2005-central-glyph46-v1':["assets/village-elections/2008-president-regional/10013.json","assets/village-elections/2008-legislative-regional/10013.json","assets/village-elections/2008-legislative-party/10013.json","assets/village-elections/2008-legislative-plains/10013.json","assets/village-elections/2008-legislative-mountain/10013.json"].includes(entry.file)?'?v=20261227-2008-pingtung-wayao5-v1':["assets/village-elections/2009-mayor-regional/10008.json","assets/village-elections/2009-council-regional/10008.json","assets/village-elections/2009-council-regional/10013.json","assets/village-elections/2009-council-plains/10013.json","assets/village-elections/2009-council-mountain/10008.json","assets/village-elections/2009-council-mountain/10013.json","assets/village-elections/2009-township-regional/10008.json","assets/village-elections/2009-township-regional/10013.json"].includes(entry.file)?'?v=20261227-2009-nantou-pingtung-glyph8-v1':["assets/village-elections/2008-president-regional/10007.json","assets/village-elections/2008-legislative-regional/10007.json","assets/village-elections/2008-legislative-party/10007.json","assets/village-elections/2008-legislative-plains/10007.json","assets/village-elections/2008-legislative-mountain/10007.json","assets/village-elections/2008-president-regional/10008.json","assets/village-elections/2008-legislative-regional/10008.json","assets/village-elections/2008-legislative-party/10008.json","assets/village-elections/2008-legislative-plains/10008.json","assets/village-elections/2008-legislative-mountain/10008.json","assets/village-elections/2008-president-regional/10009.json","assets/village-elections/2008-legislative-regional/10009.json","assets/village-elections/2008-legislative-party/10009.json","assets/village-elections/2008-legislative-plains/10009.json","assets/village-elections/2008-legislative-mountain/10009.json"].includes(entry.file)?'?v=20261227-2008-central-glyph45-v1':["assets/village-elections/2012-president-regional/10007.json","assets/village-elections/2012-legislative-regional/10007.json","assets/village-elections/2012-legislative-party/10007.json","assets/village-elections/2012-legislative-plains/10007.json","assets/village-elections/2012-legislative-mountain/10007.json","assets/village-elections/2012-president-regional/10008.json","assets/village-elections/2012-legislative-regional/10008.json","assets/village-elections/2012-legislative-party/10008.json","assets/village-elections/2012-legislative-plains/10008.json","assets/village-elections/2012-legislative-mountain/10008.json","assets/village-elections/2012-president-regional/10013.json","assets/village-elections/2012-legislative-regional/10013.json","assets/village-elections/2012-legislative-party/10013.json","assets/village-elections/2012-legislative-plains/10013.json","assets/village-elections/2012-legislative-mountain/10013.json","assets/village-elections/2012-president-regional/10020.json","assets/village-elections/2012-legislative-regional/10020.json","assets/village-elections/2012-legislative-party/10020.json","assets/village-elections/2012-legislative-plains/10020.json","assets/village-elections/2012-legislative-mountain/10020.json"].includes(entry.file)?'?v=20261227-2012-south-central-glyph25-v1':["assets/village-elections/2009-mayor-regional/10007.json","assets/village-elections/2009-council-regional/10007.json","assets/village-elections/2009-council-plains/10007.json","assets/village-elections/2009-township-regional/10007.json","assets/village-elections/2009-mayor-regional/10009.json","assets/village-elections/2009-council-regional/10009.json","assets/village-elections/2009-township-regional/10009.json"].includes(entry.file)?'?v=20261227-2009-central-glyph43-v1':["assets/village-elections/2008-president-regional/10001.json","assets/village-elections/2008-legislative-party/10006.json","assets/village-elections/2008-president-regional/10006.json","assets/village-elections/2008-legislative-plains/10011.json","assets/village-elections/2008-legislative-party/10019.json","assets/village-elections/2008-legislative-mountain/10011.json","assets/village-elections/2008-president-regional/10011.json","assets/village-elections/2008-legislative-party/10011.json","assets/village-elections/2008-legislative-plains/10019.json","assets/village-elections/2008-legislative-mountain/10006.json","assets/village-elections/2008-legislative-regional/10006.json","assets/village-elections/2008-legislative-regional/10011.json","assets/village-elections/2008-legislative-regional/10019.json","assets/village-elections/2008-legislative-plains/10006.json","assets/village-elections/2008-president-regional/10019.json","assets/village-elections/2008-legislative-party/10001.json","assets/village-elections/2008-legislative-regional/10001.json","assets/village-elections/2008-legislative-mountain/10019.json","assets/village-elections/2008-legislative-mountain/10001.json","assets/village-elections/2008-legislative-plains/10001.json"].includes(entry.file)?'?v=20261227-2008-metro-glyph60-v1':["assets/village-elections/2012-president-regional/10009.json","assets/village-elections/2012-legislative-regional/10009.json","assets/village-elections/2012-legislative-party/10009.json","assets/village-elections/2012-legislative-plains/10009.json","assets/village-elections/2012-legislative-mountain/10009.json"].includes(entry.file)?'?v=20261227-2012-yunlin-glyph25-v1':["assets/village-elections/2024-president-regional/09007.json","assets/village-elections/2024-president-regional/09020.json","assets/village-elections/2024-president-regional/10002.json","assets/village-elections/2024-president-regional/10004.json","assets/village-elections/2024-president-regional/10005.json","assets/village-elections/2024-president-regional/10007.json","assets/village-elections/2024-president-regional/10009.json","assets/village-elections/2024-president-regional/10010.json","assets/village-elections/2024-president-regional/10013.json","assets/village-elections/2024-president-regional/10014.json","assets/village-elections/2024-president-regional/10015.json","assets/village-elections/2024-president-regional/10016.json","assets/village-elections/2024-president-regional/10018.json","assets/village-elections/2024-president-regional/10020.json","assets/village-elections/2024-president-regional/63000.json","assets/village-elections/2024-president-regional/64000.json","assets/village-elections/2024-president-regional/65000.json","assets/village-elections/2024-president-regional/66000.json","assets/village-elections/2024-president-regional/67000.json","assets/village-elections/2024-president-regional/68000.json"].includes(entry.file)?'?v=20261227-president2024-countyrefs60-v1':["assets/village-elections/2012-legislative-mountain/10016.json","assets/village-elections/2012-legislative-mountain/65000.json","assets/village-elections/2012-legislative-mountain/66000.json","assets/village-elections/2012-legislative-mountain/67000.json","assets/village-elections/2012-legislative-party/10016.json","assets/village-elections/2012-legislative-party/65000.json","assets/village-elections/2012-legislative-party/66000.json","assets/village-elections/2012-legislative-party/67000.json","assets/village-elections/2012-legislative-plains/10016.json","assets/village-elections/2012-legislative-plains/65000.json","assets/village-elections/2012-legislative-plains/66000.json","assets/village-elections/2012-legislative-plains/67000.json","assets/village-elections/2012-legislative-regional/10016.json","assets/village-elections/2012-legislative-regional/65000.json","assets/village-elections/2012-legislative-regional/66000.json","assets/village-elections/2012-legislative-regional/67000.json","assets/village-elections/2012-president-regional/10016.json","assets/village-elections/2012-president-regional/65000.json","assets/village-elections/2012-president-regional/66000.json","assets/village-elections/2012-president-regional/67000.json"].includes(entry.file)?'?v=20261227-2012-four-county-old-glyph65-v1':entry.file==='assets/village-elections/2024-president-regional/10017.json'?'?v=20261226-keelung2024-president-source-v1':["assets/village-elections/2020-legislative-mountain/63000.json","assets/village-elections/2020-legislative-mountain/65000.json","assets/village-elections/2020-legislative-party/63000.json","assets/village-elections/2020-legislative-party/65000.json","assets/village-elections/2020-legislative-plains/63000.json","assets/village-elections/2020-legislative-plains/65000.json","assets/village-elections/2020-legislative-regional/63000.json","assets/village-elections/2020-legislative-regional/65000.json"].includes(entry.file)?'?v=20261226-taipei-newtaipei2020-stable5-v1':["assets/village-elections/2020-legislative-regional/10008.json","assets/village-elections/2020-legislative-party/10008.json","assets/village-elections/2020-legislative-plains/10008.json","assets/village-elections/2020-legislative-mountain/10008.json"].includes(entry.file)?'?v=20261226-nantou2020-stable18-v1':["assets/village-elections/2012-president-regional/64000.json","assets/village-elections/2012-legislative-regional/64000.json","assets/village-elections/2012-legislative-party/64000.json","assets/village-elections/2012-legislative-plains/64000.json","assets/village-elections/2012-legislative-mountain/64000.json"].includes(entry.file)?'?v=20261226-namasia2012-town-code-v1':["assets/village-elections/2018-mayor-regional/10016.json","assets/village-elections/2018-council-regional/10016.json","assets/village-elections/2018-township-regional/10016.json"].includes(entry.file)?'?v=20261226-penghu2018-xiyu9-v1':["assets/village-elections/2020-legislative-regional/10005.json","assets/village-elections/2020-legislative-party/10005.json","assets/village-elections/2020-legislative-plains/10005.json","assets/village-elections/2020-legislative-mountain/10005.json","assets/village-elections/2020-legislative-regional/10014.json","assets/village-elections/2020-legislative-party/10014.json","assets/village-elections/2020-legislative-plains/10014.json","assets/village-elections/2020-legislative-mountain/10014.json"].includes(entry.file)?'?v=20261226-miaoli-taidong2020-stable14-v1':["assets/village-elections/2018-mayor-regional/68000.json","assets/village-elections/2018-council-regional/68000.json","assets/village-elections/2018-council-plains/68000.json","assets/village-elections/2018-council-mountain/68000.json"].includes(entry.file)?'?v=20261226-taoyuan2018-unlisted44-v1':["assets/village-elections/2018-mayor-regional/64000.json","assets/village-elections/2018-council-regional/64000.json","assets/village-elections/2018-council-plains/64000.json","assets/village-elections/2018-council-mountain/64000.json"].includes(entry.file)?'?v=20261226-kaohsiung2018-unlisted150-v1':["assets/village-elections/2008-president-regional/10014.json","assets/village-elections/2008-president-regional/10009.json","assets/village-elections/2008-legislative-regional/10009.json","assets/village-elections/2008-legislative-party/10009.json","assets/village-elections/2008-legislative-plains/10009.json","assets/village-elections/2008-legislative-mountain/10009.json"].includes(entry.file)?'?v=20261226-taidong-taixi2008-glyph-v1':["assets/village-elections/2008-legislative-regional/10007.json","assets/village-elections/2008-legislative-party/10007.json","assets/village-elections/2008-legislative-plains/10007.json","assets/village-elections/2008-legislative-mountain/10007.json"].includes(entry.file)?'?v=20261226-fuxing2008-scope22-v1':['assets/village-elections/1994-township-regional/10014.json','assets/village-elections/1994-council-mountain/10014.json'].includes(entry.file)?'?v=20261226-lanyu1994-township-map-v1':["assets/village-elections/2008-president-regional/10004.json","assets/village-elections/2008-legislative-regional/10004.json","assets/village-elections/2008-legislative-party/10004.json","assets/village-elections/2008-legislative-plains/10004.json","assets/village-elections/2008-legislative-mountain/10004.json"].includes(entry.file)?'?v=20261226-hsinchu2008-stable22-v1':"assets/village-elections/1991-national-assembly-regional/09007.json"===entry.file?'?v=20261226-matsu1991-topology3-v1':["assets/village-elections/2009-mayor-regional/10020.json","assets/village-elections/2009-council-regional/10020.json"].includes(entry.file)?'?v=20261226-chiayi2009-old106-v1':["assets/village-elections/2008-president-regional/10020.json","assets/village-elections/2008-legislative-regional/10020.json","assets/village-elections/2008-legislative-party/10020.json"].includes(entry.file)?'?v=20261226-chiayi2008-old106-v1':["assets/village-elections/2008-president-regional/10012.json","assets/village-elections/2008-legislative-regional/10012.json","assets/village-elections/2008-legislative-party/10012.json","assets/village-elections/2008-legislative-plains/10012.json","assets/village-elections/2008-legislative-mountain/10012.json","assets/village-elections/2008-president-regional/64000.json","assets/village-elections/2008-legislative-regional/64000.json","assets/village-elections/2008-legislative-party/64000.json","assets/village-elections/2008-legislative-plains/64000.json","assets/village-elections/2008-legislative-mountain/64000.json"].includes(entry.file)?'?v=20261226-kaohsiung2008-office164-v1':["assets/village-elections/2008-president-regional/10021.json","assets/village-elections/2008-legislative-regional/10021.json","assets/village-elections/2008-legislative-party/10021.json","assets/village-elections/2008-legislative-plains/10021.json","assets/village-elections/2008-legislative-mountain/10021.json","assets/village-elections/2008-president-regional/10012.json","assets/village-elections/2008-legislative-regional/10012.json","assets/village-elections/2008-legislative-party/10012.json","assets/village-elections/2008-legislative-plains/10012.json","assets/village-elections/2008-legislative-mountain/10012.json","assets/village-elections/2008-president-regional/10001.json","assets/village-elections/2008-legislative-regional/10001.json","assets/village-elections/2008-legislative-party/10001.json","assets/village-elections/2008-legislative-plains/10001.json","assets/village-elections/2008-legislative-mountain/10001.json","assets/village-elections/2008-president-regional/64000.json","assets/village-elections/2008-legislative-regional/64000.json","assets/village-elections/2008-legislative-party/64000.json","assets/village-elections/2008-legislative-plains/64000.json","assets/village-elections/2008-legislative-mountain/64000.json"].includes(entry.file)?'?v=20261226-metro2008-stable226-v1':["assets/village-elections/2008-president-regional/10005.json","assets/village-elections/2008-legislative-regional/10005.json","assets/village-elections/2008-legislative-party/10005.json","assets/village-elections/2008-legislative-plains/10005.json","assets/village-elections/2008-legislative-mountain/10005.json","assets/village-elections/2008-president-regional/10007.json","assets/village-elections/2008-legislative-regional/10007.json","assets/village-elections/2008-legislative-party/10007.json","assets/village-elections/2008-legislative-plains/10007.json","assets/village-elections/2008-legislative-mountain/10007.json"].includes(entry.file)?'?v=20261226-miaoli-changhua2008-stable90-v1': /^assets[/]village-elections[/]2026-council-(mountain|plains)[/]/.test(entry.file)?'?v=20261226-council-rows1':entry.file.startsWith('assets/village-elections/2022-township-regional/')?'?v=20261226-town13':/^assets[/]village-elections[/]2024-legislative-(regional|plains|mountain)[/]/.test(entry.file)?'?v=20261226-tv63':entry.file.startsWith('assets/village-elections/2024-legislative-party/')?'?v=20261226-party-check1':["assets/village-elections/2008-president-regional/10003.json","assets/village-elections/2008-legislative-regional/10003.json","assets/village-elections/2008-legislative-party/10003.json","assets/village-elections/2008-legislative-plains/10003.json","assets/village-elections/2008-legislative-mountain/10003.json"].includes(entry.file)?'?v=20261226-taoyuan2008-stable307-v1':["assets/village-elections/2012-president-regional/10005.json","assets/village-elections/2012-legislative-regional/10005.json","assets/village-elections/2012-legislative-party/10005.json","assets/village-elections/2012-legislative-plains/10005.json","assets/village-elections/2012-legislative-mountain/10005.json","assets/village-elections/2012-president-regional/10007.json","assets/village-elections/2012-legislative-regional/10007.json","assets/village-elections/2012-legislative-party/10007.json","assets/village-elections/2012-legislative-plains/10007.json","assets/village-elections/2012-legislative-mountain/10007.json"].includes(entry.file)?'?v=20261225-miaoli-changhua2012-stable69-v1':["assets/village-elections/2012-president-regional/10003.json","assets/village-elections/2012-legislative-regional/10003.json","assets/village-elections/2012-legislative-party/10003.json","assets/village-elections/2012-legislative-plains/10003.json","assets/village-elections/2012-legislative-mountain/10003.json"].includes(entry.file)?'?v=20261225-taoyuan2012-stable157-v1':["assets/village-elections/2010-mayor-regional/64000.json","assets/village-elections/2010-council-regional/64000.json","assets/village-elections/2010-council-plains/64000.json","assets/village-elections/2010-council-mountain/64000.json","assets/village-elections/2010-mayor-regional/65000.json","assets/village-elections/2010-council-regional/65000.json","assets/village-elections/2010-council-plains/65000.json","assets/village-elections/2010-council-mountain/65000.json","assets/village-elections/2010-mayor-regional/66000.json","assets/village-elections/2010-council-regional/66000.json","assets/village-elections/2010-council-plains/66000.json","assets/village-elections/2010-council-mountain/66000.json","assets/village-elections/2010-mayor-regional/67000.json","assets/village-elections/2010-council-regional/67000.json","assets/village-elections/2010-council-plains/67000.json","assets/village-elections/2010-council-mountain/67000.json"].includes(entry.file)?'?v=20261225-metro2010-glyph18-v1':['assets/village-elections/2026-council-plains/64000.json'].includes(entry.file)?'?v=20261225-kaohsiung2026-plains112-v1':['assets/village-elections/2026-council-mountain/64000.json'].includes(entry.file)?'?v=20261225-kaohsiung2026-mountain161-v1-20261228-kh862-tongde-v1':['assets/village-elections/2026-council-mountain/68000.json'].includes(entry.file)?'?v=20261225-taoyuan2026-mountain137-v1':['assets/village-elections/2026-council-plains/68000.json'].includes(entry.file)?'?v=20261225-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1':['assets/village-elections/2026-council-mountain/67000.json'].includes(entry.file)?'?v=20261225-tainan2026-eight-v1':['assets/village-elections/2026-council-plains/10002.json','assets/village-elections/2026-council-mountain/10002.json'].includes(entry.file)?'?v=20261225-yilan2026-141-v1':['assets/village-elections/2026-council-plains/10004.json','assets/village-elections/2026-council-mountain/10004.json'].includes(entry.file)?'?v=20261225-hsinchu2026-six-v1':['assets/village-elections/1998-council-regional/09007.json','assets/village-elections/1998-township-regional/09007.json'].includes(entry.file)?'?v=20261225-matsu1998-group-v1':["assets/village-elections/2009-mayor-regional/10003.json","assets/village-elections/2009-council-regional/10003.json","assets/village-elections/2009-township-regional/10003.json","assets/village-elections/2009-council-plains/10003.json","assets/village-elections/2009-council-mountain/10003.json"].includes(entry.file)?'?v=20261224-taoyuan2009-longtan-v1':["assets/village-elections/2009-council-mountain/10003.json","assets/village-elections/2009-council-plains/10003.json","assets/village-elections/2009-council-regional/10003.json","assets/village-elections/2009-mayor-regional/10003.json","assets/village-elections/2009-township-regional/10003.json"].includes(entry.file)?'?v=20261224-taoyuan2009-rural-v1':["assets/village-elections/2009-council-mountain/10005.json","assets/village-elections/2009-council-plains/10005.json","assets/village-elections/2009-council-regional/10005.json","assets/village-elections/2009-mayor-regional/10005.json","assets/village-elections/2009-township-regional/10005.json"].includes(entry.file)?'?v=20261224-miaoli2009-toufen-v1':["assets/village-elections/2009-council-plains/10007.json","assets/village-elections/2009-council-regional/10007.json","assets/village-elections/2009-mayor-regional/10007.json","assets/village-elections/2009-township-regional/10007.json"].includes(entry.file)?'?v=20261224-changhua2009-yuanlin-v1':["assets/village-elections/2009-council-regional/10016.json","assets/village-elections/2009-mayor-regional/10016.json","assets/village-elections/2009-township-regional/10016.json"].includes(entry.file)?'?v=20261224-penghu2009-magong-huxi-v1':["assets/village-elections/2009-council-mountain/10005.json","assets/village-elections/2009-council-plains/10005.json","assets/village-elections/2009-council-regional/10005.json","assets/village-elections/2009-mayor-regional/10005.json","assets/village-elections/2009-township-regional/10005.json"].includes(entry.file)?'?v=20261224-miaoli2009-zhunan-v1':['assets/village-elections/2009-council-mountain/10003.json','assets/village-elections/2009-council-plains/10003.json','assets/village-elections/2009-council-regional/10003.json','assets/village-elections/2009-mayor-regional/10003.json','assets/village-elections/2009-township-regional/10003.json','assets/village-elections/2005-council-mountain/10004.json','assets/village-elections/2005-council-mountain/10006.json','assets/village-elections/2005-council-mountain/10012.json','assets/village-elections/2005-council-mountain/10014.json','assets/village-elections/2005-council-plains/10004.json','assets/village-elections/2005-council-plains/10005.json','assets/village-elections/2005-council-plains/10006.json','assets/village-elections/2005-council-plains/10012.json','assets/village-elections/2005-council-plains/10014.json','assets/village-elections/2006-mayor-regional/64000.json','assets/village-elections/2006-council-regional/64000.json','assets/village-elections/2004-president-regional/10001.json','assets/village-elections/2004-president-regional/10004.json','assets/village-elections/2004-president-regional/10005.json','assets/village-elections/2004-president-regional/10008.json','assets/village-elections/2004-president-regional/10010.json','assets/village-elections/2004-president-regional/10011.json','assets/village-elections/2004-president-regional/10012.json','assets/village-elections/2004-president-regional/10013.json','assets/village-elections/2004-president-regional/10014.json','assets/village-elections/2004-president-regional/10015.json','assets/village-elections/2004-president-regional/10019.json'].includes(entry.file)?'?v=20261224-taoyuan2009-yangmei-v1':penghuShiliRevisionFiles.has(entry.file)?'?v=20261224-penghu-shili-v1':["assets/village-elections/2026-council-mountain/10010.json","assets/village-elections/2026-council-plains/10018.json","assets/village-elections/2026-council-mountain/10018.json","assets/village-elections/2026-council-mountain/10015.json","assets/village-elections/2026-council-plains/10008.json","assets/village-elections/2026-council-mountain/10008.json","assets/village-elections/2026-council-plains/10005.json","assets/village-elections/2026-council-mountain/10005.json","assets/village-elections/2026-council-plains/10007.json","assets/village-elections/2026-council-mountain/10007.json","assets/village-elections/2026-council-plains/10017.json","assets/village-elections/2026-council-mountain/10017.json","assets/village-elections/2026-council-plains/66000.json","assets/village-elections/2026-council-mountain/66000.json","assets/village-elections/2026-council-plains/10002.json","assets/village-elections/2026-council-plains/10004.json","assets/village-elections/2026-council-plains/63000.json","assets/village-elections/2026-council-plains/64000.json","assets/village-elections/2026-council-plains/67000.json","assets/village-elections/2026-council-plains/68000.json","assets/village-elections/2026-council-mountain/10002.json","assets/village-elections/2026-council-mountain/10004.json","assets/village-elections/2026-council-mountain/63000.json","assets/village-elections/2026-council-mountain/64000.json","assets/village-elections/2026-council-mountain/67000.json","assets/village-elections/2026-council-mountain/68000.json"].includes(entry.file)?'?v=20261224-verified-indigenous-v8':historicReferenceRevisionFiles.has(entry.file)?'?v=20261223-1993-mayor-v2':/^assets\/village-elections\/(?:1997-mayor-regional|2001-mayor-regional|2001-legislative-(?:plains|mountain)|2004-president-regional|2002-council-(?:regional|plains)|2005-township-regional|2016-legislative-(?:plains|mountain))\//.test(entry.file)?'?v=20261223-1993-mayor-v2':/^assets\/village-elections\/(2009-(?:mayor|council|township)-(?:regional|plains|mountain)\/|2010-(?:mayor|council)-(?:regional|plains|mountain)\/|(?:1996|2000)-president-regional\/|2005-national-assembly-party\/|(?:1997|2001)-mayor-regional\/|2005-mayor-regional\/|2004-legislative-(?:regional|plains|mountain)\/|2008-(?:president|legislative)-(?:regional|party|plains|mountain)\/|2012-(?:president|legislative)-(?:regional|party|plains|mountain)\/|2018-|2014-(?:mayor|township|council)-(?:regional|plains|mountain)\/)/.test(entry.file)?'?v=20261222-rebuild1':'');const x=await json(entry.file+revision+(/^assets\/village-elections\/2008-(?:president-regional|legislative-(?:regional|party|plains|mountain))\/10007\.json$/.test(entry.file)?'-yuanlin2008-dafeng-v1':'')+(/^assets\/village-elections\/2009-(?:mayor-regional|council-(?:regional|plains)|township-regional)\/10007\.json$/.test(entry.file)?'-yuanlin2009-dafeng-v1':'')+(/^assets\/village-elections\/2012-(?:president-regional|legislative-(?:regional|party|plains|mountain))\/10005\.json$/.test(entry.file)?'-miaoli2012-toufen-three-v1':'')),errors=C.validate(x);if(errors.length)throw Error(errors.join('；'));shardCache.set(entry.file,x);while(shardCache.size>6)shardCache.delete(shardCache.keys().next().value);return x}
async function geometry(files){const out=[];for(const path of files){if(!geometryCache.has(path)){const repair=root.VillageGeometryRepair;
 const [rows,pack]=await Promise.all([json(path+(path==='assets/village-history/2011-01-01/10012-2005-township-gangshan29-reference.json'?'?v=20261231-kaohsiung2005-township71-v1':path==='assets/village-history/2011-01-01/10005-2012-toufen-three-reference.json'?'?v=20261229-miaoli2012-toufen-three-v1':path==='assets/village-history/2011-01-01/10007-2008-yuanlin-dafeng-reference.json'?'?v=20261229-yuanlin2008-dafeng-v1':path==='assets/village-history/2011-01-01/10007-2012-yuanlin-dafeng-reference.json'?'?v=20261229-yuanlin-dafeng-v1':["assets/village-history/2011-01-01/10001-2004-legislative-glyph8-reference.json","assets/village-history/2011-01-01/10001-2005-mayor-glyph8-reference.json"].includes(path)?'?v=20261228-2004-2005-regional-mayor-glyph8-v1':["assets/village-history/2011-01-01/10001-1996-1998-metro-glyph-reference.json","assets/village-history/2011-01-01/10011-1996-1998-metro-glyph-reference.json"].includes(path)?'?v=20261227-1996-1998-metro-glyph10-v1':["assets/village-history/2011-01-01/10001-1995-glyph-reference.json"].includes(path)?'?v=20261227-1995-2000-historical-glyph24-v1':["assets/village-history/2011-01-01/10007-1996-1998-glyph-reference-1.json"].includes(path)?'?v=20261227-1996-1998-central-glyph14-v1':["assets/village-history/2011-01-01/10007-2001-2002-glyph-reference-2.json"].includes(path)?'?v=20261227-2001-2002-central-glyph26-v1':["assets/village-history/2011-01-01/10009-2004-2005-glyph-reference-2.json","assets/village-history/2011-01-01/10009-2004-2005-glyph-reference-3.json","assets/village-history/2011-01-01/10009-2004-2005-glyph-reference-4.json"].includes(path)?'?v=20261227-2004-2005-central-glyph46-v1':["assets/village-history/2011-01-01/10007-2008-central-glyph-reference.json","assets/village-history/2011-01-01/10008-2008-central-glyph-reference.json","assets/village-history/2011-01-01/10009-2008-central-glyph-reference.json"].includes(path)?'?v=20261227-2008-central-glyph45-v1':["assets/village-history/2011-01-01/10007-2012-southern-central-glyph-reference.json","assets/village-history/2011-01-01/10008-2012-southern-central-glyph-reference.json","assets/village-history/2011-01-01/10013-2012-southern-central-glyph-reference.json","assets/village-history/2011-01-01/10020-2012-southern-central-glyph-reference.json"].includes(path)?'?v=20261227-2012-south-central-glyph25-v1':["assets/village-history/2011-01-01/10007-2009-verified-glyph-reference.json","assets/village-history/2011-01-01/10009-2009-verified-glyph-reference.json"].includes(path)?'?v=20261227-2009-central-glyph43-v1':["assets/village-history/2011-01-01/10001-2008-verified-old-glyph-reference.json","assets/village-history/2011-01-01/10006-2008-verified-old-glyph-reference.json","assets/village-history/2011-01-01/10011-2008-verified-old-glyph-reference.json","assets/village-history/2011-01-01/10019-2008-verified-old-glyph-reference.json"].includes(path)?'?v=20261227-2008-metro-glyph60-v1':path==='assets/village-history/2011-01-01/10009-2012-verified-yunlin-glyph-reference.json'?'?v=20261227-2012-yunlin-glyph25-v1':["assets/village-history/2011-01-01/10016-2012-verified-old-glyph-reference.json","assets/village-history/2011-01-01/65000-2012-verified-old-glyph-reference.json","assets/village-history/2011-01-01/66000-2012-verified-old-glyph-reference.json","assets/village-history/2011-01-01/67000-2012-verified-old-glyph-reference.json"].includes(path)?'?v=20261227-2012-four-county-old-glyph65-v1':path==='assets/village-history/2011-01-01/64000-2012-namasia-reference.json'?'?v=20261226-namasia2012-town-code-v1':path==='assets/village-history/2018-11-30/10016-xiyu-unlisted-scope-reference.json'?'?v=20261226-penghu2018-xiyu9-v1':path==='assets/village-history/2018-11-30/68000-unlisted-scope-reference.json'?'?v=20261226-taoyuan2018-unlisted44-v1':path==='assets/village-history/2018-11-30/64000-unlisted-scope-reference.json'?'?v=20261226-kaohsiung2018-unlisted150-v1':path==='assets/village-history/2011-01-01/10009-2008-taixi-glyph-one-reference.json'?'?v=20261226-taidong-taixi2008-glyph-v1':path==='assets/village-history/2011-01-01/09007-1991-three-original-groups-reference.json'?'?v=20261226-matsu1991-topology3-v1':path==='assets/village-history/2011-01-01/10014-1994-lanyu-township-reference.json'?'?v=20261226-lanyu1994-township-map-v1':path==='assets/village-history/2011-01-01/10004-2008-stable-roster-reference.json'?'?v=20261226-hsinchu2008-stable22-v1':["assets/village-history/2011-01-01/10012-2008-office-split-reference.json","assets/village-history/2011-01-01/64000-2008-office-split-reference.json"].includes(path)?'?v=20261226-kaohsiung2008-office164-v1':["assets/village-history/2011-01-01/10001-2008-stable-roster-reference.json","assets/village-history/2011-01-01/10012-2008-stable-roster-reference.json","assets/village-history/2011-01-01/10021-2008-stable-roster-reference.json","assets/village-history/2011-01-01/64000-2008-stable-roster-reference.json"].includes(path)?'?v=20261226-metro2008-stable226-v1':["assets/village-history/2011-01-01/10005-2008-stable-roster-reference.json","assets/village-history/2011-01-01/10007-2008-stable-roster-reference.json"].includes(path)?'?v=20261226-miaoli-changhua2008-stable90-v1':['assets/village-history/2011-01-01/10005-2005-council-stable-roster-reference.json','assets/village-history/2011-01-01/10007-2005-council-stable-roster-reference.json'].includes(path)?'?v=20261228-mc2005-council61-v1':path==='assets/village-history/2011-01-01/10010-2009-verified-glyph4-reference.json'?'?v=20261229-chiayi2009-county-glyph4-v1':path==='assets/village-history/2011-01-01/10004-2005-council-stable-roster-reference.json'?'?v=20261228-hsinchu2005-council22-v1':path==='assets/village-history/2011-01-01/10003-2005-council-stable195-reference.json'?'?v=20261228-taoyuan2005-council195-v1':path==='assets/village-history/2011-01-01/10003-2008-stable-roster-reference.json'?'?v=20261226-taoyuan2008-stable307-v1':["assets/village-history/2011-01-01/10005-2012-stable-reference.json","assets/village-history/2011-01-01/10007-2012-stable-reference.json"].includes(path)?'?v=20261225-miaoli-changhua2012-stable69-v1':path==='assets/village-history/2011-01-01/10003-2012-stable-roster-reference.json'?'?v=20261225-taoyuan2012-stable157-v1':["assets/village-history/2011-01-01/64000-mayor-reference.json","assets/village-history/2011-01-01/65000-mayor-reference.json","assets/village-history/2011-01-01/66000-mayor-reference.json","assets/village-history/2011-01-01/67000-mayor-reference.json"].includes(path)?'?v=20261225-metro2010-glyph18-v1':path==='assets/village-history/2015-10-01/64000-2016-indigenous-whole-groups.json'?'?v=20261225-kaohsiung2016-union-v1':'?v=20261212-historical1')),repair?.eligible(path)?repair.load(json):null]);
 if(!Array.isArray(rows)||!rows.length)throw Error('地图分片无效：'+path);
 const patched=pack?repair.apply(path,rows,pack):null;geometryCache.set(path,patched||rows);
 while(geometryCache.size>5)geometryCache.delete(geometryCache.keys().next().value)}out.push(...geometryCache.get(path))}return out}
// Optional historical overlays use the registered election-date reference
// geometry. Current geometry is allowed only for the contemporaneous 2026
// reference, explicitly identified as a reference and never as an exact line.
async function boundaryOverlay({office,year,ballot,county='',town=''}){
 const m=await getManifest(),datasets=m.datasets.filter(d=>d.office===office&&d.year===Number(year));
 const preferred=[...datasets].sort((a,b)=>Number(b.ballot===ballot)-Number(a.ballot===ballot));
 const entries=new Map();for(const d of preferred)for(const entry of d.counties)if((!county||entry.name===county)&&!entries.has(entry.code))entries.set(entry.code,entry);
 if(!entries.size)return {features:[],status:'unavailable',notes:[]};
 const registry=await json('assets/village-geography.json?v=20261224-penghu-shili-v1-matsu1992-rounded2018-v1-metro2010-glyph18-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-2012-four-county-old-glyph65-v1-2012-yunlin-glyph25-v1-2008-metro-glyph60-v1-2009-central-glyph43-v1-2012-south-central-glyph25-v1-2008-central-glyph45-v1-2008-pingtung-wayao5-v1-2009-nantou-pingtung-glyph8-v1-2004-2005-central-glyph46-v1-2001-2002-central-glyph26-v1-1996-1998-central-glyph14-v1-1996-1998-local-glyph24-v1-1996-1998-metro-glyph10-v1-1995-2000-historical-glyph24-v1-1994-provincial-glyph22-v1-1992-taipei-glyph2-v1-1993-mayor-glyph11-v1-1995-2005-pingtung-wayao6-v1-1992-2002-pingtung-wayao9-v1-1993-pingtung-wayao1-v1-2004-pingtung-indigenous-wayao2-v1-2004-2005-west-north-glyph12-v1-2004-2005-regional-mayor-glyph8-v1-2005-assembly-party-glyph5-v1-2005-taipei-council-glyph3-v1-2005-central-council-glyph4-v1-taoyuan2005-council195-v1-mc2005-council61-v1-hsinchu2005-council22-v1-chiayi2009-county-glyph4-v1-chiayi2012-county-glyph4-v1-chiayi2008-county-glyph4-v1-chiayi0405-county-glyph4-v1-yuanlin-dafeng-v1-yuanlin2008-dafeng-v1-yuanlin2009-dafeng-v1-miaoli2012-toufen-three-v1'),features=[],notes=new Set(),missing=[];
 for(const entry of entries.values()){
  try{
   const source=await shard(entry),plan=C.shardGeometrySelection(registry,source);
   if(plan.attribution&&ballot&&ballot!=='all'&&source.ballot!==ballot){missing.push(entry.name);continue}
   const contemporary=Number(year)===2026&&plan.status==='current_reference'&&plan.date&&plan.date<=source.electionDate&&(Date.parse(source.electionDate)-Date.parse(plan.date))/86400000<=31;
   if(plan.status!=='historical_reference'&&!contemporary||!plan.files.length){missing.push(entry.name);continue}
   const rows=C.usableVillageFeatures(source,await geometry(plan.files)).filter(f=>!f.wholeGroupOnly&&f.county===entry.name&&(!town||f.town===town));
   if(!rows.length){missing.push(entry.name);continue}
   features.push(...rows);notes.add(C.geometryLabel(plan));if(plan.attribution)notes.add(plan.attribution);
  }catch(e){missing.push(entry.name)}
 }
 return {features,status:features.length?(missing.length||!county&&entries.size<22?'partial':'ready'):'unavailable',notes:[...notes],missing};
}
// Presentation-only correction: same CEC/RIS exact 2014 village scope, not a
// rewrite of the raw ballot name or of the historical-reference boundary.
const taoyuan2014KanglangDisplayIds=Object.freeze({'mayor-regional':'68:000:00:110:0020','council-regional':'68:000:11:110:0020','council-plains':'68:000:13:110:0020','council-mountain':'68:000:14:110:0020'});
const taoyuan2014KanglangDisplayNote='投票日户政名槺榔村；2014-12-25 村改里';
function presentationUnit(s,u){
 const key=s?.office+'-'+s?.ballot,id=taoyuan2014KanglangDisplayIds[key];
 if(!id||s.year!==2014||s.nature!=='regular'||s.electionDate!=='2014-11-29'||s.countyCode!=='68000'||s.county!=='桃园市'||s.historicalReferenceScope?.version!==(key==='mayor-regional'?'atlas-10309-six-metro-mayor-corroborated':'atlas-10309-metro-council-corroborated')||u?.id!==id||u.countyCode!=='68000'||u.townCode!=='68000110'||u.townOfficial!=='新屋區'||u.unitType!=='village'||u.sourceCode!=='680001100020'||u.originalReportingCode!=='0020'||u.nameOfficial!=='槊榔里'||u.name!=='槊榔里')return u;
 return {...u,name:'槺榔里',villageDisplayNote:taoyuan2014KanglangDisplayNote};
}
function spectrumUnits(s){return C.reportingUnits(s).map(u=>displayUnit(s,u))}
function displayUnit(s,u){
 // Hsinchu 2026 legacy intake kept internal town keys while later verified rows use official directory codes. Normalize presentation only, not original stored unit identity.
 if(s.year===2026&&s.office==='council'&&s.countyCode==='10004'&&['plains','mountain'].includes(s.ballot)&&s.coverageScope==='hc811_'+s.ballot+'_verified_partial_villages'&&/^source:2026-mayor:10004:/.test(u.townCode)&&/^\d{3}$/.test(u.cecTownId))return {...u,townCode:'10004'+u.cecTownId};
 return presentationUnit(s,u);
}
let comparisonCache;
function comparisonData(){
 if(pending||error||!loaded||!$('villageMap'))return null;
 const key=JSON.stringify(route());
 if(comparisonCache?.data===loaded&&comparisonCache.key===key)return comparisonCache.value;
 const rows=[];
 function append(label){
  for(const u of filtered()){
   const group=u.unitType==='combined'||loaded.combined.has(u.id)?'（合并统计）':u.unitType==='village'?'':'（归属待核）';
   for(const [id,votes] of u.votes){
    const c=loaded.candidates.get(id);
    rows.push({county:u.county,district:u.districtCode,town:u.town+' · '+u.name+group,number:c.number,name:c.name,party:c.party,electorateLabel:label,votes,share:u.statistics.valid_votes>0?votes/u.statistics.valid_votes*100:null});
   }
  }
 }
 if(allData){
  for(const p of allData)if(p.data)withPanel(combinedPanel(p,host),()=>append(p.label));
 }else append(officeLabel(loaded.d));
 const unit=loaded.units.find(u=>u.id===state.unit),town=unit?.town||loaded.units.find(u=>u.townCode===state.town)?.town;
 const value={rows,scope:[context.county||'已收录地区',town,unit?.name].filter(Boolean).join(' · '),warning:'按当届已收录单元统计，合并票不拆分。参考边界不作为跨届可比依据。'};
 comparisonCache={data:loaded,key,value};
 return value;
}
async function loadDataset(d,run,registry,geometryRunCache){
 const entries=d.counties.filter(c=>!context.county||c.name===context.county);if(!entries.length)return null;const shards=await Promise.all(entries.map(shard));
 const candidates=new Map(shards.flatMap(s=>s.candidates.map(c=>[c.id,c]))),units=shards.flatMap(s=>C.reportingUnits(s).map(u=>displayUnit(s,u))),matches=new Map(),geometryByCounty=new Map(),countyGeometry=new Map();
 // Dates come from the original county shard, not the election-year dropdown.
 // Group identical file lists to avoid repeatedly fetching national reference shards.
 const groups=new Map();for(const s of shards){const plan=C.shardGeometrySelection(registry,s);geometryByCounty.set(s.countyCode,plan);if(plan.status==='boundary_pending')continue;const key=JSON.stringify(plan.files);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s)}
 const combined=new Map(),displayOnly=new Map();
 function unavailable(s,e){
  const p=geometryByCounty.get(s.countyCode);
  geometryByCounty.set(s.countyCode,{...p,status:'read_failure',error:e.message});
 }
 for(const [key,group] of groups){
  if(run!==request)return;
  let features;
  try{
   const files=JSON.parse(key);if(!files.length)throw Error('无地图分片');
   if(!geometryRunCache.has(key))geometryRunCache.set(key,geometry(files));
   features=await geometryRunCache.get(key);
  }catch(e){geometryRunCache.delete(key);for(const s of group)unavailable(s,e);continue}
  // A shared file can contain several counties. Commit each county only
  // after both single and combined joins succeed for that county.
  for(const s of group)try{
   const countyFeatures=C.usableVillageFeatures(s,features).filter(f=>f.county===s.county);
   if(!countyFeatures.length)throw Error('地图县市范围缺失：'+s.county);
   const singles=C.shardReferenceMatches(s,countyFeatures);
   const groupsForCounty=C.shardCombinedReferences(s,countyFeatures);
   const locations=C.displayLocations(s,geometryByCounty.get(s.countyCode),countyFeatures,singles,groupsForCounty,registry);
   for(const [id,f] of locations)displayOnly.set(id,f);
   countyGeometry.set(s.countyCode,countyFeatures.filter(f=>!f.wholeGroupOnly));
   for(const [id,f] of singles)matches.set(id,f);
   for(const [id,f] of groupsForCounty)combined.set(id,f);
  }catch(e){unavailable(s,e)}
 }
 for(const s of shards){
  if(run!==request)return;
  const supplemental=C.supplementalPlan(s);
  if(supplemental&&geometryByCounty.get(s.countyCode)?.status==='boundary_pending'){
   try{
    const url=supplemental.files[0]+'?v=20261224-taoyuan2009-yangmei-v1';
    if(!geometryRunCache.has(url))geometryRunCache.set(url,json(url));
    const refs=C.supplementalMatches(s,await geometryRunCache.get(url));
    if(run!==request)return;
    for(const [id,f] of refs.single)matches.set(id,f);
    for(const [id,f] of refs.combined)combined.set(id,f);
    geometryByCounty.set(s.countyCode,supplemental);
   }catch(e){unavailable(s,e)}
   continue;
  }
  const raster=(s.countyCode==='10020'&&s.year===2008&&s.office==='legislative'&&s.ballot==='party')||s.countyCode==='10020'&&s.ballot==='regional'&&((s.year===2008&&['president','legislative'].includes(s.office))||(s.year===2009&&['mayor','council'].includes(s.office)));
  const archive=s.countyCode==='10019'&&s.ballot==='regional'&&['1992-legislative','1994-governor','1994-provincial-council','1995-legislative','1996-national-assembly','1996-president','1998-council','1998-legislative','2000-president','2001-legislative'].includes(s.year+'-'+s.office);
  if((!raster&&!archive&&(s.year>2005||(s.ballot!=='regional'&&s.office!=='council')||!['10003','10018','10019','10021','09007','10017','10005'].includes(s.countyCode)))||
     geometryByCounty.get(s.countyCode)?.status!=='boundary_pending')continue;
  try{
   const url=archive?'assets/taichung-1996-archive-reference.json?v=20261222-tc85-archive1':raster?'assets/chiayi-pre2010-reference.json?v=20261223-1993-mayor-v2':'assets/reverse-split-references.json?v=20261222-rebuild1';
   if(!geometryRunCache.has(url))geometryRunCache.set(url,json(url));
   const joined=C.reconstructedReferences(s,await geometryRunCache.get(url));
   if(!joined)continue;
   for(const [id,f] of joined.single)matches.set(id,f);
   for(const [id,f] of joined.combined)combined.set(id,f);
   const island=s.countyCode==='09007';
   geometryByCounty.set(s.countyCode,{status:archive?'archived_reference':'reconstructed',date:archive?'1996年典藏版':raster?'2010-02-01之前':island?'2015-10-01':'2011-01-01',
    exactElectionDayBoundary:false,attribution:archive?'台中市政府85年区里界典藏资料（原始坐标转换）；档案属性2008年保存更新，非当届法定线':raster?'国震中心2012年研究报告图2.2（调整前里界）；栅格配准及逐里转绘，非正式测绘边界':island?'内政部村里界图，按乡或岛合计':'主计部门村里代码增删修订表、SEGIS 历史图层（tw-election-atlas 转制）'});
  }catch(e){unavailable(s,e)}
 }
 if(run!==request)return;
 return {d,shards,candidates,units,matches,combined,displayOnly,features:new Map([...displayOnly,...matches,...combined]),registry,geometryByCounty,countyGeometry};
}
async function load(){const run=++request;pending=true;error='';allData=null;ballotPages.clear();draw();try{
 await getManifest();if(run!==request)return;const all=effectiveBallot()==='all',d=dataset();if(all)state.ballot='all';
 if(!d){loaded=null;pending=false;draw();return}
 const registry=await json('assets/village-geography.json?v=20261224-penghu-shili-v1-matsu1992-rounded2018-v1-metro2010-glyph18-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-2012-four-county-old-glyph65-v1-2012-yunlin-glyph25-v1-2008-metro-glyph60-v1-2009-central-glyph43-v1-2012-south-central-glyph25-v1-2008-central-glyph45-v1-2008-pingtung-wayao5-v1-2009-nantou-pingtung-glyph8-v1-2004-2005-central-glyph46-v1-2001-2002-central-glyph26-v1-1996-1998-central-glyph14-v1-1996-1998-local-glyph24-v1-1996-1998-metro-glyph10-v1-1995-2000-historical-glyph24-v1-1994-provincial-glyph22-v1-1992-taipei-glyph2-v1-1993-mayor-glyph11-v1-1995-2005-pingtung-wayao6-v1-1992-2002-pingtung-wayao9-v1-1993-pingtung-wayao1-v1-2004-pingtung-indigenous-wayao2-v1-2004-2005-west-north-glyph12-v1-2004-2005-regional-mayor-glyph8-v1-2005-assembly-party-glyph5-v1-2005-taipei-council-glyph3-v1-2005-central-council-glyph4-v1-taoyuan2005-council195-v1-mc2005-council61-v1-hsinchu2005-council22-v1-chiayi2009-county-glyph4-v1-chiayi2012-county-glyph4-v1-chiayi2008-county-glyph4-v1-chiayi0405-county-glyph4-v1-yuanlin-dafeng-v1-yuanlin2008-dafeng-v1-yuanlin2009-dafeng-v1-miaoli2012-toufen-three-v1'),geometryRunCache=new Map();
 if(run!==request)return;
 if(all){
  const panels=[];for(const [ballot,label] of ballotOptions().slice(1)){if(run!==request)return;const ds=datasetFor(ballot);let data=null,readError='';try{if(ds)data=await loadDataset(ds,run,registry,geometryRunCache)}catch(e){readError=e.message}panels.push({ballot,label,dataset:ds,data,readError})}
  if(run!==request)return;
  allData=panels;const units=allRangeUnits(panels);
  loaded={d,units,candidates:new Map(panels.flatMap(p=>p.data?[...p.data.candidates].map(([id,c])=>[p.ballot+'|'+id,c]):[])),panels};
  state.district='';state.candidate='';if(state.party&&![...loaded.candidates.values()].some(c=>c.party===state.party))state.party='';
  if(state.town&&!units.some(u=>u.townCode===state.town))state.town='';
  const unit=units.find(u=>u.id===state.unit&&(!state.town||state.town===u.townCode));if(unit)state.town=unit.townCode;else state.unit='';
  selected=state.unit||null;pending=false;draw();return;
 }
 const one=await loadDataset(d,run,registry,geometryRunCache);if(run!==request)return;loaded=one;pending=false;if(!loaded){draw();return}
 const {candidates,units}=loaded;
 if(state.candidate&&!candidates.has(state.candidate))state.candidate='';
 if(state.party&&![...candidates.values()].some(c=>c.party===state.party))state.party='';
 if(state.district&&!units.some(u=>u.districtCode===state.district))state.district='';
 const eligible=units.filter(u=>!state.district||u.districtCode===state.district);
 if(state.town&&!eligible.some(u=>u.townCode===state.town))state.town='';
 const unit=eligible.find(u=>u.id===state.unit&&(!state.town||state.town===u.townCode));
 if(unit)state.town=unit.townCode;else state.unit='';
 selected=state.unit||null;draw();
 }catch(e){if(run!==request)return;loaded=null;allData=null;pending=false;error=e.message;draw()}}
function filtered(){return loaded?.units.filter(u=>(!state.town||u.townCode===state.town)&&(!state.unit||u.id===state.unit)&&(!state.district||u.districtCode===state.district)&&(!state.scopeKey||villageScopeKey(u)===state.scopeKey))||[]}
function dateFor(u){return loaded?.shards.find(s=>s.countyCode===u.countyCode)?.electionDate||'待核'}
function boundaryFor(u){
 const changes=C.divisionChanges(loaded.registry,u);
 const notes=changes.map(e=>e.effectiveFrom+' 区划调整，跨年范围不可直接比较');
 if(u.villageDisplayNote===taoyuan2014KanglangDisplayNote)notes.push(u.villageDisplayNote);
 if(u.town==='大园区'&&u.name==='竹围里'&&changes.some(e=>e.id==='taoyuan-2026-03-01-splits-merger'))notes.push('原竹围里并入海口里，新竹围里由大海里分出');
 if(u.scopeReason==='published_station_scope_differs')notes.push('0105 所公告为东安村，本票种开票表列水垵村，范围待核');
 if(u.scopeReason==='single_line_also_in_merged_scope')notes.push('另有合并票，本行不代表完整村里');
 return [boundaryDescription(u),...notes].join(' · ');
}
function boundaryDescription(u){if(loaded?.features.get(u.id)?.locationOnly)return (loaded.displayOnly.get(u.id)?.memberIds?'合并统计，不拆票 · ':'')+'同名参考定位（'+loaded.geometryByCounty.get(u.countyCode).date+'），当届边界未核实';const g=loaded?.geometryByCounty.get(u.countyCode);return g?.status==='read_failure'?C.geometryLabel(g):loaded?.combined.get(u.id)?.reportingLevel==='town'?(u.countyCode==='09007'?'全乡':'全区')+'合计，不拆票（'+C.geometryLabel(g)+'）':loaded?.combined.has(u.id)?'合并统计单元，整组显示、不拆票（'+C.geometryLabel(g)+'）':loaded?.matches.has(u.id)?C.geometryLabel(g):'边界缺失或未匹配（'+C.geometryLabel(g)+'）'}
function boundaryAttribution(){return [...new Set([...loaded.geometryByCounty.values()].map(g=>['historical_reference','reconstructed','archived_reference'].includes(g.status)?g.attribution:null).filter(Boolean))].join('；')}
function boundaryNote(){const labels=[...new Set([...loaded.geometryByCounty.values()].map(C.geometryLabel))],c=loaded.registry.historicalSourceDiscovery?.intervalCaveat,p=loaded.geometryByCounty.get(c?.countyCode),affected=p?.status==='historical_reference'&&p.date<c.date&&loaded.shards.some(s=>s.countyCode===c.countyCode&&s.electionDate>=c.date);return labels.join('；')+'。仅供参考定位，非已核实当届准确边界；不证明跨年同一性。'+(affected?'该历史图资之后有美浓区、那玛夏区部分里界釐整公告，相关范围仍待逐项核实。':'')+(boundaryAttribution()?' 图资：'+boundaryAttribution()+'。':'')}
// Visible map/export status is intentionally a short label; the full evidence is in the data details.
function compactBoundaryLabel(){
 const maps=[...loaded.geometryByCounty.values()],references=maps.filter(g=>g&&!['boundary_pending','read_failure'].includes(g.status));
 if(!references.length)return maps.some(g=>g?.status==='read_failure')?'图资读取失败':'当届边界待核';
 const labels=[...new Set(references.map(g=>{if(!g.displayDate||g.displayDate.length<=24)return C.geometryLabel(g);const version=loaded.registry?.versions?.find(v=>v.version===g.version);return g.status==='historical_reference'&&version?.datePrecision==='month'&&/^\d{4}-\d{2}(?:-\d{2})?$/.test(g.date||'')?'历史参考边界 '+g.date.slice(0,7):'历史参考边界（测绘日期待核）'}))];
 const label=labels.length===1?labels[0]:'多版本参考边界';
 const gaps=[];
 if(maps.some(g=>g?.status==='read_failure'))gaps.push('部分图资读取失败');
 if(maps.some(g=>g?.status==='boundary_pending'))gaps.push('部分边界待核');
 return [label,...gaps,'非投票日法定边界'].join(' · ');
}
function compactTallyLabel(){
 const units=loaded.units||[],basis=u=>String(u.tallyBasis||u.tally_basis||''),initial=u=>basis(u).includes('initial_opening')||!!C.courtVersionScope(u),recount=u=>basis(u)==='certified_recount',labels=[];
 if(units.some(initial))labels.push(units.every(initial)?'初次开票':'含初次开票');
 if(units.some(recount))labels.push(units.every(recount)?'验票后结果':'含验票后结果');
 return labels.join(' · ');
}
function compactAttribution(){
 const source=boundaryAttribution();if(!source)return '';
 const names=[];
 if(source.includes('SEGIS'))names.push('内政部 SEGIS');
 if(source.includes('地政司'))names.push('内政部地政司');
 if(source.includes('国土测绘中心'))names.push('国土测绘中心');
 if(source.includes('运研所'))names.push('运研所');
 if(source.includes('Kaz9487/tw-election-atlas'))names.push('Kaz9487/tw-election-atlas');
 if(source.includes('政府资料开放授权条款'))names.push('政府资料开放授权条款第1版');
 return names.length?'图资：'+names.join(' · '):'';
}
function sourceInfo(u){
 const shard=loaded?.shards.find(s=>s.countyCode===u.countyCode);if(!shard)return null;
 const files=shard.provenance||[];
 const primary=()=>{
 // The Matsu batches have separately pinned original result and allocation evidence.
 // Do not route them through the unrelated Chiayi mapping-source lookup.
 if(shard.countyCode==='09007'&&shard.ballot==='regional'&&u.sourceGrain==='explicit_station_village_mapping'&&u.stationIds?.length===1&&u.stationEvidence?.length===1){
  const entry=u.stationEvidence[0],match=(url,sha)=>files.find(p=>p.url===url&&p.sha256===sha);
  if(shard.office==='legislative'&&shard.year===2001&&shard.electionDate==='2001-12-01'&&shard.coverageScope==='matsu2001_official_station_scope_corrected'&&entry.sourceFile==='https://client.matsu.idv.tw/literature/matsunews/2001_12.pdf#page=1')
   return match('https://db.cec.gov.tw/static/elections/data/tickets/ELC/L0/L1/dbf33acb7a3fdbef8add05a981734a75/T/04_002_00_000_0000.json','b68c2c6f7123c8da3e421781a75465b6814290e3617a9d417eb9b51a192b0284')||null;
  if(shard.year===2002&&['council','township'].includes(shard.office)&&shard.electionDate==='2002-01-26'&&shard.coverageScope==='matsu2002_official_station_scope_corrected'&&entry.sourceFile==='https://client.matsu.idv.tw/literature/matsunews/2002_01.pdf#page=50'){
   const p=match('https://client.matsu.idv.tw/literature/matsunews/2002_01.pdf','a82a70e57101cefe2bbdf8b8293c273d0c1f873166b322a2630d82399270f7d7');return p?{...p,url:p.url+'#page=52'}:null;
  }
  if(shard.year===1993&&shard.office==='mayor'&&shard.electionDate==='1993-11-27'&&shard.coverageScope==='matsu1993_mayor_official_combined_scope'&&entry.sourceFile===files.find(x=>x.id==='cec-bulletin-1993')?.url)return match('https://client.matsu.idv.tw/literature/matsunews/1993_11.pdf#page=55','6a8d71803a10c1cbea6d687f9785360e137200a49aca6790ed18f7699adf6000')||null;
  if(shard.office==='mayor'&&shard.coverageScope==='matsu1997_2001_mayor_station_scope_corrected'){
   const p={1997:['1997-11-29','https://client.matsu.idv.tw/literature/matsunews/1997_11.pdf#page=59','228e0a021f8969a775235e8ad4674ec60a0e6105bb6db8eb4182e3b8ab980cea'],2001:['2001-12-01','https://client.matsu.idv.tw/literature/matsunews/2001_12.pdf#page=1','c3dd00036e1ef19adea90410041c80a604c7311c16a5c36817a617a3deeffd4d']}[shard.year];if(p&&shard.electionDate===p[0]&&entry.sourceFile===p[1]&&match(p[1],p[2]))return shard.year===1997?match(p[1],p[2]):files.find(x=>x.id==='nccu-votes'&&x.sha256==='30ee126eb41bccf6908abb323bfd66be11e6403e8870655b36d6aaa1cafe8689')||null;
  }
  if(shard.year===1996&&['president','national-assembly'].includes(shard.office)&&shard.electionDate==='1996-03-23'&&shard.coverageScope==='matsu1996_official_station_scope_corrected'&&entry.sourceFile==='https://client.matsu.idv.tw/literature/matsunews/1996_03.pdf#page=47')return match(entry.sourceFile,'a8a73eade5715c6b12ebfe2d923f1c83c37cc14e3646ef95eed7db1cb5568a0f')||null;
  if(shard.office==='legislative'&&shard.coverageScope==='matsu1995_1998_official_station_scope_corrected'){
   const p={1995:['1995-12-02','https://client.matsu.idv.tw/literature/matsunews/1995_12.pdf#page=5','13fec2ee9cc967fac1d8e103a92b82d980c0a17004f2ec598a9a66d59d74b27c'],1998:['1998-12-05','https://client.matsu.idv.tw/literature/matsunews/1998_12.pdf#page=11','b6dc039a8be45f89079763b6420d3155768657dd7dfca4e0ced88115676878d7']}[shard.year];
   if(p&&shard.electionDate===p[0]&&entry.sourceFile===p[1])return match(p[1],p[2])||null;
  }
 }

 if((shard.year===2014&&shard.coverageScope==='matsu2008_2014_verified_whole_group_reference')||(shard.year===2009&&shard.coverageScope==='matsu2004_2012_verified_whole_group_reference')||['atlas-10711-final-four-corroborated','atlas-10711-mountain-chief-corroborated','atlas-segis-201101-five-metro-council-corroborated','atlas-segis-201101-2009-county-council-corroborated','atlas-segis-201101-2009-township-corroborated','atlas-segis-201101-2009-county-mayor-corroborated','atlas-segis-201101-five-metro-mayor-corroborated','atlas-10309-six-metro-mayor-corroborated','atlas-10309-fifteen-county-mayor-corroborated','atlas-10309-county-council-corroborated','atlas-10309-metro-council-corroborated','atlas-10309-township-corroborated','atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated','nlsc-2026-mountain-chief-corroborated'].includes(shard.historicalReferenceScope?.version)){
  const direct=files.find(p=>p.delivery==='official_public_direct_village_candidate_votes'&&/^[0-9a-f]{64}$/.test(p.sha256||'')&&p.url?.startsWith('https://db.cec.gov.tw/static/elections/data/tickets/'));
  if(direct)return direct;
  if(shard.office==='mayor'&&shard.countyCode==='09007')return files.find(p=>p.delivery==='public_archive_of_cec_original_files'&&/^[0-9a-f]{64}$/.test(p.sha256||'')&&p.url?.endsWith('/elctks.csv'))||null;
 }
 if(u.sourceId)return files.find(p=>p.id===u.sourceId)||null;
 // The 2022 township D1 source already identifies each village subtotal.
 if(shard.year===2022&&shard.electionDate==='2022-11-26'&&shard.office==='township'&&shard.ballot==='regional'&&
    u.sourceGroup==='D1'&&u.sourceGrain==='explicit_station_village_mapping'){
  return files.find(p=>p.file==='sources/villages/raw/2022/township/D1/elctks.csv.gz'&&
   p.sha256==='8c489ef0d28d2bc03323c373a609cee8bf78982924ded2a7d1abb792504aeaf9'&&
   p.url==='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/2022-111%E5%B9%B4%E5%9C%B0%E6%96%B9%E5%85%AC%E8%81%B7%E4%BA%BA%E5%93%A1%E9%81%B8%E8%88%89/D1/elctks.csv')||null;
 }
 if(u.sourceGrain==='explicit_station_village_mapping')return files.find(p=>p.file?.includes('/chiayi/prof.csv'))||null;
 const byFile=files.find(p=>p.file?.includes('elctks')&&(!u.sourceGroup||p.file.includes('/'+u.sourceGroup+'/')));
 if(byFile)return byFile;
 // These dated 2016 legislative shards preserve the verified official
 // electronic mirror as per-member evidence rather than local archive files.
 if(shard.year===2016&&shard.electionDate==='2016-01-16'&&shard.office==='legislative'&&
    ['regional','plains','mountain'].includes(shard.ballot)&&shard.historicalReferenceScope?.version==='atlas-10412-local-2016'){
  return files.find(p=>p.archiveMember==='elctks.csv'&&p.delivery==='official_electronic_source_mirror_hash_pinned'&&
    /^[0-9a-f]{64}$/.test(p.sha256||'')&&typeof p.url==='string'&&
    p.url.startsWith('https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/')&&
    /elctks_T[123]\.csv$/.test(p.url))||null;
 }
 // A village archive may describe its members without a per-file provenance row.
 return u.sourceGrain==='official_aggregate_village_record'&&!u.sourceGroup
  ?files.find(p=>p.delivery==='official_structured_village_as_published'&&p.members?.some(m=>/\/elctks(?:_T4)?\.csv$/.test(m.path||'')))||null
  :null;
 };
 const direct=primary();if(direct?.url)return direct;
 // Only independently replayed original workbook members may be used as a fallback.
 const workbookPins={"10002":["全國投開票所一覽表/計票/10002宜蘭縣/縣表3-2-10002(宜蘭縣)-115年宜蘭縣縣市議員選舉候選人在各投開票所得票數一覽表.xls","e0c5eb10ffea94abf4a61e4c913e2a02ffa509736f3609cdba823b9f90c67579"],"10004":["全國投開票所一覽表/計票/10004新竹縣/縣表3-2-10004(新竹縣)-115年新竹縣縣市議員選舉候選人在各投開票所得票數一覽表.xls","c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd"],"10007":["全國投開票所一覽表/計票/10007彰化縣/縣表3-2-10007(彰化縣)-115年彰化縣縣市議員選舉候選人在各投開票所得票數一覽表.xls","3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10"],"10008":["全國投開票所一覽表/計票/10008南投縣/縣表3-2-10008(南投縣)-115年南投縣縣市議員選舉候選人在各投開票所得票數一覽表.xls","66c64f1f3f23817866563ca5498c9b271ece84710772276807a82ba5f0fad42f"],"10010":["全國投開票所一覽表/計票/10010嘉義縣/縣表3-2-10010(嘉義縣)-115年嘉義縣縣市議員選舉候選人在各投開票所得票數一覽表.xls","525171f4c6636334051b5067abd8770bae77013e3e5e77b83a74dcb1dfdd7a8a"],"10013":["全國投開票所一覽表/計票/10013屏東縣/縣表3-2-10013(屏東縣)-115年屏東縣縣市議員選舉候選人在各投開票所得票數一覽表.xls","ab966eaa2e3c62c9ce65259a8641361fec6239892b47a4eaa9249a9b4a3dadc0"],"10014":["全國投開票所一覽表/計票/10014臺東縣/縣表3-2-10014(臺東縣)-115年臺東縣縣市議員選舉候選人在各投開票所得票數一覽表.xls","6c13e69e43e10e5134ffd435e9a6ca612c752c8ff1c827fd6b03d07feb23d22c"],"10017":["全國投開票所一覽表/計票/10017基隆市/縣表3-2-10017(基隆市)-115年基隆市縣市議員選舉候選人在各投開票所得票數一覽表.xls","3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03"],"10018":["全國投開票所一覽表/計票/10018新竹市/縣表3-2-10018(新竹市)-115年新竹市縣市議員選舉候選人在各投開票所得票數一覽表.xls","b1d18bbd341657c4cae2a9a7109355b1aa04f8b6b0a1b154f37f6522da0ae248"],"63000":["全國投開票所一覽表/計票/63000臺北市/縣表3-2-63000(臺北市)-115年臺北市縣市議員選舉候選人在各投開票所得票數一覽表.xls","d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612"],"64000":["全國投開票所一覽表/計票/64000高雄市/縣表3-2-64000(高雄市)-115年高雄市縣市議員選舉候選人在各投開票所得票數一覽表.xls","8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350"],"66000":["全國投開票所一覽表/計票/66000臺中市/縣表3-2-66000(臺中市)-115年臺中市縣市議員選舉候選人在各投開票所得票數一覽表.xls","d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f"],"67000":["全國投開票所一覽表/計票/67000臺南市/縣表3-2-67000(臺南市)-115年臺南市縣市議員選舉候選人在各投開票所得票數一覽表.xls","e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047"],"68000":["全國投開票所一覽表/計票/68000桃園市/縣表3-2-68000(桃園市)-115年桃園市縣市議員選舉候選人在各投開票所得票數一覽表.xls","953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54"]};
 const original=shard.units.find(v=>v.id===u.id),member=workbookPins[u.countyCode];
 // Newly admitted #776/#777 units retain the original positive station workbook row locator.
 // A source link is issued only for the exact eight evidence-pinned scopes; excluded original
 // true-zero stations stay archival, and no other scope or fallback is broadened.
 const hcPins={"2026-11-28:council:10004:12:竹東鎮:東華里、中山里":["plains","20270101-hsinchu-776-three-whole-groups","12","council:10004:12","竹東鎮","東華里、中山里","combined",[177,178,179],["0169","0170"],[["0169",[177,178]],["0170",[179]]],[10,5,4,1],[["council:10004:12:002",2],["council:10004:12:001",2]],"reports/research-handoffs/20270101-hsinchu-776-three-whole-groups/proof.json"],"2026-11-28:council:10004:12:竹東鎮:柯湖里、二重里":["plains","20270101-hsinchu-776-three-whole-groups","12","council:10004:12","竹東鎮","柯湖里、二重里","combined",[218,219,220,221,222,223,224,225,226,227,228,229],["0216","0209","0210","0211","0212","0213","0214","0215","0217","0218","0219"],[["0216",[218,219]],["0209",[220]],["0210",[221]],["0211",[222]],["0212",[223]],["0213",[224]],["0214",[225]],["0215",[226]],["0217",[227]],["0218",[228]],["0219",[229]]],[61,27,25,2],[["council:10004:12:002",12],["council:10004:12:001",13]],"reports/research-handoffs/20270101-hsinchu-776-three-whole-groups/proof.json"],"2026-11-28:council:10004:12:芎林鄉:永興村、石潭村":["plains","20270101-hsinchu-776-three-whole-groups","12","council:10004:12","芎林鄉","永興村、石潭村","combined",[422,423,424],["0404","0405"],[["0404",[422,423]],["0405",[424]]],[11,5,4,1],[["council:10004:12:002",1],["council:10004:12:001",3]],"reports/research-handoffs/20270101-hsinchu-776-three-whole-groups/proof.json"],"2026-11-28:council:10004:13:竹北市:東平里":["mountain","20270101-hsinchu-777-five-scope","13","council:10004:13","竹北市","東平里","village",[17,20,21,22,23,24,25,26,27],["0011","0014","0015","0016","0017","0018","0019","0020","0021"],[["0011",[17]],["0014",[20]],["0015",[21]],["0016",[22]],["0017",[23]],["0018",[24]],["0019",[25]],["0020",[26]],["0021",[27]]],[25,14,14,0],[["council:10004:13:001",3],["council:10004:13:004",1],["council:10004:13:003",0],["council:10004:13:002",10],["council:10004:13:005",0]],"reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json"],"2026-11-28:council:10004:13:關西鎮:南山里":["mountain","20270101-hsinchu-777-five-scope","13","council:10004:13","關西鎮","南山里","village",[194],["0266"],[["0266",[194]]],[6,3,3,0],[["council:10004:13:001",0],["council:10004:13:004",0],["council:10004:13:003",2],["council:10004:13:002",0],["council:10004:13:005",1]],"reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json"],"2026-11-28:council:10004:13:關西鎮:西安里":["mountain","20270101-hsinchu-777-five-scope","13","council:10004:13","關西鎮","西安里","village",[191],["0263"],[["0263",[191]]],[17,9,9,0],[["council:10004:13:001",2],["council:10004:13:004",1],["council:10004:13:003",2],["council:10004:13:002",1],["council:10004:13:005",3]],"reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json"],"2026-11-28:council:10004:14:竹東鎮:柯湖里、二重里":["mountain","20270101-hsinchu-777-five-scope","14","council:10004:14","竹東鎮","柯湖里、二重里","combined",[70,71,72,73,75,76,77,78,79,80,81,82],["0216","0209","0210","0212","0213","0214","0215","0217","0218","0219","0220"],[["0216",[70,71]],["0209",[72]],["0210",[73]],["0212",[75]],["0213",[76]],["0214",[77]],["0215",[78]],["0217",[79]],["0218",[80]],["0219",[81]],["0220",[82]]],[89,33,32,1],[["council:10004:14:002",17],["council:10004:14:003",5],["council:10004:14:001",10]],"reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json"],"2026-11-28:council:10004:14:北埔鄉:埔尾村、南埔村":["mountain","20270101-hsinchu-777-five-scope","14","council:10004:14","北埔鄉","埔尾村、南埔村","combined",[115,116,117],["0441","0440"],[["0441",[115,116]],["0440",[117]]],[24,14,13,1],[["council:10004:14:002",3],["council:10004:14:003",8],["council:10004:14:001",2]],"reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json"]};
 const hc=hcPins[u.id];
 if(hc&&shard.countyCode==='10004'&&shard.office==='council'&&shard.nature==='regular'&&shard.year===2026&&shard.electionDate==='2026-11-28'&&
    shard.coverageScope==='hc811_'+hc[0]+'_verified_partial_villages'&&shard.ballot===hc[0]&&member){
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const valid=v=>v&&v.countyCode==='10004'&&v.id===u.id&&v.sourceId===hc[1]&&v.districtCode===hc[2]&&v.contestId===hc[3]&&v.townOfficial===hc[4]&&v.nameOfficial===hc[5]&&v.unitType===hc[6]&&v.sourceGrain==='explicit_station_village_mapping'&&
    same(v.sourceRows,hc[7])&&same(v.stationIds,hc[8])&&same(v.stationEvidence?.map(e=>[e.id,e.workbookRows]),hc[9])&&same(fields.map(f=>v.statistics?.[f]),hc[10])&&same(v.votes,hc[11])&&
    v.stationEvidence?.every(e=>e.sourceFile===hc[12]&&e.originalWorkbookSha256===member[1]&&e.worksheet==='第'+Number(hc[2])+'選舉區');
  if(valid(original)&&valid(u)){
   const locator=original.county+' · 县表3-2 · 第'+Number(original.districtCode)+'选举区 · 第'+hc[7].join('、')+'行';
   return {url:'https://vote.cec.gov.tw/home/assets/all.zip',file:member[0],sha256:member[1],delivery:'verified_council_workbook',locator};
  }
 }
 const xls=shard.councilWorkbook2026,lines=xls?.rows?.[u.id];
 if(shard.office==='council'&&shard.nature==='regular'&&shard.year===2026&&shard.electionDate==='2026-11-28'&&
    ['plains','mountain'].includes(shard.ballot)&&shard.countyCode===u.countyCode&&
    original&&original.districtCode===u.districtCode&&member&&xls?.url==='https://vote.cec.gov.tw/home/assets/all.zip'&&xls.file===member[0]&&xls.sha256===member[1]&&
    Array.isArray(lines)&&lines.length&&lines.every((n,i)=>Number.isInteger(n)&&n>5&&(!i||n>lines[i-1]))){
  const locator=original.county+' · 县表3-2 · 第'+Number(original.districtCode)+'选举区 · 第'+lines.join('、')+'行';
  return {url:xls.url,file:xls.file,sha256:xls.sha256,delivery:'verified_council_workbook',locator};
 }

 return direct;
}
function sourceFor(u){return sourceInfo(u)?.url||''}
function officeLabel(d){if(d.ballot==='all')return d.office==='legislative'?'所有民代':'所有议员';return d.office==='legislative'?({regional:'区域民代',party:'不分区政党票',plains:'平地少数民族民代',mountain:'山地少数民族民代'}[d.ballot]||'立法机构民代'):({president:'台湾地区领导人','national-assembly':d.ballot==='party'?'国大代表（名单票）':'区域国大代表',governor:'台湾省长','provincial-council':'台湾省议员',mayor:'县市长',council:'县市议员（'+({plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'}[d.ballot]||'区域')+'）',township:d.ballot==='mountain'?'山地少数民族区长':'乡镇市区长'}[d.office]||d.office)}
// Cache the effective contest scope once per render, not once per map feature.
let singleRegionalContest=false;
function regionalLegislativeCandidateScope(){return singleRegionalContest}
// Follow the council village map: the two genuinely different leading maps
// are display metrics, not a separate ranking-basis selector.
function villageDualLeadingMetrics(){return loaded.d.office==='council'||loaded.d.office==='legislative'&&loaded.d.ballot!=='party'&&!regionalLegislativeCandidateScope()}
// Only a verified single township chief contest can use non-party candidate colors.
const TOWNSHIP_UNKNOWN_PARTY='政党资料缺失';
const TOWNSHIP_CANDIDATE_COLORS=['#a36b46','#65788b','#8b6985','#677b6d','#b39770','#6c5b4e','#9b7b9c','#527c84','#ad8274','#777180','#827953','#4e6f81'];
function unknownTownshipCandidateScope(office,units,candidates,combined=false){
 if(office!=='township'||combined||!units.length)return null;
 const first=units[0],contest=first.contestId;
 if(!contest||!first.countyCode||!first.townCode||units.some(u=>u.contestId!==contest||u.countyCode!==first.countyCode||u.townCode!==first.townCode))return null;
 const cs=[...(candidates instanceof Map?candidates.values():candidates)].filter(c=>c.contestId===contest).sort((a,b)=>Number(a.number)-Number(b.number)||a.id.localeCompare(b.id));
 const ids=new Set(cs.map(c=>c.id));if(!cs.length||cs.length>TOWNSHIP_CANDIDATE_COLORS.length||ids.size!==cs.length||!cs.some(c=>c.party===TOWNSHIP_UNKNOWN_PARTY)||units.some(u=>u.votes.some(([id])=>!ids.has(id))))return null;
 return{key:first.countyCode+'|'+first.townCode+'|'+contest,allUnknown:cs.every(c=>c.party===TOWNSHIP_UNKNOWN_PARTY),candidates:cs,colors:Object.fromEntries(cs.map((c,i)=>[c.id,TOWNSHIP_CANDIDATE_COLORS[i]]))};
}
function townshipPartyLeadershipPending(r,scope,metric,party=''){
 return !!scope&&(metric==='party'||(['share','votes'].includes(metric)&&!party))&&!['ineligible','zero-votes','zero-candidate-votes'].includes(r.status)&&r.rows.some(c=>c.party===TOWNSHIP_UNKNOWN_PARTY&&c.votes>0);
}
function townshipLeadingMetric(r,metric,scope,party=''){
 const leading=['party','candidate','candidateLead'].includes(metric),m=C.mapMetric(r,leading?'party':metric);
 if(m.status)return m;
 if(townshipPartyLeadershipPending(r,scope,metric,party))return{status:'party-unknown'};
 if(metric==='candidateLead'){
  if(!r.chosen)return{status:'missing-rate'};
  return{...m,candidateId:r.chosen.id,ties:r.status==='tie'?r.leaders.map(c=>c.id):[]};
 }
 return m;
}
function townshipCandidateColor(id){return state.unknownTownshipScope?.colors[id]||'#8b8985'}
function townshipCandidateMode(){return state.metric==='candidateLead'&&!!state.unknownTownshipScope}
function townshipLeadingSummary(rs,scope,metric){
 const base=C.summary(rs);if(!scope)return base;
 const candidateMode=metric==='candidateLead',totals=new Map(),leading=new Map();let ties=0,pending=0;
 for(const r of rs){
  const ranked=candidateMode?r.rows:r.parties;
  for(const c of ranked){const k=candidateMode?c.id:c.party;totals.set(k,(totals.get(k)||0)+c.votes)}
  if(['ineligible','zero-votes','zero-candidate-votes'].includes(r.status))continue;
  if(!candidateMode&&townshipPartyLeadershipPending(r,scope,'party')){pending++;continue}
  const top=candidateMode?r.leaders:ranked.filter(c=>c.votes===ranked[0]?.votes);
  if(top.length>1){ties++;continue}if(top.length===1){const k=candidateMode?top[0].id:top[0].party;leading.set(k,(leading.get(k)||0)+1)}
 }
 const cs=new Map(scope.candidates.map(c=>[c.id,c]));
 return{...base,ties,pending,parties:[...totals].map(([key,votes])=>{
  const c=cs.get(key),unknown=!candidateMode&&key===TOWNSHIP_UNKNOWN_PARTY,party=candidateMode?c.name+'｜'+c.party:unknown?key+'（未核合计）':key,n=unknown?null:leading.get(key)||0;
  return{party,votes,share:base.valid_votes?votes/base.valid_votes*100:null,leading:n,leadingShare:n!==null&&base.valid?n/base.valid*100:null,...(candidateMode?{color:scope.colors[key]}:unknown?{color:'#ddd8d1'}:{})};
 }).sort((a,b)=>b.votes-a.votes)};
}
function results(){
 const units=filtered(),office=loaded.d.office;
 const scope=unknownTownshipCandidateScope(office,units,loaded.candidates,state.combined),prior=state.unknownTownshipScope?.key;
 if(state.metric==='candidateLead'&&(!scope||prior&&prior!==scope.key)){state.metric='party';state.metricExplicit=false}
 state.unknownTownshipScope=scope;
 if(scope?.allUnknown&&state.metric==='party'&&!state.metricExplicit)state.metric='candidateLead';
 if(scope&&state.party===TOWNSHIP_UNKNOWN_PARTY)state.party='';
 singleRegionalContest=!state.combined&&office==='legislative'&&loaded.d.ballot==='regional'&&C.legislativeVillageCandidateScope(units);
 const dual=villageDualLeadingMetrics();
 if(!dual&&state.metric==='candidate')state.metric='party';
 // The displayed scope determines the ranking; legacy route basis is ignored.
 state.basis=office==='mayor'||office==='president'||regionalLegislativeCandidateScope()||dual&&state.metric==='candidate'||townshipCandidateMode()?'candidate':'party';
 if(state.basis==='candidate'){state.party='';if(dual||state.candidate&&!units.some(u=>u.votes.some(([id])=>id===state.candidate)))state.candidate=''}
 else {state.candidate='';if(!state.combined&&state.party&&!units.some(u=>u.votes.some(([id])=>loaded.candidates.get(id)?.party===state.party)))state.party=''}
 return units.map(u=>C.result(u,loaded.candidates,{...state,...(!['share','votes'].includes(state.metric)?{candidate:'',party:''}:{})}))
}
function download(content,name,type){const a=el('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}
function table(parent,headers,rows){const wrap=el('div',undefined,'history-table-wrap village-table-wrap'),t=el('table',undefined,'history-candidate-table'),head=t.createTHead().insertRow();for(const title of headers){const th=el('th',title);th.scope='col';head.append(th)}const b=t.createTBody();for(const r of rows){const tr=b.insertRow();for(const v of r){const td=tr.insertCell();if(v instanceof Node)td.append(v);else td.textContent=v??'—'}}wrap.append(t);parent.append(wrap);return t}
function route(){return{villageTown:state.town,villageUnit:state.unit,villageDistrict:state.district,villageBallot:state.ballot,villageMetric:state.metric,villageBasis:state.basis,villageCandidate:state.candidate,villageParty:state.party,villageView:state.view}}
function restore(r){state={...state,town:r.villageTown||'',unit:r.villageUnit||'',district:r.villageDistrict||'',ballot:['all','regional','party','plains','mountain','indigenous'].includes(r.villageBallot)?r.villageBallot:'',metric:['party','candidate','candidateLead','share','votes','turnout','validRate'].includes(r.villageMetric)?r.villageMetric:'party',metricExplicit:!!r.villageMetric,unknownTownshipScope:null,basis:r.villageBasis==='candidate'?'candidate':'party',candidate:r.villageCandidate||'',party:r.villageParty||'',view:['results','statistics','trends'].includes(r.villageView)?r.villageView:'results',page:0,query:''};selected=state.unit||null;currentKey=''}
function ensure(){if(host)return;host=el('section',undefined,'village-workspace');host.id='villageWorkspace';host.setAttribute('aria-label','村里选举地图与统计');$('mapWithKey').before(host)}
function render(c){ensure();const next=JSON.stringify([c.office,c.year,c.county,c.ballot]);context=c;if(!c.county)state.district='';document.body.classList.add('village-history-mode');host.hidden=false;
 if(next!==currentKey){if(currentKey){state.view='results';state.town='';state.unit='';state.district='';state.candidate='';state.party='';state.query='';state.page=0;state.ballot='';selected=null}currentKey=next;loaded=null;load()}else draw()}
function villageOptions(villages,query,unit){
 const normalize=s=>s.replace(/\s/g,'').replaceAll('臺','台');
 const key=normalize(query);
 const hits=key?villages.filter(u=>normalize(u.county+u.town+u.name).includes(key)):villages;
 const rows=hits.slice(0,120);
 const chosen=unit&&villages.find(u=>u.id===unit);
 if(chosen&&!rows.includes(chosen))rows.unshift(chosen);
 return {rows,count:hits.length};
}
function sidebarControls(){let range=$('villageRangeControls'),display=$('villageDisplayControls');if(!range){range=el('div');range.id='villageRangeControls';$('historyCounty').after(range);const ballot=el('div');ballot.id='villageBallotControls';$('historyNatureBox').before(ballot)}if(!display){display=el('div',undefined,'history-display-fields');display.id='villageDisplayControls';$('historyAdvancedSettings').after(display)}$('villageBallotControls').replaceChildren();if(range.childElementCount)range.savedControls=new Map([...range.querySelectorAll('#villageTownFilter,#villageFilter')].map(s=>[s.id,s]));
 range.replaceChildren();display.replaceChildren();display.hidden=!loaded||pending||!!error;return{range,display}}
function deactivate(){comparisonCache=null;$('villageAppearance')?.remove();$('villageBallotControls')?.remove();$('villageRangeControls')?.remove();$('villageDisplayControls')?.remove();request++;clearMapObservers();allData=null;document.body.classList.remove('village-history-mode');if(host)host.hidden=true;const s=$('historyCounty');if(s?.dataset.villageScope){for(const option of s.options)option.textContent=option.textContent.replace('（村里待核）','').replace('（仅已收录范围）','');delete s.dataset.villageScope}currentKey='';loaded=null;selected=null}
function note(text){return el('p',text,'data-help village-note')}
function draw(){const active=document.activeElement,id=active?.id&&(host?.contains(active)||active.closest('#villageRangeControls,#villageDisplayControls,#villageBallotControls'))&&active.matches('button,select')?active.id:'';try{drawContent()}finally{if(id&&document.activeElement!==active){const next=$(id);if(next&&!next.disabled&&!next.hidden)next.focus({preventScroll:true})}}}
function drawContent(){if(!host||!context||!document.body.classList.contains('village-history-mode'))return;$('villageAppearance')?.remove();clearMapObservers();host.replaceChildren();preparedBuilder=null;
 syncRangeChoices();
 const audit=button('数据完整度',()=>root.HistoryCoverage.openDialog({office:context.office,year:context.year,village:true}));
 audit.id='villageCoverageOpen';if(pending||error||!loaded)host.append(audit);
 const {range:tools,display}=sidebarControls();
 const optionsForBallot=ballotOptions();if(optionsForBallot.length)select($('villageBallotControls'),'票种','villageBallot',optionsForBallot,effectiveBallot(),v=>{state.ballot=v;state.unit='';state.district='';selected=null;state.candidate='';state.party='';loaded=null;load();root.dispatchEvent(new Event('site-route-commit'))});
 if(pending){const status=note('正在载入村里票表与参考边界…');status.setAttribute('role','status');host.append(status);return}
 if(error){host.append(note(error+'；读取失败不代表缺档。'),button('重试',()=>load()));return}
 if(!loaded){host.append(note('该年份／选举类别的村里资料尚未收录或核实。'+(context.county?'当前县市：'+context.county+'。':'')+'县市、乡镇及选区结果仍可在上级层级查询；这里不生成地图。'),note('当前可用：'+(manifest?.datasets.map(d=>d.year+' '+officeLabel(d)+(d.coverage?.status==='partial'?'（仅'+d.counties.map(c=>c.name).join('、')+'）':'')).join('；')||'目录待载入')));return}
 const {units,matches,d}=loaded,scopeNotes=document.createDocumentFragment();
 const party2024=loaded.panels?.find(p=>p.ballot==='party')?.data||loaded;
 if(party2024.d.year===2024&&party2024.d.office==='legislative'&&party2024.d.ballot==='party'){
  const groups=party2024.units.filter(u=>u.unitType==='combined'&&(!state.town||u.townCode===state.town));
  const pair=groups.find(u=>u.id==='10:008:01:090:0A01'&&u.name==='新城村、共和村');
  if(pair&&(!state.unit||['新城村','共和村',pair.name].includes(units.find(u=>u.id===state.unit)?.name)))
   scopeNotes.append(note('鱼池乡政党票：新城村、共和村的着色只含各自单列票。另有两村合报的有效票 '+pair.statistics.valid_votes+' 张，未分摊到村。'));
  const city=groups.filter(u=>u.countyCode==='10020'&&u.nameOfficial==='各里平地、山地原住民');
  if(city.length)scopeNotes.append(note('嘉义市政党票：各里着色只含单列票。'+city.map(u=>u.town+'另有合报有效票 '+u.statistics.valid_votes+' 张').join('，')+'，未分摊到里。'));
 }

 if(d.office==='national-assembly'&&d.ballot==='party'){const x=note('2005年任务型国大代表：此处按政党或联盟名单票着色及统计；全国300席仅在全国分配，不产生任何村里、乡镇或县市席次。');x.id='villageAssemblyPartyScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.penghuHistoricReferenceSupplement)){const x=note('澎湖2011历史参考：湖西22村经完整名册及果葉／菓葉官方异写核对；马公已核实時裡／嵵裡同一原图；有完整原票的适用届次接入该里。2010年新復并入復興、長安，相关3里仍不着色；非当届法定边界，未拆票。');x.id='villagePenghuHistoricReferenceSupplement';scopeNotes.append(x)}
 if(loaded.shards?.some(s=>s.coverageScope==='governor1994_nccu_checked_towns')){const x=note('1994台湾省长：只含当届台湾省21县市。政大村里原表与中选会逐乡县结果核对；未列候选票但官方乡级为0且逐村有效票闭合时，明确记为推导0，并非原印。2011历史参考并非当届法定界。');x.id='villageGovernor1994Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='provincial1994_nccu_checked_towns')){const x=note('1994区域省议员：仅台湾省21县市，少数民族另计。政大村里原表与中选会乡级及县市结果核对；推导零票明确标注，姓名异文保留。2011历史参考并非当届法定界。');x.id='villageProvincial1994Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='council2005_indigenous_nccu_checked_towns')){const x=note('2005年12月3日平地／山地县市议员：政大原村里候选票与中选会原乡镇父项逐级核对。缺统计仍显示未知，不以零代替；2011历史参考非当届法定边界。');x.id='villageCouncil2005IndScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='council2005_official_checked_towns')){const x=note('2005年12月3日区域县市议员：村里官方原表与正式乡镇及选区父项逐层核验。原D错层的单乡选区用已核官方A父项，原冲突值保留；其他未闭合范围待核；2011历史参考非当届法定边界。');x.id='villageCouncil2005Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='metro_council_1994_2006_reconciled')){const x=note('当届台北、高雄市议员区域票以中选会、政大、TaiwanVotes村里原表及乡镇、选区父项逐项对账。三个乡镇原父项错值依据政大原印乡统计及正式选区裁定，保留原始冲突证据。地图沿用同期官方名册支持的2011历史参考，非当届法定边界。');x.id='villageMetroCouncilScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='council2002_changhua_nccu_tv_parent_checked')){const shard=loaded.shards.find(s=>s.coverageScope==='council2002_changhua_nccu_tv_parent_checked'),matched=shard.units.filter(u=>loaded.matches?.has(u.id)).length;const x=note('2002年1月26日彰化县区域议员：政大与TaiwanVotes逐村票一致，26乡及8选区总数核对中选会。中选会未提供本县直接村里票表，不能声称三源村里独立核实。'+matched+'个2011历史参考图形不是当届法定边界，余'+(shard.units.length-matched)+'村显示票表。');x.id='villageChanghua2002Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.year===2002&&s.office==='council'&&s.ballot==='plains'&&s.sourceDistrictVariant)){const x=note('2002年台北县、台中县平地议员：中选会选区汇总原印与完整逐人票和及逐乡原表各差1张，保留两版，正式现值采用逐乡和逐人闭合结果。村里票表来自政大原表，缺刊统计仍未知；无有效票原印不作零票领先。2011历史参考非当届法定边界。');x.id='villagePlains2002Variant';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='council2002_checked_towns')){const x=note('2002年1月26日县市议员：区域票核对中选会直接逐村与政大、TaiwanVotes，少数民族村里票核政大与当届正式乡镇父项。原印缺失统计仍未知。2011历史参考不是当届法定边界。');x.id='villageCouncil2002Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='council1998_nccu_checked_towns')){const x=note('1998年1月24日县市议员：按当届区域、平地及山地各实际选区分别统计，原表缺失与冲突乡镇保留；部分原印统计缺栏显示未知，不以零替代，候选票独立核验。2011历史参考非当届法定界。');x.id='villageCouncil1998Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='legislative1992_tv_nccu_checked_towns')){const x=note('1992区域民代：TaiwanVotes村里票、政大直接村里统计及正式乡级结果对账；原表未列统计保留缺失，候选人票数和有效票已核对。其余范围待核，不补零。2011历史参考非当届法定界。');x.id='villageLegislative1992Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='early_township_official_checked_towns')){const x=note('2002／2005乡镇市长：各乡镇候选票独立对账；2002村里投票统计来自政大原表，原印无效票--仅在实投等于有效时计算为0。未核范围保留，2011历史参考不等于当届法定边界。');x.id='villageEarlyTownshipScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu2002_official_station_scope_corrected')){const x=note('2002连江议员及乡长：两票种独立原表，对账4个当届选区或乡镇。1单村、7合报组；2011历史参考图非投票日法定界，' + ([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'7':'6') + '组合报整组着色不拆票，'+([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'第3所按完整六村并集展示。':'第3所因参考图重叠仅展示票表。')+'');x.id='villageMatsu2002Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu2008_2014_verified_whole_group_reference')){const x=note('连江当届官方投票村公告及原票表对应；整组合报着色不拆票。'+(loaded.d.year===2014?'2014七组合报全部可制图。':([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'2008六村第三组整组并集。':'2008六村第三组仅表。'))+'历史参考图非当届法定边界。');x.id='villageMatsuExtraScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu2004_2012_verified_whole_group_reference')){const x=note([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'连江当届投票村名册与独立票种原表对应，六村拓扑并集整组着色不拆票；内部村界不展示。2011参考图并非当届法定界。':'连江当届投票村名册与独立票种原表对应，整组合报着色不拆票；第三组因六村历史参考图形重叠仅展示原表。2011参考图并非当届法定界。');x.id='villageMatsuLaterScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu1993_mayor_official_combined_scope')){const x=note('1993马祖县长：当届公报配置村别和同期原印票表，七组合报与四乡及全县闭合；整组着色、不拆票，2011历史参考非当届法定界。');x.id='villageMatsu1993MayorScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu1997_2001_mayor_station_scope_corrected')){const x=note('1997及2001连江县长：当届纸本范围、各自独立票表与四乡对账，整组着色不拆票，'+([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'六村整组合报可用并集；':'六村重叠组仅表；')+'2011历史参考非当届法定界。');x.id='villageMatsuMayorScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='kaohsiung2006_initial_printed_village_return')){const x=note('2006年12月9日高雄市长中选会初次开票原印村里结果。司法验票后完整村里得票未取得，不以市级差额推算。左营两里原印名称与电子档次序冲突未纳入。2011历史参考非当届法定边界。');x.id='villageKaohsiung2006InitialScope';scopeNotes.append(x)}
 if(loaded.shards?.some(s=>(s.coverageScope==='president2004_initial_three_source_towns'||s.year===2004&&s.office==='president'&&s.countyCode==='09007'&&s.tallyBasis==='initial_opening_2004_03_20'))){const x=note('2004年3月20日中选会初次开票村里结果；11月4日高院司法验票全国陈水扁／吕秀莲6,461,177票、连战／宋楚瑜6,435,614票。下级司法重验票数未取得；不能将全国差额反推至县乡村。2011历史参考非当届法定边界。');x.id='villagePresident2004InitialScope';scopeNotes.append(x)}
 if(loaded.shards?.some(s=>s.coverageScope==='taipei2001_indigenous_official_scope')){const x=note('2001台北市原住民立委：当届选举实录逐所候选票及明确管辖范围，合报不拆票；有效票为完整候选票之和，选举人数、实投、无效未印；中山区平地票差3暂未入库。2011历史参考非当届法定边界。');x.id='villageTaipei2001IndigenousScope';scopeNotes.append(x)}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu1991_contemporary_village_group_returns')){const x=note('1991连江区域国大代表：当届马祖日报原表13组、覆盖四乡；6单村、7组合报可按2011历史参考着色；南竿两组合报只绘整组联合边界，不拆票及内部村界；选举人数、实投及无效票未印的字段保留缺失；参考图非当届法定界。');x.id='villageMatsu1991Scope';scopeNotes.append(x)}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu1996_official_station_scope_corrected')){const x=note('1996连江领导人及区域国大代表：两票种独立原表确认7组村里范围，' + ([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'7':'6') + '组合报整组着色不拆票，'+([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'第二组按六村并集展示。':'第二组因图形重叠仅表。')+'2011参考图非当届法定界。');x.id='villageMatsu1996Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu1995_1998_official_station_scope_corrected')){const x=note('1995及1998连江区域民代：当届报刊结果表确认合报范围，原票及区域四项统计维持正式值。经泽与福澳为同村历史名称，参考图对应福沃；2011参考非当届法定界，完整组着色不拆票，'+([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'六村按并集展示。':'六村图形重叠组仅表。')+'1995平地票争议另保留。');x.id='villageMatsuEarlyScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='matsu2001_official_station_scope_corrected')){const x=note('2001连江区域民代：按当届公告的逐所投票村配置校正电子村表错位，3单村、6合报组已与四乡票数和统计对账。2011历史参考图非投票日法定界；' + ([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'6':'5') + '组合报整组着色不拆票，'+([...loaded.combined.values()].some(f=>f.wholeGroupOnly&&f.county==='连江县')?'第4所按完整六村并集展示。':'第4所因参考图重叠仅展示票表。')+'');x.id='villageMatsu2001Scope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='early_legislative_official_checked_towns')){const x=note('1995／1998／2001区域民代：票数及四项统计按当届选区和乡镇原表逐层核对。原件冲突的乡镇保留缺口，其余逐村结果独立有效。地图采用2011历史参考，非当届法定边界。');x.id='villageEarlyLegislativeScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>['early_mayor_nccu_checked_towns','matsu1997_2001_mayor_station_scope_corrected'].includes(s.coverageScope))){const x=note('1997／2001县市长：这里只显示来源核对且逐乡对账通过的村里票表及统计，未核乡镇不计入本级汇总；已核对完整名册与代码的村里可使用2011历史参考图，不是当届法定边界；未匹配保留表格，不以现代区界着色。无效票若原资料列--且印载实投与有效相等，注明按实投减有效计算为0。');x.id='villageEarlyMayorScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='pingtung2004_indigenous_checked_printed_towns')){const x=note('2004屏东县平地／山地少数民族民代：分别收录逐乡、逐票种核对通过的村里原表；受原印冲突阻塞的乡镇保留缺口，合报或原名未定不拆票。使用2011历史参考图，不是当届法定边界。');x.id='villagePt2004IndigenousScope';scopeNotes.append(x);}
 if(loaded.shards?.some(s=>s.coverageScope==='chiayi2004_indigenous_checked_printed_towns')){const x=note('2004嘉义县平地／山地少数民族民代：逐乡、逐票种对账通过；只收录原表列出的村里统计，未列村里不假定为零，原名未定保留表格。地图为2011历史参考，并非当届法定界。');x.id='villageCy2004IndigenousScope';scopeNotes.append(x);}
 const yilan2004=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='yl2004_regional_five_towns_verified_partial');
 if(yilan2004){const scope=note('2004年宜兰县区域民代：仅收录5乡镇93个已核对原统计单元；其余7乡镇144个原单位有96组票数与统计不闭合，暂不纳入村里统计，也不据此计算全县结果。地图为2011-01历史参考边界，并非当届法定边界。');scope.id='villageYilan2004PartialScope';scopeNotes.append(scope);}

 const held1996=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='tn1996_one_original_unit_conflict');
 if(held1996){const x=note('1996年原台南县新营市兴安里：原件有效98票、实投89票、无效票-9，暂不纳入村里统计；其余原统计单元保留。本级统计非全县完整汇总，上级原表不改。');x.id='villageTainan1996PartialScope';scopeNotes.append(x);}
 const hasKhReportingSplit=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='kh803_mountain_disjoint_from_original_reporting');
 if(hasKhReportingSplit){
  const expanded=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.countyCode==='64000'&&s.ballot==='mountain'&&s.acceptance?.mountain161Extension?.units===161);
  const tongde=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.countyCode==='64000'&&s.ballot==='mountain'&&s.acceptance?.mountain862Extension?.units===1);
  const scope=note(tongde?'高雄山地原住民议员：这里仅显示可独立核对的 788 个统计单元，不是选区总票表。另有 26 组原印统计保留在数据完整度。748个单里及40组合报整组使用 2026-11-26 参考图资，非投票日法定边界；合报不拆票。':expanded?'高雄山地原住民议员：这里仅显示可独立核对的 787 个统计单元，不是选区总票表。另有 27 组原印统计保留在数据完整度。747个单里及40组合报整组使用 2026-11-26 参考图资，非投票日法定边界；合报不拆票。':'高雄山地原住民议员：这里仅显示可独立核对的 626 个统计单元，不是选区总票表。另有 188 组原印统计保留在数据完整度。586个单里及40组合报整组使用 2026-11-26 参考图资，非投票日法定边界；合报不拆票。');
  scope.id='villageKhMountain803Scope';scopeNotes.append(scope);
 }

 const hasKhPlainsSplit=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='kh803_plains_disjoint_from_original_reporting');
 if(hasKhPlainsSplit){
  const expanded=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.countyCode==='64000'&&s.ballot==='plains'&&s.acceptance?.plains112Extension?.units===112);
  const scope=note(expanded?'高雄平地原住民议员：这里仅显示单独核验的 781 个统计单元，不是选区总票表。另有 33 组原印统计保留在数据完整度。747个单里及34组合报整组使用 2026-11-26 参考图资，非投票日法定边界；合报不拆票。':'高雄平地原住民议员：这里仅显示单独核验的 669 个统计单元，不是选区总票表。另有 145 组原印统计保留在数据完整度。635个单里及34组合报整组使用 2026-11-26 参考图资，非投票日法定边界；合报不拆票。');
  scope.id='villageKhPlains803Scope';scopeNotes.append(scope);
 }
 const tainanMountainSplit=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].find(s=>s.coverageScope==='tn798_mountain_disjoint_from_original_reporting');
 if(tainanMountainSplit){
  const shard=tainanMountainSplit,extension=shard.acceptance?.tainanEightExtension;
  const singles=Object.keys(shard.scopedReference?.unitCodes||{}).length,whole=Object.keys(shard.wholeGroupReference2026?.unitCodes||{}).length;
  const remaining=extension?.currentArchiveOnlyGroups??(125-(shard.acceptance?.directExtensionUnits||0)),madouRemaining=extension?.currentMadouUnallocatedValidVotes;
  const scope=note('台南山地原住民议员：下表仅含已逐项核对的 '+shard.units.length+' 个已核原列单位。另有 '+remaining+' 组原印统计留存档案，不与下表重复计数。'+(Number.isInteger(madouRemaining)?'麻豆区仍有 '+madouRemaining+' 张原印有效票未接入地理范围。':'')+'麻豆区 0423 所保留原印口径，不将 3 张有效票分给中兴里或兴农里。'+singles+' 个独立单位可用 2026-11-26 图资参考着色，非投票日法定边界；'+whole+' 组合报整组着色、不拆票。');
  scope.id='villageTainanMountain798Scope';scopeNotes.append(scope);
 }
 const scopedTaipei=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.countyCode==='63000'&&s.year===2026&&s.office==='council'&&/^tp786-(plains|mountain)-nlsc-single-village$/.test(s.scopedReference?.kind||''));
 if(scopedTaipei){
  const scope=note('台北平地440个单里、8组合报，山地434个单里、11组合报地图使用 2026-11-26 参考图资，非投票日法定边界。原表合报整组着色，不拆分票数；原印无选举人显示真实零。');
  scope.id='villageTaipei786ReferenceScope';scopeNotes.append(scope);
 }
 const scopesTaoyuan=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].filter(s=>s.countyCode==='68000'&&s.year===2026&&s.office==='council'&&/^ty790_(plains|mountain)_disjoint_from_original_reporting$/.test(s.coverageScope||''));
 if(scopesTaoyuan.length){
  const breakdown=[...new Set(scopesTaoyuan.map(s=>s.ballot==='plains'?(s.acceptance?.pingzhenExtension?.units===43?'平地527组；另有2组留存原印档案':s.acceptance?.badeExtension?.units===47?'平地484组；另有45组留存原印档案':'平地437组；另有92组留存原印档案') :(s.acceptance?.mountainExactExtension?.units===137?'山地516组；另有12组留存原印档案':'山地379组；另有149组留存原印档案')))].join('；');
  const dated=scopesTaoyuan.some(s=>s.scopedReference?.date==='2026-11-26');
  const scope=note('桃园少数民族议员：'+breakdown+'。这里只列本批可核的村里资料，不是全选区合计；合报不拆，待核辖里不分配。'+(dated?'单里及已核实的整组合报使用 2026-11-26 参考图资着色，非投票日法定边界；合报整组显示，不拆票。':'本批未接村里地图。'));
  scope.id='villageTaoyuan790Scope';scopeNotes.append(scope);
 }
 const hc811=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>/^hc811_(plains|mountain)_verified_partial_villages$/.test(s.coverageScope||''));
 if(hc811){
  const scope=note('新竹县少数民族议员：平地168个单村及9个合报；山地179个单村及7个合报，不是全乡或全选区合计。着色采用2026-11-26参考图资，非投票日法定边界；合报整组着色、不拆票。');
  scope.id='villageHsinchu811Scope';scopeNotes.append(scope);
 }
 const pt681=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>/^pt681_(plains|mountain)_disjoint_verified_villages$/.test(s.coverageScope||''));
 if(pt681){const scope=note('屏东县少数民族议员：平地223个单村里及24组合报，山地294个单村里及9组合报，仅显示已核范围而非县或选区总票；使用2026-11-26参考图资，非投票日法定边界，合报整组显示、不拆票；其余范围继续待核。');scope.id='villagePingtung681Scope';scopeNotes.append(scope);}
 const hsinchuMountainScope=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='hc777_ten_disjoint_source_villages');
 if(hsinchuMountainScope){
  const scope=note('新竹县山地少数民族议员：这里只列尖石、宝山、五峰共10个已核实的村里，不是全乡或全选区合计。着色仅用 2026-11-26 参考图资，非投票日法定边界；不把原印合报分给单里，剩余范围待核。');
  scope.id='villageHsinchu777Scope';scopeNotes.append(scope);
 }
 const chiayiMountainScope=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].find(s=>s.coverageScope==='cy772_42_verified_direct_original_villages');
 if(chiayiMountainScope){
  const prior=C.chiayi2026OfficialCodesPrior(chiayiMountainScope)||chiayiMountainScope;
  const count=C.checkedChiayi2026SixtyFour(prior)?106:42;
  const scope=note('嘉义县山地少数民族议员：这里只列'+count+'个已核实的村里，不是全乡或全选区合计。着色仅用 2026-11-26 参考图资，非投票日法定边界；口径不明与合报不分配给单里。');
  scope.id='villageChiayi772Scope';scopeNotes.append(scope);
 }
 const ntpGroups=[loaded,...(loaded.panels||[]).map(p=>p.data).filter(Boolean)].some(d=>d.shards?.some(s=>s.year===2026&&s.office==='council'&&s.countyCode==='65000'&&['plains','mountain'].includes(s.ballot))&&[...(d.combined||new Map()).keys()].some(id=>id.startsWith('2026-11-28:council:65000:')));
 if(ntpGroups){const scope=note('新北市少数民族议员：平地975个单村里及21组合报，山地940个单村里及39组合报。其余12组合报范围待核，零控制不单独着色；使用2026-11-26参考图资，非投票日法定边界；整组显示，不拆票。');scope.id='villageNewTaipeiWholeGroupScope';scopeNotes.append(scope);}
 const nantouGroups=[loaded,...(loaded.panels||[]).map(p=>p.data).filter(Boolean)].some(d=>d.shards?.some(s=>s.year===2026&&s.office==='council'&&s.countyCode==='10008'&&['plains','mountain'].includes(s.ballot))&&[...(d.combined||new Map()).keys()].some(id=>id.startsWith('2026-11-28:council:10008:')));
 if(nantouGroups){const scope=note('南投县少数民族议员：平地104个单村里及27组合报，山地132个单村里及12组合报。另10组合报范围存在重叠或不符，暂不着色。使用2026-11-26参考图资，非投票日法定边界；整组展示，不拆票。');scope.id='villageNantouWholeGroupScope';scopeNotes.append(scope);}
 const hualienWholeGroups=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='hl808_mountain_reviewed_whole_reporting_units');
 if(hualienWholeGroups){const scope=note('花莲县山地少数民族议员：174个单村里及2组合报。使用2026-11-26参考图资，非投票日法定边界；合报整组展示，不拆票。');scope.id='villageHualien808Scope';scopeNotes.append(scope);}
 const hsinchuCityWholeGroups=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>/^hc761_(plains|mountain)_reviewed_whole_reporting_units$/.test(s.coverageScope||''));
 if(hsinchuCityWholeGroups){const scope=note('新竹市少数民族议员：平地112个单村里及4组合报，山地114个单村里及4组合报。使用2026-11-26参考图资，非投票日法定边界；合报整组展示，不拆票。');scope.id='villageHsinchuCity761Scope';scopeNotes.append(scope);}
 const taichungWholeGroups=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>/^tc796_(plains|mountain)_reviewed_whole_reporting_units$/.test(s.coverageScope||''));
 if(taichungWholeGroups){const scope=note('台中市少数民族议员：平地567个单村里及27组合报，山地593个单村里及13组合报。使用2026-11-26参考图资，非投票日法定边界；合报整组展示，不拆票。');scope.id='villageTaichung796Scope';scopeNotes.append(scope);}
 const keelungDatedScopes=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>/^kl762_(plains|mountain)_verified_disjoint_whole_villages$/.test(s.coverageScope||''));
 if(keelungDatedScopes){
  const scope=note('基隆市少数民族议员：仅显示已核实的平地73个单村里及3组合报、山地59个单村里及5组合报，不代表全市或选区总票。着色仅用 2026-11-26 参考图资，非投票日法定边界；合报及未核范围不分摊。');
  scope.id='villageKeelung762Scope';scopeNotes.append(scope);
 }
 const tainanPlainsReference=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='tn798_plains_421_single_reference_only');
 if(tainanPlainsReference){
  const scope=note('台南市平地少数民族议员：421个已匹配的单里使用 2026-11-26 参考图资，非投票日法定边界。四处图资异体字按市府同代码名册对照；47组合报整组着色，不拆票；仍保留原票表。');
  scope.id='villageTainan798PlainsRefScope';scopeNotes.append(scope);
 }
 // Count only the actually loaded ballot(s). A single-ballot view cannot certify
 // another ballot's current extent. Map matches and whole groups remain separate.
 const verifiedPartialScope=(predicate,singleLabel,groupLabel)=>{
  const entries=new Map();
  for(const data of [loaded,...(loaded.panels||[]).map(p=>p.data).filter(Boolean)])for(const shard of data.shards||[]){
   if(!predicate(shard))continue;
   const ids=new Set(shard.units.map(u=>u.id));
   const singles=[...(data.matches||new Map()).keys()].filter(id=>ids.has(id)).length;
   const groups=[...(data.combined||new Map()).keys()].filter(id=>ids.has(id)).length;
   entries.set(shard.ballot,[singles,groups]);
  }
  return ['plains','mountain'].filter(b=>entries.has(b)).map(b=>{
   const [singles,groups]=entries.get(b);return (b==='plains'?'平地':'山地')+singles+singleLabel+groups+groupLabel;
  }).join('、');
 };
 const changhuaScopes=verifiedPartialScope(s=>/^ch783_(plains|mountain)_verified_whole_villages_from_archive$/.test(s.coverageScope||''),'个单村里及','组合报');
 if(changhuaScopes){
  const scope=note('彰化县少数民族议员：村里结果仅显示已核实的'+changhuaScopes+'，不代表全县或选区总票。着色仅用 2026-11-26 参考图资，非投票日法定边界；合报整组显示，不拆票，未核范围不分摊。');
  scope.id='villageChanghua783Scope';scopeNotes.append(scope);
 }
 const miaoliZero=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.zeroVillageReference2026?.kind==='miaoli833-source-zero-nlsc');
 if(miaoliZero){const scope=note('苗栗县少数民族议员：新增平地41村里、山地46村里原印选举人数及得票均为真实0，灰色表示该票种无选举人，不是缺资料或其他候选人领先。2026-11-26参考图资非投票日法定边界；另按原件及官方名录核实苑坑里两票种、平安里山地票的简称并接入地图，票数不变；重叠合报仍保留原整组。');scope.id='villageMiaoli833Scope';scopeNotes.append(scope);}
 const additionalPrintedZeros=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].filter(s=>s.countyCode==='10018'&&s.acceptance?.directExtensionUnits||s.countyCode==='10008'&&s.acceptance?.directZeroExtensionUnits);
 for(const county of new Set(additionalPrintedZeros.map(s=>s.countyCode))){const scope=note((county==='10018'?'新竹市（平地8里、山地6里）':'南投县（平地9村里、山地2村里）')+'少数民族议员新收录原印真实零票单村：选举人数和四项统计均为原印0，非缺失或候选人领先；2026-11-26参考图资不代表投票日法定边界，跨村合报不拆分。');scope.id='villagePrintedZero-'+county;scopeNotes.append(scope);}
 const yunlin873=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='yl873_'+s.ballot+'_verified_partial_villages');
 if(yunlin873){
  const scope=note('云林县少数民族议员：仅显示已核实的平地162个单村及1个合报、山地139个单村及1个合报，不代表全县或选区总票。地图采用2026-11-26参考图资（非投票日法定边界）；已核实合报整组着色、不拆票，其余待核范围不着色。');
  scope.id='villageYunlin873Scope';scopeNotes.append(scope);
 }
 const yilan807=verifiedPartialScope(s=>s.coverageScope==='yl807_'+s.ballot+'_verified_partial_villages','个单村及','个合报');
 if(yilan807){
  const scope=note('宜兰县少数民族议员：仅显示已核实的'+yilan807+'，并非县或选区总票。地图用 2026-11-26 参考图资，不是投票日法定边界；已核实合报整组着色、不拆票；其余待核范围不分摊。');
  scope.id='villageYilan807Scope';scopeNotes.append(scope);
 }
 const scopeNotice=coverageNotice(d,true);if(d.ballot!=='all'&&scopeNotice){const status=note(scopeNotice);status.id='villagePartialCoverage';scopeNotes.append(status)}

 const eligible=units.filter(u=>!state.district||u.districtCode===state.district);
 const towns=new Map(eligible.map(u=>[u.townCode,u]));
 const order=new Map([...$('historyCounty').options].map((o,i)=>[o.value,i]));
 const options=[...towns.values()].sort((a,b)=>order.get(a.county)-order.get(b.county)||a.townCode.localeCompare(b.townCode));
 const villages=eligible.filter(u=>u.unitType==='village'&&(!state.town||u.townCode===state.town));
 const townSelect=select(tools,'乡镇市区','villageTownFilter',[],state.town,v=>{
  state.town=v;state.unit='';selected=null;state.query='';
  if(!context.county&&v)chooseRange(towns.get(v).county,v);else changed();
 });
 const villageSelect=select(tools,'村里','villageFilter',[],state.unit,v=>{
  const u=units.find(u=>u.id===v);
  if(u&&!context.county)return chooseRange(u.county,u.townCode,v);
  if(u)state.town=u.townCode;
  state.unit=v;selected=v||null;state.query='';changed();
 });
 villageSelect.querySelector('option[data-combined]')?.remove();
 // Keep the active option available while narrowing a large list. IDs, not names, select units.
 const large=villages.length>120;
 const fillVillages=(query='')=>{
  const {rows,count}=villageOptions(villages,query,state.unit);
  if(large||villageSelect.dataset.limited==='yes')villageSelect.scopeSource=null;
  villageSelect.dataset.limited=large?'yes':'no';
  syncGeographyOptions(townSelect,villageSelect,options,rows,context.county,state.town,state.unit,loaded,state.district);
  return count;
 };
 fillVillages();
 if(large){
  const search=el('input'),hint=note('');
  search.type='search';search.placeholder='搜索县市、乡镇市区或村里';search.setAttribute('aria-label','搜索村里选项');
  hint.setAttribute('role','status');
  const describe=n=>hint.textContent=n?'匹配 '+num(n)+' 个村里'+(n>120?'，显示前 120 个，请输入地名缩小范围。':'。'):'没有匹配的村里，请调整关键词。';
  describe(villages.length);
  search.oninput=()=>describe(fillVillages(search.value));
  villageSelect.before(search);villageSelect.after(hint);
 }
 if(state.unit&&units.some(u=>u.id===state.unit&&u.unitType==='combined')){
  const current=new Option('合并统计（查看中）','combined',false,true);
  current.disabled=true;current.dataset.combined='true';villageSelect.append(current);villageSelect.disabled=false;
 }
 if(context.county&&['legislative','council'].includes(context.office)&&d.ballot==='regional')select(tools,'选区','villageDistrictFilter',[['','全部选区（分别统计）'],...[...new Set(units.map(u=>u.districtCode))].sort().map(d=>[d,villageDistrictLabel(d,context.county)])],state.district,v=>{state.district=v;state.unit='';selected=null;state.query='';if(!units.some(u=>u.townCode===state.town&&(!v||u.districtCode===v)))state.town='';changed()});

 if(allData){drawAllBallots(display,audit,scopeNotes);return}
 const rs=results();if(selected&&!rs.some(r=>r.unit.id===selected&&loaded.features.has(r.unit.id)))selected=null;
 const individual=rs.filter(r=>r.unit.unitType==='village'&&!loaded.combined.has(r.unit.id)),combined=rs.filter(r=>r.unit.unitType==='combined'||loaded.combined.has(r.unit.id)).length,unresolved=rs.filter(r=>r.unit.unitType==='unresolved'&&!loaded.combined.has(r.unit.id)).length,matched=rs.filter(r=>matches.has(r.unit.id)).length;
 const supplemental=rs.filter(r=>loaded.displayOnly.has(r.unit.id)).length;
 const coverage=note(num(individual.length)+' 个单村里 · '+num(combined)+' 个合并统计单元'+(unresolved?' · '+num(unresolved)+' 个待确认统计单元':'')+' · 参考地图匹配 '+num(matched)+'/'+num(rs.length)+(combined?'，另有 '+num(rs.filter(r=>loaded.combined.has(r.unit.id)).length)+' 组合并单元整组显示':'')+(supplemental?'，另有 '+num(supplemental)+' 个同名参考定位':'')+'；当届准确边界与跨年同一性待核。');coverage.id='villageCoverage';
 drawMap(rs,display,null,scopeNotes);
 const mapBuilder=preparedBuilder,section=el('section',undefined,'history-result-section village-results-section');section.id='villageResultsSection';
 const heading=el('div',undefined,'history-result-heading'),resultTitle=el('h3','结果与统计'),tabs=el('div',undefined,'history-view-switch village-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','村里结果与统计');
 for(const [key,label] of [['results','候选人结果'],['statistics','选举概况'],['trends','跨届趋势']]){const b=button(label,()=>{state.view=key;changed();$('villageResultsSection')?.scrollIntoView({block:'start'})});b.id='villageView-'+key;b.classList.toggle('active',state.view===key);b.setAttribute('aria-pressed',String(state.view===key));tabs.append(b)}
 audit.classList.remove('button','quiet');audit.setAttribute('aria-haspopup','dialog');tabs.insertBefore(audit,tabs.lastChild);
 const back=button('↑ 返回地图',()=>{($('villageMap')||$('villageSanheReference'))?.scrollIntoView({block:'center'})});back.id='villageView-map';
 const csv=button('导出当前范围 CSV',()=>exportCSV(rs));const excel=button('Excel',()=>download(root.HistoryObservationCore.resultWorkbook(root.HistoryCore.csv([csvHeader,...csvRows(rs)])),context.year+'-'+context.office+'-'+loaded.d.ballot+'-村里.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));heading.append(resultTitle,tabs,back,csv,excel);section.append(heading);host.append(section);
 const info=el('details',undefined,'village-source-info'),boundary=note(boundaryNote());
 if(document.body.classList.contains('analysis-mode')&&state.view!=='trends'){
  const jump=button(state.unit?'查看该村里历届记录':'选择村里查看历届记录',()=>{
   if(state.unit)$('villageView-trends')?.click();
   else{document.body.classList.add('scope-expanded');$('compactScope')?.setAttribute('aria-expanded','true');($('villageRangeControls')?.querySelector('input[type=search]')||$('villageFilter'))?.focus()}
  });
  section.append(jump);
 }
 boundary.id='villageBoundaryVersion';
 section.append(coverage);info.append(el('summary','数据与边界说明'),boundary,note('投票日期：'+[...new Set(loaded.shards.map(s=>s.electionDate))].join('、')+'。合并单元不拆票，村里领先不代表正式当选。上级小计已对账，独立核验待完成。'),scopeNotes);section.append(info);
 if(d.year===2018&&d.office==='mayor'&&rs.some(r=>r.unit.countyCode==='63000'&&r.unit.tally_basis==='certified_recount')){
  const recount=note('2018 年台北市长选举：本表采用中选会公布的验票后结果，不是投票当日的初计结果。');
  recount.id='villageCertifiedRecount';info.append(recount);
 }
 if(d.year===2018&&d.office==='mayor'&&context.county==='屏东县'){
  info.append(note('2018 年屏东县长选举的当届村里边界尚待核准，先提供票表，暂不着色。'));
 }
 else if(context.county==='屏东县'&&rs.some(r=>r.unit.town==='玛家乡'&&['三和村','排湾村'].includes(r.unit.name))){
  info.append(note([2016,2020].includes(d.year)?'玛家乡三和村、排湾村的历史图形位置有疑义，保留票表，暂不着色。':[2024,2026].includes(d.year)?'玛家乡三和村飞地与邻村重叠，主图不着色；进入玛家乡可查看独立参考图。':'玛家乡三和村的飞地范围与邻村重叠，保留票表，暂不单独着色。'));
 }
 const priorVersion=rs.map(r=>C.courtVersionScope(r.unit)).find(Boolean);
 if(priorVersion)info.append(note(priorVersion.notice));
 const target=host;host=section;try{if(state.view==='statistics')drawStats(rs,C.summary(rs));else if(state.view==='trends')drawTrends();else drawResults(rs)}finally{host=target;preparedBuilder=mapBuilder||preparedBuilder}

}
const csvHeader=['年份','选举日期','选举类别','票种','县市','乡镇市区','原始统计单元','统计单元编码','单元类型','号次','候选人／名单','推荐政党','得票数','得票率','正式当选（全选区）','村里领先（同当前口径）','选举人数','投票人数','有效票','无效票','投票率','有效率','边界状态','跨年可比性','核验状态','来源'];
function csvRows(rs){const rows=[];
 for(const r of rs)for(const c of r.rows)rows.push([context.year,dateFor(r.unit),context.office,loaded.d.ballot,r.unit.county,r.unit.town,r.unit.name,r.unit.sourceCode,r.unit.unitType,c.number,villageCandidateName(c),c.party,c.votes,pct(c.share),electedCSV(c),r.leaders.some(l=>state.basis==='party'?l.party===c.party:l.id===c.id)?r.leaders.length>1?'并列领先':'领先':'',...['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>r.unit.statistics[k]),pct(r.turnout),pct(r.validRate),boundaryFor(r.unit),'未经核实，不可直接比较',[r.unit.verification,C.courtVersionScope(r.unit)?.label,r.unit.sourceCodeStatus==='official_ris_election_period_corroborated'?'同期户政官方村里代码（原票表未列码，已核对中选会辖里）':''].filter(Boolean).join('；'),sourceFor(r.unit)]);
 return rows}
function exportCSV(rs){download(root.HistoryCore.csv([csvHeader,...csvRows(rs)]),context.year+'-'+context.office+'-'+loaded.d.ballot+'-村里.csv','text/csv;charset=utf-8')}
// Combined mode never pools the votes, candidates, or denominators of separate ballots.
function combinedPanel(p,target,first=false){
 const range=loaded.units.find(u=>u.id===state.unit),local=range&&!range.scopeKey&&range.scopeBallot===p.ballot?range.originalId:'';
 const panelState={...state,ballot:p.ballot,combined:true,district:'',scopeKey:range?.scopeKey||'',unit:local,candidate:'',page:ballotPages.get(p.ballot)||0};
 if(range&&!range.scopeKey&&range.scopeBallot!==p.ballot)panelState.unit='__different_original_unit__';
 const panel={...p,state:panelState,host:target,selected:local||null,first};
 return panel;
}
function combinedExport(panels,extraNotes=[]){
 const gap=20,secondary=700;
 function makeTile(p,width){
  if(p.builder)return p.builder(extraNotes,{width});
  const out=svg('svg',{viewBox:'0 0 '+width+' 180',width,height:180});out.append(svg('rect',{width,height:180,fill:'#fff'}),svg('text',{x:24,y:38,'font-size':18,'font-weight':650,fill:'#294a3a'},p.label),svg('text',{x:24,y:82,'font-size':12,fill:'#64776b'},p.readError?'资料读取失败，请重试':'当前范围暂无可绘制资料'));return {out,width,height:180};
 }
 const others=panels.slice(1).map(p=>makeTile(p,secondary)),otherHeight=others.reduce((sum,t)=>sum+t.height,0)+Math.max(0,others.length-1)*gap;
 // Build the primary map at its final width, keeping its geographic aspect
 // ratio and stable fonts. With two stacked secondary panels, match the
 // complete right column instead of leaving a large empty area below it.
 let primary=1080,main=makeTile(panels[0],primary);
 if(others.length>=2&&panels[0].builder&&otherHeight>main.height){
  for(let attempt=0;attempt<4;attempt++){
   const map=main.out.querySelector('[data-export-village-map]'),aspect=Number(map?.getAttribute('height'))/Number(map?.getAttribute('width'));
   if(!(aspect>0))break;
   const delta=otherHeight-main.height;if(Math.abs(delta)<=3)break;
   const next=Math.max(700,Math.min(2600,Math.round(primary+delta/aspect)));
   if(next===primary)break;primary=next;main=makeTile(panels[0],primary);
  }
 }
 const tiles=[main,...others];
 tiles.forEach((tile,i)=>{
  const ids=new Map([...tile.out.querySelectorAll('[id]')].map(n=>[n.id,'ballot-'+i+'-'+n.id]));
  for(const n of tile.out.querySelectorAll('*')){if(ids.has(n.id))n.id=ids.get(n.id);for(const a of [...n.attributes]){const value=a.value.replace(/url\(#([^)]*)\)/g,(m,id)=>ids.has(id)?'url(#'+ids.get(id)+')':m);if(value!==a.value)n.setAttribute(a.name,value);else if(a.value.startsWith('#')&&ids.has(a.value.slice(1)))n.setAttribute(a.name,'#'+ids.get(a.value.slice(1)))}}
 });
 const width=primary+secondary+gap*3,height=Math.max(main.height,otherHeight)+78,out=svg('svg',{xmlns:ns,viewBox:'0 0 '+width+' '+height,width,height,'font-family':'Microsoft YaHei,sans-serif'});out.append(svg('rect',{width,height,fill:'#fff'}),svg('text',{x:gap,y:35,'font-size':24,'font-weight':700,fill:'#233d39'},context.year+'年 '+officeLabel(loaded.d)+' · '+(context.county||'所有县市')+' · 村里（分票种）'));
 let y=58;tiles.forEach((tile,i)=>{tile.out.setAttribute('data-export-ballot-tile',i);tile.out.setAttribute('x',i?primary+gap*2:gap);tile.out.setAttribute('y',i?y:58);tile.out.setAttribute('width',tile.width);tile.out.setAttribute('height',tile.height);out.append(tile.out);if(i)y+=tile.height+gap});return {out,width,height};
}
function drawAllBallots(display,audit,scopeNotes){
 const back=backActions();if(back)host.append(back);
 select(display,'地图显示内容','villageMetric',[['party','得票领先政党'],['candidate','最高票候选人所属政党'],['share','得票率'],['votes','得票数'],['turnout','投票率'],['validRate','有效率']],state.metric,v=>{state.metric=v;if(!['share','votes'].includes(v))state.party='';state.candidate='';changed()});
 if(['share','votes'].includes(state.metric)){const parties=[...new Set([...loaded.candidates.values()].map(c=>c.party))];select(display,'政党','villageParty',[['','当地最高票政党'],...parties.map(p=>[p,p])],state.party,v=>{state.party=v;changed()})}
 const layout=el('div',undefined,'village-combined-layout'),grid=el('div',undefined,'village-ballot-grid'),side=el('aside',undefined,'village-combined-rail');side.setAttribute('aria-label','分票种选举概况与图例');grid.dataset.ballotCount=allData.length;layout.append(grid,side);host.append(layout);const panels=[],extent=[];
 // Match the township overview's shared geographic framing without filling missing ballot data.
 for(const p of allData){if(!p.data)continue;const panel=combinedPanel(p,grid);withPanel(panel,()=>{for(const u of filtered()){const f=loaded.features.get(u.id);if(f)extent.push(f)}if(!state.town&&!state.unit)for(const fs of loaded.countyGeometry.values())extent.push(...fs)})}
 let first=true;for(const p of allData){const panelHost=el('section',undefined,'village-ballot-panel');panelHost.dataset.villageBallot=p.ballot;panelHost.append(el('h3',p.label,'village-ballot-heading'));grid.append(panelHost);if(!p.data){panelHost.append(note(p.readError?'资料读取失败：'+p.readError:'当前范围的该票种村里资料尚未收录或核实。'));panels.push(p);continue}
  const scopeNotice=coverageNotice(p.dataset);if(scopeNotice){const status=note(p.label+" · "+scopeNotice);status.dataset.villageBallotCoverage=p.ballot;scopeNotes.append(status)}
  const panel=combinedPanel(p,panelHost,first);panel.extent=extent;withPanel(panel,()=>{panel.rs=results();panel.singleRegionalContest=singleRegionalContest;drawMap(panel.rs,display,panel,scopeNotes)});
  if(panel.builder)first=false;panels.push(panel);
 }
 const available=panels.filter(p=>p.rail);if(!available.some(p=>p.ballot===combinedRailBallot))combinedRailBallot=available[0]?.ballot||'';
 const tabsRail=el('div',undefined,'village-ballot-rail-switch');tabsRail.setAttribute('role','group');tabsRail.setAttribute('aria-label','查看票种统计与图例');side.append(tabsRail);
 const activateRail=ballot=>{combinedRailBallot=ballot;for(const p of available){p.rail.hidden=p.ballot!==ballot;p.railButton.setAttribute('aria-pressed',String(p.ballot===ballot));p.railButton.classList.toggle('active',p.ballot===ballot)}};
 for(const p of available){const b=button(p.label,()=>activateRail(p.ballot));p.railButton=b;b.dataset.villageRailBallot=p.ballot;p.rail.classList.add('village-ballot-rail-group');p.rail.dataset.villageRailGroup=p.ballot;tabsRail.append(b);side.append(p.rail)}
 if(available.length)activateRail(combinedRailBallot);else side.append(note('当前范围暂无可汇总的村里资料。'));
 const build=(notes=[])=>combinedExport(panels,notes);preparedBuilder=build;
 const actions=el('div',undefined,'village-actions');actions.append(button('导出全部票种 SVG',()=>{const {out}=build();download(new XMLSerializer().serializeToString(out),context.year+'-'+context.office+'-所有票种-村里.svg','image/svg+xml;charset=utf-8')}),button('导出全部票种 PNG',async()=>{try{const {out,width,height}=build();download(await root.HistoryExport.pngBlob(new XMLSerializer().serializeToString(out),width,height),context.year+'-'+context.office+'-所有票种-村里.png','image/png')}catch(e){toast(e.message)}}));host.append(actions);
 const section=el('section',undefined,'history-result-section village-results-section');section.id='villageResultsSection';const heading=el('div',undefined,'history-result-heading'),tabs=el('div',undefined,'history-view-switch village-tabs');heading.append(el('h3','结果与统计'),tabs);
 for(const [key,label] of [['results','候选人结果'],['statistics','选举概况'],['trends','跨届趋势']]){const b=button(label,()=>{state.view=key;changed();$('villageResultsSection')?.scrollIntoView({block:'start'})});b.id='villageView-'+key;b.classList.toggle('active',state.view===key);b.setAttribute('aria-pressed',String(state.view===key));tabs.append(b)}
 audit.classList.remove('button','quiet');tabs.insertBefore(audit,tabs.lastChild);const up=button('↑ 返回地图',()=>grid.scrollIntoView({block:'start'}));up.id='villageView-map';heading.append(up,button('导出当前范围 CSV',()=>{const rows=panels.flatMap(p=>p.data?withPanel(p,()=>csvRows(p.rs)):[]);download(root.HistoryCore.csv([csvHeader,...rows]),context.year+'-'+context.office+'-所有票种-村里.csv','text/csv;charset=utf-8')}));section.append(heading);host.append(section);
 const info=el('details',undefined,'village-source-info');info.append(el('summary','数据与边界说明'),scopeNotes);section.append(info);
 if(state.view==='trends'){section.append(note('跨届村里比较须选择单一票种，以保留对应关系和独立分母。'));return}
 if(state.view==='results'){const search=el('input');search.id='villageSearch';search.type='search';search.placeholder='搜索候选人、地区、政党或编码';search.setAttribute('aria-label',search.placeholder);search.value=state.query;search.onchange=()=>{state.query=simplify(search.value.trim());ballotPages.clear();changed()};section.append(search)}
 for(const p of panels){const resultHost=el('section',undefined,'village-ballot-results');resultHost.dataset.villageResultBallot=p.ballot;resultHost.append(el('h3',p.label));section.append(resultHost);if(!p.data){resultHost.append(note(p.readError?'资料读取失败：'+p.readError:'当前范围暂无该票种村里资料。'));continue}const resultPanel={...p,host:resultHost};withPanel(resultPanel,()=>{if(state.view==='statistics')drawStats(p.rs,C.summary(p.rs));else drawResults(p.rs,p)})}
}

function electedMark(c){
 const status=C.electionStatus(c);
 if(status==='not-applicable')return '不适用';
 if(status==='unverified')return '待核';
 if(status==='not-elected')return '';
 const img=el('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;return img;
}
function electedCSV(c){return {elected:'是','not-elected':'否','not-applicable':'不适用',unverified:'待核'}[C.electionStatus(c)]}
function partyCell(c){const party=el('span',undefined,'village-result-party'),dot=el('span',undefined,'village-party-dot');dot.style.backgroundColor=color(c.party);dot.setAttribute('aria-hidden','true');const logo=typeof logoFor==='function'?logoFor(predictionParty(c.party)):'';if(logo){const img=el('img');img.src=logo;img.alt='';img.width=18;img.height=18;party.append(img)}else party.append(dot);party.append(document.createTextNode(c.party||'政党资料缺失'));return party}
function drawResults(rs,panel=null){
 const wrap=el('div',undefined,'village-result-list');host.append(wrap);
 const search=el('input');search.type='search';search.id='villageSearch';search.placeholder='搜索候选人、地区、政党或编码';search.setAttribute('aria-label',search.placeholder);search.value=state.query;search.onchange=()=>{state.query=simplify(search.value.trim());changed()};if(!panel)wrap.append(search);const q=state.query;if(q)rs=rs.filter(r=>[r.unit.county,r.unit.town,r.unit.name,r.unit.villageDisplayNote,r.unit.sourceCode,...r.rows.flatMap(c=>[villageCandidateName(c),c.party])].join(' ').includes(q));
 const listOnly=loaded.d.office==='national-assembly'&&loaded.d.ballot==='party';
 const headers=listOnly?['号次','政党或联盟','得票数','得票率']:['号次','候选人／名单','性别','选举时现任','政党','得票数','得票率','全选区正式当选'];
 const total=rs.reduce((n,r)=>n+r.rows.length,0),pageList=root.HistoryCore.groupedResultPages(rs,r=>r.unit.id,60,r=>r.rows.length),pages=Math.max(1,pageList.length);state.page=Math.max(0,Math.min(state.page,pages-1));
 const statePage=state.page,visible=pageList[state.page]||[];
 if(!visible.length){wrap.append(note('没有符合当前范围或搜索条件的统计单元。'));return}
 const tableWrap=el('div',undefined,'history-table-wrap village-table-wrap'),t=el('table',undefined,'history-candidate-table history-grouped-results village-grouped-table');
 const head=t.createTHead().insertRow();for(const title of headers){const th=el('th',title);th.scope='col';head.append(th)}
 for(const r of visible){
  const u=r.unit,b=t.createTBody(),tr=b.insertRow();tr.className='history-district-divider';
  const th=el('th');th.scope='rowgroup';th.colSpan=headers.length;
  const label=el('div',undefined,'history-group-label'),path=el('span',u.county+' · '+u.town,'history-group-parent'),name=button(u.name,()=>{chooseRange(u.county,u.townCode,rangeUnitId(u,panel?.ballot||loaded.d.ballot));requestAnimationFrame(()=>$('villageMap')?.scrollIntoView({block:'center'}))});
  name.classList.add('history-group-name');name.title='在地图中查看'+u.name;
  label.append(path,name);if(u.scopeReason==='published_station_scope_differs')label.append(el('span','公告与票表范围不同','history-group-meta'));if(u.scopeReason==='single_line_also_in_merged_scope')label.append(el('span','另有合并票，非完整村里','history-group-meta'));if(u.unitType==='combined')label.append(el('span','合并统计','history-group-meta'));
  if(context.office==='legislative'&&loaded.d.ballot==='regional'&&u.districtCode)label.append(el('span',villageDistrictLabel(u.districtCode,u.county),'history-group-meta'));
  label.append(el('span',num(r.rows.length)+' 条记录','history-group-count'));th.append(label);tr.append(th);
  const leaders=r.rows.filter(x=>u.statistics.valid_votes>0&&x.votes===r.rows[0]?.votes);
  for(const c of r.rows){
   const row=b.insertRow(),lead=leaders.some(x=>x.id===c.id),party=partyCell(c);
   const rate=el('span',pct(c.share),'village-rate-value');const bar=root.IslandMapLayout?.rateBar(c.share,color(c.party));
   const mark=electedMark(c);
   const info=candidateInfo(r,c);const values=listOnly?[c.number,party,num(c.votes),rate]:[c.number,info.name,info.gender||'—',info.incumbent===true?'现任':info.incumbent===false?'':'待核',party,num(c.votes),rate,mark];if(c.officialElected===true&&!c.listBallot)row.classList.add('history-elected-row');
   for(const [i,value] of values.entries()){const td=row.insertCell();if(value instanceof Node)td.append(value);else td.textContent=value??'—';if(i===1)td.className='village-candidate-name';if(listOnly?[2,3].includes(i):[5,6].includes(i))td.classList.add('history-number');if(i===(listOnly?3:6)&&bar){td.classList.add('history-share-cell');td.append(bar)}}
  }
  if(!r.rows.length){const cell=b.insertRow().insertCell();cell.colSpan=headers.length;cell.textContent='本统计单元暂无候选人票数记录。'}
 }
 tableWrap.append(t);wrap.append(tableWrap);
 const pager=el('div',undefined,'village-actions'),prev=button('上一页',()=>{if(panel)ballotPages.set(panel.ballot,statePage-1);else state.page--;draw()}),next=button('下一页',()=>{if(panel)ballotPages.set(panel.ballot,statePage+1);else state.page++;draw()});
 prev.id='villagePrevPage'+(panel?'-'+panel.ballot:'');next.id='villageNextPage'+(panel?'-'+panel.ballot:'');prev.disabled=state.page===0;next.disabled=state.page===pages-1;
 pager.append(prev,el('span',(state.page+1)+' / '+pages+' 页 · '+num(rs.length)+' 个统计单元 · '+num(total)+' 条记录'),next);
 if(pages>1){
  const jump=el('input');jump.type='number';jump.min='1';jump.max=String(pages);jump.value=String(statePage+1);
  jump.setAttribute('aria-label','跳转页码');jump.required=true;
  const go=()=>{
   if(!jump.reportValidity())return;
   const page=jump.valueAsNumber-1;
   if(panel)ballotPages.set(panel.ballot,page);else state.page=page;
   draw();$(prev.id)?.closest('.village-actions')?.previousElementSibling?.scrollIntoView({block:'start'});
  };
  jump.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
  pager.append(jump,button('跳转',go));
 }
 wrap.append(pager);
}
function drawStats(rs,s){if(!rs.length){host.append(note('当前范围暂无可汇总的原始统计单元，不视为零票。'));return}host.append(el('h3','当前范围投票统计'));table(host,['选举人数','投票人数','有效票','无效票','投票率','有效率'],[[num(s.registered_voters),num(s.ballots_cast),num(s.valid_votes),num(s.invalid_votes),pct(Number.isFinite(s.ballots_cast)&&s.registered_voters>0?100*s.ballots_cast/s.registered_voters:null),pct(Number.isFinite(s.valid_votes)&&s.ballots_cast>0?100*s.valid_votes/s.ballots_cast:null)]]);
 if(rs.some(r=>r.unit.statisticsCoverage==='partial_original'))host.append(note('原表有部分投票统计缺失；汇总仅在全部单元该字段已知时显示。得票及有效票仍独立核验。'));
 const singles=rs.filter(r=>r.unit.unitType==='village'&&!loaded.combined.has(r.unit.id)),scope=state.unknownTownshipScope,candidateMode=townshipCandidateMode(),vs=townshipLeadingSummary(singles,scope,state.metric),label=candidateMode?'候选人':'政党';host.append(el('h3',label+'领先村里数量与得票'),note('仅统计单村里；合并单元另列且不计村里数。有效村里 '+vs.valid+'，并列领先 '+vs.ties+'，零有效票 '+vs.zero+(vs.unknownZero?'，候选票为零但有效票原印缺失 '+vs.unknownZero:'')+'，无本票种选举人 '+vs.ineligible+(vs.pending?'，党籍资料不足待核 '+vs.pending:'')+'；比例分母为有效村里，未匹配地图的真实村里仍计入。'+(candidateMode?'按候选人实际得票，识别色不代表政党。':'领先采用同党候选人票数合计，不称为席次。')));
 const checks=el('div',undefined,'village-party-checks'),chart=svg('svg',{viewBox:'0 0 760 '+(60+vs.parties.length*38),role:'img','aria-label':label+'领先村里数量'});chart.append(svg('rect',{width:760,height:60+vs.parties.length*38,fill:'#fff'}));
 vs.parties.forEach((p,i)=>{const group=svg('g',{'data-village-party':p.party,tabindex:0}),y=30+i*38;group.append(svg('text',{x:10,y:y+12,'font-size':13,fill:'#233d39'},p.party),svg('rect',{x:190,y,width:(p.leadingShare||0)*3.5,height:18,fill:p.color||color(p.party)}),svg('text',{x:750,y:y+12,'text-anchor':'end','font-size':13,fill:'#233d39'},num(p.leading)+' 村里 · '+pct(p.leadingShare)));group.append(svg('title',{},p.party+'：'+num(p.leading)+' / '+vs.valid));group.onpointerenter=()=>group.setAttribute('opacity','.7');group.onpointerleave=()=>group.removeAttribute('opacity');chart.append(group);const label=el('label',undefined,'check'),input=el('input');input.type='checkbox';input.checked=true;input.onchange=()=>group.setAttribute('display',input.checked?'':'none');label.append(input,document.createTextNode(p.party));checks.append(label)});host.append(checks,mapControls(chart,[0,0,760,60+vs.parties.length*38]),chart);exports(chart,label+'领先村里统计');table(host,[candidateMode?'候选人':scope?'政党／未核党籍':'政党','得票数（单村里）','得票率','领先村里','占有效村里比例'],vs.parties.map(p=>[p.party,num(p.votes),pct(p.share),num(p.leading),pct(p.leadingShare)]));
}
function mapControls(g,base,labels){let box=[...base],drag=null;const bar=el('div',undefined,'village-actions'),sync=()=>{g.setAttribute('viewBox',box.join(' '));labels?.(box)};function zoom(f){const w=Math.max(base[2]/32,Math.min(base[2]*1.2,box[2]*f)),h=w*base[3]/base[2];box=[box[0]+(box[2]-w)/2,box[1]+(box[3]-h)/2,w,h];sync()}const reset=()=>{box=[...base];sync()};bar.setAttribute('role','group');bar.setAttribute('aria-label','地图或图表缩放');bar.append(button('＋ 放大',()=>zoom(.7)),button('－ 缩小',()=>zoom(1.4)),button('复位',reset));
 g.setAttribute('tabindex','0');g.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight Home');g.addEventListener('keydown',e=>{if(e.target!==g||e.ctrlKey||e.metaKey||e.altKey)return;const moves={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]};if(moves[e.key]){const [dx,dy]=moves[e.key];box=[box[0]+dx*box[2],box[1]+dy*box[3],box[2],box[3]];sync()}else if(e.key==='+'||e.key==='=')zoom(.7);else if(e.key==='-')zoom(1.4);else if(e.key==='Home')reset();else return;e.preventDefault()});
 g.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoom(e.deltaY>0?1.2:.8)},{passive:false});g.addEventListener('pointerdown',e=>{if(e.button!==0)return;suppress=false;drag={x:e.clientX,y:e.clientY,box:[...box],id:e.pointerId,moved:false}});g.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5){drag.moved=true;g.setPointerCapture?.(e.pointerId)}if(!drag.moved)return;const rect=g.getBoundingClientRect(),k=Math.min(rect.width/box[2],rect.height/box[3]);box=[drag.box[0]-dx/k,drag.box[1]-dy/k,drag.box[2],drag.box[3]];sync()});let suppress=false;const stop=()=>{suppress=!!drag?.moved;drag=null};g.addEventListener('pointerup',stop);g.addEventListener('pointercancel',stop);g.addEventListener('click',e=>{if(suppress){e.stopImmediatePropagation();suppress=false}},true);g.dataset.villageBaseBox=base.join(' ');return bar}
function labelTier(){return state.town?'village':context.county?'town':'county'}
function mapLabelItems(rows){const tier=labelTier(),groups=new Map();for(const r of rows){const u=r.unit,key=tier==='county'?u.county:tier==='town'?u.county+'|'+u.town:u.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
 return [...groups].map(([key,rs])=>{const u=rs[0].unit,fs=rs.map(r=>loaded.features.get(r.unit.id)),box=[Math.min(...fs.map(f=>f.box[0])),Math.min(...fs.map(f=>f.box[1])),Math.max(...fs.map(f=>f.box[2])),Math.max(...fs.map(f=>f.box[3]))],parent=tier==='county'?context.referenceCounties?.find(f=>f.name===u.county):tier==='town'?context.referenceTowns?.find(f=>f.county===u.county&&f.name===u.town):fs[0];let anchor=parent?.labelAnchor||parent?.center;
 if(!anchor||anchor[0]<box[0]||anchor[0]>box[2]||anchor[1]<box[1]||anchor[1]>box[3]){const cx=(box[0]+box[2])/2,cy=(box[1]+box[3])/2;const f=[...fs].sort((a,b)=>Math.hypot(a.center[0]-cx,a.center[1]-cy)-Math.hypot(b.center[0]-cx,b.center[1]-cy))[0];anchor=f.labelAnchor||f.center}
 return{key,tier,text:tier==='county'?u.county:tier==='town'?u.town:fs[0]?.reportingLevel==='town'?fs[0].name:u.name,box,x:anchor[0],y:anchor[1],county:u.county,town:u.townCode,unit:u.id}})}
// Same rotated Mercator radius as build_current_villages.py and the canvas.
// The inset locations are illustrative. Scale is local to each map, not between islands.
function drawVillageFurniture(group,b,px,layout=null){
 const w=b[2]*px,h=b[3]*px;
 if(!px||w<116||h<104){group.replaceChildren();return}
 const step=px*10000/6371.0088*(layout?Math.cosh((layout.projectionY-b[1]-b[3]/2)/10000):1),target=Math.min(layout?120:88,w*.24);
 const km=layout?root.ElectionCore.niceScaleDistance(step,target,Math.min(target*1.45,w*.38)):[.001,.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100].reduce((a,k)=>Math.abs(k*step-target)<Math.abs(a*step-target)?k:a);
 const length=km*step,ink='#365d49';
 group.setAttribute('transform','translate('+b[0]+' '+b[1]+') scale('+(1/px)+')');
 const north=svg('g',{'data-decoration':'north-arrow',transform:'translate('+(w-14)+' 15)'});
 north.append(svg('text',{'text-anchor':'middle','font-size':layout?13:11,fill:ink},'N'),svg('path',{d:'M0,3L-6,24L0,19L6,24Z',fill:ink,stroke:'#fff'}),svg('path',{d:'M0,5L0,18L5,22Z',fill:'#fff'}));
 const bar=svg('g',{'data-decoration':'scale-bar','data-distance-km':km,'data-length':length,'data-pixels-per-km':step,transform:'translate(7 '+(h-10)+')'});
 bar.append(svg('rect',{x:-4,y:-19,width:length+12,height:29,fill:'#fff',opacity:.88,rx:4}),
  svg('rect',{width:length,height:layout?5:4,fill:'#fff',stroke:ink}),svg('rect',{width:length/2,height:layout?5:4,fill:ink}),
  svg('text',{y:-5,'font-size':layout?13:11,fill:ink},km<1?Number((km*1000).toPrecision(4))+' 米':km+' 公里'));
 group.replaceChildren(north,bar);
}
const islandTitles=new Map([['连江县','马祖'],['金门县','金门'],['澎湖县','澎湖县']]);
function boundsOf(fs){return [0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...fs.map(f=>f.box[i])))}
// Position whole archipelagos without scaling or moving individual villages.
// Reserve a caption below the southernmost feature, including unfilled islands.
function islandLayout(extent,tier){
 const layouts=new Map();
 for(const [county,title] of islandTitles){
  const parts=extent.filter(f=>f.county===county);
  if(!parts.length)continue;
  const [l,t,r,b]=boundsOf(parts),w=r-l,h=b-t;
  if(tier!=='county'){
   const pad=Math.max(w,h,1)*(tier==='town'?.12:.03);
   layouts.set(county,{box:[l-pad,t-pad,r+pad,b+pad]});continue;
  }
  const canonical=typeof insetDefinitions==='function'?insetDefinitions().find(q=>q.county===county):null;
  const frame=C.canvasInsetBox(canonical?.box||[l-5,t-5,r+5,b+14],[l,t,r,b],0);
  // Keep the shared island frame and place the name inside its bottom band.
  // Reserve a real 23-unit caption band below the source geometry, even when
  // a shared canvas frame is too short; never move or rescale the islands.
  frame[3]=Math.max(frame[3],b+23);
  const exact=canonical&&frame.every((v,i)=>v===canonical.box[i]);
  layouts.set(county,{title,x:canonical?.label?.[0]??(frame[0]+frame[2])/2,y:(b+frame[3])/2,geometryBottom:b,box:frame,d:exact?canonical.d:undefined,extra:county==='金门县'&&exact?insetDefinitions().filter(q=>q.town==='乌坵乡'):[]});
 }
 return layouts;
}
// A geographic key identifies the same polygons, labels and index entries.
function villageIndexInteraction(g,index,paths){
 const groups=new Map();for(const p of paths.children){const key=p.dataset.villageRegionKey;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 let hovered='',focused='',current='';
 const nodes=key=>key?[...(groups.get(key)||[]),...g.querySelectorAll('[data-label-tier][data-scope-id="'+CSS.escape(key)+'"]'),...index.querySelectorAll('[data-village-index-key="'+CSS.escape(key)+'"]')]:[];
 function sync(force=false){const next=hovered||focused;if(!force&&next===current)return;for(const n of nodes(current))n.classList.remove('village-region-highlighted');current=next;for(const n of nodes(current))n.classList.add('village-region-highlighted')}
 function bind(node,key){
  node.addEventListener('pointerenter',()=>{hovered=key;sync()});
  node.addEventListener('pointerleave',()=>{if(hovered===key)hovered='';sync()});
  node.addEventListener('focusin',()=>{focused=key;sync()});
  node.addEventListener('focusout',()=>{if(focused===key)focused='';sync()});
 }
 for(const [key,ps] of groups)for(const p of ps)bind(p,key);
 return {bind,activate:key=>groups.get(key)?.[0]?.onclick(),refresh:()=>{if(focused&&!document.activeElement?.closest?.('[data-scope-id],[data-village-index-key],[data-village-region-key]'))focused='';sync(true)}};
}
function updateMapLabels(layer,g,items,b,islands,index,interaction,layout=null){layer.replaceChildren();const tier=layout?.tier||labelTier(),rect=g.getBoundingClientRect(),px=layout?.scale||Math.min((rect.width||800)/b[2],(rect.height||580)/b[3]),mobile=(rect.width||800)<600,size=layout?13:tier==='county'?(mobile?12:14):tier==='town'?(mobile?12:13):11,font=size/px,occupied=[],leaders=[];
 const overlaps=(a,c)=>a[0]<c[2]&&a[2]>c[0]&&a[1]<c[3]&&a[3]>c[1],width=b[2]*px,height=b[3]*px;
 drawVillageFurniture(g.querySelector('[data-village-furniture]'),b,px,layout);
 const focusedKey=index.contains(document.activeElement)?document.activeElement.dataset.villageIndexKey:null;
 index.replaceChildren();index.hidden=true;g.dataset.villageIndex='';
 if($('showLabels')?.checked===false){g.dataset.labelTier=tier;interaction.refresh();return}
 occupied.push([width-26,0,width,41],[0,height-31,layout?Math.min(width,Number(g.querySelector('[data-decoration="scale-bar"]')?.dataset.length||100)+25):Math.min(width*.27+20,125),height]);
 // Small administrative areas receive space first. Offsets stay short and capped;
 // dense village names are suppressed until zoom provides room, never given a forest of leaders.
 const captions=[];
 if(tier==='county')for(const [county,v] of islands){
  const [l,t,r,bot]=v.box;
  occupied.push([(l-b[0])*px,(t-b[1])*px,(r-b[0])*px,(bot-b[1])*px]);
  captions.push({tier,county,key:county,text:v.title,x:v.x,y:v.y,caption:true});
 }
 const omitted=[];
 const sorted=items.filter(item=>tier!=='county'||!islands.has(item.key)).sort((a,c)=>(a.box[2]-a.box[0])*(a.box[3]-a.box[1])-(c.box[2]-c.box[0])*(c.box[3]-c.box[1]));
 for(const item of [...captions,...sorted]){const ax=(item.x-b[0])*px,ay=(item.y-b[1])*px;if(ax<0||ax>width||ay<0||ay>height){if(tier!=='county')omitted.push(item);continue}if(tier==='village'&&((item.box[2]-item.box[0])*px<28||(item.box[3]-item.box[1])*px<13)){omitted.push(item);continue}
  const font=item.caption?Math.min(size/px,30):size/px;
  const w=Array.from(item.text).length*size+5,h=size+7;
  const inset=tier==='town'&&islands.get(item.county);
  const screenBox=box=>box.map((v,i)=>(v-b[i%2])*px);
  const frame=inset&&screenBox(inset.box);
  const [l,t,r,bot]=screenBox(item.box||[0,0,0,0]);
  const islandOffsets=inset?[
   [(l+r)/2-ax,bot-ay+h/2+3],[(l+r)/2-ax,t-ay-h/2-3],
   [r-ax+w/2+3,0],[l-ax-w/2-3,0]
  ].filter(([dx,dy])=>Math.hypot(dx,dy)<70):[];
  const offsets=tier==='village'?[[0,0]]:[...islandOffsets,[0,0],[0,-8],[0,8],[-10,0],[10,0],[-12,-10],[12,10],[12,-10],[-12,10],[0,-24],[0,24],[-28,0],[28,0],[-28,-24],[28,-24],[-28,24],[28,24],[0,-44],[0,44],[-60,0],[60,0],[-60,-24],[60,-24],[-60,24],[60,24],[-80,0],[80,0],[0,-62],[0,62],[-45,45],[45,-45],[-45,-45],[45,45]],placed=item.caption?{x:ax,y:ay,dx:0,dy:0,box:[ax-w/2,ay-h/2,ax+w/2,ay+h/2]}:offsets.map(([dx,dy])=>({dx,dy,x:ax+dx,y:ay+dy,box:[ax+dx-w/2,ay+dy-h/2,ax+dx+w/2,ay+dy+h/2]})).find(p=>(!frame||p.box[0]>=frame[0]&&p.box[1]>=frame[1]&&p.box[2]<=frame[2]&&p.box[3]<=frame[3])&&p.box[0]>=2&&p.box[1]>=2&&p.box[2]<=width-2&&p.box[3]<=height-2&&!occupied.some(a=>overlaps(a,p.box))&&!(tier==='county'&&items.some(other=>other!==item&&overlaps(p.box,[(other.x-b[0])*px-2,(other.y-b[1])*px-2,(other.x-b[0])*px+2,(other.y-b[1])*px+2])))&&(Math.hypot(p.dx,p.dy)<16||leaders.length<6)&&!leaders.some(l=>overlaps(l,p.box))&&(!p.dx&&!p.dy||!occupied.some(a=>overlaps(a,[Math.min(ax,p.x),Math.min(ay,p.y),Math.max(ax,p.x),Math.max(ay,p.y)]))));
  if(!placed){if(tier!=='county')omitted.push(item);continue}const x=b[0]+placed.x/px,y=b[1]+placed.y/px;
  if(Math.hypot(placed.dx,placed.dy)>=16){const leaderBox=[Math.min(ax,placed.x),Math.min(ay,placed.y),Math.max(ax,placed.x),Math.max(ay,placed.y)];leaders.push(leaderBox);layer.prepend(svg('path',{d:'M'+item.x+','+item.y+'L'+x+','+y,fill:'none',stroke:'#557966','stroke-width':.8,'stroke-opacity':.65,'vector-effect':'non-scaling-stroke','data-village-label-leader':item.key}))}
  const label=svg('text',{x,y,'font-size':font,'font-weight':tier==='village'?500:650,'text-anchor':'middle','dominant-baseline':'middle',fill:'#234738',stroke:'#fff','stroke-width':font*.27,'paint-order':'stroke','stroke-linejoin':'round','data-label-tier':tier,'data-scope-id':item.key,class:'village-map-label'},item.text);label.style.textAnchor='middle';
  label.setAttribute('tabindex','0');label.setAttribute('role','button');label.setAttribute('aria-label',(tier==='village'?'查看结果：':'查看地图：')+item.text);label.style.pointerEvents='auto';label.onclick=()=>interaction.activate(item.key);label.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();label.onclick()}};interaction.bind(label,item.key);occupied.push(placed.box);layer.append(label);
  if(item.caption){
   const {box:[left,top,right,bottom],geometryBottom}=islands.get(item.county);
   const strip=[left+3,geometryBottom+3,right-3,bottom-3];
   // The responsive CSS-pixel font can exceed the fixed map-coordinate caption strip.
   // Measure real SVG glyph bounds (including font fallback/baseline), then fit and center
   // within the strip without shifting the islands or altering the common canvas frame.
   if(layout){label.setAttribute('x',(strip[0]+strip[2])/2);label.setAttribute('y',(strip[1]+strip[3])/2);continue}
   let box=label.getBBox();
   const fitted=C.fitCaptionFont(font,box.width,box.height,strip[2]-strip[0],strip[3]-strip[1]);
   if(fitted<font){label.setAttribute('font-size',fitted);label.setAttribute('stroke-width',fitted*.27);box=label.getBBox()}
   label.setAttribute('x',x+(strip[0]+strip[2])/2-(box.x+box.width/2));
   label.setAttribute('y',y+(strip[1]+strip[3])/2-(box.y+box.height/2));
  }
 }
 // Prefer names; compact numbered labels are a second pass and never obscure names.
 if(tier!=='county'&&omitted.length){
  const rows=[];const all=omitted.slice().sort((a,b)=>a.y-b.y||a.x-b.x||a.key.localeCompare(b.key));let nextNumber=1;
  for(const item of omitted.sort((a,b)=>all.indexOf(a)-all.indexOf(b))){
   const n=nextNumber,ax=(item.x-b[0])*px,ay=(item.y-b[1])*px,w=String(n).length*(layout?8:7)+9,h=layout?19:16;
   const offsets=[[0,0],[0,-9],[0,9],[-9,0],[9,0],[-10,-10],[10,-10],[-10,10],[10,10],[0,-14],[0,14],[-14,0],[14,0]];
   const p=ax>=0&&ax<=width&&ay>=0&&ay<=height&&offsets.map(([dx,dy])=>({x:ax+dx,y:ay+dy,box:[ax+dx-w/2,ay+dy-h/2,ax+dx+w/2,ay+dy+h/2]})).find(p=>p.box[0]>=2&&p.box[1]>=2&&p.box[2]<=width-2&&p.box[3]<=height-2&&!occupied.some(a=>overlaps(a,p.box))&&!leaders.some(a=>overlaps(a,p.box)));
   if(p){const x=b[0]+p.x/px,y=b[1]+p.y/px,mark=svg('g',{'data-village-number':n,'data-label-tier':tier,'data-scope-id':item.key,role:'button',tabindex:0,'aria-label':'查看'+item.text+'的村里地图'});mark.style.pointerEvents='auto';mark.style.cursor='pointer';mark.append(svg('rect',{x:x-w/2/px,y:y-h/2/px,width:w/px,height:h/px,rx:3/px,fill:'#fff',stroke:'#476d59','stroke-width':.7,'vector-effect':'non-scaling-stroke'}),svg('text',{x,y,'font-size':(layout?13:11)/px,'font-weight':700,'text-anchor':'middle','dominant-baseline':'middle',fill:'#244c38'},n));mark.onclick=()=>interaction.activate(item.key);interaction.bind(mark,item.key);mark.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();mark.onclick()}};occupied.push(p.box);layer.append(mark);nextNumber++}
   rows.push({n:p?n:null,name:item.text,mapped:!!p,town:item.town,county:item.county,unit:item.unit,key:item.key});
  }
  rows.sort((a,b)=>(a.n??Infinity)-(b.n??Infinity)||a.name.localeCompare(b.name,'zh-CN'));const heading=el('h3','行政区索引表'),count=el('span',rows.length+'项','village-index-count'),grid=el('div',undefined,'village-index-grid');heading.append(count);index.append(heading,grid);
  for(const row of rows){const btn=button('',()=>interaction.activate(row.key));btn.className='village-index-entry';btn.append(el('strong',row.mapped?row.n:'—'),el('span',row.name));btn.title=row.mapped?'查看'+row.name:'当前缩放下未标注，点击查看'+row.name;btn.setAttribute('aria-label',(tier==='village'?'查看结果：':'查看地图：')+row.name);btn.dataset.villageIndexTown=row.town;btn.dataset.villageIndexKey=row.key;interaction.bind(btn,row.key);grid.append(btn)}
  g.dataset.villageIndex=JSON.stringify(rows.map(row=>(row.mapped?row.n+' ':'未标注：')+row.name));index.hidden=false;
 }
 if(focusedKey)[...index.querySelectorAll('[data-village-index-key]')].find(n=>n.dataset.villageIndexKey===focusedKey)?.focus({preventScroll:true});
 interaction.refresh();g.dataset.labelTier=tier}
function villageOverview(rs){
 const s=C.overviewMetrics(rs),rail=el('aside',undefined,'map-data-rail village-map-rail');rail.setAttribute('aria-label','选举概况与图例');
 const summary=el('section',undefined,'map-rail-summary'),cards=el('div',undefined,'history-overview-cards'),town=loaded.units.find(u=>u.townCode===state.town)?.town,unit=loaded.units.find(u=>u.id===state.unit)?.name;
 summary.append(el('h3','选举概况'),el('p',[context.county||'所有县市',town,unit].filter(Boolean).join(' · ')+' · '+context.year+'年 · '+officeLabel(loaded.d)+' · 已收录范围','map-rail-scope'));
 const metric=(name,value,group='participation',extra='')=>{const card=el('article',undefined,'history-overview-card');card.dataset.group=group;card.append(el('span',name),el('strong',value));if(extra)card.append(el('small',extra));cards.append(card)};
 metric('选举人数',rs.length?num(s.registered_voters):'—','people');metric('投票人数',rs.length?num(s.ballots_cast):'—','people');
 metric('投票率',pct(s.turnout));metric('有效率',pct(s.validRate));
 metric('有效票',rs.length?num(s.valid_votes):'—');metric('无效票',rs.length?num(s.invalid_votes):'—');
 metric('已收录村里',num(s.singles),'coverage',num(s.combined)+' 个合并统计单元'+(s.unresolved?' · '+num(s.unresolved)+' 个待确认统计单元':''));
 const extra=root.IslandMapLayout?.decorateMetrics(cards);
 summary.append(cards);if(rs.some(r=>r.unit.statisticsCoverage==='partial_original'))summary.append(note('部分投票统计未列，缺失字段不视为0。'));let more;if(extra){more=button('展开全部指标',()=>{const open=summary.classList.toggle('map-rail-all-metrics');more.setAttribute('aria-expanded',String(open));more.textContent=open?'收起次要指标':'展开全部指标'});more.classList.add('map-rail-more');more.setAttribute('aria-expanded','false');}
 const detail=button('查看选举概况 ↓',()=>{state.view='statistics';changed();$('villageResultsSection')?.scrollIntoView({block:'start'})});detail.classList.add('map-rail-detail');summary.append(detail);if(more)summary.append(more);rail.append(summary);return rail;
}
function villageMapFrame(rs,panel=null){
 const layout=el('div',undefined,'village-map-layout'),main=el('div',undefined,'village-map-main'),frame=el('div',undefined,'village-map-frame'),toolbar=el('div',undefined,'village-map-toolbar'),back=panel?null:backActions(),rail=villageOverview(rs);
 if(back)toolbar.append(back);const badge=el("span",compactBoundaryLabel(),"village-boundary-badge");badge.dataset.villageReferenceNotice="true";toolbar.append(badge);const tally=compactTallyLabel();if(tally)toolbar.append(el("span",tally,"village-tally-badge"));frame.append(toolbar);main.append(frame);layout.append(main);if(panel)panel.rail=rail;else layout.append(rail);host.append(layout);return{layout,main,frame,toolbar,rail};
}
const VILLAGE_STATUS={
 ineligible:{label:'无该票种选举人',color:'#c7cdd5'},
 'zero-votes':{label:'零有效票',color:'#f5f2e8'},
 'zero-candidate-votes':{label:'候选票为零，原有效票缺失',color:'#e3e7e9'},
 'not-applicable':{label:'指定对象不适用',color:'#eee6f4'},
 'undefined-rate':{label:'比率不适用',color:'#ead8c3'},
 'missing-rate':{label:'投票统计缺失（未核实）',color:'#e5e7eb'},
 'party-unknown':{label:'党籍资料不足，政党领先待核',color:'#ddd8d1'},
 outside:{label:'本票表未覆盖的乡镇市区',color:'#f1f3f2'},
 unallocated:{label:'无可靠参考匹配',color:'#d9dfdc'}
};
// The legend describes the very same units and objects as the map. Only
// single villages count as villages; combined or unresolved units stay separate.
// Use the same verified running-mate catalogue as county and township legends.
function villageCandidateName(c){
 return loaded?.d.office==='president'&&!c.listBallot?root.HistoryPresidential.ticketName(loaded.d.year,c.name):c.name;
}
function villageResultName(r,c){
 if(!c)return '';
 if(state.basis==='candidate')return villageCandidateName(c);
 const members=r.rows.filter(x=>x.party===c.party);
 return members.length===1?villageCandidateName(members[0]):c.name;
}
function mayorNationalPartyLegend(){return loaded?.d.office==='mayor'&&!context.county&&!state.candidate}
// Council and township executive legends follow the party-only township legend,
// regardless of ranking basis. Candidate details and map winners remain unchanged.
function villagePartyOnlyLegend(){return ['council','township','national-assembly'].includes(loaded?.d.office)||loaded?.d.office==='legislative'&&!regionalLegislativeCandidateScope()}
function villageLegendName(r,c){
 if(!c)return '';
 if(townshipCandidateMode())return villageCandidateName(c)+'｜'+c.party;
 if(villagePartyOnlyLegend()||mayorNationalPartyLegend())return c.party;
 if(loaded.d.ballot==='party'||c.listBallot)return c.party;
 if(state.basis==='candidate')return villageCandidateName(c)+'｜'+c.party;
 const members=r.rows.filter(x=>x.party===c.party);
 return members.length===1?villageCandidateName(members[0])+'｜'+c.party:c.party+'｜同党候选人合计';
}
function villageLegendKey(r,c){if(townshipCandidateMode())return c.id;return state.basis==='candidate'&&!c.listBallot&&!mayorNationalPartyLegend()&&!villagePartyOnlyLegend()?c.id:villageLegendName(r,c)}
function villageLegendLeaders(r){return [...new Map(r.leaders.map(c=>[villageLegendKey(r,c),c])).values()]}
function villageLegendGroup(groups,r,c,leading=false,tie=false,includeOnly=false){
 const name=villageLegendName(r,c),key=villageLegendKey(r,c);if(!name||!key)return;
 if(!groups.has(key))groups.set(key,{key,name,party:townshipCandidateMode()?null:c.party,color:townshipCandidateMode()?townshipCandidateColor(c.id):color(c.party),leading:0,combined:0,other:0,available:{village:0,combined:0,unresolved:0},ties:{village:0,combined:0,unresolved:0}});
 if(includeOnly)return;
 const g=groups.get(key),type=loaded.combined.has(r.unit.id)||r.unit.unitType==='combined'?'combined':r.unit.unitType==='village'?'village':'unresolved';g.available[type]++;
 if(tie){g.ties[type]++;return}
 if(!leading)return;
 if(type==='village')g.leading++;
 else if(type==='combined')g.combined++;
 else g.other++;
}
function villageLegendCaption(g,selectedObject,totals){
 const counts=(values,suffix)=>[['village','村里'],['combined','合并统计单元'],['unresolved','待确认统计单元']].filter(([key])=>values[key]>0).map(([key,label])=>num(values[key])+' 个'+label+suffix);
 return [g.name,...(selectedObject?counts(g.available,'有数据'):[]),num(g.leading)+(state.metric==='candidate'?' 个村里最高票候选人属该党':' 个村里领先'),...(g.combined?[num(g.combined)+' 个合并统计单元领先']:[]),...(g.other?[num(g.other)+' 个待确认统计单元领先']:[]),...counts(g.ties,'并列领先'),...(Number.isFinite(totals?.share(g.key))?[pct(totals.share(g.key))]:[])].join(' · ');
}
function applyAppearance(){
 for(const g of document.querySelectorAll('#villageMap,[data-village-ballot-map]'))for(const p of g.querySelectorAll('[data-village-outline],[data-village-boundary-tier]')){
  const tier=p.dataset.villageBoundaryTier||'village',style=boundaryStyle(tier);
  p.setAttribute('stroke',style.color);p.setAttribute('stroke-width',style.width);p.style.stroke=style.color;p.style.strokeWidth=style.width;
 }
}
function villageAppearance(){
 if(typeof syncBorderControls==='function')syncBorderControls();
}
function appendReferenceBoundaries(g,rows,islands){
 const counties=new Set(rows.map(r=>r.unit.county)),towns=new Set(rows.map(r=>r.unit.county+'|'+r.unit.town));
 const layer=svg('g',{'pointer-events':'none','aria-hidden':'true'});
 for(const [tier,features] of [['county',context.referenceCounties],['town',context.referenceTowns],['district',context.referenceDistricts]]){
  for(const f of features||[]){
   const county=f.county||f.name;if(!counties.has(county)||!f.d)continue;
   if(tier==='town'&&state.town&&!towns.has(county+'|'+f.name))continue;
   if(tier==='district'&&(f.electorate||'regional')!==loaded.d.ballot)continue;
   const style=boundaryStyle(tier);
   layer.append(svg('path',{d:f.d,transform:islands.get(county)?.shift||'',fill:'none',stroke:style.color,'stroke-width':style.width,'vector-effect':'non-scaling-stroke','data-village-boundary-tier':tier}));
  }
 }
 g.append(layer);
}
// Standalone overlay only: Village_Sanhe.shp in the 2026-11-26 NLSC archive.
function drawSanheReference(frame,rs,panel){
 const dated=loaded.d.year===2024;
 if(state.town!=='10013280'||panel)return false;
 if(dated){
  if(!['president-regional','legislative-regional','legislative-party','legislative-plains','legislative-mountain'].includes(loaded.d.office+'-'+loaded.d.ballot))return false;
 }else if(loaded.d.year!==2026||
    !['mayor','council','township'].includes(loaded.d.office))return false;
 const row=rs.find(({unit:u})=>u.unitType==='village'&&u.countyCode==='10013'&&u.townCode==='10013280'&&u.nameOfficial==='三和村'&&dateFor(u)===(dated?'2024-01-13':'2026-11-28'));
 if(!row)return false;
 if(dated&&(row.unit.id!=='10:013:01:280:0006'||row.unit.sourceCode!=='100132800006'||row.unit.verification!=='source_and_parent_reconciled'||loaded.features.has(row.unit.id)))return false;
 const regional=loaded.d.ballot==='regional';
 const b=loaded.d.ballot, u=row.unit;
 const indigenous=loaded.d.office==='council'&&['plains','mountain'].includes(b)&&
  u.id===('2026-11-28:council:10013:'+(b==='plains'?'08':'10')+':瑪家鄉:三和村')&&u.cecVillageId==='006'&&
  loaded.shards.some(s=>s.countyCode==='10013'&&s.ballot===b&&s.coverageScope==='pt681_'+b+'_disjoint_verified_villages'&&s.units.some(x=>x.id===u.id));
 if(!dated&&!regional&&!indigenous)return false;
 const r=C.result(row.unit,loaded.candidates),winner=r.leaders.length===1?r.leaders[0]:null;
 const legend=winner?(winner.listBallot?winner.name:villageCandidateName(winner)+'（'+winner.party+'）')+'领先：'+num(winner.votes)+' 票':r.leaders.length?'候选人并列领先':'无有效票';
 const noteText=dated?'国土测绘中心 2023-03-17 乡镇界线附图，仅取玛家乡飞地。与邻乡重叠，仅供定位，不代表当届法定界线。':'国土测绘中心 2026-11-26 村里图资附图。此范围与邻村重叠，仅供定位，不代表当届法定界线；不替换主图或变更票数。';
 const section=el('section',undefined,'map-rail-summary');section.id=dated?'villageSanhe2024Reference':'villageSanheReference';
 const title=el('h3',dated?'三和村飞地参考图 · '+officeLabel(loaded.d):'三和村飞地参考图');title.id='villageSanheReferenceTitle';section.setAttribute('aria-labelledby',title.id);
 const picture=svg('svg',{viewBox:'0 0 246 164',width:246,height:164,role:'img','aria-label':'三和村飞地参考范围，'+legend});
 picture.style.maxWidth='100%';picture.style.height='auto';
 const fill=winner?color(winner.party):VILLAGE_STATUS.unallocated.color;
 picture.append(svg('title',{},'三和村飞地参考范围'),svg('desc',{},noteText+' '+legend),
  svg('path',{d:dated?'M183.06,20.68L176.01,8.28L158.45,11.16L132.26,31.56L132.94,31.72L133.48,31.83L134.11,31.78L134.50,32.02L134.99,32.08L135.13,32.39L135.57,32.65L143.63,46.11L143.68,46.20L142.91,46.37L132.84,48.57L128.52,49.52L68.53,63.07L66.53,65.24L63.87,66.82L50.44,74.61L50.44,78.21L46.18,79.08L45.25,79.80L10.00,112.53L16.38,119.74L48.71,155.72L54.43,152.33L55.35,152.24L71.45,150.60L124.40,128.25L163.77,122.19L200.75,95.23L216.71,90.76L236.00,79.65L207.04,47.40Z':'M181.36,20.28L174.38,8.0L157.0,10.86L131.06,31.06L131.74,31.21L132.27,31.32L132.89,31.27L133.28,31.5L133.77,31.57L133.9,31.87L134.34,32.13L142.32,45.46L142.38,45.55L141.61,45.72L131.64,47.9L127.36,48.84L67.96,62.26L65.98,64.4L63.35,65.97L50.04,73.68L50.04,77.25L45.83,78.11L44.9,78.82L10.0,111.23L16.32,118.37L48.33,154.0L53.99,150.64L54.9,150.55L70.85,148.93L123.28,126.8L162.26,120.8L198.88,94.1L214.69,89.67L233.79,78.68L205.11,46.74Z',fill,stroke:'#34483d','stroke-width':1.25,'stroke-dasharray':'4 3','vector-effect':'non-scaling-stroke'}));
 const cite=el('a','图资来源 ↗');cite.href=dated?'https://data.gov.tw/dataset/7441':'https://data.gov.tw/dataset/7438';cite.target='_blank';cite.rel='noopener';
 section.append(title,picture,note(legend+'。'),note(noteText),cite,button('查看三和村票表',()=>openVillageResult(r)));
 section.append(button('导出三和村参考图 SVG',()=>{
  const {out}=root.HistoryExport.decorate(picture.cloneNode(true),{title:title.textContent,legend:[{label:legend,color:fill}],notes:[noteText]});
  download(new XMLSerializer().serializeToString(out),(dated?'2024-'+loaded.d.ballot+'-':'2026-')+loaded.d.office+'-三和村飞地参考图.svg','image/svg+xml;charset=utf-8');
 }));
 frame.append(section);return true;
}
function drawMap(rs,controls,panel=null,scopeNotes=document.createDocumentFragment()){
 if(rs.some(r=>loaded.features.get(r.unit.id)?.reconstructed))
  scopeNotes.append(note((rs.some(r=>loaded.features.get(r.unit.id)?.archiveReference)?'含台中市1996年原典藏图层。':'历史重建参考图。')+'仅显示能核对范围的统计单元，空白地区不代表零票。'+
   (rs.some(r=>r.unit.countyCode==='09007'&&loaded.combined.get(r.unit.id)?.reportingLevel==='town')?'东引乡按全乡合计显示，不拆分中柳村和乐华村。':'')));
 if(rs.some(r=>r.unit.countyCode==='10020'&&loaded.combined.get(r.unit.id)?.reportingLevel==='town'))
  scopeNotes.append(note((loaded.d.year===2008?'建国里、大业里边界未核，图形留白。':'')+'嘉义市东区、西区各按全区合计显示。区内各里没有单独得票，颜色仅表示全区结果。'));
 villageAppearance(controls);
 if(!panel){
 select(controls,'地图显示内容','villageMetric',[['party',villagePartyOnlyLegend()?'得票领先政党':regionalLegislativeCandidateScope()?'得票领先候选人':'村里领先'],...(villageDualLeadingMetrics()?[['candidate','最高票候选人所属政党']]:[]),...(state.unknownTownshipScope?[['candidateLead','得票领先候选人（党籍未核）']]:[]),['share','得票率'],['votes','得票数'],['turnout','投票率'],['validRate','有效率']],state.metric,v=>{state.metric=v;state.metricExplicit=true;if(['party','candidate','candidateLead'].includes(v)){state.candidate='';state.party=''}changed()});
 if(['share','votes'].includes(state.metric)){const ids=new Set(rs.flatMap(r=>r.rows.map(x=>x.id))),pool=[...loaded.candidates.values()].filter(c=>ids.has(c.id)||c.id===state.candidate||state.party&&c.party===state.party);if(state.basis==='candidate')select(controls,'候选人／名单','villageCandidate',[['','当地最高票'],...pool.map(c=>[c.id,villageCandidateName(c)+' · '+c.party])],state.candidate,v=>{state.candidate=v;changed()});else select(controls,'政党','villageParty',[['','当地最高票政党'],...[...new Set(pool.map(c=>c.party))].filter(p=>!state.unknownTownshipScope||p!==TOWNSHIP_UNKNOWN_PARTY).map(p=>[p,p])],state.party,v=>{state.party=v;changed()})}
 }
 const tier=labelTier();const keys=el('p','键盘聚焦地图后，方向键移动，加号或减号缩放，Home 复位。','village-sr-only');keys.id='villageMapKeyboardHelp'+(panel?'-'+panel.ballot:'');host.append(keys);
 const {main,frame,toolbar,rail}=villageMapFrame(rs,panel),mapRows=rs.filter(r=>loaded.features.has(r.unit.id));if(!mapRows.length){frame.append(note('当前范围没有可靠的参考地图匹配；原始票表仍可查询。'));drawSanheReference(frame,rs,panel);return}
 const fs=mapRows.map(r=>loaded.features.get(r.unit.id)),mappedIds=new Set(fs.flatMap(x=>x.memberIds||[x.id])),outline=(!state.town&&!state.unit?[...loaded.countyGeometry.values()].flat().filter(f=>!mappedIds.has(f.id)):[]),extent=panel?.extent?.length?panel.extent:[...fs,...outline],islands=islandLayout(extent,tier),
  box=boundsOf([...extent.filter(f=>!islands.has(f.county)),...islands.values()]),pad=Math.max(box[2]-box[0],box[3]-box[1])*(tier==='county'?.075:islands.size?.15:.04),base=[box[0]-pad,box[1]-pad,box[2]-box[0]+pad*2,box[3]-box[1]+pad*2];
 const g=svg('svg',{id:panel&&!panel.first?'villageMap-'+panel.ballot:'villageMap',...(panel?{'data-village-ballot-map':panel.ballot}:{}),viewBox:base.join(' '),role:'group','aria-label':'村里选举结果参考地图'+(panel?' · '+panel.label:''),'aria-describedby':keys.id,'font-family':'Microsoft YaHei,sans-serif'}),defs=svg('defs'),paths=svg('g'),labels=svg('g',{'pointer-events':'none','data-village-label-layer':''}),detail=el('div',tier==='county'?'点击县市进入乡镇市区范围。':tier==='town'?'点击乡镇市区进入村里范围。':'点击村里查看候选人及投票统计。','village-detail');detail.id='villageDetail'+(panel?'-'+panel.ballot:'');detail.setAttribute('role','status');
 const leadingMap=['party','candidate','candidateLead'].includes(state.metric),models=mapRows.map(r=>townshipLeadingMetric(r,state.metric,state.unknownTownshipScope,state.party)),vals=models.map(m=>m.value).filter(Number.isFinite),max=state.metric==='votes'?Math.max(1,...vals):state.metric==='share'?root.ElectionCore.shareCeiling(vals):100,legend=new Map(),statuses=new Map(),tieBand=Math.max(base[2],base[3])/125,gradientParties=new Map(),participation=['turnout','validRate'].includes(state.metric),selectedObject=!!(state.candidate||state.party)&&!leadingMap;
 const rememberStatus=(key,entry)=>statuses.set(key,entry);let mapSelected=selected;
 for(const [i,r] of mapRows.entries()){const f=loaded.features.get(r.unit.id),c=r.chosen,model=models[i],tied=model.ties||(!participation&&!state.party&&!state.candidate&&!model.status?C.tieParties(r):[]),tieColors=tied.map(id=>({id,color:townshipCandidateMode()?townshipCandidateColor(id):leadingMap?color(id):root.ElectionCore.shade(color(id),model.value,0,max,state.metric)})),status=VILLAGE_STATUS[model.status];
  if(status)rememberStatus(model.status,status);
  const groups=leadingMap?legend:gradientParties,actualTie=!!tied.length&&!status,tiedNames=actualTie?[...new Set(villageLegendLeaders(r).map(x=>villageLegendName(r,x)))]:[];
  if(!participation&&!status){if(actualTie){for(const leader of villageLegendLeaders(r))villageLegendGroup(groups,r,leader,false,true)}else if(c){const amongLeaders=r.leaders.some(leader=>state.basis==='party'?leader.party===c.party:leader.id===c.id),leading=r.leaders.length===1&&amongLeaders;villageLegendGroup(groups,r,c,leading,selectedObject&&r.leaders.length>1&&amongLeaders)}}
  if(actualTie&&leadingMap)rememberStatus(JSON.stringify(tiedNames),{label:'并列领先（'+tiedNames.join('、')+'）',tieColors});
  const hue=status?status.color:participation?'#357960':townshipCandidateMode()?townshipCandidateColor(model.candidateId):color(model.party);
  if(!status&&participation&&Number.isFinite(model.value)){const name=state.metric==='turnout'?'投票率':'有效率';gradientParties.set(name,{name,color:hue});}
  const bin=!leadingMap&&!status?root.ElectionCore.band(hue,model.value,0,max,state.metric):null;
  if(tied.length&&bin){
   rememberStatus(JSON.stringify([tiedNames,bin.start]),{label:'并列领先（'+tiedNames.join('、')+'） · '+bin.label,tieColors});
  }
  const description=(f.locationOnly?'同名参考定位，当届边界未核实 · ':'')+r.unit.county+' · '+(f.reportingLevel==='town'?f.name:r.unit.town+r.unit.name+(f.memberIds?'（合并统计，不拆票）':''))+' · '+(status?.label||detailText(r))+(bin?' · '+bin.label:'');
  const fill=status?status.color:tied.length?localTiePatternFill(defs,tieColors,tieBand):leadingMap?hue:bin.color,p=svg('path',{d:f.d,fill,stroke:boundaryStyle('village').color,'stroke-width':boundaryStyle('village').width,'data-village-outline':'','vector-effect':'non-scaling-stroke','fill-rule':'evenodd',tabindex:tier==='village'?0:-1,'data-unit':r.unit.id,'data-village-region-key':tier==='county'?r.unit.county:tier==='town'?r.unit.county+'|'+r.unit.town:r.unit.id,role:'button','aria-label':description});if(f.locationOnly){p.dataset.locationOnly='true';p.setAttribute('fill-opacity','.72')}if(f.reconstructed)p.dataset.reconstructed='true';if(f.memberIds)p.dataset.combinedMembers=f.memberIds.length;if(f.reportingLevel==='town')p.dataset.reportingLevel='town';
  const inset=islands.get(f.county);
  if(inset){p.dataset.island=f.county;
   if(inset.shift)p.setAttribute('transform',inset.shift)}
  if(bin)p.setAttribute('data-village-band',bin.label);p.append(svg('title',{},description));p.onclick=()=>{if(tier!=='village'){chooseRange(r.unit.county,tier==='town'?r.unit.townCode:'');return}mapSelected=r.unit.id;if(!panel)selected=mapSelected;for(const q of paths.children)q.classList.toggle('village-selected',q.dataset.unit===mapSelected);const open=()=>{showDetail(detail,r);openVillageResult(r)};if(panel)withPanel(panel,open);else open()};p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();p.onclick()}};p.onfocus=p.onpointerenter=()=>{if(!mapSelected)detail.textContent=description};paths.append(p);if(r.unit.id===selected){p.classList.add('village-selected');showDetail(detail,r)}}
 const frames=svg('g',{'pointer-events':'none','aria-hidden':'true'});
 for(const [county,{box:[l,t,r,b],d,extra=[]}] of islands){frames.append(d?svg('path',{d,'data-inset-county':county,...INSET_FRAME_STYLE}):svg('rect',{'data-inset-county':county,x:l,y:t,width:r-l,height:b-t,rx:0,...INSET_FRAME_STYLE}));for(const q of extra){const [x,y,x2,y2]=q.box;frames.append(svg('rect',{'data-inset-town':q.town,x,y,width:x2-x,height:y2-y,rx:0,...INSET_FRAME_STYLE}))}}
 const unfilled=svg('g',{'pointer-events':'none','aria-hidden':'true'});
 const coveredTowns=new Set(loaded.units.map(u=>u.county+'|'+u.town));
 for(const f of outline){
  const kind=f.town&&!coveredTowns.has(f.county+'|'+f.town)?'outside':'unallocated';
  rememberStatus(kind,VILLAGE_STATUS[kind]);
  unfilled.append(svg('path',{d:f.d,transform:islands.get(f.county)?.shift||'',fill:VILLAGE_STATUS[kind].color,stroke:boundaryStyle('village').color,'stroke-width':boundaryStyle('village').width,'data-village-outline':'','vector-effect':'non-scaling-stroke','fill-rule':'evenodd'}));
 }
 g.append(defs,frames,unfilled,paths);appendReferenceBoundaries(g,mapRows.filter(r=>!loaded.features.get(r.unit.id)?.reconstructed),islands);g.append(labels,svg('g',{'data-village-furniture':'','pointer-events':'none','aria-hidden':'true'}));
 const index=el('section',undefined,'village-admin-index');index.hidden=true;index.setAttribute('aria-label','行政区索引');
 const interaction=villageIndexInteraction(g,index,paths),labelItems=mapLabelItems(mapRows),updateLabels=b=>updateMapLabels(labels,g,labelItems,b,islands,index,interaction);
 toolbar.append(mapControls(g,base,updateLabels));frame.append(g);drawSanheReference(frame,rs,panel);main.append(detail);requestAnimationFrame(()=>{if(g.isConnected)updateLabels(base)});if(root.ResizeObserver){let frame=0;const observer=new ResizeObserver(()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(g.isConnected)updateLabels(g.getAttribute('viewBox').split(/\s+/).map(Number))})});observer.observe(g);mapLabelObservers.push(observer)}
 const legendCard=el('section',undefined,'map-rail-summary village-legend-card'),leg=el('div',undefined,'village-legend');leg.setAttribute('aria-label','地图图例');legendCard.append(el('h3',context.year+' '+officeLabel(loaded.d)+'选举结果'),leg);rail.append(legendCard,index);
 const sorted=groups=>[...groups.values()].sort((a,b)=>(b.leading||0)-(a.leading||0)||a.name.localeCompare(b.name,'zh-CN'));
 const totals=C.legendVoteTotals(rs,townshipCandidateMode()?'candidate':villagePartyOnlyLegend()?'party':state.basis,villageLegendKey);
 if(townshipCandidateMode()){for(const r of rs)for(const c of r.rows)villageLegendGroup(legend,r,c,false,false,true);legendCard.append(note('候选人识别色不代表政党；党籍资料缺失保留待核。'));}
 if(loaded.d.office==='mayor'&&context.county&&state.metric==='party')for(const r of rs)for(const c of r.rows)villageLegendGroup(legend,r,c,false,false,true);
 const located=fs.filter(f=>f.locationOnly).length;
 if(located)rememberStatus('locationOnly',{label:'浅色区域含 '+located+' 个同名参考定位，当届边界未核实',color:'#9aa8a5'});
 const entries=sorted(legend).map(g=>({label:villageLegendCaption(g,selectedObject,totals),name:g.name,party:g.party,key:g.key,detail:villageLegendCaption(g,selectedObject,totals).slice(g.name.length+3),color:g.color})).concat([...statuses.values()]);
 const bandGroups=[];
 if(leadingMap&&totals.total>0&&legend.size&&!(!townshipCandidateMode()&&state.unknownTownshipScope&&rs.some(r=>townshipPartyLeadershipPending(r,state.unknownTownshipScope,'party')))){
  const bar=el('div',undefined,'village-vote-composition'),track=el('div',undefined,'village-vote-track');bar.append(el('div','得票率','village-vote-label'),track);
  if(!townshipCandidateMode()&&(villagePartyOnlyLegend()||mayorNationalPartyLegend()||loaded.d.ballot==='party')){
   const segments=root.HistoryCore.voteLegendComposition(rs.flatMap(r=>r.rows),sorted(legend).map(g=>({party:g.party,name:''})));
   for(const s of segments){const rem=s.entry?null:root.HistoryCore.voteLegendRemainders([s])[0],part=el('span');part.style.flexBasis=s.share+'%';part.style.background=s.entry?color(s.entry.party):rem.color;part.title=(s.entry?s.entry.party:rem.label)+'（'+pct(s.share)+'）';track.append(part);if(rem)entries.push({label:rem.text,color:rem.color});}
  }else{let used=0;for(const g of sorted(legend)){const share=totals.share(g.key);if(!(share>0))continue;used+=share;const part=el('span');part.style.flexBasis=share+'%';part.style.background=g.color;part.title=g.name+'（'+pct(share)+'）';track.append(part)}if(used<100-1e-8){const part=el('span');part.style.flexBasis=(100-used)+'%';part.style.background='#b4bcb8';part.title='其他得票（'+pct(100-used)+'）';track.append(part);entries.push({label:part.title,color:'#b4bcb8'})}}
  leg.append(bar);
 }
 for(const group of sorted(gradientParties)){
  const label=participation?group.name:villageLegendCaption(group,selectedObject,totals),hue=group.color;
  const row=el('div',undefined,'village-gradient-row'),scale=svg('svg',{viewBox:'0 0 360 36',class:'village-band-scale',role:'img','aria-label':label+' · '+({share:'得票率（%）',votes:'得票数（票）',turnout:'投票率（%）',validRate:'有效率（%）'}[state.metric])});
  const range={min:0,max};
  row.append(el('strong',label),scale);
  root.ElectionCore.drawBands(svg,scale,hue,range,state.metric,1,1,358,17,14,{'data-village-band-party':label});
  leg.append(row);bandGroups.push({label,hex:hue,range,metric:state.metric});
 }
 for(const entry of entries){const item=el('span',entry.name?undefined:entry.label),dot=el('i');if(entry.name){const label=el('div',undefined,'village-legend-candidate'),logo=typeof logoFor==='function'&&entry.party?logoFor(predictionParty(entry.party)):'';if(logo){const img=el('img');img.src=logo;img.alt='';img.width=18;img.height=18;img.className='village-legend-logo';item.append(img)}label.append(el('strong',entry.name),el('small',entry.detail));item.append(label)}dot.setAttribute('aria-hidden','true');
  if(entry.tieColors?.length){const colors=entry.tieColors.map(x=>x.color);dot.style.background=colors.length===1?colors[0]:'repeating-linear-gradient(135deg,'+colors.map((c,i)=>c+' '+i*4+'px '+(i+1)*4+'px').join(',')+')'}
  else dot.style.background=entry.color;
  item.prepend(dot);leg.append(item)
 }
 if(!entries.length&&!bandGroups.length)leg.append(note('当前范围无可绘制的指标。'));
 const projectionY=state.town&&loaded.units.find(u=>u.townCode===state.town)?.town==='乌坵乡'?175:({'澎湖县':500,'金门县':190,'连江县':80}[context.county]||300);
 const prepareMap=(copy,layout)=>{copy.setAttribute('data-export-village-map','');updateMapLabels(copy.querySelector('[data-village-label-layer]'),copy,labelItems,layout.viewBox,islands,el('section'),{bind(){},activate(){},refresh(){}},{...layout,tier,projectionY})};
 exports(g,'村里'+({party:'政党领先',candidate:'最高票候选人所属政党',candidateLead:'候选人领先（识别色不代表政党）',share:'得票率',votes:'得票数',turnout:'投票率',validRate:'有效率'}[state.metric]),entries,panel?null:main,bandGroups,prepareMap);if(panel)panel.builder=preparedBuilder;
}
function value(r){return state.metric==='turnout'?r.turnout:state.metric==='validRate'?r.validRate:state.metric==='votes'?r.chosen?.votes:r.chosen?.share}
function detailText(r){if(r.status==='ineligible')return '原表选举人数为0，无该票种选举人';if(state.metric==='turnout'||state.metric==='validRate')return '投票率 '+pct(r.turnout)+' · 有效率 '+pct(r.validRate);if(r.status==='zero-votes')return '零有效票，无领先者';if(r.status==='zero-candidate-votes')return '候选票为零，原印有效票缺失，无领先者';if(townshipPartyLeadershipPending(r,state.unknownTownshipScope,state.metric,state.party))return '党籍资料不足，政党领先待核；候选人得票仍可查看';if(r.status==='tie'&&(['party','candidate','candidateLead'].includes(state.metric)||!state.candidate&&!state.party))return '并列领先：'+r.leaders.map(x=>villageResultName(r,x)).join('、')+' · 各 '+num(r.leaders[0].votes)+' 票 · '+pct(r.leaders[0].share);return r.chosen?villageResultName(r,r.chosen)+(['candidate','candidateLead'].includes(state.metric)?'（'+r.chosen.party+'）':'')+' · '+num(r.chosen.votes)+' 票 · '+pct(r.chosen.share)+'；投票率 '+pct(r.turnout)+'；有效率 '+pct(r.validRate):'该候选人在本统计单元不适用，不补零'}
function candidateInfo(r,c){const info=root.History2022View.villageCandidateInfo?.(r.unit,c,loaded?.d.ballot)||{name:c.name,gender:c.gender||'',incumbent:c.incumbent??null};return loaded?.d.office==='president'?{...info,name:villageCandidateName(c)}:info}
function openVillageResult(r){
 const u=r.unit,ballot=loaded.d.ballot,scopeId=rangeUnitId(u,ballot),source=sourceFor(u)?el('a',sourceInfo(u)?.locator&&sourceInfo(u).delivery==='verified_council_workbook'?'中选会原表（ZIP） · '+sourceInfo(u).locator:'原始票表'):null;if(source){source.href=sourceFor(u);source.target='_blank';source.rel='noopener'}
 const risCode=u.sourceCodeStatus==='official_ris_election_period_corroborated'&&u.sourceCodeEvidence?.proofFile?u.sourceCode:null;let detailSource=source;if(risCode){const links=el('span'),codeSource=el('a','官方编码核验证据 ↗');codeSource.href=u.sourceCodeEvidence.proofFile;codeSource.target='_blank';codeSource.rel='noopener';if(source)links.append(source,' · ');links.append(codeSource);detailSource=links;}
 root.History2022View.openByElectionResult({title:u.county+' · '+u.town+' · '+u.name+' · '+(String(dateFor(u)).slice(0,4)||context.year)+'年 '+officeLabel(loaded.d)+'选举结果',partyBallotDialog:loaded.d.office==='national-assembly'&&ballot==='party',message:(loaded.d.office==='national-assembly'&&ballot==='party'?'本地区名单票；300席仅全国分配。':'本地区得票')+' · '+r.rows.length+' 条记录 · 按得票数排序 · '+boundaryFor(u)+(risCode?' · 同期户政官方村里代码（中选会辖里核对） '+risCode:''),sourceNode:detailSource,
 rows:r.rows.map(c=>({...candidateInfo(r,c),number:c.number,party:c.party,votes:c.votes,share:c.share,officialWinner:c.officialElected===true,markWinner:!c.listBallot&&c.officialElected===true,unknownWinner:!c.listBallot&&c.officialElected==null})),
 overview:()=>{state.view='statistics';chooseRange(u.county,u.townCode,scopeId);requestAnimationFrame(()=>$('villageResultsSection')?.scrollIntoView({block:'start'}))},
 archive:()=>root.HistoryDiscovery?.openRegion(u.county,{office:context.office,ballot,town:u.town}),
 back:()=>chooseRange(u.county,u.townCode,'')});
}
function showDetail(node,r){node.replaceChildren(el('h3',r.unit.county+' · '+r.unit.town+' · '+r.unit.name),note(detailText(r)+'。村里领先不代表正式当选。'+boundaryFor(r.unit)+'。'));const prior=C.courtVersionScope(r.unit);if(prior)node.append(note(prior.notice));if(loaded.d.office==='national-assembly'&&loaded.d.ballot==='party')table(node,['号次','政党或联盟','得票数','得票率'],r.rows.map(c=>[c.number,partyCell(c),num(c.votes),pct(c.share)]));else table(node,['号次','候选人／名单','推荐政党','得票数','得票率','正式当选（全选区）'],r.rows.map(c=>[c.number,villageCandidateName(c),partyCell(c),num(c.votes),pct(c.share),electedMark(c)]));table(node,['选举人数','投票人数','有效票','无效票'],[['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>num(r.unit.statistics[k]))]);node.append(note('投票日期 '+dateFor(r.unit)+' · '+(r.unit.sourceCodeStatus==='official_ris_election_period_corroborated'?'同期户政官方村里代码（中选会辖里核对） ':'原始统计单元编码 ')+(r.unit.sourceCode||'原件未列，待核')));if(r.unit.sourceCodeStatus==='official_ris_election_period_corroborated'&&r.unit.sourceCodeEvidence?.proofFile){const codeSource=el('a','官方编码核验证据 ↗');codeSource.href=r.unit.sourceCodeEvidence.proofFile;codeSource.target='_blank';codeSource.rel='noopener';node.append(codeSource);}const source=el('a',sourceInfo(r.unit)?.id==='matsunews-1991-12-22-page43'?'马祖日报当届村里票表 ↗':sourceInfo(r.unit)?.delivery==='taiwanvotes_village_csv'?'TaiwanVotes 村里得票原表 ↗':(sourceInfo(r.unit)?.delivery==='nccu_published_table_mirror'||sourceInfo(r.unit)?.id==='nccu-votes')?'政大选研中心公开票表（固定镜像） ↗':sourceInfo(r.unit)?.delivery==='official_public_direct_village_candidate_votes'?'中选会官方村里票表 ↗':sourceInfo(r.unit)?.delivery==='official_original'?'选委会当届原始票表 ↗':'中选会原始格式票表（公开档案镜像） ↗');const url=sourceFor(r.unit);if(url){const proof=sourceInfo(r.unit);if(proof.delivery==='verified_council_workbook')source.textContent='中选会原表（ZIP） · '+proof.locator+' ↗';source.href=url;source.target='_blank';source.rel='noopener';node.append(source)}else node.append(note('原始资料链接待核。'));if(r.unit.officialVillageProfilePages?.length){const shard=loaded.shards.find(s=>s.countyCode===r.unit.countyCode),f=shard?.provenance.find(x=>r.unit.officialVillageProfilePages.includes(x.id));if(f?.url){const a=el('a','政大当届村里投票统计原表 ↗');a.href=f.url;a.target='_blank';a.rel='noopener';node.append(a)}}}
function exports(g,name,legend=[],target=host,bandGroups=[],prepareMap=null){const bar=el('div',undefined,'village-actions'),town=loaded?.units.find(u=>u.townCode===state.town)?.town,unit=loaded?.units.find(u=>u.id===state.unit)?.name,title=context.year+' '+officeLabel(loaded.d)+' '+(context.county||'所有县市')+(town?' · '+town:'')+(unit?' · '+unit:'')+' '+name,sourceBoundary=compactBoundaryLabel(),tallyLabel=compactTallyLabel(),sourceCredit=compactAttribution(),sourceRecord=boundaryAttribution(),groupLabel=loaded.combined.size?"整组合报":"",build=(extraNotes=[],exportOptions={})=>{const copy=g.cloneNode(true);for(const n of copy.querySelectorAll('.village-region-highlighted'))n.classList.remove('village-region-highlighted');if(copy.dataset.villageBaseBox&&prepareMap)copy.setAttribute('viewBox',copy.dataset.villageBaseBox);copy.removeAttribute('id');const decorated=root.HistoryExport.decorate(copy,{title,legend,bandGroups,width:exportOptions.width||(prepareMap?1080:undefined),prepareGraph:prepareMap,notes:graph=>[...(graph.dataset.villageIndex?['行政区索引：'+JSON.parse(graph.dataset.villageIndex).join('；')]:[]),sourceBoundary,...(tallyLabel?[tallyLabel]:[]),...(groupLabel?[groupLabel]:[]),...(sourceCredit?[sourceCredit]:[]),...extraNotes]});if(sourceRecord)decorated.out.prepend(svg("metadata",{},sourceRecord));return decorated};preparedBuilder=build;const exportLabel=g.id==='villageMap'||g.hasAttribute('data-village-ballot-map')?'导出 ':'导出图表 ';bar.append(button(exportLabel+'SVG',()=>{const {out}=build();download(new XMLSerializer().serializeToString(out),title+'.svg','image/svg+xml;charset=utf-8')}),button(exportLabel+'PNG',async()=>{try{const {out,width,height}=build(),blob=await root.HistoryExport.pngBlob(new XMLSerializer().serializeToString(out),width,height);download(blob,title+'.png','image/png')}catch(e){toast(e.message)}}));target?.append(bar)}
async function drawTrends(){const section=el('section');host.append(section);section.append(note('选择一个原始单元查看历届记录。未取得边界同一性证据时仅展示分段点和原表，不连接趋势线，也不按面积或人口分票。'));
 if(!state.unit){section.append(note('请在地图范围中选择具体村里，或从候选人结果中打开合并记录。'));return}
 const unit=loaded.units.find(u=>u.id===state.unit),office=context.office,ballot=loaded.d.ballot,token=request,history=[];section.append(note('正在读取可用届次…'));
 try{for(const d of manifest.datasets.filter(d=>d.office===office&&d.ballot===ballot).sort((a,b)=>a.year-b.year)){const entry=d.counties.find(c=>c.code===unit.countyCode);if(!entry)continue;const s=await shard(entry);const originalCode=u=>u.sourceCodeStatus==='official_ris_election_period_corroborated'?null:u.sourceCode;const u=s.units.find(u=>originalCode(u)===originalCode(unit)&&u.nameOfficial===unit.nameOfficial&&u.townOfficial===unit.townOfficial);if(u){const r=C.result(presentationUnit(s,u),s.candidates,{basis:'party'});history.push({year:d.year,...r})}}
 if(token!==request||state.view!=='trends'||!section.isConnected)return;section.replaceChildren(note('按当届原始编码和名称检索（编码缺失时仅为同名线索）；这不是历史区划同一性证据。历史边界同一性未经核实，不代表可直接比较。'));
 const parties=C.rateParties(history),g=svg('svg',{viewBox:'0 0 760 330',role:'img','aria-label':'村里历届政党得票率，边界未核实年份不连线'});g.append(svg('rect',{width:760,height:330,fill:'#fff'}));for(let k=0;k<=100;k+=20){const y=280-k*2.3;g.append(svg('line',{x1:65,x2:720,y1:y,y2:y,stroke:'#e0e8e2'}),svg('text',{x:50,y:y+4,'text-anchor':'end','font-size':12},k+'%'))}
 const checks=el('div',undefined,'village-party-checks');for(const p of parties){const group=svg('g',{'data-party':p});for(const a of C.trendPoints(history,p)){const x=100+a.index*550/Math.max(1,history.length-1),dot=svg('circle',{cx:x,cy:280-a.share*2.3,r:5,fill:color(p),tabindex:0});dot.append(svg('title',{},a.year+' '+p+' '+pct(a.share)+'；边界同一性待核'));group.append(dot)}g.append(group);const l=el('label',undefined,'check'),b=el('input');b.type='checkbox';b.checked=true;b.onchange=()=>group.setAttribute('display',b.checked?'':'none');l.append(b,document.createTextNode(p));checks.append(l)}for(const [i,r]of history.entries())g.append(svg('text',{x:100+i*550/Math.max(1,history.length-1),y:310,'text-anchor':'middle','font-size':13},r.year));section.append(checks,mapControls(g,[0,0,760,330]),g);const priorBuilder=preparedBuilder;exports(g,'村里历届对比',[],section);preparedBuilder=priorBuilder||preparedBuilder;table(section,['年份','原始统计单元','政党','得票数','得票率','投票率','跨年可比性'],history.flatMap(r=>r.parties.filter(p=>parties.has(p.party)).map(p=>[r.year,r.unit.name,p.party,num(p.votes),pct(p.share),pct(r.turnout),'待核，不连接'])))
 }catch(e){if(section.isConnected)section.append(note(e.message+'；该届读取失败不补零。'))}}
function comparisonNotice(){
 if(!context||!root.History2022View?.villageActive()||pending)return '';
 if(error)return '村里资料读取失败，请在卡片内重试。';
 return $('villageMap')?'':'当前范围没有可展示的村里地图，请调整票种或地区。';
}
root.HistoryVillages={villageOptions,comparisonNotice,spectrumUnits,comparisonData,getManifest,cycleDataset,shard,applyAppearance,boundaryOverlay,preparedSvg:settings=>{if(!preparedBuilder)throw Error('请先载入村里结果地图或统计图，再导出。');const {out}=preparedBuilder(settings?.note?[settings.note]:[]);return new XMLSerializer().serializeToString(out)},render,deactivate,restore,route,setRange,resolveTownScope,getState:()=>{const {unknownTownshipScope,metricExplicit,...visible}=state;return visible},getData:()=>loaded,presentationUnit};
})(globalThis);
