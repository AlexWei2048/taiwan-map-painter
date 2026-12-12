'use strict';
// Subarea forecasts have their own records, keyed by district and township.
function localPredictionActive(){return state.workspaceMode==='prediction'&&state.fillMode==='prediction'&&state.predictionOffice==='mayor'&&state.level==='towns'&&['town','overlay'].includes(state.predictionScale)}
function localParentDistrict(){const chosen=directoryDistrictById.get(state.predictionRegion);return chosen&&chosen.type===state.predictionOffice&&(!state.county||chosen.county===state.county)?chosen:predictionDistricts()[0]}
const localMayorFeatureCache=new Map();
let nationwideCouncilLocalFeatures=null,loadingTownAreas=null;
function councilTownAreas(){return typeof TOWN_PREDICTION_AREAS==='undefined'?{}:TOWN_PREDICTION_AREAS}
function ensureTownPredictionAreas(){
 if(typeof TOWN_PREDICTION_AREAS!=='undefined')return Promise.resolve(true);
 if(loadingTownAreas)return loadingTownAreas;
 const loadScript=attempt=>new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='town-areas.js?v=20261031-complete-winners-v16'+(attempt?'&retry='+Date.now()+'-'+attempt:'');
  script.onload=()=>{
   if(typeof TOWN_PREDICTION_AREAS==='undefined')return reject(Error('议员乡镇地图脚本没有提供地图资料'));
   nationwideCouncilLocalFeatures=null;
   resolve(true);
   if(data&&localPredictionActive()&&state.predictionOffice==='council'){
    try{render()}catch(error){console.error('议员乡镇地图渲染失败',error)}
   }
  };
  script.onerror=()=>{script.remove();reject(Error('议员乡镇地图脚本下载失败'))};
  document.body.append(script);
 });
 loadingTownAreas=(async()=>{
  let lastError;
  for(let attempt=0;attempt<3;attempt++){
   try{return await loadScript(attempt)}catch(error){
    lastError=error;console.warn('议员乡镇地图载入尝试 '+(attempt+1)+'/3 失败',error);
    if(attempt<2)await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
   }
  }
  throw Error('议员乡镇地图载入失败（已重试3次）：'+(lastError?.message||'网络连接异常'));
 })().catch(error=>{loadingTownAreas=null;toast(error.message);return false});
 return loadingTownAreas;
}
function fullCouncilLocalFeatures(){if(!nationwideCouncilLocalFeatures)nationwideCouncilLocalFeatures=Object.values(councilTownAreas()).flat();return nationwideCouncilLocalFeatures}
// Nationwide forecasts preserve the saved district IDs of each municipality or township.
function localPredictionItems(){
 if(!data)return[];
 const d=localParentDistrict();
 if(!d)return[];
 if(d.type==='council'){const features=state.county?(councilTownAreas()[d.id]||[]):fullCouncilLocalFeatures();const kind=state.county?'all':councilVisibleIdentity();return kind==='all'?features:features.filter(f=>f.electorate===kind)}
 const districts=state.county?[d]:predictionDistricts();
 return districts.flatMap(m=>{
  if(!localMayorFeatureCache.has(m.id))localMayorFeatureCache.set(m.id,data.towns.filter(f=>f.county===m.county).map(f=>({...f,townId:f.id,parentDistrictId:m.id,scope:f.name,partial:false})));
  return localMayorFeatureCache.get(m.id);
 });
}
// The editor and CSV records still operate on the selected electoral district.
function localDistrictItems(d=localParentDistrict()){
 if(!data||!d)return[];
 if(d.type==='council')return councilTownAreas()[d.id]||[];
 if(!localMayorFeatureCache.has(d.id))localMayorFeatureCache.set(d.id,data.towns.filter(f=>f.county===d.county).map(f=>({...f,townId:f.id,parentDistrictId:d.id,scope:f.name,partial:false})));
 return localMayorFeatureCache.get(d.id);
}
function localRecord(d,f){return state.localPredictions[d.id]?.[f.townId]||{estimates:{},leaderId:'',totalVotes:null}}
function localPredictionComplete(f){const r=localMapResult(f);return r.status==='winner'&&(state.predictionDisplay==='candidateVote'||!r.partial)||r.status==='tie'}
function localMapResult(f){const d=directoryDistrictById.get(f.parentDistrictId);return d?TownPredictionCore.summary(directoryCandidates(d),localRecord(d,f),state.predictionDisplay,state.localDisplayCandidate,true):{status:'missing',message:'没有对应选区'}}
function predictionMapResult(f){const result=localPredictionActive()?localMapResult(f):predictionDistrictVoteTie(predictionDistrictFor(f))||predictionDisplayResult(predictionDistrictFor(f));return result??{status:'missing',message:'该选区尚无可用的预测数据'}}
function localDisplayOptions(){return [['composition','预测胜负'],['topVote','预测得票']]}
const districtDisplayOptions=displayOptions;displayOptions=function(){return localPredictionActive()?localDisplayOptions():districtDisplayOptions()};
const districtUsesVoteDisplay=predictionUsesVoteDisplay;predictionUsesVoteDisplay=function(){return districtUsesVoteDisplay()};
const districtUsesGradient=predictionUsesGradient;predictionUsesGradient=function(){return districtUsesGradient()};
const districtIsVotes=predictionIsVotes;predictionIsVotes=function(){return localPredictionActive()?state.predictionDisplay==='candidateVote'&&state.predictionVoteMetric==='votes':districtIsVotes()};
function predictionLegendCountUnit(){if(state.predictionOffice==='mayor')return mayorLegendUnit();if(localPredictionActive())return'乡镇市区';return predictionUsesVoteDisplay()?'区':'席'}
const districtForMap=predictionDistrictFor;predictionDistrictFor=function(f){return localPredictionActive()?directoryDistrictById.get(f.parentDistrictId):districtForMap(f)};
const districtMapFill=predictionFill;predictionFill=function(f){if(mayorTownBoundaryOverlay())return'#edf1e9';if(!localPredictionActive())return districtMapFill(f);const r=localMapResult(f);if(r.status==='tie')return seatTiePatternFill(predictionTieColors(r.leaders));if(r.status!=='winner')return'#edf1e9';const p=predictionParty(r.party);return predictionMarginMode()?ElectionCore.marginShade(p.color,r.marginShare??0):predictionUsesGradient()?ElectionCore.shade(p.color,r.value,predictionDomain().min,predictionDomain().max,predictionIsVotes()?'votes':'share'):p.color};
const districtPartyCounts=predictionPartyCounts;predictionPartyCounts=function(){if(councilCountyOverview())return councilCountySeatCounts('');if(townshipCountyOverview())return townshipCountySeatCounts('');if(mayorTownBoundaryOverlay())return{};if(!localPredictionActive())return districtPartyCounts();const counts={};for(const f of localPredictionItems()){const r=localMapResult(f);if(r.status==='winner'){const p=predictionParty(r.party);counts[p.id]=(counts[p.id]||0)+1}}return counts};
const districtDomain=predictionDomain;predictionDomain=function(){
 if(!localPredictionActive())return districtDomain();
 if(predictionMarginMode())return{min:0,max:30};
 const min=Number(state.gradient.min)||0;
 const auto=predictionIsVotes()?Math.max(1,...localPredictionItems().map(f=>{const r=localMapResult(f);return r.status==='winner'?r.value:0})):100;
 return{min,max:state.gradient.max===null?Math.max(min+1,auto):state.gradient.max};
};
const districtLegendCaption=predictionLegendCaption;predictionLegendCaption=function(){if(!localPredictionActive())return districtLegendCaption();const d=localParentDistrict(),name=Object.fromEntries(localDisplayOptions())[state.predictionDisplay],c=candidateById.get(state.localDisplayCandidate);return (predictionMarginMode()?(state.predictionDisplay==='partyTop'?'最高票政党':'最高票者'):name)+(state.predictionDisplay==='candidateVote'&&c?'：'+candidateDisplayName(c):'')+(predictionMarginMode()?'；领先差距（百分点），按1、5、10、15、20、25、30以上分档':'')+(d?.type==='council'?'；乡镇市区得票不表示独立当选席次':'；乡镇胜负不等同县市最终当选')};
const districtRegionDetail=predictionRegionDetail;predictionRegionDetail=function(f){if(mayorTownBoundaryOverlay())return'点击县市，进入乡镇市区预测';if(!localPredictionActive())return districtRegionDetail(f);const r=localMapResult(f);return(r.status==='winner'?(r.candidate?candidateDisplayName(r.candidate)+' · ':'')+r.party+(predictionUsesGradient()?' · '+predictionMetricLabel(r)+(predictionMarginMode()?' · '+predictionMarginLabel(r):r.partial?' · 仅根据已填写候选人':''):' · 预测胜出'):r.message)+(f.partial?' · 仅本选区覆盖部分':'')};
const districtDecorations=renderPredictionDecorations;renderPredictionDecorations=function(){if(localPredictionActive())$('predictionPatterns').replaceChildren();else districtDecorations()};
const districtUpdateBrush=updateBrush;updateBrush=function(){if(freeCountyOverview()){$('brushName').textContent='点击县市进入地图填色';return}if(councilCountyOverview()){$('brushName').textContent='点击县市进入议员预测';return}if(townshipCountyOverview()||mayorTownBoundaryOverlay()){$('brushName').textContent='点击县市进入乡镇市区预测';return}if(localPredictionActive())$('brushName').textContent='乡镇市区预测 · 点击地区填写'+(state.predictionOffice==='mayor'?'胜负与得票':'本选区候选人的得票');else districtUpdateBrush()};
const districtUpdateProgress=updateProgress;updateProgress=function(){districtUpdateProgress();const districtCountyChange=$('county').onchange;$('county').onchange=()=>{
 if(mayorTownBoundaryOverlay()){
  pushHistory();state.county=$('county').value;state.predictionRegion='';state.localTown='';
  state.predictionDisplay='composition';state.localPredictionDisplay='composition';
  syncInputs();render();persist();return;
 }
 if(!localPredictionActive())return districtCountyChange();state.county=$('county').value;state.predictionRegion='';const d=localParentDistrict();if(!d)return;state.predictionRegion=d.id;state.localTown='';if(d.type==='council')state.electorate.council=DistrictCore.identity(d);syncInputs();render();persist()};
const districtDisplayChange=$('predictionDisplay').onchange;$('predictionDisplay').onchange=()=>{if(localPredictionActive())state.localPredictionDisplay=$('predictionDisplay').value==='composition'?'composition':state.predictionCandidateScope==='candidateVote'?'candidateVote':'topVote';districtDisplayChange()};
if(localPredictionActive()){state.predictionDisplay=normalizeVoteDisplay(state.localPredictionDisplay||'composition',true);const d=localParentDistrict();$('scopeTitle').textContent=(state.county||'全台')+' · '+(state.county&&d?.type==='council'?shortDirectoryName(d)+' · ':'')+'2026'+directoryOfficeName[state.predictionOffice]+'乡镇市区预测'}};
function applyLocalScale(scale){
 if(state.predictionOffice==='council')return; 
 if(scale==='overlay'&&state.predictionOffice==='mayor'){
  pushHistory();state.predictionScale='overlay';state.level='towns';
  state.predictionDisplay='composition';state.localPredictionDisplay='composition';state.gradient.min=0;state.gradient.max=null;
  state.gradient.marginManual=false;erase=false;
  syncInputs();render();persist();return;
 }
 pushHistory();state.predictionScale=scale;if(scale==='town'&&state.predictionOffice==='council')ensureTownPredictionAreas();state.gradient.min=0;state.gradient.max=null;state.gradient.marginManual=false;if(scale==='town'){const d=localParentDistrict();if(!d)return;state.predictionRegion=d.id;if(d.type==='mayor')state.level='towns';else{state.level='council';state.electorate.council=DistrictCore.identity(d)}state.predictionDisplay=d.type==='mayor'?'composition':'topVote';state.localPredictionDisplay=state.predictionDisplay}else{state.level={mayor:'counties',council:'council',township:'towns'}[state.predictionOffice];state.predictionDisplay='composition'}erase=false;syncInputs();render();persist()}
