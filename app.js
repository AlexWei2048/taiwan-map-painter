'use strict';
const comparisonEmbedded=window.parent!==window&&new URLSearchParams(location.search).get('compareCard')==='1';
if(comparisonEmbedded)document.documentElement.classList.add('comparison-embedded');
const $=s=>document.getElementById(s),NS='http://www.w3.org/2000/svg',KEY='island-palette-v1';
const rawSimplify=OpenCC.Converter({from:'t',to:'cn'});
const simplify=value=>window.CandidateNameNormalization?.convert(value,rawSimplify)??rawSimplify(String(value??''));
const mainlandTerms=value=>{const text=String(value??'').replaceAll('平地原住民族','平地少数民族').replaceAll('山地原住民族','山地少数民族').replaceAll('原住民族','少数民族').replaceAll('平地原住民','平地少数民族').replaceAll('山地原住民','山地少数民族').replaceAll('原住民','少数民族').replaceAll('立委','立法机构民代').replaceAll('115年','2026年');return typeof XinhuaWording!=='undefined'?XinhuaWording.normalize(text):text};
const isIndependentParty=name=>{const s=simplify(String(name??'')).trim().replace(/^[“「](.*)[”」]$/,'$1').replace(/\s+/g,'');return /^(?:无党籍|無黨籍|无党派|無黨派)(?:(?:[（(](?:连署|連署|未经政党推荐|未經政黨推薦)[）)])|(?:及|或)(?:未经政党推荐|未經政黨推薦))?$/.test(s)||/^(?:连署|連署|未经政党推荐|未經政黨推薦|NONP)$/i.test(s)};
// Presets are static. Normalize once per distinct input, not once per preset per render.
const partyPresetIndex=new Map();
for(const p of PARTY_PRESETS)for(const name of [p.name,...p.aliases])if(!partyPresetIndex.has(name))partyPresetIndex.set(name,p);
const partyMatchCache=new Map();
const partyMatch=name=>{const key=String(name??'');if(partyMatchCache.has(key))return partyMatchCache.get(key);
 const result=isIndependentParty(key)?PARTY_PRESETS.find(p=>p.id==='gray'):partyPresetIndex.get(simplify(key.replace(/^[“「](.*)[”」]$/,'$1')));
 if(partyMatchCache.size>=4096)partyMatchCache.clear();partyMatchCache.set(key,result);return result;};
function standardIndependentColors(palette){for(const p of palette)if(isIndependentParty(p.name))p.color='#000000';return palette}
const DEFAULT_PARTY_IDS=['blue','green','aqua','npp','tsp','pfp','np','topep','gpt','tsu','lpt','sdp','jrp','red','gray'];
const presetPalette=()=>DEFAULT_PARTY_IDS.map(id=>{const {name,color}=PARTY_PRESETS.find(p=>p.id===id);return{id,name,color}});
function upgradeDefaultPalette(palette){const used=new Set(),ordered=[];for(const id of DEFAULT_PARTY_IDS){const p=palette.find(x=>x.id===id||partyMatch(x.name)?.id===id);if(p){used.add(p);ordered.push(p)}else{const preset=PARTY_PRESETS.find(x=>x.id===id);ordered.push({id,name:preset.name,color:preset.color})}}return ordered.concat(palette.filter(p=>!used.has(p)))}
function pruneUnusedAutoPredictionPalette(project){const linked=new Set();for(const level of LEVELS){for(const id of Object.values(project.fills[level]||{}))linked.add(id);for(const record of Object.values(project.elections[level]||{}))for(const row of record.rows||[])linked.add(row.partyId)}for(const fills of Object.values(project.legislativeTownFills||{}))for(const id of Object.values(fills))linked.add(id);const presetIds=new Set(PARTY_PRESETS.map(p=>p.id));project.palette=project.palette.filter(p=>linked.has(p.id)||!p.id.startsWith('prediction-')&&(!presetIds.has(p.id)||DEFAULT_PARTY_IDS.includes(p.id)));if(!project.palette.some(p=>p.id===project.selected))project.selected=project.palette[0].id;project.legend.hidden=project.legend.hidden.filter(id=>project.palette.some(p=>p.id===id));return project}
const COUNTY_ORDER=['台北市','新北市','桃园市','台中市','台南市','高雄市','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','新竹市','嘉义市','金门县','连江县'];
const LEVELS=['towns','counties','council','legislative','villages'];
const levelLabel=level=>({villages:'村里',towns:'乡镇市区',counties:'县市',council:'议员',legislative:'立法机构区域民代'})[level];
// Calm three-tier outline hierarchy shared by predictions, history and free coloring.
// Non-scaling strokes keep outline weights consistent; editable shores sit beneath the fill.
const BOUNDARY_PRESET=Object.freeze({
 borderColor:'#A7B8B1',borderWidth:0.9,           // electoral constituencies
 countyBorderColor:'#B6C5BE',countyBorderWidth:1.2, // counties and municipalities
 townBorderColor:'#CAD5CF',townBorderWidth:0.6,     // township and district subdivisions
 villageBorderColor:'#E3EAE6',villageBorderWidth:0.3
});
const REVISION_2_BOUNDARY_PRESET=Object.freeze({borderColor:'#738B82',borderWidth:0.8,countyBorderColor:'#3C5D53',countyBorderWidth:1.4,townBorderColor:'#B1C3B9',townBorderWidth:0.5,villageBorderColor:'#FFFFFF',villageBorderWidth:0.25});
const PREVIOUS_BOUNDARY_PRESET=Object.freeze({
 borderColor:'#80978d',borderWidth:0.6,
 countyBorderColor:'#385d4b',countyBorderWidth:1.5,
 townBorderColor:'#b6c4ba',townBorderWidth:0.4
});
function migrateBoundaryStyle(out,source){
 const fields=[['borderColor',3],['borderWidth',3],['countyBorderColor',5],
  ['countyBorderWidth',5],['townBorderColor',3],['townBorderWidth',3]];
 const legacy=Number(source.boundaryStyleRevision||0)<2;
 for(const [key,max] of fields){
  const raw=source[key],isColor=key.endsWith('Color');
  const valid=isColor?/^#[\da-f]{6}$/i.test(raw||''):Number.isFinite(raw);
  let value=valid?(isColor?raw:Math.max(0,Math.min(max,raw))):BOUNDARY_PRESET[key];
  if(legacy&&(isColor?String(value).toLowerCase()===String(PREVIOUS_BOUNDARY_PRESET[key]).toLowerCase():value===PREVIOUS_BOUNDARY_PRESET[key]))value=BOUNDARY_PRESET[key];
  if(Number(source.boundaryStyleRevision||0)<3&&source.boundaryStyleRevision===2&&(isColor?String(value).toLowerCase()===String(REVISION_2_BOUNDARY_PRESET[key]).toLowerCase():value===REVISION_2_BOUNDARY_PRESET[key]))value=BOUNDARY_PRESET[key];
  out[key]=value;
 }
 let oldVillage={};try{oldVillage=JSON.parse(globalThis.localStorage?.getItem('island-village-appearance-v1')||'{}')||{}}catch{}
 const villageColor=source.villageBorderColor??oldVillage.color,villageWidth=source.villageBorderWidth??oldVillage.width;
 out.villageBorderColor=/^#[\da-f]{6}$/i.test(villageColor||'')?villageColor:BOUNDARY_PRESET.villageBorderColor;
 out.villageBorderWidth=Number.isFinite(villageWidth)?Math.max(0,Math.min(3,villageWidth)):BOUNDARY_PRESET.villageBorderWidth;
 out.boundaryVisibility=Object.fromEntries(['county','town','village','district'].filter(k=>typeof source.boundaryVisibility?.[k]==='boolean').map(k=>[k,source.boundaryVisibility[k]]));
 if(Number(source.boundaryStyleRevision||0)<3&&source.boundaryStyleRevision===2){if(villageColor===REVISION_2_BOUNDARY_PRESET.villageBorderColor&&!oldVillage.color)out.villageBorderColor=BOUNDARY_PRESET.villageBorderColor;if(villageWidth===REVISION_2_BOUNDARY_PRESET.villageBorderWidth&&!Number.isFinite(oldVillage.width))out.villageBorderWidth=BOUNDARY_PRESET.villageBorderWidth;}
 out.boundaryStyleRevision=3;
}
const defaults=()=>({version:1,title:'',legendTitle:'图例',county:'',villageTown:'',villageUnit:'',districtLeaders:false,districtNumbers:true,level:'counties',workspaceMode:'free',electorate:{council:'regional',legislative:'regional'},predictionOffice:'mayor',predictionDisplay:'composition',predictionCandidateScope:'topVote',predictionVoteMetric:'share',predictionScale:'district',councilViewScope:'all',localPredictions:{},localPredictionDisplay:'',localDisplayCandidate:'',localTown:'',predictions:{},labels:true,...BOUNDARY_PRESET,boundaryStyleRevision:3,boundaryVisibility:{},showTownBoundaries:false,selected:'blue',palette:presetPalette(),settingsRevision:2,paletteRevision:3,fills:{towns:{},counties:{},council:{},legislative:{},villages:{}},legislativeTownFills:{party:{},plains:{},mountain:{}},fillMode:'solid',gradient:{groupBy:'candidate',metric:'share',min:0,max:null,marginManual:false},legend:{show:true,onlyUsed:false,fontSize:12,caption:'',hidden:[]},exportSettings:{winnerTable:true,candidateScope:'winners',note:'',councilScope:'all',layout:'compact'},elections:{towns:{},counties:{},council:{},legislative:{},villages:{}}});
let state=defaults(),data=null,undo=[],redo=[],view=null,baseView=null,erase=false,drag=null,moved=false,toastTimer,persistTimer;
const clone=x=>JSON.parse(JSON.stringify(x));
function cleanProject(s){
 if(!s||s.version!==1||!Array.isArray(s.palette)||s.palette.length<1||s.palette.length>64||!s.fills)throw Error('文件不是有效的地图方案');
 const out=defaults(),ids=new Set();out.palette=s.palette.map(p=>{if(typeof p.id!=='string'||!p.id||p.id.length>80||ids.has(p.id)||!/^#[\da-f]{6}$/i.test(p.color))throw Error('颜色信息不正确');ids.add(p.id);return{id:p.id,name:simplify(String(p.name||'未命名')).slice(0,40),color:p.color,...(Object.hasOwn(p,'logo')?{logo:cleanLogo(p.logo)}:{})}});
 for(const level of LEVELS){out.fills[level]={};for(const [k,v]of Object.entries(s.fills[level]||{})){if(/^\d{5,11}(?:-\d{2})?$/.test(k)&&ids.has(v))out.fills[level][k]=v}}
 for(const identity of ['party','plains','mountain'])for(const [k,v]of Object.entries(s.legislativeTownFills?.[identity]||{}))if(/^\d{8}$/.test(k)&&ids.has(v))out.legislativeTownFills[identity][k]=v;
 out.title=simplify(String(s.title||'')).slice(0,80);out.legendTitle=simplify(String(s.legendTitle||'图例')).slice(0,40);out.county=simplify(String(s.county||''));out.level=LEVELS.includes(s.level)?s.level:'towns';out.labels=s.labels!==false;out.districtNumbers=s.districtNumbers!==false;out.selected=ids.has(s.selected)?s.selected:out.palette[0].id;if(s.settingsRevision!==2){for(const p of out.palette){const preset=partyMatch(p.name)||PARTY_PRESETS.find(x=>x.id===p.id&&['blue','green','aqua','gray','red'].includes(x.id));if(preset){p.name=preset.name;p.color=preset.color}}for(const p of presetPalette())if(!out.palette.some(x=>partyMatch(x.name)?.id===p.id))out.palette.push(p);out.labels=true;}out.settingsRevision=2;if(![2,3].includes(Number(s.paletteRevision)))out.palette=upgradeDefaultPalette(out.palette);out.paletteRevision=Number(s.paletteRevision)===3?3:2;migrateBoundaryStyle(out,s);out.showTownBoundaries=s.showTownBoundaries===true;out.villageTown=String(s.villageTown||'').slice(0,11);out.villageUnit=/^\d{11}$/.test(s.villageUnit)?s.villageUnit:'';out.districtLeaders=s.districtLeaders===true;const cleaned=sanitizeElectionState(out,s);if(cleaned.paletteRevision!==3){pruneUnusedAutoPredictionPalette(cleaned);cleaned.paletteRevision=3}standardIndependentColors(cleaned.palette);return cleaned;
}
let planBundle=null,planRaw=null,legacyRaw=null,legacyStorageBlocked=false,planStorageBlocked=false;
try{if(!comparisonEmbedded)legacyRaw=localStorage.getItem(KEY);if(legacyRaw!==null)state=cleanProject(JSON.parse(legacyRaw))}catch(e){legacyStorageBlocked=true;console.warn('浏览器保存的方案未载入，保留原始存储',e.message)}
try{
 if(!comparisonEmbedded)planRaw=localStorage.getItem(MapPlanStore.KEY);
 if(planRaw!==null){const bundle=MapPlanStore.validate(JSON.parse(planRaw));const project=cleanProject(bundle.plans.find(p=>p.id===bundle.activeId).project);planBundle=bundle;state=project}
}catch(e){planStorageBlocked=true;console.warn('多方案未载入，保留原始存储',e.message)}
function projectStateForSave(){return state}
function writeProject(){
 if(comparisonEmbedded)return;
 if(planStorageBlocked)throw Error('多方案存储无法读取，请先下载备份');
 if(planBundle){
  const next=MapPlanStore.capture(planBundle,projectStateForSave());
  planRaw=MapPlanStore.commit(localStorage,planRaw,next);planBundle=next;
 }else{
  if(localStorage.getItem(MapPlanStore.KEY)!==null)throw Error('另一标签页已启用多方案，请刷新');
  if(legacyStorageBlocked)throw Error('原有方案无法读取，请下载原始存储备份');
  if(localStorage.getItem(KEY)!==legacyRaw)throw Error('另一标签页已修改原有方案，请先下载备份，再刷新页面');
  const raw=JSON.stringify(projectStateForSave());if(raw!==legacyRaw){localStorage.setItem(KEY,raw);legacyRaw=raw}
 }
}
function persist(){if(comparisonEmbedded)return;clearTimeout(persistTimer);persistTimer=setTimeout(()=>{try{writeProject();const when=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});$('saved').textContent='● 已保存 '+when;$('saved').title='只保存在本机（'+when+'），请定期下载备份';}catch(e){$('saved').textContent='自动保存失败，请下载方案';$('saved').title=e.message;}},140)}
window.addEventListener('pagehide',()=>{clearTimeout(persistTimer);try{writeProject()}catch(e){/* leave existing storage intact */}});
function currentPlanName(){return planBundle?.plans.find(p=>p.id===planBundle.activeId)?.name||'原有方案'}
function applyPlanAction(action){
 if(planStorageBlocked||!planBundle&&legacyStorageBlocked)throw Error('本地方案存储无法读取，请先下载原始存储备份');
 if(!data||window.History2022View?.active())throw Error('请先返回岛屿画布');
 if(!planBundle&&localStorage.getItem(KEY)!==legacyRaw)throw Error('另一标签页已修改原有方案，请先下载备份，再刷新页面');
 const base=planBundle||MapPlanStore.initial(state),next=MapPlanStore.change(base,state,action);
 const switched=next.activeId!==base.activeId;
 const project=switched?cleanProject(next.plans.find(p=>p.id===next.activeId).project):state;
 // Validate before writing; a failed storage write leaves the current project untouched.
 if(switched)next.plans.find(p=>p.id===next.activeId).project=project;
 const raw=MapPlanStore.commit(localStorage,planRaw,next);
 clearTimeout(persistTimer);planBundle=next;planRaw=raw;
 if(switched){state=project;undo=[];redo=[];erase=false;view=null;baseView=null;electionResultCache.clear();syncInputs();render()}
 updateHistory();refreshPlanManager();persist();toast('已保存：'+currentPlanName());
}
function importPlanBundle(imported){
 if(!data||window.History2022View?.active())throw Error('请先返回岛屿画布');
 if(planStorageBlocked||!planBundle&&legacyStorageBlocked)throw Error('本地存储无法读取，请先保留原始备份');
 if(!planBundle&&localStorage.getItem(KEY)!==legacyRaw)throw Error('另一标签页已修改原有方案，请刷新');
 const next=MapPlanStore.merge(planBundle||MapPlanStore.initial(state),state,imported,cleanProject);
 const raw=MapPlanStore.commit(localStorage,planRaw,next);
 clearTimeout(persistTimer);planBundle=next;planRaw=raw;refreshPlanManager();persist();toast('已合并备份，原有方案保留');
}
function toast(s){$('toast').textContent=s;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2600)}
function pushHistory(){undo.push(clone(state));if(undo.length>100)undo.shift();redo=[];updateHistory()}
function updateHistory(){$('undo').disabled=!undo.length;$('redo').disabled=!redo.length}
function restore(direction){const from=direction==='undo'?undo:redo,to=direction==='undo'?redo:undo;if(!from.length)return;to.push(clone(state));state=from.pop();erase=false;syncInputs();render();persist();toast(direction==='undo'?'已撤销':'已重做')}
const paletteById=id=>{const p=state.palette.find(p=>p.id===id);if(p&&isIndependentParty(p.name))p.color='#000000';return p};
function allLayerItems(level=state.level){return [...(data[level]||[]),...(['council','legislative'].includes(level)?data[level+'Indigenous']||[]:[])]}
function activeElectorate(){if(regionalLegislativeOnly())return 'regional';return state.electorate?.[state.level]||'regional'}
const ELECTORATE_ORDER=['regional','plains','mountain'],LEGISLATIVE_FREE_ORDER=['regional','party','plains','mountain'];
const electorateName=id=>({regional:'区域',party:'不分区政党',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'})[id]||id;
const featureElectorate=f=>f.electorate||'regional';
let exportPanelFilter='';
function regionalLegislativeOnly(){return state.workspaceMode==='free'&&state.level==='legislative'}
function legislativeFourPanelsActive(){return false}
// Only township free-painting keeps the county navigation overview.
// Council districts are shown in separate electorate panels, and regional
// legislative districts are painted individually even at nationwide scope.
function focusedCanvasArea(){
 return state.workspaceMode==='free'&&(state.level==='villages'&&!!state.villageUnit||state.level==='towns'&&!!state.villageTown);
}
function freeCountyOverview(){return state.workspaceMode==='free'&&!state.county&&state.level==='towns'}
// Nationwide free-paint district maps retain per-district colour, but show only county names.
function freeNationwideDistrictMap(){return state.workspaceMode==='free'&&!state.county&&['council','legislative'].includes(state.level)}
function freeNationwideCouncilMap(){return freeNationwideDistrictMap()&&state.level==='council'}
function councilCountyOverview(){if(typeof History2022View!=='undefined'&&History2022View.active())return History2022View.kind()==='council'&&History2022View.overview();return state.workspaceMode==='prediction'&&state.predictionOffice==='council'&&state.level==='council'&&!state.county}
function historicalCombinedMap(){return typeof History2022View!=='undefined'&&History2022View.combinedMap?.()===true}
function identityPanelsActive(){if(historicalCombinedMap())return true;return !(typeof History2022View!=='undefined'&&History2022View.active()&&(['legislative','provincial-council'].includes(History2022View.office())||History2022View.office()==='national-assembly'&&History2022View.year()===1996))&&!regionalLegislativeOnly()&&!freeNationwideCouncilMap()&&!freeCountyOverview()&&!councilCountyOverview()&&['council','legislative'].includes(state.level)&&!(typeof localPredictionActive==='function'&&localPredictionActive()&&!!state.county)}
function legislativeTownItems(identity){return(data?.towns||[]).filter(f=>!state.county||f.county===state.county).map(f=>({...f,id:identity+':'+f.id,sourceId:f.id,electorate:identity,legislativeTown:true}))}
// Legacy county-only township overview has been retired. In the mayoral
// "township" scale both nationwide and county maps render saved township results.
// Keep the compatibility predicate for existing renderer callers.
function mayorTownBoundaryOverlay(){
 return false;
}
function townshipCountyOverview(){
 return state.workspaceMode==='prediction'&&state.predictionOffice==='township'&&state.level==='towns'&&!state.county;
}

function activeLayerItems(){if(freeCountyOverview())return data.counties;if(freeNationwideCouncilMap())return(data.council||[]).filter(f=>featureElectorate(f)==='regional');if(regionalLegislativeOnly())return (data.legislative||[]).filter(f=>featureElectorate(f)==='regional');if(councilCountyOverview()||townshipCountyOverview())return data.counties;if(mayorTownBoundaryOverlay())return data.counties;if(legislativeFourPanelsActive())return[...allLayerItems().filter(f=>featureElectorate(f)==='regional'),...LEGISLATIVE_FREE_ORDER.slice(1).flatMap(legislativeTownItems)];if(identityPanelsActive())return allLayerItems().filter(f=>state.level!=='council'||councilVisibleIdentity()==='all'||featureElectorate(f)===councilVisibleIdentity());return['council','legislative'].includes(state.level)?allLayerItems().filter(f=>featureElectorate(f)===activeElectorate()):data[state.level]}
const currentItems=()=>typeof History2022View!=='undefined'&&History2022View.active()?(exportPanelFilter&&History2022View.office()==='council'?History2022View.items().filter(f=>featureElectorate(f)===exportPanelFilter):History2022View.items()):councilCountyOverview()?data.counties:typeof localPredictionActive==='function'&&localPredictionActive()?localPredictionItems():activeLayerItems().flatMap(f=>f.statewide&&state.county?[f.byCounty[state.county]].filter(Boolean):(!state.county||f.county===state.county)?[f]:[]).filter(f=>focusedCanvasArea()?f.id===(state.level==='towns'?state.villageTown:state.villageUnit):state.level!=='villages'||!state.villageTown||f.townId===state.villageTown);
function activeBorderKey(){return ['council','legislative'].includes(state.level)&&activeElectorate()!=='regional'?state.level+(activeElectorate()==='plains'?'Plains':'Mountain'):state.level}
function borderKeyForElectorate(id){return state.level+(id==='regional'?'':id==='plains'?'Plains':'Mountain')}
function syncElectorateControls(){$('electorateControls').hidden=true;$('electorate').value=activeElectorate();$('electorateNote').textContent=legislativeFourPanelsActive()?'区域、不分区政党、平地少数民族与山地少数民族四类在同一张图中显示。':'区域、平地少数民族与山地少数民族选区在同一张图中并列显示。'}

function featureFillId(f){return f.legislativeTown?state.legislativeTownFills[featureElectorate(f)]?.[f.sourceId]:state.fills[state.level][f.id]}
const NO_TOWNSHIP_ELECTION_COLOR='#ffffff';
const UNPAINTED_MAP_COLOR='#f8faf7';
const MAP_STATUS_STYLES=Object.freeze({
 unpainted:{label:'尚未填色',fill:UNPAINTED_MAP_COLOR},
 unpredicted:{label:'尚无可用预测',fill:'#edf1e9'},
 missing:{label:'暂无已核实资料',fill:'url(#map-missing-hatch)'},
 unresolved:{label:'历史边界未能匹配',fill:'url(#map-boundary-hatch)'},
 unselected:{label:'暂无指定对象得票',fill:'#edf1e9'},
 'no-seat':{label:'指定政党零席',fill:'#f5f2e8'},
 'zero-votes':{label:'已收录零票（得票率不适用）',fill:'#f5ecda'},
 'partial-seats':{label:'当选席次待核',fill:'#d5ddd7'},
 'no-election':{label:'无该类型选举',fill:'#ffffff'},
 'no-category':{label:'该类型选举范围待核',fill:'#edf1e9'}
});
function mapStatusFill(status){
 const style=MAP_STATUS_STYLES[status];if(!style)return '#edf1e9';
 if(status!=='missing'&&status!=='unresolved')return style.fill;
 const id=status==='missing'?'map-missing-hatch':'map-boundary-hatch',defs=$('seatTiePatterns');
 if(defs&&!document.getElementById(id)){
  const p=svgEl('pattern',{id,patternUnits:'userSpaceOnUse',width:8,height:8,patternTransform:status==='missing'?'rotate(45)':'rotate(-45)'});
  p.append(svgEl('rect',{width:8,height:8,fill:status==='missing'?'#f0f1f2':'#dce1df'}),svgEl('rect',{width:2,height:8,fill:'#9da8a4'}));defs.append(p);
 }
 return defs?style.fill:'#dce1df';
}

const townshipElectionLookup=new WeakMap();
function noTownshipElection(f){
 if(typeof History2022View!=='undefined'&&History2022View.active())return History2022View.noElection(f);
 if(state.workspaceMode!=='prediction'||state.predictionOffice!=='township'||state.level!=='towns')return false;
 if(typeof candidateDatabase==='undefined'||!candidateDatabase?.districts)return false;
 if(townshipCountyOverview())return !candidateDatabase.districts.some(d=>d.type==='township'&&d.county===(f.county||f.name));
 let ids=townshipElectionLookup.get(candidateDatabase);
 if(!ids){ids=new Set(candidateDatabase.districts.filter(d=>d.type==='township').map(d=>d.county+'/'+d.mapRegionId));townshipElectionLookup.set(candidateDatabase,ids)}
 return !ids.has(f.county+'/'+f.id);
}

let fillColor=f=>{if(noTownshipElection(f))return NO_TOWNSHIP_ELECTION_COLOR;if(freeCountyOverview())return freeCountyColor(f.county);if(councilCountyOverview()&&state.fillMode==='prediction')return councilCountyFill(f.county);if(townshipCountyOverview()&&state.fillMode==='prediction')return townshipCountyFill(f.county||f.name);if(state.fillMode==='prediction'&&typeof predictionFill==='function')return predictionFill(f);if(state.fillMode!=='gradient')return paletteById(featureFillId(f))?.color||UNPAINTED_MAP_COLOR;const r=regionResult(f);if(r.status==='tie')return seatTiePatternFill(freeVoteTieColors(r.leaders));if(r.status!=='winner')return'#edf1e9';const p=paletteById(r.leader.partyId),d=gradientDomain();return p?ElectionCore.shade(p.color,r.value,d.min,d.max,state.gradient.metric):'#edf1e9'};
function counts(){if(freeCountyOverview())return freeOverviewCounts('');if(state.fillMode==='prediction'&&typeof predictionPartyCounts==='function')return predictionPartyCounts();const c={};currentItems().filter(f=>!noTownshipElection(f)).forEach(f=>{const r=state.fillMode==='gradient'?regionResult(f):null,id=r?.status==='winner'?r.leader.partyId:state.fillMode==='solid'?featureFillId(f):null;if(id)c[id]=(c[id]||0)+1});return c}
function syncCountyChoices(){
 const el=$('county');if(!el||!data?.counties)return;
 const expected=['',...COUNTY_ORDER.filter(name=>data.counties.some(f=>f.name===name))];
 const actual=[...el.options].map(option=>option.value);
 if(actual.length!==expected.length||actual.some((value,i)=>value!==expected[i])){
  el.replaceChildren(new Option('所有县市',''),...expected.slice(1).map(name=>new Option(name,name)));
 }

}
// Export choices describe actual panels, not an assumed three-way division.
function councilExportChoices(){
 const historical=typeof History2022View!=='undefined'&&History2022View.active();
 if(historical){
  if(History2022View.office()!=='council'||!historicalCombinedMap())return [];
  const ids=History2022View.combinedIdentities();
  const actual=new Set((History2022View.items()||[]).map(f=>featureElectorate(f)));
  return ids.filter(id=>actual.has(id));
 }
 return state.workspaceMode==='prediction'&&state.predictionOffice==='council'&&state.level==='council'&&!!state.county&&state.fillMode==='prediction'?['regional','plains','mountain']:[];
}
function effectiveCouncilExportScope(choices=councilExportChoices(),requested=state.exportSettings.councilScope){
 return choices.length>1&&choices.includes(requested)?requested:'all';
}
function syncCouncilExportScopeVisibility(){
 const box=$('councilExportScopeBox'),select=$('councilExportScope');if(!box||!select)return;
 const choices=councilExportChoices(),options=[['all','全部适用类别'],...choices.map(id=>[id,'仅'+electorateName(id)])];
 box.hidden=choices.length<=1;
 if(JSON.stringify([...select.options].map(o=>[o.value,o.textContent]))!==JSON.stringify(options))select.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
 select.value=effectiveCouncilExportScope(choices);
}
function syncInputs(){if(regionalLegislativeOnly())state.electorate.legislative='regional';syncCountyChoices();$('county').value=state.county;syncBorderControls();$('showLabels').checked=state.labels;$('mapTitle').value=state.title;$('legendTitle').value=state.legendTitle;if($('exportWinnerTable'))$('exportWinnerTable').checked=state.exportSettings.winnerTable;if($('exportCandidateScope')){$('exportCandidateScope').value=state.exportSettings.candidateScope||'winners';$('exportCandidateScope').disabled=!state.exportSettings.winnerTable}if($('exportNote'))$('exportNote').value=state.exportSettings.note;if($('councilExportScope'))$('councilExportScope').value=state.exportSettings.councilScope;syncCouncilExportScopeVisibility();$('townLevel').classList.toggle('active',state.level==='towns');$('countyLevel').classList.toggle('active',state.level==='counties');$('townLevel').setAttribute('aria-pressed',state.level==='towns');$('countyLevel').setAttribute('aria-pressed',state.level==='counties');for(const [id,level]of [['councilLevel','council'],['legislativeLevel','legislative'],['villageLevel','villages']]){if(!$(id))continue;$(id).classList.toggle('active',state.level===level);$(id).setAttribute('aria-pressed',state.level===level)}syncVillageControls();syncElectorateControls();syncElectionControls();updateHistory()}
function setBrush(id){state.selected=id;erase=false;renderPalette();renderLegend();updateBrush();persist()}
function updateBrush(){const eraser=$('eraser'),active=erase&&state.fillMode!=='prediction';eraser.classList.toggle('active',active);eraser.setAttribute('aria-pressed',String(active));if(villageDrilldownActive()){$('brushName').textContent=state.county?'点击乡镇市区进入村里地图':'点击县市进入地图';return}if(freeNationwideDistrictMap()||freeCountyOverview()){$('brushName').textContent=(active?'橡皮擦 · ':'')+'点击进入县市后'+(active?'擦除区域填色':'填色');return}if(state.fillMode==='prediction'){$('brushName').textContent='2026 用户预测 · 点击选区选择预测当选者';return}if(state.fillMode==='gradient'){$('brushName').textContent=erase?'橡皮擦 · 点击区域清除投票数据':'点击区域，录入或编辑投票数据';return}const p=paletteById(state.selected);$('brushName').textContent=erase?'橡皮擦 · 点击区域恢复未填色':`${p?.name||'画笔'} · 点击区域填色`}
function renderPalette(){standardIndependentColors(state.palette);const root=$('palette');root.replaceChildren();const c=counts();state.palette.forEach((p,index)=>{const row=document.createElement('div');row.dataset.party=p.id;row.className='palette-row'+(!erase&&state.selected===p.id?' selected':'');const sw=document.createElement('button');sw.className='swatch';sw.style.background=p.color;sw.setAttribute('aria-label',`选择${p.name}画笔`);sw.setAttribute('aria-pressed',!erase&&state.selected===p.id);sw.onclick=()=>setBrush(p.id);const input=document.createElement('input');input.className='palette-name';input.value=mainlandTerms(p.name);input.maxLength=40;input.setAttribute('aria-label',`修改${p.name}图例名称`);input.onfocus=()=>{input.dataset.before=input.value;delete input.dataset.history};input.oninput=()=>{if(!input.dataset.history){pushHistory();input.dataset.history='1'}p.name=simplify(input.value)||'未命名';if(isIndependentParty(p.name)){p.color='#000000';sw.style.background=p.color;color.value=p.color;color.disabled=true;recolor()}else color.disabled=false;renderLegend();updateBrush();persist()};input.onchange=()=>{const name=simplify(input.value.trim())||'未命名';if(p.name!==name){pushHistory();p.name=name;persist();renderLegend();renderList();updateBrush()}};const count=document.createElement('span');count.className='palette-count';count.textContent=c[p.id]||'0';const edit=document.createElement('label');edit.className='color-edit';edit.title='修改颜色';const color=document.createElement('input');color.type='color';color.value=p.color;color.disabled=isIndependentParty(p.name);if(color.disabled)edit.title='无党籍统一使用 #000000';color.setAttribute('aria-label',`修改${p.name}颜色`);color.onchange=()=>{if(isIndependentParty(p.name)){p.color='#000000';color.value=p.color;return}if(p.color!==color.value){pushHistory();p.color=color.value;recolor();renderPalette();renderLegend();renderList();persist()}};edit.append(color);const del=document.createElement('button');del.className='remove-color';del.textContent='×';del.title='删除类别（可撤销）';del.setAttribute('aria-label',`删除${p.name}类别`);del.onclick=()=>{if(LEVELS.some(level=>Object.values(state.elections[level]).some(r=>r.rows.some(row=>row.partyId===p.id)))||(typeof predictionPaletteInUse==='function'&&predictionPaletteInUse(p)))return toast('此类别已用于投票数据，可在图例编辑中隐藏；删除前请先修改关联数据');if(state.palette.length===1)return toast('至少保留一个颜色类别');pushHistory();state.palette=state.palette.filter(x=>x.id!==p.id);for(const level of LEVELS)for(const k in state.fills[level])if(state.fills[level][k]===p.id)delete state.fills[level][k];if(state.selected===p.id)state.selected=state.palette[0].id;renderPalette();recolor();renderLegend();renderList();updateProgress();updateBrush();persist()};const logo=logoFor(p);if(logo){const img=document.createElement('img');img.className='party-logo';img.src=logo;img.alt=p.name+'党徽';row.append(img)}row.append(sw,input,count,edit);const order=document.createElement('div');order.className='party-order';for(const [direction,label]of [[-1,'上移'],[1,'下移']]){const b=document.createElement('button');b.className='move-party';b.type='button';b.textContent=direction<0?'↑':'↓';b.dataset.direction=direction;b.title=label+p.name;b.setAttribute('aria-label',label+'画笔：'+p.name);b.disabled=index+direction<0||index+direction>=state.palette.length;b.onclick=()=>moveParty(p.id,direction);order.append(b)}row.append(order,del);root.append(row)});updateBrush()}
let legendLayoutKey='';
function renderLegend(layoutAlreadyFresh=false){const spec=sceneSpec();drawLegend($('legend'),spec,true);positionMapNumberTable();const reserve=legendBox(spec),key=[spec.width,spec.height,reserve.height,state.county,state.level,state.legend.show].join('/');if(data&&view&&key!==legendLayoutKey){legendLayoutKey=key;if(!layoutAlreadyFresh&&!identityPanelsActive()){const t=geometryLayout(currentItems(),state.labels);$('regions').setAttribute('transform',transformOf(t));$('canvasCoasts').setAttribute('transform',transformOf(t));$('borders').setAttribute('transform',transformOf(t));$('districtBorders').setAttribute('transform',transformOf(t));$('townBorders').setAttribute('transform',transformOf(t));refreshMapView();renderMapFurniture()}}}

function updateProgress(){syncCountyChoices();const items=currentItems();$('scopeTitle').textContent=(state.level==='villages'&&state.villageTown?(data.towns.find(f=>f.id===state.villageTown)?.name||''):state.county||'全台')+levelLabel(state.level)+(state.fillMode==='prediction'?' · 用户预测':'');if(focusedCanvasArea()&&items.length===1)$('scopeTitle').textContent=[state.county,items[0].town,items[0].name].filter(Boolean).join(' · ');if(state.workspaceMode==='free'&&state.level==='counties')$('scopeTitle').textContent='县市地图 · '+(state.county||'全部地区');if(state.fillMode==='prediction')$('scopeTitle').textContent=(state.county||'全台')+' · 2026 '+({mayor:'县市长',council:'议员',township:'乡镇市区长'})[state.predictionOffice]+'预测';$('progress').textContent='';$('regionCount').textContent=items.length;$('islandNote').textContent='离岛采用移位示意，非实际相对位置';syncElectionControls()}
function renderList(){const root=$('regionList');root.replaceChildren();const q=simplify($('search').value.trim()),items=currentItems().filter(f=>(f.county+(f.town||'')+f.name).includes(q));if(!items.length){root.innerHTML='<p class="empty-search">没有找到匹配的区域</p>';return}items.slice(0,300).forEach(f=>{const b=document.createElement('button');b.className='region-item';const dot=document.createElement('span');dot.className='region-dot';dot.style.background=fillColor(f);const t=document.createElement('span');t.textContent=f.name;const sub=document.createElement('small');sub.textContent=state.level!=='counties'?f.county+(f.town?' · '+f.town:''):'';b.append(dot,t,sub);b.title=state.workspaceMode==='history'?`查看${f.name}的2022年结果`:villageDrilldownActive()?regionDetail(f):`点击为${f.county}${f.name}填色`;b.onclick=()=>paint(f);root.append(b)});if(items.length>300){const more=document.createElement('p');more.className='data-help';more.textContent='显示前 300 个结果，请筛选县市、乡镇或输入名称查找。';root.append(more)}}
function svgEl(tag,attrs){const el=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs||{}))el.setAttribute(k,v);return el}
// Shared party-logo renderer for live SVG, exported maps and winner tables.
// A local clipPath gives every emblem the same circular silhouette and size.
let circularPartyLogoSequence=0;
function appendCircularPartyLogo(group,href,x,y,size,attributes={}){
 if(!href)return null;
 const id='party-logo-circle-'+(++circularPartyLogoSequence);
 const defs=svgEl('defs'),clip=svgEl('clipPath',{id,clipPathUnits:'userSpaceOnUse'});
 clip.append(svgEl('circle',{cx:x+size/2,cy:y+size/2,r:size/2}));
 defs.append(clip);
 const logo=svgEl('image',{href,x,y,width:size,height:size,preserveAspectRatio:'xMidYMid slice',
  'clip-path':'url(#'+id+')',...attributes});
 group.append(defs,logo);
 return logo;
}

const seatTiePatternIds=new Map();
let seatTieSequence=0;
function resetSeatTiePatterns(){
 seatTiePatternIds.clear();
 const defs=document.getElementById('seatTiePatterns');
 if(defs)defs.replaceChildren();
}
// All co-leaders receive equal-width alternating 45-degree stripes.
// The map and the exported SVG share these inline definitions.
function seatTiePatternFill(parties){
 const sorted=[...new Map((parties||[]).filter(p=>p&&p.color).map(p=>[String(p.id||p.name||p.color),{id:String(p.id||p.name||p.color),color:p.color}])).values()]
  .sort((a,b)=>a.id.localeCompare(b.id,'zh'));
 if(!sorted.length)return '#edf1e9';
 if(sorted.length===1)return sorted[0].color;
 const map=$('map');
 if(!map)return sorted[0].color;
 let defs=document.getElementById('seatTiePatterns');
 if(!defs){defs=svgEl('defs',{id:'seatTiePatterns'});map.prepend(defs)}
 const key=sorted.map(p=>p.id+'='+p.color).join('|');
 if(seatTiePatternIds.has(key))return 'url(#'+seatTiePatternIds.get(key)+')';
 const id='seat-tie-'+(++seatTieSequence),band=8,period=band*sorted.length;
 const pattern=svgEl('pattern',{id,patternUnits:'userSpaceOnUse',width:period,height:period,patternTransform:'rotate(45)','data-seat-tie-count':sorted.length});
 sorted.forEach((p,i)=>pattern.append(svgEl('rect',{x:i*band,y:0,width:band+.08,height:period,fill:p.color,'data-seat-tie-party':p.id})));
 defs.append(pattern);seatTiePatternIds.set(key,id);
 return 'url(#'+id+')';
}
// Self-contained stripes for separate SVGs (side legends and by-election maps).
// Same party co-leaders keep their party color, rather than acquiring a fictitious second color.
function localTiePatternFill(defs,parties,band=8){
 const sorted=[...new Map((parties||[]).filter(p=>p?.color).map(p=>[String(p.id||p.name||p.color),p])).values()].sort((a,b)=>String(a.id||a.name||a.color).localeCompare(String(b.id||b.name||b.color),'zh'));
 if(!sorted.length)return '#edf1e9';
 if(sorted.length===1)return sorted[0].color;
 const key=sorted.map(p=>String(p.id||p.name||p.color)+'='+p.color).join('|')+'@'+band;
 const existing=[...defs.children].find(n=>n.getAttribute('data-vote-tie-key')===key);
 if(existing)return 'url(#'+existing.id+')';
 const id='vote-tie-'+(++seatTieSequence),period=band*sorted.length;
 const pattern=svgEl('pattern',{id,patternUnits:'userSpaceOnUse',width:period,height:period,patternTransform:'rotate(45)','data-vote-tie-key':key,'data-vote-tie-count':sorted.length});
 sorted.forEach((p,i)=>pattern.append(svgEl('rect',{x:i*band,y:0,width:band+.08,height:period,fill:p.color})));
 defs.append(pattern);return 'url(#'+id+')';
}
function voteTieLegendFill(root,parties){
 const defs=svgEl('defs');root.append(defs);return localTiePatternFill(defs,parties,3);
}
function predictionTieColors(leaders){return (leaders||[]).map(r=>{const p=predictionParty(r.party||r.candidate?.party);return {id:p.id,color:p.color}})}
function freeVoteTieColors(leaders){return (leaders||[]).map(r=>({id:r.partyId,color:paletteById(r.partyId)?.color}));}
function seatTieLeaderColors(counts,colorOf){
 const entries=counts instanceof Map?[...counts]:Object.entries(counts||{});
 const max=Math.max(0,...entries.map(([,seats])=>Number(seats)||0));
 return max?entries.filter(([,seats])=>seats===max).map(([id])=>({id,color:colorOf(id)})):[];
}
function bounds(items){return [Math.min(...items.map(x=>x.box[0])),Math.min(...items.map(x=>x.box[1])),Math.max(...items.map(x=>x.box[2])),Math.max(...items.map(x=>x.box[3]))]}
const isNationwide=()=>!state.county;
function councilVisibleIdentity(){return exportPanelFilter||(state.level==='council'&&state.workspaceMode==='prediction'&&state.fillMode==='prediction'?state.councilViewScope:'all')}
function panelIdentities(){if(historicalCombinedMap())return History2022View.combinedIdentities().filter(id=>!exportPanelFilter||exportPanelFilter===id);if(typeof History2022View!=='undefined'&&History2022View.active()&&History2022View.kind()==='council')return [...ELECTORATE_ORDER,'indigenous'].filter(id=>(!exportPanelFilter||exportPanelFilter===id)&&currentItems().some(f=>featureElectorate(f)===id));const order=legislativeFourPanelsActive()?LEGISLATIVE_FREE_ORDER:ELECTORATE_ORDER,selected=state.level==='council'?councilVisibleIdentity():'all';return selected&&selected!=='all'?[selected]:order}
function furnitureFooterHeight(){return Math.max(126,state.legend.show?legendMetrics(legendReserveEntries()).height+48:0)}
function standardGeographicScene(nationwide,townCount=0){
 const base=nationwide?{width:1400,height:1700,pad:160,font:25}:{width:1200,height:900,pad:110,font:18};
 const room=townCount>=35?180:townCount>=27?125:townCount>0?60:0;
 return {...base,height:base.height+room};
}
function standardGeographicTransform(b,area,gutter){
 const left=area.left+gutter,right=area.right-gutter,w=Math.max(1,right-left),h=Math.max(1,area.bottom-area.top),scale=Math.min(w/Math.max(.0001,b[2]-b[0]),h/Math.max(.0001,b[3]-b[1]));
 return {scale,tx:(left+right)/2-(b[0]+b[2])/2*scale,ty:(area.top+area.bottom)/2-(b[1]+b[3])/2*scale,labelLeft:area.left,labelRight:area.right,area};
}
// Archive maps use the same fitted geographic frame at each result layer.
function compactArchiveMap(){
 return !!globalThis.IslandMapLayout&&state.workspaceMode==='history'&&!document.body.classList.contains('comparison-embedded')&&!historicalLegislativeMultiBadges()&&
  ['counties','towns','council','legislative'].includes(state.level);
}
function archiveNarrowViewport(){return typeof matchMedia==='function'&&matchMedia('(max-width:700px)').matches}
function archiveGeographicScene(nationwide,narrow=archiveNarrowViewport()){
 const base=standardGeographicScene(nationwide);
 return {...base,...(narrow?(nationwide?{font:40,pad:125}:{width:790,font:24,pad:28}):{pad:nationwide?125:85})};
}
function archiveGeographicArea(spec,footer=0){return {left:40,right:spec.width-40,top:56,bottom:spec.height-footer-25}}
function archiveMapViewport(spec,footer,compact){
 return {x:0,y:0,w:spec.width,h:compact?Math.max(1,spec.height-footer+45):spec.height};
}
function sceneSpec(){if(historicalCombinedMap()){const n=panelIdentities().length,base=state.county?{width:n===4?2000:1600,height:n===4?1630:1450,pad:80,font:32}:{width:3200,height:2650,pad:110,font:40};return{...base,height:base.height+furnitureFooterHeight()}}const panels=identityPanelsActive()?panelIdentities().length:0,base=panels===1?(state.county?{width:1200,height:900,pad:110,font:18}:{width:1400,height:1700,pad:160,font:25}):panels===4?(state.county?{width:2800,height:1500,pad:130,font:26}:{width:3200,height:2300,pad:180,font:28}):identityPanelsActive()?(state.county?{width:2400,height:1050,pad:120,font:26}:{width:3000,height:2100,pad:180,font:28}):standardGeographicScene(isNationwide());const n=data&&state.level==='villages'&&state.villageTown?currentItems().length:0;const townNames=directTownNameLabels()||(state.level==='villages'&&!!state.county&&!state.villageTown);const townCount=townNames&&data?.towns?data.towns.reduce((count,f)=>count+(f.county===state.county),0):0;const calloutRoom=compactArchiveMap()?0:townCount>=35?180:townCount>=27?125:townNames?60:0;const mapHeight=Math.max(base.height+calloutRoom,n&&n<=120?n*8+220:0);const compact=compactArchiveMap()&&!identityPanelsActive(),archive=compact?archiveGeographicScene(isNationwide()):base;return{...archive,height:mapHeight+furnitureFooterHeight()}}
function mapKeyRailWidth(spec){
 // Free nationwide overview has no administrative index.
 if(typeof freeNationwideDistrictMap==='function'&&freeNationwideDistrictMap())return 160;
 const pixels=typeof document!=='undefined'?$('map')?.getBoundingClientRect().width:0;
 return Math.max(310,legendMetrics(legendReserveEntries()).width+80,pixels?155*spec.width/pixels+55:0);
}

function contentArea(spec){return{left:45,right:spec.width-115,top:145,bottom:spec.height-furnitureFooterHeight()-28}}
function fittedView(){const s=sceneSpec();return archiveMapViewport(s,furnitureFooterHeight(),compactArchiveMap())}
// Keep geometry movement cheap; expensive collision/leader layout runs only
// after navigation settles. Ordinary county/town labels move with the SVG.
let viewFrame=0,navigationLabelTimer=0,paintedView=null;
function flushView(){
 if(viewFrame){cancelAnimationFrame(viewFrame);viewFrame=0}
 if(view){$('map').setAttribute('viewBox',`${view.x} ${view.y} ${view.w} ${view.h}`);paintedView={...view}}
 // The index is in normal document flow; map-only viewBox updates need no DOM repositioning.
}
function scheduleNavigationLabels(){
 clearTimeout(navigationLabelTimer);
 navigationLabelTimer=setTimeout(()=>{navigationLabelTimer=0;renderLabels()},160);
}
function applyView(){
 if(!view)return;
 if(!viewFrame)viewFrame=requestAnimationFrame(()=>{viewFrame=0;flushView()});
 // Village administrative index numbers stay stable while panning and zooming.
}
// A full render is not necessarily a navigation. Preserve the user's camera
// only within the same map scope; explicit Fit still resets to the full map.
let renderedMapScope='';
function mapViewScope(){
 const h=typeof History2022View!=='undefined'&&History2022View.active()?History2022View:null;
 const local=!h&&typeof localPredictionActive==='function'&&localPredictionActive();
 return JSON.stringify([state.workspaceMode,state.level,state.county,state.villageTown,state.villageUnit,
  activeElectorate(),identityPanelsActive()?panelIdentities():null,exportPanelFilter,
  h?[h.office(),h.year(),h.legislativeBallot(),h.legislativeScale(),h.routeSelection().electorate,h.routeSelection().focus,h.routeSelection().townFocus]:null,
  !h&&state.workspaceMode==='prediction'?[state.predictionOffice,state.predictionScale,local?state.predictionRegion:'']:null]);
}
function cameraForLayout(previous,oldBase,nextBase){
 if(!previous||!oldBase||!(oldBase.w>0&&oldBase.h>0&&previous.w>0&&previous.h>0))return {...nextBase};
 if(previous.x===oldBase.x&&previous.y===oldBase.y&&previous.w===oldBase.w&&previous.h===oldBase.h)return {...nextBase};
 if(oldBase.x===nextBase.x&&oldBase.y===nextBase.y&&oldBase.w===nextBase.w&&oldBase.h===nextBase.h)return {...previous};
 const ratio=previous.w/oldBase.w,w=nextBase.w*ratio,h=nextBase.h*ratio;
 return{x:nextBase.x+((previous.x+previous.w/2-oldBase.x)/oldBase.w)*nextBase.w-w/2,
  y:nextBase.y+((previous.y+previous.h/2-oldBase.y)/oldBase.h)*nextBase.h-h/2,w,h};
}
function refreshMapView(){
 const scope=mapViewScope(),next=fittedView();
 view=scope===renderedMapScope?cameraForLayout(view,baseView,next):{...next};
 baseView={...next};renderedMapScope=scope;flushView();renderLabels();
}
function fit(){view=fittedView();baseView={...view};renderedMapScope=mapViewScope();flushView();renderLabels()}

function geometryLayout(items,labels=true){if(!items.length)items=data.counties.filter(f=>!state.county||f.name===state.county);const spec=sceneSpec(),compactTown=state.level==='towns'&&!!state.county&&!offshoreTownMap(),compact=compactArchiveMap(),area={left:40,right:spec.width-40,top:compact?56:compactTown?65:105,bottom:spec.height-furnitureFooterHeight()-(compact?25:compactTown?45:100)},b=bounds(items);if(items.some(belowIslandTown))area.bottom-=48;const history=typeof History2022View!=='undefined'&&History2022View.active()?History2022View:null;const historicalPresidential=history&&['president','governor','legislative','national-assembly','provincial-council'].includes(history.office?.());const scopeCounties=history?(history.historicalCountyFeatures?.()||[]):data.counties;const visibleOutlines=historicalPresidential?[]:historicalMapFocus()||focusedCanvasArea()?[]:state.level==='villages'&&state.villageTown?data.towns.filter(f=>f.id===state.villageTown):state.level!=='counties'?scopeCounties.filter(f=>!state.county||(f.county||f.name)===state.county):[];for(const outline of visibleOutlines){b[0]=Math.min(b[0],outline.box[0]);b[1]=Math.min(b[1],outline.box[1]);b[2]=Math.max(b[2],outline.box[2]);b[3]=Math.max(b[3],outline.box[3])}for(const q of activeInsetDefinitions()){b[0]=Math.min(b[0],q.box[0]);b[1]=Math.min(b[1],q.box[1]);b[2]=Math.max(b[2],q.box[2]);b[3]=Math.max(b[3],q.box[3])}const gutter=labels?(compact?(state.county?(archiveNarrowViewport()?28:85):125):!state.county?160:compactTown?65:state.level==='villages'?95:110):20;return standardGeographicTransform(b,area,gutter)}
// Historical scope is independent of the modern administrative boundaries, especially before 2010.
function historicalMapFocus(){
 const h=typeof History2022View!=='undefined'&&History2022View.active()?History2022View:null;
 if(!h||!state.county||state.level==='counties')return false;
 const route=h.routeSelection?.();return !!(route?.townFocus||route?.focus);
}
function identityPanelBounds(){
 if(historicalMapFocus()&&currentItems().length)return bounds(currentItems());
 if(historicalCombinedMap()){const counties=History2022View.historicalCountyFeatures().filter(f=>!state.county||(f.county||f.name)===state.county);const items=currentItems();const geo=[...counties,...items];if(geo.length)return bounds(geo)}
 const historicTowns=typeof History2022View!=='undefined'&&History2022View.active()&&History2022View.office()==='council'?
  History2022View.historicTownFeatures():null;
 const geography=(historicTowns||data.counties).filter(f=>!state.county||(historicTowns?f.county:f.name)===state.county);
 return bounds(geography.length?geography:currentItems());
}
function identityPanelLayouts(){
 if(!identityPanelsActive()||!data)return[];
 if(historicalCombinedMap()){
  const ids=panelIdentities(),spec=sceneSpec(),a=typeof compactArchiveMap==='function'&&compactArchiveMap()?archiveGeographicArea(spec,furnitureFooterHeight()):contentArea(spec),gap=32,head=76;
  const left=a.left,right=a.right,top=a.top,bottom=a.bottom,split=ids.length>1&&ids[0]==='regional',cut=split?left+(right-left)*.64:right;
  const smallCount=ids.length-1,smallHeight=split?(bottom-top-(smallCount-1)*gap)/smallCount:0;
  const b=identityPanelBounds();for(const q of activeInsetDefinitions()){b[0]=Math.min(b[0],q.box[0]);b[1]=Math.min(b[1],q.box[1]);b[2]=Math.max(b[2],q.box[2]);b[3]=Math.max(b[3],q.box[3])}
  const items=currentItems();
  return ids.map((identity,i)=>{
   const width=(right-left-gap*(ids.length-1))/ids.length;
   const area=split?(i===0?{left,right:cut-gap,top:top+head,bottom}:{left:cut,right,top:top+(i-1)*(smallHeight+gap)+head,bottom:top+(i-1)*(smallHeight+gap)+smallHeight}):{left:left+i*(width+gap),right:left+i*(width+gap)+width,top:top+head,bottom};
   const pad=i===0?65:32,scale=Math.min((area.right-area.left-pad*2)/Math.max(.001,b[2]-b[0]),(area.bottom-area.top-pad*2)/Math.max(.001,b[3]-b[1]));
   const features=items.filter(f=>featureElectorate(f)===identity);
   const mapLevel=features[0]?.combinedLevel||(History2022View.allLegislative()&&identity==='regional'?'district':'');
   const panel={identity,label:electorateName(identity),townLevel:mapLevel==='town',mapLevel,items:features,area,t:{scale,tx:(area.left+area.right)/2-(b[0]+b[2])/2*scale,ty:(area.top+area.bottom)/2-(b[1]+b[3])/2*scale,labelLeft:area.left+8,labelRight:area.right-8,area}};
   return panel;
  })
 }
 const identities=panelIdentities(),spec=sceneSpec(),area=contentArea(spec),gap=26,left=area.left+8,right=Math.min(area.right-8,spec.width-mapKeyRailWidth(spec)),top=area.top+52,bottom=area.bottom-12,columns=identities.length===4?2:identities.length,rows=Math.ceil(identities.length/columns),panelWidth=(right-left-gap*(columns-1))/columns,panelHeight=(bottom-top-gap*(rows-1))/rows;
 const b=identityPanelBounds();for(const q of activeInsetDefinitions()){b[0]=Math.min(b[0],q.box[0]);b[1]=Math.min(b[1],q.box[1]);b[2]=Math.max(b[2],q.box[2]);b[3]=Math.max(b[3],q.box[3])}
 const mapPad=state.county?90:110,scale=Math.min((panelWidth-mapPad*2)/Math.max(.0001,b[2]-b[0]),(panelHeight-mapPad)/Math.max(.0001,b[3]-b[1]));
 return identities.map((identity,index)=>{const column=index%columns,row=Math.floor(index/columns),x=left+column*(panelWidth+gap),y=top+row*(panelHeight+gap),panelArea={left:x,right:x+panelWidth,top:y,bottom:y+panelHeight};return{identity,label:historicalCombinedMap()&&identity==='party'&&History2022View.year()<2008?'不分区席次计算票':electorateName(identity),townLevel:legislativeFourPanelsActive()&&identity!=='regional',items:currentItems().filter(f=>featureElectorate(f)===identity),area:panelArea,t:{scale,tx:(panelArea.left+panelArea.right)/2-(b[0]+b[2])/2*scale,ty:(panelArea.top+panelArea.bottom+mapPad)/2-(b[1]+b[3])/2*scale,labelLeft:panelArea.left+8,labelRight:panelArea.right-8,area:panelArea}}})
}
function identityPanelFor(f){return identityPanelLayouts().find(p=>p.identity===featureElectorate(f))}
function transformOf(t){return `translate(${t.tx} ${t.ty}) scale(${t.scale})`}
const labelCanvas=document.createElement('canvas').getContext('2d'),labelPaths=new WeakMap();
function regionContains(f,x,y,t){let path=labelPaths.get(f);if(!path){path=new Path2D(f.d);labelPaths.set(f,path)}return labelCanvas.isPointInPath(path,(x-t.tx)/t.scale,(y-t.ty)/t.scale,'evenodd')}

function leaderFrames(t,pad=6){if(!t||!Number.isFinite(t.scale))return[];
 return (t.insetFrames??activeInsetDefinitions()).map(q=>[q.box[0]*t.scale+t.tx-pad,q.box[1]*t.scale+t.ty-pad,
 q.box[2]*t.scale+t.tx+pad,q.box[3]*t.scale+t.ty+pad]);}
function leaderIn(x,y,b){return x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]}
function leaderOverlap(a,b){return a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]}
function leaderCross(x,y,xx,yy,b){
 if(leaderIn(x,y,b)&&leaderIn(xx,yy,b))return false;
 let lo=0,hi=1;const dx=xx-x,dy=yy-y;
 for(const [p,q] of [[-dx,x-b[0]],[dx,b[2]-x],[-dy,y-b[1]],[dy,b[3]-y]]){
  if(!p){if(q<0)return false}else{const z=q/p;if(p<0){if(z>hi)return false;lo=Math.max(lo,z)}else{if(z<lo)return false;hi=Math.min(hi,z)}}
 }
 return lo<=hi;
}

/* A shared orthogonal callout router. Reject intersecting and overlapping
 * leader strokes, including parallel strokes on the same perimeter rail.
 * It checks existing name rectangles too: a line must never point through
 * someone else's name. The same geometry is used by county and town maps. */
function mapLeaderSegments(points){
 return points.slice(1).map((end,i)=>[points[i],end]);
}
function mapLeaderSegmentConflict(a,b,pad=1.0){
 // Check actual geometry, including diagonal fan segments. Bounding boxes
 // alone cannot distinguish crossing diagonal lines from separate ones.
 const [aa,ab]=a,[ba,bb]=b;
 if([0,1].some(i=>Math.max(aa[i],ab[i])+pad<Math.min(ba[i],bb[i])||Math.max(ba[i],bb[i])+pad<Math.min(aa[i],ab[i])))return false;
 const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const on=(p,q,r)=>Math.abs(cross(p,q,r))<1e-8&&r[0]>=Math.min(p[0],q[0])-1e-8&&r[0]<=Math.max(p[0],q[0])+1e-8&&r[1]>=Math.min(p[1],q[1])-1e-8&&r[1]<=Math.max(p[1],q[1])+1e-8;
 const [p,q]=a,[u,v]=b,c1=cross(p,q,u),c2=cross(p,q,v),c3=cross(u,v,p),c4=cross(u,v,q);
 if(c1*c2<0&&c3*c4<0||on(p,q,u)||on(p,q,v)||on(u,v,p)||on(u,v,q))return true;
 const distance=(r,x,y)=>{const dx=y[0]-x[0],dy=y[1]-x[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((r[0]-x[0])*dx+(r[1]-x[1])*dy)/d)):0;return Math.hypot(r[0]-x[0]-t*dx,r[1]-x[1]-t*dy)};
 return Math.min(distance(p,u,v),distance(q,u,v),distance(u,p,q),distance(v,p,q))<pad;
}
function mapLeaderRectIsClear(rect,leaders){
 const box=[rect[0]-.75,rect[1]-.75,rect[2]+.75,rect[3]+.75];
 return leaders.every(points=>mapLeaderSegments(points).every(([a,b])=>
  !leaderIn(a[0],a[1],box)&&!leaderIn(b[0],b[1],box)&&
  !leaderCross(a[0],a[1],b[0],b[1],box)));
}
function mapLeaderClear(points,leaders,occupied,frames=[],strokeGap=1){
 const segments=mapLeaderSegments(points);
 for(const segment of segments){
  if(Math.hypot(segment[1][0]-segment[0][0],segment[1][1]-segment[0][1])<.01)continue;
  for(const rect of occupied){
   const padded=[rect[0]-.75,rect[1]-.75,rect[2]+.75,rect[3]+.75];
   if(leaderIn(segment[0][0],segment[0][1],padded)||
    leaderIn(segment[1][0],segment[1][1],padded)||
    leaderCross(segment[0][0],segment[0][1],segment[1][0],segment[1][1],padded))return false;
  }
  for(const frame of frames)
   if(leaderCross(segment[0][0],segment[0][1],segment[1][0],segment[1][1],frame))return false;
  for(const previous of leaders)for(const other of mapLeaderSegments(previous))
   if(mapLeaderSegmentConflict(segment,other,strokeGap))return false;
 }
 return true;
}
function mapOrthogonalLeader(anchor,side,x,y,width,coast,leaders,occupied,area,frames=[],strokeGap=1){
 const sign=side==='left'?-1:1,end=x-sign*(width/2+6);
 // Leave the visual-centre dot fixed. A short optional vertical stub allows
 // nearby callouts to use independent lanes rather than sharing a stem.
 const departures=[0,-5,5,-10,10,-16,16,-24,24,-36,36,-50,50,-70,70];
 for(const delta of departures){
  const yy=anchor.y+delta;
  if(yy<area.top+3||yy>area.bottom-3)continue;
  for(let n=0;n<24;n++){
   const rail=coast+sign*(8+n*(strokeGap>1?4.6:3.4));
   if(sign*(end-rail)<5||rail<area.left+2||rail>area.right-2)continue;
   const points=delta?[[anchor.x,anchor.y],[anchor.x,yy],[rail,yy],[rail,y],[end,y]]:
    [[anchor.x,anchor.y],[rail,anchor.y],[rail,y],[end,y]];
   if(!mapLeaderClear(points,leaders,occupied,frames,strokeGap))continue;
   return{leaderPath:'M'+anchor.x+','+anchor.y+
    (delta?'V'+yy:'')+'H'+rail+'V'+y+'H'+end,leaderPoints:points};
  }
 }
 // Escape through a short orthogonal elbow if every direct perimeter
 // lane is occupied by existing names or other leaders.
 for(const distance of [12,24,-12,-24]){
  const elbow=anchor.x+sign*distance;
  if(elbow<area.left+3||elbow>area.right-3)continue;
  for(const delta of [-12,12,-26,26,-45,45]){
   const yy=anchor.y+delta;
   if(yy<area.top+3||yy>area.bottom-3)continue;
   for(let n=0;n<8;n++){
    const rail=coast+sign*(8+n*(strokeGap>1?4.6:3.4));
    if(sign*(end-rail)<5||rail<area.left+3||rail>area.right-3)continue;
    const points=[[anchor.x,anchor.y],[elbow,anchor.y],[elbow,yy],
     [rail,yy],[rail,y],[end,y]];
    if(!mapLeaderClear(points,leaders,occupied,frames,strokeGap))continue;
    return{leaderPath:'M'+anchor.x+','+anchor.y+'H'+elbow+'V'+yy+
     'H'+rail+'V'+y+'H'+end,leaderPoints:points};
   }
  }
 }
 return null;
}

// Deterministic orthogonal grid escape for names that cannot use a short
// coast rail. Previously drawn labels/lines are solid obstacles, so there
// is no ambiguous crossing and the original interior anchor never moves.
function mapGridLeaderRoute(anchor,side,x,y,width,leaders,occupied,area,frames=[],strokeGap=1){
 const sign=side==='left'?-1:1,end=x-sign*(width/2+6);
 for(const step of [5,3]){
  const left=area.left+2,top=area.top+2;
  const cols=Math.floor((area.right-left-2)/step)+1;
  const rows=Math.floor((area.bottom-top-2)/step)+1;
  if(cols<2||rows<2)continue;
  const total=cols*rows,block=new Uint8Array(total);
  const px=col=>left+col*step,py=row=>top+row*step;
  const mark=(r,pad)=>{
   const xa=Math.max(0,Math.ceil((r[0]-pad-left)/step));
   const xb=Math.min(cols-1,Math.floor((r[2]+pad-left)/step));
   const ya=Math.max(0,Math.ceil((r[1]-pad-top)/step));
   const yb=Math.min(rows-1,Math.floor((r[3]+pad-top)/step));
   for(let j=ya;j<=yb;j++)for(let i=xa;i<=xb;i++)block[j*cols+i]=1;
  };
  for(const rect of occupied)mark(rect,2);
  for(const rect of frames)if(!leaderIn(anchor.x,anchor.y,rect))mark(rect,3);
  for(const points of leaders)for(const [p,q] of mapLeaderSegments(points))
   mark([Math.min(p[0],q[0]),Math.min(p[1],q[1]),
    Math.max(p[0],q[0]),Math.max(p[1],q[1])],Math.max(3,strokeGap+1));
  const sx=Math.round((anchor.x-left)/step),sy=Math.round((anchor.y-top)/step);
  const ex=Math.round((end-left)/step),ey=Math.round((y-top)/step);
  if(sx<0||sx>=cols||ex<0||ex>=cols||sy<0||sy>=rows||ey<0||ey>=rows)continue;
  const start=sy*cols+sx,goal=ey*cols+ex;
  if(block[start]||block[goal])continue;
  const prev=new Int32Array(total);prev.fill(-1);
  const queue=new Int32Array(total),rank=new Uint8Array(total);
  let head=0,tail=1;queue[0]=start;prev[start]=start;rank[start]=0;
  while(head<tail&&prev[goal]===-1){
   const id=queue[head++],cx=id%cols,cy=Math.floor(id/cols);
   const horizontal=ex>=cx?1:-1,vertical=ey>=cy?cols:-cols;
   // Prefer paths that run sideways to the correct map perimeter.
   for(const delta of [horizontal,vertical,-vertical,-horizontal]){
    const nx=delta===1?cx+1:delta===-1?cx-1:cx;
    const ny=Math.abs(delta)===cols?cy+(delta>0?1:-1):cy;
    if(nx<0||nx>=cols||ny<0||ny>=rows)continue;
    const next=id+delta;
    if(prev[next]!==-1||block[next])continue;
    prev[next]=id;queue[tail++]=next;
    if(next===goal)break;
   }
  }
  if(prev[goal]===-1)continue;
  const chain=[];
  for(let id=goal;id!==start;id=prev[id])chain.push([px(id%cols),py(Math.floor(id/cols))]);
  chain.push([px(sx),py(sy)]);chain.reverse();
  const points=[[anchor.x,anchor.y],[chain[0][0],anchor.y],...chain,
   [chain.at(-1)[0],y],[end,y]];
  let reduced=[];
  for(const point of points){
   if(reduced.length&&Math.hypot(point[0]-reduced.at(-1)[0],point[1]-reduced.at(-1)[1])<.01)continue;
   const n=reduced.length;
   if(n>1&&((Math.abs(reduced[n-2][0]-reduced[n-1][0])<.01&&
      Math.abs(reduced[n-1][0]-point[0])<.01)||
     (Math.abs(reduced[n-2][1]-reduced[n-1][1])<.01&&
      Math.abs(reduced[n-1][1]-point[1])<.01)))reduced.pop();
   reduced.push(point);
  }
  if(reduced.length<2||!mapLeaderClear(reduced,leaders,occupied,frames,strokeGap))continue;
  // Grid search can introduce many short zigzags. Shortcut them using the
  // same collision checks, preserving orthogonality and the exact anchor.
  const clean=[reduced[0]];
  for(let i=0;i<reduced.length-1;){
   let jump=null;
   for(let j=reduced.length-1;j>i&&!jump;j--){
    const a=reduced[i],b=reduced[j];
    const candidates=a[0]===b[0]||a[1]===b[1]?[[a,b]]:
     [[a,[b[0],a[1]],b],[a,[a[0],b[1]],b]];
    for(const route of candidates)if(mapLeaderClear(route,leaders,occupied,frames,strokeGap)){
     jump={j,route};break;
    }
   }
   if(!jump){clean.push(reduced[++i]);continue}
   clean.push(...jump.route.slice(1));i=jump.j;
  }
  reduced=[];
  for(const p of clean){
   const n=reduced.length;
   if(n&&Math.hypot(p[0]-reduced[n-1][0],p[1]-reduced[n-1][1])<.01)continue;
   if(n>1&&((Math.abs(reduced[n-2][0]-reduced[n-1][0])<.01&&Math.abs(reduced[n-1][0]-p[0])<.01)||
    (Math.abs(reduced[n-2][1]-reduced[n-1][1])<.01&&Math.abs(reduced[n-1][1]-p[1])<.01)))reduced.pop();
   reduced.push(p);
  }
  // Prefer another label slot over a winding route across the map.
  if(reduced.length>8)continue;
  let leaderPath='M'+anchor.x+','+anchor.y;
  for(let k=1;k<reduced.length;k++){
   const [a,b]=[reduced[k-1],reduced[k]];
   if(Math.abs(a[0]-b[0])<.01)leaderPath+='V'+b[1];
   else if(Math.abs(a[1]-b[1])<.01)leaderPath+='H'+b[0];
   else{leaderPath='';break}
  }
  if(leaderPath)return{leaderPath,leaderPoints:reduced};
 }
 return null;
}

function shortLeader(q,t,occupied,reserve){
 const frames=leaderFrames(t),island=frames.find(b=>leaderIn(q.ax,q.ay,b));
 const area=t.area||contentArea(sceneSpec()),font=q.font,width=Array.from(shownLabel(q.f)).length*font*1.04+8;
 const preferred=q.side==='left'?-1:1,legendReserved=reserve?.width?[reserve.x-5,reserve.y-5,reserve.x+reserve.width+5,reserve.y+reserve.height+5]:null;let best;
 for(const sign of [preferred,-preferred])
 for(const gap of [Math.max(37,font*2.8),Math.max(58,font*4),95,145])
 for(const y of [q.ay,q.y,q.ay+font*1.7,q.ay-font*1.7,q.ay+font*3,q.ay-font*3]){
  const x=q.ax+sign*gap,end=x+(sign<0?6:-6),r=sign<0?[x-width,y-font,x,y+font]:[x,y-font,x+width,y+font];
  if(r[0]<area.left||r[2]>area.right||r[1]<area.top||r[3]>area.bottom)continue;
  if(occupied.some(b=>leaderOverlap(r,b))||legendReserved&&leaderOverlap(r,legendReserved))continue;
  if(island&&(r[0]<island[0]||r[2]>island[2]||r[1]<island[1]||r[3]>island[3]))continue;
  if(!island&&frames.some(b=>leaderOverlap(r,b)))continue;
  if(frames.some(b=>leaderCross(q.ax,q.ay,end,y,b)))continue;
  const score=Math.hypot(end-q.ax,y-q.ay)+(sign===preferred?0:35);
  if(!best||score<best.score)best={x,y,side:sign<0?'left':'right',rect:r,score,leader:'M'+q.ax+','+q.ay+'L'+end+','+y};
 }
 if(!best){
  let sign=preferred;
  if(island&&((sign<0&&q.ax-island[0]<12)||(sign>0&&island[2]-q.ax<12)))sign=-sign;
  const available=island?Math.max(0,(sign<0?q.ax-island[0]:island[2]-q.ax)-8):font*1.5;
  const space=island?Math.min(font,available):available;
  const x=q.ax+sign*space,y=q.ay,end=q.ax+sign*Math.max(0,space-1);
  best={x,y,side:sign<0?'left':'right',rect:sign<0?[x-width,y-font,x,y+font]:[x,y-font,x+width,y+font],leader:'M'+q.ax+','+q.ay+'L'+end+','+y};
 }
 occupied.push(best.rect);Object.assign(q,{x:best.x,y:best.y,side:best.side,leader:best.leader});return q;
}

let mapNumberRows=[],exportNumberRows=null,exportLabelExpected=null;
function mapNumberGroup(f){
 const identity=featureElectorate(f);
 const type=identity&&identity!=='regional'?' · '+electorateName(identity):'';
 return (f.county||'全台')+type;
}
// Lookup numbers are only allowed on a selected county's township map.
function mapAdminIndexAllowed(){return !!state.county&&state.level==='towns'||state.workspaceMode==='free'&&state.level==='villages'}
function mapNumberRecord(f,number){
 if(!mapAdminIndexAllowed())return;
 const record={number:String(number),id:String(f.id),name:f.name,town:f.town||'',group:mapNumberGroup(f),feature:f};
 const dest=exportNumberRows===null?mapNumberRows:exportNumberRows;
 if(!dest.some(r=>r.id===record.id&&r.group===record.group))dest.push(record);
}
function mapNumberSorted(rows){return [...rows].sort((a,b)=>(a.number==='—'?Infinity:Number(a.number))-(b.number==='—'?Infinity:Number(b.number))||a.name.localeCompare(b.name,'zh'))}
// Unplaced labels remain selectable in the existing index; never invent a map number.
function recordUnplacedMapLabels(named,placements){
 if(exportNumberRows!==null)return;
 const shown=new Set(placements.map(q=>String(q.f.id)));
 for(const feature of named)if(!shown.has(String(feature.id)))mapNumberRecord(feature,'—');
}
function mapNumberNameCounts(rows){
 const counts=new Map();for(const row of rows)counts.set(row.name,(counts.get(row.name)||0)+1);return counts;
}
function mapNumberDisplayName(row,rows,nameCounts=mapNumberNameCounts(rows)){
 if((nameCounts.get(row.name)||0)<=1)return row.name;
 return [row.group,row.town,row.name].filter(Boolean).join(' · ');
}
let mapNumberTableCache=null;
function renderMapNumberTable(){
 const panel=$('mapNumberKey'),layout=$('mapWithKey'),body=$('mapNumberKeyRows');
 if(!panel||!layout||!body)return;
 const indexParent=globalThis.IslandMapLayout?.indexParent()||layout;if(panel.parentElement!==indexParent)indexParent.append(panel);
 const rows=state.labels&&mapAdminIndexAllowed()?mapNumberSorted(mapNumberRows):[],nameCounts=mapNumberNameCounts(rows);
 panel.hidden=!rows.length;layout.classList.toggle('has-number-key',!!rows.length);
 const mode=state.workspaceMode,previous=mapNumberTableCache;
 const same=previous?.mode===mode&&previous.rows.length===rows.length&&body.children.length===rows.length&&rows.every((r,i)=>{const p=previous.rows[i];return r.id===p.id&&r.number===p.number&&r.name===p.name&&r.group===p.group&&r.town===p.town&&r.feature===p.feature});
 if(!same){
 const active=document.activeElement,focused=body.contains(active)?active.closest('tr[data-region]')?.dataset.region:null;
 const fragment=document.createDocumentFragment();
 const omitted=rows.filter(r=>r.number==='—').length;
 $('mapNumberKeyCount').textContent=rows.length+'项'+(omitted?' · '+omitted+'项未标注':'');
 for(const row of rows){
  const tr=document.createElement('tr'),code=document.createElement('th'),name=document.createElement('td');
  code.scope='row';code.className='number-key-number';code.textContent=row.number;
  if(row.number==='—'){code.title='地图空间不足，未放置标注；可点击名称定位';code.setAttribute('aria-label','地图未标注');tr.dataset.unplacedLabel='true'}
  const button=document.createElement('button');button.type='button';
  button.className='number-key-action';button.textContent=mapNumberDisplayName(row,rows,nameCounts);
  button.setAttribute('aria-label',(state.workspaceMode==='history'?'查看结果：':'选择区域：')+button.textContent);
  name.append(button);tr.dataset.region=row.id;
  const feature=row.feature;
  if(feature){
   tr.addEventListener('pointerenter',()=>toggleLabelRegionHighlight(feature,true));
   tr.addEventListener('pointerleave',()=>toggleLabelRegionHighlight(feature,false));
   tr.addEventListener('focusin',()=>toggleLabelRegionHighlight(feature,true));
   tr.addEventListener('focusout',()=>toggleLabelRegionHighlight(feature,false));
   tr.addEventListener('click',()=>{toggleLabelRegionHighlight(feature,false);paint(feature)});
  }
  tr.append(code,name);fragment.append(tr);
 }
 body.replaceChildren(fragment);mapNumberTableCache={mode,rows};
 if(focused){const button=[...body.children].find(tr=>tr.dataset.region===focused)?.querySelector('button');button?.focus({preventScroll:true})}
 }
 // Use actual label typography as the index's baseline, rather than an
 // unrelated fixed HTML size. Cache this at label render time so panning is cheap.
 const sizes=[...document.querySelectorAll('#labels text[data-label]')].slice(0,80)
  .map(node=>Number(node.getAttribute('font-size'))).filter(size=>size>0).sort((a,b)=>a-b);
 panel.dataset.referenceFont=String(sizes.length?sizes[Math.floor(sizes.length/2)]:sceneSpec().font);
 positionMapNumberTable();
}

function positionMapNumberTable(){
 const panel=$('mapNumberKey'),layout=$('mapWithKey');
 if(!panel||!layout)return;
 // Keep the interactive index in normal flow so zoom never obscures the map.
 const indexParent=globalThis.IslandMapLayout?.indexParent()||layout;if(panel.parentElement!==indexParent)indexParent.append(panel);
 if(!panel.classList.contains('index-window-floating'))panel.removeAttribute('style');
 panel.classList.remove('map-number-key--compact');
}
if(typeof window!=='undefined')window.addEventListener('resize',()=>positionMapNumberTable());

function mapLabelCandidatePoints(f,t){
 const points=[f.center,f.labelAnchor].filter(Boolean).map(p=>({x:p[0]*t.scale+t.tx,y:p[1]*t.scale+t.ty}));
 const b=f.box;for(const i of [5,6,4,7,3,8,2,9])for(const j of [5,6,4,7,3,8,2,9])
  points.push({x:(b[0]+(b[2]-b[0])*i/12)*t.scale+t.tx,y:(b[1]+(b[3]-b[1])*j/12)*t.scale+t.ty});
 return points;
}
function mapLabelFit(f,t,width,height,used,area,reserve){
 const b=f.box;
 if((b[2]-b[0])*t.scale<width||(b[3]-b[1])*t.scale<height)return null;
 for(const p of mapLabelCandidatePoints(f,t)){
  const r=[p.x-width/2,p.y-height/2,p.x+width/2,p.y+height/2];
  if(r[0]<area.left||r[2]>area.right||r[1]<area.top||r[3]>area.bottom)continue;
  if(reserve&&leaderOverlap(r,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))continue;
  if(used.some(other=>leaderOverlap(r,other)))continue;
  if(![-.45,0,.45].every(dx=>[-.45,0,.45].every(dy=>regionContains(f,p.x+dx*width,p.y+dy*height,t))))continue;
  return{x:p.x,y:p.y,rect:r};
 }
 return null;
}
function mapLabelAnchor(f,t){
 for(const p of mapLabelCandidatePoints(f,t)){
  if(regionContains(f,p.x,p.y,t))return{x:p.x,y:p.y};
 }
 return null;
}
function insetDefinitionForFeature(f){
 const definitions=insetDefinitions();
 const town=f.town||f.name, insetTown=f.county==='金门县'&&town==='乌丘乡'?'乌坵乡':town;
 return definitions.find(q=>q.town&&(q.town===f.name||q.town===insetTown))||
  definitions.find(q=>q.county===f.name)||
  definitions.find(q=>q.county===f.county)||null;
}
function isInsetIslandFeature(f){return !!insetDefinitionForFeature(f)}
function mapInsetLabelFit(f,t,width,height,used,area,reserve){
 const definition=insetDefinitionForFeature(f);if(!definition)return null;
 const insetTitle=f.name===definition.county||f.name===definition.town||definition.town==='乌坵乡'&&f.name==='乌丘乡';
 const xMap=insetTitle?definition.label[0]:(f.box[0]+f.box[2])/2;
 const featureBottom=f.box[3]*t.scale+t.ty;
 const x0=xMap*t.scale+t.tx;
 const y0=featureBottom+height/2+2;
 const minX=area.left+width/2,maxX=area.right-width/2;
 const clampX=x=>Math.max(minX,Math.min(maxX,x));
 const fallback={x:clampX(x0),y:y0,rect:[clampX(x0)-width/2,y0-height/2,clampX(x0)+width/2,y0+height/2]};
 for(const dy of [0,height*.8,height*1.6])
 for(const dx of [0,-width*.3,width*.3,-width*.6,width*.6]){
  const x=clampX(x0+dx),y=y0+dy,r=[x-width/2,y-height/2,x+width/2,y+height/2];
  if(r[0]<area.left||r[2]>area.right||r[1]<area.top||r[3]>sceneSpec().height-8)continue;
  if(reserve&&leaderOverlap(r,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))continue;
  if(used.some(other=>leaderOverlap(r,other)))continue;
  return{x,y,rect:r};
 }
 return fallback;
}
function districtMapNumber(f){
 if(!['council','legislative'].includes(state.level)||f.parentDistrictId||f.legislativeTown)return '';
 const value=String(f.number??'').trim();
 const direct=value.match(/^(?:第\s*)?(\d+)(?:\s*(?:选|選)(?:举|舉)?(?:区|區)?)?$/);
 if(direct)return String(Number(direct[1]));
 const embedded=String(f.name||'').match(/第\s*(\d+)\s*(?:选|選)(?:举|舉)?(?:区|區)?/);
 return embedded?String(Number(embedded[1])):'';
}
// Electoral numbers are distinct from administrative names and index references.
function districtNumbersApplicable(){return ['council','legislative'].includes(boundaryOffice())}
function districtNumbersVisible(){return districtNumbersApplicable()?state.districtNumbers!==false:state.labels}
function mapFeatureLabel(f){
 const number=districtMapNumber(f),name=shownLabel(f);
 if(!districtNumbersApplicable())return state.labels?name:'';
 if(number&&districtNumbersVisible())return number;
 if(!state.labels)return '';
 if(!number)return name;
 // A numbered constituency is not itself an administrative name. Keep only an actual geographic name, if present.
 const raw=String(f.name||'').trim(),local=f.county&&raw.startsWith(f.county)?raw.slice(f.county.length).trim():raw;
 const geographic=local.replace(/^(?:第\s*)?\d+\s*(?:选|選)(?:举|舉)?(?:区|區)?\s*/,'').replace(/^[（(\s·:：-]+|[）)\s]+$/g,'').trim();
 return /^\d+$/.test(geographic)?'':geographic;
}
function mapLabelsVisible(){return state.labels||districtNumbersApplicable()&&districtNumbersVisible()}
// The detail-map renderer can adapt names; main-map numbers keep one font size.
function mapAdaptiveLabel(f,t,text,font,used,area,reserve){
 for(const ratio of [1]){
  const size=Math.max(7,font*ratio);
  const width=Array.from(text).length*size*.95+9,height=size*1.65+5;
  const pos=mapLabelFit(f,t,width,height,used,area,reserve);
  if(pos)return{...pos,font:size};
 }
 return null;
}
function mapOutsideLabelFit(f,t,text,font,used,area,reserve,items,leaders=[]){
 const anchor=mapLabelAnchor(f,t);if(!anchor)return null;
 const width=Array.from(text).length*font+12,height=font*1.5+6;
 const boxes=items.map(item=>[item.box[0]*t.scale+t.tx,item.box[1]*t.scale+t.ty,item.box[2]*t.scale+t.tx,item.box[3]*t.scale+t.ty]);
 for(const distance of [24,38,56,78,105,140,185,240])for(const [dx,dy]of [[-1,0],[1,0],[-1,-.5],[1,-.5],[-1,.5],[1,.5],[0,-1],[0,1]]){
  const x=anchor.x+dx*distance,y=anchor.y+dy*distance,rect=[x-width/2,y-height/2,x+width/2,y+height/2];
  if(rect[0]<area.left||rect[2]>area.right||rect[1]<area.top||rect[3]>area.bottom)continue;
  if(reserve&&leaderOverlap(rect,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))continue;
  if(used.some(other=>leaderOverlap(rect,other))||boxes.some(box=>leaderOverlap(rect,box)))continue;
  const frames=leaderFrames(t,5);if(frames.some(box=>leaderOverlap(rect,box))||!mapLeaderRectIsClear(rect,leaders))continue;
  const side=x<anchor.x?'left':'right',end=x+(side==='left'?width/2+3:-width/2-3),elbow=anchor.x+(side==='left'?-12:12);
  const points=[[anchor.x,anchor.y],[elbow,anchor.y],[elbow,y],[end,y]];
  if(!mapLeaderRectIsClear(rect,[points])||!mapLeaderClear(points,leaders,used.concat(reserve?[[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]]:[]),frames))continue;
  return{x,y,rect,font,leaderAnchor:anchor,leaderPoints:points,leaderPath:`M${anchor.x},${anchor.y}H${elbow}V${y}H${end}`};
 }
 return null;
}
function mapNumberLabelFit(f,t,text,font,used,area,reserve){
 // Digits are narrower than Chinese names. Keep the same readable font size
 // instead of shrinking a missing number until it becomes illegible.
 const width=Array.from(text).reduce((sum,c)=>sum+font*(/\d/.test(c)?.64:1.04),0)+8;
 const height=font*1.2+6;
 const pos=mapLabelFit(f,t,width,height,used,area,reserve);
 return pos?{...pos,font}:null;
}
function mapOrderedLabelRows(anchors,top,bottom,gap){
 // Isotonic regression: preserve north-to-south order and minimum spacing,
 // while moving the whole dense cluster as little as possible.
 if(!anchors.length||bottom-top<(anchors.length-1)*gap)return null;
 const blocks=[];
 anchors.forEach((y,i)=>{
  blocks.push({sum:y-i*gap,count:1});
  while(blocks.length>1){const b=blocks.at(-1),a=blocks.at(-2);
   if(a.sum/a.count<=b.sum/b.count)break;
   blocks.splice(-2,2,{sum:a.sum+b.sum,count:a.count+b.count});
  }
 });
 const limit=bottom-(anchors.length-1)*gap,rows=[];
 for(const block of blocks){const y=Math.max(top,Math.min(limit,block.sum/block.count));
  for(let i=0;i<block.count;i++)rows.push(y+rows.length*gap);
 }
 return rows;
}
function mapLabelColumnEdge(items,t,side,ys,font,fallback){
 // Follow the coastline of this cluster's latitude band rather than the
 // distant north-east corner of a long county such as Kaohsiung.
 const step=Math.max(3,font/2),top=Math.min(...ys)-font,bottom=Math.max(...ys)+font;
 let edge=side==='left'?Infinity:-Infinity;
 for(let y=top;y<=bottom+step;y+=step){
  const row=items.filter(f=>f.box[1]*t.scale+t.ty<=y&&f.box[3]*t.scale+t.ty>=y);
  if(!row.length)continue;
  const left=Math.min(...row.map(f=>f.box[0]*t.scale+t.tx)),right=Math.max(...row.map(f=>f.box[2]*t.scale+t.tx));
  for(let x=side==='left'?left:right;side==='left'?x<=right:x>=left;x+=side==='left'?step:-step){
   if(row.some(f=>regionContains(f,x,y,t))){edge=side==='left'?Math.min(edge,x-step):Math.max(edge,x+step);break}
  }
 }
 return Number.isFinite(edge)?edge:fallback;
}
function mapOutsideLabelColumns(pending,t,used,area,reserve,items,existingLeaders=[]){
 if(!pending.length)return[];
 const frames=leaderFrames(t,0),groups=new Map(),placed=[],leaders=[...existingLeaders];
 const reserved=reserve?[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]:null;
 const clear=(rect,points)=>mapLeaderRectIsClear(rect,leaders.concat([points]))&&mapLeaderClear(points,leaders,used.concat(reserved?[reserved]:[]),frames);
 for(const q of pending){
  const anchor=mapLabelAnchor(q.f,t);if(!anchor)continue;
  const frame=frames.findIndex(box=>leaderIn(anchor.x,anchor.y,box));
  const key=frame<0?'main':String(frame);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({...q,anchor});
 }
 for(const [key,entries]of groups){
  const frame=key==='main'?null:frames[Number(key)];
  const localItems=items.filter(f=>{const p=mapLabelAnchor(f,t);return p&&(frame?leaderIn(p.x,p.y,frame):!frames.some(b=>leaderIn(p.x,p.y,b)))});
  if(!localItems.length)continue;
  const box=[Math.min(...localItems.map(f=>f.box[0]*t.scale+t.tx)),Math.min(...localItems.map(f=>f.box[1]*t.scale+t.ty)),
   Math.max(...localItems.map(f=>f.box[2]*t.scale+t.tx)),Math.max(...localItems.map(f=>f.box[3]*t.scale+t.ty))];
  const font=entries[0].font,width=Math.max(...entries.map(q=>Array.from(q.text).reduce((sum,c)=>sum+font*(/\d/.test(c)?.68:1.1),0)))+12,height=font*1.5+6,gap=height+7;
  const limits=frame?{left:Math.max(area.left,frame[0]+4),right:Math.min(area.right,frame[2]-4),top:Math.max(area.top,frame[1]+height),bottom:Math.min(area.bottom,frame[3]-4)}:area;
  const positions={left:box[0]-width/2-22,right:box[2]+width/2+22};
  // Split a dense cluster between the two margins. Minimizing displacement
  // prevents a city-centre group from stretching across the entire map height.
  const westToEast=[...entries].sort((a,b)=>a.anchor.x-b.anchor.x||a.anchor.y-b.anchor.y||String(a.f.id).localeCompare(String(b.f.id)));
  const ordered=rows=>[...rows].sort((a,b)=>a.anchor.y-b.anchor.y||a.anchor.x-b.anchor.x||String(a.f.id).localeCompare(String(b.f.id)));
  let sides=null,best=Infinity;
  for(let split=0;split<=entries.length;split++){
   const candidate={left:ordered(westToEast.slice(0,split)),right:ordered(westToEast.slice(split))};let score=0;
   for(const side of ['left','right']){
    const rows=candidate[side],x=positions[side];if(!rows.length)continue;
    if(x-width/2<limits.left||x+width/2>limits.right){score=Infinity;break}
    const ys=mapOrderedLabelRows(rows.map(q=>q.anchor.y),limits.top+height/2,limits.bottom-height/2,gap);
    if(!ys){score=Infinity;break}
    rows.forEach((q,i)=>{score+=(ys[i]-q.anchor.y)**2+.002*(x-q.anchor.x)**2});
   }
   if(score<best){best=score;sides=candidate}
  }
  if(!sides)continue;
  for(const side of ['left','right']){
   const rows=sides[side].sort((a,b)=>a.anchor.y-b.anchor.y||a.anchor.x-b.anchor.x||String(a.f.id).localeCompare(String(b.f.id)));
   if(!rows.length)continue;
   const ys=mapOrderedLabelRows(rows.map(q=>q.anchor.y),limits.top+height/2,limits.bottom-height/2,gap);
   if(!ys)continue;
   const edge=frame?(side==='left'?box[0]:box[2]):mapLabelColumnEdge(localItems,t,side,ys.concat(rows.map(q=>q.anchor.y)),font,side==='left'?box[0]:box[2]);
   const x=side==='left'?edge-width/2-22:edge+width/2+22;
   if(x-width/2<limits.left||x+width/2>limits.right)continue;
   const rail=side==='left'?edge-8:edge+8;
   rows.forEach((q,i)=>{
    const y=ys[i],rect=[x-width/2,y-height/2,x+width/2,y+height/2];
    if(used.some(other=>leaderOverlap(rect,other))||items.some(f=>mapLabelRectOnLand(f,rect,t)))return;
    if(!frame&&frames.some(other=>leaderOverlap(rect,other)))return;
    if(reserve&&leaderOverlap(rect,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))return;
    const end=x+(side==='left'?width/2+3:-width/2-3);
    // The horizontal stems end outside the geometry. Ordered fan segments
    // stay in the margin, so adjacent callouts cannot cross one another.
    if(!frame&&frames.some(other=>leaderCross(q.anchor.x,q.anchor.y,rail,q.anchor.y,other)||leaderCross(rail,q.anchor.y,end,y,other)))return;
    const points=[[q.anchor.x,q.anchor.y],[rail,q.anchor.y],[end,y]];
    if(!clear(rect,points))return;
    const leaderPath=`M${q.anchor.x},${q.anchor.y}H${rail}L${end},${y}`;
    used.push(rect);leaders.push(points);placed.push({...q,x,y,rect,leaderAnchor:q.anchor,leaderPath,leaderPoints:points,column:side});
   });
  }
 }
 // Insets or very unusual extents may have no column margin. Still use a
 // checked local callout rather than silently dropping a district number.
 const done=new Set(placed.map(q=>q.f.id));
 for(const q of pending)if(!done.has(q.f.id)){
  const pos=mapOutsideLabelFit(q.f,t,q.text,q.font,used,area,reserve,items,leaders);
  if(pos){used.push(pos.rect);leaders.push(pos.leaderPoints);placed.push({...q,...pos})}
 }
 // A nationwide panel can exhaust a cluster's local margin. Allocate the
 // remaining numbers in the panel's outer gutters, preserving latitude order.
 // Unlike the local fallback, these slots are not rejected by distant polygon
 // bounding boxes (which cover large empty sea areas in concave counties).
 const complete=new Set(placed.map(q=>q.f.id));
 const missing=pending.filter(q=>!complete.has(q.f.id)).map(q=>({...q,anchor:mapLabelAnchor(q.f,t)}))
  .filter(q=>q.anchor).sort((a,b)=>a.anchor.y-b.anchor.y||a.anchor.x-b.anchor.x||String(a.f.id).localeCompare(String(b.f.id)));
 for(const q of missing){
  const width=Array.from(q.text).reduce((sum,c)=>sum+q.font*(/\d/.test(c)?.68:1.1),0)+12,height=q.font*1.5+6,gap=height+7;
  const sides=q.anchor.x<(area.left+area.right)/2?['left','right']:['right','left'];
  let best=null;
  for(const side of sides){
   for(let column=0;column<3;column++){
    const x=side==='left'?area.left+width/2+6+column*(width+10):area.right-width/2-6-column*(width+10);
    for(let y=area.top+height/2+4;y<=area.bottom-height/2-4;y+=gap){
     const rect=[x-width/2,y-height/2,x+width/2,y+height/2];
     if(used.some(r=>leaderOverlap(rect,r))||reserved&&leaderOverlap(rect,reserved)||frames.some(r=>leaderOverlap(rect,r)))continue;
     if(items.some(f=>mapLabelRectOnLand(f,rect,t)))continue;
     const score=Math.abs(y-q.anchor.y)+Math.abs(x-q.anchor.x)*.12+column*gap;
     if(best&&score>=best.score)continue;
     const end=x+(side==='left'?width/2+3:-width/2-3),rail=side==='left'?end+8:end-8,points=[[q.anchor.x,q.anchor.y],[rail,q.anchor.y],[rail,y],[end,y]];
     if(clear(rect,points))best={x,y,rect,score,side,points};
    }
   }
  }
  if(!best)continue;
  const {x,y,rect,side}=best,end=x+(side==='left'?width/2+3:-width/2-3);
  const rail=side==='left'?end+8:end-8;
  used.push(rect);leaders.push(best.points);placed.push({...q,x,y,rect,leaderAnchor:q.anchor,leaderPoints:best.points,
   leaderPath:`M${q.anchor.x},${q.anchor.y}H${rail}V${y}H${end}`,column:side});
 }
 return placed;
}

function countyMayorOverview(){
 return(state.level==='counties'||(typeof mayorTownBoundaryOverlay==='function'&&mayorTownBoundaryOverlay()))&&!state.county&&state.fillMode==='prediction'&&state.predictionOffice==='mayor';
}
const COUNTY_CITY_CALLOUTS=new Set(['台北市','基隆市','新竹市','嘉义市','桃园市','高雄市']);
// All 25 perimeter probes must be inside the county: a central point alone
// can allow a name to spill over a concave administrative boundary.
function countyInsideName(f,t,name,font,used,area,reserve,fixedFont=false){
 const center=f.center||f.labelAnchor||[(f.box[0]+f.box[2])/2,(f.box[1]+f.box[3])/2];
 const cx=center[0]*t.scale+t.tx,cy=center[1]*t.scale+t.ty;
 const samples=[-.5,-.375,-.25,-.125,0,.125,.25,.375,.5];
 for(const ratio of fixedFont?[1]:[1,.85,.72]){
  const size=font*ratio,width=Array.from(name).length*size*1.1+12,height=size*1.7+8;
  let best=null;
  const consider=p=>{
   const rect=[p.x-width/2,p.y-height/2,p.x+width/2,p.y+height/2];
   if(rect[0]<area.left||rect[2]>area.right||rect[1]<area.top||rect[3]>area.bottom)return;
   if(reserve&&leaderOverlap(rect,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))return;
   if(used.some(other=>leaderOverlap(rect,other)))return;
   if(!samples.every(dx=>samples.every(dy=>regionContains(f,p.x+dx*width,p.y+dy*height,t))))return;
   const score=(p.x-cx)**2+(p.y-cy)**2;
   if(!best||score<best.score)best={x:p.x,y:p.y,rect,font:size,score};
  };
  for(const p of mapLabelCandidatePoints(f,t))consider(p);
  // A thin crescent such as New Taipei City can have a valid interior label
  // between the coarse candidate grid points; search densely only if needed.
  if(!best){
   const b=f.box;
   for(let i=1;i<24;i++)for(let j=1;j<24;j++)
    consider({x:(b[0]+(b[2]-b[0])*i/24)*t.scale+t.tx,
     y:(b[1]+(b[3]-b[1])*j/24)*t.scale+t.ty});
  }
  if(best)return best;
 }
 return null;
}
// In the nationwide mayor view, offshore county titles belong in the bottom
// centre of their respective inset frames, never beneath the island geometry.
function countyIslandName(f,t,name,font){
 const inset=insetDefinitionForFeature(f);
 if(!inset||t.insetFrames&&!t.insetFrames.some(q=>q.name===inset.name))return null;
 const left=inset.box[0]*t.scale+t.tx,right=inset.box[2]*t.scale+t.tx;
 const top=inset.box[1]*t.scale+t.ty,bottom=inset.box[3]*t.scale+t.ty;
 const size=font;
 const width=Array.from(name).length*size*1.04+4,height=size*1.5+4;
 const x=(left+right)/2,y=bottom-height/2-7;
 const rect=[x-width/2,y-height/2,x+width/2,y+height/2];
 if(rect[0]<left+4||rect[2]>right-4||rect[1]<top+4)return null;
 return{x,y,rect,font:size,island:true,insetBottom:true};
}
// City callouts follow the coast while avoiding other labels and inset frames.
function countyCityCallout(f,t,name,font,used,area,reserve,items,leaders=[]){
 const anchor=townVisualCenter(f,t);
 const mainland=items.filter(item=>!isInsetIslandFeature(item));
 const width=Array.from(name).length*font*1.04+8,height=font*1.5+5;
 const preferred=name==='基隆市'?'right':'left'; // Keelung east, Taipei west: never share the same label rail by default.
  // Reserve visibly separate callout lanes for the two adjacent northern cities.
  const northPair=name==='台北市'||name==='基隆市';
 const frames=leaderFrames(t,6);
 const blocked=rect=>rect[0]<area.left||rect[2]>area.right||rect[1]<area.top||rect[3]>area.bottom||
  used.some(other=>leaderOverlap(rect,other))||
  !mapLeaderRectIsClear(rect,leaders)||
  frames.some(frame=>leaderOverlap(rect,frame))||
  !!(reserve&&leaderOverlap(rect,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]));
 let best=null;
 for(const side of [preferred,preferred==='left'?'right':'left']){
  const sign=side==='left'?-1:1;
  const coast=mapLabelColumnEdge(mainland,t,side,[anchor.y-height,anchor.y+height],font,anchor.x);
  for(const shift of [0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6,-7,7,-8,8,-9,9,-10,10,-11,11,-12,12]){
   const pairOffset=name==='台北市'?height*1.65:name==='基隆市'?-height*1.65:0;
    const y=anchor.y+pairOffset+shift*(height+(northPair?13:5));
   const x=coast+sign*(width/2+Math.max(37,font*2.5));
   const rect=[x-width/2,y-height/2,x+width/2,y+height/2];
   if(blocked(rect))continue;
   // Extra line-to-label clearance prevents Taipei and Keelung ambiguity.
   if(northPair&&leaders.some(points=>points.some(point=>Math.abs(point[1]-y)<height+14)))continue;
   if(items.some(q=>mapLabelRectOnLand(q,rect,t)))continue;
   const route=mapOrthogonalLeader(anchor,side,x,y,width,coast,leaders,used,area,frames);
   if(!route)continue;
   const score=Math.abs(y-anchor.y)+Math.abs(x-anchor.x)*.25+(side===preferred?0:90);
   if(!best||score<best.score)best={x,y,rect,font,leaderAnchor:anchor,...route,column:side,score};
  }
 }
 return best;
}
// Historical county overviews use the same name layout, but one font for
// the entire map and a coast-only vertical stem. An inland enclave necessarily
// needs a short connector to the shoreline; choose the closest coast.
function historicalUniformCountyLabels(){
 const h=typeof History2022View!=='undefined'&&History2022View.active()?History2022View:null;
 return !!h&&state.level==='counties'&&!state.county&&['national-assembly','provincial-council'].includes(h.office());
}
// Check the whole label rectangle against land, not just its centre.
function mapLabelRectOnLand(f,rect,t){
 const b=f.box.map((v,i)=>v*t.scale+(i%2?t.ty:t.tx));
 if(!leaderOverlap(b,rect))return false;
 const left=Math.max(b[0],rect[0]),right=Math.min(b[2],rect[2]),top=Math.max(b[1],rect[1]),bottom=Math.min(b[3],rect[3]);
 for(let i=0;i<=6;i++)for(let j=0;j<=6;j++)if(regionContains(f,left+(right-left)*i/6,top+(bottom-top)*j/6,t))return true;
 return false;
}
function countyCoastCallout(f,t,name,font,used,area,reserve,items,leaders,coastFor){
 const mainland=items.filter(q=>!isInsetIslandFeature(q)),frames=leaderFrames(t,6);
 const w=Array.from(name).length*font*1.04+8,h=font*1.5+5;
 const reserved=reserve?[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]:null;
 const occupied=used.concat(reserved?[reserved]:[]);
 const b=f.box,center=townVisualCenter(f,t),step=Math.max(1.5,Math.min(4,(b[2]-b[0])*t.scale/12,(b[3]-b[1])*t.scale/12));
 const left=b[0]*t.scale+t.tx,right=b[2]*t.scale+t.tx,top=b[1]*t.scale+t.ty,bottom=b[3]*t.scale+t.ty;
 const anchors=[];
 // Find a point just inside the outward-facing edge of the actual county,
 // rather than sending a leader from its center through the whole island.
 for(const side of ['left','right']){
  const sign=side==='left'?-1:1;
  for(const fraction of [.5,.35,.65,.2,.8,.1,.9]){
   const y=top+(bottom-top)*fraction;
   for(let x=side==='left'?left:right;side==='left'?x<=right:x>=left;x-=sign*step){
    if(!regionContains(f,x,y,t))continue;
    const coast=coastFor(side,[y,y],Math.max(3,font*.24),x);
    anchors.push({side,sign,x,y,coast,cost:Math.abs(coast-x)+Math.abs(y-center.y)*.25});break;
   }
  }
 }
 anchors.sort((a,b)=>a.cost-b.cost);
 let best=null,bestScore=Infinity;
 for(const anchor of anchors){
  if(anchor.cost>bestScore)continue;
  const {side,sign}=anchor;
  for(const offset of [0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6,-7,7,-8,8,-9,9,-10,10]){
   const y=anchor.y+offset*(h+5);
   if(y-h/2<area.top||y+h/2>area.bottom)continue;
   // Rail is outside every coastline along the complete vertical segment.
   const coast=coastFor(side,[anchor.y,y],font,anchor.coast);
   for(const gap of [12,24,40,60,85,115]){
    const rail=coast+sign*gap,end=rail+sign*8,x=end+sign*(w/2+4);
    const rect=[x-w/2,y-h/2,x+w/2,y+h/2];
    const score=Math.abs(rail-anchor.x)+Math.abs(y-anchor.y)+anchor.cost*.8+gap*.15;
    if(score>=bestScore||rect[0]<area.left||rect[2]>area.right||occupied.some(q=>leaderOverlap(q,rect))||frames.some(q=>leaderOverlap(q,rect)&&!(leaderIn(anchor.x,anchor.y,q)&&rect[0]>=q[0]&&rect[1]>=q[1]&&rect[2]<=q[2]&&rect[3]<=q[3]))||!mapLeaderRectIsClear(rect,leaders))continue;
    if(items.some(q=>mapLabelRectOnLand(q,rect,t)))continue;
    const points=[[anchor.x,anchor.y],[rail,anchor.y],[rail,y],[end,y]];
    // No vertical stem or final horizontal stub may cross a land polygon.
    const onLand=(xx,yy)=>mainland.some(q=>xx>=q.box[0]*t.scale+t.tx&&xx<=q.box[2]*t.scale+t.tx&&yy>=q.box[1]*t.scale+t.ty&&yy<=q.box[3]*t.scale+t.ty&&regionContains(q,xx,yy,t));
    const clearWater=(p,q)=>{const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/2));return Array.from({length:n+1},(_,i)=>i/n).every(v=>!onLand(p[0]+(q[0]-p[0])*v,p[1]+(q[1]-p[1])*v))};
    if(!clearWater(points[1],points[2])||!clearWater(points[2],points[3])||!mapLeaderClear(points,leaders,occupied,frames))continue;
    bestScore=score;best={x,y,rect,font,leaderAnchor:{x:anchor.x,y:anchor.y},column:side,leaderPoints:points,leaderPath:'M'+anchor.x+','+anchor.y+'H'+rail+'V'+y+'H'+end};
   }
  }
 }
 return best;
}
function uniformHistoricalCountyLayout(items,t,font,area,reserve){
 // Keep every county name at the scene font; recover difficult names with exterior callouts.
 let best=[];
 const mainland=items.filter(q=>!isInsetIslandFeature(q)),cache=new Map();
 const coastFor=(side,ys,margin,fallback)=>{
  let edge=side==='left'?Infinity:-Infinity;
  for(let row=Math.floor((Math.min(...ys)-margin)/4)*4;row<=Math.max(...ys)+margin+4;row+=4){
   const key=side+':'+row;
   if(!cache.has(key))cache.set(key,mapLabelColumnEdge(mainland,t,side,[row,row],4,NaN));
   const value=cache.get(key);
   if(Number.isFinite(value))edge=side==='left'?Math.min(edge,value):Math.max(edge,value);
  }
  return Number.isFinite(edge)?edge:fallback;
 };
 for(const size of [font]){
  const layout=countyMayorLabelLayout(items,t,size,area,reserve,true,coastFor);
  if(layout.length===items.length)return layout;
  const placed=new Set(layout.map(q=>q.f.id)),used=layout.map(q=>q.rect),leaders=layout.filter(q=>q.leaderPoints).map(q=>q.leaderPoints);
  const pending=items.filter(f=>!placed.has(f.id)).map(f=>({f,text:shownLabel(f),font:size,numeric:false}));
  layout.push(...mapOutsideLabelColumns(pending,t,used,area,reserve,items,leaders));
  if(layout.length>best.length)best=layout;
 }
 return best;
}
function countyMayorLabelLayout(items,t,font,area,reserve,fixedFont=false,coastFor=null){
 const sizes=f=>(f.box[2]-f.box[0])*(f.box[3]-f.box[1]);
 const regular=[],offshore=[],cities=[],missing=[],labels=[],used=[],leaders=[];
 for(const f of items){
  if(!shownLabel(f))continue;
  if(isInsetIslandFeature(f)&&(!t.insetFrames||t.insetFrames.some(q=>q.county===f.name||q.town===f.name)))offshore.push(f);
  else if(!fixedFont&&COUNTY_CITY_CALLOUTS.has(f.name))cities.push(f);
  else regular.push(f);
 }
 for(const f of offshore){
  const name=shownLabel(f),pos=(fixedFont?[1]:[1,.85,.72]).map(r=>countyIslandName(f,t,name,font*r)).find(Boolean);
  if(pos&&!items.some(q=>mapLabelRectOnLand(q,pos.rect,t))&&!used.some(r=>leaderOverlap(r,pos.rect))&&!(reserve&&leaderOverlap(pos.rect,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))){used.push(pos.rect);labels.push({f,...pos,text:name,numeric:false})}
  else missing.push(f);
 }
 regular.sort((a,b)=>sizes(b)-sizes(a));
 for(const f of regular){
  const name=shownLabel(f),pos=countyInsideName(f,t,name,font,used,area,reserve,fixedFont);
  if(pos){used.push(pos.rect);labels.push({f,...pos,text:name,numeric:false})}
  else missing.push(f);
 }
 const order=historicalLegislativeNationalRegional()?['台北市','基隆市','新竹市','嘉义市']:['基隆市','台北市','新竹市','嘉义市'];
 cities.sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name));
 for(const f of [...cities,...missing]){
  const name=shownLabel(f);let pos=null;
  for(const ratio of fixedFont?[1]:[1,.85,.72]){pos=fixedFont?countyCoastCallout(f,t,name,font,used,area,reserve,items,leaders,coastFor):countyCityCallout(f,t,name,font*ratio,used,area,reserve,items,leaders);if(pos)break}
  if(pos){used.push(pos.rect);labels.push({f,...pos,text:name,numeric:false});leaders.push(pos.leaderPoints)}
 }
 return labels;
}

// Full names instead of lookup numbers for county-scoped township forecast maps.
function directTownNameLabels(){
 return state.level==='towns'&&!!state.county&&(state.workspaceMode==='free'||typeof History2022View!=='undefined'&&History2022View.active()||
  state.workspaceMode==='prediction'&&state.fillMode==='prediction'&&
  (state.predictionOffice==='township'||
   state.predictionOffice==='mayor'&&state.predictionScale==='overlay'));
}
// Town-name callouts use *perimeter lanes* rather than fanning diagonal
// lines across the colored map. Assign labels to the closest available side,
// preserve geographic north/south order, and keep all vertical stems outside
// the county outline. Actual paths are painted behind ALL name labels.
// Find a high-clearance representative point close to the geographic
// interior. Cache original map coordinates across view/layout changes.
const townVisualCenters=new WeakMap();
function townVisualCenter(f,t){
 let raw=townVisualCenters.get(f);
 if(!raw){
  const b=f.box,w=b[2]-b[0],h=b[3]-b[1],middle=[(b[0]+b[2])/2,(b[1]+b[3])/2];
  const desired=f.center||f.labelAnchor||middle,unit={scale:1,tx:0,ty:0};
  const candidates=[f.center,f.labelAnchor,middle].filter(Boolean).map(p=>[p[0],p[1]]);
  for(let iy=1;iy<=11;iy++)for(let ix=1;ix<=11;ix++)
   candidates.push([b[0]+w*ix/12,b[1]+h*iy/12]);
  const radius=Math.max(.001,Math.min(w,h)),radii=[.06,.12,.19,.27,.35];
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707]];
  let best=null,bestScore=-Infinity;
  for(const [x,y] of candidates){
   if(!regionContains(f,x,y,unit))continue;
   let clearance=0;
   for(const fraction of radii){
    if(!dirs.every(([dx,dy])=>regionContains(f,x+dx*radius*fraction,y+dy*radius*fraction,unit)))break;
    clearance=fraction;
   }
   const distance=Math.hypot((x-desired[0])/Math.max(w,.001),(y-desired[1])/Math.max(h,.001));
   const score=clearance*3-distance*.2;
   if(score>bestScore){bestScore=score;best=[x,y]}
  }
  if(best)raw=best;
  else {const fallback=mapLabelAnchor(f,unit);raw=[fallback?.x??middle[0],fallback?.y??middle[1]]}
  townVisualCenters.set(f,raw);
 }
 return{x:raw[0]*t.scale+t.tx,y:raw[1]*t.scale+t.ty};
}
// The entire rendered name (including a small safety margin) must fit inside
// the true polygon boundary. Sort candidate placements by visual-centre
// distance; no label is permitted to cross a town border.
const townLabelCandidates=new WeakMap();
function townLabelPlacementCandidates(f,t){
 const previous=townLabelCandidates.get(f);
 if(previous&&previous.scale===t.scale&&previous.tx===t.tx&&previous.ty===t.ty)return previous.points;
 const b=f.box,center=townVisualCenter(f,t),points=[center,...mapLabelCandidatePoints(f,t)];
 for(let ix=1;ix<=15;ix++)for(let iy=1;iy<=15;iy++)
  points.push({x:(b[0]+(b[2]-b[0])*ix/16)*t.scale+t.tx,
   y:(b[1]+(b[3]-b[1])*iy/16)*t.scale+t.ty});
 // Compute the distance once per candidate; stable sort preserves tie order.
 const ordered=points.map(p=>({p,distance:Math.hypot(p.x-center.x,p.y-center.y)}))
  .sort((a,b)=>a.distance-b.distance).map(entry=>entry.p);
 townLabelCandidates.set(f,{scale:t.scale,tx:t.tx,ty:t.ty,points:ordered});
 return ordered;
}
function townInsideLabelFit(f,t,width,height,used,area,reserve){
 const b=f.box;
 if((b[2]-b[0])*t.scale<width+3||(b[3]-b[1])*t.scale<height+3)return null;
 for(const p of townLabelPlacementCandidates(f,t)){
  const rect=[p.x-width/2-1.5,p.y-height/2-1.5,p.x+width/2+1.5,p.y+height/2+1.5];
  if(rect[0]<area.left||rect[2]>area.right||rect[1]<area.top||rect[3]>area.bottom)continue;
  if(reserve&&leaderOverlap(rect,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))continue;
  if(used.some(r=>leaderOverlap(rect,r)))continue;
  let entirelyInside=true;
  for(let ix=0;ix<=6&&entirelyInside;ix++)for(let iy=0;iy<=6;iy++){
   const x=rect[0]+(rect[2]-rect[0])*ix/6,y=rect[1]+(rect[3]-rect[1])*iy/6;
   if(!regionContains(f,x,y,t)){entirelyInside=false;break}
  }
  if(entirelyInside)return{x:p.x,y:p.y,rect};
 }
 return null;
}

// Replace an unnecessarily long cross-map callout with a short local
// one on its geographic side, but only if the new label stays out of
// neighbouring polygons, other names, inset frames and existing leaders.
function townShortenCrossSideCallouts(labels,items,t,box,area,reserve,font,strokeGap){
 const mid=(box.left+box.right)/2;
 const frames=leaderFrames(t,3);
 const reserved=reserve?[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]:null;
 const routeLength=points=>mapLeaderSegments(points||[]).reduce((sum,[a,b])=>sum+Math.hypot(a[0]-b[0],a[1]-b[1]),0);
 // Revisit every long route, including names already on the correct side.
 // Releasing a perimeter lane also gives nearby names room on the next pass.
 for(let pass=0;pass<2;pass++){
 const distant=labels.filter(q=>q.leaderAnchor&&q.leaderPoints).sort((a,b)=>
  routeLength(b.leaderPoints)-routeLength(a.leaderPoints)||String(a.f.id).localeCompare(String(b.f.id)));
 for(const q of distant){
  const anchor=q.leaderAnchor,side=anchor.x<mid?'left':'right',sign=side==='left'?-1:1;
  const width=Array.from(q.text).length*font*1.04+8,height=font*1.5+5;
  const occupied=labels.filter(other=>other!==q).map(other=>other.rect);
  const otherLeaders=labels.filter(other=>other!==q&&other.leaderPoints)
   .map(other=>other.leaderPoints);
  let chosen=null,best=routeLength(q.leaderPoints)*.85;
  for(const gap of [20,32,48,68,92,125,165,215,275]){
   const x=anchor.x+sign*(width/2+gap),rail=anchor.x+sign*11;
   const end=x-sign*(width/2+6);
   if(x-width/2-4<area.left||x+width/2+4>area.right)continue;
   for(const offset of [0,-1,1,-2,2,-3,3]){
    const y=anchor.y+offset*(height+13);
    if(Math.abs(end-anchor.x)+Math.abs(y-anchor.y)>=best)continue;
    const rect=[x-width/2-4,y-height/2-3,x+width/2+4,y+height/2+3];
    if(rect[1]<area.top+2||rect[3]>area.bottom-2)continue;
    if(reserved&&leaderOverlap(rect,reserved)||
       occupied.some(r=>leaderOverlap(rect,r))||
       frames.some(r=>leaderOverlap(rect,r))||
       !mapLeaderRectIsClear(rect,otherLeaders))continue;
    // A local label in a neighbouring town is worse than a longer,
    // unambiguous external callout. Check the actual polygon, not only bboxes.
    const samples=[];
    for(let ix=0;ix<=4;ix++)for(let iy=0;iy<=4;iy++)
     samples.push([rect[0]+(rect[2]-rect[0])*ix/4,rect[1]+(rect[3]-rect[1])*iy/4]);
    if(items.some(f=>samples.some(([px,py])=>
     px>=f.box[0]*t.scale+t.tx&&px<=f.box[2]*t.scale+t.tx&&
     py>=f.box[1]*t.scale+t.ty&&py<=f.box[3]*t.scale+t.ty&&
     regionContains(f,px,py,t))))continue;
    for(const bend of [end-sign*9,rail,(anchor.x+end)/2]){
    const points=[[anchor.x,anchor.y],[bend,anchor.y],[bend,y],[end,y]];
    const distance=routeLength(points);if(distance>=best)continue;
    if(!mapLeaderClear(points,otherLeaders,occupied,frames,strokeGap))continue;
    best=distance;chosen={x,y,rect,leaderPoints:points,column:side,calloutLane:'local-near',
     leaderPath:'M'+anchor.x+','+anchor.y+'H'+bend+'V'+y+'H'+end};
    }
   }
  }
  if(chosen)Object.assign(q,chosen);
 }
}
}

function townNameLabelLayout(items,t,font,area,reserve,attempt=0){
 const height=font*1.5+5,insideHeight=font*1.37+5;
 const labelWidth=(name,size=font)=>Array.from(name).length*size*1.04+8;
 const insideWidth=name=>Array.from(name).length*font*.99+7;
 // Regions with the fewest viable interior positions get first choice.
 // Previously large polygons were placed first, unnecessarily pushing
 // narrow urban districts into long, crowded outside callouts.
 const sorted=[...items].filter(f=>shownLabel(f)).sort((a,b)=>{
  const fit=f=>Math.min(
   (f.box[2]-f.box[0])*t.scale/insideWidth(shownLabel(f)),
   (f.box[3]-f.box[1])*t.scale/insideHeight);
  return fit(a)-fit(b)||String(a.id).localeCompare(String(b.id));
 });
 const labels=[],used=[],leaderText=[],pending=[],leaders=[];
 const reserved=reserve?[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]:null;
 const valid=(rect)=>rect[0]>=area.left+2&&rect[2]<=area.right-2&&
  rect[1]>=area.top+2&&rect[3]<=area.bottom-2&&
  !(reserved&&leaderOverlap(rect,reserved))&&!used.some(other=>leaderOverlap(rect,other));
 // Keep one fixed font across interior names and external callouts.
 // A narrow region moves outside instead of silently shrinking its type.
 for(const f of sorted){
  const text=shownLabel(f),width=insideWidth(text);
  let pos=townInsideLabelFit(f,t,width,insideHeight,used,area,reserve),lines=null;
  // A narrow north-south town may fit a compact two-line name even when
  // one row would spill into an adjacent district. Keep the full name and
  // original font; never rotate, abbreviate or shrink the characters.
  const chars=Array.from(text);
  if(!pos&&chars.length>=3&&chars.length<=6){
   const split=Math.ceil(chars.length/2);
   const rows=[chars.slice(0,split).join(''),chars.slice(split).join('')];
   const twoWidth=Math.max(...rows.map(insideWidth));
   const twoHeight=font*2.35+4;
   pos=townInsideLabelFit(f,t,twoWidth,twoHeight,used,area,reserve);
   if(pos)lines=rows;
  }
  if(pos){used.push(pos.rect);labels.push({f,...pos,font,text,lines,numeric:false})}
  else pending.push({f,text,font,anchor:townVisualCenter(f,t)});
 }
 if(!pending.length)return labels;
 const box={
  left:Math.min(...items.map(f=>f.box[0]*t.scale+t.tx)),
  right:Math.max(...items.map(f=>f.box[2]*t.scale+t.tx))
 };
 const columnWidth=Math.max(...pending.map(q=>labelWidth(q.text)))+6;
 const colX={
  left:box.left-columnWidth/2-44,
  right:box.right+columnWidth/2+44
 };
 const fitsSide=side=>colX[side]-columnWidth/2>=area.left+5&&
  colX[side]+columnWidth/2<=area.right-5;
 // Give adjacent outside names an 8–13 px visible breathing gap rather
 // than the previous ~1 px. Reduce that extra gap only when the county has
 // more labels than two full columns could otherwise accommodate.
 const idealRowGap=height+Math.max(16,font*1.05);
 const room=Math.max(0,area.bottom-area.top-height-11);
 const rowGap=Math.max(height+8,Math.min(idealRowGap,
  pending.length>2?room/Math.max(1,Math.ceil(pending.length/2)-1):idealRowGap));
 const maxRows=Math.max(1,1+Math.floor(room/rowGap));
 const capacity={left:fitsSide('left')?maxRows:0,right:fitsSide('right')?maxRows:0};
 const sides={left:[],right:[]},remaining=[];
 const strokeGap=2.4; // independent stems must never hug each other
 const order=[...pending].sort((a,b)=>{
  // Route tiny urban districts first so they are not trapped by longer
  // callouts already occupying their perimeter exit lanes.
  const size=f=>(f.box[2]-f.box[0])*(f.box[3]-f.box[1]);
  const pa=a.anchor,pb=b.anchor;
  const ca=pa?Math.min(Math.abs(pa.x-box.left),Math.abs(box.right-pa.x)):Infinity;
  const cb=pb?Math.min(Math.abs(pb.x-box.left),Math.abs(box.right-pb.x)):Infinity;
  return size(a.f)-size(b.f)||ca-cb||(pa?.y??0)-(pb?.y??0)||
   String(a.f.id).localeCompare(String(b.f.id));
 });
 for(const q of order){
  if(!q.anchor){remaining.push(q);continue}
  const mid=(box.left+box.right)/2,halfWidth=Math.max(1,(box.right-box.left)/2);
  const geographicSide=q.anchor.x<=mid?'left':'right';
  const preference=attempt===2?(geographicSide==='left'?'right':'left'):geographicSide;
  // Strong geographic preference for east/west towns, while central
  // locations can share whichever column has less nearby congestion.
  const side=['left','right'].map(k=>{
   const rows=sides[k],max=capacity[k];
   if(rows.length>=max)return{side:k,score:Infinity};
   const coast=k==='left'?box.left:box.right;
   const near=rows.reduce((sum,r)=>sum+Math.max(0,1-Math.abs(r.anchor.y-q.anchor.y)/(rowGap*2)),0);
   const utilization=(rows.length/Math.max(1,max))**2;
   const eastWest=Math.min(1,Math.abs(q.anchor.x-mid)/halfWidth);
   const crossingPenalty=k===geographicSide?0:320*eastWest+100*eastWest*eastWest;
   return{side:k,score:.22*Math.abs(q.anchor.x-coast)+
    near*rowGap*1.35+utilization*rowGap*2+crossingPenalty+
    (k===preference?0:8)};
  }).sort((a,b)=>a.score-b.score||(a.side===preference?-1:1))[0];
  if(side&&Number.isFinite(side.score))sides[side.side].push(q);else remaining.push(q);
 }
 const coastRail={left:box.left,right:box.right};
 const insetFrames=leaderFrames(t,3);
 for(const side of (attempt===3?['right','left']:['left','right'])){
  const rows=sides[side].sort((a,b)=>a.anchor.y-b.anchor.y||
   a.anchor.x-b.anchor.x||String(a.f.id).localeCompare(String(b.f.id)));
  if(!rows.length)continue;
  const yValues=mapOrderedLabelRows(rows.map(q=>q.anchor.y),
   area.top+height/2+5,area.bottom-height/2-6,rowGap);
  if(!yValues){remaining.push(...rows);continue}
  const indexes=rows.map((_,i)=>i);
  if(attempt===1||attempt===3)indexes.reverse();
  else if(attempt===2)indexes.sort((i,j)=>{
   const size=f=>(f.box[2]-f.box[0])*(f.box[3]-f.box[1]);
   return size(rows[i].f)-size(rows[j].f);
  });
  for(const i of indexes){
   const q=rows[i],width=labelWidth(q.text),y=yValues[i];
   // Follow the local outline, not a remote mountain on the other end of
   // the county. This keeps southern Kaohsiung and central Taichung exits short.
   const localCoast=mapLabelColumnEdge(items,t,side,[q.anchor.y,y],font,coastRail[side]);
   const x=Math.max(area.left+width/2+9,Math.min(area.right-width/2-9,
    localCoast+(side==='left'?-1:1)*(columnWidth/2+44)));
   let rect=[x-width/2-4,y-height/2-3,x+width/2+4,y+height/2+3];
   // Make small ordered adjustments if a legend or a large interior name
   // occupies a projected label lane. Never disturb the order of the rows.
   let chosen=null;
   const step=rowGap;
   for(const shift of [0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6,-7,7,-8,8]){
    const yy=y+shift*step;
    const rr=[rect[0],yy-height/2-3,rect[2],yy+height/2+3];
    if(!valid(rr))continue;
    const route=mapOrthogonalLeader(q.anchor,side,x,yy,width,
     localCoast,leaders,leaderText,area,insetFrames,strokeGap)||
     mapGridLeaderRoute(q.anchor,side,x,yy,width,leaders,leaderText,area,insetFrames,strokeGap);
    if(route){chosen={y:yy,rect:rr,...route};break}
   }
   if(!chosen){remaining.push(q);continue}
   used.push(chosen.rect);leaderText.push(chosen.rect);leaders.push(chosen.leaderPoints);
   labels.push({f:q.f,x,y:chosen.y,rect:chosen.rect,text:q.text,font,
    numeric:false,calloutLane:'perimeter',leaderAnchor:q.anchor,leaderPath:chosen.leaderPath,
    leaderPoints:chosen.leaderPoints,column:side});
  }
 }
 // Insets and rare full columns: place a small label near its own territory
 // and use an orthogonal elbow rather than a diagonal through other towns.
 for(const q of remaining){
  const anchor=q.anchor||townVisualCenter(q.f,t),width=labelWidth(q.text);
  const outward=anchor.x<(box.left+box.right)/2?-1:1;
  const xs=[12,30,55,95,155].flatMap(gap=>
   [anchor.x+outward*(width/2+gap),anchor.x-outward*(width/2+gap)])
   .concat(outward<0?[colX.left,colX.right]:[colX.right,colX.left]);
  let pos=null;
  for(const x0 of xs){
   const x=Math.max(area.left+width/2+8,
    Math.min(area.right-width/2-8,x0));
   const side=x<anchor.x?'left':'right',coast=anchor.x;
   for(let n=0;n<Math.min(16,Math.ceil((area.bottom-area.top)/(height*.6+4)))&&!pos;n++){
    for(const k of n?[n,-n]:[0]){
     const y=anchor.y+k*(height*.7+8);
     const rect=[x-width/2-4,y-height/2-3,x+width/2+4,y+height/2+3];
     if(!valid(rect))continue;
     const route=mapOrthogonalLeader(anchor,side,x,y,width,coast,leaders,leaderText,area,insetFrames,strokeGap)||
      mapGridLeaderRoute(anchor,side,x,y,width,leaders,leaderText,area,insetFrames,strokeGap);
     if(route){pos={x,y,rect,side,...route};break}
    }
   }
   if(pos)break;
  }
  if(!pos)continue;
  used.push(pos.rect);leaderText.push(pos.rect);leaders.push(pos.leaderPoints);
  labels.push({f:q.f,x:pos.x,y:pos.y,rect:pos.rect,text:q.text,font,numeric:false,
   leaderAnchor:anchor,leaderPath:pos.leaderPath,leaderPoints:pos.leaderPoints,column:pos.side});
 }
 townShortenCrossSideCallouts(labels,items,t,box,area,reserve,font,strokeGap);
 if(attempt===0&&labels.length<sorted.length){
  let best=labels;
  for(const retry of [1,2]){
   const alternate=townNameLabelLayout(items,t,font,area,reserve,retry);
   if(alternate.length>best.length)best=alternate;
   if(best.length===sorted.length)break;
  }
  return best;
 }
 return labels;
}

const OFFSHORE_COUNTIES=new Set(['金门县','连江县','澎湖县']);
function offshoreTownMap(){
 return OFFSHORE_COUNTIES.has(state.county)&&
  (state.level==='towns'||state.level==='villages'||
   (typeof localPredictionActive==='function'&&localPredictionActive())||
   (typeof legislativeFourPanelsActive==='function'&&legislativeFourPanelsActive()));
}
function offshoreTownNameFit(f,t,text,font,used,area,reserve,items,leaders){
 const anchor=townVisualCenter(f,t),width=Array.from(text).length*font*1.04+8,height=font*1.5+5;
 const candidates=[];
 for(const radius of [height,width*.75,width,width*1.4,width*1.9,width*2.5])
  for(const [dx,dy]of [[0,1],[0,-1],[-1,0],[1,0],[-1,1],[1,1],[-1,-1],[1,-1]])
   candidates.push({x:anchor.x+dx*(radius+width/2),y:anchor.y+dy*(radius+height/2)});
 candidates.sort((a,b)=>Math.hypot(a.x-anchor.x,a.y-anchor.y)-Math.hypot(b.x-anchor.x,b.y-anchor.y));
 const blocked=reserve?[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]:null;
 for(const {x,y}of candidates){
  const rect=[x-width/2-3,y-height/2-3,x+width/2+3,y+height/2+3];
  if(rect[0]<area.left||rect[2]>area.right||rect[1]<area.top||rect[3]>area.bottom||
    used.some(r=>leaderOverlap(rect,r))||blocked&&leaderOverlap(rect,blocked))continue;
  if(!mapLeaderRectIsClear(rect,leaders))continue;
  let coversLand=false;
  for(const item of items){
   if(rect[2]<item.box[0]*t.scale+t.tx||rect[0]>item.box[2]*t.scale+t.tx||
      rect[3]<item.box[1]*t.scale+t.ty||rect[1]>item.box[3]*t.scale+t.ty)continue;
   for(let ix=0;ix<=4&&!coversLand;ix++)for(let iy=0;iy<=4;iy++)
    if(regionContains(item,rect[0]+(rect[2]-rect[0])*ix/4,rect[1]+(rect[3]-rect[1])*iy/4,t)){coversLand=true;break}
   if(coversLand)break;
  }
  if(coversLand)continue;
  const horizontal=Math.abs(x-anchor.x)>width/2;
  const end=horizontal?[x+(x<anchor.x?width/2+6:-width/2-6),y]:[x,y+(y<anchor.y?height/2+6:-height/2-6)];
  const routes=horizontal?[
   [[anchor.x,anchor.y],[anchor.x,end[1]],end],
   [[anchor.x,anchor.y],[end[0],anchor.y],end]]:[
   [[anchor.x,anchor.y],[end[0],anchor.y],end]];
  for(const points of routes){
   if(!mapLeaderClear(points,leaders,used,[],1.5))continue;
   // A nearby label must not point across another township to reach its island.
   let ambiguous=false;
   for(const [a,b]of mapLeaderSegments(points)){
    const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/5));
    for(let i=1;i<steps&&!ambiguous;i++){
     const px=a[0]+(b[0]-a[0])*i/steps,py=a[1]+(b[1]-a[1])*i/steps;
     if(items.some(other=>other!==f&&px>=other.box[0]*t.scale+t.tx&&px<=other.box[2]*t.scale+t.tx&&
       py>=other.box[1]*t.scale+t.ty&&py<=other.box[3]*t.scale+t.ty&&regionContains(other,px,py,t)))ambiguous=true;
    }
   }
   if(ambiguous)continue;
   return{x,y,rect,font,leaderAnchor:anchor,leaderPoints:points,
    leaderPath:`M${points[0][0]},${points[0][1]}L${points[1][0]},${points[1][1]}L${end[0]},${end[1]}`,
    column:x<anchor.x?'left':'right',calloutLane:'island-near'};
  }
 }
 return null;
}

function belowIslandTown(f){
 return f.county==='台东县'&&['绿岛乡','兰屿乡'].includes(f.name)||f.county==='屏东县'&&f.name==='琉球乡';
}
function belowIslandTownLabel(f,t,text,font){
 const width=Array.from(text).length*font*1.04+8,height=font*1.5+5;
 const x=(f.box[0]+f.box[2])/2*t.scale+t.tx;
 const y=f.box[3]*t.scale+t.ty+font*.5+height/2;
 return{x,y,rect:[x-width/2,y-height/2,x+width/2,y+height/2],font,
  text,numeric:false,island:true,islandTownBottom:true};
}

// A short callout may use nearby open label space, even where the narrow
// polygon itself cannot hold a full name. Never hide an adjacent place's
// anchor, cross a previously placed leader, or draw through another label.
function archiveNearbyNameFit(f,t,text,font,used,area,reserve,items,leaders){
 const anchor=mapLabelAnchor(f,t);if(!anchor)return null;
 const w=Array.from(text).length*font*1.04+7,h=font*1.45+5;
 const otherAnchors=items.filter(q=>q!==f).map(q=>mapLabelAnchor(q,t)).filter(Boolean);
 const reserved=reserve?[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]:null;
 const occupied=used.concat(reserved?[reserved]:[]),frames=leaderFrames(t,3);
 for(const distance of [0,1,1.6,2.3,3.1,4.2,5.5,7].map(n=>n*font)){
  for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0],[-.8,-.8],[.8,-.8],[-.8,.8],[.8,.8]]){
   const x=anchor.x+dx*distance,y=anchor.y+dy*distance,rect=[x-w/2,y-h/2,x+w/2,y+h/2];
   if(rect[0]<area.left+2||rect[1]<area.top+2||rect[2]>area.right-2||rect[3]>area.bottom-2||
     occupied.some(q=>leaderOverlap(q,rect))||frames.some(q=>leaderOverlap(q,rect))||
     otherAnchors.some(q=>leaderOverlap(rect,[q.x-3,q.y-3,q.x+3,q.y+3]))||!mapLeaderRectIsClear(rect,leaders))continue;
   // An anchored text label may straddle its own boundary when there is
   // no adjacent label or anchor underneath, like the village map.
   if(distance<=font*1.6&&regionContains(f,x,y,t))return{x,y,rect,font};
   if(!distance)continue;
   const vx=x-anchor.x,vy=y-anchor.y,ratio=Math.min(1,(w/2+3)/Math.max(Math.abs(vx),.0001),(h/2+3)/Math.max(Math.abs(vy),.0001));
   if(ratio>=.85)continue;
   const end=[x-vx*ratio,y-vy*ratio],points=[[anchor.x,anchor.y],end];
   if(!mapLeaderClear(points,leaders,occupied,frames))continue;
   return{x,y,rect,font,leaderAnchor:anchor,leaderPoints:points,leaderPath:'M'+anchor.x+','+anchor.y+'L'+end[0]+','+end[1],column:x<anchor.x?'left':'right',calloutLane:'local-near'};
  }
 }
 return null;
}
function labelLayout(items,t,font=15,preferNames=false){
 const baseArea=t.area||contentArea(sceneSpec()),area={...baseArea},reserve=state.legend.show?legendBox(sceneSpec()):null;
 const sizes=f=>(f.box[2]-f.box[0])*(f.box[3]-f.box[1]);
 const sorted=[...items].sort((a,b)=>preferNames?sizes(a)-sizes(b):sizes(b)-sizes(a)),used=[],labels=[],needsNumber=[],outside=[],islandNames=[],nearbyLeaders=[];
 // Place fixed offshore titles before flexible interior labels and callouts.
 const fixed=new Set();
 for(const f of sorted){
  const name=mapFeatureLabel(f);if(!name)continue;
  let pos=null;
  if(belowIslandTown(f))pos=belowIslandTownLabel(f,t,name,font);
  else if(OFFSHORE_COUNTIES.has(f.name)&&f.name===f.county)pos=countyIslandName(f,t,name,font);
  if(pos&&!used.some(r=>leaderOverlap(r,pos.rect))&&!(reserve&&leaderOverlap(pos.rect,[reserve.x,reserve.y,reserve.x+reserve.width,reserve.y+reserve.height]))){used.push(pos.rect);labels.push({f,...pos,text:name,numeric:false});fixed.add(f)}
 }
 for(const f of sorted){
  if(fixed.has(f))continue;
  const name=mapFeatureLabel(f);if(!name)continue;
  // A fixed island label that could not be safely placed uses the normal
  // checked name/number placement path rather than overlapping another label.
  if(['council','legislative'].includes(state.level)&&!f.parentDistrictId&&!f.legislativeTown&&districtMapNumber(f)&&districtNumbersVisible()){
   const districtNumber=districtMapNumber(f),text=districtNumber||name;
   const pos=mapNumberLabelFit(f,t,text,font,used,area,reserve);
   if(pos){
    used.push(pos.rect);
    labels.push({f,x:pos.x,y:pos.y,font:pos.font,text,numeric:false,districtNumber:!!districtNumber});
   }else outside.push({f,font,text,numeric:false,districtNumber:!!districtNumber});
   continue;
  }
  const width=Array.from(name).length*font*1.04+4,height=font*1.5+3;
  // Every administrative name follows the same interior-only rule,
  // including offshore islands and mayor/council township detail panels.
  let pos=townInsideLabelFit(f,t,width,height,used,area,reserve),lines=null;
  const chars=Array.from(name);
  if(!preferNames&&!pos&&chars.length>=3&&chars.length<=6){
   const split=Math.ceil(chars.length/2),rows=[chars.slice(0,split).join(''),chars.slice(split).join('')];
   pos=townInsideLabelFit(f,t,Math.max(...rows.map(row=>row.length))*font*1.04+4,font*2.35+4,used,area,reserve);
   if(pos)lines=rows;
  }
  if(preferNames&&!offshoreTownMap()){
   if(pos&&!mapLeaderRectIsClear(pos.rect,nearbyLeaders))pos=null;
   if(!pos)pos=archiveNearbyNameFit(f,t,name,font,used,area,reserve,items,nearbyLeaders);
   if(pos?.leaderPoints)nearbyLeaders.push(pos.leaderPoints);
  }
  if(pos){used.push(pos.rect);labels.push({f,...pos,font,text:name,lines,numeric:false})}
  else if(offshoreTownMap())islandNames.push(f);
  else if(mapAdminIndexAllowed())needsNumber.push(f);
  else outside.push({f,font,text:name,numeric:false});
 }
 if(preferNames){
  // Names before reference numbers, smallest geographic regions first.
  // A fixed number is retained only when none of the short placements fit.
  const pending=needsNumber.splice(0).sort((a,b)=>sizes(a)-sizes(b)||String(a.id).localeCompare(String(b.id)));
  for(const f of pending){
   const text=mapFeatureLabel(f),pos=archiveNearbyNameFit(f,t,text,font,used,area,reserve,items,nearbyLeaders);
   if(!pos){needsNumber.push(f);continue}
   used.push(pos.rect);if(pos.leaderPoints)nearbyLeaders.push(pos.leaderPoints);
   labels.push({f,...pos,text,numeric:false});
  }
 }
 for(const f of islandNames){
  const pos=offshoreTownNameFit(f,t,shownLabel(f),font,used,area,reserve,items,nearbyLeaders);
  if(pos){used.push(pos.rect);nearbyLeaders.push(pos.leaderPoints);labels.push({f,...pos,text:shownLabel(f),numeric:false})}
  else if(mapAdminIndexAllowed())needsNumber.push(f);
  else outside.push({f,font,text:shownLabel(f),numeric:false});
 }
 // Administrative reference numbers follow geography, not Chinese collation.
 needsNumber.sort((a,b)=>String(a.county).localeCompare(String(b.county),'zh')||
  (a.center?.[1]??a.box[1])-(b.center?.[1]??b.box[1])||
  (a.center?.[0]??a.box[0])-(b.center?.[0]??b.box[0])||String(a.id).localeCompare(String(b.id)));
 const numberRows=exportNumberRows===null?mapNumberRows:exportNumberRows;
 const offset=numberRows.filter(r=>r.number!=='—').length;
 let nextNumber=offset+1;
 for(const f of needsNumber){
  const value=String(nextNumber);
  // County-scoped township maps favour compact interior reference digits over callouts.
  let pos=mapNumberLabelFit(f,t,value,font,used,area,reserve);
  if(!pos&&state.level==='towns'&&state.county&&!offshoreTownMap()){
   const small=Math.max(14,font*.86),width=Array.from(value).length*small*.64+5,height=small*1.12+3;
   const inside=mapLabelFit(f,t,width,height,used,area,reserve);
   if(inside)pos={...inside,font:small};
  }
  if(pos&&preferNames&&!mapLeaderRectIsClear(pos.rect,nearbyLeaders))pos=null;
  if(!pos&&preferNames)pos=archiveNearbyNameFit(f,t,value,font,used,area,reserve,items,nearbyLeaders);
  if(pos?.leaderPoints&&preferNames)nearbyLeaders.push(pos.leaderPoints);
  const q={f,font,text:value,numeric:true,number:value};
  if(pos){used.push(pos.rect);labels.push({...q,...pos})}
  else{
   // A tiny polygon may not even fit one digit. Keep the number at its
   // interior anchor and resolve crowded numbers in the outer margin.
   outside.push(q);
  }
  nextNumber++;
 }
 labels.push(...mapOutsideLabelColumns(state.level==='villages'?outside.slice(0,6):outside,t,used,area,reserve,items,nearbyLeaders));
 return compactPlacedNumbers(labels,offset);
}

// Compact only successful placements, in their original geographic order.
// Numbers never grow in length, so the reserved label rectangles stay valid.
function compactPlacedNumbers(labels,offset){
 const numbered=labels.filter(q=>q.numeric).sort((a,b)=>Number(a.number)-Number(b.number));
 numbered.forEach((q,i)=>{q.number=q.text=String(offset+i+1)});
 return labels;
}

// Highlight the exact corresponding polygon on name hover. CSS controls
// the temporary colour so underlying prediction/party fills are untouched.
function toggleLabelRegionHighlight(f,active){
 const layer=$('regions'),key=$('mapNumberKeyRows');
 const featureId=String(f.id),focused=document.activeElement;
 // Moving focus into the lower index scrolls the page, which can dispatch a
 // pointerleave *after* focusin. Keyboard focus must remain authoritative.
 const focusedRow=focused?.closest?.('tr[data-region]');
 const focusedInKey=!!focusedRow&&!!key&&key.contains(focusedRow)&&focusedRow.dataset.region===featureId;
 const focusedInMap=!!focused&&!!layer&&layer.contains(focused)&&focused.tagName.toLowerCase()==='path'&&focused.dataset.region===featureId;
 const highlighted=active||focusedInKey||focusedInMap;
 const selector='[data-region="'+CSS.escape(featureId)+'"]';
 const parentSelector=villageDrilldownActive()?',path[data-village-parent="'+CSS.escape(featureId)+'"]':'';
 for(const path of layer.querySelectorAll('path'+selector+parentSelector))path.classList.toggle('label-region-highlighted',highlighted);
 if(key)for(const row of key.querySelectorAll('tr'+selector))row.classList.toggle('number-key-highlighted',highlighted);
}

// County overview labels must use the same election-era geography as their map.
function overviewCountyLabelFeatures(items){
 const history=typeof History2022View!=='undefined'&&History2022View.active()?History2022View:null;
 if(history){
  const counties=history.historicalCountyFeatures?.()||[];
  if(counties.length)return counties;
  // Never silently substitute modern administrative names for a historical scope.
  return items.filter(f=>f.name===f.county);
 }
 return data?.counties||[];
}
function drawLabels(group,items,t,font=15,interactive=false,countyNamesOnly=false,omitLeaderLines=false,customLayout=null){
 const overview=state.level==='towns'&&!state.county;
 const rendered=overview?overviewCountyLabelFeatures(items):items;
 const zoomRatio=1;
 const uniformCounty=countyNamesOnly||(!state.county&&(state.level==='counties'||overview||rendered.every(f=>f.name===f.county)));
 // One map typography per scene: never shrink individual place names.
 font=customLayout||t.archivePanel||exportLabelExpected!==null?font:sceneSpec().font||font;
 if(overview)interactive=interactive&&(typeof History2022View!=='undefined'&&History2022View.overview()||typeof freeCountyOverview==='function'&&freeCountyOverview()||typeof townshipCountyOverview==='function'&&townshipCountyOverview());
 group.replaceChildren();
 // Paint EVERY leader behind all labels, using identical county/town
 // styling. Later callouts can never obscure an earlier name.
 const mapLeaderLayer=svgEl('g',{'data-map-leader-layer':'true'});
 if(directTownNameLabels())mapLeaderLayer.setAttribute('data-town-leader-layer','true');
 group.append(mapLeaderLayer);
 const named=rendered.filter(f=>uniformCounty?state.labels&&shownLabel(f):mapFeatureLabel(f));
 if(exportLabelExpected!==null)exportLabelExpected.push(...named);
 const area=t.area||contentArea(sceneSpec()),reserve=state.legend.show?legendBox(sceneSpec()):null;
 const placements=customLayout?customLayout(named,t,font,area,reserve):uniformCounty?uniformHistoricalCountyLayout(named,t,font,area,reserve):labelLayout(named,t,font,typeof compactArchiveMap==='function'&&compactArchiveMap()&&!!state.county&&(state.level==='towns'||t.archiveTownPanel===true));
 if(interactive&&mapAdminIndexAllowed())recordUnplacedMapLabels(named,placements);
 for(const q of placements){
  const g=svgEl('g',{'class':'map-label'});group.append(g);
  if(q.leaderAnchor&&!omitLeaderLines){
   const direction=q.x<q.leaderAnchor.x?-1:1;
   const end=q.x-direction*(Array.from(q.text).length*q.font*.52+5);
   const elbow=q.leaderAnchor.x+direction*12;
   const leaderPath=q.leaderPath||('M'+q.leaderAnchor.x+','+q.leaderAnchor.y+
    'H'+elbow+'V'+q.y+'H'+end);
   mapLeaderLayer.append(svgEl('path',{d:leaderPath,fill:'none',
    style:'fill:none;stroke:#fff;stroke-width:2.1px;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.94',
    'vector-effect':'non-scaling-stroke','pointer-events':'none','data-label-leader-halo':q.f.id}));
   const line=svgEl('path',{d:leaderPath,fill:'none',
    style:'fill:none;stroke:#537d6b;stroke-width:0.9px;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.78',
    'vector-effect':'non-scaling-stroke','pointer-events':'none',
    'data-label-leader':q.f.id,'data-leader-points':JSON.stringify(q.leaderPoints||[[q.leaderAnchor.x,q.leaderAnchor.y],[elbow,q.leaderAnchor.y],[elbow,q.y],[end,q.y]]),'data-label-column':q.column||'local',
    'data-prominent-leader':'true'});
   mapLeaderLayer.append(line);
   mapLeaderLayer.append(svgEl('circle',{cx:q.leaderAnchor.x,cy:q.leaderAnchor.y,
    r:1.9*zoomRatio,fill:'#537d6b',style:'stroke:#fff;stroke-width:1.1px',
    'pointer-events':'none','data-label-anchor':q.f.id}));
  }
  const label=svgEl('text',{x:q.x,y:q.y,'font-size':q.font,'data-label':q.f.id,
   'data-placement':q.leaderAnchor?'outside':q.districtNumber?'district-number':q.island?(q.insetBottom?'inset-bottom':q.islandTownBottom?'island-town-bottom':'below-island'):'inside','data-callout-lane':q.calloutLane||'','text-anchor':'middle','dominant-baseline':'middle',
   'font-weight':q.numeric||q.districtNumber?700:650,fill:'#203d30',stroke:'#fff',
   'stroke-width':q.numeric?3:2.4,'paint-order':'stroke','stroke-linejoin':'round'});
  label.style.strokeWidth=Math.max(q.numeric?2.6:2.4,q.font*.14);
  // CSS resets SVG text-anchor; enforce the measured centre for this overview.
  label.style.textAnchor='middle';
  if(uniformCounty)label.setAttribute('data-history-county-name',q.text);
  // Callout labels retain the same typography as the labels placed inside districts.
  if(q.lines?.length===2){
   const spacing=q.font*1.08;
   for(const [i,line]of q.lines.entries()){
    const span=svgEl('tspan',{x:q.x,y:q.y+(i-.5)*spacing,
     'dominant-baseline':'middle'});
    span.textContent=line;label.append(span);
   }
  }else label.textContent=q.text;
  if(q.numeric){label.setAttribute('data-number-key',q.number);mapNumberRecord(q.f,q.number)}
   if(!interactive&&state.level==='villages')label.style.pointerEvents='none';
  if(interactive){
   label.style.pointerEvents='auto';label.style.cursor='pointer';
   // The corresponding map path provides the keyboard entry for this label.
   label.setAttribute('tabindex','-1');
   label.addEventListener('pointerenter',()=>toggleLabelRegionHighlight(q.f,true));
   label.addEventListener('pointerleave',()=>toggleLabelRegionHighlight(q.f,false));
   label.addEventListener('focus',()=>toggleLabelRegionHighlight(q.f,true));
   label.addEventListener('blur',()=>toggleLabelRegionHighlight(q.f,false));
   label.onclick=()=>paint(q.f);
   label.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();paint(q.f)}};
  }
  g.append(label);
 }
}
function drawIdentityPanelLabels(group,interactive=false,exportAll=false,exportFont=null){
 group.replaceChildren();
 if(historicalCombinedMap()){for(const panel of identityPanelLayouts()){const layer=svgEl('g',{'data-electorate-labels':panel.identity});group.append(layer);if(History2022View.allLegislative()&&panel.identity==='regional'&&historicalLegislativeMultiBadges()){if(typeof drawHistoricalLegislativeSeats==='function')drawHistoricalLegislativeSeats(layer,panel.t,interactive,panel.items);continue}if(!mapLabelsVisible())continue;const national=!state.county;const items=national&&panel.identity==='regional'&&History2022View.allLegislative()?History2022View.historicalCountyFeatures():panel.items;const showLabels=panel.identity==='regional'||!panelIdentities().includes('regional')&&panel.identity===panelIdentities()[0]||state.labels&&panel.items.length>0; if(showLabels&&items.length){const localTown=panel.townLevel&&!national;const labelItems=national&&panel.identity!=='regional'&&panel.townLevel?History2022View.historicalCountyFeatures().filter(f=>panel.items.some(p=>p.county===(f.county||f.name))):items;drawLabels(layer,labelItems,{...panel.t,archivePanel:true,archiveTownPanel:localTown},exportFont??(panel.identity==='regional'?sceneSpec().font:18),interactive&&!national,national&&!localTown);} }return}
 const countyOverview=state.level==='council'&&!state.county;
 const condensed=state.level==='legislative'&&!state.county&&!exportAll&&view&&view.w>=sceneSpec().width*.72;
 const panels=identityPanelLayouts();
 for(const panel of panels){
  const layer=svgEl('g',{'data-electorate-labels':panel.identity});if(countyOverview)layer.setAttribute('data-county-name-overview','true');group.append(layer);
  const counties=new Set(panel.items.map(f=>f.county));
  const items=countyOverview?data.counties.filter(f=>counties.has(f.name)||panel.items.some(item=>item.statewide)).map(f=>({...f,number:'',electorate:panel.identity})):
   condensed&&panel.identity!=='regional'?data.counties.map(f=>({...f,number:''})):panel.items;
  if((panel.identity==='regional'||panels.length===1)&&items.length)drawLabels(layer,items,panel.t,exportFont??(countyOverview||condensed?17:sceneSpec().font),interactive&&!condensed&&!countyOverview,countyOverview,false)
 }
}
// County-name-only labels use the shared drawLabels placement and routing.
function drawFreeNationwideDistrictLabels(group,exportFont=null){
 const names=data.counties,transform=geometryLayout(currentItems(),true);
 drawLabels(group,names,transform,exportFont??24,false,true,false);

}
function historicalLegislativeNationalRegional(){
 return typeof History2022View!=='undefined'&&History2022View.active()&&(['legislative','provincial-council'].includes(History2022View.office())||History2022View.office()==='national-assembly'&&History2022View.year()===1996)
  &&History2022View.legislativeNationwide()&&History2022View.legislativeBallot()==='regional';
}
function historicalLegislativeMultiBadges(){
 return typeof History2022View!=='undefined'&&History2022View.legislativeBadgesMode?.()===true;
}
// Historical pre-2008 constituency seat cards share the council map's
// visual vocabulary: large constituency number, translucent grouped emblems,
// several rows and no party-color fill of the constituency itself.
// Historical multi-member district seat markers use precisely the same
// geometry-aware, per-seat drawing engine as county council seat maps.
function appendHistoricalLegislativeBadges(layer,transform,nationwide,interactive=false){
 if(!historicalLegislativeMultiBadges()||(nationwide&&History2022View.legislativeScale?.()!=='district'))return;
 if(typeof drawHistoricalLegislativeSeats==='function')
  drawHistoricalLegislativeSeats(layer,transform,interactive);
}
function drawHistoricalLegislativeRegionalLabels(group,interactive=false,exportFont=null){
 const items=currentItems(),transform=geometryLayout(items,true),nationwide=historicalLegislativeNationalRegional();
 if(state.labels){
  if(nationwide){
   const counties=History2022View.legislativeCountyFeatures?.()||[];
   const names=counties.length?counties:data.counties;
   drawLabels(group,names,transform,exportFont??19,interactive,true,false);
   // Historical county polygons sometimes lack sufficiently wide label anchors.
   // Every county still receives its own visible *name*, never a district number.

  }else{
   // The prominent number in each seat card is the constituency label.
   // Avoid duplicating the number behind and in front of a multirow frame.
   group.replaceChildren();
  }
 }else group.replaceChildren();
 // In all-area county view, county labels suffice. In all-area district view,
  // render each old multi-member constituency with its elected-seat emblems.
 appendHistoricalLegislativeBadges(group,transform,nationwide,interactive);
}
function renderLabels(){
 clearTimeout(navigationLabelTimer);navigationLabelTimer=0;
 const group=$('labels');group.replaceChildren();mapNumberRows=[];
 // Match council maps: hiding number labels does not hide elected-seat logos.
 if((mapLabelsVisible()||historicalLegislativeMultiBadges())&&view){
  if(historicalCombinedMap())drawIdentityPanelLabels(group,true,false);
  else if(historicalLegislativeNationalRegional()||historicalLegislativeMultiBadges())drawHistoricalLegislativeRegionalLabels(group,true);
  else if(identityPanelsActive())drawIdentityPanelLabels(group,true,false);
  else if(freeNationwideDistrictMap()){if(state.labels)drawFreeNationwideDistrictLabels(group)}
  else {const items=currentItems(),layout=geometryLayout(items,true);if(state.level==='villages')drawVillageLabels(group,items,layout,view,true);else drawLabels(group,items,layout,sceneSpec().font,true)}
 }
 renderMapNumberTable();
}
const INSET_FRAME_STYLE=Object.freeze({fill:'none',stroke:'#B8C6BF','stroke-width':0.85,'vector-effect':'non-scaling-stroke','pointer-events':'none'});
function insetDefinitions(){return[
 {name:'马祖',county:'连江县',box:[20,20,140,140],label:[80,30]},
 {name:'金门',county:'金门县',d:'M20,160H110V190H140V220H20Z',label:[65,169],box:[20,160,140,220]},
 {name:'乌坵',town:'乌坵乡',box:[110,160,140,190],label:[125,183]},
 // Keep a dedicated name band below the southernmost islet; no geometry is moved.
 {name:'澎湖',county:'澎湖县',box:[20,435,110,590],label:[65,445]}
 ]}
function activeInsetDefinitions(){if(OFFSHORE_COUNTIES.has(state.county)){const items=currentItems().filter(f=>(f.county||f.name)===state.county);if(items.length){const b=bounds(items),p=Math.max(b[2]-b[0],b[3]-b[1],1)*.05;return [{name:state.county,county:state.county,box:[b[0]-p,b[1]-p,b[2]+p,b[3]+p]}]}}if(typeof History2022View!=='undefined'&&History2022View.active()&&['governor','provincial-council'].includes(History2022View.office())&&!state.county)return insetDefinitions().filter(q=>q.county==='澎湖县');const town=state.level==='villages'&&state.villageTown?data.towns.find(f=>f.id===state.villageTown):null,county=state.county||town?.county||'';return insetDefinitions().filter(q=>{if(town?.name==='乌坵乡')return q.town==='乌坵乡';if(town&&q.town==='乌坵乡')return false;return !county||q.county===county||data.towns.some(f=>f.name===q.town&&f.county===county)})}
function appendInsetFrames(group,t,spec,prefix=''){for(const q of activeInsetDefinitions()){const b=q.box,g=svgEl('g',{'data-inset':prefix+q.name});const p=q.d?svgEl('path',{d:q.d,transform:transformOf(t),...INSET_FRAME_STYLE}):svgEl('rect',{x:b[0]*t.scale+t.tx,y:b[1]*t.scale+t.ty,width:(b[2]-b[0])*t.scale,height:(b[3]-b[1])*t.scale,rx:0,...INSET_FRAME_STYLE});g.append(p);group.append(g)}}
function drawInsetFrames(group,t,spec){group.replaceChildren();if(identityPanelsActive()){for(const panel of identityPanelLayouts()){const {area}=panel;group.append(svgEl('rect',{x:area.left,y:area.top-64,width:area.right-area.left,height:area.bottom-area.top+64,rx:16,fill:'#fbfdfb',stroke:'#d7e2d9','stroke-width':1.4}));const title=svgEl('text',{x:(area.left+area.right)/2,y:area.top-24,'text-anchor':'middle','font-size':historicalCombinedMap()?40:34,'font-weight':700,fill:'#294a3a'});title.textContent=panel.label;group.append(title);const note=svgEl('text',{x:(area.left+area.right)/2,y:area.top+14,'text-anchor':'middle','font-size':historicalCombinedMap()?24:20,fill:'#52675a'});const scope=historicalCombinedMap()?History2022View.panelScopeInfo?.(panel.identity,panel.mapLevel||(panel.townLevel?'town':'district')):null;if(scope){note.textContent=scope.count?scope.prefix+scope.count+' '+scope.unit:'未收录此类'+scope.unit.slice(1);const tooltip=svgEl('title',{});tooltip.textContent=scope.description;note.append(tooltip)}else note.textContent=panel.items.length?panel.items.length+(panel.mapLevel==='county'?' 个县市':panel.townLevel?' 个乡镇市区':' 个选区'):mapLoadState[state.level==='council'?'议员选区':'立法机构民代选区']==='loading'?'正在载入地图…':'当前范围没有此类选区';group.append(note);appendInsetFrames(group,panel.t,spec,panel.identity+'-')}return}appendInsetFrames(group,t,spec)}
function drawMapFurniture(group,t,spec,exportScale=null){group.replaceChildren();const wide=isNationwide(),area=contentArea(spec),footerTop=spec.height-furnitureFooterHeight(),unit=exportScale?1/exportScale:wide?1.3:1,nx=spec.width-40,ny=historicalCombinedMap()?45:wide?125:110,okNorth=decorationClear([nx-20,ny-12,nx+20,ny+57]),cx=okNorth?nx:spec.width-40,cy=okNorth?ny:85;
 const north=svgEl('g',{'data-decoration':'north-arrow',transform:`translate(${cx},${cy}) scale(${unit})`});north.append(svgEl('path',{d:exportScale?'M0,3L-6,24L0,19L6,24Z':'M0,8L-10,42L0,34L10,42Z',fill:'#365d49'}));north.append(svgEl('path',{d:exportScale?'M0,5L0,18L5,22Z':'M0,8L0,34L10,42Z',fill:'#fff',stroke:'#365d49','stroke-width':.8}));const n=svgEl('text',{x:0,y:0,'font-size':13,'font-weight':600,'text-anchor':'middle',fill:'#365d49'});n.textContent='N';north.append(n);group.append(north);
 const projectionY=({'澎湖县':500,'金门县':190,'连江县':80}[state.county]||300),centerY=((t.area?(t.area.top+t.area.bottom)/2:spec.height/2)-t.ty)/t.scale;
 const pixelsPerKm=t.scale*10000/6371.0088*(exportScale?Math.cosh((projectionY-centerY)/10000):1),target=Math.min(exportScale?120/exportScale:wide?220:140,area.right-area.left-120),km=exportScale?ElectionCore.niceScaleDistance(pixelsPerKm,target,Math.min(target*1.45,area.right-area.left-80)):[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200].reduce((a,b)=>Math.abs(b*pixelsPerKm-target)<Math.abs(a*pixelsPerKm-target)?b:a),length=km*pixelsPerKm,sx=area.left+70,sy=footerTop-8,okScale=decorationClear([sx-15,sy-30,sx+length+72,sy+32]),x=okScale?sx:area.left+20,y=okScale?sy:footerTop+15,font=exportScale?13/exportScale:wide?15:10,bar=svgEl('g',{'data-decoration':'scale-bar','data-distance-km':km,'data-length':length,'data-pixels-per-km':pixelsPerKm});
 bar.append(svgEl('rect',{x:x-12,y:y-24,width:length+70,height:52,rx:6,fill:'#ffffffed'}));for(let i=0;i<2;i++)bar.append(svgEl('rect',{x:x+i*length/2,y,width:length/2,height:exportScale?5/exportScale:6,fill:i?'#fff':'#365d49',stroke:'#365d49','stroke-width':.8}));for(let i=0;i<3;i++){const text=svgEl('text',{x:x+i*length/2,y:y-7,'font-size':font,'text-anchor':'middle',fill:'#466253'});text.textContent=Number(((km<1?km*1000:km)*i/2).toFixed(2))+(i===2?(km<1?' m':' km')+(historicalCombinedMap()?'（主图）':''):'');bar.append(text)}group.append(bar);
}
function renderMapFurniture(){const spec=sceneSpec(),t=identityPanelsActive()?identityPanelLayouts()[0]?.t:geometryLayout(currentItems(),state.labels);if(!t)return;drawInsetFrames($('insetFrames'),t,spec);drawMapFurniture($('mapFurniture'),t,spec)}

let mapKeyboardRegion=null;
function setMapKeyboardRegion(path){
 const previous=$('regions').querySelector('[tabindex="0"]');
 if(previous&&previous!==path)previous.setAttribute('tabindex','-1');
 if(!path)return;
 path.setAttribute('tabindex','0');
 mapKeyboardRegion=path.dataset.region;
}
function handleMapRegionKey(event,path,feature){
 if(event.key==='Enter'||event.key===' '){
  event.preventDefault();
  paint(feature);
  return;
 }
 const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
 if(!direction||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 event.preventDefault();
 const rect=path.getBoundingClientRect();
 const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
 let nearest=null,best=Infinity;
 for(const candidate of $('regions').querySelectorAll('[data-region]')){
  if(candidate===path)continue;
  const box=candidate.getBoundingClientRect();
  const dx=box.left+box.width/2-x,dy=box.top+box.height/2-y;
  const forward=dx*direction[0]+dy*direction[1];
  if(forward<=0)continue;
  const across=dx*direction[1]-dy*direction[0];
  const distance=forward+3*Math.abs(across)+across*across/forward;
  if(distance<best){nearest=candidate;best=distance}
 }
 nearest?.focus({preventScroll:true});
}
$('skipMap').onclick=event=>{
 event.preventDefault();
 $('afterMap').focus();
};
// Semantic party/candidate identities for temporary legend links. Never infer
// a party by comparing fill hex values (different parties may share a color).
function mapPartyKeys(f){
 if(state.workspaceMode==='history'||noTownshipElection(f))return [];
 const ids=counts=>Object.entries(counts).filter(([,n])=>n>0).map(([id])=>'party:'+id);
 const candidate=(party,c)=>party?['party:'+predictionParty(party).id,...(c?.id?['candidate:'+c.id]:[])]:[];
 if(freeCountyOverview()){
  const c=freeOverviewCounts(f.county),max=Math.max(0,...Object.values(c));return max?ids(Object.fromEntries(Object.entries(c).filter(([,n])=>n===max))):[];
 }
 if(state.fillMode==='gradient'){const r=regionResult(f);return r.status==='winner'?['party:'+r.leader.partyId]:r.status==='tie'?r.leaders.map(x=>'party:'+x.partyId):[]}
 if(state.fillMode!=='prediction'){const id=featureFillId(f);return id?['party:'+id]:[]}
 if(typeof predictionSummary!=='function')return [];
 if(councilCountyOverview()&&typeof councilCountySeatCounts==='function')return ids(councilCountySeatCounts(f.county));
 if(typeof localPredictionActive==='function'&&localPredictionActive()){const r=localMapResult(f);return r.status==='winner'?candidate(r.party,r.candidate):r.status==='tie'?(r.leaders||[]).flatMap(x=>candidate(x.party,x.candidate)):[]}
 const d=predictionDistrictFor(f);if(!d)return [];
 if(predictionUsesVoteDisplay()){const tie=predictionDistrictVoteTie(d);if(tie)return tie.leaders.flatMap(x=>candidate(x.party,x.candidate));const r=predictionDisplayResult(d);return r?candidate(r.party,r.candidate):[]}
 const r=predictionSummary(d);if(!['complete','partial'].includes(r.status))return [];
 return r.parties.map(p=>'party:'+predictionParty(p.name).id).concat((r.winners||[]).map(w=>'candidate:'+(typeof w==='string'?w:w.id)).filter(k=>k!=='candidate:undefined'));
}
function modernMapStatus(f){
 if(state.workspaceMode==='history')return '';
 if(noTownshipElection(f))return 'no-election';
 if(state.fillMode==='solid')return mapPartyKeys(f).length?'result':'unpainted';
 if(state.fillMode==='prediction'){
  if(typeof predictionMapResult==='function'&&predictionUsesVoteDisplay()&&predictionMapResult(f).status==='tie'||typeof localPredictionActive==='function'&&localPredictionActive()&&localMapResult(f).status==='tie')return 'tie';
  if(mapPartyKeys(f).length)return 'result';
  return 'unpredicted';
 }
 const r=regionResult(f);return r.status==='winner'?'result':r.status==='tie'?'tie':'missing';
}
const renderedRegionFeatures=new WeakMap();
function regionPathAttributes(f,identity){return {d:f.d,fill:fillColor(f),stroke:'none','stroke-width':0,'vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||(typeof History2022View!=='undefined'&&History2022View.active()&&(['legislative','provincial-council'].includes(History2022View.office?.())||History2022View.office?.()==='national-assembly'&&History2022View.year()===1996)&&History2022View.legislativeBallot?.()==='regional'?'nonzero':'evenodd'),'data-region':f.id,...(f.referenceDate?{'data-boundary-date':f.referenceDate}:{}),...(state.level==='villages'?{'data-village-parent':state.county?(f.townId||''):(data.counties.find(c=>(c.county||c.name)===f.county)?.id||'')}:{}),'data-electorate':featureElectorate(f),'data-map-link':'modern|'+f.id+'|'+featureElectorate(f),'data-party-keys':JSON.stringify(mapPartyKeys(f)),'data-map-status':modernMapStatus(f),tabindex:-1,role:'button','aria-label':`${f.county}${f.name===f.county?'':f.name}${identity}，${regionDetail(f)}`}}
function refreshRegionPath(p,f){
 const identity=identityPanelsActive()?' · '+electorateName(featureElectorate(f)):'';
 const attrs=regionPathAttributes(f,identity);
 // Preserve keyboard focus and existing event listeners; border styling is applied below.
 delete attrs.tabindex;delete attrs.stroke;delete attrs['stroke-width'];
 // History's final semantic attributes are set by paintHistory, not the modern renderer.
 if(typeof History2022View!=='undefined'&&History2022View.active())for(const key of ['data-map-link','data-party-keys','data-map-status','aria-label'])delete attrs[key];
 for(const [key,value] of Object.entries(attrs)){const text=String(value);if(p.getAttribute(key)!==text)p.setAttribute(key,text)}
 const title=p.querySelector('title'),name=f.county+(f.name===f.county?'':f.name)+identity;
 if(title&&title.textContent!==name)title.textContent=name;
}
function regionPath(f){const identity=identityPanelsActive()?' · '+electorateName(featureElectorate(f)):'';const p=svgEl('path',regionPathAttributes(f,identity));renderedRegionFeatures.set(p,f);const title=svgEl('title');title.textContent=f.county+(f.name===f.county?'':f.name)+identity;p.append(title);p.addEventListener('click',()=>{if(!moved)paint(f)});p.onkeydown=e=>handleMapRegionKey(e,p,f);p.onpointermove=e=>{if(drag)return;const tip=$('tooltip'),r=$('canvas').getBoundingClientRect();const signature=p.getAttribute('aria-label')||'';if(tip.hidden||tip.dataset.region!==String(f.id)||tip.dataset.signature!==signature){const label=document.createElement('span');label.textContent=f.name;const sub=document.createElement('small');sub.textContent=f.county+(f.town?' · '+f.town:'')+identity+' · '+regionDetail(f);tip.replaceChildren(label,sub);tip.dataset.region=String(f.id);tip.dataset.signature=signature}tip.hidden=false;tip.style.left=Math.max(0,Math.min(e.clientX-r.left+15,r.width-165))+'px';tip.style.top=Math.max(45,e.clientY-r.top-48)+'px'};p.addEventListener('pointerenter',()=>toggleLabelRegionHighlight(f,true));p.onpointerleave=()=>{$('tooltip').hidden=true;toggleLabelRegionHighlight(f,false)};p.addEventListener('focus',()=>{setMapKeyboardRegion(p);toggleLabelRegionHighlight(f,true)});p.addEventListener('blur',()=>toggleLabelRegionHighlight(f,false));return p}

// Separate unshared coastal edges from shared internal edges. Historical maps keep their existing outline policy.
function sharedBoundaryGeometry(features,includeCoast=false){
 const countyBoundaryOnly=arguments[2]===true,coastOnly=arguments[3]===true;
 const edges=new Map();
 const rounded=n=>{const v=Math.round(n*100)/100;return Object.is(v,-0)?0:v};
 const point=(x,y)=>[rounded(x),rounded(y)];
 const vertex=p=>p[0]+','+p[1];
 for(let index=0;index<features.length;index++){
  const feature=features[index];
  if(!feature||typeof feature.d!=='string'||!feature.d)continue;
  const owner=String(feature.id??index);
  const tokens=feature.d.match(/[MmLlHhVvZz]|[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g)||[];
  let cursor=0,command='',previous=null,first=null;
  const add=(a,b)=>{
   if(!a||!b)return;
   const x=vertex(a),y=vertex(b);
   if(x===y)return;
   const key=x<y?x+'|'+y:y+'|'+x;
   const entry=edges.get(key);
   if(!entry){edges.set(key,{a:x,b:y,owner,county:feature.county||feature.name||'',town:feature.townId||feature.id||'',other:null});return}
   if(entry.owner!==owner&&!entry.other)entry.other={owner,county:feature.county||feature.name||'',town:feature.townId||feature.id||''};
  };
  while(cursor<tokens.length){
   if(/^[MmLlHhVvZz]$/.test(tokens[cursor])){
    command=tokens[cursor++];
    if(command.toUpperCase()==='Z'){add(previous,first);previous=first;first=null;continue}
   }
   const kind=command.toUpperCase();
   if(!['M','L','H','V'].includes(kind)){cursor++;continue}
   if(cursor>=tokens.length||/^[MmLlHhVvZz]$/.test(tokens[cursor]))continue;
   const x=Number(tokens[cursor++]);
   let next;
   if(kind==='H')next=point((command==='h'&&previous?previous[0]:0)+x,previous?.[1]||0);
   else if(kind==='V')next=point(previous?.[0]||0,(command==='v'&&previous?previous[1]:0)+x);
   else{
    if(cursor>=tokens.length||/^[MmLlHhVvZz]$/.test(tokens[cursor]))break;
    const y=Number(tokens[cursor++]);
    next=point((command===command.toLowerCase()&&previous?previous[0]:0)+x,(command===command.toLowerCase()&&previous?previous[1]:0)+y);
   }
   if(!Number.isFinite(next[0])||!Number.isFinite(next[1]))continue;
   if(kind==='M'){first=next;command=command==='m'?'l':'L'}
   else add(previous,next);
   previous=next;
  }
 }
 const all=[],byCounty=Object.create(null),byTown=Object.create(null);
 const write=(arr,a,b)=>{if(arr.last===a)arr.push('L'+b);else arr.push('M'+a+'L'+b);arr.last=b};
 for(const edge of edges.values()){
  if(coastOnly&&edge.other)continue;
  if(!edge.other&&!includeCoast)continue;
  if(countyBoundaryOnly&&edge.other&&edge.county===edge.other.county)continue;
  write(all,edge.a,edge.b);
  for(const county of new Set([edge.county,edge.other?.county])){
   if(!county)continue;
   const arr=byCounty[county]||(byCounty[county]=[]);
   write(arr,edge.a,edge.b);
  }
  for(const town of new Set([edge.town,edge.other?.town])){
   if(!town)continue;
   const arr=byTown[town]||(byTown[town]=[]);
   write(arr,edge.a,edge.b);
  }
 }
 return {all:all.join(''),byCounty:Object.fromEntries(Object.entries(byCounty).map(([k,v])=>[k,v.join('')])),byTown:Object.fromEntries(Object.entries(byTown).map(([k,v])=>[k,v.join('')]))};
}
const EMPTY_SHARED_BORDER_FEATURES=[];
const sharedBorderCache=new Map();
function sharedMapBorders(level,identity='regional',includeCoast=false,coastOnly=false){
 // Historical presidential borders must use the original year's township assignment.
 // In particular, do not draw post-2010 merged county outlines over old county maps.
 const historicOffice=typeof History2022View!=='undefined'&&History2022View.active()?History2022View.office?.():null;
 if(level==='legislative'&&(['legislative','provincial-council'].includes(historicOffice)||historicOffice==='national-assembly'&&History2022View.year()===1996)){
  const features=History2022View.legislativeFeatures?.()||[];
  const key='historic-legislative:'+History2022View.office()+':'+History2022View.year()+':'+(includeCoast?'complete':'internal');
  const prior=sharedBorderCache.get(key);
  if(prior?.source===features)return prior.mesh;
  const mesh=sharedBoundaryGeometry(features,includeCoast);
  sharedBorderCache.set(key,{source:features,mesh});
  return mesh;
 }
 const historicTowns=historicOffice?History2022View.historicTownFeatures():null;
 if(level==='counties'&&state.county==='金门县'){const f=data.counties.find(f=>(f.name||f.county)==='金门县');if(f?.d){if(!historicOffice&&!includeCoast)return{all:'',byCounty:{},byTown:{}};return{all:f.d,byCounty:{'金门县':f.d},byTown:{}}}}
 if(historicTowns&&level==='towns'){
  // Historical township boundaries are drawn from complete township outlines.
  // Arc matching across independently serialized polygons can omit segments.
  const key='historic-town-overlays:'+historicOffice+':'+History2022View.year();
  const prior=sharedBorderCache.get(key);if(prior?.source===historicTowns)return prior.mesh;
  const byCounty=Object.create(null);
  for(const f of historicTowns){if(!f?.d)continue;const county=f.county||f.name;
   (byCounty[county]||(byCounty[county]=[])).push(f.d);}
  const mesh={all:historicTowns.map(f=>f.d).filter(Boolean).join(' '),byCounty:Object.fromEntries(Object.entries(byCounty).map(([k,v])=>[k,v.join(' ')])),byTown:{}};
  sharedBorderCache.set(key,{source:historicTowns,mesh});return mesh;
 }
 if(historicTowns&&['counties','towns'].includes(level)){
  const countyOnly=level==='counties',coast=includeCoast||countyOnly;
  const key='historical-'+historicOffice+':'+History2022View.year()+':'+level+':'+(coast?'complete':'internal');
  const prior=sharedBorderCache.get(key);
  if(prior?.source===historicTowns)return prior.mesh;
  const mesh=sharedBoundaryGeometry(historicTowns,coast,countyOnly);
  sharedBorderCache.set(key,{source:historicTowns,mesh});
  return mesh;
 }
 if(level==='council'&&typeof History2022View!=='undefined'&&History2022View.active()&&History2022View.kind()==='council'){const features=History2022View.features(),key=History2022View.year()+':'+identity+':'+includeCoast,prior=sharedBorderCache.get(key);if(prior?.source===features)return prior.mesh;const mesh=sharedBoundaryGeometry(features.filter(f=>featureElectorate(f)===identity),includeCoast);sharedBorderCache.set(key,{source:features,mesh});return mesh}
 const regional=data[level]||[],indigenous=['council','legislative'].includes(level)?data[level+'Indigenous']||EMPTY_SHARED_BORDER_FEATURES:null;
 const key=level+':'+identity+':'+(coastOnly?'coast-only':includeCoast?'complete':'internal'),prior=sharedBorderCache.get(key);
 if(prior&&prior.regional===regional&&prior.indigenous===indigenous)return prior.mesh;
 const features=indigenous?.length?[...regional,...indigenous].filter(f=>featureElectorate(f)===identity):regional;
 const mesh=sharedBoundaryGeometry(features,includeCoast,false,coastOnly);
 sharedBorderCache.set(key,{regional,indigenous,mesh});
 return mesh;
}
function appendSharedBorders(group,level,identity='regional',filterTown=false){
 const historicalRegional=level==='legislative'&&typeof History2022View!=='undefined'&&History2022View.active()&&(['legislative','provincial-council'].includes(History2022View.office?.())||History2022View.office?.()==='national-assembly'&&History2022View.year()===1996);
 // National historic legislative regions need complete perimeters, including coasts and islands.
 const mesh=sharedMapBorders(level,identity,!!state.county||historicalRegional);
 const d=filterTown&&state.villageTown?mesh.byTown[state.villageTown]||'':state.county?mesh.byCounty[state.county]||'':mesh.all;
 if(d){const historicCounty=level==='counties'&&typeof History2022View!=='undefined'&&History2022View.active()&&['president','governor','legislative','national-assembly','provincial-council'].includes(History2022View.office?.());group.append(svgEl('path',{d,fill:'none','vector-effect':'non-scaling-stroke','data-shared-boundary':level,...(historicCounty?{'data-historical-county-outline':'true'}:{})}));}
}

// Always include county shorelines in the editable workspace. Put unshared
// edges behind the opaque fill; their inner halves cannot conceal party color.
// Lower-tier local shorelines use the same treatment, avoiding doubled strokes.
function canvasCoastsActive(){
 return !(typeof History2022View!=='undefined'&&History2022View.active())&&!globalThis.HistoryByElection?.active();
}
function appendCanvasBorders(group,coasts,level,identity='regional',filterTown=false,tier='primary'){
 const pick=mesh=>filterTown&&state.villageTown?mesh.byTown[state.villageTown]||'':state.county?mesh.byCounty[state.county]||'':mesh.all;
 const internal=pick(sharedMapBorders(level,identity,false));
 if(internal)group.append(svgEl('path',{d:internal,fill:'none','vector-effect':'non-scaling-stroke','data-shared-boundary':level}));
 if(level!=='counties'&&!state.county)return;
 const coast=pick(sharedMapBorders(level,identity,true,true));
 if(coast)coasts.append(svgEl('path',{d:coast,fill:'none','vector-effect':'non-scaling-stroke','stroke-linecap':'round','stroke-linejoin':'round','data-canvas-coast':level,'data-coast-tier':level==='counties'?'county':tier,'pointer-events':'none'}));
}
function canvasCoastStrokeWidth(width,tier){
 const limit=tier==='county'?1.8:tier==='town'?0.9:1.2;
 return Number.isFinite(Number(width))?Math.max(0,Math.min(limit,Number(width))):0;
}

// Boundary groups contain only SVG groups and paths. Reconcile a fresh geometry
// description against the live tree; never infer equality from a year or region ID.
function syncBoundaryTree(live,next){
 const transform=next.getAttribute('transform');
 if(transform===null){if(live.hasAttribute('transform'))live.removeAttribute('transform')}
 else if(live.getAttribute('transform')!==transform)live.setAttribute('transform',transform);
 const sameShape=(a,b)=>{
  if(a.localName!==b.localName)return false;
  const geometry=node=>Array.from(node.attributes).filter(x=>!['transform','stroke','stroke-width','style'].includes(x.name));
  const attrs=geometry(b);
  return geometry(a).length===attrs.length&&attrs.every(x=>a.getAttribute(x.name)===x.value);
 };
 const fresh=Array.from(next.children),existing=Array.from(live.children);
 for(let i=0;i<fresh.length;i++){
  const a=existing[i],b=fresh[i];
  if(a&&sameShape(a,b))syncBoundaryTree(a,b);
  else if(a)a.replaceWith(b);
  else live.append(b);
 }
 for(let i=fresh.length;i<existing.length;i++)existing[i].remove();
}
let predictionDataRenderPending=null;
function render(){
 if(data&&state.workspaceMode==='prediction'&&typeof ensureCandidateDatabase==='function'&&!candidateDatabase){
  $('progress').textContent='正在载入2026候选人资料…';
  if(!predictionDataRenderPending)predictionDataRenderPending=ensureCandidateDatabase().then(()=>{predictionDataRenderPending=null;if(state.workspaceMode==='prediction'){syncInputs();render()}}).catch(error=>{predictionDataRenderPending=null;showMapLoadError(error,'渲染')});
  return;
 }
 syncCouncilExportScopeVisibility();
 if(!data)return;$('tooltip').hidden=true;resetSeatTiePatterns();ensureMapDetails();syncMapLayerStatus();$('canvas').classList.toggle('nationwide-mode',isNationwide());$('canvas').classList.toggle('county-mode',!!state.county);
 $('canvas').classList.toggle('council-overview-mode',councilCountyOverview());
 $('canvas').classList.toggle('history-combined-mode',historicalCombinedMap());
 const regionGroup=$('regions'),liveBorders=$('borders'),liveDistricts=$('districtBorders'),liveTowns=$('townBorders');
 const borderGroup=svgEl('g'),districtGroup=svgEl('g'),townGroup=svgEl('g'),coastGroup=svgEl('g');
 const useCoasts=canvasCoastsActive();
 const restoreMapFocus=regionGroup.contains(document.activeElement);
 const panelled=identityPanelsActive(),items=panelled?null:currentItems();
 // Reuse only the same ordered feature objects in the same unpanelled scope.
 // New geometry, split panels, or a different scope always use the original rebuild path.
 const reuseRegions=!panelled&&mapViewScope()===renderedMapScope&&regionGroup.children.length===items.length&&
  items.every((f,i)=>renderedRegionFeatures.get(regionGroup.children[i])===f);
 if(!reuseRegions)regionGroup.replaceChildren();
 regionGroup.removeAttribute('transform');
 if(identityPanelsActive()){
  renderTownBorders(townGroup,useCoasts?coastGroup:null);
  for(const panel of identityPanelLayouts()){
   const transform=transformOf(panel.t),regions=svgEl('g',{'data-electorate':panel.identity,transform}),districts=svgEl('g',{'data-electorate':panel.identity,transform}),counties=svgEl('g',{'data-electorate':panel.identity,transform});
   for(const f of panel.items)regions.append(regionPath(f));
   if(historicalCombinedMap()){
    const d=panel.mapLevel==='county'?'':panel.items.map(f=>f.d).filter(Boolean).join(' ');
    if(d)districts.append(svgEl('path',{d,fill:'none','vector-effect':'non-scaling-stroke','data-shared-boundary':panel.townLevel?'towns':panel.mapLevel==='county'?'counties':state.level}));
    const outlines=(historicalMapFocus()?panel.items:History2022View.historicalCountyFeatures()).filter(f=>!state.county||(f.county||f.name)===state.county).map(f=>(f.county||f.name)==='金门县'?data.counties.find(q=>(q.county||q.name)==='金门县')||f:f);
    const countyPath=outlines.map(f=>f.d).filter(Boolean).join(' ');
    if(countyPath)counties.append(svgEl('path',{d:countyPath,fill:'none','vector-effect':'non-scaling-stroke','data-shared-boundary':'counties','data-historical-county-outline':'true'}));
   }else if(useCoasts){
    const shore=svgEl('g',{transform});
    appendCanvasBorders(districts,shore,panel.townLevel?'towns':state.level,panel.identity);
    appendCanvasBorders(counties,shore,'counties');coastGroup.append(shore);
   }else{
    appendSharedBorders(districts,panel.townLevel?'towns':state.level,panel.identity);
    appendSharedBorders(counties,'counties');
   }
   regionGroup.append(regions);districtGroup.append(districts);borderGroup.append(counties);
  }
 }else{
  const transform=transformOf(geometryLayout(items,state.labels));
  for(const group of [regionGroup,borderGroup,districtGroup,townGroup,coastGroup])group.setAttribute('transform',transform);
  renderTownBorders(townGroup,useCoasts?coastGroup:null);
  // The nationwide free-paint township overview uses county fill polygons, but
   // its internal borders must be the SAME township mesh as the 2026 map.
   // The separate county-border layer remains above it for county outlines.
   const historicalCountySeats=typeof History2022View!=='undefined'&&History2022View.active()&&
    (['legislative','provincial-council'].includes(History2022View.office())||History2022View.office()==='national-assembly'&&History2022View.year()===1996)&&History2022View.legislativeScale()==='county'&&
    History2022View.legislativeBallot()==='regional'&&History2022View.legislativeNationwide();
   const historicalCountyMap=typeof History2022View!=='undefined'&&History2022View.active()&&state.level==='counties';
   const clippedHistoryTowns=typeof History2022View!=='undefined'&&History2022View.active()&&History2022View.isConstituencyTownMap?.();
  if(clippedHistoryTowns||historicalMapFocus()){const d=items.map(f=>f.d).filter(Boolean).join(' ');if(d)districtGroup.append(svgEl('path',{d,fill:'none','vector-effect':'non-scaling-stroke','data-shared-boundary':clippedHistoryTowns?'towns':state.level,'data-constituency-town-boundary':'true'}));}
  else if(useCoasts&&focusedCanvasArea()&&items.length===1){
   districtGroup.append(svgEl('path',{d:items[0].d,fill:'none','vector-effect':'non-scaling-stroke','data-shared-boundary':state.level}));
  }else if(!historicalCountySeats&&!historicalCountyMap){
   if(useCoasts)appendCanvasBorders(districtGroup,coastGroup,mayorTownBoundaryOverlay()||councilCountyOverview()||townshipCountyOverview()?'counties':state.level,'regional',state.level==='villages');
   else appendSharedBorders(districtGroup,mayorTownBoundaryOverlay()||councilCountyOverview()||townshipCountyOverview()?'counties':state.level,'regional',state.level==='villages');
  }
  if(reuseRegions){for(let i=0;i<items.length;i++)refreshRegionPath(regionGroup.children[i],items[i])}
  else for(const f of items)regionGroup.append(regionPath(f));
  if(historicalCountySeats||historicalCountyMap){
   // applyBorders removes region strokes: place the true historical outlines
   // above the fills instead of relying on per-feature strokes.
   const d=currentItems().map(f=>f.d).filter(Boolean).join(' ');
   if(d)districtGroup.append(svgEl('path',{d,fill:'none','vector-effect':'non-scaling-stroke',
    'data-shared-boundary':'counties','data-historical-county-outline':'true',
    'data-historical-plurality-outline':'true'}));
  }
  if(!historicalCountySeats&&!historicalCountyMap&&state.level!=='counties'&&!mayorTownBoundaryOverlay()&&!focusedCanvasArea()&&!historicalMapFocus()&&!(state.level==='villages'&&state.villageTown)){
   if(useCoasts)appendCanvasBorders(borderGroup,coastGroup,'counties');else appendSharedBorders(borderGroup,'counties');
  }
 }
 appendAdditionalAppearanceBoundaries(townGroup,panelled,items);
 syncBoundaryTree($('canvasCoasts'),coastGroup);syncBoundaryTree(liveBorders,borderGroup);syncBoundaryTree(liveDistricts,districtGroup);syncBoundaryTree(liveTowns,townGroup);
 refreshMapView();renderPalette();renderLegend(true);renderList();updateProgress();updateHistory();applyBorders();renderMapFurniture();
 if(typeof renderPredictionDecorations==='function')renderPredictionDecorations();
 const paths=[...regionGroup.querySelectorAll('[data-region]')];
 const keyboardPath=paths.find(path=>path.dataset.region===mapKeyboardRegion)||paths[0];
 setMapKeyboardRegion(keyboardPath);
 if(restoreMapFocus&&!document.querySelector('dialog[open]')){keyboardPath?.focus({preventScroll:true});const f=keyboardPath&&renderedRegionFeatures.get(keyboardPath);if(f)toggleLabelRegionHighlight(f,true)}
}
function recolor(){if(state.fillMode==='prediction'){render();return}const features=new Map(currentItems().map(f=>[String(f.id),f]));if(state.fillMode==='gradient'){for(const p of $('regions').querySelectorAll('path')){const f=features.get(p.dataset.region);if(!f)continue;p.dataset.partyKeys=JSON.stringify(mapPartyKeys(f));p.dataset.mapStatus=modernMapStatus(f);p.setAttribute('fill',fillColor(f));p.setAttribute('aria-label',f.county+(f.name===f.county?'':f.name)+'，'+regionDetail(f));}return;}for(const p of $('regions').querySelectorAll('path')){const f=features.get(p.dataset.region);if(!f)continue;p.dataset.partyKeys=JSON.stringify(mapPartyKeys(f));p.dataset.mapStatus=modernMapStatus(f);const pal=paletteById(featureFillId(f));p.setAttribute('fill',fillColor(f));p.setAttribute('aria-label',f.county+(f.name===f.county?'':f.name)+'，'+(pal?.name||'未填色'))}}
function villageDrilldownActive(){return state.workspaceMode==='free'&&state.level==='villages'&&!state.villageTown}
function paint(f){if(villageDrilldownActive()){
 const county=f.county||f.name;
 const town=state.county?data.towns.find(t=>t.id===(f.townId||f.id)&&t.county===state.county):null;
 if(state.county&&!town)return;
 if(!state.county&&!data.counties.some(c=>(c.county||c.name)===county))return;
 pushHistory();state.county=town?town.county:county;state.villageTown=town?town.id:'';state.villageUnit='';$('tooltip').hidden=true;syncInputs();render();persist();return;
 }if(freeNationwideDistrictMap()){pushHistory();state.county=f.county;state.villageTown='';state.villageUnit='';$('tooltip').hidden=true;syncInputs();render();persist();return}if(freeCountyOverview()){pushHistory();state.county=f.county||f.name;state.villageTown='';state.villageUnit='';$('tooltip').hidden=true;syncInputs();render();persist();return}if((councilCountyOverview()||townshipCountyOverview())&&typeof openPredictionRegion==='function'){openPredictionRegion(f);return}if(noTownshipElection(f))return toast('本区域不举行乡镇市区长选举');if(state.fillMode==='prediction'&&typeof openPredictionRegion==='function'){openPredictionRegion(f);return}if(state.fillMode==='gradient'){if(erase){pushHistory();delete state.elections[state.level][f.id];afterElectionEdit();return;}openVoteEditor(f);return;}const id=erase?undefined:state.selected,store=f.legislativeTown?state.legislativeTownFills[featureElectorate(f)]:state.fills[state.level],key=f.legislativeTown?f.sourceId:f.id;if(store[key]===id)return;pushHistory();if(id)store[key]=id;else delete store[key];recolor();renderPalette();renderLegend();renderList();updateProgress();persist()}
function zoomedView(current,base,factor,anchor=[.5,.5]){
 if(!current||!base||!Number.isFinite(factor)||factor<=0||!(current.w>0&&base.w>0))return null;
 const w=Math.max(base.w/16,Math.min(base.w*2,current.w*factor));if(w===current.w)return null;
 const ratio=w/current.w;return {x:current.x+current.w*anchor[0]*(1-ratio),y:current.y+current.h*anchor[1]*(1-ratio),w,h:current.h*ratio};
}
function zoom(factor,anchor){const next=zoomedView(view,baseView,factor,anchor);if(!next)return;view=next;applyView();if(mapLabelsVisible()&&['council','legislative'].includes(state.level))scheduleNavigationLabels()}
$('county').onchange=()=>{state.county=$('county').value;state.villageTown='';state.villageUnit='';syncVillageControls();render();persist()};for(const [id,level]of [['townLevel','towns'],['countyLevel','counties'],['councilLevel','council'],['legislativeLevel','legislative'],['villageLevel','villages']])if($(id))$(id).onclick=()=>{if(state.level===level)return;state.level=level;state.villageTown='';state.villageUnit='';if(level==='counties')state.showTownBoundaries=false;if(state.fillMode==='prediction'&&state.predictionOffice==='mayor'&&state.predictionScale==='town'&&['towns','counties'].includes(level))state.predictionScale='district';if(typeof predictionLevelChanged==='function')predictionLevelChanged(level);syncInputs();render();persist();toast('各地图图层的填色和数据分别保存')};$('showLabels').onchange=()=>{state.labels=$('showLabels').checked;render();persist()};$('showDistrictNumbers').onchange=()=>{state.districtNumbers=$('showDistrictNumbers').checked;renderLabels();persist()};$('search').oninput=renderList;for(const [id,key]of [['mapTitle','title'],['legendTitle','legendTitle']]){let editing=false;$(id).onfocus=()=>editing=false;$(id).oninput=()=>{if(!editing){pushHistory();editing=true}state[key]=simplify($(id).value);if(key==='legendTitle')renderLegend();persist()};}$('eraser').onclick=()=>{erase=!erase;renderPalette();updateBrush()};$('undo').onclick=()=>restore('undo');$('redo').onclick=()=>restore('redo');$('zoomIn').onclick=()=>zoom(.8);$('zoomOut').onclick=()=>zoom(1.25);$('fit').onclick=fit;
$('map').addEventListener('wheel',e=>{
 if(!view||!paintedView||!e.deltaY)return;if(globalThis.IslandMapLayout?.pageScrollWheel()&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();
 // The CTM reflects the last painted view, not the pending animation frame.
 // Use its relative anchor so consecutive wheel events can share one SVG write.
 const matrix=$('map').getScreenCTM();if(!matrix)return;
 let p;try{p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())}catch{return}
 zoom(e.deltaY>0?1.1:1/1.1,[(p.x-paintedView.x)/paintedView.w,(p.y-paintedView.y)/paintedView.h]);
},{passive:false});
// Touch gestures share the SVG viewBox and never trigger a region paint.
const mapPointers=new Map();let mapPinch=null,gestureConsumed=false;
function pinchView(initial,base,startDistance,distance,startPoint,point){
 if(!(startDistance>0&&distance>0&&base.w>0&&initial.w>0))return null;
 const width=Math.max(base.w/16,Math.min(base.w*2,initial.w*startDistance/distance)),factor=width/initial.w;
 return {x:startPoint.x-(point.x-initial.x)*factor,y:startPoint.y-(point.y-initial.y)*factor,w:width,h:initial.h*factor};
}
function pointerPair(){return [...mapPointers.values()].slice(0,2)}
function beginMapPinch(){
 if(!view||!baseView||mapPointers.size<2)return;
 flushView();const matrix=$('map').getScreenCTM()?.inverse();if(!matrix)return;
 const [a,b]=pointerPair(),distance=Math.hypot(a.x-b.x,a.y-b.y);
 if(distance<1)return;
 const center=new DOMPoint((a.x+b.x)/2,(a.y+b.y)/2).matrixTransform(matrix);
 mapPinch={initial:{...view},base:{...baseView},matrix,distance,center};drag=null;moved=gestureConsumed=true;$('tooltip').hidden=true;
}
$('map').addEventListener('pointerdown',e=>{
 if(e.button!==0||!view)return;
 if(e.pointerType==='touch'){
  if(!mapPointers.size){gestureConsumed=false;moved=false}
  mapPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(mapPointers.size>=2){beginMapPinch();return}
 }else{if(mapPointers.size)return;gestureConsumed=false;moved=false}
 flushView();
 drag={x:e.clientX,y:e.clientY,v:{...view},pointer:e.pointerId,matrix:$('map').getScreenCTM()?.inverse()};
});
window.addEventListener('pointermove',e=>{
 if(mapPointers.has(e.pointerId)){
  mapPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(mapPointers.size>=2){
   if(!mapPinch)beginMapPinch();
   if(mapPinch){
    const [a,b]=pointerPair(),distance=Math.hypot(a.x-b.x,a.y-b.y);
    const point=new DOMPoint((a.x+b.x)/2,(a.y+b.y)/2).matrixTransform(mapPinch.matrix);
    const next=pinchView(mapPinch.initial,mapPinch.base,mapPinch.distance,distance,mapPinch.center,point);
    if(next){view=next;applyView();if(mapLabelsVisible()&&['council','legislative'].includes(state.level))scheduleNavigationLabels()}
   }
   return;
  }
  if(gestureConsumed&&!drag)return;
 }
 if(!drag||drag.pointer!==e.pointerId||!drag.matrix)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)>5){moved=gestureConsumed=true;$('tooltip').hidden=true;const p1=new DOMPoint(drag.x,drag.y).matrixTransform(drag.matrix),p2=new DOMPoint(e.clientX,e.clientY).matrixTransform(drag.matrix);view={...drag.v,x:drag.v.x-(p2.x-p1.x),y:drag.v.y-(p2.y-p1.y)};applyView()}
});
function endMapPointer(e){
 if(mapPointers.delete(e.pointerId)){
  if(mapPinch){mapPinch=null;moved=gestureConsumed=true;if(mapPointers.size>=2)beginMapPinch()}
  if(e.type==='pointercancel')moved=gestureConsumed=true;
 }
 if(drag?.pointer===e.pointerId){drag=null;if(e.type==='pointercancel')moved=gestureConsumed=true}
}
window.addEventListener('pointerup',endMapPointer);window.addEventListener('pointercancel',endMapPointer);
$('map').addEventListener('click',e=>{if(gestureConsumed&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}},true);
window.addEventListener('blur',()=>{drag=null;mapPointers.clear();mapPinch=null;moved=gestureConsumed=true});

window.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(e.shiftKey?'redo':'undo')}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();restore('redo')}});
function clearCurrentMapData(){
 const items=currentItems(),deletes=[],queued=new Set(),touchedLocal=new Set();
 const queue=(store,key,token)=>{if(store&&key!==undefined&&key!==null&&Object.hasOwn(store,key)&&!queued.has(token)){queued.add(token);deletes.push([store,key])}};
 if(state.workspaceMode==='prediction'&&state.fillMode==='prediction'){
  if(typeof localPredictionActive==='function'&&localPredictionActive()){
   const targets=items.length?items:(typeof localDistrictItems==='function'?localDistrictItems():[]);
   for(const f of targets){
    const districtId=f.parentDistrictId,townId=f.townId;
    if(!districtId||!townId)continue;
    queue(state.localPredictions?.[districtId],townId,'local:'+districtId+':'+townId);
    touchedLocal.add(districtId);
   }
  }else{
   for(const f of items){
    const district=typeof predictionDistrictFor==='function'?predictionDistrictFor(f):null;
    if(district?.id)queue(state.predictions,district.id,'prediction:'+district.id);
   }
  }
 }else{
  const level=state.level,fills=state.fills?.[level],votes=state.elections?.[level];
  for(const f of items){
   if(f.legislativeTown)queue(state.legislativeTownFills?.[featureElectorate(f)],f.sourceId,'town-fill:'+featureElectorate(f)+':'+f.sourceId);
   else queue(fills,f.id,'fill:'+level+':'+f.id);
   queue(votes,f.id,'vote:'+level+':'+f.id);
  }
 }
 if(!deletes.length)return 0;
 pushHistory();
 for(const [store,key] of deletes)delete store[key];
 for(const id of touchedLocal)if(state.localPredictions[id]&&!Object.keys(state.localPredictions[id]).length)delete state.localPredictions[id];
 pruneUnusedAutoPredictionPalette(state);
 electionResultCache.clear();
 return deletes.length;
}
function currentResetScopeLabel(){
 const office=state.workspaceMode==='prediction'?({mayor:'县市长',council:'议员',township:'乡镇市区长'})[state.predictionOffice]||'2026预测':'自由填色';
 const layer=typeof localPredictionActive==='function'&&localPredictionActive()?'乡镇市区':levelLabel(state.level);
 let identity='';
 if(state.level==='council'){
  const visible=typeof localPredictionActive==='function'&&localPredictionActive()&&state.county?'all':typeof councilVisibleIdentity==='function'?councilVisibleIdentity():'all';
  if(visible!=='all')identity=({regional:'区域选区',plains:'平地少数民族选区',mountain:'山地少数民族选区'})[visible]||'';
 }
 if(state.level==='legislative'&&!(typeof legislativeFourPanelsActive==='function'&&legislativeFourPanelsActive())){
  const visible=activeElectorate();
  if(visible!=='regional')identity=({party:'不分区政党',plains:'平地少数民族选区',mountain:'山地少数民族选区'})[visible]||'';
 }
 return[state.county||'全台',office,layer,identity].filter(Boolean).join(' · ');
}
let resetScope='';
function requestResetConfirmation(scope){
 resetScope=scope;
 const all=scope==='all';
 $('confirmResetTitle').textContent=all?'恢复地图初始状态？':'清空当前界面地图数据？';
 $('confirmResetMessage').textContent=all
  ?'将清除当前方案保存的全部预测、乡镇预测、手动填色、投票记录、自定义政党与党徽、图例调整及地图显示设置，并恢复默认视图。其他方案不受影响。此操作不可撤销。网站内置候选人名单、历史选举结果和地图底图不会被删除。'
  :'将清除「'+currentResetScopeLabel()+'」当前可见范围内的预测记录，或当前图层的填色与投票数据。其他县市、选举类别、选区类型及未显示图层的数据会保留；此操作可通过撤销恢复。';
 $('confirmReset').textContent=all?'确认恢复初始状态':'确认清空当前范围';
 $('resetChoiceDialog').close();
 $('confirmDialog').showModal();
}
$('reset').onclick=()=>{if(window.History2022View?.active())return toast('请先返回岛屿画布再清空方案');$('resetChoiceDialog').showModal()};
$('cancelResetChoice').onclick=()=>$('resetChoiceDialog').close();
$('chooseCurrentReset').onclick=()=>requestResetConfirmation('current');
$('chooseAllReset').onclick=()=>requestResetConfirmation('all');
$('cancelReset').onclick=()=>{$('confirmDialog').close();resetScope=''};
$('confirmReset').onclick=()=>{
 const scope=resetScope;resetScope='';$('confirmDialog').close();
 if(window.History2022View?.active())return toast('请先返回岛屿画布再清空方案');
 if(scope==='all'){
  state=defaults();undo.length=0;redo.length=0;view=null;baseView=null;erase=false;electionResultCache.clear();
  if(typeof customLogo!=='undefined'){customLogo='';$('customPartyLogo').value='';renderCustomLogo();$('customPartyForm').hidden=true;$('customPartyError').textContent=''}
  syncInputs();render();persist();toast('已恢复地图初始状态；内置候选人与历史资料保留');return;
 }
 if(scope!=='current')return;
 const removed=clearCurrentMapData();
 if(!removed){toast('当前界面没有可清空的数据');return}
 erase=false;syncInputs();render();persist();toast('已清空当前界面数据，共移除 '+removed+' 项；可点击撤销恢复')
};
function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.style.display='none';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}
const filename=()=>((state.title||((state.county||'全台')+'地图填色')).replace(/[\\/:*?"<>|]/g,'_').slice(0,80));
$('saveProject').onclick=()=>{download(new Blob([JSON.stringify(projectStateForSave(),null,2)],{type:'application/json'}),filename()+'.json');toast('方案已保存，可在其他设备打开')};$('loadProject').onclick=()=>{if(window.History2022View?.active())return toast('请先返回岛屿画布再打开方案');$('projectFile').click()};$('projectFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>10000000)throw Error('方案文件过大');const next=cleanProject(JSON.parse(await file.text()));if(window.History2022View?.active())throw Error('请先返回岛屿画布再打开方案');if(next.county&&!data.counties.some(f=>f.name===next.county))throw Error('方案中的县市未找到');pushHistory();state=next;erase=false;syncInputs();render();persist();toast('已打开地图方案')}catch(err){toast(err.message||'无法读取方案')}finally{e.target.value=''}};
function exportPredictionWinnerRows(){
 if(typeof History2022View!=='undefined'&&History2022View.active())return History2022View.exportRows();
 if(mayorTownBoundaryOverlay())return[]; // Nationwide overview is navigation, not county winners.
 if(!state.exportSettings.winnerTable||state.fillMode!=='prediction'||typeof predictionDistricts!=='function'||typeof directoryCandidates!=='function')return[];
 const allCandidates=state.exportSettings.candidateScope==='all';
 const rows=[],numeric=predictionUsesVoteDisplay()&&!(typeof localPredictionActive==='function'&&localPredictionActive()&&state.predictionOffice==='mayor'&&state.predictionDisplay==='composition');
 const candidateMode=state.predictionDisplay==='candidateVote',selectedCandidateId=candidateMode?state.localDisplayCandidate:'';
 function add(d,record,district,local=false){
  const candidates=directoryCandidates(d),ids=new Set(local?[record.leaderId].filter(Boolean):record.winners||[]);
  const complete=local?!!record.leaderId:predictionSummary(d).status==='complete';
  if(!numeric&&!complete&&!allCandidates)return;
  let leading=null;if(!candidateMode)try{leading=PredictionCore.voteResult(candidates,record)}catch(e){}
  for(const c of candidates){
   const estimate=record.estimates?.[c.id],selected=ids.has(c.id);
   const hasVotes=estimate?.votes!==null&&estimate?.votes!==undefined&&String(estimate.votes).trim()!=='';
   const hasShare=estimate?.share!==null&&estimate?.share!==undefined&&String(estimate.share).trim()!=='';
   // Specified-candidate exports use the same chosen ID as the map, not every entered estimate.
   if(!allCandidates){
    if(candidateMode){if(c.id!==selectedCandidateId||(!hasVotes&&!hasShare))continue}
    else if(numeric?!estimate&&!selected:!selected)continue;
   }
   const party=predictionParty(c.party);let result=null;
   if(!candidateMode)try{result=PredictionCore.candidateVoteResult(candidates,record,c.id)}catch(e){}
   const status=selected?(local?'手选胜出':'手选当选'):leading?.candidate.id===c.id?(leading.partial?'暂时领先':d.type==='council'?'第一高票':'预测领先'):'已录入';
   rows.push({district,number:c.number||'待补',name:candidateDisplayName(c),gender:c.gender||'待补',party:c.party,color:party.color,logo:logoFor(party),incumbent:c.incumbent===true?'现任':'',elected:selected,allCandidates,
    sortVotes:result?.votes??(hasVotes?Number(estimate.votes):null),
    sortShare:result?.share??(hasShare?Number(estimate.share):null),
    ...(numeric?{estimated:true,specified:candidateMode,hasVotes,hasShare,
     votes:candidateMode?(hasVotes?Number(estimate.votes).toLocaleString('zh-CN'):'—'):result?.votes==null?'—':result.votes.toLocaleString('zh-CN'),
     share:candidateMode?(hasShare?Number(Number(estimate.share).toFixed(2))+'%':'—'):result?.share==null?'—':Number(result.share.toFixed(2))+'%'+(result.partial?'*':''),status}:{}),local});
  }
 }
 if(typeof localPredictionActive==='function'&&localPredictionActive()){
  for(const f of currentItems()){
   const d=directoryDistrictById.get(f.parentDistrictId);if(!d)continue;
   if(exportPanelFilter&&state.level==='council'&&DistrictCore.identity(d)!==exportPanelFilter)continue;
   add(d,localRecord(d,f),[state.county?'':d.county,f.name].filter(Boolean).join(' · '),true);
  }
 }else for(const d of predictionDistricts()){
  if(exportPanelFilter&&state.level==='council'&&DistrictCore.identity(d)!==exportPanelFilter)continue;
  const record=state.predictions[d.id];if(!record&&!allCandidates)continue;
  add(d,record||{winners:[],estimates:{}},state.county?(d.county===d.name?d.county:shortDirectoryName(d)):(d.county===d.name?d.county:d.county+' · '+shortDirectoryName(d)));
 }
 return rows;
}
function exportTextWidth(value){let n=0;for(const c of Array.from(String(value||'')))n+=/[\u0000-\u00ff]/.test(c)?.55:1;return n}
function truncateExportText(value,max){const text=String(value||'');if(exportTextWidth(text)<=max)return text;let out='',width=0;for(const c of Array.from(text)){const step=/[\u0000-\u00ff]/.test(c)?.55:1;if(width+step>max-1)break;out+=c;width+=step}return out+'…'}
function wrapExportText(value,max=82){const lines=[];for(const paragraph of String(value||'').split(/\r?\n/)){if(!paragraph){lines.push('');continue}let line='',width=0;for(const token of paragraph.match(/[A-Za-z0-9]+(?:[’'-][A-Za-z0-9]+)*|[\s\S]/gu)||[]){for(const part of exportTextWidth(token)>max?Array.from(token):[token]){const step=exportTextWidth(part);if(line&&width+step>max){lines.push(line);line='';width=0}line+=part;width+=step}}if(line)lines.push(line)}return lines}
// Notes use the actual map body width, including compact candidate-table layouts.
function exportNoteLayout(value,width){
 const font=13, lineHeight=20;
 // Bound the line by its full-em character count as well as the existing
 // mixed-script wrapper; wide Latin glyphs cannot overrun the right margin.
 const max=Math.max(1,Math.floor((width-82)/font));
 const lines=String(value||'').trim()?String(value).trim().split(/\r?\n/).flatMap(paragraph=>{const wrapped=wrapExportText(paragraph,max);return wrapped.flatMap(line=>{const chars=Array.from(line);return chars.length>max?Array.from({length:Math.ceil(chars.length/max)},(_,i)=>chars.slice(i*max,(i+1)*max).join('')):[line]})}):[];
 return {width,font,lineHeight,lines,height:lines.length?26+lines.length*lineHeight:0};
}
function appendExportNote(root,layout,y){
 const {width,font,lineHeight,lines,height}=layout;if(!lines.length)return 0;
 const note=svgEl('g',{'data-export-note':'true'});root.append(note);
 note.append(svgEl('rect',{x:40,y,width,height,rx:6,fill:'#f5f8f6',stroke:'#dce5df','stroke-width':1}));
 const label=svgEl('text',{x:60,y:y+21,'font-size':12,'font-weight':650,fill:'#355b4a'});label.textContent='说明';note.append(label);
 lines.forEach((line,index)=>{const text=svgEl('text',{x:102,y:y+21+index*lineHeight,'font-size':font,fill:'#425e51'});text.textContent=line;note.append(text)});
 return height;
}
// Pack complete constituencies into independent, balanced vertical columns.
// Long individual constituencies split only when otherwise very unbalanced.
function exportCandidateColumns(entries,columnCount){
 const groups=new Map();
 for(const [index,entry] of entries.entries()){
  const key=String(entry.row?.district||'');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({entry,index});
 }
 function score(row){
  for(const [field,kind] of [['sortVotes',2],['votes',2],['sortShare',1],['share',1]]){
   const raw=String(row?.[field]??'').trim().replace(/[,\s%票]/g,'');
   if(raw&&Number.isFinite(Number(raw)))return{kind,value:Number(raw)};
  }
  return{kind:0,value:0};
 }
 const groupsSorted=[...groups.values()].map(group=>group.sort((a,b)=>{
  const va=score(a.entry.row),vb=score(b.entry.row);
  return vb.kind-va.kind||(va.kind?vb.value-va.value:0)||a.index-b.index;
 }).map(x=>x.entry));
 const count=Math.max(1,Math.floor(columnCount));
 const total=entries.reduce((sum,e)=>sum+e.height,0),target=total/count,units=[];
 for(const section of groupsSorted){
  const height=section.reduce((sum,e)=>sum+e.height,0);
  if(section.length>1&&height>target*1.55){
   let part=[],partHeight=0;
   for(const entry of section){
    if(part.length&&partHeight+entry.height>target*1.12){
     units.push(part);part=[];partHeight=0;
    }
    part.push(entry);partHeight+=entry.height;
   }
   if(part.length)units.push(part);
  }else units.push(section);
 }
 const columnEntries=Array.from({length:count},()=>[]);
 const columnHeights=Array(count).fill(0);
 if(!units.length)return{columnEntries,columnHeights};
 const k=Math.min(count,units.length),n=units.length,prefix=[0];
 for(const group of units)prefix.push(prefix.at(-1)+group.reduce((sum,e)=>sum+e.height,0));
 // Order-preserving minimax partition; prefer equal heights on ties.
 const dp=Array.from({length:k+1},()=>Array(n+1).fill(Infinity));
 const variance=Array.from({length:k+1},()=>Array(n+1).fill(Infinity));
 const cuts=Array.from({length:k+1},()=>Array(n+1).fill(-1));
 dp[0][0]=0;variance[0][0]=0;
 for(let col=1;col<=k;col++)for(let end=col;end<=n;end++){
  for(let start=col-1;start<end;start++){
   const previous=dp[col-1][start];if(!Number.isFinite(previous))continue;
   const height=prefix[end]-prefix[start],tallest=Math.max(previous,height);
   const imbalance=variance[col-1][start]+(height-total/k)**2;
   if(tallest<dp[col][end]-1e-7||
    (Math.abs(tallest-dp[col][end])<=1e-7&&imbalance<variance[col][end])){
    dp[col][end]=tallest;variance[col][end]=imbalance;cuts[col][end]=start;
   }
  }
 }
 let end=n;
 for(let col=k;col>0;col--){
  const start=cuts[col][end];if(start<0)throw Error('候选人表格分栏失败');
  const column=units.slice(start,end).flat();
  columnEntries[col-1]=column;
  columnHeights[col-1]=column.reduce((sum,e)=>sum+e.height,0);
  end=start;
 }
 return{columnEntries,columnHeights};
}
function polishedPredictionTableLayout(rows,targetWidth=null){
 // Compact SVG/PNG table: compute text wraps AFTER the final export width
 // is known. Otherwise names remain split even when expanded columns fit.
 const numeric=rows.some(row=>row.estimated),specified=rows.every(row=>row.specified),showAll=rows.some(row=>row.allCandidates);
 const historical=rows[0]?.historical,listBallot=rows.length>0&&rows.every(r=>r.listBallot===true);
 const metricFields=listBallot?['votes','share','nationalSeats']:historical?['votes','share','status']:numeric?(specified&&!showAll?['votes','share'].filter(k=>rows.some(r=>k==='votes'?r.hasVotes:r.hasShare)):['votes','share','status']):showAll?['status']:[];
 const basis=historical&&rows.every(row=>row.voteBasis===rows[0].voteBasis)?rows[0].voteBasis:'';
 const prefix=basis==='county'?'县市':basis==='district'?'选区':'';
 const metricHeaders={votes:historical?prefix+'得票数':'预测得票数',share:historical?prefix+'得票率':'预测得票率',status:'当选',nationalSeats:'全部地区席次'};
 const extraWidths=metricFields.map(k=>k==='status'?96:99),extraWidth=extraWidths.reduce((n,w)=>n+w,0);
 const columns=rows.length<=90?2:rows.length<=260?4:6,gap=5;
 const font=16.4,lineHeight=20.5,rowHeight=49;
 const tickets=rows.filter(r=>r.presidentialTicket);
 // Keep both names and their connector on ONE SVG text line. Allow for a
 // full 39px incumbent badge and font-metric variation without truncation.
 const ticketWidth=tickets.length?Math.max(208,...tickets.map(r=>
  Math.ceil(exportTextWidth(String(r.name||'').replace(/\s+/g,' ').trim())*font*1.09+(r.incumbent?58:0)+26))):0;
 const districtWidth=109,nameWidth=tickets.length?ticketWidth:174;
 const baseSlotWidth=Math.max(504+extraWidth,districtWidth+nameWidth+182+extraWidth);
 const baseWidth=columns*baseSlotWidth+(columns-1)*gap+36;
 const extraPerSlot=Number.isFinite(Number(targetWidth))&&targetWidth>baseWidth?(targetWidth-baseWidth)/columns:0;
 const slotWidth=baseSlotWidth+extraPerSlot,innerWidth=columns*slotWidth+(columns-1)*gap,width=innerWidth+36;
 const widths=[districtWidth+extraPerSlot*.14,nameWidth+extraPerSlot*.48,
  slotWidth-districtWidth-nameWidth-extraWidth-extraPerSlot*.62,...extraWidths];
 const headingHeight=10,tableHeaderHeight=37,paddingBottom=11;
 const entries=rows.map(row=>{
  const district=wrapExportText(row.district,Math.max(3,(widths[0]-18)/15.1));
  const name=row.presidentialTicket?[String(row.name||'').replace(/\s+/g,' ').trim()]:
   wrapExportText(row.name,Math.max(3,(widths[1]-(row.incumbent?62:22))/font));
  const party=wrapExportText(row.party,Math.max(3,(widths[2]-55)/15));
  const meta=wrapExportText([row.number?'号次 '+row.number:'',row.gender||''].filter(Boolean).join(' · '),(widths[1]-22)/12.3).filter(Boolean);
  const cells=[district,name,party,...metricFields.map((k,i)=>wrapExportText(row[k]||'—',(extraWidths[i]-22)/14))];
  const height=Math.max(rowHeight,Math.max(...cells.map(c=>c.length))*lineHeight+14,
   name.length*lineHeight+meta.length*16+(meta.length?5:0)+8);
  return{row,cells,meta,height};
 });
 const {columnEntries,columnHeights}=exportCandidateColumns(entries,columns);
 const bodyHeight=Math.max(0,...columnHeights);
 return{polished:true,columns,width,innerWidth,slotWidth,gap,widths,font,lineHeight,rowHeight,
  headers:[...(listBallot?['地区','名单号次','政党或联盟']:['选区','姓名','政党']),...metricFields.map(k=>metricHeaders[k])],metricFields,specified,
  columnEntries,columnHeights,bodyHeight,sourceRows:rows,tableHeaderHeight,headingHeight,
  height:headingHeight+tableHeaderHeight+bodyHeight+paddingBottom};
}
function exportPredictionTableLayout(rows){
 // With up to 28 non-numeric winners there is room for a true editorial table:
 // larger names, aligned party logos and a compact incumbent-status chip.
 if(rows.length)return polishedPredictionTableLayout(rows);
 const columns=rows.length<=28?1:rows.length<=90?2:rows.length<=260?3:4,font=columns===1?12.5:11.5,lineHeight=font*1.45,rowHeight=34,gap=20;
 const specified=rows.length>0&&rows.every(row=>row.specified),estimated=rows.some(row=>row.estimated);
 const width=Math.max(1120,columns*(estimated?940:570)+gap*(columns-1)+40),blockWidth=(width-40-gap*(columns-1))/columns,chunk=Math.ceil(rows.length/columns),headers=['选区','号次','姓名','性别','政党','是否现任'];
 const metricFields=estimated?(specified?['votes','share'].filter(field=>rows.some(row=>field==='votes'?row.hasVotes:row.hasShare)):['votes','share','status']):[];
 const metricHeaders={votes:'预测得票数',share:'预测得票率',status:'标记'},metricWidths={votes:100,share:85,status:95};
 headers.push(...metricFields.map(field=>metricHeaders[field]));
 const longest=key=>Math.max(0,...rows.map(row=>exportTextWidth(row?.[key])));
 const fixed=[52,47,65],flexWidth=blockWidth-fixed.reduce((n,v)=>n+v,0)-metricFields.reduce((n,field)=>n+metricWidths[field],0),desired=[Math.max(120,Math.min(215,longest('district')*font+24)),Math.max(110,Math.min(185,longest('name')*font+24)),Math.max(170,Math.min(260,longest('party')*font+52))],sum=desired.reduce((n,v)=>n+v,0);
 const widths=[flexWidth*desired[0]/sum,fixed[0],flexWidth*desired[1]/sum,fixed[1],flexWidth*desired[2]/sum,fixed[2]];widths.push(...metricFields.map(field=>metricWidths[field]));
 const blocks=Array.from({length:columns},(_,column)=>rows.slice(column*chunk,(column+1)*chunk).map(row=>{
  const values=[row?.district,row?.number,row?.name,row?.gender,row?.party,row?.incumbent];for(const field of metricFields)values.push(row?.[field]|| (field==='status'?'手选当选':'—'));
  const cells=values.map((value,i)=>wrapExportText(value,Math.max(1,(widths[i]-(i===4?55:16))/font)));
  const height=Math.max(rowHeight,Math.max(...cells.map(lines=>lines.length))*lineHeight+18);
  return{row,cells,height};
 })),bodyHeight=Math.max(rowHeight,...blocks.map(block=>rowHeight+block.reduce((n,r)=>n+r.height,0))),height=bodyHeight+32;
 return{columns,rowHeight,font,lineHeight,gap,width,blockWidth,widths,chunk,headers,blocks,height,specified};
}
let exportElectedMark='';
function appendExportPolishedWinnerTable(root,rows,y,layout){
 const card=svgEl('g',{'data-export-winner-table':'true','data-export-table-style':layout.columns===2?'two-up':'multi-column'});
 root.append(card);
 const outerX=40,innerX=58,innerWidth=layout.innerWidth;
 card.append(svgEl('rect',{x:outerX,y,width:layout.width,height:layout.height,rx:17,fill:'#fff',
  stroke:'#d9e5dd','stroke-width':1.3}));
 card.append(svgEl('rect',{x:outerX,y:y+11,width:3,height:19,rx:1.5,fill:'#3f8562'}));
 // The year-aware title is already present at the top of the image.
 const headerY=y+layout.headingHeight,headerH=layout.tableHeaderHeight,bodyY=headerY+headerH;
 const slotX=i=>innerX+i*(layout.slotWidth+layout.gap);
 for(let i=0;i<layout.columns;i++){
  const x=slotX(i);
  card.append(svgEl('rect',{x,y:headerY,width:layout.slotWidth,height:headerH,
   rx:7,fill:'#eaf3ed'}));
  let tx=x;
  layout.headers.forEach((name,k)=>{
   const label=svgEl('text',{x:tx+11,y:headerY+headerH/2,'font-size':15.2,'font-weight':650,
    fill:'#375d48','dominant-baseline':'middle','data-export-winner-header':name});
   label.textContent=name;card.append(label);tx+=layout.widths[k];
  });
 }
 // Independent vertical cursors avoid any cross-column row-height padding.
 for(let slotIndex=0;slotIndex<layout.columns;slotIndex++){
  const column=layout.columnEntries[slotIndex]||[];
  const x=slotX(slotIndex);
  let currentY=bodyY,previousDistrict=null;
  for(const [rowIndex,entry] of column.entries()){
   const row=entry.row;
   const group=svgEl('g',{'data-export-winner-row':'true',
    'data-export-row-index':rowIndex,'data-export-column':slotIndex});
   card.append(group);
   if(rowIndex%2===1)group.append(svgEl('rect',{x,y:currentY,
    width:layout.slotWidth,height:entry.height,fill:'#f7faf8'}));
   const mid=currentY+entry.height/2;
   if(previousDistrict!==null&&previousDistrict!==row.district){
    group.append(svgEl('line',{x1:x+7,x2:x+layout.slotWidth-7,
     y1:currentY+2,y2:currentY+2,stroke:'#5f9a74','stroke-width':2.1,
     'data-export-district-divider':'true'}));
    group.append(svgEl('rect',{x:x+3,y:currentY+7,width:3,
     height:Math.min(17,entry.height-11),rx:1.5,fill:'#8abd9a',
     'data-export-district-accent':'true'}));
   }
   previousDistrict=row.district;
   const item=svgEl('g',{'data-export-winner-entry':'true','data-export-slot':slotIndex,
    'data-export-district':row.district,...(row.presidentialTicket?{'data-export-presidential-ticket':'true'}:{})});
   group.append(item);
   const [districtLines,nameLines,partyLines]=entry.cells;
   function linesAt(lines,xPos,size,weight,color,kind,offset=0){
    const text=svgEl('text',{x:xPos,y:mid+offset-(lines.length-1)*layout.lineHeight/2,
     'font-size':size,'font-weight':weight,fill:color,'dominant-baseline':'middle',
     'data-export-field':kind});
    lines.forEach((line,i)=>{
     const span=svgEl('tspan',{x:xPos,dy:i?layout.lineHeight:0});
     span.textContent=line;text.append(span);
    });
    item.append(text);
   }
   const [districtWidth,nameWidth]=layout.widths;
   linesAt(districtLines,x+11,15.1,480,'#536e60','district');
   const nameX=x+districtWidth+10;
   const nameOffset=entry.meta?.length?-(entry.meta.length*16+6)/2:0;
   linesAt(nameLines,nameX,layout.font,650,'#254a39','name',nameOffset);
   (entry.meta||[]).forEach((line,i)=>{const meta=svgEl('text',{x:nameX,y:mid+nameOffset+(nameLines.length-1)*layout.lineHeight/2+21+i*16,'font-size':12.3,fill:'#708377','data-export-field':'candidate-meta'});meta.textContent=line;item.append(meta)});
   if(row.incumbent){
    const lastLine=nameLines.at(-1)||'';
    const lastLineY=mid+nameOffset+(nameLines.length-1)*layout.lineHeight/2;
    // The name column reserves space for this inline badge, even when wrapping.
    const offset=exportTextWidth(lastLine)*layout.font+8;
    const badgeX=nameX+offset;
    item.append(svgEl('rect',{x:badgeX,y:lastLineY-10.5,width:39,height:21,
     rx:10.5,fill:'#e3f3e8','data-export-incumbent':'true'}));
    const badge=svgEl('text',{x:badgeX+19.5,y:lastLineY+.5,'font-size':11.5,
     'font-weight':600,fill:'#2b754b','text-anchor':'middle','dominant-baseline':'middle'});
    badge.textContent='现任';item.append(badge);
   }
   const partyX=x+districtWidth+nameWidth;
   item.append(svgEl('rect',{x:partyX+11,y:mid-12,width:3,height:24,rx:1.5,
    fill:row.color||'#71867a'}));
   if(row.logo)appendCircularPartyLogo(item,row.logo,partyX+22,mid-12,24,
    {'data-export-party-logo':'true'});
   linesAt(partyLines,partyX+52,15,500,'#526b5e','party');
   let metricX=partyX+layout.widths[2];
   (layout.metricFields||[]).forEach((field,i)=>{
    if(field==='status'&&(row.historical||row.allCandidates)){
     if(row.elected&&exportElectedMark){
      const mark=svgEl('image',{href:exportElectedMark,x:metricX+13,y:mid-9,width:18,height:18,'aria-label':'当选','data-export-elected-mark':'true'});
      item.append(mark);
     }
    }else linesAt(entry.cells[i+3],metricX+11,15,450,'#536e60',field);
    metricX+=layout.widths[i+3];
   });
   if(rowIndex!==column.length-1)group.append(svgEl('line',{
    x1:x+9,x2:x+layout.slotWidth-9,y1:currentY+entry.height,y2:currentY+entry.height,
    stroke:'#dfe9e2','stroke-width':.8}));
   currentY+=entry.height;
  }
 }
 // Dividers do not require rows in adjacent columns to line up.
 for(let divider=1;divider<layout.columns;divider++)card.append(svgEl('line',{
  x1:innerX+divider*(layout.slotWidth+layout.gap)-layout.gap/2,
  y1:headerY+7,x2:innerX+divider*(layout.slotWidth+layout.gap)-layout.gap/2,
  y2:bodyY+Math.max(layout.columnHeights[divider-1],layout.columnHeights[divider]),
  stroke:'#d6e4da','stroke-width':1}));
 return layout.height;
}
function appendExportPredictionTable(root,rows,y,layout=exportPredictionTableLayout(rows)){
 if(!rows.length)return 0;
 if(layout.polished)return appendExportPolishedWinnerTable(root,rows,y,layout);
 const card=svgEl('g',{'data-export-winner-table':'true'});root.append(card);card.append(svgEl('rect',{x:40,y,width:layout.width,height:layout.height,rx:14,fill:'#fff',stroke:'#dce5df','stroke-width':1.2}));/* Page title is already rendered by exportSvg(). */
 const bodyY=y+16,{widths}=layout;for(let column=0;column<layout.columns;column++){const block=layout.blocks[column];if(!block.length)continue;const x=60+column*(layout.blockWidth+layout.gap),xs=[x],blockHeight=layout.rowHeight+block.reduce((n,r)=>n+r.height,0);for(const w of widths)xs.push(xs.at(-1)+w);card.append(svgEl('rect',{x,y:bodyY,width:layout.blockWidth,height:blockHeight,rx:7,fill:'#fff',stroke:'#dfe8e1','stroke-width':1}));card.append(svgEl('path',{d:`M${x},${bodyY+7}Q${x},${bodyY} ${x+7},${bodyY}H${x+layout.blockWidth-7}Q${x+layout.blockWidth},${bodyY} ${x+layout.blockWidth},${bodyY+7}V${bodyY+layout.rowHeight}H${x}Z`,fill:'#edf5f0'}));
  layout.headers.forEach((label,i)=>{const text=svgEl('text',{x:xs[i]+widths[i]/2,y:bodyY+layout.rowHeight/2+layout.font*.35,'font-size':layout.font,'font-weight':600,fill:'#466253','text-anchor':'middle'});text.textContent=label;card.append(text)});
  let rowY=bodyY+layout.rowHeight;for(const [index,{row,cells,height}]of block.entries()){const group=svgEl('g',{'data-export-winner-row':'true'});card.append(group);if(index%2)group.append(svgEl('rect',{x:x+.5,y:rowY,width:layout.blockWidth-1,height,fill:'#f8fbf9'}));group.append(svgEl('line',{x1:x,y1:rowY,x2:x+layout.blockWidth,y2:rowY,stroke:'#e7eee9','stroke-width':.7}));
   cells.forEach((lines,i)=>{const tx=xs[i]+widths[i]/2+(i===4?12:0),text=svgEl('text',{x:tx,y:rowY+height/2-(lines.length-1)*layout.lineHeight/2+layout.font*.35,'font-size':layout.font,fill:i===2?'#294a3a':'#536d5f','font-weight':i===2?600:400,'text-anchor':'middle'});for(const [lineIndex,line]of lines.entries()){const span=svgEl('tspan',{x:tx,dy:lineIndex?layout.lineHeight:0});span.textContent=line;text.append(span)}group.append(text)});
   group.append(svgEl('rect',{x:xs[4]+9,y:rowY+height/2-7,width:3,height:14,rx:1.5,fill:row.color}));if(row.logo)appendCircularPartyLogo(group,row.logo,xs[4]+15,rowY+height/2-8,16,{'data-export-party-logo':'true'});rowY+=height
  }
  for(let i=1;i<widths.length;i++)card.append(svgEl('line',{x1:xs[i],y1:bodyY,x2:xs[i],y2:bodyY+blockHeight,stroke:'#e7eee9','stroke-width':.7}))
 }
 return layout.height
}

// Extend the candidate table to the export's actual right margin, including
// space previously left unused below the detached index/legend sidebar.
// Keep every information column; distribute extra width across text fields.
function expandExportWinnerLayout(layout,targetWidth){
 if(!layout||targetWidth<=layout.width)return layout;
 if(layout.polished){
  // Re-wrap at the ACTUAL printable width and recalculate the physical
  // row heights. This also prevents invisible space below the last row.
  return polishedPredictionTableLayout(layout.sourceRows,targetWidth);
 }
 const added=targetWidth-layout.width,perSlot=added/layout.columns;
 const widths=[...layout.widths];
 const flex=[0,2,4].filter(index=>index<widths.length);
 for(const index of flex)widths[index]+=perSlot/flex.length;
 return{...layout,width:targetWidth,blockWidth:layout.blockWidth+perSlot,widths};
}

function numberTableExportMetrics(entries,columns=1){
 const rows=mapNumberSorted(entries),cols=Math.max(1,Math.min(4,Math.round(columns))),perColumn=Math.ceil(rows.length/cols);
 const cellWidth=264,headerHeight=70,nameCounts=mapNumberNameCounts(rows);
 const nameLines=rows.map(row=>wrapExportText(mapNumberDisplayName(row,rows,nameCounts),(cellWidth-65)/16));
 const rowHeight=Math.max(34,...nameLines.map(lines=>lines.length*19+12));
 return{width:cols*cellWidth+22,height:headerHeight+perColumn*rowHeight+12,columns:cols,perColumn,cellWidth,rowHeight,headerHeight,nameLines};
}
function appendNumberTableExport(root,entries,x,y,columns=1){
 const rows=mapNumberSorted(entries);if(!rows.length)return 0;
 const m=numberTableExportMetrics(rows,columns);
 const panel=svgEl('g',{'data-map-number-key':'true','data-export-layout':'separate-sidebar'});
 panel.append(svgEl('rect',{x,y,width:m.width,height:m.height,rx:14,fill:'#fff',stroke:'#dce5df','stroke-width':1.15}));
 panel.append(svgEl('rect',{x:x+1,y:y+1,width:m.width-2,height:4,rx:2,fill:'#2a805d'}));
 const heading=svgEl('text',{x:x+16,y:y+32,'font-size':22,'font-weight':700,fill:'#254b3b'});
 heading.textContent='行政区索引';panel.append(heading);
 panel.append(svgEl('line',{x1:x+14,y1:y+50,x2:x+m.width-14,y2:y+50,stroke:'#e2ece4','stroke-width':1}));
 for(let i=0;i<rows.length;i++){
  const row=rows[i],col=Math.floor(i/m.perColumn),index=i%m.perColumn;
  const bx=x+11+col*m.cellWidth,by=y+m.headerHeight+index*m.rowHeight;
  panel.append(svgEl('rect',{x:bx,y:by-3,width:m.cellWidth-8,height:m.rowHeight-2,rx:5,fill:index%2?'#f6f9f6':'#eff5ef'}));
  panel.append(svgEl('rect',{x:bx+6,y:by+1,width:36,height:m.rowHeight-9,rx:5,fill:'#dfeee2'}));
  const num=svgEl('text',{x:bx+24,y:by+(m.rowHeight-5)/2+4,'text-anchor':'middle','font-size':16,'font-weight':700,fill:'#2b664e'});
  num.textContent=row.number;panel.append(num);
  const lines=m.nameLines[i],baseline=by+(m.rowHeight-5-(lines.length-1)*19)/2+4;
  const value=svgEl('text',{x:bx+51,y:baseline,'font-size':16,'font-weight':550,fill:'#365344'});
  lines.forEach((line,j)=>{const part=svgEl('tspan',{x:bx+51,dy:j?19:0});part.textContent=line;value.append(part)});panel.append(value);
 }
 root.append(panel);return m.height;
}

// Every administrative area or electoral district must be identified somewhere
// in the FINAL exported figure, even when its polygon cannot hold a legible label.
function exportLabelCoverage(items,map,detailLabelled=new Set()){
 if(typeof freeNationwideDistrictMap==='function'&&freeNationwideDistrictMap())return[];
 // National council maps intentionally use county names instead of district numbers.
 if(state.level==='council'&&!state.county&&map.querySelector?.('[data-county-name-overview]'))return[];
 const labelled=new Set();
 for(const el of map.querySelectorAll('[data-label]')){
  if(el.hasAttribute('data-number-key'))continue; // mapped admin number belongs to the paired number key
  labelled.add(String(el.getAttribute('data-label')));
 }
 const keyed=new Set(exportNumberRows.map(row=>row.id));
 const rows=[],seen=new Set();
 for(const f of items){
  const id=String(f.id),token=[id,featureElectorate(f)].join('/');
  if(seen.has(token))continue;seen.add(token);
  if(labelled.has(id)||detailLabelled.has(id)||keyed.has(id))continue;
  const scope=[f.county,f.town].filter(Boolean).join(' · ');
  const district=['council','legislative'].includes(state.level)&&!f.parentDistrictId&&!f.legislativeTown;
  const number=districtMapNumber(f);
  const originalName=String(f.name||'').trim(),plainDistrict=originalName.match(/^(?:第\s*)?(\d+)\s*(?:选|選)(?:举|舉)?(?:区|區)$/);
  const sameAsNumber=!!(number&&plainDistrict&&Number(plainDistrict[1])===Number(number));
  const value=district?(number?'第'+number+'选区'+(originalName&&!sameAsNumber?' · '+originalName:''):originalName):originalName;
  rows.push({id,scope,value:value||f.name||id});
 }
 return rows.sort((a,b)=>a.scope.localeCompare(b.scope,'zh')||a.value.localeCompare(b.value,'zh'));
}
// Export-only detail maps restore geographic context in dense areas.
 // Never draw a label unless its text has passed the same overlap test as the main map.
function appendExportDetailInsets(root,features,targetIds,y,width){
 const wanted=new Set(targetIds.map(String));
 const candidates=features.filter(f=>wanted.has(String(f.id))&&Array.isArray(f.box)&&f.d);
 candidates.sort((a,b)=>String(a.county).localeCompare(String(b.county),'zh')||
  ((a.center?.[1]??(a.box[1]+a.box[3])/2)-(b.center?.[1]??(b.box[1]+b.box[3])/2))||
  ((a.center?.[0]??(a.box[0]+a.box[2])/2)-(b.center?.[0]??(b.box[0]+b.box[2])/2)));
 const chosen=candidates.slice(0,48),groups=[];
 for(const f of chosen){
  const last=groups.at(-1);
  if(last&&last.length<5&&last[0].county===f.county)last.push(f);
  else groups.push([f]);
 }
 if(!groups.length)return{height:0,labelled:new Set()};
 const cols=width>=850?2:1,gap=18,cellWidth=(width-gap*(cols-1))/cols,cellHeight=355;
 const rows=Math.ceil(groups.length/cols),labelled=new Set(),mapGroup=svgEl('g',{'data-export-detail-maps':'true'});
 groups.forEach((items,index)=>{
  const x=40+(index%cols)*(cellWidth+gap),top=y+Math.floor(index/cols)*(cellHeight+gap),
   panel=svgEl('g',{'data-export-detail-map':items[0].county||'区域'});
  panel.append(svgEl('rect',{x,y:top,width:cellWidth,height:cellHeight,rx:13,fill:'#fcfefc',stroke:'#d7e3d8','stroke-width':1.2}));
  const title=svgEl('text',{x:x+16,y:top+30,'font-size':16,'font-weight':650,fill:'#294a3a'});
  title.textContent=(items[0].county||'区域')+' · 局部放大 '+(index+1);panel.append(title);
  const b=bounds(items),left=x+24,right=x+cellWidth-24,upper=top+54,lower=top+cellHeight-20;
  const scale=Math.min((right-left)/Math.max(.0001,b[2]-b[0]),(lower-upper)/Math.max(.0001,b[3]-b[1]));
  const t={scale,tx:(left+right)/2-(b[0]+b[2])/2*scale,
   ty:(upper+lower)/2-(b[1]+b[3])/2*scale,area:{left,right,top:upper,bottom:lower}};
  const land=svgEl('g',{transform:transformOf(t)});
  for(const f of items)land.append(svgEl('path',{d:f.d,fill:fillColor(f),
   stroke:'#486b58','stroke-width':1.3,'vector-effect':'non-scaling-stroke','fill-rule':'evenodd'}));
  panel.append(land);
  const used=[];
  for(const f of [...items].sort((a,b)=>(b.box[2]-b.box[0])*(b.box[3]-b.box[1])-(a.box[2]-a.box[0])*(a.box[3]-a.box[1]))){
   const text=mapFeatureLabel(f);
   if(!text)continue;
   const pos=mapAdaptiveLabel(f,t,text,16,used,t.area,null);
   if(!pos)continue;
   const label=svgEl('text',{x:pos.x,y:pos.y,'text-anchor':'middle',
    'dominant-baseline':'middle','font-size':pos.font,'font-weight':600,
    fill:'#284538',stroke:'#fff','stroke-width':3,'paint-order':'stroke',
    'data-export-detail-label':String(f.id)});
   label.textContent=text;panel.append(label);used.push(pos.rect);labelled.add(String(f.id));
  }
  mapGroup.append(panel);
 });
 root.append(mapGroup);
 return{height:rows*cellHeight+(rows-1)*gap,labelled};
}

function exportLabelCoverageLayout(rows,width){
 const columns=Math.max(1,Math.min(3,Math.floor((width-40)/300))),
  gap=14,margin=20,blockWidth=(width-margin*2-gap*(columns-1))/columns;
 const chunks=Array.from({length:columns},(_,i)=>rows.slice(i*Math.ceil(rows.length/columns),(i+1)*Math.ceil(rows.length/columns)));
 const maxChars=Math.max(6,(blockWidth-35)/13);
 const prepared=chunks.map(chunk=>chunk.map(row=>{
  const text=[row.scope,row.value].filter(Boolean).join(' · ');
  const lines=wrapExportText(text,maxChars);
  return{lines,height:Math.max(30,12+lines.length*17)};
 }));
 const height=52+Math.max(0,...prepared.map(chunk=>chunk.reduce((sum,row)=>sum+row.height,0)))+18;
 return{columns,gap,margin,blockWidth,prepared,height};
}
function appendExportLabelCoverage(root,rows,x,y,width){
 if(!rows.length)return 0;
 const m=exportLabelCoverageLayout(rows,width),g=svgEl('g',{'data-export-label-coverage':'true'});
 g.append(svgEl('rect',{x,y,width,height:m.height,rx:12,fill:'#fff',stroke:'#dbe6dc','stroke-width':1.1}));
 const h=svgEl('text',{x:x+20,y:y+30,'font-size':18,'font-weight':700,fill:'#294a3a'});
 h.textContent='密集区域完整标注';g.append(h);
 m.prepared.forEach((chunk,i)=>{
  const colX=x+m.margin+i*(m.blockWidth+m.gap);
  let rowY=y+49;
  chunk.forEach((record,j)=>{
   if(j%2===0)g.append(svgEl('rect',{x:colX,y:rowY,width:m.blockWidth,height:record.height,rx:3,fill:'#f6f9f6'}));
   const tx=svgEl('text',{x:colX+8,y:rowY+18,'font-size':12.4,fill:'#335748'});
   record.lines.forEach((line,k)=>{
    const span=svgEl('tspan',{x:colX+8,dy:k?17:0});span.textContent=line;tx.append(span);
   });
   g.append(tx);rowY+=record.height;
  });
 });
 root.append(g);return m.height;
}

function exportSvg(){
 const spec=sceneSpec(),winnerRows=exportPredictionWinnerRows(),tableLayout=winnerRows.length?exportPredictionTableLayout(winnerRows):null;
 const coreWidth=tableLayout?tableLayout.width+80:1200,contentWidth=coreWidth-80;
 // Historical exports lay out the legend beside the fitted map, rather than
 // exporting the empty on-screen footer that was reserved for the legend.
 const compactHistory=typeof History2022View!=='undefined'&&History2022View.active()&&!!$('legend')?.querySelector('rect');
 const mapSceneHeight=compactHistory?Math.min(spec.height,spec.height-furnitureFooterHeight()+64):spec.height;
 const contentHeight=Math.round(contentWidth*mapSceneHeight/spec.width);
 const titleText=exportMapTitle(),titleParts=compactHistory?titleText.split(' · '):[titleText];
 const titleLines=wrapExportText(titleParts[0],(contentWidth-40)/(compactHistory?30:26)),subtitleLines=titleParts.length>1?wrapExportText(titleParts.slice(1).join(' · '),(contentWidth-40)/17):[];
 const titleExtra=Math.max(0,titleLines.length-1)*36+subtitleLines.length*24;
 const noteLayout=exportNoteLayout(state.exportSettings.note,contentWidth);
 const mapY=(noteLayout.height?88+noteLayout.height:78)+titleExtra;
 const root=svgEl('svg',{xmlns:NS,width:coreWidth,height:1,viewBox:'0 0 '+coreWidth+' 1'});
 root.append(svgEl('rect',{width:coreWidth,height:1,fill:'#fff'}));
 const style=svgEl('style');style.textContent='path{stroke-linejoin:round}text{font-family:"Microsoft YaHei","PingFang SC",Arial,sans-serif}';root.append(style);
 const title=svgEl('text',{x:60,y:54,fill:'#294a3a','font-size':compactHistory?30:26,'font-weight':compactHistory?650:500});
 title.setAttribute('data-export-title','true');title.setAttribute('aria-label',titleText);titleLines.forEach((line,i)=>{const span=svgEl('tspan',{x:60,dy:i?36:0});span.textContent=line;title.append(span)});root.append(title);
 if(subtitleLines.length){const sub=svgEl('text',{x:60,y:54+(titleLines.length-1)*36+24,fill:'#62796d','font-size':17,'font-weight':500,'data-export-subtitle':'true'});subtitleLines.forEach((line,i)=>{const span=svgEl('tspan',{x:60,dy:i?24:0});span.textContent=line;sub.append(span)});root.append(sub)}
 const divider=compactHistory?svgEl('line',{x1:40,x2:coreWidth-40,y1:mapY-10,y2:mapY-10,stroke:'#dce5df','stroke-width':1,'data-export-heading-rule':'true'}):null;if(divider)root.append(divider);
 if(noteLayout.height)appendExportNote(root,noteLayout,72+titleExtra);
 const map=svgEl('svg',{x:40,y:mapY,width:contentWidth,height:contentHeight,viewBox:'0 0 '+spec.width+' '+mapSceneHeight,preserveAspectRatio:'xMidYMid meet'});
 exportNumberRows=[];exportLabelExpected=[];
 try{
  for(const id of ['seatTiePatterns','predictionPatterns','insetFrames','canvasCoasts','regions','townBorders','districtBorders','borders','labels','mapFurniture','legend']){
   if(id==='labels'&&!mapLabelsVisible()&&!historicalLegislativeMultiBadges())continue;if(!$(id))continue;
   const g=$(id).cloneNode(true);g.removeAttribute('id');for(const node of g.querySelectorAll('[data-map-link],[data-party-keys],[data-party-link],.map-linked-highlight,.party-linked-highlight')){node.removeAttribute('data-map-link');node.removeAttribute('data-party-keys');if(node.hasAttribute('data-party-link')){node.removeAttribute('data-party-link');node.removeAttribute('tabindex')}node.classList.remove('map-linked-highlight','party-linked-highlight')}if(id==='legend')g.setAttribute('data-export-map-legend','true');
   if(id==='labels'&&identityPanelsActive())drawIdentityPanelLabels(g,false,true,13/(contentWidth/spec.width));
   else if(id==='labels'&&freeNationwideDistrictMap()){g.replaceChildren();if(state.labels)drawFreeNationwideDistrictLabels(g,13/(contentWidth/spec.width))}
    else if(id==='labels'&&(historicalLegislativeNationalRegional()||historicalLegislativeMultiBadges()))drawHistoricalLegislativeRegionalLabels(g,false,13/(contentWidth/spec.width));
   else if(id==='labels'&&state.level!=='villages')drawLabels(g,currentItems(),geometryLayout(currentItems(),true),13/(contentWidth/spec.width),false);
   else if(id==='labels'&&state.level==='villages')drawVillageLabels(g,currentItems(),geometryLayout(currentItems(),true),fittedView(),false,13/(contentWidth/spec.width));
   else if(id==='mapFurniture'){const t=identityPanelsActive()?identityPanelLayouts()[0]?.t:geometryLayout(currentItems(),state.labels);if(t)drawMapFurniture(g,t,spec,contentWidth/spec.width)}
   map.append(g);
  }
  const keyRows=mapAdminIndexAllowed()?mapNumberSorted(exportNumberRows):[];
  root.append(map);
  let appendixHeight=0,sidebarHeight=0,sidebarWidth=0;
  if(keyRows.length){
   const factor=contentWidth/spec.width;
   const legend=map.querySelector('[data-export-map-legend]');
   const historyBox=legend?.dataset.historyBox?.split(',').map(Number);
   const box=historyBox?.length===4&&historyBox.every(Number.isFinite)?
    {x:historyBox[0],y:historyBox[1],width:historyBox[2],height:historyBox[3]}:legendBox(spec);
   const legendScale=factor*1.06;
   // Align the bottom of the exported legend with the visible scale-bar
   // segments, not the padded white background around the scale bar.
   const scaleBars=[...map.querySelectorAll('[data-decoration="scale-bar"] > rect')].slice(1);
   const scaleBottom=scaleBars.length?
    mapY+Math.max(...scaleBars.map(rect=>Number(rect.getAttribute('y'))+Number(rect.getAttribute('height'))))*factor:
    mapY+(spec.height-furnitureFooterHeight()-2)*factor;
   const legendHeight=legend&&state.legend.show?box.height*legendScale:0;
   const sideGap=18,topLimit=mapY+12;
   const targetLegendTop=scaleBottom-legendHeight;
   // Allow a denser, multi-column index if necessary to clear the header.
   let keyColumns=Math.min(4,Math.max(1,Math.ceil(keyRows.length/34)));
   let keyMetrics=numberTableExportMetrics(keyRows,keyColumns);
   while(keyColumns<4&&targetLegendTop-keyMetrics.height-sideGap<topLimit){
    keyColumns++;
    keyMetrics=numberTableExportMetrics(keyRows,keyColumns);
   }
   const sidebarContentWidth=Math.max(keyMetrics.width,state.legend.show?box.width*legendScale:0);
   // Keep the index entirely outside the fitted map; it must never cover geography.
   const lx=40+contentWidth+18;
   // Exceptional very long lists keep all rows without overlapping title.
   const legendTop=Math.max(targetLegendTop,topLimit+keyMetrics.height+sideGap);
   const ly=legendTop-keyMetrics.height-sideGap;
   const keyHeight=appendNumberTableExport(root,keyRows,lx,ly,keyColumns);
   sidebarWidth=Math.max(0,Math.ceil(lx+sidebarContentWidth+40-coreWidth));
   sidebarHeight=ly+keyHeight+sideGap;
   if(legend&&state.legend.show){
    legend.remove();
    const wrapper=svgEl('g',{transform:`translate(${lx-box.x*legendScale},${legendTop-box.y*legendScale}) scale(${legendScale})`,'data-export-legend-below-key':'true'});
    wrapper.append(legend);root.append(wrapper);
    sidebarHeight=legendTop+legendHeight+24;
   }else sidebarHeight=ly+keyHeight+24;
  }else if(compactHistory){
   const legend=map.querySelector('[data-export-map-legend]'),values=legend?.dataset.historyBox?.split(',').map(Number);
   const box=values?.length===4&&values.every(Number.isFinite)?{x:values[0],y:values[1],width:values[2],height:values[3]}:legendBox(spec);
   if(legend&&state.legend.show&&box.width>0&&box.height>0){
    const factor=contentWidth/spec.width,desiredWidth=Math.max(285,Math.min(Math.max(365,contentWidth*.28),box.width*factor*1.25));
    // Scale the complete legend as a single vector block. If a particularly
    // long candidate list cannot fit, expand the page rather than clip a row.
    const legendScale=Math.min(desiredWidth/box.width,Math.max(factor,(contentHeight-16)/box.height));
    // Keep the legend at the lower-right of the map section, outside the geography.
    // Exceptionally tall legends start below the heading and extend the page.
    const lx=40+contentWidth+24,legendTop=Math.max(mapY+8,mapY+contentHeight-box.height*legendScale);
    legend.remove();const wrapper=svgEl('g',{transform:'translate('+(lx-box.x*legendScale)+','+(legendTop-box.y*legendScale)+') scale('+legendScale+')','data-export-legend-side':'true'});wrapper.append(legend);root.append(wrapper);
    sidebarWidth=Math.max(0,Math.ceil(lx+box.width*legendScale+40-coreWidth));sidebarHeight=legendTop+box.height*legendScale+24;
   }
  }
  const originalItems=exportLabelExpected.length?exportLabelExpected:currentItems();
  const detailY=mapY+contentHeight+(appendixHeight?appendixHeight+24:14);
  const details={height:0,labelled:new Set()};
  const coverageRows=mapAdminIndexAllowed()?exportLabelCoverage(originalItems,map,details.labelled):[];
  const coverageY=Math.max(detailY+(details.height?details.height+22:0),sidebarHeight);
  const coverageHeight=appendExportLabelCoverage(root,coverageRows,40,coverageY,contentWidth);
  const tableY=Math.max(mapY+contentHeight+40,coverageY+coverageHeight+30,sidebarHeight+16);
  const actualWidth=coreWidth+sidebarWidth;
  const winnerLayout=tableLayout?expandExportWinnerLayout(tableLayout,actualWidth-80):null;
  if(winnerRows.length)appendExportPredictionTable(root,winnerRows,tableY,winnerLayout);
  let height=compactHistory?Math.ceil(Math.max(sidebarHeight,mapY+contentHeight+28,coverageHeight?coverageY+coverageHeight+24:0,winnerRows.length?tableY+winnerLayout.height+24:0)):Math.max(sidebarHeight,mapY+contentHeight+72,coverageY+coverageHeight+32,winnerRows.length?tableY+winnerLayout.height+24:0);
  if(divider)divider.setAttribute('x2',actualWidth-40);
  root.setAttribute('width',actualWidth);root.setAttribute('height',height);root.setAttribute('viewBox','0 0 '+actualWidth+' '+height);
  root.firstChild?.setAttribute('width',actualWidth);root.firstChild?.setAttribute('height',height);
  return new XMLSerializer().serializeToString(root);
 }finally{exportNumberRows=null;exportLabelExpected=null}
}

function preparedExportSvg(){if(globalThis.HistoryByElection?.active())return globalThis.HistoryByElection.exportSource();const oldFilter=exportPanelFilter,oldLegend=state.legend.show,oldCouncilView=state.councilViewScope,oldLabels=state.labels,oldView=view&&{...view},oldBase=baseView&&{...baseView},oldScope=renderedMapScope;state.councilViewScope='all';exportPanelFilter=effectiveCouncilExportScope();if(exportPanelFilter==='all')exportPanelFilter='';state.legend.show=true;state.labels=true;const oldLegendExport=window.IslandLegendExporting;window.IslandLegendExporting=true;try{view=null;baseView=null;render();return exportSvg()}finally{window.IslandLegendExporting=oldLegendExport;exportPanelFilter=oldFilter;state.legend.show=oldLegend;state.councilViewScope=oldCouncilView;state.labels=oldLabels;view=oldView;baseView=oldBase;renderedMapScope=oldScope;render()}}
// Comparison frames share the real atlas renderer but never modify saved plans.
if(comparisonEmbedded){
 const panel=$('historyControls');
 for(const label of [...panel.querySelectorAll(':scope > label[for]')]){
  const input=$(label.htmlFor);if(input?.parentElement!==panel)continue;
  const wrap=document.createElement('div');wrap.className='comparison-embed-field';panel.insertBefore(wrap,label);wrap.append(label,input);
 }
 const settings=document.createElement('details'),settingsTitle=document.createElement('summary');
 settings.className='comparison-embed-settings';settingsTitle.textContent='调整选举与范围';panel.before(settings);settings.append(settingsTitle,panel);
 window.IslandComparisonCard={
  height:()=>{const el=document.querySelector('.workspace');return Math.max(480,Math.ceil(el.getBoundingClientRect().bottom+window.scrollY+12))},
  snapshot:()=>{
   const v=window.History2022View,r=v?.routeSelection?.();
   if(!r||!v.active()||!v.routeReady(r)||$('historyOffice').value!==r.office||Number($('historyYear').value)!==r.year||!$('historyLoadStatus').hidden)return null;
   const early=window.HistoryEarlyWorkspace?.active(),village=v.villageActive();
   const special=village?window.HistoryVillages.comparisonData():early&&document.querySelector('#earlyHistoryMap path')?{rows:window.HistoryEarlyWorkspace.comparisonRows(),warning:'早期档案仅统计已收录记录，缺项不计为零。'}:null;
   if((early||village)?!special:!$('regions').querySelector('path[data-region]'))return null;
   const requested=window.SiteRouting?.parse(location.hash);if(requested?.mode==='history'&&!v.routeReady(requested))return null;
   const text=id=>{const e=$(id);return e?.selectedOptions?.[0]?.textContent||''};
   const scope=[r.county||'全部地区（含金门、马祖）',r.focus?text('historyFocus'):'',r.townFocus?text('historyTownFocus'):''].filter(Boolean).join(' · ');
   return {route:r,title:(early?window.HistoryElectionCatalog.label(r.office,r.year):v.yearLabel())+'年 '+({president:'台湾地区领导人',legislative:'立法机构民代',governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”',mayor:'县市长',council:'县市议员',township:'乡镇市区长'}[r.office])+(r.electorate? ' · '+text('historyElectorate'):'' )+(v.publicationLabel()?' · '+v.publicationLabel():''),scope,level:text('historyScale'),focus:text('historyFocus'),town:text('historyTownFocus'),metric:text('historyMetric'),boundary:$('historyBoundaryNote')?.hidden?'':$('historyBoundaryNote')?.textContent||'',warning:'',rows:special?.rows||v.comparisonRows(),...special};
  },
  exportMap:async()=>{
   await ensureExportMapReady();if(!window.IslandComparisonCard.snapshot())throw Error('地图仍在载入');
   const old=state.exportSettings.winnerTable;state.exportSettings.winnerTable=false;try{return preparedExportSvg()}finally{state.exportSettings.winnerTable=old}
  }
 };
}
function exportElectionType(){
 if(typeof History2022View!=='undefined'&&History2022View.active())return History2022View.yearLabel()+' '+({mayor:'县市长',council:'县市议员',township:'乡镇市区长',president:'台湾地区领导人',legislative:'立法机构民代',governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”'}[History2022View.office()]);
 if(state.workspaceMode==='prediction')return '2026 '+directoryOfficeName[state.predictionOffice];
 return {counties:'县市地图',towns:'乡镇市区地图',council:'议员选区',legislative:'立法机构区域民代',villages:'村里地图'}[state.level]||'行政区地图';
}
function exportMapTitle(){const type=exportElectionType();if(typeof History2022View!=='undefined'&&History2022View.active())return type+'选举结果 · '+(state.county||'全台')+' · '+History2022View.metricLabel()+(History2022View.publicationLabel?.()?' · '+History2022View.publicationLabel():'');const custom=String(state.title||'').trim();if(custom)return custom.includes(type)?custom:type+' · '+custom;return type+' · '+(state.county||'全台')+(state.workspaceMode==='prediction'?'预测地图':'地图')}
function exportFilename(){if(globalThis.HistoryByElection?.active())return HistoryExport.filename(globalThis.HistoryByElection.exportTitle());const scope=effectiveCouncilExportScope(),suffix=scope!=='all'?'_'+electorateName(scope):'';if(typeof History2022View!=='undefined'&&History2022View.active()&&window.HistoryWorkspace)return HistoryWorkspace.exportStem({...HistoryWorkspace.selection(),publicationStatus:History2022View.snapshot?.()?.publicationStatus})+suffix;return exportMapTitle().replace(/[\\/:*?"<>|]/g,'_').slice(0,120)+suffix}
$('exportWinnerTable').onchange=()=>{state.exportSettings.winnerTable=$('exportWinnerTable').checked;$('exportCandidateScope').disabled=!state.exportSettings.winnerTable;persist()};$('exportCandidateScope').onchange=()=>{state.exportSettings.candidateScope=$('exportCandidateScope').value==='all'?'all':'winners';persist()};$('exportNote').oninput=()=>{state.exportSettings.note=simplify($('exportNote').value).trim().slice(0,500);persist()};$('councilExportScope').onchange=()=>{state.exportSettings.councilScope=$('councilExportScope').value;persist()};$('exportSvg').onclick=async()=>{const button=$('exportSvg');if(button.disabled)return;button.disabled=true;try{await ensureExportMapReady();download(new Blob([preparedExportSvg()],{type:'image/svg+xml;charset=utf-8'}),exportFilename()+'.svg');toast('SVG 矢量图已导出，包含比例尺、指北针和对应图例')}catch(e){toast(e.message||'SVG 导出失败')}finally{button.disabled=false}};$('exportPng').onclick=async()=>{const b=$('exportPng');if(b.disabled)return;b.disabled=true;const old=b.textContent;b.textContent='正在导出…';let url,img,c;try{await ensureExportMapReady();const source=preparedExportSvg(),name=exportFilename()+'.png',doc=new DOMParser().parseFromString(source,'image/svg+xml'),height=Number(doc.documentElement.getAttribute('height')),width=Number(doc.documentElement.getAttribute('width'));if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('图片尺寸无效');const scale=Math.min(3,Math.floor(16000/Math.max(width,height)),Math.floor(Math.sqrt(55000000/(width*height))));if(scale<1)throw Error('图片过大，请选择“仅显示当选人”，或改用 SVG 矢量图完整导出');url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}));img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('SVG 图像读取失败，请改用 SVG 导出'));img.src=url});c=document.createElement('canvas');c.width=width*scale;c.height=height*scale;const ctx=c.getContext('2d');if(!ctx)throw Error('设备无法创建图片画布，请改用 SVG');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,c.width,c.height);const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));if(!blob)throw Error('图片生成失败，请改用 SVG');download(blob,name);toast(scale===3?'已导出 3 倍清晰度 PNG 图片':'大图已自动调整为 '+scale+' 倍清晰度 PNG')}catch(e){toast(e.message||'导出失败，请尝试导出 SVG 矢量图')}finally{if(c){c.width=0;c.height=0}if(img){img.onload=null;img.onerror=null;img.removeAttribute('src')}if(url)URL.revokeObjectURL(url);b.disabled=false;b.textContent=old}};
// Retry large static map downloads without losing locally saved election projects.
// The retry URL bypasses stale/corrupt intermediary caches while remaining same-origin.
async function fetchMapJson(url,label,attempts=3){
 let lastError;
 for(let attempt=0;attempt<attempts;attempt++){
  try{
   const requestUrl=attempt?url+(url.includes('?')?'&':'?')+'retry='+Date.now()+'-'+attempt:url;
   const response=await fetch(requestUrl,{cache:attempt?'reload':'default'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const result=await response.json();
   if(!result||typeof result!=='object')throw Error('地图文件内容无效');
   return result;
  }catch(error){
   lastError=error;
   console.warn(label+'载入尝试 '+(attempt+1)+'/'+attempts+' 失败',error);
   if(attempt+1<attempts)await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
  }
 }
 throw Error(label+'载入失败（已重试'+attempts+'次）：'+(lastError?.message||'网络连接异常'));
}
// Load only the map layers the current user actually opens.
const detailRequests=Object.create(null),mapLoadState=Object.create(null);
function syncMapLayerStatus(){const box=$('mapLoadingStatus');if(!box)return;const relevant=name=>name==='villages'?state.level==='villages'||state.boundaryVisibility?.village===true:name==='议员选区'?state.level==='council':name==='立法机构民代选区'?state.level==='legislative':true;const loading=Object.keys(mapLoadState).filter(name=>relevant(name)&&mapLoadState[name]==='loading'),failed=Object.keys(mapLoadState).filter(name=>relevant(name)&&mapLoadState[name]==='error');box.hidden=!loading.length&&!failed.length;$('mapLoadingMessage').textContent=loading.length?'正在载入：'+loading.join('、'):'地图载入失败：'+failed.join('、');$('retryMapLayer').hidden=!!loading.length}
if($('retryMapLayer'))$('retryMapLayer').onclick=()=>{for(const key of Object.keys(mapLoadState))if(mapLoadState[key]==='error')delete mapLoadState[key];render()};
function loadMapDetail(name,url,apply){
 if(detailRequests[name])return detailRequests[name];
 mapLoadState[name]='loading';
 detailRequests[name]=fetchMapJson(url,name).then(value=>{apply(value);mapLoadState[name]='ready';render();return true}).catch(e=>{
  delete detailRequests[name];mapLoadState[name]='error';syncMapLayerStatus();
  console.error('地图图层载入失败：'+name,e);
  toast(e.message||'地图数据载入失败，请重新选择地图层级');
  return false
 });
 return detailRequests[name];
}
function ensureMapDetails(){
 if(!data)return;
 const layer=state.level;
 if((layer==='council'||typeof History2022View!=='undefined'&&History2022View.active()&&History2022View.office()==='council'&&History2022View.year()===2026)&&!data.council.length)loadMapDetail('议员选区','assets/map-council.json?v=20261031-split-v25',part=>{if(!Array.isArray(part.council)||part.council.length!==161||!Array.isArray(part.councilIndigenous)||part.councilIndigenous.length!==60)throw Error('议员选区数据不完整');data.council=part.council;data.councilIndigenous=part.councilIndigenous;});
 if(layer==='legislative'&&!data.legislative.length)loadMapDetail('立法机构民代选区','assets/map-legislative.json?v=20261031-split-v25',part=>{if(!Array.isArray(part.legislative)||part.legislative.length!==73||!Array.isArray(part.legislativeIndigenous))throw Error('立法机构民代数据不完整');data.legislative=part.legislative;data.legislativeIndigenous=part.legislativeIndigenous;for(const f of data.legislative)if(data.legislative.filter(x=>x.county===f.county).length===1)f.name=f.county;});
 if((layer==='villages'||(!globalThis.History2022View?.active()&&!globalThis.HistoryByElection?.active()&&state.boundaryVisibility?.village===true))&&!data.currentVillageMetadata&&!detailRequests.villages){
  mapLoadState.villages='loading';
  detailRequests.villages=fetchMapJson('assets/map-villages-current.json?v=20261212-village1','村里地图版本').then(async meta=>{
   if(meta.date!=='2026-11-26'||!Number.isInteger(meta.count)||meta.count<7000||!Number.isInteger(meta.parts)||meta.parts<1||meta.parts>22)throw Error('村里地图版本不正确');
   const repair=globalThis.VillageGeometryRepair;
   const paths=Array.from({length:meta.parts},(_,i)=>'assets/map-villages-current-'+(i+1)+'.json');
   const [rawParts,pack]=await Promise.all([Promise.all(paths.map((path,i)=>fetchMapJson(path+'?v=20261212-village1','村里地图第'+(i+1)+'部分'))),repair?.load(path=>fetchMapJson(path,'村界显示修正'))]);
   const parts=rawParts.map((rows,i)=>pack?(repair.apply(paths[i],rows,pack)||rows):rows);
   const rows=parts.flat(),towns=new Map(data.towns.map(f=>[f.id,f]));
   if(rows.length!==meta.count||new Set(rows.map(f=>f.id)).size!==meta.count||rows.some(f=>!/^\d{11}$/.test(f.id)||!f.d||!f.name||towns.get(f.townId)?.county!==f.county))throw Error('村里边界数据不完整');
   data.villageMetadata=meta;data.currentVillageMetadata=meta;data.villages=rows;mapLoadState.villages='ready';syncVillageControls();render();return true
  }).catch(e=>{delete detailRequests.villages;mapLoadState.villages='error';syncMapLayerStatus();toast(e.message||'村里地图载入失败');return false});
 }
}
// Export must not silently switch to a different map while its assets load.
function exportContextKey(){
 if(globalThis.HistoryByElection?.active())return globalThis.HistoryByElection.exportKey();
 const h=typeof History2022View!=='undefined'&&History2022View.active()?History2022View.routeSelection():null;
 const history=h?[h.office,h.year,h.county,h.level,h.metric,h.electorate,h.focus,h.townFocus,h.candidateScope,h.candidate,h.party]:null;
 return JSON.stringify([state.workspaceMode,state.level,state.county,state.villageTown,state.villageUnit,state.electorate,
  state.fillMode,state.predictionOffice,state.predictionScale,state.predictionRegion,state.predictionDisplay,
  state.predictionCandidateScope,state.predictionVoteMetric,state.localDisplayCandidate,state.councilViewScope,history]);
}
// Export never uses an incomplete lazy-loaded layer or a blank initial map.
async function ensureExportMapReady(){
 if(globalThis.HistoryByElection?.active()){if(!globalThis.HistoryByElection.exportReady())throw Error('补选地图尚未载入，请稍后重试');if((state.exportSettings.winnerTable||state.legend.show!==false)&&!exportElectedMark){const response=await fetch('assets/elected-mark.png');if(!response.ok)throw Error('当选图标载入失败');const bytes=new Uint8Array(await response.arrayBuffer());exportElectedMark='data:image/png;base64,'+btoa(String.fromCharCode(...bytes))}return}
 const startingState=state,startingKey=exportContextKey();
 const verify=()=>{
  if(startingState!==state||startingKey!==exportContextKey())throw Error('地图范围或方案已变更，请重新导出');
  if(typeof History2022View!=='undefined'&&History2022View.active()&&!History2022View.routeReady(History2022View.routeSelection()))throw Error('历史资料尚未载入完成，请稍后重新导出');
 };
 if(!data)await mapPromise;
 if(state.workspaceMode==='prediction'&&typeof ensureCandidateDatabase==='function')await ensureCandidateDatabase();
 verify();
 if(!data)throw Error('地图尚未载入完成，请稍后重试');
 if(typeof localPredictionActive==='function'&&localPredictionActive()&&state.predictionOffice==='council'){
  if(!await ensureTownPredictionAreas())throw Error('议员乡镇地图资料未能载入');
  verify();
 }
 ensureMapDetails();
 const required=state.level==='council'?['议员选区']:state.level==='legislative'?['立法机构民代选区']:state.level==='villages'?['villages']:[];if(!globalThis.History2022View?.active()&&state.boundaryVisibility?.village===true&&!required.includes('villages'))required.push('villages');
 const finished=await Promise.all(required.map(n=>detailRequests[n]||Promise.resolve(true)));
 if(globalThis.History2022View?.active())await History2022View.waitForReference?.();
 verify();
 if(finished.some(ok=>ok!==true))throw Error('地图边界资料载入失败，请重试或刷新页面');
 if(state.level==='council'&&(data.council.length!==161||data.councilIndigenous.length!==60))throw Error('议员选区资料尚未完整载入');
 if(state.level==='legislative'&&(data.legislative.length!==73||data.legislativeIndigenous.length!==2))throw Error('立法机构民代选区资料尚未完整载入');
 if(state.level==='villages'&&(!data.currentVillageMetadata||data.villages.length!==data.villageMetadata.count))throw Error('村里地图资料尚未完整载入');
 if(!currentItems().length)throw Error('当前地图没有可导出的地理区域');
 if(typeof History2022View!=='undefined'&&History2022View.active()&&state.exportSettings.winnerTable&&!exportElectedMark){
  const response=await fetch('assets/elected-mark.png');
  if(!response.ok)throw Error('当选图标载入失败，请重试');
  const bytes=new Uint8Array(await response.arrayBuffer());
  exportElectedMark='data:image/png;base64,'+btoa(String.fromCharCode(...bytes));
  verify();
 }
}
let mapPromise,mapLoadSequence=0;
// Deferred entry scripts still execute in dependency order. Do not render until all have executed.
const mapScriptsReady=(document.readyState==='loading'||(document.currentScript?.defer&&document.readyState!=='complete'))?new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true})):Promise.resolve();
function showMapLoadError(error,phase='下载'){
 const message=error?.message||String(error)||'未知错误';
 $('loadError').hidden=false;
 $('loadErrorMessage').textContent=phase==='渲染'?'地图渲染出现问题：'+message:'地图资料载入失败：'+message;
 $('progress').textContent='地图载入失败（可以重试）';
 console.error('地图'+phase+'失败',error);
}
function finishMapInitialization(d){
 if(!d||!Array.isArray(d.counties)||d.counties.length!==22||!Array.isArray(d.towns)||!Array.isArray(d.legislative)){
  throw Error('基础地图资料不完整，请重新下载');
 }
 data=d;
 if($('villageLevel'))data.villages=[]; // Never substitute the legacy atlas for the current village layer.
 for(const f of d.legislative)if(d.legislative.filter(x=>x.county===f.county).length===1)f.name=f.county;
 for(const f of [...d.counties].sort((a,b)=>COUNTY_ORDER.indexOf(a.name)-COUNTY_ORDER.indexOf(b.name))){
  const o=document.createElement('option');o.value=f.name;o.textContent=f.name;$('county').append(o)
 }
 if(state.county&&!d.counties.some(f=>f.name===state.county))state.county='';
 syncInputs();if(!document.documentElement.classList.contains('atlas-boot'))render();
 $('loadError').hidden=true;
}
function startMapLoad(){
 const sequence=++mapLoadSequence;
 $('loadError').hidden=true;
 $('progress').textContent='正在载入地图…';
 const embedded=$('embeddedMap');
 const download=embedded?new Promise((resolve,reject)=>{
  const ready=()=>{try{resolve(JSON.parse(embedded.textContent))}catch(error){reject(error)}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready()
 }):fetchMapJson('assets/map-base.json?v=20261031-split-v25','基础地图');
 mapPromise=download.then(async d=>{
  await mapScriptsReady;
  if(typeof ensureCandidateDatabase==='function'&&(state.workspaceMode==='prediction'||Object.keys(state.predictions||{}).length||Object.keys(state.localPredictions||{}).length))await ensureCandidateDatabase();
  if(sequence!==mapLoadSequence)return d;
  try{finishMapInitialization(d)}catch(error){showMapLoadError(error,'渲染');throw error}
  return d;
 });
 mapPromise.catch(error=>{if(sequence===mapLoadSequence&&!data)showMapLoadError(error)});
 return mapPromise;
}
$('retryMapLoad').onclick=()=>{
 if(data){
  try{syncInputs();render();$('loadError').hidden=true;return}
  catch(error){showMapLoadError(error,'渲染');return}
 }
 startMapLoad();
};
startMapLoad();

for(const p of PARTY_PRESETS){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;$('partyPreset').append(o)}
$('partyPreset').onchange=()=>{const preset=PARTY_PRESETS.find(p=>p.id===$('partyPreset').value);if(!preset)return;const found=state.palette.find(p=>partyMatch(p.name)?.id===preset.id);if(found){setBrush(found.id);toast('已选择'+preset.name)}else{pushHistory();const id='party-'+preset.id;state.palette.push({id,name:preset.name,color:preset.color});setBrush(id);renderLegend();persist();toast('已添加'+preset.name)}$('partyPreset').value=''};
$('applyStandard').onclick=()=>{pushHistory();for(const p of state.palette){const preset=partyMatch(p.name);if(preset){p.name=preset.name;p.color=preset.color}}renderPalette();recolor();renderLegend();renderList();persist();toast('已按指定模板应用政党标准配色')};

const borderControls=[['boundaryColor','borderColor'],['boundaryHex','borderColor'],['boundaryWidth','borderWidth'],['countyBoundaryColor','countyBorderColor'],['countyBoundaryHex','countyBorderColor'],['countyBoundaryWidth','countyBorderWidth'],['townBoundaryColor','townBorderColor'],['townBoundaryHex','townBorderColor'],['townBoundaryWidth','townBorderWidth'],['villageBoundaryColor','villageBorderColor'],['villageBoundaryHex','villageBorderColor'],['villageBoundaryWidth','villageBorderWidth']];
// The primary outline follows the visible map layer: county > constituency > township.
// Editing the primary control edits that same boundary tier, not an unrelated
// hidden setting. County/town overlay controls share the corresponding setting.
function primaryBoundaryTier(){
 const by=globalThis.HistoryByElection?.appearance?.();if(by)return by.tier;
 if(state.level==='counties'||mayorTownBoundaryOverlay()||councilCountyOverview()||townshipCountyOverview())return 'county';
 if(state.level==='villages')return 'village';
 if(state.level==='towns')return 'town';
 return 'district';
}
function primaryBoundaryKeys(){
 const tier=primaryBoundaryTier();
 return tier==='county'?{color:'countyBorderColor',width:'countyBorderWidth'}:
  tier==='town'?{color:'townBorderColor',width:'townBorderWidth'}:
  tier==='village'?{color:'villageBorderColor',width:'villageBorderWidth'}:
  {color:'borderColor',width:'borderWidth'};
}
function borderControlKey(id,original){return original}
const boundaryTiers={counties:'county',towns:'town',villages:'village',council:'district',legislative:'district'};
const tierKeys={county:['countyBorderColor','countyBorderWidth'],town:['townBorderColor','townBorderWidth'],village:['villageBorderColor','villageBorderWidth'],district:['borderColor','borderWidth']};
const boundaryToggleIds={county:'showCountyBoundaries',town:'showTownBoundaries',village:'showVillageBoundaries',district:'showDistrictBoundaries'};
function boundaryOffice(){return globalThis.HistoryByElection?.active()?$('historyOffice').value:globalThis.History2022View?.active()?History2022View.office():state.workspaceMode==='prediction'?state.predictionOffice:state.level}
function boundaryVisible(tier){
 const chosen=state.boundaryVisibility?.[tier];if(typeof chosen==='boolean')return chosen;
 if(tier==='town')return primaryBoundaryTier()==='town'||!!state.showTownBoundaries||!!globalThis.History2022View?.villageActive?.();
 if(tier==='village')return state.level==='villages'||!!globalThis.History2022View?.villageActive?.();
 if(tier==='district')return !globalThis.History2022View?.villageActive?.()&&primaryBoundaryTier()==='district';
 return true;
}
function boundaryStyle(tier){const [c,w]=tierKeys[tier]||tierKeys.county;return{color:state[c]||BOUNDARY_PRESET[c],width:boundaryVisible(tier)?Number(state[w]??BOUNDARY_PRESET[w]):0}}
function copyMapAppearance(target,source){for(const [color,width] of Object.values(tierKeys)){target[color]=source[color];target[width]=source[width]}for(const key of ['labels','districtNumbers','districtLeaders','showTownBoundaries'])target[key]=source[key];target.boundaryVisibility={...source.boundaryVisibility};return target}
function syncBorderControls(){
 const office=boundaryOffice(),electoral=['council','legislative','provincial-council','national-assembly'].includes(office);
 $('districtBoundarySettings').hidden=!electoral;
 $('districtNumberControls').hidden=!districtNumbersApplicable();$('showDistrictNumbers').checked=state.districtNumbers!==false;
 $('countyBoundarySettings').hidden=false;$('townBoundarySettings').hidden=false;$('villageBoundarySettings').hidden=false;
 for(const [tier,id] of Object.entries(boundaryToggleIds))$(id).checked=boundaryVisible(tier);
 for(const [id,key]of borderControls){const value=state[key]??BOUNDARY_PRESET[key];$(id).value=id.endsWith('Hex')?String(value).toUpperCase():value;}
 for(const [id,key] of [['boundaryWidthValue','borderWidth'],['countyBoundaryWidthValue','countyBorderWidth'],['townBoundaryWidthValue','townBorderWidth'],['villageBoundaryWidthValue','villageBorderWidth']])$(id).value=Number(state[key]??BOUNDARY_PRESET[key])+' px';
 const history=globalThis.History2022View?.active(),village=globalThis.History2022View?.villageActive?.(),by=globalThis.HistoryByElection?.active();
 const overlay=history&&!village&&state.boundaryVisibility?.village===true?historicalVillageOverlay: null;
 const availability=$('boundaryAvailability');
 availability.textContent=overlay?.status==='loading'?'正在载入当届村里参考边界…':overlay?.features?.length?overlay.notes.join('；')+'（参考轮廓，非当届精确边界）'+(overlay.status==='partial'?'；部分县市未取得边界':''):overlay&&['unavailable','error'].includes(overlay.status)?'当前范围没有可用的当届村里参考边界；不绘制现行界线冒充。':'';
 availability.hidden=!availability.textContent;
}
function applyBorders(){
 for(const p of document.querySelectorAll('#regions path')){p.setAttribute('stroke','none');p.setAttribute('stroke-width','0');p.style.stroke='none';p.style.strokeWidth='0'}
 for(const p of document.querySelectorAll('#districtBorders path,#borders path,#townBorders path:not(clipPath path)')){
  const tier=boundaryTiers[p.dataset.sharedBoundary]||(p.hasAttribute('data-historical-county-outline')?'county':p.closest('#borders')?'county':p.closest('#townBorders')?'town':primaryBoundaryTier());
  const {color,width}=boundaryStyle(tier);p.setAttribute('stroke',color);p.setAttribute('stroke-width',width);p.style.stroke=color;p.style.strokeWidth=width;
 }
 for(const p of $('canvasCoasts').querySelectorAll('[data-coast-tier]')){
  const tier=boundaryTiers[p.dataset.canvasCoast]||p.dataset.coastTier,style=boundaryStyle(tierKeys[tier]?tier:primaryBoundaryTier()),width=canvasCoastStrokeWidth(style.width,tier);
  p.setAttribute('stroke',style.color);p.setAttribute('stroke-width',width);p.style.stroke=style.color;p.style.strokeWidth=width;p.style.display='';
 }
 $('townBorders').style.display='';syncBorderControls();globalThis.HistoryVillages?.applyAppearance?.();globalThis.HistoryByElection?.applyAppearance?.();globalThis.HistoryEarlyWorkspace?.applyAppearance?.();
}
for(const [id,key]of borderControls){let edited=false;$(id).addEventListener('focus',()=>edited=false);$(id).addEventListener('pointerdown',()=>edited=false);$(id).addEventListener('input',()=>{const value=$(id).value;if(id.endsWith('Hex')&&!/^#[\da-f]{6}$/i.test(value))return;if(!edited){pushHistory();edited=true}state[borderControlKey(id,key)]=id.endsWith('Width')?Number(value):value;applyBorders();persist()});$(id).addEventListener('change',()=>syncBorderControls())}

function toggleCustomParty(open){if(state.palette.length>=64)return toast('最多可添加64个类别');const form=$('customPartyForm');form.hidden=typeof open==='boolean'?!open:!form.hidden;$('customPartyError').textContent='';if(!form.hidden)$('customPartyName').focus()}
$('showCustomParty').onclick=()=>toggleCustomParty();$('cancelCustomParty').onclick=()=>toggleCustomParty(false);
$('customPartyColor').oninput=()=>$('customPartyHex').value=$('customPartyColor').value.toUpperCase();
$('customPartyHex').oninput=()=>{if(/^#[\da-f]{6}$/i.test($('customPartyHex').value))$('customPartyColor').value=$('customPartyHex').value};
$('customPartyForm').onsubmit=e=>{e.preventDefault();const name=simplify($('customPartyName').value.trim()),color=$('customPartyHex').value.trim();if(!name){$('customPartyError').textContent='请填写政党名称';return}if(!/^#[\da-f]{6}$/i.test(color)){$('customPartyError').textContent='请填写有效的六位颜色色码';return}const existing=state.palette.find(p=>p.name===name);if(existing){$('customPartyError').textContent='这个名称已在图例中，请使用不同名称';return}if(state.palette.length>=64){$('customPartyError').textContent='最多可添加64个类别';return}pushHistory();const id='custom-'+(crypto.randomUUID?.()||Date.now().toString());state.palette.push({id,name,color,...(customLogo?{logo:customLogo}:{})});customLogo='';$('customPartyLogo').value='';renderCustomLogo();setBrush(id);renderLegend();renderList();persist();$('customPartyName').value='';toggleCustomParty(false);toast('已添加并选中：'+name)};

// Election data and editable legend controls.
function sanitizeElectionState(out,s){
 out.fillMode=['gradient','prediction'].includes(s.fillMode)?s.fillMode:'solid';
 out.electorate=Object.fromEntries(['council','legislative'].map(k=>[k,['regional','plains','mountain'].includes(s.electorate?.[k])?s.electorate[k]:'regional']));
 out.predictionRegion=/^(mayor|council|township):[0-9:]{5,30}$/.test(s.predictionRegion||'')?s.predictionRegion:'';
 // Keep old forecast records in the project, but open all editable projects in free painting.
 out.workspaceMode='free';
 if(out.fillMode==='prediction')out.fillMode='solid';
 out.predictionOffice=['mayor','council','township'].includes(s.predictionOffice)?s.predictionOffice:'mayor';out.predictionDisplay=['composition','seats','leader','share','votes','partyShare','partyVotes','winnerShare','winnerVotes','candidateShare','candidateVotes','topVote','partyTop','candidateVote'].includes(s.predictionDisplay)?s.predictionDisplay:'composition';out.predictionCandidateScope=['topVote','candidateVote'].includes(s.predictionCandidateScope)?s.predictionCandidateScope:(['candidateVote','candidateShare','candidateVotes'].includes(s.predictionDisplay)?'candidateVote':'topVote');out.predictionVoteMetric=s.predictionVoteMetric==='votes'?'votes':'share';out.predictionScale=['town','overlay'].includes(s.predictionScale)?s.predictionScale:'district';out.councilViewScope=['all','regional','plains','mountain'].includes(s.councilViewScope)?s.councilViewScope:'all';out.localPredictions=typeof TownPredictionCore!=='undefined'?TownPredictionCore.sanitizeAll(s.localPredictions):{};out.localPredictionDisplay=['composition','leader','share','votes','partyShare','partyVotes','candidateShare','candidateVotes','topVote','partyTop','candidateVote'].includes(s.localPredictionDisplay||s.predictionDisplay)?s.localPredictionDisplay||s.predictionDisplay:'';out.localDisplayCandidate=String(s.localDisplayCandidate||'').slice(0,80);out.localTown=/^\d{8}$/.test(s.localTown||'')?s.localTown:'';out.predictions={};
 for(const [id,r]of Object.entries(s.predictions||{})){if(!/^(mayor|council|township):[0-9:]{5,30}$/.test(id))continue;const winners=[...new Set(r.winners||[])].filter(x=>typeof x==='string'&&x.length<80).slice(0,100),estimates={};for(const [cid,e]of Object.entries(r.estimates||{})){if(cid.length>80)continue;const votes=PredictionCore.number(e.votes),share=PredictionCore.number(e.share,true);if(votes!==null||share!==null)estimates[cid]={votes,share}}out.predictions[id]={winners,estimates,note:String(r.note||'').slice(0,300),method:r.method==='ranking'?'ranking':'manual',updatedAt:String(r.updatedAt||'').slice(0,40)}}

 out.gradient={groupBy:s.gradient?.groupBy==='party'?'party':'candidate',metric:s.gradient?.metric==='votes'?'votes':'share',min:0,max:null,marginManual:s.gradient?.marginManual===true};
 const min=Number(s.gradient?.min);if(Number.isFinite(min)&&min>=0)out.gradient.min=min;
 if(s.gradient?.max!==null&&s.gradient?.max!==undefined&&s.gradient?.max!==''){const max=Number(s.gradient.max);if(Number.isFinite(max)&&max>out.gradient.min&&(out.gradient.metric==='votes'||out.fillMode==='prediction'&&['votes','partyVotes','winnerVotes','candidateVotes'].includes(out.predictionDisplay)||max<=100))out.gradient.max=max;else out.gradient.min=0;}
 if(out.gradient.metric==='share'&&out.gradient.min>=100)out.gradient.min=0;
 out.legend={show:true,onlyUsed:true,fontSize:Math.max(9,Math.min(22,Number(s.legend?.fontSize)||12)),caption:String(s.legend?.caption||'').slice(0,80),hidden:[]};
 out.exportSettings={winnerTable:s.exportSettings?.winnerTable!==false,candidateScope:s.exportSettings?.candidateScope==='all'?'all':'winners',note:simplify(String(s.exportSettings?.note||'')).trim().slice(0,500),councilScope:['all','regional','plains','mountain','indigenous'].includes(s.exportSettings?.councilScope)?s.exportSettings.councilScope:'all',layout:'compact'};
 out.elections=Object.fromEntries(LEVELS.map(level=>[level,{}]));
 for(const level of LEVELS)for(const [id,record]of Object.entries(s.elections?.[level]||{})){
  if(!/^[0-9]{5,11}(?:-[0-9]{2})?$/.test(id))continue;
  const r=ElectionCore.validate(record);for(const row of r.rows)if(!out.palette.some(p=>p.id===row.partyId))throw Error('投票数据引用了不存在的颜色类别');
  if(r.rows.length)out.elections[level][id]={totalVotes:r.totalVotes,rows:r.rows};
 }
 return out;
}
const electionResultCache=new Map();
function regionResult(f){const record=state.elections[state.level][f.id],key=[state.level,f.id,state.gradient.groupBy,state.gradient.metric].join('/'),old=electionResultCache.get(key);if(old&&old.record===record)return old.result;const result=ElectionCore.summarize(record,state.gradient.groupBy,state.gradient.metric);electionResultCache.set(key,{record,result});return result}
function gradientDomain(){const min=Number(state.gradient.min)||0,values=currentItems().map(f=>{const r=regionResult(f);return r.status==='winner'?r.value:0}),auto=state.gradient.metric==='share'?ElectionCore.shareCeiling(values):Math.max(1,...values);return{min,max:state.gradient.max===null?Math.max(min+1,auto):state.gradient.max}}
function metricText(n){if(state.fillMode==='prediction')return predictionMarginMode()?String(Number(n.toFixed(2))):predictionIsVotes()?Math.round(n).toLocaleString('zh-CN')+' 票':Number(n.toFixed(2))+'%';return state.gradient.metric==='share'?Number(n.toFixed(2))+'%':Math.round(n).toLocaleString('zh-CN')+' 票'}
function regionDetail(f){
 if(villageDrilldownActive()){const town=state.county?data.towns.find(t=>t.id===(f.townId||f.id)):null;return '点击进入'+(town?.name||f.county||f.name)+'地图'}
 if(freeCountyOverview())return '点击进入'+f.name+'地图填色';
 if(councilCountyOverview())return councilCountyDetail(f.county);if(townshipCountyOverview())return townshipCountyDetail(f.county||f.name);
 if(noTownshipElection(f))return'本区域不举行乡镇市区长选举';
 if(state.fillMode==='prediction'&&typeof predictionRegionDetail==='function')return predictionRegionDetail(f);
 if(state.fillMode!=='gradient')return paletteById(featureFillId(f))?.name||'未填色';
 const r=regionResult(f);if(r.status!=='winner')return r.message;
 const p=paletteById(r.leader.partyId);return(state.gradient.groupBy==='party'?p?.name:r.leader.name+' · '+p?.name)+' · '+metricText(r.value)+' · '+ElectionCore.band(p?.color,r.value,gradientDomain().min,gradientDomain().max,state.gradient.metric).label;
}
function shownLabel(f){if(typeof f.mapLabelText==='string')return f.mapLabelText;if(f.name===f.county)return f.name;if(f.parentDistrictId||f.legislativeTown)return f.name;const identity=identityPanelsActive()?featureElectorate(f):activeElectorate();if(['council','legislative'].includes(state.level)&&identity!=='regional')return state.county?f.name:f.county==='\u5168\u56fd'?f.name:f.county+f.name.replace(/^第/, '第');if(state.level==='legislative'&&data.legislative.filter(x=>x.county===f.county).length===1)return f.county;return !state.county&&['council','legislative'].includes(state.level)?f.county+f.number:f.name}
function legendReserveEntries(){return legendEntries()}
function legendVisiblePalette(){const palette=[...state.palette];if(state.fillMode==='prediction'&&typeof predictionPartyNamesInUse==='function')for(const name of predictionPartyNamesInUse()){const party=predictionParty(name);if(!palette.some(p=>p.id===party.id))palette.push(party)}return palette.filter(p=>!state.legend.hidden.includes(p.id))}
function legendEntries(){if(state.fillMode==='prediction'&&typeof predictionCandidateLegendEntries==='function'){const entries=predictionCandidateLegendEntries();if(entries)return entries}const c=counts();return legendVisiblePalette().filter(p=>c[p.id])}
function legendTotalSeats(){
 const office=state.fillMode==='prediction'?state.predictionOffice:state.level==='council'?'council':state.level==='legislative'?'legislative':null;
 if(!office)return null;
 const districts=office==='legislative'?(typeof DISTRICT_DETAILS!=='undefined'?DISTRICT_DETAILS.legislative||[]:[]):state.fillMode==='prediction'?(typeof candidateDatabase!=='undefined'&&candidateDatabase?.districts?candidateDatabase.districts.filter(d=>d.type===office):[]):(typeof DISTRICT_DETAILS!=='undefined'?DISTRICT_DETAILS.council||[]:[]);
 const selected=office==='council'&&state.level==='council'?councilVisibleIdentity():'all';
 const relevant=districts.filter(d=>(!state.county||d.county===state.county)&&(selected==='all'||(d.electorate==='plainsIndigenous'?'plains':d.electorate==='mountainIndigenous'?'mountain':'regional')===selected));
 if(!districts.length)return null;
 // Legislative indigenous seats are nationwide seats, not repeated for each county.
 return relevant.reduce((sum,d)=>sum+(Number(d.seats)||((office==='mayor'||office==='township')?1:0)),0);
}
// Shared legend geometry: colour swatch, party emblem, and text never overlap.
function legendRowGeometry(font){
 const swatchX=18,logoX=swatchX+font+8,logoSize=font*1.55;
 return {swatchX,logoX,logoSize,labelX:logoX+logoSize+10,rowHeight:Math.max(font*1.85,logoSize+8)};
}
function legendTextLines(value,width,font){
 const lines=[];let line='',used=0;
 for(const char of Array.from(String(value??''))){
  const size=font*(/^[\x20-\x7e]$/.test(char)?.62:1.04);
  if(line&&used+size>width){lines.push(line);line='';used=0}
  line+=char;used+=size;
 }
 if(line)lines.push(line);
 return lines;
}
function appendLegendLines(group,node,lines,x,lineHeight){
 lines.forEach((line,i)=>{const t=svgEl('tspan',{x,dy:i?lineHeight:0});t.textContent=line;node.append(t)});group.append(node);
}
// Reuse historical-trend seat positions, including one dot per actual seat.
function appendSeatLegendChart(root,entries,{x,y,width,height,font,expected,color,partyAttrs=()=>({}),partialLabel='已收录',majorityApplicable=true}){
 const summary=HistoryCore.seatLegendSummary(entries,expected),total=summary.known;
 if(!total)return;
 const byParty=new Map();for(const e of entries)if(e.count>0)byParty.set(e.party,(byParty.get(e.party)||0)+e.count);
 const parties=HistoryCore.parliamentOrder([...byParty]),points=HistoryCore.parliamentPoints(total),{radius,cx,cy,totalY,barX,barW,barY,barH,majorityY}=HistoryCore.seatLegendGeometry({x,y,width,height,font});
 const g=svgEl('g',{'data-compact-seat-chart':'','data-seat-total':total,role:'group','aria-label':(summary.complete?'总席次 ':partialLabel+'席次 ')+total+(summary.complete&&majorityApplicable?'，过半 '+summary.majority+'席':'')});
 const txt=(v,attrs)=>{const t=svgEl('text',attrs);t.textContent=v;return t};
 const rows=Math.max(1,...points.map(p=>p.row+1)),outer=points.filter(p=>p.row===rows-1).length;
 const dot=Math.min(font*.66,Math.max(.65,Math.min(radius*.64/Math.max(1,rows-1),Math.PI*radius/Math.max(1,outer))*.38));
 let i=0;
 for(const [party,count] of parties){const part=svgEl('g',{'data-seat-party':party,...partyAttrs(party)});const title=svgEl('title',{});title.textContent=party+' '+count+'席';part.append(title);for(let j=0;j<count;j++){const p=points[i++];part.append(svgEl('circle',{cx:cx+p.x*radius,cy:cy+p.y*radius,r:dot,fill:color(party),'data-seat-dot':'1'}))}g.append(part)}
 g.append(txt((summary.complete?'':partialLabel+' ')+total+'席',{x:cx,y:totalY,'text-anchor':'middle','font-size':font*1.03,'font-weight':700,fill:'#294a3a','data-seat-caption':'total'}));
 let cumulative=0;
 for(const [party,count] of parties){const seg=svgEl('rect',{x:barX+barW*cumulative/total,y:barY,width:barW*count/total,height:barH,fill:color(party),'data-legend-composition':count,'data-seat-share':100*count/total,...(!summary.complete?{'data-seat-share-scope':'recorded'}:{}),...partyAttrs(party)});const title=svgEl('title',{});title.textContent=party+'：'+count+'席（'+(summary.complete?'席次占比':'已收录席次占比')+' '+(100*count/total).toFixed(2)+'%）';seg.append(title);g.append(seg);cumulative+=count}
 if(summary.complete&&majorityApplicable){const mx=barX+barW*summary.majority/total;g.append(svgEl('line',{x1:mx,x2:mx,y1:barY-font*.25,y2:barY+barH+font*.25,stroke:'#9a4938','stroke-width':1.5,'data-majority-seats':summary.majority}),txt('过半 '+summary.majority+'席',{x:cx,y:majorityY,'text-anchor':'middle','font-size':font*.82,'font-weight':600,fill:'#9a4938'}))}
 // No majority claim for incomplete archives; the total caption already states coverage.
 root.append(g);
}
// Lay out side legends in CSS pixels instead of shrinking map-sized typography.
function dockedLegendSize(){
 if(typeof document==='undefined'||typeof window==='undefined'||document.body.classList.contains('comparison-embedded')||window.IslandLegendExporting)return null;
 const below=window.IslandMapLayout?.legendBelowMode?.()??window.IslandMapLayout?.mobileLegendMode?.();
 if(!below&&!window.IslandMapLayout?.expanded())return null;
 const rail=document.querySelector('#mapDataRail'),width=rail?.clientWidth;
 const fallback=below?Math.max(180,Math.min(document.body.classList.contains('history-mode')?560:Infinity,document.querySelector('#mapWithKey')?.clientWidth||window.innerWidth-24)):Math.round(Math.max(420,Math.min(460,window.innerWidth*.24)));
 return {width:width>100?width:fallback,font:Math.max(16,Math.min(22,Number(state.legend.fontSize)||12))};
}
function appendVoteLegendBar(root,segments,{x,y,width,font,color,label,attrs=()=>({}),caption='得票率'}){
 if(!segments.length)return;
 const group=svgEl('g',{'data-vote-composition':'','aria-label':caption+'，按已收录有效票计算'});
 const text=svgEl('text',{x,y:y-font*.45,'font-size':font*.85,fill:'#526c60','font-weight':600});text.textContent=caption;group.append(text);
 let pos=x;const remainder=HistoryCore.voteLegendRemainders(segments);
 for(const s of segments){const w=width*s.share/100,e=s.entry,other=remainder.find(r=>r.kind===s.kind),seg=svgEl('rect',{x:pos,y,width:w,height:font*.86,fill:e?color(e):other.color,stroke:'#fff','stroke-width':.5,'data-vote-share':s.share,'data-vote-count':s.votes,...(e?attrs(e):{'data-vote-remainder':s.kind||'other'})});const title=svgEl('title',{});title.textContent=(e?label(e):other.label)+'：'+s.share.toFixed(2)+'%';seg.append(title);group.append(seg);pos+=w;}
 root.append(group);
}
function legendMetrics(entries=legendEntries()){
 const wide=isNationwide(),panelScale=identityPanelsActive()?2:1,dock=typeof dockedLegendSize==='function'?dockedLegendSize():null,font=dock?.font||state.legend.fontSize*(wide?1.4:1)*panelScale,width=dock?.width||Math.max((wide?350:280)*panelScale,legendRowGeometry(font).labelX+font*8+18),geometry=legendRowGeometry(font),labelX=geometry.labelX,gradient=state.fillMode==='gradient'||state.fillMode==='prediction'&&predictionUsesGradient();
 const totals=state.fillMode==='prediction'?counts():{};
 const predictionLabels=state.fillMode==='prediction'&&typeof predictionLegendPresentation==='function'?predictionLegendPresentation(entries):null;
 const rows=entries.map(p=>{const predictionLabel=Object.hasOwn(p,'legendSuffix')?p.name+p.legendSuffix:p.name+'（'+(totals[p.id]||0)+(typeof predictionLegendCountUnit==='function'?predictionLegendCountUnit():predictionUsesVoteDisplay()?'区':'席')+'）',lines=legendTextLines(state.fillMode==='prediction'?(predictionLabels?.get(p.id)||predictionLabel):p.name,width-labelX-18,font);return{p,lines,height:Math.max(geometry.rowHeight,lines.length*font*1.4+10)+(gradient?font*3.4:0)}});
 const titleLines=legendTextLines(state.legendTitle||'图例',width-36,font+1);
 // Prediction legends show only the count of currently displayed electoral areas.
 // Keep the candidates, party emblems and color-bin labels, but omit explanatory prose.
 const captionText=state.fillMode==='prediction'
  ?'总共'+new Set(currentItems().filter(f=>!noTownshipElection(f)).map(f=>f.townId||f.sourceId||f.id)).size+(state.predictionOffice==='mayor'&&typeof mayorLegendUnit==='function'?mayorLegendUnit():'个选区')
  :typeof regionalLegislativeOnly==='function'&&regionalLegislativeOnly()?'共 '+(data?.legislative||[]).filter(f=>featureElectorate(f)==='regional'&&(!state.county||f.county===state.county)).length+' 个选区'+(state.legend.caption?' · '+state.legend.caption:''):state.legend.caption||'';
 const captionLines=legendTextLines(captionText,width-36,font*.8);
 const headingBaseline=Math.max(27,font+11),headerHeight=Math.max(48,headingBaseline+(titleLines.length-1)*(font+1)*1.3+22)+captionLines.length*font*1.25;
 const noElection=currentItems().some(noTownshipElection);
 const statusRows=state.workspaceMode==='history'?[]:state.fillMode==='solid'&&currentItems().some(f=>modernMapStatus(f)==='unpainted')?['unpainted']:state.fillMode==='prediction'&&!gradient&&currentItems().some(f=>modernMapStatus(f)==='unpredicted')?['unpredicted']:[];
 const statuses=gradient?currentItems().filter(f=>!noTownshipElection(f)).map(f=>state.fillMode==='prediction'?(typeof predictionMapResult==='function'?predictionMapResult(f):{status:typeof predictionDisplayResult==='function'&&predictionDisplayResult(predictionDistrictFor(f))?'winner':'missing'}):regionResult(f)):[],tie=statuses.some(r=>r?.status==='tie'),missing=statuses.some(r=>!['winner','tie'].includes(r?.status)),showGradientHint=gradient&&state.fillMode!=='prediction',footerHeight=statusRows.length*font*1.9+(noElection?font*1.9:0)+(tie?font*1.7:0)+(missing?font*1.7:0)+(showGradientHint?font*1.4:0);
 const tieResult=statuses.find(r=>r?.status==='tie');const tieColors=tieResult?(state.fillMode==='prediction'?predictionTieColors(tieResult.leaders):freeVoteTieColors(tieResult.leaders)):[];
 return{font,width,labelX,geometry,rows,titleLines,captionLines,headingBaseline,headerHeight,gradient,tie,tieColors,missing,noElection,statusRows,showGradientHint,footerHeight,height:headerHeight+rows.reduce((n,r)=>n+r.height,0)+footerHeight};
}

function decorationClear(rect){
 if(!data)return true;
 const layers=identityPanelsActive()?identityPanelLayouts().map(p=>({items:p.items,t:p.t}))
  :[{items:currentItems(),t:geometryLayout(currentItems(),state.labels)}];
 for(const layer of layers){
  const t=layer.t;
  for(const f of layer.items){const b=f.box,r=[b[0]*t.scale+t.tx,b[1]*t.scale+t.ty,b[2]*t.scale+t.tx,b[3]*t.scale+t.ty];if(leaderOverlap(rect,r))return false}
  if(leaderFrames(t,8).some(r=>leaderOverlap(rect,r)))return false;
 }
 return true;
}
function legendBox(spec){
 if(!state.legend.show)return{x:spec.width,y:spec.height,width:0,height:0};
 const m=legendMetrics(legendReserveEntries()),x0=spec.width-m.width-30,y0=spec.height-furnitureFooterHeight()-6;
 for(const [up,left] of (isNationwide()?[[85,20],[48,16],[20,8],[0,0]]:[[48,20],[28,10],[12,4],[0,0]])){
  const x=x0-left,y=y0-up;
  if(y>=72&&decorationClear([x-12,y-12,x+m.width+8,y+m.height+8]))return{x,y,...m};
 }
 return{x:x0,y:y0,...m};
 }
function drawLegend(group,spec,interactive=false){
 group.replaceChildren();if(!state.legend.show)return;
 const m=legendMetrics(),box=legendBox(spec),x=box.x,y=box.y,domain=m.gradient?(state.fillMode==='prediction'?predictionDomain():gradientDomain()):{min:0,max:100};
 group.append(svgEl('rect',{x,y,width:m.width,height:m.height,rx:12,fill:'#fff',stroke:'#dce5df','stroke-width':1}));
 const heading=svgEl('text',{x:x+18,y:y+m.headingBaseline,'font-size':m.font+1,'font-weight':600,fill:'#294a3a'});m.titleLines.forEach((line,i)=>{const t=svgEl('tspan',{x:x+18,dy:i?(m.font+1)*1.3:0});t.textContent=line;heading.append(t)});group.append(heading);
 let cy=y+m.headingBaseline+(m.titleLines.length-1)*(m.font+1)*1.3+m.font*1.5;
 for(const line of m.captionLines){const t=svgEl('text',{x:x+18,y:cy,'font-size':m.font*.8,fill:'#728477'});t.textContent=line;group.append(t);cy+=m.font*1.25;}
 group.append(svgEl('line',{x1:x+18,y1:y+m.headerHeight-10,x2:x+m.width-18,y2:y+m.headerHeight-10,stroke:'#e5ece6'}));
 let rowY=y+m.headerHeight;
 for(const row of m.rows){const g=svgEl('g',{'data-legend-party':row.p.id});if(interactive){g.dataset.partyLink=row.p.candidateId?'candidate:'+row.p.candidateId:'party:'+row.p.id;g.setAttribute('tabindex','0');g.setAttribute('aria-label',row.p.name+'，聚焦关联地图区域');}g.append(svgEl('rect',{x:x+18,y:rowY+4,width:m.font,height:m.font,rx:3,fill:row.p.color}));
  const emblem=logoFor(row.p);if(emblem)appendCircularPartyLogo(g,emblem,x+m.geometry.logoX,rowY,m.geometry.logoSize,{'data-party-logo':row.p.id});const txt=svgEl('text',{x:x+m.labelX,y:rowY+m.font+2,'font-size':m.font,fill:'#466253'});row.lines.forEach((line,i)=>{const t=svgEl('tspan',{x:x+m.labelX,dy:i?m.font*1.4:0});t.textContent=line;txt.append(t)});g.append(txt);
  if(m.gradient){
  const gy=rowY+Math.max(m.geometry.logoSize+7,row.lines.length*m.font*1.4+7),barHeight=m.font*1.4,barWidth=m.width-36;
  if(state.fillMode==='prediction'&&predictionMarginMode()){
   // Match the actual fixed-band colors used by the map, instead of a 0-100% gradient.
   const samples=[0,3,8,13,18,23,27,30],labels=ElectionCore.marginBandLabels;
   for(let i=0;i<samples.length;i++){
    const x0=x+18+barWidth*i/samples.length,w=barWidth/samples.length;
    g.append(svgEl('rect',{x:x0,y:gy,width:w,height:barHeight,
     fill:ElectionCore.marginShade(row.p.color,samples[i]),stroke:'#ffffff','stroke-width':.5,
     'data-margin-band':labels[i],'data-margin-party':row.p.id}));
    const text=svgEl('text',{x:x0+w/2,y:gy+m.font*2.55,'font-size':m.font*.64,fill:'#597467','text-anchor':'middle'});
    text.textContent=labels[i];g.append(text);
   }
  }else{
   const kind=state.fillMode==='prediction'?(predictionIsVotes()?'votes':'share'):state.gradient.metric;
   ElectionCore.drawBands(svgEl,g,row.p.color,domain,kind,x+18,gy,barWidth,barHeight,m.font,{'data-gradient-bar':row.p.id});
  }}
  if(interactive&&state.fillMode==='solid'){g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label','选择'+row.p.name+'画笔');g.style.cursor='pointer';g.onclick=()=>setBrush(row.p.id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setBrush(row.p.id)}}}group.append(g);rowY+=row.height;
 }
 for(const status of m.statusRows){
  const row=svgEl('g',{'data-map-status-legend':status});
  row.append(svgEl('rect',{x:x+18,y:rowY+2,width:m.font,height:m.font,rx:3,fill:mapStatusFill(status),stroke:'#aeb4bc','stroke-width':.6}));
  const label=svgEl('text',{x:x+18+m.font+10,y:rowY+m.font,'font-size':m.font*.85,fill:'#65717b'});label.textContent=MAP_STATUS_STYLES[status].label;row.append(label);group.append(row);rowY+=m.font*1.9;
 }
 if(m.noElection){
  const row=svgEl('g',{'data-no-township-election-legend':'true'});
  row.append(svgEl('rect',{x:x+18,y:rowY+2,width:m.font,height:m.font,rx:3,fill:NO_TOWNSHIP_ELECTION_COLOR,stroke:'#aeb4bc','stroke-width':.6}));
  const label=svgEl('text',{x:x+18+m.font+10,y:rowY+m.font,'font-size':m.font*.85,fill:'#65717b'});
  label.textContent='无乡镇市区长选举';row.append(label);group.append(row);rowY+=m.font*1.9;
 }
 if(m.gradient){for(const [show,color,label]of [[m.tie,m.tie?voteTieLegendFill(group,m.tieColors):'none','最高票并列'],[m.missing,'#edf1e9',state.fillMode==='prediction'?'尚无可用预测':'缺少可用数据']]){if(!show)continue;group.append(svgEl('rect',{x:x+18,y:rowY+2,width:m.font*.8,height:m.font*.8,rx:2,fill:color,stroke:'#b5c3b8','stroke-width':.5}));const t=svgEl('text',{x:x+18+m.font*.8+9,y:rowY+m.font*.8,'font-size':m.font*.8,fill:'#718376'});t.textContent=label;group.append(t);rowY+=m.font*1.7}if(m.showGradientHint){const t=svgEl('text',{x:x+18,y:rowY+m.font*.75,'font-size':m.font*.72,fill:'#8a9a8e'});t.textContent='浅色 → 深色：数值由低到高';group.append(t)}}
}
function syncElectionControls(){
 $('solidMode').classList.toggle('active',state.fillMode==='solid');$('gradientMode').classList.toggle('active',state.fillMode==='gradient');$('solidMode').setAttribute('aria-pressed',state.fillMode==='solid');$('gradientMode').setAttribute('aria-pressed',state.fillMode==='gradient');$('gradientControls').hidden=state.fillMode!=='gradient';if(typeof syncPredictionControls==='function')syncPredictionControls();syncElectorateControls();
 $('gradientGroup').value=state.gradient.groupBy;$('gradientMetric').value=state.gradient.metric;$('gradientMin').value=state.gradient.min;$('gradientMax').value=state.gradient.max===null?(state.gradient.metric==='share'?100:''):state.gradient.max;$('gradientUnit').textContent=state.gradient.metric==='share'?'%':'票';
 $('mapVersionNote').textContent='';$('mapVersionNote').hidden=true;
 if(state.level==='villages'){$('mapVersionNote').hidden=false;const meta=data?.currentVillageMetadata;$('mapVersionNote').textContent=meta?meta.count.toLocaleString('zh-CN')+' 个村里 · '+meta.date+' 行政区划（台湾地区地政主管部门）':'正在核验并载入村里边界图资';}syncVillageControls();$('electionScopeNote').hidden=true;
 if(!data)return;
 if(state.fillMode!=='gradient'){$('dataCoverage').textContent='';return}
 const select=$('dataRegion'),previous=select.value,items=currentItems();
 const options=items.map(f=>[String(f.id),f.county+(f.name===f.county?'':' · '+(f.town||'')+f.name)]);
 if(select.options.length!==options.length||options.some(([id,label],i)=>select.options[i].value!==id||select.options[i].textContent!==label)){
  select.replaceChildren(...options.map(([id,label])=>new Option(label,id)));if(options.some(([id])=>id===previous))select.value=previous;
 }
 const usable=items.filter(f=>regionResult(f).status==='winner').length;$('dataCoverage').textContent=`当前视图 ${usable} / ${items.length} 个区域有可用分级数据`;
}
let editRegionId='',editRegionLevel='',voteDraft=[];
function draftRecord(){
 const sum=PredictionCore.tallyVotes(voteDraft.map(row=>row.votes));
 $('validVoteTotal').value=sum.total===null?'—':String(sum.total);
 $('voteTotalStatus').textContent=sum.total===null?'仅填写得票率时无法计算有效票总数':sum.complete?'全部已录入候选人票数合计':'已填写票数合计，尚未填齐全部候选人';
 return{totalVotes:sum.total,rows:voteDraft.map(r=>({name:r.name,partyId:r.partyId,votes:r.votes,share:r.share}))}
}
function previewVoteDraft(){try{const record=draftRecord(),valid=ElectionCore.validate(record),result=ElectionCore.summarize(record,state.gradient.groupBy,state.gradient.metric);$('voteError').textContent=result.status==='invalid'?result.message:'';$('votePreview').textContent=result.status==='winner'?'已录入最高票：'+(state.gradient.groupBy==='party'?paletteById(result.leader.partyId)?.name:result.leader.name)+' · '+metricText(result.value):result.message;if(valid.derivedTotal)$('votePreview').textContent+='；得票率按已录入得票合计计算';}catch(e){$('voteError').textContent=e.message;$('votePreview').textContent=''}}
function renderVoteRows(){const body=$('voteRows');body.replaceChildren();voteDraft.forEach((r,i)=>{const tr=document.createElement('tr');for(const key of ['name','partyId','votes','share']){const td=document.createElement('td'),input=key==='partyId'?document.createElement('select'):document.createElement('input');if(key==='partyId'){for(const p of state.palette){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;input.append(o)}}else{input.type=['votes','share'].includes(key)?'number':'text';if(key==='name')input.maxLength=80;if(['votes','share'].includes(key)){input.min='0';input.step=key==='votes'?'1':'0.01';if(key==='share')input.max='100';input.inputMode=key==='votes'?'numeric':'decimal';input.onfocus=()=>{if(input.value==='0')input.select()}}}input.value=r[key]??(['votes','share'].includes(key)?'0':'');input.setAttribute('aria-label',`第${i+1}条${{name:'候选人',partyId:'政党',votes:'得票数',share:'得票率'}[key]}`);input.oninput=()=>{r[key]=input.value;previewVoteDraft()};td.append(input);tr.append(td)}const td=document.createElement('td'),remove=document.createElement('button');remove.type='button';remove.textContent='删除';remove.setAttribute('aria-label',`删除第${i+1}条数据`);remove.onclick=()=>{voteDraft.splice(i,1);renderVoteRows();previewVoteDraft()};td.append(remove);tr.append(td);body.append(tr)});}
function openVoteEditor(f){
 editRegionId=f.id;editRegionLevel=state.level;$('dataRegion').value=f.id;const record=state.elections[state.level][f.id];voteDraft=clone(record?.rows||[{name:'',partyId:state.selected,votes:null,share:null}]);$('voteDialogTitle').textContent=f.county+(f.name===f.county?'':' · '+(f.town||'')+f.name);$('voteError').textContent='';renderVoteRows();previewVoteDraft();if(typeof syncCandidateRosterButton==='function')syncCandidateRosterButton(f);$('voteDialog').showModal();
 if(typeof ensureCandidateDatabase==='function'&&!candidateDatabase)ensureCandidateDatabase().then(()=>{if($('voteDialog').open&&editRegionId===f.id)syncCandidateRosterButton(f)}).catch(error=>console.warn(error.message));
}
function afterElectionEdit(){recolor();renderPalette();renderLegend();renderList();updateProgress();updateBrush();persist()}
$('editVoteData').onclick=()=>{const f=currentItems().find(f=>f.id===$('dataRegion').value)||currentItems()[0];if(f)openVoteEditor(f)};
$('addVoteRow').onclick=()=>{voteDraft.push({name:'',partyId:state.selected,votes:null,share:null});renderVoteRows();previewVoteDraft()};
$('cancelVoteEdit').onclick=()=>$('voteDialog').close();
$('saveVoteEdit').onclick=()=>{try{const valid=ElectionCore.validate(draftRecord()),record={totalVotes:valid.totalVotes,rows:valid.rows},r=ElectionCore.summarize(record,state.gradient.groupBy,state.gradient.metric);if(r.status==='invalid')throw Error(r.message);pushHistory();if(valid.rows.length)state.elections[editRegionLevel][editRegionId]=record;else delete state.elections[editRegionLevel][editRegionId];$('voteDialog').close();afterElectionEdit();toast('区域数据已保存')}catch(e){$('voteError').textContent=e.message}};
$('clearVoteEdit').onclick=()=>{voteDraft=[];renderVoteRows();previewVoteDraft()};
for(const [id,mode]of [['solidMode','solid'],['gradientMode','gradient']])$(id).onclick=()=>{if(state.fillMode===mode)return;pushHistory();state.fillMode=mode;syncElectionControls();render();persist()};
for(const [id,key]of [['gradientGroup','groupBy'],['gradientMetric','metric']])$(id).onchange=()=>{pushHistory();state.gradient[key]=$(id).value;if(key==='metric'){state.gradient.min=0;state.gradient.max=state.gradient.metric==='share'?100:null;}syncElectionControls();render();persist()};
$('applyGradientRange').onclick=()=>{try{const min=ElectionCore.number($('gradientMin').value,state.gradient.metric==='share')??0;let max=$('gradientMax').value.trim()===''?(state.gradient.metric==='share'?100:null):Number($('gradientMax').value);if(!Number.isFinite(min)||min<0||(max!==null&&(!Number.isFinite(max)||max<=min))||(state.gradient.metric==='share'&&(min>=100||max>100)))throw Error('请填写有效范围：上限大于下限，得票率在 0%—100% 之间');pushHistory();state.gradient.min=min;state.gradient.max=max;$('gradientRangeError').textContent='';render();persist()}catch(e){$('gradientRangeError').textContent=e.message}};
function csvCell(v){v=mainlandTerms(simplify(String(v??'')));if(/^[=+@\t\r-]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'}
function csvRate(value){if(value===null||value===undefined||String(value).trim()==='')return '';const n=Number(String(value).trim().replace(/%$/,''));return Number.isFinite(n)?(Math.round((n+1e-9)*100)/100).toFixed(2)+'%':''}
function exportVoteCSV(template=false){const rows=[['选区代码','县市','选区','候选人','政党','得票数','得票率(%)','有效票总数']];for(const f of currentItems()){const r=state.elections[state.level][f.id];if(template||!r?.rows.length){rows.push([f.id,f.county,(f.town||'')+f.name,'','','','',''])}else for(const row of r.rows)rows.push([f.id,f.county,(f.town||'')+f.name,row.name,paletteById(row.partyId)?.name||'',row.votes,csvRate(row.share),r.totalVotes]);}download(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),levelLabel(state.level)+(template?'数据模板':'投票数据')+'.csv')}
$('downloadVoteTemplate').onclick=()=>exportVoteCSV(true);$('exportVoteData').onclick=()=>exportVoteCSV(false);$('importVoteData').onclick=()=>$('voteCsvFile').click();
let pendingVoteImport=null;
function normalizePlace(s){return simplify(String(s||'')).replace(/臺/g,'台').replace(/选举区/g,'选区').replace(/\s/g,'').replace(/第0+(\d)/g,'第$1')}
function prepareVoteImport(text){
 const raw=ElectionCore.csv(text);if(raw.length<2)throw Error('CSV 至少需要表头和一条数据');if(raw.length>50001)throw Error('一次最多导入 50000 条记录');
 const headers=raw[0].map(s=>normalizePlace(s).replace(/[()（）%]/g,'')),col=(...names)=>headers.findIndex(h=>names.includes(h)),cols={id:col('选区代码','区域代码','id','code'),county:col('县市','county'),region:col('选区','区域','乡镇市区','region'),name:col('候选人','候选人姓名','name'),party:col('政党','党派','party'),votes:col('得票数','票数','votes'),share:col('得票率','share'),total:col('有效票总数','有效票','total')};
 if(cols.id<0&&cols.region<0)throw Error('CSV 需要“选区代码”或“选区”列');if(cols.party<0)throw Error('CSV 需要“政党”列');if(cols.votes<0&&cols.share<0)throw Error('CSV 需要“得票数”或“得票率”列');
 const palette=clone(state.palette),records={},errors=[];let imported=0;
 for(let i=1;i<raw.length;i++){const row=raw[i],get=k=>cols[k]<0?'':(row[cols[k]]||'').trim();if(!get('votes')&&!get('share')&&!get('name')&&!get('party'))continue;try{if(!get('votes')&&!get('share'))throw Error('请填写得票数或得票率');let matches=allLayerItems().filter(f=>get('id')?f.id===get('id'):normalizePlace(f.name)===normalizePlace(get('region'))||normalizePlace(f.county+f.name)===normalizePlace(get('region'))||normalizePlace((f.town||'')+f.name)===normalizePlace(get('region'))||normalizePlace(f.county+(f.town||'')+f.name)===normalizePlace(get('region')));if(get('county'))matches=matches.filter(f=>f.statewide||normalizePlace(f.county)===normalizePlace(get('county')));if(matches.length!==1)throw Error(matches.length?'同名区域需要填写县市或选区代码':'未找到对应区域，请下载当前图层的模板');const f=matches[0],party=simplify(get('party')).replace(/^[“「](.*)[”」]$/,'$1');if(!party)throw Error('政党不能为空');if(party.length>40)throw Error('政党名称不能超过40个字符');const matchedPreset=partyMatch(party);let p=palette.find(p=>normalizePlace(p.name)===normalizePlace(party)||(matchedPreset&&(p.id===matchedPreset.id||partyMatch(p.name)?.id===matchedPreset.id)));if(!p){if(palette.length>=64)throw Error('政党/颜色类别超过64个');const preset=partyMatch(party);p={id:'import-'+palette.length+'-'+Date.now().toString(36),name:party,color:preset?.color||'#607d8b'};palette.push(p)}const record=records[f.id]||(records[f.id]={totalVotes:null,rows:[]}),total=ElectionCore.number(get('total'));if(total!==null){if(record.totalVotes!==null&&record.totalVotes!==total)throw Error('同一区域的有效票总数不一致');record.totalVotes=total;}record.rows.push({name:get('name'),partyId:p.id,votes:ElectionCore.number(get('votes')),share:ElectionCore.number(get('share'),true)});imported++;}catch(e){errors.push(`第 ${i+1} 行：${e.message}`)}}
 for(const [id,r]of Object.entries(records)){try{ElectionCore.validate(r);const result=ElectionCore.summarize(r,state.gradient.groupBy,state.gradient.metric);if(result.status==='invalid')throw Error(result.message)}catch(e){errors.push(`${allLayerItems().find(f=>f.id===id)?.name}：${e.message}`)}}
 if(!imported&&!errors.length)throw Error('没有可导入的数值，请先填写模板');return{palette,records,errors,imported,level:state.level};
}
$('voteCsvFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>10000000)throw Error('CSV 不能超过10MB');pendingVoteImport=prepareVoteImport(await file.text());const p=pendingVoteImport;$('importSummary').textContent=`${p.imported} 条记录，${Object.keys(p.records).length} 个区域。导入会替换这些区域的全部数据，其他区域保留。`;$('importErrors').textContent=p.errors.slice(0,20).join('\n');$('confirmVoteImport').disabled=!!p.errors.length;$('voteImportDialog').showModal();}catch(err){toast(err.message)}finally{e.target.value=''}};
$('cancelVoteImport').onclick=()=>{pendingVoteImport=null;$('voteImportDialog').close()};$('confirmVoteImport').onclick=()=>{const p=pendingVoteImport;if(!p||p.errors.length)return;pushHistory();state.palette=p.palette;Object.assign(state.elections[p.level],p.records);state.fillMode='gradient';$('voteImportDialog').close();pendingVoteImport=null;syncInputs();render();persist();toast('数据已导入，得票着色地图已更新')};

// Village detail level and locally embedded party emblems.
let customLogo='';
function cleanLogo(value){if(value==='')return'';if(typeof value!=='string'||value.length>180000||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value))throw Error('党徽必须是内置的 PNG、JPG 或 WebP 图片');return value}
function logoFor(p){
 if(Object.hasOwn(p,'logo'))return p.logo;
 const id=PARTY_PRESETS.find(x=>x.id===p.id||'party-'+x.id===p.id)?.id||partyMatch(p.name)?.id;
 if(typeof PARTY_LOGOS!=='undefined'&&PARTY_LOGOS[id])return PARTY_LOGOS[id];
 if(typeof SOURCED_PARTY_LOGOS_BY_ID!=='undefined'&&SOURCED_PARTY_LOGOS_BY_ID[id])
  return SOURCED_PARTY_LOGOS_BY_ID[id];
 const name=simplify(String(p.name||'').replace(/^[“「](.*)[”」]$/,'$1')).replace(/臺/g,'台').replace(/^中国台湾少数民族党$/,'中国台湾原住民党');
 return typeof SOURCED_PARTY_LOGOS_BY_NAME!=='undefined'?
  SOURCED_PARTY_LOGOS_BY_NAME[name]||'':'';
}
async function readLogo(file){if(!file)throw Error('请选择图片');if(file.size>2*1024*1024)throw Error('党徽图片不能超过 2 MB');if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(file.type))throw Error('请选择 PNG、JPG、WebP 或 SVG 图片');const url=URL.createObjectURL(file);try{const image=new Image();await new Promise((ok,no)=>{image.onload=ok;image.onerror=()=>no(Error('图片无法读取，请换一张图片'));image.src=url});if(image.naturalWidth>4096||image.naturalHeight>4096||!image.naturalWidth)throw Error('图片尺寸须在 4096 × 4096 以内');const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');if(!ctx)throw Error('浏览器不支持党徽裁剪');
 const scale=Math.max(128/image.naturalWidth,128/image.naturalHeight);
 ctx.clearRect(0,0,128,128);
 ctx.beginPath();ctx.arc(64,64,64,0,Math.PI*2);ctx.closePath();ctx.clip();
 ctx.drawImage(image,(128-image.naturalWidth*scale)/2,(128-image.naturalHeight*scale)/2,image.naturalWidth*scale,image.naturalHeight*scale);
 return cleanLogo(c.toDataURL('image/png'))}catch(e){throw Error(e.message||'无法转换党徽图片')}finally{URL.revokeObjectURL(url)}}
function renderCustomLogo(){$('customLogoPreview').hidden=!customLogo;$('customLogoImage').src=customLogo||''}
$('customPartyLogo').onchange=async e=>{try{customLogo=await readLogo(e.target.files[0]);$('customPartyError').textContent='';renderCustomLogo()}catch(err){e.target.value='';$('customPartyError').textContent=err.message}};
$('removeCustomLogo').onclick=()=>{customLogo='';$('customPartyLogo').value='';renderCustomLogo()};
// Keep the native selects keyboard-accessible, and reuse national option lists on redraw.
function syncGeographyOptions(townSelect,villageSelect,towns,villages,county,town,unit,source,district=''){
 function options(select,all,rows,scope,key,caption,value){
  if(select.scopeKey!==scope||select.scopeSource!==source){
   const list=document.createDocumentFragment();
   list.append(new Option(all,''));
   for(const row of rows)list.append(new Option(caption(row),key(row)));
   select.replaceChildren(list);select.scopeSource=source;select.scopeKey=scope;
  }
  select.value=value||'';select.disabled=select.options.length===1;
  if(select.selectedIndex<0)select.selectedIndex=0;
 }
 const prefix=row=>county?'':row.county+' · ';
 const scope=JSON.stringify([county,district]);
 options(townSelect,'所有乡镇市区',towns,scope,row=>row.townCode||row.id,row=>prefix(row)+(row.town||row.name),town);
 options(villageSelect,'所有村里',villages,scope+town,row=>row.id,row=>prefix(row)+(town?'':row.town+' · ')+row.name,unit);
}
$('canvasVillage').onchange=()=>{
 const unit=data.villages.find(f=>f.id===$('canvasVillage').value);
 state.villageUnit=unit?.id||'';
 if(unit){state.county=unit.county;state.villageTown=unit.townId}
 syncInputs();render();persist();
};
function syncVillageControls(){
 if(!data)return;
 const village=state.level==='villages',town=state.workspaceMode==='free'&&state.level==='towns';
 $('villageTownControls').hidden=!village&&!town;
 $('canvasVillage').hidden=!village;document.querySelector('label[for="canvasVillage"]').hidden=!village;
 $('districtLeaderControls').hidden=true;$('districtLeaders').checked=state.districtLeaders;
 if(!village&&!town)return;
 const towns=data.towns.filter(f=>!state.county||f.county===state.county);
 if(!towns.some(t=>t.id===state.villageTown))state.villageTown='';
 const villages=!village?[]:data.villages.filter(f=>(!state.county||f.county===state.county)&&(!state.villageTown||f.townId===state.villageTown));
 if(!village||data.currentVillageMetadata&&!villages.some(f=>f.id===state.villageUnit))state.villageUnit='';
 syncGeographyOptions($('villageTown'),$('canvasVillage'),towns,villages,state.county,state.villageTown,state.villageUnit,village?data.villages:data.towns);
}
$('villageTown').onchange=()=>{state.villageTown=$('villageTown').value;state.villageUnit='';const town=data?.towns.find(f=>f.id===state.villageTown);if(town)state.county=town.county;syncInputs();render();persist()};
$('districtLeaders').onchange=()=>{state.districtLeaders=$('districtLeaders').checked;renderLabels();persist()};
// Paint geometry stays at village resolution; only annotation follows the scope.
// Use the archive's name/number placement and index for each administrative scope.
// Keep fitted label placements stable across zoom so the index cannot renumber.
function drawVillageLabels(group,items,t,v,interactive=false,exportFont=null){
 group.replaceChildren();
 if(!items.length)return;
 const spec=sceneSpec();
 if(!state.county){
  const layout=(named,transform,font,area,reserve)=>{
   const countyLayout=uniformHistoricalCountyLayout(named,transform,font,area,reserve);
   return countyLayout.length===named.length?countyLayout:labelLayout(named,transform,font);
  };
  return drawLabels(group,data.counties,t,exportFont??spec.font,interactive,true,false,layout);
 }
 if(!state.villageTown)return drawLabels(group,data.towns.filter(f=>f.county===state.county),t,exportFont??spec.font,interactive);
 drawLabels(group,items,t,exportFont??14,interactive,false,false,labelLayout);
}
function moveParty(id,direction){const index=state.palette.findIndex(p=>p.id===id),next=index+direction;if(index<0||next<0||next>=state.palette.length)return;pushHistory();const scroll=$('palette').scrollTop;[state.palette[index],state.palette[next]]=[state.palette[next],state.palette[index]];renderPalette();renderLegend();persist();$('palette').scrollTop=scroll;[...$('palette').children].find(row=>row.dataset.party===id)?.querySelector('.party-drag-handle')?.focus({preventScroll:true})}

let historicalVillageOverlay=null;
const historicalVillageOverlayCache=new Map();
function villageOverlayScope(){
 if(!globalThis.History2022View?.active()||globalThis.History2022View?.villageActive?.()||globalThis.HistoryEarlyWorkspace?.active()||!globalThis.HistoryVillages?.boundaryOverlay)return null;
 const route=History2022View.routeSelection(),town=route.level==='town'?(route.townFocus||(!String(route.focus||'').startsWith('district:')?route.focus||'':'')):'';
 return {office:route.office,year:route.year,ballot:route.electorate||'regional',county:route.county||'',town};
}
function currentHistoricalVillageOverlay(){
 const scope=villageOverlayScope();if(!scope)return null;
 const key=JSON.stringify(scope);
 if(historicalVillageOverlay?.key===key)return historicalVillageOverlay;
 if(historicalVillageOverlayCache.has(key)){historicalVillageOverlay=historicalVillageOverlayCache.get(key);return historicalVillageOverlay}
 historicalVillageOverlay={key,features:[],status:'loading',notes:[]};
 const pending=historicalVillageOverlay;
 HistoryVillages.boundaryOverlay(scope).then(result=>Object.assign(pending,result)).catch(()=>Object.assign(pending,{status:'error'})).finally(()=>{
  historicalVillageOverlayCache.set(key,pending);while(historicalVillageOverlayCache.size>3)historicalVillageOverlayCache.delete(historicalVillageOverlayCache.keys().next().value);
  const current=villageOverlayScope();
  if(current&&JSON.stringify(current)===key&&state.boundaryVisibility?.village===true){historicalVillageOverlay=pending;render()}
 });
 return pending;
}
function appendAdditionalAppearanceBoundaries(group,panelled,items){
 const historical=globalThis.History2022View?.active(),office=boundaryOffice(),election=['council','legislative','provincial-council','national-assembly'].includes(office);
 const selected=historical?History2022View.routeSelection():null;
 const overlay=historical&&state.boundaryVisibility?.village===true?currentHistoricalVillageOverlay():null;
 const villageRows=historical?(overlay?.features||[]):state.boundaryVisibility?.village===true&&state.level!=='villages'&&data.currentVillageMetadata?data.villages:[];
 const electoral=election&&state.level!=='council'&&state.level!=='legislative';
 if(!villageRows.length&&!electoral)return;
 const scoped=rows=>rows.filter(f=>!state.county||f.county===state.county);
 const append=(target,rows,tier)=>{const d=scoped(rows||[]).map(f=>f.d).filter(Boolean).join(' ');if(d)target.append(svgEl('path',{d,fill:'none','vector-effect':'non-scaling-stroke','data-shared-boundary':tier,'pointer-events':'none'}))};
 const add=(target,identity,visible,index)=>{
  // Clip optional overlays to the rendered election scope, including split
  // constituencies. Use the existing feature geometry, never infer a split.
  if(!visible?.length)return;
  const clipId='appearance-boundary-clip-'+index,clip=svgEl('clipPath',{id:clipId});for(const f of visible)if(f.d)clip.append(svgEl('path',{d:f.d,'clip-rule':'evenodd',style:'fill:black'}));
  const clipped=svgEl('g',{'clip-path':'url(#'+clipId+')','pointer-events':'none'});
  if(villageRows.length)append(clipped,villageRows,'villages');
  if(electoral){const source=historical?(office==='council'?History2022View.features():History2022View.legislativeFeatures()):data[office];append(clipped,(source||[]).filter(f=>!identity||featureElectorate(f)===identity),office==='council'?'council':'legislative')}
  if(clipped.childElementCount)target.append(clip,clipped);
 };
 if(panelled){let i=0;for(const p of identityPanelLayouts()){const g=svgEl('g',{transform:transformOf(p.t),'data-electorate':p.identity});add(g,p.identity,p.items,i++);if(g.childElementCount)group.append(g)}}else add(group,selected?.electorate==='regional'?'regional':null,items,0);
}
function renderTownBorders(group=$('townBorders'),coasts=null){
 group.replaceChildren();if(freeCountyOverview()||focusedCanvasArea()||historicalMapFocus())return;
 if(typeof History2022View!=='undefined'&&History2022View.active()&&History2022View.isConstituencyTownMap?.())return;
 const historicLegislative=typeof History2022View!=='undefined'&&History2022View.active()&&(['legislative','provincial-council'].includes(History2022View.office())||History2022View.office()==='national-assembly'&&History2022View.year()===1996);
 if(!historicLegislative&&!['counties','legislative','council','villages'].includes(state.level)&&!mayorTownBoundaryOverlay())return;
 if(identityPanelsActive()){
  for(const panel of identityPanelLayouts()){
   if(panel.townLevel)continue;
   const layer=svgEl('g',{'data-electorate':panel.identity,transform:transformOf(panel.t)});
   if(coasts){const shore=svgEl('g',{transform:transformOf(panel.t)});appendCanvasBorders(layer,shore,'towns','regional',false,'town');coasts.append(shore)}
   else appendSharedBorders(layer,'towns');
   group.append(layer);
  }
 }else if(coasts)appendCanvasBorders(group,coasts,'towns','regional',state.level==='villages','town');
 else appendSharedBorders(group,'towns','regional',state.level==='villages');
}
for(const [tier,id] of Object.entries(boundaryToggleIds))$(id).onchange=()=>{pushHistory();state.boundaryVisibility={...state.boundaryVisibility,[tier]:$(id).checked};if(tier==='town')state.showTownBoundaries=$(id).checked;if(tier==='village'&&!globalThis.History2022View?.villageActive?.()&&!globalThis.HistoryByElection?.active()&&!globalThis.HistoryEarlyWorkspace?.active())render();else applyBorders();persist()};

$('electorate').onchange=()=>{pushHistory();state.electorate[state.level]=$('electorate').value;syncInputs();render();persist()};

function freeOverviewFeatures(county){
 let features;
 if(regionalLegislativeOnly())features=(data.legislative||[]).filter(f=>featureElectorate(f)==='regional');
 else if(state.level==='towns')features=data.towns;
 else if(legislativeFourPanelsActive())features=[...allLayerItems().filter(f=>featureElectorate(f)==='regional'),...LEGISLATIVE_FREE_ORDER.slice(1).flatMap(legislativeTownItems)];
 else features=allLayerItems();
 return features.filter(f=>!county||f.county===county);
}
function freeOverviewCounts(county){const counts={};for(const f of freeOverviewFeatures(county)){const id=featureFillId(f);if(id)counts[id]=(counts[id]||0)+1}return counts}
function freeCountyColor(county){const counts=freeOverviewCounts(county),max=Math.max(0,...Object.values(counts));if(!max)return UNPAINTED_MAP_COLOR;const leaders=Object.keys(counts).filter(id=>counts[id]===max);return seatTiePatternFill(leaders.map(id=>({id,color:paletteById(id)?.color||'#738772'})))}
