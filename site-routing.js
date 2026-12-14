/* Shareable, static-host-safe routes. Never serialize project data. */
(function(root){
 'use strict';
 const offices=["president","legislative","mayor","council","township","governor","provincial-council","national-assembly"];
 const futureOffices=['mayor','council','township'];
 const layers=['county','town','village','council','legislative'];
 const historyKeys=['villageTown','villageUnit','villageDistrict','villageBallot','villageMetric','villageBasis','villageCandidate','villageParty','villageView','level','metric','electorate','candidateScope','candidate','party','focus','townFocus','view','scope','overviewCounty','overviewArea','area','detailCounty','identity','detailDistrict','contest','years','analysis','nature','byContest','byTown'];
 const predictionKeys=['level','display','metric','electorate','candidate','district','scope','fill'];
 const freeKeys=['electorate','villageTown','villageUnit'];
 const choose=(v,allowed,fallback)=>allowed.includes(v)?v:fallback;
 const part=v=>encodeURIComponent(String(v));
 const queryKeys=mode=>mode==='history'?historyKeys:mode==='prediction'?predictionKeys:freeKeys;
 function parse(hash){
  try{
   if(typeof hash!=='string'||!hash.startsWith('#/')||hash.length>12000)return null;
   const raw=hash.slice(2),q=raw.indexOf('?'),path=q<0?raw:raw.slice(0,q),query=q<0?'':raw.slice(q+1);
   const parts=path.split('/').map(decodeURIComponent);
   if(parts.some(p=>p.length>240)||parts.length>5)return null;
   const mode=parts[0];let r;
   if(mode==='history'){
    if(!offices.includes(parts[1])||!/^\d{4}(?:-\d{4})?$/.test(parts[2]||''))return null;
    r={mode,office:parts[1],year:Number(parts[2].split('-').at(-1)),county:parts[3]||''};
    if(parts[4])r.area=parts[4];
   }else if(mode==='prediction'){
    if(parts[1]!=='2026'||!futureOffices.includes(parts[2])||parts.length>4)return null;
    r={mode,year:2026,office:parts[2],county:parts[3]||''};
   }else if(mode==='free'){
    if(!layers.includes(parts[1])||parts.length>3)return null;
    r={mode,level:parts[1],county:parts[2]||''};
   }else return null;
   const params=new URLSearchParams(query);
   for(const k of queryKeys(mode)){const v=params.get(k);if(v!==null&&v.length<=1024)r[k]=v}
   if(mode==='history'&&(['president','governor','national-assembly','provincial-council'].includes(r.office)||r.nature!=='by-election')){delete r.nature;delete r.byContest;delete r.byTown}
   return r;
  }catch(e){return null}
 }
 function format(r){
  if(!r)return '';
  let path;
  if(r.mode==='history'&&offices.includes(r.office)&&Number.isInteger(Number(r.year))){
   const y=String(r.yearLabel||r.year).replace('/','-');
   path=['history',r.office,y];if(r.county)path.push(r.county);
   if(r.county&&r.area&&(!r.detailCounty||r.detailCounty===r.county))path.push(r.area);
  }else if(r.mode==='prediction'&&futureOffices.includes(r.office)){
   path=['prediction','2026',r.office];if(r.county)path.push(r.county);
  }else if(r.mode==='free'&&layers.includes(r.level)){
   path=['free',r.level];if(r.county)path.push(r.county);
  }else return '';
  const q=new URLSearchParams();
  for(const k of queryKeys(r.mode)){
   if(k==='area'&&r.county&&r.area&&(!r.detailCounty||r.detailCounty===r.county))continue;
   if(r[k]!==undefined&&r[k]!==null&&r[k]!=='')q.set(k,String(r[k]));
  }
  return '#/'+path.map(part).join('/')+(q.size?'?'+q.toString():'');
 }
 // Old forecast bookmarks are geographic shortcuts, not editable forecast sessions.
 function canvasRoute(r){
  if(!r)return null;
  if(r.mode==='free')return {mode:'free',level:choose(r.level,layers,'county'),county:r.county||'',...(r.level==='council'?{electorate:choose(r.electorate,['regional','plains','mountain'],'regional')}: {}),...(['town','village'].includes(r.level)&&/^\d{8}$/.test(r.villageTown||'')?{villageTown:r.villageTown,...(r.level==='village'&&/^\d{11}$/.test(r.villageUnit||'')?{villageUnit:r.villageUnit}:{})}:{})};
  if(r.mode!=='prediction')return null;
  const level=r.office==='council'?'council':r.office==='township'||['town','overlay'].includes(r.level)?'town':'county';
  return {mode:'free',level,county:r.county||'',...(level==='council'?{electorate:choose(r.electorate||r.scope,['regional','plains','mountain'],'regional')}: {})};
 }
 const defaultHistoryHash='#/history/mayor/2026?level=county&metric=party&view=map';
 function initialHash(hash){return hash||defaultHistoryHash}
 const api={parse,format,canvasRoute,initialHash};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
 root.SiteRouting=api;
 const $=id=>document.getElementById(id);
 let started=false,restoring=false,sequence=0,timer=0,lastHash=null;
 const futureLevel={counties:'county',towns:'town',villages:'village',council:'council',legislative:'legislative'};
 const mapLevel={county:'counties',town:'towns',village:'villages',council:'council',legislative:'legislative'};
 const textValue=id=>$(id)?.value||'';
 function read(){
  if(root.HistoryByElection?.active())return root.HistoryByElection.route();
  if(root.History2022View?.active()){
   const r=root.History2022View.routeSelection();
   return {...r,mode:'history',analysis:r.view==='trends'&&root.HistoryObservation?.tab()!=='trends'?root.HistoryObservation?.tab():undefined};
  }
  if(state.workspaceMode==='free')return{mode:'free',level:futureLevel[state.level]||'county',county:state.county,villageTown:['villages','towns'].includes(state.level)?state.villageTown:undefined,villageUnit:state.level==='villages'?state.villageUnit:undefined,electorate:state.level==='council'?state.electorate.council:undefined};
  if(state.workspaceMode!=='prediction')return null;
  const vote=state.predictionDisplay==='candidateVote';
  return{mode:'prediction',office:state.predictionOffice,county:state.county,
   level:state.predictionOffice==='mayor'&&state.predictionScale==='overlay'?'town':state.predictionScale||'district',
   display:state.predictionDisplay,metric:vote?state.predictionVoteMetric:undefined,
   candidate:vote?state.localDisplayCandidate:undefined,
   district:vote?state.predictionRegion:undefined,scope:state.predictionOffice==='council'?state.councilViewScope:undefined,
   fill:state.fillMode==='solid'?'solid':undefined};
 }
 function write(replace=false){
  if(!started||restoring)return;
  const r=read();
  if(!r)return;
  if(r.mode==='history'&&r.nature!=='by-election'){
   const snap=root.History2022View.snapshot();
   if(root.HistoryEarlyWorkspace?.active()){if(!root.HistoryEarlyWorkspace.ready(r))return;}
   else if(!snap||snap.year!==r.year||!snap.elections?.some(e=>e.office===r.office))return;
   if($('historyOffice')?.value!==r.office||Number($('historyYear')?.value)!==r.year)return;
   if($('historyLoadStatus')&&!$('historyLoadStatus').hidden)return;
  }
  const hash=format(r);
  if(!hash)return;
  // Keep the site's home URL at the home atlas; only non-default user selections create a fragment.
  if(!root.location.hash&&r.mode==='history'&&r.office==='mayor'&&Number(r.year)===2026&&!r.county&&r.level==='county'&&r.metric==='party'&&r.view==='map'&&!r.nature&&!r.area&&!r.contest&&!r.focus&&!r.townFocus){lastHash='';return;}
  // Compare against the browser's encoded canonical fragment, not decoded text.
  if(root.location.hash!==hash){
   root.history[replace||root.parent!==root&&new URLSearchParams(root.location.search).get('compareCard')==='1'?'replaceState':'pushState'](null,'',root.location.pathname+root.location.search+hash);
  }
  lastHash=root.location.hash;
 }
 function schedule(){
  if(!started||restoring)return;
  clearTimeout(timer);timer=setTimeout(()=>write(false),80);
 }
 function applyFuture(r){
  const route=canvasRoute(r);if(!route)return;
  const county=data?.counties.some(f=>f.name===route.county)?route.county:'';
  if(root.History2022View?.active()||state.workspaceMode!=='free'||state.fillMode==='prediction')$('workspaceFree').click();
  state.level=mapLevel[route.level]||'counties';state.county=county;
  if(state.level==='council')state.electorate.council=route.electorate;
  state.villageTown=['villages','towns'].includes(state.level)&&data.towns.some(f=>f.id===route.villageTown&&(!county||f.county===county))?route.villageTown:'';if(!county&&state.villageTown)state.county=data.towns.find(f=>f.id===state.villageTown).county;state.villageUnit=state.villageTown&&state.level==='villages'?route.villageUnit||'':'';erase=false;syncInputs();render();persist();
 }
 async function apply(hash,initial=false){
  clearTimeout(timer);
  const token=++sequence;restoring=true;
  const r=parse(hash);
  const valid=()=>token===sequence;
  let ready=false;
  try{
   if(!data){await mapPromise;if(!data)throw Error('基础地图尚未载入')}
   if(!valid())return;
   if(typeof hash==='string'&&hash.startsWith('#plan-v1=')){if(!root.PlanShareUI)throw Error('分享模块尚未载入');await root.PlanShareUI.receive(hash);return}
   if(r?.mode==='history'){
    const ok=await root.SiteWorkspaceCategories.openHistory(r,valid);
    if(valid()&&!ok)throw Error('所选历史资料暂时无法载入');
    ready=!!ok;
   }else if(r)applyFuture(r);
   else if(!initial)applyFuture({mode:'free',level:'county'});
  }catch(error){
   if(valid()){toast(error.message||'无法恢复链接中的查询条件');if(r?.mode==='history')return}
  }finally{
   if(valid()){
    restoring=false;lastHash=root.location.hash;
    if(initial&&document.documentElement.classList.contains('atlas-boot')){
     if(ready){document.documentElement.classList.remove('atlas-boot');root.dispatchEvent(new Event('resize'));}
     else{const message=$('atlasBootStatus'),retry=$('atlasBootRetry');if(message)message.textContent='选举结果暂未载入，请重新尝试。';if(retry)retry.hidden=false;return;}
    }
    if(!r||r.mode!=='history'||r.nature==='by-election'&&root.HistoryByElection?.active()||root.History2022View?.routeReady?.(r))write(true);
   }
  }
 }
 function navigation(){
  if(!started||root.location.hash===lastHash)return;
  lastHash=root.location.hash;apply(initialHash(lastHash));
 }
 // Future map actions persist only the local project; the route stores its view.
 const originalPersist=persist;persist=function(){originalPersist();schedule()};
 root.addEventListener('historyselectionchange',schedule);
 root.addEventListener('site-route-change',schedule);
 // Contest and town selections must be shareable even before a fast reload.
 root.addEventListener('site-route-commit',()=>{clearTimeout(timer);write(false)});
 root.addEventListener('popstate',navigation);
 root.addEventListener('hashchange',navigation);
 document.addEventListener('change',schedule);
 document.addEventListener('click',event=>{
  // Commit the explicit return-to-overview route before a fast reload can read
  // the previous county fragment. All other routine changes remain debounced.
  if(event.target.closest?.('#returnTaiwanMap,#returnParentMap')){clearTimeout(timer);write(false);return}
  if(event.target.closest?.('#categoryFuture,#categoryHistory,#categoryAnalysis,#workspacePrediction,#workspaceFree,#historyViewCandidates,#historyViewOverview,#historyViewTrends,#trendSelectAll,#trendSelectNone'))schedule();
 });
 function start(){
  if(started)return;started=true;
  $('atlasBootRetry')?.addEventListener('click',()=>{
   const retry=$('atlasBootRetry'),message=$('atlasBootStatus');
   if(retry)retry.hidden=true;
   if(message)message.textContent='正在核对并载入2026年正式选举结果…';
   if(!data)startMapLoad();
   apply(initialHash(root.location.hash),true);
  });
  lastHash=root.location.hash;
  apply(initialHash(lastHash),true);
 }
 if(document.readyState==='loading'||(document.currentScript?.defer&&document.readyState!=='complete'))document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window==='undefined'?globalThis:window);