const districtEnterPrediction=enterPrediction;enterPrediction=function(office=state.predictionOffice){if(office!==state.predictionOffice)state.predictionScale='district';districtEnterPrediction(office)};
const districtOpenPrediction=openPredictionDistrict;openPredictionDistrict=function(d){state.predictionScale='district';districtOpenPrediction(d)};
const districtOpenRegion=openPredictionRegion;openPredictionRegion=function(f){
 if(townshipCountyOverview()||councilCountyOverview()){
  pushHistory();state.county=f.county||f.name;
  state.predictionRegion=predictionDistricts()[0]?.id||'';state.localTown='';
  syncInputs();render();persist();return;
 }
 if(mayorTownBoundaryOverlay()){
  pushHistory();state.county=f.county||f.name;
  const district=predictionDistricts().find(d=>d.county===state.county);
  state.predictionRegion=district?.id||'';state.localTown='';
  state.predictionDisplay='composition';state.localPredictionDisplay='composition';
  syncInputs();render();persist();return;
 }
 if(localPredictionActive())openLocalForecast(f);else districtOpenRegion(f);
};
const districtFocusReference=focusReferenceDistrict;focusReferenceDistrict=function(d){if(localPredictionActive()&&state.predictionOffice==='council'){state.predictionRegion=d.id;state.county=d.county;state.electorate.council=DistrictCore.identity(d);syncInputs();render();persist();$('canvas').scrollIntoView({behavior:'smooth',block:'center'})}else districtFocusReference(d)};
const districtSyncControls=syncPredictionControls;let localSyncing=false;
syncPredictionControls=function(){const scale=localPredictionActive()?'town':'district';if($('predictionDisplay').dataset.scale!==scale){delete $('predictionDisplay').dataset.office;$('predictionDisplay').dataset.scale=scale}const incomplete=$('onlyIncomplete').checked;if(localPredictionActive())$('onlyIncomplete').checked=false;districtSyncControls();$('onlyIncomplete').checked=incomplete;syncLocalControls()};
function syncLocalControls(){if(localSyncing||!$('predictionScale'))return;localSyncing=true;
 const capable=state.workspaceMode==='prediction'&&state.fillMode==='prediction'&&['mayor','council'].includes(state.predictionOffice),active=localPredictionActive();
 $('predictionScaleBox').hidden=!capable||state.predictionOffice==='council';
 if(councilCountyOverview())$('councilViewScopeBox').hidden=true;
 const scaleSelect=$('predictionScale'),mayor=state.predictionOffice==='mayor';
 scaleSelect.querySelector('option[value="'+(mayor?'town':'overlay')+'"]')?.remove();
 const desired=mayor?'overlay':'town';
 if(!scaleSelect.querySelector('option[value="'+desired+'"]'))scaleSelect.add(new Option('乡镇市区',desired));
 scaleSelect.value=mayor&&(mayorTownBoundaryOverlay()||active)?'overlay':active?'town':'district';
 // Use the same destinations to determine visibility and handle navigation.
 if(state.workspaceMode!=='history'){for(const [id,all] of [['returnTaiwanMap',true],['returnParentMap',false]])$(id).hidden=!editableMapReturnTarget(state,all);}
 $('localForecastControls').hidden=!active;$('localCandidateControl').hidden=state.predictionDisplay!=='candidateVote';$('predictionCandidateScopeBox').hidden=state.predictionDisplay==='composition';$('predictionCandidateScope').value=state.predictionDisplay==='candidateVote'?'candidateVote':'topVote';$('localForecastHelp').hidden=!active;$('onlyIncomplete').closest('label').hidden=active;document.querySelector('.prediction-step').textContent=councilCountyOverview()?'点击县市进入该县市的议员预测。':townshipCountyOverview()||mayorTownBoundaryOverlay()?'点击县市进入乡镇市区预测，再逐个填写。':active?'点选乡镇市区，填写胜负与得票。':'点击地图填写预测；手动选当选者或录入得票。';if(active)$('electorateControls').hidden=true;if(active&&state.predictionOffice==='council')ensureTownPredictionAreas();
 $('editPrediction').textContent=active?'填写所选乡镇预测':'填写所选区预测';$('nextPrediction').textContent=active?'下一个未完成乡镇 →':'下一个未完成选区 →';$('openElectionDirectory').textContent=active?'查看本选区候选人':'查看所选区候选人';
 const selected=active&&data?localParentDistrict():null;
 if(active&&!selected){$('editPrediction').disabled=true;}
 if(selected){const d=selected,features=localDistrictItems(d),townSelect=$('localTownSelect'),old=state.localTown||townSelect.value;syncPredictionOptions(townSelect,features.map(f=>[f.townId,f.scope||f.name]));if(features.some(f=>f.townId===old))townSelect.value=old;state.localTown=townSelect.value;
 const select=$('localCandidate'),cs=directoryCandidates(d);if(!cs.some(c=>c.id===state.localDisplayCandidate))state.localDisplayCandidate=cs[0]?.id||'';syncPredictionOptions(select,cs.map(c=>[c.id,(c.number==='待补'?'号次待补':c.number+'号')+' · '+candidateDisplayName(c)]));select.value=state.localDisplayCandidate;
 const visibleFeatures=!state.county&&state.predictionOffice==='mayor'?localPredictionItems():features;
  const usable=visibleFeatures.filter(localPredictionComplete).length,recorded=visibleFeatures.filter(f=>{const parent=directoryDistrictById.get(f.parentDistrictId);return parent&&(Object.keys(localRecord(parent,f).estimates||{}).length||localRecord(parent,f).leaderId)}).length;
  const scope=!state.county&&state.predictionOffice==='mayor'?'全台':'本选区';
  $('predictionCoverage').textContent=`${scope}已完成 ${usable}/${visibleFeatures.length} 个乡镇市区 · 已录入 ${recorded} 个`;
  $('predictionSeatSummary').replaceChildren();$('predictionProgressBar').value=visibleFeatures.length?Math.round(100*usable/visibleFeatures.length):0;
  $('predictionProgressText').textContent=`${$('predictionProgressBar').value}%`;
  $('localForecastHelp').textContent=!state.county&&state.predictionOffice==='mayor'?'全台地图按各乡镇市区已保存的县市长预测胜负或得票着色；点击任何乡镇市区可直接修改。编辑器下拉选项对应当前选择的县市。':d.type==='mayor'?'各乡镇沿用本县市的县市长候选人；乡镇胜出与县市最终当选分别保存。':'各乡镇仅录入当前议员选区候选人的得票；跨选区乡镇只显示本选区部分，高票不代表独立分配席次。';
  $('editPrediction').disabled=!features.length;syncPredictionNextButton(features,localPredictionComplete,'乡镇');
 }
 localSyncing=false;
}
const districtSyncWorkspace=syncWorkspace;syncWorkspace=function(){districtSyncWorkspace();syncLocalControls()};
$('predictionScale').onchange=()=>applyLocalScale($('predictionScale').value);
function editableMapReturnTarget(project,allCounties=false){
 if(project.workspaceMode==='history')return null;
 if(project.workspaceMode==='free'){
  if(!project.county&&!project.villageTown)return null;
  return {county:!allCounties&&['villages','towns'].includes(project.level)&&project.villageTown?project.county:'',level:project.level};
 }
 const free=false,root=({council:'council',township:'towns'}[project.predictionOffice]||'counties');
 const county=!allCounties&&project.level!=='counties'&&(free||project.predictionScale!=='district')?project.county:'';
 if(project.county===county&&project.level===root&&(free||project.predictionScale==='district'))return null;
 return {county,level:root};
}
function returnEditableMap(allCounties=false){
 const target=editableMapReturnTarget(state,allCounties);if(!target)return;
 const free=state.workspaceMode==='free';
 pushHistory();state.county=target.county;state.level=target.level;state.predictionRegion='';state.localTown='';state.villageTown=free&&!allCounties&&state.level==='villages'&&state.villageUnit?state.villageTown:'';state.villageUnit='';
 if(!free){state.showTownBoundaries=false;state.predictionScale='district';state.predictionDisplay='composition';state.localPredictionDisplay='composition'}
 $('tooltip').hidden=true;syncInputs();render();persist();
}
$('returnTaiwanMap').onclick=()=>returnEditableMap(true);
$('returnParentMap').onclick=()=>returnEditableMap(false);
const districtSelectRegion=$('predictionRegion').onchange;$('predictionRegion').onchange=()=>{if(!localPredictionActive())return districtSelectRegion();const d=directoryDistrictById.get($('predictionRegion').value);if(!d)return;state.predictionRegion=d.id;if(state.county)state.county=d.county;if(d.type==='council')state.electorate.council=DistrictCore.identity(d);state.localTown='';syncInputs();render();persist()};
const districtEditClick=$('editPrediction').onclick;$('editPrediction').onclick=()=>{if(!localPredictionActive())return districtEditClick();const f=localDistrictItems().find(f=>f.townId===$('localTownSelect').value);if(f)openLocalForecast(f)};
const districtNextClick=$('nextPrediction').onclick;$('nextPrediction').onclick=()=>{if(!localPredictionActive())return districtNextClick();const f=predictionNextUnfinished(localDistrictItems(),localPredictionComplete);if(f)openLocalForecast(f)};
$('localTownSelect').onchange=()=>{state.localTown=$('localTownSelect').value;persist()};$('localCandidate').onchange=()=>{state.localDisplayCandidate=$('localCandidate').value;render();persist()};
let localEditFeature=null,localEditDistrict=null,localDraft={estimates:{}};
function openLocalForecast(f){const d=directoryDistrictById.get(f.parentDistrictId);if(!d)return;localEditFeature=f;localEditDistrict=d;state.predictionRegion=d.id;state.localTown=f.townId;syncLocalControls();$('predictionRegion').value=d.id;$('localTownSelect').value=f.townId;localDraft=clone(localRecord(d,f));$('localDialogTitle').textContent=d.county+' · '+f.name;$('localDialogScope').textContent=shortDirectoryName(d)+' · '+(f.partial?'本乡镇在当前选区内的部分范围':'本乡镇范围')+' · '+directoryOfficeName[d.type];$('localDialog').classList.toggle('council-local',d.type==='council');$('localDialog').querySelector('.data-help').textContent=d.type==='mayor'?'选择得票模式后，填写票数或得票率，即可自动确定最高票者；手动模式可指定胜出者。' :'预测胜负可指定本乡镇预计领先者（不代表议员在此独立当选）；预测得票须选择得票数或得票率其中一种。';$('localNote').value=localDraft.note||'';syncLocalVoteMode();renderLocalRows();$('localDialog').showModal();persist()}
function syncLocalVoteMode(){
 const numeric=state.predictionDisplay!=='composition';
 $('localUseVoteData').checked=numeric;
 $('localUseVoteData').closest('label').hidden=localEditDistrict?.type!=='mayor';
 $('localDialog').classList.toggle('numeric-entry',numeric);
}
$('localUseVoteData').onchange=()=>{
 const numeric=$('localUseVoteData').checked;
 pushHistory();state.predictionDisplay=numeric?'topVote':'composition';state.localPredictionDisplay=state.predictionDisplay;state.gradient.min=0;state.gradient.max=null;state.gradient.marginManual=false;
 syncLocalVoteMode();render();persist();updateLocalPreview()
};
function renderLocalRows(){syncLocalVoteMode();const root=$('localRows');root.replaceChildren();for(const c of directoryCandidates(localEditDistrict)){const tr=document.createElement('tr'),td=document.createElement('td');td.className='local-leader-cell';const radio=document.createElement('input');radio.type='radio';radio.name='local-leader';radio.checked=localDraft.leaderId===c.id;radio.setAttribute('aria-label',localEditDistrict?.type==='council'?'预测'+candidateDisplayName(c)+'在本乡镇领先':'预测'+candidateDisplayName(c)+'胜出');radio.onchange=()=>{localDraft.leaderId=c.id;updateLocalPreview()};td.append(radio);const name=dirText('td',(c.number==='待补'?'待补':c.number+'号')+' · '+candidateDisplayName(c));tr.append(td,name,candidatePartyCell(c));for(const key of ['votes','share']){const cell=document.createElement('td'),input=document.createElement('input');input.type='number';input.min='0';input.step=key==='votes'?'1':'0.01';if(key==='share')input.max='100';input.inputMode=key==='votes'?'numeric':'decimal';input.value=localDraft.estimates?.[c.id]?.[key]??'0';input.onfocus=()=>{if(input.value==='0')input.select()};input.setAttribute('aria-label',candidateDisplayName(c)+(key==='votes'?'预测得票数':'预测得票率'));input.oninput=()=>{localDraft.estimates||={};const e=localDraft.estimates[c.id]||(localDraft.estimates[c.id]={votes:null,share:null});e[key]=input.value;updateLocalPreview()};cell.append(input);tr.append(cell)}root.append(tr)}updateLocalPreview()}
function readLocalDraft(){
 const cs=directoryCandidates(localEditDistrict);
 try{
  const sum=PredictionCore.tallyVotes(cs.map(c=>localDraft.estimates?.[c.id]?.votes));
  localDraft.totalVotes=sum.total;
  $('localTotalVotes').value=sum.total===null?'—':String(sum.total);
  $('localTotalStatus').textContent=sum.total===null?'仅填写得票率时无法计算有效票总数':sum.complete?'全部候选人票数已汇总':'已填写票数合计，尚未填齐全部候选人';
 }catch(e){$('localTotalVotes').value='—';$('localTotalStatus').textContent='得票数有误，请检查';throw e}
 localDraft.note=$('localNote').value;return localDraft
}
function updateLocalPreview(){const cs=directoryCandidates(localEditDistrict);let r;try{r=TownPredictionCore.summary(cs,readLocalDraft(),state.predictionDisplay,state.localDisplayCandidate,true)}catch(e){r={status:'invalid',message:e.message}}$('localError').textContent=r.status==='invalid'?r.message:'';$('localPreview').textContent=r.status==='winner'?(state.predictionDisplay==='composition'?'预测胜出：':state.predictionDisplay==='partyTop'?'最高票政党：':'最高票者：')+(state.predictionDisplay==='partyTop'?r.party:candidateDisplayName(r.candidate)+' · '+r.party)+(state.predictionDisplay==='composition'?'':' · '+predictionMetricLabel(r)+(predictionMarginMode()?' · '+predictionMarginLabel(r):r.partial?'（仅按已填写候选人计算）':'')):r.message;$('localPreview').classList.toggle('form-error',r.status==='invalid')}
function saveLocalForecast(next=false){try{const d=localEditDistrict,f=localEditFeature;const draft=readLocalDraft();const r=TownPredictionCore.validate(directoryCandidates(d),draft,true);pushHistory();state.localPredictions[d.id]||={};const {completeVotes,completeShares,denominator,...stored}=r;stored.updatedAt=new Date().toISOString();if(stored.leaderId||Object.keys(stored.estimates).length)state.localPredictions[d.id][f.townId]=stored;else delete state.localPredictions[d.id][f.townId];$('localDialog').close();render();persist();if(next){const items=localDistrictItems(d),index=items.findIndex(x=>x.townId===f.townId),target=items[(index+1)%items.length];if(target)openLocalForecast(target)}else {const result=localMapResult(f);toast(result.status==='winner'?(state.predictionDisplay==='candidateVote'?'指定候选人得票已保存，乡镇地图已更新':result.partial?'乡镇得票已保存，地图显示目前已填写候选人中的最高票者':'乡镇得票已保存，地图已更新'):'乡镇得票已保存；当前没有可显示的数据，地图暂不着色')}}catch(e){$('localError').textContent=e.message}}
$('localNote').oninput=()=>localDraft.note=$('localNote').value;$('closeLocalDialog').onclick=()=>$('localDialog').close();$('cancelLocal').onclick=()=>$('localDialog').close();$('saveLocal').onclick=()=>saveLocalForecast();$('saveLocalNext').onclick=()=>saveLocalForecast(true);$('clearLocal').onclick=()=>{localDraft={estimates:{},leaderId:'',totalVotes:null,note:''};$('localNote').value='';renderLocalRows()};
$('aggregateLocalVotes').onclick=()=>{try{const d=localParentDistrict(),result=TownPredictionCore.aggregate(directoryCandidates(d),state.localPredictions[d.id]||{},localDistrictItems(d).map(f=>f.townId));pushHistory();const previous=state.predictions[d.id]||{winners:[],note:'',method:'manual'};state.predictions[d.id]={...previous,estimates:result.estimates,updatedAt:new Date().toISOString()};render();persist();toast('已将完整乡镇票数汇总到选区；请在选区总览核对当选选择')}catch(e){toast(e.message)}};
function localCSVRows(template=false){const d=localParentDistrict(),rows=[['选区ID','乡镇市区ID','县市','乡镇市区','候选人ID','号次','姓名','政党','预测胜出','预测得票数','预测得票率(%)','有效票总数']];for(const f of localDistrictItems(d))for(const c of directoryCandidates(d)){const r=template?null:localRecord(d,f),e=r?.estimates?.[c.id];rows.push([d.id,f.townId,d.county,f.scope||f.name,c.id,c.number,candidateDisplayName(c),c.party,r?.leaderId===c.id?'是':'',e?.votes??'',e?.share??'',r?.totalVotes??''])}return rows}
function exportLocalCSV(template=false){download(new Blob(['\uFEFF'+localCSVRows(template).map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),localParentDistrict().county+'_'+directoryOfficeName[state.predictionOffice]+'_乡镇市区'+(template?'预测模板':'预测')+'.csv')}
$('downloadLocalTemplate').onclick=()=>exportLocalCSV(true);$('exportLocalCSV').onclick=()=>exportLocalCSV();$('importLocalCSV').onclick=()=>$('localCSVFile').click();
function prepareLocalImport(text){const rows=ElectionCore.csv(text);if(rows.length<2||rows.length>20001)throw Error('请使用乡镇预测模板，最多20000条候选人记录');const header=rows[0],ix=name=>header.indexOf(name),columns={district:ix('选区ID'),town:ix('乡镇市区ID'),candidate:ix('候选人ID'),leader:ix('预测胜出')>=0?ix('预测胜出'):ix('当地胜出'),votes:ix('预测得票数'),share:ix('预测得票率(%)'),total:ix('有效票总数')};if(['district','town','candidate','votes','share'].some(k=>columns[k]<0))throw Error('请保留模板中的选区ID、乡镇ID、候选人ID和预测列');const d=localParentDistrict(),allowedTowns=new Set(localDistrictItems(d).map(f=>f.townId)),cs=directoryCandidates(d),ids=new Set(cs.map(c=>c.id)),records={},seen=new Map();for(let i=1;i<rows.length;i++){const row=rows[i],get=k=>columns[k]<0?'':String(row[columns[k]]||'').trim();if(row.every(v=>!String(v).trim()))continue;if(get('district')!==d.id||!allowedTowns.has(get('town'))||!ids.has(get('candidate')))throw Error('第'+(i+1)+'行不属于当前选区的乡镇或候选人');const town=get('town'),cid=get('candidate');if(!seen.has(town))seen.set(town,new Set());if(seen.get(town).has(cid))throw Error('第'+(i+1)+'行候选人在同一乡镇重复');seen.get(town).add(cid);const r=records[town]||(records[town]={estimates:{},leaderId:'',totalVotes:null}),yes=get('leader');if(yes&&!['是','否','1','0'].includes(yes))throw Error('预测胜出请填“是”、留空或“否”');if(['是','1'].includes(yes)){if(d.type!=='mayor'||r.leaderId)throw Error('每个乡镇最多指定一位县市长胜出者；议员只填写得票');r.leaderId=cid}const votes=PredictionCore.number(get('votes')),share=PredictionCore.number(get('share'),true),total=PredictionCore.number(get('total'));if(votes!==null||share!==null)r.estimates[cid]={votes,share};if(total!==null){if(r.totalVotes!==null&&r.totalVotes!==total)throw Error('同一乡镇有效票总数不一致');r.totalVotes=total}}
 for(const [town,r]of Object.entries(records)){if(seen.get(town).size!==cs.length)throw Error('请保留每个待导入乡镇的完整候选人名单');records[town]=TownPredictionCore.validate(cs,r,d.type==='mayor')}if(!Object.values(records).some(r=>r.leaderId||Object.keys(r.estimates).length))throw Error('没有可导入的预测值');return{districtId:d.id,records}}
$('localCSVFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>8000000)throw Error('乡镇预测CSV不能超过8MB');const {districtId,records}=prepareLocalImport(await file.text());pushHistory();state.localPredictions[districtId]||={};for(const [town,r]of Object.entries(records)){const {completeVotes,completeShares,denominator,...stored}=r;stored.updatedAt=new Date().toISOString();state.localPredictions[districtId][town]=stored}render();persist();toast('已导入'+Object.keys(records).length+'个乡镇预测')}catch(error){toast(error.message)}finally{e.target.value=''}};
// Toolbar CSV actions follow the active scale; local templates carry stable candidate and township IDs.
const districtExportCSV=exportPredictionCSV;exportPredictionCSV=function(template=false){if(localPredictionActive())exportLocalCSV(template);else districtExportCSV(template)};
const districtImportButton=$('importPredictions').onclick;$('importPredictions').onclick=()=>localPredictionActive()?$('localCSVFile').click():districtImportButton();
const planButtons=document.querySelectorAll('.header-menu .menu-popover button');for(const button of planButtons)if(button.textContent==='导入预测表格 CSV')button.onclick=()=>localPredictionActive()?$('localCSVFile').click():$('predictionCsvFile').click();
const districtCountyChange=$('county').onchange;$('county').onchange=()=>{
 if(mayorTownBoundaryOverlay()){
  pushHistory();state.county=$('county').value;state.predictionRegion='';state.localTown='';
  state.predictionDisplay='composition';state.localPredictionDisplay='composition';
  syncInputs();render();persist();return;
 }
 if(!localPredictionActive())return districtCountyChange();state.county=$('county').value;state.predictionRegion='';const d=localParentDistrict();if(!d)return;state.predictionRegion=d.id;state.localTown='';if(d.type==='council')state.electorate.council=DistrictCore.identity(d);syncInputs();render();persist()};
const districtDisplayChange=$('predictionDisplay').onchange;$('predictionDisplay').onchange=()=>{if(localPredictionActive())state.localPredictionDisplay=$('predictionDisplay').value==='composition'?'composition':state.predictionCandidateScope==='candidateVote'?'candidateVote':'topVote';districtDisplayChange()};
// Saved township forecasts remain available after consolidating the mayor map selector.
if(state.predictionOffice==='mayor'&&state.predictionScale==='town'){state.predictionScale='overlay';state.level='towns'}
if(localPredictionActive()){state.predictionDisplay=normalizeVoteDisplay(state.localPredictionDisplay||'composition',true);const d=localParentDistrict();if(d){state.predictionRegion=d.id;state.level=d.type==='mayor'?'towns':'council';if(d.type==='council')state.electorate.council=DistrictCore.identity(d)}}
syncInputs();syncLocalControls();if(data)render();

function councilCountySeatCounts(county){
 const counts={};
 for(const d of candidateDatabase?.districts||[]){
  if(d.type!=='council'||county&&d.county!==county)continue;
  const result=predictionSummary(d);
  if(!['complete','partial'].includes(result.status))continue;
  for(const row of result.parties){const party=predictionParty(row.name);counts[party.id]=(counts[party.id]||0)+row.seats}
 }
 return counts;
}
function councilCountyFill(county){
 const counts=councilCountySeatCounts(county),max=Math.max(0,...Object.values(counts));
 if(!max)return '#edf1e9';
 const leaders=Object.keys(counts).filter(id=>counts[id]===max);
 return seatTiePatternFill(leaders.map(id=>({id,color:paletteById(id)?.color||'#738772'})));
}
function councilCountyDetail(county){
 const counts=councilCountySeatCounts(county),entries=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
 return (entries.length?entries.map(([id,n])=>(paletteById(id)?.name||id)+' '+n+'席').join('、'):'尚未预测')+' · 点击进入'+county+'议员预测';
}

function townshipCountySeatCounts(county){const counts={};for(const d of candidateDatabase?.districts||[]){if(d.type!=='township'||county&&d.county!==county)continue;const result=predictionSummary(d);if(!['complete','partial'].includes(result.status))continue;for(const row of result.parties){const p=predictionParty(row.name);counts[p.id]=(counts[p.id]||0)+row.seats}}return counts}
function townshipCountyFill(county){const counts=townshipCountySeatCounts(county),max=Math.max(0,...Object.values(counts));if(!max)return '#edf1e9';return seatTiePatternFill(Object.keys(counts).filter(id=>counts[id]===max).map(id=>({id,color:paletteById(id)?.color||'#738772'})))}
function townshipCountyDetail(county){const entries=Object.entries(townshipCountySeatCounts(county)).sort((a,b)=>b[1]-a[1]);return (entries.length?entries.map(([id,n])=>(paletteById(id)?.name||id)+' '+n+'席').join('、'):'尚未预测')+' · 点击进入'+county+'乡镇市区长预测'}
