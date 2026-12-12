'use strict';
function normalizeStaticUiTerms(root=typeof document==='undefined'?null:document.body){if(!root||typeof document==='undefined')return;const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);for(let node=walker.nextNode();node;node=walker.nextNode()){const value=mainlandTerms(node.nodeValue);if(value!==node.nodeValue)node.nodeValue=value}}
normalizeStaticUiTerms();
// Task context is independent from the chosen map display. Candidate estimates remain the single prediction data source.
function predictionUsesVoteDisplay(){return state.predictionOffice!=='council'&&!['composition','seats'].includes(state.predictionDisplay)}
function predictionUsesGradient(){return ['topVote','partyTop','candidateVote','share','votes','partyShare','partyVotes','winnerShare','winnerVotes'].includes(state.predictionDisplay)}
function predictionMarginMode(){return ['topVote','partyTop'].includes(state.predictionDisplay)}
function predictionMarginLabel(result){
 if(result?.marginShare===null||result?.marginShare===undefined)return '领先差距待补（尚缺次高票数据）';
 const gap=Number(result.marginShare.toFixed(2))+' 个百分点';
 return '领先差距 '+(result.marginVotes!==null&&result.marginVotes!==undefined?result.marginVotes.toLocaleString('zh-CN')+' 票 / ':'')+gap+' · '+ElectionCore.marginIntervals[ElectionCore.marginBandIndex(result.marginShare)]+(result.partial?'（仅按已填写候选人计算）':'');
}
function predictionIsVotes(){return ['votes','partyVotes','winnerVotes'].includes(state.predictionDisplay)||state.predictionDisplay==='candidateVote'&&state.predictionVoteMetric==='votes'}
function predictionDisplayResult(d){
 if(!d)return null;
 try{
  const cs=directoryCandidates(d),record=state.predictions[d.id];
  const result=state.predictionDisplay==='candidateVote'
   ?PredictionCore.candidateVoteResult(cs,record,state.localDisplayCandidate)
   :PredictionCore.voteResult(cs,record,state.predictionDisplay==='partyTop');
  return result&&predictionMarginMode()?{...result,value:result.marginShare??0}:result
 }catch(e){return null}
}
function predictionDistrictVoteTie(d){
 if(!d||!predictionUsesVoteDisplay()||state.predictionDisplay==='candidateVote')return null;
 try{const r=PredictionCore.voteResult(directoryCandidates(d),state.predictions[d.id],state.predictionDisplay==='partyTop',true);return r?.status==='tie'?r:null}catch{return null}
}
function predictionDomain(){
 const min=Number(state.gradient.min)||0;
 if(predictionMarginMode())return{min:0,max:30};
 const auto=predictionIsVotes()?Math.max(1,...currentItems().map(f=>predictionDisplayResult(predictionDistrictFor(f))?.value||0)):100;
 return{min,max:state.gradient.max===null?Math.max(min+1,auto):state.gradient.max};
}
// The county list includes all three identities; only the geographic layer is filtered by identity.
predictionDistricts=function(){return orderedDistricts().filter(d=>d.type===state.predictionOffice&&(!state.county||d.county===state.county))};
predictionFill=function(f){const d=predictionDistrictFor(f);if(!d)return'#edf1e9';if(predictionUsesVoteDisplay()){const tied=predictionDistrictVoteTie(d);if(tied)return seatTiePatternFill(predictionTieColors(tied.leaders));const lead=predictionDisplayResult(d);if(!lead)return'#edf1e9';const p=predictionParty(lead.party),domain=predictionDomain();return predictionMarginMode()?ElectionCore.marginShade(p.color,lead.marginShare??0):predictionUsesGradient()?ElectionCore.shade(p.color,lead.value,domain.min,domain.max,predictionIsVotes()?'votes':'share'):p.color}const result=predictionSummary(d);if(result.status!=='complete')return'#edf1e9';if(state.predictionDisplay==='seats')return seatTiePatternFill(result.leadingParties.map(p=>({id:predictionParty(p.name).id,color:predictionParty(p.name).color})));return result.parties.length===1?predictionParty(result.parties[0].name).color:`url(#${predictionPatternId(d)})`};
predictionPartyCounts=function(){const result={},seen=new Set();for(const f of currentItems()){const d=predictionDistrictFor(f);if(!d||seen.has(d.id))continue;seen.add(d.id);if(predictionUsesVoteDisplay()){const lead=predictionDisplayResult(d);if(lead){const p=predictionParty(lead.party);result[p.id]=(result[p.id]||0)+1}continue}const s=predictionSummary(d);if(s.status==='complete')for(const row of s.parties){const p=predictionParty(row.name);result[p.id]=(result[p.id]||0)+row.seats}}return result};
function displayOptions(){return state.predictionOffice==='council'?[['composition','预测胜负']]:[['composition','预测胜负'],['topVote','预测得票']]}
function normalizeVoteDisplay(mode,local=false){
 if(mode==='seats')return'composition';
 if(['winnerShare','winnerVotes','leader','share','votes','partyShare','partyVotes','partyTop'].includes(mode))return'topVote';
 if(['partyShare','partyVotes'].includes(mode))return'partyTop';
 if(local&&['candidateShare','candidateVotes'].includes(mode))return'candidateVote';
 return mode;
}
function predictionMetricLabel(record){
 if(!record)return'';
 const rate=record.share==null?'':Number(Number(record.share).toFixed(2))+'%';
 const text=record.votes!==null&&record.votes!==undefined?record.votes.toLocaleString('zh-CN')+' 票'+(rate?' · '+rate:''):rate;
 if(!predictionUsesGradient()||predictionMarginMode()||!Number.isFinite(record.value))return text;
 const domain=predictionDomain();
 return text+' · '+ElectionCore.band('#147d68',record.value,domain.min,domain.max,predictionIsVotes()?'votes':'share').label;
}
predictionLegendCaption=function(){
 const names=Object.fromEntries(displayOptions()),selected=state.predictionDisplay==='candidateVote'?candidateById.get(state.localDisplayCandidate):null;
 if(councilCountyOverview())return '各县市按已预测当选席次最多政党着色；并列以政党颜色交错显示，尚未预测为浅色';
 const label=state.predictionDisplay==='composition'?(state.predictionOffice==='council'?'色块宽度表示预测席次占比':'使用者选择的当选人所属政党'):names[state.predictionDisplay]||'最高票者所属政党';
 return (predictionMarginMode()?(state.predictionDisplay==='partyTop'?'最高票政党':'最高票者'):label)+(selected?'：'+candidateDisplayName(selected):'')+(predictionMarginMode()?'；领先差距（百分点）：第一名减第二名，按1、5、10、15、20、25、30以上分档；非当选概率':predictionUsesGradient()?'；深浅表示得票率，非当选概率':'');
};
function mayorLegendUnit(){
 if(state.predictionOffice!=='mayor')return null;
 if(typeof localPredictionActive==='function'&&localPredictionActive()){
  if(!state.county)return'乡镇市区';
  return state.county.endsWith('市')?'区':'乡镇市';
 }
 return'县市';
}
function countyMayorCandidateLegendEntries(){
 const districts=candidateDatabase.districts.filter(d=>d.type==='mayor'&&d.county===state.county);
 const candidates=[],seen=new Set(),shown=new Map();
 for(const d of districts)for(const c of directoryCandidates(d)){
  if(!seen.has(c.id)){seen.add(c.id);candidates.push(c)}
 }
 const townView=typeof localPredictionActive==='function'&&localPredictionActive();
 if(townView){
  for(const f of localPredictionItems()){
   if(f.county!==state.county)continue;
   const result=localMapResult(f);
   if(result.status!=='winner'||!result.candidate?.id)continue;
   shown.set(result.candidate.id,(shown.get(result.candidate.id)||0)+1);
  }
 }else{
  for(const d of districts){
   const ids=predictionUsesVoteDisplay()?[predictionDisplayResult(d)?.candidate?.id]:(predictionSummary(d).status==='complete'?state.predictions[d.id]?.winners||[]:[]);
   for(const id of ids)if(id)shown.set(id,(shown.get(id)||0)+1);
  }
 }
 const unit=mayorLegendUnit();
 return candidates.filter(c=>shown.has(c.id)).map(c=>{
  const party=predictionParty(c.party),count=shown.get(c.id)||0;
  return{
   id:'candidate-'+c.id,candidateId:c.id,partyId:party.id,
   name:candidateDisplayName(c),color:party.color,logo:logoFor(party),
   legendSuffix:count?'（'+count+unit+'）':''
  };
 }).filter(row=>!state.legend.hidden.includes(row.partyId));
}
function predictionCandidateLegendEntries(){
 if(!candidateDatabase)return null;
 // In an individual county mayoral race, each candidate gets a separate row.
 // Use the party's color and emblem, including when several candidates share a party.
 if(state.county&&state.predictionOffice==='mayor'&&typeof localPredictionActive==='function'&&localPredictionActive())return countyMayorCandidateLegendEntries();
 const used=counts();
 const fallbackUnit=predictionUsesVoteDisplay()?(typeof localPredictionActive==='function'&&localPredictionActive()&&typeof predictionLegendCountUnit==='function'?predictionLegendCountUnit():'区'):(typeof predictionLegendCountUnit==='function'?predictionLegendCountUnit():'席');
 const unit=state.predictionOffice==='mayor'?(typeof localPredictionActive==='function'&&localPredictionActive()?mayorLegendUnit():'席'):predictionUsesVoteDisplay()?fallbackUnit:state.county?'席':fallbackUnit;
 return legendVisiblePalette().filter(p=>used[p.id]).map(p=>({...p,legendSuffix:'（'+used[p.id]+unit+'）'}));
}
// Presentation is separate from map colors and the existing winner/seat counts.
function predictionLegendPresentation(entries){
 const out=new Map();if(!entries.length)return out;
 const local=typeof localPredictionActive==='function'&&localPredictionActive(),groups=[],seen=new Set();
 try{
  if(local){
   for(const f of localPredictionItems()){
    const d=directoryDistrictById.get(f.parentDistrictId),key=d?.id+'|'+f.townId;if(!d||seen.has(key))continue;seen.add(key);
    groups.push({district:d,candidates:directoryCandidates(d),record:localRecord(d,f),feature:f});
   }
  }else{
   const districts=councilCountyOverview()||townshipCountyOverview()?predictionDistricts():currentItems().map(predictionDistrictFor).filter(Boolean);
   for(const d of districts){if(seen.has(d.id))continue;seen.add(d.id);groups.push({district:d,candidates:directoryCandidates(d),record:state.predictions[d.id]});}
  }
 }catch{/* No denominator is safer than a synthetic percentage. */}
 const singleRace=new Set(groups.map(g=>g.district.id)).size===1&&groups[0]?.district.seats===1;
 const leading=local||predictionUsesVoteDisplay();
 for(const p of entries){
  let candidateId=p.candidateId||'',label=p.name;
  if(singleRace&&!candidateId){
   const candidates=new Map();
   for(const g of groups){
    const chosen=local?[localMapResult(g.feature)?.candidate]:predictionUsesVoteDisplay()?[predictionDisplayResult(g.district)?.candidate]:predictionSummary(g.district).winners||[];
    for(const c of chosen)if(c&&predictionParty(c.party).id===p.id)candidates.set(c.id,c);
   }
   if(candidates.size===1)candidateId=[...candidates.keys()][0];
  }
  if(candidateId){const c=groups.flatMap(g=>g.candidates).find(c=>c.id===candidateId);if(c)label=candidateDisplayName(c)+'｜'+predictionParty(c.party).name;}
  const share=PredictionCore.legendVoteShare(groups,c=>candidateId?c.id===candidateId:predictionParty(c.party).id===p.id);
  const areaUnit=local||state.predictionOffice==='township'?'个乡镇市区':state.predictionOffice==='mayor'?'个县市':'个选区';
  const suffix=leading?(p.legendSuffix||'').replace(/（(\d+)[^）]*）/,(m,count)=>'（'+count+areaUnit+(state.predictionDisplay==='candidateVote'?'有数据':'领先')+'）'):(p.legendSuffix||'').replace(/（(\d+)县市）/,'（$1席）');
  out.set(p.id,label+suffix+'（'+(share===null?'得票率暂无资料':share.toFixed(2)+'%')+'）');
 }
 return out;
}
function predictionDistrictLabel(d){return (d.county===d.name?d.county:shortDirectoryName(d))+(d.type==='council'?' · '+DistrictCore.identityName(d):'')}
function councilPredictionPickerModel(districts,countyOrder,requestedCounty,selectedId){
 const available=new Set(districts.map(d=>d.county));
 const counties=countyOrder.filter(county=>available.has(county));
 const selectedCounty=districts.find(d=>d.id===selectedId)?.county;
 const county=[requestedCounty,selectedCounty,counties[0]].find(name=>available.has(name))||'';
 return {counties,county,districts:districts.filter(d=>d.county===county)};
}
let predictionPickerCounty='';
function syncDistrictCandidatePicker(){
 if(typeof localPredictionActive==='function'&&localPredictionActive())return;
 const visible=state.predictionDisplay==='candidateVote',box=$('localCandidateControl');
 box.hidden=!visible;
 if(!visible||!candidateDatabase)return;
 const districts=predictionDistricts();
 const chosen=districts.find(d=>d.id===state.predictionRegion)||districts[0];
 const select=$('localCandidate'),cs=chosen?directoryCandidates(chosen):[];
 if(!cs.some(c=>c.id===state.localDisplayCandidate))state.localDisplayCandidate=cs[0]?.id||'';
 select.replaceChildren(...cs.map(c=>new Option((c.number==='待补'?'号次待补':c.number+'号')+' · '+candidateDisplayName(c),c.id)));
 select.value=state.localDisplayCandidate;
 select.disabled=!cs.length;
}
let syncingWorkspace=false;
function predictionDistrictComplete(d){
 if(predictionUsesVoteDisplay()){const result=predictionDisplayResult(d);return !!result&&(state.predictionDisplay==='candidateVote'||!result.partial)}
 return predictionSummary(d).status==='complete';
}
function predictionNextUnfinished(items,complete){return items.find(d=>!complete(d))||null}
function syncPredictionNextButton(items,complete,label){
 const button=$('nextPrediction'),next=predictionNextUnfinished(items,complete);
 button.disabled=!next;button.textContent=next?'下一个未完成'+label+' →':items.length?'当前范围已全部完成':'暂无可填写'+label;
 return next;
}
$('nextPrediction').onclick=()=>{const next=predictionNextUnfinished(predictionDistricts(),predictionDistrictComplete);if(next)openPredictionDistrict(next)};
syncPredictionControls=function(){
 const active=state.fillMode==='prediction',task=state.workspaceMode==='prediction';
 $('predictionMode').classList.toggle('active',active);$('predictionMode').setAttribute('aria-pressed',active);$('predictionControls').hidden=!active;$('predictionOffice').value=state.predictionOffice;
 const options=displayOptions(),select=$('predictionDisplay');
 if(state.predictionOffice==='council'){state.predictionDisplay='composition';state.predictionScale='district'}
 state.predictionDisplay=normalizeVoteDisplay(state.predictionDisplay,typeof localPredictionActive==='function'&&localPredictionActive());
 if(!['composition','topVote','candidateVote'].includes(state.predictionDisplay))state.predictionDisplay='composition';
 if(state.predictionDisplay==='candidateVote')state.predictionCandidateScope='candidateVote';
 if(select.dataset.office!==state.predictionOffice||select.options.length!==options.length){select.replaceChildren(...options.map(([v,l])=>new Option(l,v)));select.dataset.office=state.predictionOffice}
 select.value=state.predictionDisplay==='composition'?'composition':'topVote';
 const votes=select.value==='topVote';
 $('predictionCandidateScopeBox').hidden=!votes;
 $('predictionCandidateScope').value=state.predictionDisplay==='candidateVote'?'candidateVote':'topVote';
 if(!active||!candidateDatabase||!data){$('localCandidateControl').hidden=true;return}
 syncDistrictCandidatePicker();
 const ds=predictionDistricts(),picker=$('predictionRegion'),old=state.predictionRegion||picker.value,complete=predictionDistrictComplete,visible=$('onlyIncomplete').checked?ds.filter(d=>!complete(d)):ds;picker.replaceChildren();
 const countyPicker=$('predictionCountyPicker');
 const twoLevel=!!countyPicker&&state.predictionOffice==='council'&&!state.county;
 if(countyPicker)$('predictionCountyPickerBox').hidden=!twoLevel;
 let shown=visible;
 if(twoLevel){
  const model=councilPredictionPickerModel(visible,COUNTY_ORDER,predictionPickerCounty,old);
  countyPicker.replaceChildren(...model.counties.map(county=>new Option(county,county)));
  countyPicker.value=model.county;countyPicker.disabled=!model.counties.length;
  shown=model.districts;
  picker.append(...shown.map(d=>new Option(predictionDistrictLabel(d),d.id)));
 }else{
  for(const county of COUNTY_ORDER){const local=shown.filter(d=>d.county===county);if(!local.length)continue;const group=document.createElement('optgroup');group.label=county;for(const d of local)group.append(new Option(predictionDistrictLabel(d),d.id));picker.append(group)}
 }
 if(shown.some(d=>d.id===old))picker.value=old;
 picker.disabled=!shown.length;
 $('editPrediction').disabled=!shown.length;$('openElectionDirectory').disabled=!shown.length;syncPredictionNextButton(ds,complete,'选区');
 const done=ds.filter(complete),seats=predictionUsesVoteDisplay()?0:(state.predictionOffice==='council'?ds.filter(d=>['complete','partial'].includes(predictionSummary(d).status)):done).reduce((n,d)=>n+predictionSummary(d).winners.length,0);
 const numeric=ds.filter(d=>directoryCandidates(d).some(c=>{const e=state.predictions[d.id]?.estimates?.[c.id];return e&&(e.votes!==null&&e.votes!==undefined||e.share!==null&&e.share!==undefined)})).length;
 const marks=ds.filter(d=>state.fills[{mayor:'counties',council:'council',township:'towns'}[d.type]][d.mapRegionId]).length;
 $('predictionCoverage').textContent=state.predictionOffice==='council'?`已选当选人 ${done.length}/${ds.length} 区 · 已预测 ${seats} 席 · 手动标色 ${marks} 区`:predictionUsesVoteDisplay()?`得票数据完整 ${done.length}/${ds.length} 区 · 已录入 ${numeric} 区`:`已选当选人 ${done.length}/${ds.length} 区 · 已预测 ${seats} 席 · 已填得票 ${numeric} 区 · 手动标色 ${marks} 区`;
 $('predictionProgressBar').value=ds.length?Math.round(100*done.length/ds.length):0;$('predictionProgressText').textContent=`${$('predictionProgressBar').value}%`;
 const summary=$('predictionSeatSummary');summary.replaceChildren();const counts={};for(const d of state.predictionOffice==='council'?ds.filter(d=>['complete','partial'].includes(predictionSummary(d).status)):done)for(const row of predictionSummary(d).parties)counts[row.name]=(counts[row.name]||0)+row.seats;
 for(const [name,n]of Object.entries(counts)){if(predictionUsesVoteDisplay())continue;const item=dirText('span',name+' '+n+'席');item.style.borderLeft='4px solid '+predictionParty(name).color;summary.append(item)}
 if(task&&!syncingWorkspace)syncWorkspace();
};
const oldEnterPrediction=enterPrediction;
enterPrediction=function(office=state.predictionOffice){const preserveLocal=office===state.predictionOffice&&(state.predictionScale==='town'&&['mayor','council'].includes(office)||office==='mayor'&&state.predictionScale==='overlay');pushHistory();state.workspaceMode='prediction';state.predictionOffice=office;if(!preserveLocal)state.level={mayor:'counties',council:'council',township:'towns'}[office];state.villageTown='';state.fillMode='prediction';erase=false;try{ensurePredictionParties()}catch(e){toast(e.message)}syncInputs();if(data)render();persist()};
const oldOpenPrediction=openPredictionDistrict;
openPredictionDistrict=function(d){if(!d)return;if($('directoryDialog').open)$('directoryDialog').close();state.workspaceMode='prediction';state.predictionRegion=d.id;if(d.type==='council')predictionPickerCounty=d.county;resetPredictionCandidateTools(d);erase=false;oldOpenPrediction(d);$('predictionScope').textContent='选区范围：'+d.scope;applyEstimateVisibility();syncDirectoryToDistrict(d)};
const oldPredictionLevelChanged=predictionLevelChanged;
predictionLevelChanged=function(level){oldPredictionLevelChanged(level);if(!electionTypeForLevel[level])state.workspaceMode='free'};
const oldRenderPredictionRows=renderPredictionRows;
renderPredictionRows=function(){oldRenderPredictionRows();applyEstimateVisibility();syncPredictionCandidateStatus()};
const candidateTools=document.createElement('div');
candidateTools.className='prediction-candidate-tools';
candidateTools.hidden=true;
candidateTools.innerHTML='<div class="prediction-candidate-filters">'+
 '<label>搜索候选人<input id="predictionCandidateSearch" type="search" placeholder="姓名、号次或政党"></label>'+
 '<label>政党<select id="predictionPartyFilter"></select></label>'+
 '<label>筛选<select id="predictionStatusFilter"><option value="">全部候选人</option><option value="incumbent">仅现任</option><option value="selected">仅已选</option></select></label>'+
 '<label class="check"><input id="predictionSelectedFirst" type="checkbox">已选优先</label></div>'+
 '<p id="predictionSelectionStatus" role="status"></p>';
$('predictionRows').closest('.prediction-table-wrap').before(candidateTools);
for(const id of ['predictionCandidateSearch','predictionPartyFilter','predictionStatusFilter','predictionSelectedFirst']){
 $(id).addEventListener(id==='predictionCandidateSearch'?'input':'change',()=>renderPredictionRows());
}
function resetPredictionCandidateTools(d){
 const multi=d.type==='council'&&d.seats>1;
 candidateTools.hidden=!multi;
 if(!multi)return;
 $('predictionCandidateSearch').value='';
 $('predictionStatusFilter').value='';
 $('predictionSelectedFirst').checked=false;
 const parties=[...new Set(directoryCandidates(d).map(c=>c.party))];
 $('predictionPartyFilter').replaceChildren(new Option('全部政党',''),...parties.map(party=>new Option(party,party)));
}
function filterPredictionCandidates(candidates,winners,{query='',party='',status='',selectedFirst=false}={}){
 const search=normalizePlace(query.trim()),selected=new Set(winners);
 const matches=candidates.filter(c=>
  (!party||c.party===party)&&
  (status!=='incumbent'||c.incumbent===true)&&
  (status!=='selected'||selected.has(c.id))&&
  (!search||normalizePlace([candidateDisplayName(c),c.nameOriginal,c.number,c.party].join(' ')).includes(search))
 );
 if(selectedFirst)matches.sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id)));
 return matches;
}
function predictionCandidatesInEditor(d){
 const candidates=directoryCandidates(d);
 return candidateTools.hidden?candidates:filterPredictionCandidates(candidates,predictionDraft.winners,{
  query:$('predictionCandidateSearch').value,party:$('predictionPartyFilter').value,
  status:$('predictionStatusFilter').value,selectedFirst:$('predictionSelectedFirst').checked
 });
}
function syncPredictionCandidateStatus(){
 if(candidateTools.hidden)return;
 const d=directoryDistrictById.get(predictionEditId),displayed=$('predictionRows').rows.length;
 const selected=directoryCandidates(d).filter(c=>predictionDraft.winners.includes(c.id));
 $('predictionSelectionStatus').textContent=
  `已选 ${selected.length} / 应选 ${d.seats} 席 · 已选女性 ${selected.filter(c=>c.gender==='女').length} 人 · 公告妇保 ${d.womenReservedLabel} · `+
  (displayed?`显示 ${displayed} / ${d.candidateIds.length} 名`:'无匹配候选人，请调整筛选');
}
function applyEstimateVisibility(){
 $('predictionDialog').querySelector('.data-help').textContent=state.predictionOffice==='council'?'勾选预测当选者，并按本选区应选席次和妇保名额核对。':'预测胜负时手动选择当选者；预测得票时仅填写得票数或得票率其中一种，自动比较已填写候选人。';
 const numeric=predictionUsesVoteDisplay();
 $('showPredictionEstimates').checked=numeric;
 $('predictionDialog').classList.toggle('show-estimates',numeric);
 $('predictionDialog').classList.toggle('numeric-entry',numeric);
 $('predictionMethod').hidden=true
}
const oldUpdatePredictionPreview=updatePredictionPreview;
updatePredictionPreview=function(){oldUpdatePredictionPreview();const d=directoryDistrictById.get(predictionEditId);if(!d)return;if(predictionUsesVoteDisplay()){
 const candidateMode=state.predictionDisplay==='candidateVote',partyMode=state.predictionDisplay==='partyTop';
 let result=null,error='';
 try{result=candidateMode?PredictionCore.candidateVoteResult(directoryCandidates(d),predictionDraft,state.localDisplayCandidate):PredictionCore.voteResult(directoryCandidates(d),predictionDraft,partyMode)}catch(e){error=e.message}
 const label=candidateMode?'指定候选人：'+(candidateById.get(state.localDisplayCandidate)?candidateDisplayName(candidateById.get(state.localDisplayCandidate)):'未选候选人'):partyMode?'最高票政党：'+(result?.party||''):result?'最高票者：'+candidateDisplayName(result.candidate):'';
 $('predictionPreview').prepend(dirText('p',error||(result?label+' · '+predictionMetricLabel(result)+(predictionMarginMode()?' · '+predictionMarginLabel(result):result.partial?'（数据未填齐）':''):(candidateMode?'请为指定候选人输入得票数或得票率':'填写候选人的得票数或得票率，即可显示当前最高票者')),'seat-counter'));return
 }
 const picked=directoryCandidates(d).filter(c=>predictionDraft.winners.includes(c.id));$('predictionPreview').prepend(dirText('p',`已选 ${picked.length} / 应选 ${d.seats} 席 · 已选女性 ${picked.filter(c=>c.gender==='女').length} 人 · 公告妇保 ${d.womenReservedLabel}`,'seat-counter'))};
// Manual painting keeps ordering, removal and creation together in one place.
let draggedPaletteParty='';
function clearPaletteDragMarks(){for(const row of $('palette').children)row.classList.remove('dragging','drag-before','drag-after')}
function palettePartyInUse(p){return LEVELS.some(level=>Object.values(state.elections[level]||{}).some(record=>(record.rows||[]).some(row=>row.partyId===p.id)))||(typeof predictionPaletteInUse==='function'&&predictionPaletteInUse(p))}
function removePaletteParty(p){if(palettePartyInUse(p))return toast('此政党已用于得票或预测数据；请先修改关联数据，也可在图例设置中隐藏');if(state.palette.length===1)return toast('至少保留一个政党');pushHistory();state.palette=state.palette.filter(x=>x.id!==p.id);for(const level of LEVELS)for(const key in state.fills[level])if(state.fills[level][key]===p.id)delete state.fills[level][key];for(const fills of Object.values(state.legislativeTownFills||{}))for(const key in fills)if(fills[key]===p.id)delete fills[key];if(state.selected===p.id)state.selected=state.palette[0].id;state.legend.hidden=state.legend.hidden.filter(id=>id!==p.id);renderPalette();recolor();renderLegend();renderList();updateProgress();updateBrush();persist();toast('已删除'+p.name+'，可用撤销恢复')}
function reorderPaletteParty(id,targetId,after=false){if(!id||id===targetId)return;const from=state.palette.findIndex(p=>p.id===id),target=state.palette.findIndex(p=>p.id===targetId);if(from<0||target<0)return;pushHistory();const scroll=$('palette').scrollTop,[party]=state.palette.splice(from,1);let next=state.palette.findIndex(p=>p.id===targetId)+(after?1:0);state.palette.splice(next,0,party);renderPalette();renderLegend();persist();$('palette').scrollTop=scroll}
renderPalette=function(){const root=$('palette');root.replaceChildren();const c=counts();for(const p of state.palette){const row=dirText('div','','palette-manage-row');row.dataset.party=p.id;const handle=dirText('button','⠿','party-drag-handle');handle.type='button';handle.draggable=true;handle.title='拖动调整顺序；也可用上下方向键';handle.setAttribute('aria-label','拖动调整'+p.name+'顺序');handle.onkeydown=e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();moveParty(p.id,e.key==='ArrowUp'?-1:1)}};handle.ondragstart=e=>{draggedPaletteParty=p.id;row.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',p.id)};handle.ondragend=()=>{draggedPaletteParty='';clearPaletteDragMarks()};const brush=dirText('button','','brush-chip party-brush');brush.type='button';brush.classList.toggle('selected',!erase&&state.selected===p.id);brush.setAttribute('aria-label','选择'+p.name+'画笔');brush.setAttribute('aria-pressed',!erase&&state.selected===p.id);const logoSlot=dirText('span','','party-brush-logo'),emblem=logoFor(p);if(emblem){const img=dirText('img','','party-logo');img.src=emblem;img.alt=p.name+'党徽';logoSlot.append(img)}const sw=dirText('i','');sw.style.background=p.color;const name=dirText('span',p.name,'party-brush-name'),count=dirText('small',String(c[p.id]||0));brush.append(logoSlot,sw,name,count);brush.onclick=()=>setBrush(p.id);const del=dirText('button','×','party-delete');del.type='button';del.title='删除'+p.name+'（可撤销）';del.setAttribute('aria-label','删除'+p.name);del.onclick=e=>{e.stopPropagation();removePaletteParty(p)};row.ondragover=e=>{if(!draggedPaletteParty||draggedPaletteParty===p.id)return;e.preventDefault();e.dataTransfer.dropEffect='move';const before=e.clientY<row.getBoundingClientRect().top+row.getBoundingClientRect().height/2;row.classList.toggle('drag-before',before);row.classList.toggle('drag-after',!before)};row.ondragleave=e=>{if(!row.contains(e.relatedTarget))row.classList.remove('drag-before','drag-after')};row.ondrop=e=>{e.preventDefault();const before=e.clientY<row.getBoundingClientRect().top+row.getBoundingClientRect().height/2;const id=draggedPaletteParty||e.dataTransfer.getData('text/plain');draggedPaletteParty='';clearPaletteDragMarks();reorderPaletteParty(id,p.id,!before)};row.append(handle,brush,del);root.append(row)}updateBrush()};
renderList=function(){const root=$('regionList');root.replaceChildren();const query=simplify($('search').value.trim());if(!query){root.append(dirText('p','输入名称查找；也可以直接点击地图。','data-help'));return}const items=currentItems().filter(f=>(f.county+(f.town||'')+f.name).includes(query)).sort((a,b)=>COUNTY_ORDER.indexOf(a.county)-COUNTY_ORDER.indexOf(b.county)||(a.number||0)-(b.number||0));for(const f of items.slice(0,50)){const b=dirText('button',(f.county===f.name?'':f.county+' · ')+f.name,'region-item');b.onclick=()=>{if(freeCountyOverview())paint(f);else if(state.fillMode==='prediction')openPredictionRegion(f);else{const path=[...$('regions').querySelectorAll('path[data-region]')].find(p=>p.dataset.region===f.id&&p.dataset.electorate===featureElectorate(f));path?.focus();toast('已定位：'+f.county+f.name)}};root.append(b)}if(!items.length)root.append(dirText('p','没有匹配的区域','data-help'))};
function syncDirectoryToDistrict(d){$('directoryOffice').value=d?.type||state.predictionOffice;$('directoryCounty').value=d?.county||state.county;$('directorySearch').value='';populateDirectoryDistricts();if(d)$('directoryDistrict').value=d.id;directoryPage=0;renderCandidateDirectory()}
async function openDirectory(all=false){try{await ensureCandidateDatabase()}catch(error){toast(error.message);return}if(all){$('directoryOffice').value=state.predictionOffice;$('directoryCounty').value=state.county||'';populateDirectoryDistricts();$('directoryDistrict').value='';directoryPage=0;renderCandidateDirectory()}else syncDirectoryToDistrict(directoryDistrictById.get($('predictionRegion').value));$('directoryDialog').showModal()}
$('openElectionDirectory').onclick=()=>openDirectory();$('closeDirectory').onclick=()=>$('directoryDialog').close();
const oldLocateDirectory=locateDirectoryDistrict;
locateDirectoryDistrict=function(d){$('directoryDialog').close();oldLocateDirectory(d)};
function syncWorkspace(){
 if(syncingWorkspace)return;syncingWorkspace=true;const task=state.workspaceMode==='prediction',manual=state.fillMode==='solid';
 $('workspacePrediction').classList.toggle('active',task);$('workspacePrediction').setAttribute('aria-pressed',task);$('workspaceFree').classList.toggle('active',!task);$('workspaceFree').setAttribute('aria-pressed',!task);
 $('predictionOffice').hidden=!task;document.querySelector('label[for="predictionOffice"]').hidden=!task;
 $('councilViewScopeBox').hidden=!(task&&state.fillMode==='prediction'&&state.predictionOffice==='council');$('councilViewScope').value=state.councilViewScope||'all';
 $('map').setAttribute('aria-label',task?'选举预测地图，点击区域填写预测':'自由填色地图，点击区域填色或进入县市');
 $('freeMapTools').hidden=task;if(!task)$('freeMapHelp').textContent=state.level==='villages'?'点击县市、乡镇市区逐级进入；在具体乡镇市区内点击村里填色。数字对应行政区索引表。':state.level==='counties'?'':state.county?'':freeNationwideCouncilMap()?'全台议员图仅显示区域选区及县市名称；鼠标悬停查看选区信息，点击选区进入县市后可显示并填色少数民族选区。':freeNationwideDistrictMap()?'全台区域民代图保留各选区独立颜色，只标县市名称；鼠标悬停查看选区信息，点击选区进入所属县市后再填色。':'点击县市进入地图填色；县市颜色按已填区域最多的政党显示，并列以政党颜色交错显示。';$('manualBrushTools').hidden=!manual;$('scopeDisplayTools').hidden=!task||manual;$('predictionDisplayBox').hidden=!task||manual;
 if($('bulkPaintOpen'))$('bulkPaintOpen').hidden=state.workspaceMode!=='free'||!manual;
 $('predictionMode').hidden=!task;$('predictionModeChoices')?.toggleAttribute('hidden',!task);$('solidMode').textContent=task?'按政党手动上色':'直接给地图上色';
 $('predictionPanel').querySelector('h2').textContent=task?'填写预测':'地图上色';$('mapSettings').querySelector('h2').textContent=task?'选举与范围':'地图与范围';
 $('scopeDisplayTools').querySelector('.scope-display-note')?.replaceChildren(document.createTextNode(state.predictionOffice==='council'?'议员仅预测当选者；全台图按各县市预测席次最多的政党着色。':'先选择预测方式；预测得票可查看所有候选人中的最高票者，或指定某位候选人。切换方式不会清除已保存的预测。'));
 $('predictionScopeLabel').textContent=task?'2026 用户预测':'自由填色 · 自行录入数据';
 $('predictionGradientRange').hidden=!(task&&state.fillMode==='prediction'&&predictionUsesGradient()&&!predictionMarginMode());
 if(task&&predictionUsesGradient()){$('predictionRangeMin').value=state.gradient.min;$('predictionRangeMax').value=predictionMarginMode()?(state.gradient.marginManual===true?state.gradient.max:''):state.gradient.max??(predictionIsVotes()?'':100);$('predictionRangeMax').placeholder=predictionMarginMode()?'自动（领先差距）':predictionIsVotes()?'票数自动':'100';$('predictionRangeUnit').textContent=predictionMarginMode()?'百分点':predictionIsVotes()?'票':'%'}
 $('openElectionDirectory').textContent='查看本选区候选人';$('allCandidates').textContent='查看范围内候选人';
 syncingWorkspace=false;
}
let districtTableKey='';
function districtTableRows(){return DistrictCore.filter((DISTRICT_DETAILS[state.level]||[]).filter(d=>!(regionalLegislativeOnly()||freeNationwideCouncilMap())||DistrictCore.identity(d)==='regional'),state.county,simplify($('districtTableSearch').value.trim()))}
function renderDistrictTable(){
 const active=['council','legislative'].includes(state.level);$('districtReference').hidden=!active;if(!active)return;
 const key=[state.level,state.county,$('districtTableSearch').value,state.fillMode,state.workspaceMode].join('/');if(key===districtTableKey)return;districtTableKey=key;
 const rows=districtTableRows(),groups=DistrictCore.groups(rows,COUNTY_ORDER);$('districtReferenceTitle').textContent=(state.county||'全台')+(state.level==='council'?'议员':'立法机构区域民代')+'选区范围与名额';
 $('districtReferenceSummary').textContent=state.level==='council'&&!freeNationwideCouncilMap()?`${rows.length} 个选区，含区域及少数民族选区，按县市合并列示`:`${rows.length} 个区域选区`;
 $('districtReferenceNote').textContent=state.level==='council'&&councilCountyOverview()?'全台地图按县市显示，点击县市进入该县市的议员预测；表格包含全部身份选区。妇保中的跨区合计按公告原文列示，不能逐区累加。':state.level==='council'?(freeNationwideCouncilMap()?'全台地图与表格仅显示区域选区；点击地图上的选区进入县市后，显示区域、平地少数民族、山地少数民族三类选区。':'本县市地图与表格显示区域、平地少数民族、山地少数民族三类选区；妇保跨区合计不可逐区累加。'):'立法机构区域民代范围采用第11届（2024年）区域选区资料；地图与表格仅显示区域选区。';
 const root=$('districtTableGroups');const open=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.county));root.replaceChildren();
 for(const group of groups){const details=document.createElement('details');details.className='county-district-group';details.dataset.county=group.county;details.open=!!state.county||open.has(group.county)||(!open.size&&group.county===groups[0]?.county);details.append(dirText('summary',group.county+' · '+group.districts.length+'个选区'));
  const wrap=dirText('div','','reference-table-wrap'),table=document.createElement('table');table.className='reference-table';const caption=dirText('caption',group.county+'选区范围、应选名额与妇保名额');table.append(caption);const head=document.createElement('thead'),h=document.createElement('tr');for(const t of ['选区','类别','包含区域／选民范围','应选名额','妇保名额','操作']){const th=dirText('th',t);th.scope='col';h.append(th)}head.append(h);table.append(head);const body=document.createElement('tbody');
  for(const d of group.districts){const tr=document.createElement('tr');tr.dataset.districtId=d.id;const countyFeature=councilCountyOverview()?data.counties.find(f=>f.county===d.county||f.name===d.county):null;tr.dataset.mapLink=countyFeature?'modern|'+countyFeature.id+'|'+featureElectorate(countyFeature):'modern|'+(d.mapRegionId||d.id)+'|'+DistrictCore.identity(d);const short=d.name.startsWith(d.county)&&d.name!==d.county?d.name.slice(d.county.length):d.name;const name=dirText('th',short);name.scope='row';tr.append(name,dirText('td',DistrictCore.identityName(d)),dirText('td',d.scope,'reference-scope'),dirText('td',String(d.seats),'reference-number'),dirText('td',d.womenReservedLabel??String(d.womenReserved),'reference-quota'));const actions=document.createElement('td'),locate=dirText('button','查看地图');locate.onclick=()=>focusReferenceDistrict(d);actions.append(locate);if(state.level==='council'&&state.workspaceMode==='prediction'){const predict=dirText('button','填写预测');predict.onclick=()=>openPredictionDistrict(directoryDistrictById.get(d.id));actions.append(predict)}tr.append(actions);body.append(tr)}table.append(body);wrap.append(table);details.append(wrap);root.append(details)
 }
 const source=$('districtReferenceSource');source.replaceChildren();const link=dirText('a',state.level==='council'?'资料依据：台湾地区选举事务主管机构2026年8月20日选区公告 ↗':'资料依据：台湾地区选举事务主管机构第11届立法机构民代选区范围 ↗');link.href=state.level==='council'?'https://www.cec.gov.tw/central/article/63625':'https://www.cec.gov.tw/central/article/39952';link.target='_blank';link.rel='noopener';source.append(link);
}
function focusReferenceDistrict(d){pushHistory();if(d.county!=='\u5168\u56fd')state.county=d.county;syncInputs();render();persist();$('canvas').scrollIntoView({behavior:'smooth',block:'center'});requestAnimationFrame(()=>{const path=[...$('regions').querySelectorAll('path')].find(p=>p.dataset.region===(d.mapRegionId||d.id)&&p.dataset.electorate===DistrictCore.identity(d));path?.focus({preventScroll:true})})}
const originalRender=render;
render=function(){originalRender();syncWorkspace();renderDistrictTable()};
const originalSyncElectionControls=syncElectionControls;
syncElectionControls=function(){originalSyncElectionControls();if($('predictionGradientRange'))syncWorkspace()};
$('workspacePrediction').onclick=()=>enterPrediction();$('workspaceFree').onclick=()=>{pushHistory();state.workspaceMode='free';state.fillMode='solid';state.predictionScale='district';erase=false;syncInputs();render();persist()};
$('predictionMode').onclick=()=>{if(state.workspaceMode==='prediction'&&state.fillMode==='prediction')return;enterPrediction()};$('solidMode').onclick=()=>{pushHistory();state.fillMode='solid';erase=false;if(state.workspaceMode==='prediction'&&state.predictionScale!=='town')state.level={mayor:'counties',council:'council',township:'towns'}[state.predictionOffice];syncInputs();render();persist()};
$('predictionOffice').onchange=()=>enterPrediction($('predictionOffice').value);
$('onlyIncomplete').onchange=()=>syncPredictionControls();$('predictionRegion').onchange=()=>{const d=directoryDistrictById.get($('predictionRegion').value);if(d)openPredictionDistrict(d)};
if($('predictionCountyPicker'))$('predictionCountyPicker').onchange=event=>{predictionPickerCounty=event.target.value;syncPredictionControls()};
$('showPredictionEstimates').onchange=()=>{
 const numeric=$('showPredictionEstimates').checked;
 pushHistory();state.predictionDisplay=numeric?'topVote':'composition';state.gradient.min=0;state.gradient.max=null;state.gradient.marginManual=false;
 applyEstimateVisibility();renderPredictionRows();render();persist()
};$('closePrediction').onclick=()=>$('predictionDialog').close();
$('headerExportPredictions').onclick=()=>exportPredictionCSV(false);$('districtTableSearch').oninput=()=>renderDistrictTable();
$('councilViewScope').onchange=()=>{state.councilViewScope=$('councilViewScope').value;render();persist()};
$('downloadDistrictTable').onclick=()=>{const rows=[['县市','选区','类别','包含区域或选民范围','应选名额','妇保名额','妇保说明'],...districtTableRows().map(d=>[d.county,d.name,DistrictCore.identityName(d),mainlandTerms(d.scope),d.seats,d.womenReservedLabel,mainlandTerms(d.womenReservedNote)])];download(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),(state.county||'全台')+(state.level==='council'?'议员':'立法机构民代')+'选区范围与名额.csv')};
// Keep legacy standalone data available without presenting a second prediction-data store.
const range=document.createElement('div');range.id='predictionGradientRange';range.innerHTML='<p class="data-help">颜色表示政党，深浅表示数值；不代表当选概率。</p><div class="gradient-range"><label>下限<input id="predictionRangeMin" aria-label="预测着色下限" inputmode="decimal"></label><label>上限<input id="predictionRangeMax" aria-label="预测着色上限" inputmode="decimal" placeholder="票数自动"></label><span id="predictionRangeUnit">%</span></div><button id="applyPredictionRange" class="small-action">应用着色范围</button>';$('predictionDisplayBox').append(range);
$('applyPredictionRange').onclick=()=>{const min=Number($('predictionRangeMin').value||0),raw=$('predictionRangeMax').value,max=raw===''?(predictionMarginMode()||predictionIsVotes()?null:100):Number(raw);if(!Number.isFinite(min)||min<0||max!==null&&(!Number.isFinite(max)||max<=min)||!predictionIsVotes()&&(min>=100||max>100))return toast(predictionMarginMode()?'请填写有效范围；领先差距应在0—100个百分点之间':'请填写有效范围；得票率须在0—100%之间');pushHistory();state.gradient.min=min;state.gradient.max=max;state.gradient.marginManual=predictionMarginMode()&&max!==null;render();persist()};
$('predictionCandidateScope').onchange=()=>{pushHistory();state.predictionCandidateScope=$('predictionCandidateScope').value;state.predictionDisplay=state.predictionCandidateScope;state.gradient.min=0;state.gradient.max=predictionIsVotes()?null:100;if(typeof localPredictionActive==='function'&&localPredictionActive())state.localPredictionDisplay=state.predictionDisplay;render();persist()};
$('predictionDisplay').onchange=()=>{pushHistory();state.predictionDisplay=$('predictionDisplay').value==='composition'?'composition':state.predictionCandidateScope==='candidateVote'?'candidateVote':'topVote';state.gradient.min=0;state.gradient.max=predictionMarginMode()||predictionIsVotes()?null:predictionUsesGradient()?100:null;state.gradient.marginManual=false;render();persist()};
// Map and directory can both lead into the same candidate drawer.
const allCandidates=$('allCandidates');allCandidates.onclick=()=>openDirectory(true);
// Fresh visitors use the free canvas defaults from app.js. Saved legacy projects
// keep their stored data and remain available through local backup management.
syncInputs();syncWorkspace();if(data)render();
// Keep dense edit labels readable. Exports continue to draw every enabled label.
// The main renderer now synchronizes region numbers and their adjacent table; do not override it.
// Navigation label refresh is owned by app.js and coalesced after input settles.
// CSV tools stay together in the top Export/Plan menus instead of repeating beside the map.
const planMenu=document.querySelector('#planDialog .plan-backup-actions');
const templateAction=dirText('button','下载预测名单模板');templateAction.onclick=()=>exportPredictionCSV(true);
const importAction=dirText('button','导入预测表格 CSV');importAction.onclick=()=>$('predictionCsvFile').click();planMenu.append(templateAction,importAction);
// Close toolbar menus after an action or a click anywhere outside; opening one menu closes the other.
const headerMenus=[...document.querySelectorAll('.header-menu')];
for(const menu of headerMenus)menu.addEventListener('click',e=>{if(e.target.closest('button,a'))menu.open=false});
document.addEventListener('click',e=>{for(const menu of headerMenus)if(menu.open&&!menu.contains(e.target))menu.open=false});
