'use strict';
/* 2022 election history. Source: CEC open data, assembled by taiwanvotes.tw. */
(()=>{
 const el=id=>document.getElementById(id), db={mayor:[],council:[],township:[],legislative:[]},titles={mayor:'县市长',council:'县市议员',township:'乡镇市区长',legislative:'立法机构民代'};
 let selectedParty='', active=false,kind='mayor',electorate='all',county='',metric='party',scale='district',candidateScope='top',selectedCandidate='',historicalFeatures=[],hsinchuGeometry=null,loaded=false,loading=null,lastResult=[],savedMapScope=null,unmatchedDistricts=new Set(),districtMetadata=[],currentResult=null,snapshotData=null,lastOpenedFeature=null;
 let routeDetail=null,villageLayerRequested=false,villageDrilldownScope=null;
 function villageContext(){return {office:presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind,year:presidentialMode?presidentialYear:legislativeMode?legislativeYear:localYear,county,ballot:legislativeMode?legislativeBallot:!presidentialMode&&kind==='council'&&['plains','mountain'].includes(electorate)?electorate:'regional'}}
 function syncVillageLevel(){const select=el('historyScale');if(![...select.options].some(o=>o.value==='village'))select.add(new Option('村里','village'));select.disabled=false;if(villageLayerRequested)select.value='village'}
 function renderVillageLayer(){syncHistoryControls();syncVillageLevel();el('scopeTitle').textContent=yearLabel()+' '+officeTitle()+' · '+(county||'全部地区')+' · 村里';el('historyFocusBox').hidden=true;el('historyLegislativeMapHint').hidden=true;window.HistoryVillages.render({...villageContext(),referenceCounties:presidentialMode?presidentialGeometry?.counties||[]:legislativeMode?legislativeAreaGeometry?.counties||[]:localGeometry?.counties||data.counties,referenceTowns:presidentialMode?presidentialGeometry?.towns||[]:legislativeMode?legislativeAreaGeometry?.towns||[]:localGeometry?.towns||data.towns,referenceDistricts:legislativeMode?legislativeGeometry:kind==='council'?historicalFeatures:[]})}
 function setVillageRange({county:nextCounty='',town='',unit=''}={}){if(window.HistoryEarlyWorkspace?.villageActive?.())return window.HistoryEarlyWorkspace.setVillageRange({county:nextCounty,town,unit});if(!active||!villageLayerRequested)return false;county=nextCounty;legislativeFocus='';townFocus='';window.HistoryVillages.setRange(town,unit,nextCounty);el('historyCounty').value=county;resultPage=0;switchMode();render();window.dispatchEvent(new Event('site-route-change'));return true}
 let presidentialMode=false,presidentialOffice='president',presidentialYear=2024,presidentialGeometry=null;
 const governorMode=()=>presidentialMode&&presidentialOffice==='governor';
 const presidentialTicketMode=()=>presidentialMode&&!governorMode();
 let legislativeMode=false,legislativeOffice='legislative',legislativeYear=2024,legislativeBallot='regional',legislativeGeometry=[],legislativeAreaGeometry=null,legislativeFocus='',townFocus='';
 const assemblyOffice=()=>legislativeMode&&legislativeOffice==='national-assembly';
 const assembly1996Mode=()=>assemblyOffice()&&legislativeYear===1996;
 const assemblyMode=()=>assemblyOffice()&&legislativeYear===2005;
 const provinceMode=()=>legislativeMode&&legislativeOffice==='provincial-council';
 const ballotLevels=(year,ballot)=>provinceMode()?(county?[['district','县市（选区）'],['town','乡镇市区']]:[['county','县市'],['town','乡镇市区']]):assembly1996Mode()?(county?[['district','选举区'],['town','乡镇市区']]:[['county','县市'],['town','乡镇市区']]):assemblyMode()?[['county','县市'],['town','乡镇市区']]:HistoryLegislative.levels(year,ballot);
 const ballotLabel=(year,ballot)=>provinceMode()?'台湾省区域议员':assembly1996Mode()?'“国大代表”区域代表':assemblyMode()?'“国大代表”名单票':HistoryLegislative.ballots(year).find(x=>x.value===ballot)?.label;
 let history2022Snapshot=null,loadingPresidentialId=0,localGeometry=null;
 let localYear=2022,history2026Manifest=null,history2026Snapshot=null,history2026Pending=null,history2026AvailabilityPending=null,original2022DistrictMetadata=[];
 const yearLabel=()=>presidentialMode?String(presidentialYear):legislativeMode?String(legislativeYear):HistoryLocal.yearLabel(localYear,kind);
 const publicationLabel=()=>HistoryCore.official2026Label(snapshotData);
 // Use the source contest's actual polling year for a local result, not its display cycle.
 function contestYear(contest){
  return contest?.election_date?.match(/^\d{4}/)?.[0]||
   String(snapshotData?.elections?.find(e=>e.election_id===contest?.election_id)?.year||'')||yearLabel();
 }
 function localContest(f,district){
  if(councilTownView())return null;
  // The normal 1998 snapshot has neither cycleYears nor partial coverage.
  // Resolve only the exact adjudicated constituency before the legacy guard.
  if(!presidentialMode&&!legislativeMode&&kind==='township'&&localYear===1998&&f.county==='新竹县'&&f.name==='尖石乡'){
   const c=snapshotData?.contests?.find(c=>c.contest_id==='1998-township:新竹县:regional:尖石乡'&&c.judicial_result_pending===true&&c.tally_basis==='judicial_final_partial');
   if(c)return c;
  }
  if(!snapshotData?.cycleYears&&!partialTownship())return null;
  const contests=snapshotData.contests;
  if(district)return contests.find(c=>c.contest_id===district.id);
  const ids=new Set(snapshotData.elections.filter(e=>e.office===kind).map(e=>e.election_id));
  return contests.find(c=>ids.has(c.election_id)&&c.county_name===f.county&&
   (kind==='mayor'||kind==='township'&&c.district_name===f.name||
    kind==='council'&&HistoryCore.identity(c.electorate)===HistoryCore.identity(f.electorate)&&
    HistoryCore.districtNumber(c.district_name)===HistoryCore.districtNumber(f.name)));
 }
 function localResultYear(f,district){return contestYear(localContest(f,district))}
 const archivedCouncil=()=>!legislativeMode&&!presidentialMode&&kind==='council'&&localYear===1994;
 const partialTownship=()=>!legislativeMode&&!presidentialMode&&kind==='township'&&
  snapshotData?.elections?.some(e=>e.office==='township'&&e.coverage==='partial');
 const officeTitle=()=>provinceMode()?'台湾省议员':assemblyOffice()?'“国大代表”':presidentialMode?(governorMode()?'台湾省长':'台湾地区领导人'):titles[kind];
 const wholeScope=()=>governorMode()||provinceMode()?'台湾省':'全台';
 function appendLocalPrecinctDownload(scope){
  const archive=HistoryLocal.regularPrecinctDownload(scope);
  if(!archive)return;
  const link=document.createElement('a');
  link.href=archive.path;link.download='';link.textContent=archive.label;
  el('historyDialogMessage').append(' · '+archive.count+' 个投开票所（跨村合组保留） ',link);
 }
 function appendContestSource(contest){
  if(!contest?.source_url)return;
  const source=document.createElement('a');
  source.href=contest.source_url;source.target='_blank';source.rel='noopener';
  source.textContent='资料来源 ↗';el('historyDialogMessage').append(' · ',source);
  if(contest.profile_source){
   const profile=source.cloneNode();
   profile.href=contest.profile_source;profile.textContent='投开票统计 ↗';
   el('historyDialogMessage').append(' · ',profile);
  }
 }
 const councilTownView=()=>!legislativeMode&&!presidentialMode&&kind==='council'&&scale==='town';
 const legislativeTownView=()=>legislativeMode&&scale==='town';
 const regionalLegislativeTownView=()=>legislativeMode&&legislativeBallot==='regional'&&scale==='town';
 const areaLeading=()=>presidentialMode||legislativeMode&&(legislativeBallot!=='regional'||regionalLegislativeTownView())||mayorTownView()||councilTownView()||legislativeTownView();
 const norm=x=>simplify(String(x||'')).trim();
 const protectedCandidateNames=new Set(['魏耀乾','李乾龙','陈民乾','米甘幹．理佛克']);
 const normCandidate=x=>{
  const name=String(x||'').trim();
  return protectedCandidateNames.has(name)?name:name.split('乾').map(simplify).join('乾');
 };
 const normalizeParty=name=>HistoryCore.historicalParty(name,norm).replace(/^中国台湾少数民族党$/,'中国台湾原住民党');
 const partyColor=p=>predictionParty(p).color;
 // Independent tickets retain distinct candidate records, but share black.
 const ticketMapColor=party=>isIndependentParty(party)?'#000000':partyColor(party);
 // Use the exact high-contrast nonlinear palette of the 2026 election view.
 const tone=(color,value,range)=>!voteMetric()&&metric!=='seats'?color:ElectionCore.shade(color,value,range.min,range.max,metric);
 const electionKey=r=>[r.type,r.electorate,r.level,r.county,r.town,r.village,r.district,r.number,r.name].join('|');
 const dbIds=new Set();
 const addRows=(rows,sourceYear=null)=>{let added=0;for(const src of rows){
  if(!['mayor','council','township','legislative'].includes(src.type))continue;
  const originalName=sourceYear===2026&&src.candidateId==='council:10018:07:001'&&src.type==='council'&&src.county==='新竹市'&&src.district==='新竹市第7选举区'?window.CandidateNameNormalization?.scopedHsinchu2026Name({year:sourceYear,office:src.type,ballot:src.electorate,countyCode:'10018'},src):undefined;
  const r={type:src.type,electorate:HistoryCore.identity(src.electorate),level:src.level||'raw',county:norm(src.county),town:norm(src.town),village:norm(src.village),district:norm(src.district),number:String(src.number||''),name:originalName==='林夏陞'?originalName:normCandidate(src.name),gender:norm(src.gender),deputyName:norm(src.deputy_name),deputyGender:norm(src.deputy_gender),incumbent:src.incumbent,party:normalizeParty(src.party),votes:HistoryCore.historicalVote(src.votes),elected:src.elected===true||src.elected==='true'};
  if(src.tally_basis)r.tally_basis=src.tally_basis;
  // Preserve one proven partial judicial scope without treating unverified totals or winner status as known.
  if(src.judicial_result_pending===true&&src.tally_basis==='judicial_final_partial'&&src.type==='township'&&src.county==='新竹县'&&src.town==='尖石乡'&&src.level==='town'){
   r.judicial_result_pending=true;r.elected=src.elected;
   if(src.votes===null)r.votes=null;
  }
  if(!r.county||!r.name||(!Number.isFinite(r.votes)||r.votes<0)&&!(r.judicial_result_pending&&r.votes===null))continue;
  const key=electionKey(r);if(dbIds.has(key))continue;dbIds.add(key);db[r.type].push(r);added++;
 }return added};
 async function snapshot(){
  if(loaded)return true;
  if(loading)return loading;
  loading=(async()=>{
   const indicator=el('historyLoadStatus'),message='正在载入 2022 年历史选举数据…';
   const ownsStatus=indicator&&(indicator.hidden||!indicator.textContent.startsWith('正在'));
   if(ownsStatus){indicator.hidden=false;indicator.textContent=message}
   try{
    const [resp,metaResp,geoResp]=await Promise.all([fetch('assets/history-2022.json?v=20261115-chiayi-rerun-v3',{cache:'default'}),fetch('assets/history-council-districts-2022.json?v=20261215-shared-quota1',{cache:'default'}),fetch('assets/history-hsinchu-geography-2022.json?v=20261103-history-v103')]);
    if(!resp.ok)throw Error('历史投票数据 HTTP '+resp.status);if(!metaResp.ok)throw Error('2022议员选区资料 HTTP '+metaResp.status);
    const raw=await resp.json(),meta=await metaResp.json();
    if(meta.year!==2022||meta.districtCount!==215||!Array.isArray(meta.rows)||meta.rows.reduce((n,x)=>n+x.seats,0)!==910)throw Error('2022议员选区资料未通过完整性核验');
    const obj=HistoryLocal.correctElectionDates(HistoryLocal.reconcile2022Council(raw,meta,norm));
    districtMetadata=meta.rows.map(d=>({...d,county:norm(d.county),name:norm(d.name),scope:norm(d.scope),scopeTowns:d.scopeTowns.map(norm),electorate:HistoryCore.identity(d.electorate)}));original2022DistrictMetadata=districtMetadata.slice();if(!geoResp.ok)throw Error('2022新竹市地图载入失败');hsinchuGeometry=await geoResp.json();if(hsinchuGeometry.year!==2022||hsinchuGeometry.features?.length!==5)throw Error('2022新竹市选区范围不完整');
    if(obj.schemaVersion!==2||obj.year!==2022||!Array.isArray(obj.rows)||obj.rows.length<8000)throw Error('历史快照内容不完整或版本不兼容');
    history2022Snapshot=obj;
    if(!snapshotData){addRows(obj.rows);snapshotData=obj;window.dispatchEvent(new CustomEvent('historysnapshotready',{detail:{snapshot:obj}}))}
    loaded=true;
    if(ownsStatus&&indicator.textContent===message){indicator.textContent='';indicator.hidden=true}return true
   }catch(error){
    if(ownsStatus&&indicator.textContent===message)indicator.textContent='历史数据暂时未能载入：'+error.message;
    return false;
   }finally{loading=null}
  })();
  return loading
 }

 function updateYearOptions(office=el('historyOffice').value){
  const years=window.HistoryElectionCatalog.selectionYears(office,history2026Manifest?.status==='published',window.SiteWorkspaceCategories?.group()==='analysis'),select=el('historyYear');
  const requested=HistoryLocal.cycleYear(Number(select.value),office);
  const chosen=years.includes(requested)?requested:(office==='provincial-council'?1994:office==='national-assembly'?2005:office==='governor'?1994:office==='president'||office==='legislative'?2024:years.includes(localYear)?localYear:2022);
  const standard=Array.from(select.options);
  if(standard.length!==years.length||years.some((year,i)=>Number(standard[i]?.value)!==year)){
   select.replaceChildren(...years.map(year=>new Option(HistoryLocal.yearLabel(year,office),String(year))));
  }
  for(const option of select.options){
   const label=HistoryLocal.yearLabel(Number(option.value),office);
   if(option.textContent!==label)option.textContent=label;
  }
  select.value=String(chosen);
  return chosen;
 }

 function verified2026SharedQuota(snapshot,metadata,contest){
  if(snapshot?.year!==2026||contest?.election_id!=='2026-council')return null;
  const group=contest.reserved_seats_group,ids=group?.contestIds,numberList=formalSharedQuotaDistricts(group);
  if(!numberList||!ids.includes(contest.contest_id)||!Number.isInteger(group.reserved)||group.reserved<0||typeof group.id!=='string'||!group.id||typeof group.source!=='string'||!/^https:\/\//.test(group.source)||group.method!=='official'||!['mountain','plains'].includes(group.electorate))return null;
  if(group.county!==contest.county_name||group.electorate!==contest.electorate)return null;
  const contests=snapshot.contests||[],members=ids.map(id=>contests.filter(c=>c.contest_id===id&&c.election_id==='2026-council'));
  if(members.some(x=>x.length!==1))return null;
  if(members.some(([x])=>{
   const g=x.reserved_seats_group,d=metadata.filter(m=>m.id===x.contest_id&&m.type==='council'),memberNumber=Number(x.contest_id.split(':')[2]);
   return !g||g.id!==group.id||g.county!==group.county||g.electorate!==group.electorate||g.reserved!==group.reserved||g.method!==group.method||g.source!==group.source||JSON.stringify(g.contestIds)!==JSON.stringify(ids)||x.county_name!==group.county||x.electorate!==group.electorate||x.reserved_seats!==(group.reserved===0?0:null)||!Number.isInteger(x.seats)||x.seats<1||d.length!==1||norm(d[0].county)!==norm(x.county_name)||HistoryCore.identity(d[0].electorate)!==x.electorate||Number(d[0].number||HistoryCore.districtNumber(d[0].name)||d[0].id.split(':').at(-1))!==memberNumber||d[0].seats!==x.seats;
  })||group.reserved>members.reduce((n,[x])=>n+x.seats,0))return null;
  return {...group};
 }
 function year2026DistrictMetadata(){
  const metadata=(candidateDatabase?.districts||[]).filter(d=>d.type==='council');
  return metadata.map(d=>{
   const row={...d,county:norm(d.county),name:norm(d.name),scope:norm(d.scope),
    scopeTowns:[],number:Number(d.number||HistoryCore.districtNumber(d.name)||d.id.split(':').at(-1)),
    electorate:HistoryCore.identity(d.electorate)};
   const contest=(snapshotData?.contests||[]).find(c=>c.election_id==='2026-council'&&c.contest_id===d.id);
   if(contest?.reserved_seats_group){
    const group=verified2026SharedQuota(snapshotData,metadata,contest);
    // A grouped quota must never be shown as an individual district entitlement.
    return {...row,womenReserved:group?contest.reserved_seats:null,womenReservedGroup:group,womenReservedMethod:group?'official_shared_group':null};
   }
   // A metadata-only collective label without a validated official group is pending.
   if(/合計|合计|共享/.test(String(d.womenReservedNote||d.womenReservedLabel||'')))return {...row,womenReserved:null,womenReservedGroup:null};
   return row;
  });
 }
 // Bound the fetch AND response body read; rejected requests remain retryable.
 async function fetchOfficial2026(url,cache,format,timeout){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
   const response=await fetch(url,{cache,signal:controller.signal});
   if(!response.ok)throw Error('2026资料 HTTP '+response.status);
   return await response[format]();
  }catch(error){
   if(controller.signal.aborted)throw Error('2026资料载入超时，请重试');
   throw error;
  }finally{clearTimeout(timer)}
 }
 let history2026CheckStatus='unchecked';
 function check2026Availability(){
  if(history2026AvailabilityPending)return history2026AvailabilityPending;
  const pending=(async()=>{
   try{
    const manifest=await fetchOfficial2026('assets/history-2026-availability.json?v=20261116-polling-gate','no-store','json',15000);
    if(manifest?.schemaVersion===1&&manifest.year===2026&&manifest.status==='published'&&manifest.file==='assets/history-2026.json'&&!candidateDatabase)await ensureCandidateDatabase();
    if(!HistoryCore.official2026Manifest(manifest,candidateDatabase)){
     if(manifest?.schemaVersion===1&&manifest.year===2026&&manifest.status==='awaiting_results'&&!history2026Manifest){history2026CheckStatus='awaiting';return false}
     throw Error('2026发布清单无效或已发布版本暂不可用');
    }
    if(history2026Manifest?.resultStatus==='certified'&&manifest.resultStatus!=='certified')throw Error('正式公告版本不得降级');
    const version=manifest.sha256.toLowerCase();
    if(history2026Manifest?.sha256===version&&history2026Manifest.resultStatus!==manifest.resultStatus)throw Error('发布状态变化必须对应新的结果文件校验值');
    const changed=history2026Manifest?.sha256!==version;
    if(changed){history2026Snapshot=null;history2026Pending=null}
    history2026Manifest={...manifest,sha256:version};
    window.HISTORY_2026_RESULTS_AVAILABLE=true;
    window.HISTORY_2026_RESULT_VERSION=version;
    history2026CheckStatus='published';
    if(changed){
     if(!['president','governor','legislative','national-assembly','provincial-council'].includes(el('historyOffice').value))updateYearOptions();
     window.HistoryWorkspace?.render?.();
    }
    return true;
   }catch(error){history2026CheckStatus='error';console.warn('2026结果发布状态暂不可用',error.message);return false}
  })();
  history2026AvailabilityPending=pending;
  pending.then(()=>{if(history2026AvailabilityPending===pending)history2026AvailabilityPending=null});
  return pending;
 }
 async function loadOfficial2026(){
  const manifest=history2026Manifest;
  if(!HistoryCore.official2026Manifest(manifest,candidateDatabase))throw Error('2026年正式资料尚未发布');
  if(history2026Snapshot)return history2026Snapshot;
  if(!history2026Pending){
   const pending=(async()=>{
    const [bytes,notices]=await Promise.all([
     fetchOfficial2026(manifest.file+'?v='+manifest.sha256,'reload','arrayBuffer',60000),
     fetchOfficial2026('assets/history-2026-winner-notices.json?v=20261204-central-winners2','no-store','json',8000).catch(()=>null)
    ]);
    let shard=await HistoryCore.decodeOfficial2026(bytes,manifest,candidateDatabase,window.crypto);
    if(notices)try{shard=HistoryCore.attach2026WinnerNotices(shard,notices)}catch(error){console.warn('2026正式当选公告尚未通过核对',error.message)}
    if(history2026Manifest?.sha256!==manifest.sha256)throw Error('正式结果版本已更新，请重新载入');
    history2026Snapshot=shard;return shard;
   })();
   history2026Pending=pending;
   pending.catch(()=>{if(history2026Pending===pending)history2026Pending=null});
  }
  return history2026Pending;
 }
 async function prepareCouncilTownSnapshot(shard,office){
  if(office!=='council')return shard;
  let archive={},townError='';
  try{archive=await HistoryLocal.loadCouncilTownArchive(shard)}catch(error){townError=error.message}
  return {...shard,...(shard.year===2026?{councilTownArchive2026:archive}:{}),councilTownData:HistoryLocal.councilTownViewData(shard,archive,norm),councilTownError:townError};
 }
 function showLocalSnapshot(shard,office,geometry=null){
  presidentialMode=false;presidentialGeometry=null;legislativeMode=false;
  legislativeAreaGeometry=null;legislativeFocus='';townFocus='';
  localYear=shard.year;localGeometry=geometry;kind=office;
  if(!['district','town','county'].includes(scale))scale='district';
  for(const type of ['mayor','council','township'])db[type].length=0;
  if(localYear===2026)shard=window.HistoryCEC2026Recount?.applyPublished(shard)||shard;
  dbIds.clear();addRows(shard.rows,localYear);
  snapshotData=shard;
  const districts=geometry?HistoryLocal.councilMap(shard,geometry,HistoryCore.mergePaths):null;
  districtMetadata=districts?.districts||(localYear===2026?year2026DistrictMetadata():original2022DistrictMetadata.slice());
  historicalFeatures=districts?.features||[];
  const counties=geometry?HistoryLocal.availableCounties(shard,office,norm):COUNTY_ORDER;
  updateHistoricCounties(counties);
  candidateScope='top';selectedCandidate='';resultPage=0;
  el('historyYear').value=String(localYear);
  switchMode();window.dispatchEvent(new CustomEvent('historysnapshotready',{detail:{snapshot:shard}}));render();
 }
 async function activateLocalYear(year,office=el('historyOffice').value){
  if(!active)return;
  const token=++loadingPresidentialId,indicator=el('historyLoadStatus');
  if(year!==2026){
   const label=HistoryLocal.yearLabel(year,office);
   indicator.hidden=false;indicator.textContent='正在载入 '+label+' 年地方选举结果…';
   try{
    if(year===2022){
     if(!await snapshot())throw Error('2022 年资料暂时不可用');
     if(token!==loadingPresidentialId||!active)return;
     const prepared=await prepareCouncilTownSnapshot(history2022Snapshot,office);if(token!==loadingPresidentialId||!active)return;
     showLocalSnapshot(prepared,office);
    }else{
     const [shard,reference]=await Promise.all([HistoryLocal.loadCycle(year,office),year<=2010?HistoryPresidential.load(2008):null]);
     if(token!==loadingPresidentialId||!active)return;
     if(!shard.elections.some(e=>e.office===office))throw Error('当年没有这类选举');
     const prepared=await prepareCouncilTownSnapshot(shard,office);if(token!==loadingPresidentialId||!active)return;
     const geometry=HistoryLocal.geometry({...shard,rows:[...shard.rows,...(prepared.councilTownData?.districtRows||prepared.councilTownData?.rows||[])]},data,reference,norm,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
     showLocalSnapshot(prepared,office,geometry);
    }
    indicator.hidden=true;indicator.textContent='';
   }catch(error){
    if(token!==loadingPresidentialId)return;
    indicator.hidden=false;indicator.textContent=label+' 年地方选举结果载入失败：'+error.message;
    
   }
   return;
  }
  indicator.hidden=false;indicator.textContent='正在核对2026年结果发布状态…';
  await check2026Availability();
  if(token!==loadingPresidentialId||!active)return;
  if(history2026Manifest?.status!=='published'){
   indicator.hidden=true;indicator.textContent='';el('historyYear').value=String(localYear);
   toast(history2026CheckStatus==='error'?'暂时无法核实2026年发布状态，请重新检查':'2026年正式得票尚未发布');return;
  }
  indicator.hidden=false;indicator.textContent='正在核对2026年正式结果数据…';
  try{
   if(!await snapshot())throw Error('历史工作台暂时不可用');
   if(token!==loadingPresidentialId||!active)return;
   const verified=await loadOfficial2026();
   if(token!==loadingPresidentialId||!active||['president','governor','legislative','national-assembly','provincial-council'].includes(el('historyOffice').value))return;
   const prepared=await prepareCouncilTownSnapshot(verified,office);if(token!==loadingPresidentialId||!active)return;
     showLocalSnapshot(prepared,office);
   indicator.hidden=true;indicator.textContent='';
  }catch(error){
   if(token!==loadingPresidentialId)return;
   indicator.hidden=false;indicator.textContent='2026年官方结果载入失败：'+error.message;
  }
 }
 check2026Availability();

 function updateHistoricCounties(counties,wholeLabel='所有县市'){
  const list=el('historyCounty'),previous=county;
  const ordered=HistoryCore.orderedCountyNames(counties);
  syncHistoryOptions(list,[[wholeLabel,''],...ordered.map(c=>[c,c])]);
  county=ordered.includes(previous)?previous:'';
  list.value=county;
 }

 async function activateLegislative(year){
  year=Number(year);if(!HistoryLegislative.YEARS.includes(year))year=2024;
  const requestId=++loadingPresidentialId,indicator=el('historyLoadStatus');
  indicator.hidden=false;indicator.textContent='正在载入 '+year+' 年立法机构民代选举结果…';
  try{
   const [shard,ready,geometryReference,regionalMap,kaohsiungVillages]=await Promise.all([
    HistoryLegislative.load(year),snapshot(),
    year===1992?HistoryLegislative.load(1995):Promise.resolve(null),
    year>=2008?HistoryLegislative.loadMap(undefined,year):Promise.resolve(null),
    HistoryLegislative.loadKaohsiungVillages(year),
    // Profile failures must not prevent browsing valid election results.
    HistoryLegislativeTurnout.load(year).catch(error=>{console.warn('历史投票统计暂未载入',error.message);return null})
   ]);
   if(!ready)throw Error('历史工作台暂时不可用');
   if(requestId!==loadingPresidentialId||!active||el('historyOffice').value!=='legislative')return;
   db.legislative.length=0;dbIds.clear();const townRows=HistoryLegislative.townRows(shard);addRows([...shard.rows.filter(r=>r.level!=='town'),...townRows]);
   const wasLegislative=legislativeMode;
    legislativeMode=true;legislativeOffice='legislative';presidentialMode=false;legislativeYear=year;kind='legislative';snapshotData={...shard,legislativeTownRows:townRows};
    if(!wasLegislative||!['county','district','town'].includes(scale))scale='county';legislativeFocus='';townFocus='';
    legislativeAreaGeometry=HistoryLegislative.scopeGeometry(shard,data,norm,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
    if(year>=2008){const audit=HistoryLegislative.auditPartyTownVotes(shard,legislativeAreaGeometry);if(!audit.valid)throw Error('不分区政党票乡镇数据与底图未能逐项核对：'+audit.errors.slice(0,4).join('；'))}
    const legacyMap={...data,towns:legislativeAreaGeometry.towns,counties:legislativeAreaGeometry.counties,villages:kaohsiungVillages};
   if(year<2008)legislativeGeometry=HistoryLegislative.districtGeometry(shard,geometryReference||shard,legacyMap,norm,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
   else{
    legislativeGeometry=HistoryLegislative.periodSingleMemberGeometry(shard,regionalMap,legacyMap,norm,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
   }
   legislativeBallot=mapBallots(year).some(b=>b.value===mainBallot(electorate))?mainBallot(electorate):'all';electorate=legislativeBallot;
   const available=ballotLevels(year,legislativeBallot).map(item=>item[0]);
   scale=available.includes(scale)?scale:available[0];
    // No nationwide map tier: all-area geography is controlled by map range.
   updateHistoricCounties([...new Set(shard.rows.filter(row=>row.level==='county'&&row.electorate==='regional').map(row=>row.county).filter(Boolean))]);
   el('historyYear').value=String(year);candidateScope='top';selectedCandidate='';resultPage=0;
   indicator.hidden=true;indicator.textContent='';window.dispatchEvent(new CustomEvent('historysnapshotready',{detail:{snapshot:snapshotData}}));
   switchMode();render();
  }catch(error){if(requestId!==loadingPresidentialId)return;indicator.hidden=false;indicator.textContent=year+' 年立法机构民代结果载入失败：'+error.message;toast(indicator.textContent)}
 }
 let provinceOriginal1994=null;
 async function activateProvince(){
  const requestId=++loadingPresidentialId,indicator=el('historyLoadStatus');indicator.hidden=false;indicator.textContent='正在载入1994年台湾省议员选举…';
  try{
   const [source,ready]=await Promise.all([HistoryProvincialCouncil.load(1994),snapshot()]);if(!ready)throw Error('历史工作台暂时不可用');
   if(requestId!==loadingPresidentialId||!active||el('historyOffice').value!=='provincial-council')return;
   const g=HistoryProvincialCouncil.geometry(source,data,norm,HistoryCore.mergePaths),shard=HistoryProvincialCouncil.workspaceSnapshot(source,norm);
   provinceOriginal1994=source;
   db.legislative.length=0;dbIds.clear();addRows(shard.rows.filter(r=>r.electorate==='regional').map(r=>({...r,type:'legislative'})));
   legislativeMode=true;legislativeOffice='provincial-council';presidentialMode=false;legislativeYear=1994;kind='legislative';snapshotData=shard;
   legislativeGeometry=g.districts;legislativeAreaGeometry=g;legislativeBallot='regional';electorate='regional';scale=county?'district':'county';legislativeFocus='';townFocus='';candidateScope='top';selectedCandidate='';resultPage=0;metric='party';
   updateHistoricCounties(g.countyNames,'台湾省');el('historyYear').value='1994';indicator.hidden=true;indicator.textContent='';
   window.dispatchEvent(new CustomEvent('historysnapshotready',{detail:{snapshot:shard}}));switchMode();render();
  }catch(error){if(requestId!==loadingPresidentialId)return;indicator.hidden=false;indicator.textContent='1994年省议员结果读取失败：'+error.message;}
 }
 async function activateAssembly1996(){
  const requestId=++loadingPresidentialId,indicator=el('historyLoadStatus');indicator.hidden=false;indicator.textContent='正在载入1996年“国大代表”选举…';
  try{
   const [source,ready]=await Promise.all([HistoryAssembly1996.load(),snapshot()]);if(!ready)throw Error('历史工作台暂时不可用');
   if(requestId!==loadingPresidentialId||!active||el('historyOffice').value!=='national-assembly')return;
   const shard=HistoryAssembly1996.workspaceSnapshot(source,norm),g=HistoryAssembly1996.geometry(shard,data,norm,HistoryCore.mergePaths);
   db.legislative.length=0;dbIds.clear();addRows(shard.rows.filter(r=>r.electorate==='regional').map(r=>({...r,type:'legislative'})));
   legislativeMode=true;legislativeOffice='national-assembly';presidentialMode=false;legislativeYear=1996;kind='legislative';snapshotData=shard;
   legislativeGeometry=g.districts;legislativeAreaGeometry=g;legislativeBallot='regional';electorate='regional';scale=county?'district':'county';legislativeFocus='';townFocus='';candidateScope='top';selectedCandidate='';resultPage=0;metric='party';
   updateHistoricCounties(g.countyNames);el('historyYear').value='1996';indicator.hidden=true;indicator.textContent='';
   window.dispatchEvent(new CustomEvent('historysnapshotready',{detail:{snapshot:shard}}));switchMode();render();
  }catch(error){if(requestId!==loadingPresidentialId)return;indicator.hidden=false;indicator.textContent='1996年代表结果读取失败：'+error.message;}
 }
 async function activateAssembly(year=2005){
  if(Number(year)===1996)return activateAssembly1996();
  const requestId=++loadingPresidentialId,indicator=el('historyLoadStatus');
  indicator.hidden=false;indicator.textContent='正在载入 2005 年“国大代表”名单票…';
  try{
   const [source,ready]=await Promise.all([HistoryNationalAssembly.load(2005),snapshot()]);if(!ready)throw Error('历史工作台暂时不可用');
   if(requestId!==loadingPresidentialId||!active||el('historyOffice').value!=='national-assembly')return;
   const shard=HistoryNationalAssembly.workspaceSnapshot(source),g=HistoryNationalAssembly.geometry(source,data,norm,HistoryCore.mergePaths);
   db.legislative.length=0;dbIds.clear();addRows(shard.rows.filter(r=>r.level!=='national').map(r=>({...r,type:'legislative'})));
   legislativeMode=true;legislativeOffice='national-assembly';presidentialMode=false;legislativeYear=2005;kind='legislative';snapshotData=shard;
   legislativeGeometry=[];legislativeAreaGeometry=g;legislativeBallot='party';electorate='party';scale='county';legislativeFocus='';townFocus='';candidateScope='top';selectedCandidate='';resultPage=0;
   metric=['party','share','votes'].includes(metric)?metric:'party';
   updateHistoricCounties(g.countyNames);el('historyYear').value='2005';
   indicator.hidden=true;indicator.textContent='';window.dispatchEvent(new CustomEvent('historysnapshotready',{detail:{snapshot:shard}}));switchMode();render();
  }catch(error){if(requestId!==loadingPresidentialId)return;indicator.hidden=false;indicator.textContent='2005年名单票读取失败：'+error.message;}
 }
 async function activatePresidential(year,office='president'){
  const governor=office==='governor',provider=governor?HistoryGovernor:HistoryPresidential;
  year=Number(year);
  if(!provider.YEARS.includes(year))year=governor?1994:2024;
  const requestId=++loadingPresidentialId;
  const indicator=el('historyLoadStatus');
  indicator.hidden=false;indicator.textContent='正在载入 '+year+' 年'+(governor?'台湾省长':'台湾地区领导人')+'选举结果…';
  
  try{
   const [shard,ready]=await Promise.all([provider.load(year),snapshot()]);
   if(!ready)throw Error('2022历史工作台暂时不可用');
   if(!data||!Array.isArray(data.towns))throw Error('地图几何尚未载入');
   const geometry=provider.geometry(shard,data,norm,HistoryCore.mergePaths);
   if(requestId!==loadingPresidentialId||!active||el('historyOffice').value!==office)return;
   if(!presidentialMode||!['district','town'].includes(scale))scale='district';
    db.mayor.length=0;dbIds.clear();
   addRows(shard.rows.map(row=>({...row,type:'mayor'})));
   // Fully exit the previously selected legislative office. Without this,
    // historical map items are presidential counties but record keys and
    // state.level still resolve through legislative regions, leaving the
    // whole presidential map uncolored after an office switch.
    legislativeMode=false;
    legislativeGeometry=[];
    legislativeAreaGeometry=null;
    legislativeFocus='';townFocus='';
    presidentialMode=true;presidentialOffice=office;presidentialYear=year;presidentialGeometry=geometry;
   kind='mayor';snapshotData=shard;
   updateHistoricCounties(geometry.countyNames,governor?'台湾省':undefined);
   el('historyYear').value=String(year);
   metric=['party','share','votes'].includes(metric)?metric:'party';
   candidateScope='top';selectedCandidate='';resultPage=0;
   indicator.hidden=true;indicator.textContent='';
   window.dispatchEvent(new CustomEvent('historysnapshotready',{detail:{snapshot:shard}}));
   switchMode();render();
  }catch(error){
   if(requestId!==loadingPresidentialId)return;
   indicator.hidden=false;indicator.textContent=year+' 年历史结果载入失败：'+error.message;
  }
 }
 const allLegislative=()=>legislativeMode&&['all','minority'].includes(legislativeBallot);
 const allCouncil=()=>kind==='council'&&['all','minority'].includes(electorate);
 const minorityIds=['plains','mountain','indigenous'];
 const councilAccept=id=>electorate==='all'||id===electorate||electorate==='minority'&&minorityIds.includes(id);
 const mainBallot=id=>minorityIds.includes(id)?'minority':id;
 const combinedMap=()=>active&&(allLegislative()||allCouncil());
 const mapBallots=year=>provinceMode()?[{value:'regional',label:'区域省议员'}]:assembly1996Mode()?[{value:'regional',label:'区域代表'}]:assemblyMode()?[{value:'party',label:'名单票'}]:HistoryLegislative.ballots(year).filter(b=>year>=2008||b.value!=='party');
 const combinedIdentities=()=>{
  if(allLegislative())return legislativeBallot==='minority'?['plains','mountain']:legislativeYear<2008?['regional','plains','mountain']:['regional','party','plains','mountain'];
  const selected=[...districtMetadata,...db.council].filter(r=>!county||norm(r.county)===county),present=minorityIds.filter(id=>selected.some(r=>HistoryCore.identity(r.electorate)===id));
  const pooledOnly=present.includes('indigenous')&&!present.some(id=>id==='plains'||id==='mountain');
  const ids=pooledOnly?['indigenous']:['plains','mountain',...(present.includes('indigenous')?['indigenous']:[])];
  return [...(electorate==='minority'?[]:['regional']),...ids];
 };
 const localLegislativeLevel=id=>legislativeTownView()?'town':id==='regional'?'district':legislativeBallot==='minority'?(scale==='town'?'town':'county'):county&&db.legislative.some(r=>r.electorate===id&&r.county===county&&r.level==='town')?'town':'county';
 const combinedLegislativeRows=()=>{const levels=Object.fromEntries(combinedIdentities().map(id=>[id,localLegislativeLevel(id)]));return db.legislative.filter(r=>(!county||r.county===county)&&r.level===levels[r.electorate]&&(!legislativeTownView()||matchesTownFocus(r)))};
 function legislativeNationalRows(){
  if(!legislativeMode)return [];
  return(snapshotData?.rows||[]).filter(r=>r.electorate===legislativeBallot&&r.level==='national').map(src=>({
   type:'legislative',electorate:src.electorate,level:'national',county:'全部地区（含金门、马祖）',town:'',
   district:src.district||'',number:String(src.number||''),name:normCandidate(src.name),
   party:normalizeParty(src.party),votes:HistoryCore.historicalVote(src.votes),elected:src.elected===true,
   gender:norm(src.gender),incumbent:src.incumbent
  })).filter(r=>r.votes!==null);
 }
 function legislativeDisplayRows(){
  if(legislativeMode&&legislativeYear===1992&&!county&&scale==='county'&&
   ['plains','mountain'].includes(legislativeBallot)){
   // The all-area table retains the official nationwide totals.
   const national=legislativeNationalRows();if(national.length)return national;
  }
  return recordsInView();
 }
 const legislativePartyTownView=()=>legislativeMode&&(assemblyMode()||legislativeYear>=2008)&&legislativeBallot==='party'&&scale==='town';
 function legislativeCurrentLevel(){
  if(legislativeBallot==='regional'&&!regionalLegislativeTownView())return 'district';
  return scale==='town'?'town':'county';
 }
 const districtFocus=()=>legislativeFocus.startsWith('district:')?legislativeFocus.slice(9):'';
 const matchesDistrictFocus=r=>!districtFocus()||districtFocus()===r.electorate+'|'+r.district;
 const matchesTownFocus=r=>!townFocus||r.town===townFocus||governorMode()&&r.county==='台南市'&&townFocus==='中区、西区（合并）'&&['中区','西区'].includes(r.town);
 const separateTownFilters=()=>councilTownView()||regionalLegislativeTownView();
 const localTownFocus=()=>!legislativeMode&&scale==='town'&&!councilTownView();
 const hasTownFocusControl=()=>separateTownFilters()||localTownFocus()||allLegislative()&&legislativeTownView();
 const councilTownRows=()=>snapshotData?.councilTownData?.districtRows||snapshotData?.councilTownData?.rows||[];
 function recordsInView(){
  if(legislativeMode){
   if(allLegislative())return combinedLegislativeRows();
   const level=legislativeCurrentLevel();
   return db.legislative.filter(r=>r.electorate===legislativeBallot&&r.level===level&&(!county||r.county===county)&&
    !(level==='town'&&legislativeFocus&&(districtFocus()?!matchesDistrictFocus(r):r.town!==legislativeFocus))&&!(level==='town'&&!matchesTownFocus(r))&&
    !(level==='district'&&legislativeBallot==='regional'&&scale==='district'&&legislativeFocus&&
      HistoryLegislative.districtKey(r)!==HistoryLegislative.districtKey({county:r.county,district:legislativeFocus})));
  }
  if(councilTownView())return councilTownRows().filter(r=>(!county||r.county===county)&&councilAccept(r.electorate)&&matchesDistrictFocus(r)&&matchesTownFocus(r));
  const all=db[kind].filter(r=>!county||r.county===county);
  const level=kind==='mayor'?(mayorTownView()?'town':'county'):kind==='council'?'district':'town';
  const rows=all.filter(r=>r.level===level&&(kind!=='council'||councilAccept(r.electorate)&&matchesDistrictFocus(r))&&(level!=='town'||matchesTownFocus(r)));
  if(!presidentialMode||presidentialYear>2000||level!=='town')return rows;
  const combined=new Map(),ordinary=[];
  for(const r of rows){
   if(r.county!=='台南市'||!['中区','西区'].includes(r.town)){ordinary.push(r);continue}
   const key=[r.number,r.name,r.party].join('|');
   if(!combined.has(key))combined.set(key,{...r,town:'中区、西区（合并）',votes:0,historicalMerge:true});
   combined.get(key).votes+=r.votes;
  }
  return ordinary.concat([...combined.values()]);
 }
 const splitTownKey=r=>r.town+(r.electorate==='regional'||councilTownView()?'|'+r.district:'');
 const areaKey=r=>provinceMode()?r.county+(r.level==='town'?'|'+r.town:''):councilTownView()?r.county+'|'+r.electorate+'|'+splitTownKey(r):allLegislative()?(r.electorate+'|'+(r.level==='district'?r.county+'|'+districtNumber(r.district):r.level==='town'?r.county+'|'+splitTownKey(r):r.county)):legislativeMode?(r.level==='district'?r.county+'|'+r.electorate+'|'+districtNumber(r.district):r.level==='town'?r.county+'|'+splitTownKey(r):r.county):kind==='mayor'?(mayorTownView()?r.county+'|'+r.town:r.county):kind==='township'?r.county+'|'+r.town:r.county+'|'+r.electorate+'|'+districtNumber(r.district);
 function districtNumber(s){return /^(?:原住民|少数民族)选(?:举)?区$/.test(String(s))?'0':HistoryCore.districtNumber(s)}
 // Single-election share maps adapt to visible data; cross-election comparisons retain a fixed domain.
 function historicalVoteRange(metric,values){
  return {min:0,max:metric==='votes'?Math.max(1,...values.filter(v=>Number.isFinite(v)&&v>=0)):metric==='share'?ElectionCore.shareCeiling(values):100};
 }
 // A real zero count is a number; a zero denominator is not a percentage.
 function historyShareText(value){return Number.isFinite(value)?value.toFixed(2)+'%':'—';}
 function historyVoteStatus(region,absoluteCandidate=false){
  if(!region||!region.voteBased)return '';
  if(region.votes===null)return 'missing';
  return region.votes===0&&!absoluteCandidate?'zero-votes':'';
 }
 function aggregateMapPartyVotes(entries){
  const totals=new Map();for(const r of entries){let item=totals.get(r.party);if(!item){item={...r,name:r.party,number:'',votes:0,partyAggregate:true,elected:false};totals.set(r.party,item)}item.votes+=r.votes}
  return [...totals.values()].sort((a,b)=>b.votes-a.votes);
 }
 const oldRegionalCountyVote=()=>legislativeMode&&!provinceMode()&&!assembly1996Mode()&&legislativeYear<2008&&regionalCountySummary()&&['party','candidate'].includes(metric);
 const legislativeLeaderChoice=()=>legislativeMode&&legislativeBallot!=='party'&&(legislativeTownView()||legislativeBallot==='minority'||legislativeYear<2008&&!provinceMode()&&!assembly1996Mode()&&regionalCountySummary());
 function countyVoteSummary(rows){
  const groups=new Map(),regions=new Map();
  for(const r of rows)if(r.electorate==='regional'){if(!groups.has(r.county))groups.set(r.county,[]);groups.get(r.county).push(r)}
  for(const [key,entries] of groups){const total=entries.every(r=>Number.isSafeInteger(r.votes)&&r.votes>=0)?entries.reduce((n,r)=>n+r.votes,0):null,ranked=total>0&&metric==='party'?aggregateMapPartyVotes(entries):entries,leaders=total>0?HistoryCore.voteLeaders(ranked):[],top=leaders.length===1?leaders[0]:null;
   regions.set(key,{top,party:top?.party||null,voteTie:leaders.length>1,voteLeaders:leaders,share:total>0&&leaders.length?leaders[0].votes/total*100:null,votes:total,voteBased:true,partyCounts:new Map()});}
  return regions;
 }
 function mapResultRegion(feature){return oldRegionalCountyVote()&&(!allLegislative()||feature.electorate==='regional')?currentResult?.countyVoteRegions?.get(feature.county||feature.name):currentResult?.regions.get(featureKey(feature))}
 function usesPartyAggregate(){return councilTownView()&&metric!=='candidate'||legislativeLeaderChoice()&&(metric==='party'||voteMetric()&&candidateScope==='party')}
 function analyze(){
  unmatchedDistricts=new Set();
  if(!legislativeMode&&!presidentialMode&&kind==='council')ensureHistoryGeometry();
  const scope=typeof exportPanelFilter!=='undefined'&&!legislativeMode&&kind==='council'?exportPanelFilter:'',rows=recordsInView().filter(r=>!scope||r.electorate===scope),groups=new Map(),partySeats=new Map(),regions=new Map();
  for(const r of rows){const key=areaKey(r);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
  for(const [key,entries] of groups){
   const total=entries.every(r=>Number.isSafeInteger(r.votes)&&r.votes>=0)?entries.reduce((n,r)=>n+r.votes,0):null,ranked=[...entries].sort((a,b)=>(b.votes??-1)-(a.votes??-1)),winners=ranked.filter(r=>r.elected);
   const leadingMode=allLegislative()?legislativeTownView()||entries[0].electorate!=='regional':areaLeading();
   const partyAggregate=councilTownView()&&metric!=='candidate'||legislativeMode&&leadingMode&&entries[0].electorate!=='party'&&(['party','elected'].includes(metric)||voteMetric()&&candidateScope==='party');
   // Known candidate tallies are not the published final denominator in this judicial scope.
   const judicialResultPending=entries.some(r=>r.judicial_result_pending===true&&r.tally_basis==='judicial_final_partial');
   const shareTotal=judicialResultPending?null:total;
   const voteRows=partyAggregate&&total>0?aggregateMapPartyVotes(entries):ranked;
   const leaders=total>0?HistoryCore.voteLeaders(voteRows):[],leading=leaders.length===1?leaders[0]:null;
   const voteTie=leaders.length>1&&(voteMetric()?candidateScope!=='candidate':leadingMode&&(metric==='party'||metric==='candidate'));
   const chosen=leadingMode?[leading].filter(Boolean):winners;
   const winnerParties=new Map();
   for(const winner of chosen){if(leadingMode&&winnerParties.has(winner.party))continue;winnerParties.set(winner.party,(winnerParties.get(winner.party)||0)+1);partySeats.set(winner.party,(partySeats.get(winner.party)||0)+1)}
   const dominant=[...winnerParties].sort((a,b)=>b[1]-a[1]);
   const party=dominant.length&&(!dominant[1]||dominant[0][1]>dominant[1][1])?dominant[0][0]:null;
   const displayed=candidateScope==='candidate'&&voteMetric()&&total!==null?(councilTownView()?voteRows.find(r=>r.party===selectedCandidate):entries.find(r=>candidateKey(r)===selectedCandidate)):metric==='party'&&!leadingMode&&winners.length===1?winners[0]:leading;
   const winnerVotes=displayed?.votes??(voteTie?leaders[0].votes:null);
   regions.set(key,{judicialResultPending,party:voteMetric()?(displayed?.party||null):party,partyCounts:winnerParties,leaders:chosen,top:displayed,voteTie,voteLeaders:leaders,share:shareTotal>0&&Number.isFinite(winnerVotes)?winnerVotes/shareTotal*100:null,votes:shareTotal,voteBased:leadingMode||voteMetric(),seatCount:winners.length,tie:dominant.length>1&&dominant[0][1]===dominant[1][1]});
   for(const r of entries)r._share=shareTotal>0&&Number.isFinite(r.votes)?r.votes/shareTotal*100:null;
  }
  const values=[...regions.values()].filter(r=>r.party||r.voteTie).map(r=>metric==='votes'?(r.top?.votes??r.voteLeaders?.[0]?.votes??0):r.share).sort((a,b)=>a-b);
  const {min,max}=historicalVoteRange(metric,values);
  lastResult=rows;
  const countySeats=new Map();if(!councilTownView()&&!legislativeTownView()&&(kind==='council'||townshipCountySummary()||legislativeMode&&['regional','all'].includes(legislativeBallot)))for(const r of rows.filter(r=>r.elected&&(!legislativeMode||r.electorate==='regional'))){if(!countySeats.has(r.county))countySeats.set(r.county,new Map());const counts=countySeats.get(r.county);counts.set(r.party,(counts.get(r.party)||0)+1)}
  const panelSeats=new Map();
  if(allCouncil()&&!county&&!councilTownView())for(const r of rows.filter(r=>r.elected)){const key=r.electorate+'|'+r.county;if(!panelSeats.has(key))panelSeats.set(key,new Map());const counts=panelSeats.get(key);counts.set(r.party,(counts.get(r.party)||0)+1)}
  const countyVoteRegions=oldRegionalCountyVote()?countyVoteSummary(rows):new Map();
  if(oldRegionalCountyVote()){if(!allLegislative())partySeats.clear();for(const r of countyVoteRegions.values())if(r.top)partySeats.set(r.top.party,(partySeats.get(r.top.party)||0)+1)}
  const result={rows,regions,partySeats,countySeats,panelSeats,countyVoteRegions,areas:groups.size,range:{min,max}};
  if(metric==='seats')result.seatRange=seatRange(result);
  return result
 }
 function splitFeatureKey(base){
  const matches=[...(currentResult?.regions?.keys()||[])].filter(k=>k.startsWith(base+'|'));
  return matches.length===1?matches[0]:matches.length>1?'__split_town__':base;
 }
 function featureKey(feature){
  if(provinceMode())return feature.county+(scale==='town'?'|'+feature.name:'');
  if(assembly1996Mode()&&feature.unresolvedHistorical)return '__2022_unmatched__';
  if(feature.voteDistrict){const base=councilTownView()?feature.county+'|'+feature.electorate+'|'+feature.name:allLegislative()?feature.electorate+'|'+feature.county+'|'+feature.name:feature.county+'|'+feature.name;return base+'|'+feature.voteDistrict;}
  if(councilTownView())return splitFeatureKey(feature.county+'|'+(feature.electorate||'regional')+'|'+feature.name);
  if(regionalLegislativeTownView())return splitFeatureKey(feature.county+'|'+feature.name);
  if(allLegislative()&&feature.combinedLevel==='town'&&feature.electorate==='regional')return splitFeatureKey(feature.electorate+'|'+feature.county+'|'+feature.name);
  if(allLegislative())return feature.electorate+'|'+(feature.combinedLevel==='town'?feature.county+'|'+feature.name:feature.electorate==='regional'?feature.county+'|'+districtNumber(feature.number??feature.name):feature.combinedLevel==='town'?feature.county+'|'+feature.name:feature.county);
  if(legislativeMode){
   if(legislativeBallot==='regional'&&!regionalLegislativeTownView())return feature.county+'|regional|'+districtNumber(feature.number??feature.name);
   return scale==='town'?feature.county+'|'+feature.name:feature.county;
  }
  if(kind==='mayor')return mayorTownView()?feature.county+'|'+feature.name:feature.county;
  if(kind==='township')return feature.county+'|'+feature.name;
  const identity=featureElectorate(feature),number=districtNumber(feature.number??feature.name);if(unmatchedDistricts.has(norm(feature.county)+'|'+identity+'|'+number))return '__2022_unmatched__';
  return feature.county+'|'+identity+'|'+number;
 }
 // Candidate names are useful within one single-seat contest (including its town returns).
 // Multi-contest summaries remain party totals; separate nomination tickets stay distinct.
 const detailedLegend=(result=currentResult)=>{
  if(councilTownView()||usesPartyAggregate()||oldRegionalCountyVote())return false;
  if(presidentialMode)return true;
  if(!result?.rows?.length)return kind==='mayor'&&!!county&&!legislativeMode;
  if(legislativeMode&&legislativeBallot!=='regional'&&!allLegislative())return false;
  if(!legislativeMode&&kind==='mayor')return new Set(result.rows.map(r=>r.county)).size===1;
  const identities=new Set(result.rows.map(r=>[r.county,r.electorate||'',r.district||'',kind==='township'?r.town:''].join('|')));
  if(identities.size!==1)return false;
  if(kind==='township'&&!legislativeMode)return true;
  const winners=new Set(result.rows.filter(r=>r.elected).map(r=>[r.number,r.name].join('|')));
  return winners.size===1;
 };
 const legendCandidateName=name=>presidentialTicketMode()?HistoryPresidential.ticketName(presidentialYear,name):name;
 const displayedCandidateName=row=>presidentialMode?legendCandidateName(row.name):row.name;
 const displayedGender=row=>presidentialTicketMode()?[row.gender,row.deputyGender].map(s=>s||'—').join(' / '):(row.gender||'—');
 function legendLabel(entry){return entry.name?legendCandidateName(entry.name)+'｜'+entry.party:entry.party}
 const legendBallots={regional:'区域',party:'政党票',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'};
 function legendShare(result,entry){
  // A wider scope containing this partial judicial result also lacks a complete denominator.
  if(result.rows.some(r=>r.judicial_result_pending===true&&r.tally_basis==='judicial_final_partial'))return '得票率暂无资料';
  return HistoryCore.resultLegendShare(result.rows,entry,{ballotLabels:allLegislative()?legendBallots:null})
 }
 function legendAreaLevel(){
  if(councilTownView()||legislativeTownView()||mayorTownView()||kind==='township'||presidentialMode&&scale==='town')return 'town';
  if(legislativeMode)return regionalCountySummary()?'county':legislativeBallot==='regional'?'district':'county';
  return kind==='council'?'district':'county';
 }
 function legendAreaUnit(){
  const level=legendAreaLevel();
  return HistoryCore.leadingAreaUnit(level,level==='town'&&(councilTownView()||regionalLegislativeTownView()));
 }
 function legendUnit(){if(councilTownView()&&metric==='candidate')return legendAreaUnit()+'最高票候选人属该党';return voteMetric()&&candidateScope==='candidate'?legendAreaUnit()+'有数据':voteMetric()||areaLeading()||oldRegionalCountyVote()?legendAreaUnit()+'领先':'席'}
 const legislativeSeatCache=new WeakMap();
 function combinedSeatLegend(result){
  if(!legislativeMode||legislativeBallot!=='all'||!['party','candidate','elected'].includes(metric)||!snapshotData||!window.HistoryLegislativeParty)return null;
  // List and minority mandates belong to their legal constituency, not to a local reporting area.
  if(county||townFocus||legislativeFocus){
   if(townFocus||legislativeFocus)return null;
   const entries=new Map();
   for(const r of db.legislative)if(r.electorate==='regional'&&r.level==='district'&&r.county===county&&r.elected)entries.set(r.party,(entries.get(r.party)||0)+1);
   for(const r of result.rows)if(!entries.has(r.party))entries.set(r.party,0);
   const rows=[...entries].map(([party,count])=>({party,count,name:'',share:legendShare(result,{party,name:''})})).sort((a,b)=>b.count-a.count||a.party.localeCompare(b.party,'zh-CN'));
   return {complete:true,local:true,total:rows.reduce((n,r)=>n+r.count,0),rows};
  }
  if(!legislativeSeatCache.has(snapshotData)){
   const list=HistoryLegislativeParty.build(legislativeYear,snapshotData);
   legislativeSeatCache.set(snapshotData,HistoryCore.allLegislativeSeats(snapshotData,list,normalizeParty));
  }
  const summary=legislativeSeatCache.get(snapshotData);
  if(!summary.complete)return {complete:false,reason:summary.reason};
  const entries=new Map();
  const add=(party,count)=>{const name=normalizeParty(party);entries.set(name,(entries.get(name)||0)+count)};
  for(const [party,count] of Object.entries(summary.parties))add(party,count);
  // Keep map-leading parties even if they have no elected seats. They do not
  // contribute to the parliamentary chart.
  for(const party of result.partySeats.keys())if(!entries.has(party))entries.set(party,0);
  const order=r=>r.share.match(/政党票 (\d+(?:\.\d+)?)%/)?.[1]??-1;
  const rows=[...entries].map(([party,count])=>({party,count,name:'',share:legendShare(result,{party,name:''})})).sort((a,b)=>b.count-a.count||Number(order(b))-Number(order(a))||a.party.localeCompare(b.party,'zh-CN'));
  return {complete:true,total:summary.total,rows};
 }
 function legendEntries(result){
  if(legislativeMode&&legislativeBallot==='party'&&voteMetric()&&candidateScope==='candidate'){
   const locals=[...result.regions.values()].filter(r=>r.top?.party),party=locals[0]?.top.party;
   return party?[{party,name:'',count:locals.length}]:[];
  }
  if(!detailedLegend(result)){if(voteMetric()){const counts=new Map();for(const r of result.regions.values())if(r.top?.party&&!r.voteTie)counts.set(r.top.party,(counts.get(r.top.party)||0)+1);return [...counts].map(([party,count])=>({party,name:'',count}))}return [...result.partySeats].map(([party,count])=>({party,name:'',count}))}
  const entries=new Map(),keyFor=r=>[r.party,r.number,r.name].join('|');
  if(!voteMetric())for(const candidate of result.rows){if(!candidate.name)continue;const key=keyFor(candidate);if(!entries.has(key))entries.set(key,{party:candidate.party,name:candidate.name,number:candidate.number,count:0});}
  for(const region of result.regions.values()){
   const candidates=region.voteTie?[]:[voteMetric()?region.top:region.leaders[0]||region.top];
   for(const candidate of candidates){if(!candidate?.name)continue;const key=keyFor(candidate);if(!entries.has(key))entries.set(key,{party:candidate.party,name:candidate.name,number:candidate.number,count:0});entries.get(key).count++;}
  }
  return [...entries.values()];
 }
 function gradientParties(result){
  if(metric==='seats')return selectedParty?[{party:selectedParty,name:''}]:[];
  if(!voteMetric())return [];
  if(detailedLegend(result)){const entries=legendEntries(result),keys=new Set(entries.map(e=>[e.party,e.number,e.name].join('|')));for(const r of result.regions.values())if(r.voteTie)for(const v of r.voteLeaders){const key=[v.party,v.number,v.name].join('|');if(!keys.has(key)){keys.add(key);entries.push({party:v.party,name:v.name,number:v.number,count:0})}}return entries;}
  return [...new Set([...result.regions.values()].flatMap(r=>r.voteTie?r.voteLeaders.map(v=>v.party):[r.top?.party]).filter(Boolean))].map(party=>({party,name:''}));
 }
 const historyLegendFont=()=>state.legend.fontSize*(isNationwide()?1.4:1)*(identityPanelsActive()?2:1);
 // The shared county outline stays visible for orientation; its count comes
 // from election scope or actual reporting records, not drawn shapes.
 function panelScopeInfo(id,level){
  const unit=level==='county'?'个县市':level==='town'?'个乡镇市区':'个选区',options={level,electorate:id,county,normalize:norm};
  if(!legislativeMode&&kind==='council'&&level!=='town'){
   const scope=districtMetadata.filter(d=>!districtFocus()||districtFocus()===d.electorate+'|'+d.name);
   const count=HistoryCore.panelScopeCount(scope,options);
   return {count,unit,prefix:localYear===1994?'已收录':'设选区 ',description:'按当届已收录选区目录去重；与底图、当选人数及政党筛选无关。'};
  }
  const rows=legislativeMode?(level==='county'&&id==='regional'?db.legislative.filter(r=>r.level==='district'):db.legislative.filter(r=>r.level===level)):councilTownRows().filter(r=>r.level==='town'&&matchesDistrictFocus(r)&&matchesTownFocus(r));
  const count=HistoryCore.panelScopeCount(rows,options);
  return {count,unit,prefix:'已收录 ',description:'按对应票种已收录的统计地区去重；缺档不等于未举行选举。'};
 }
 const councilCoverageMemo=new WeakMap();
 function councilSeatCoverage(result){
  if(councilCoverageMemo.has(result))return councilCoverageMemo.get(result);
  const district=new Map(),counties=new Map(),panels=new Map(),meta=districtMetadata.filter(d=>(!county||norm(d.county)===county)&&councilAccept(d.electorate)&&(!districtFocus()||districtFocus()===d.electorate+'|'+d.name));
  for(const d of meta){
   const c=norm(d.county),key=[c,d.electorate,String(d.number)].join('|'),region=result.regions.get(key),block={expected:Number.isSafeInteger(d.seats)?d.seats:null,known:region?.seatCount??0,partyComplete:!!region&&[...region.partyCounts.keys()].every(p=>HistoryCore.historicalParty(p)!=='政党资料缺失')};
   if(district.has(key))block.flagsComplete=false;
   district.set(key,block);
   if(!counties.has(c))counties.set(c,[]);counties.get(c).push(block);
   const panel=d.electorate+'|'+c;if(!panels.has(panel))panels.set(panel,[]);panels.get(panel).push(block);
  }
  const model={district,counties,panels};councilCoverageMemo.set(result,model);return model;
 }
 function councilFeatureSeatCoverage(feature,result){
  const model=councilSeatCoverage(result),c=norm(feature.county||feature.name);
  const blocks=historyOverview()?(allCouncil()?model.panels.get(feature.electorate+'|'+c):model.counties.get(c)):[model.district.get(featureKey(feature))].filter(Boolean);
  if(!blocks?.length)return null;
  return HistoryCore.seatCoverage(blocks,{requireParty:true});
 }
 function absentCouncilCategoryStatus(feature){
  const id=allCouncil()||councilTownView()?(feature.electorate||electorate):electorate;
  const status=HistoryCore.councilCategoryStatus({snapshot:snapshotData,county:feature.county||feature.name,electorate:id,normalize:norm});
  return status==='held'?'missing':status==='not-held'?'no-election':'no-category';
 }
 function historicalStatus(feature){
  if(HistoryCore.historicalBoundaryStatus(feature)==='unresolved'||['__2022_unmatched__','__split_town__'].includes(featureKey(feature)))return 'unresolved';
  if(noElection(feature))return 'no-election';
  if(!currentResult)return '';
  const region=mapResultRegion(feature);
  if(oldRegionalCountyVote()&&(!allLegislative()||feature.electorate==='regional'))return !region?'missing':historyVoteStatus(region)|| (region.voteTie?'vote-tie':'result');
  if(kind==='council'&&!legislativeMode&&historyOverview()){
   const counts=allCouncil()?currentResult.panelSeats.get(feature.electorate+'|'+feature.county):currentResult.countySeats.get(feature.county);
   if(!counts?.size){const hasDistrict=districtMetadata.some(d=>norm(d.county)===norm(feature.county||feature.name)&&(!allCouncil()||d.electorate===feature.electorate)&&councilAccept(d.electorate));return hasDistrict?'missing':absentCouncilCategoryStatus(feature);}
   const coverage=councilFeatureSeatCoverage(feature,currentResult);if(coverage&&!coverage.complete)return 'partial-seats';
   return metric==='seats'&&!counts.get(selectedParty)?'no-seat':'result';
  }
  if(!legislativeMode&&!presidentialMode&&kind==='township'&&townshipCountySummary()&&currentResult.rows.some(r=>r.judicial_result_pending&&r.county===(feature.county||feature.name)))return 'missing';
  if(nationwideHistoricalSeatColors()||regionalCountySummary()&&feature.electorate==='regional')return currentResult.countySeats.get(feature.county||feature.name)?.size?'result':'missing';
  if(!region){if(councilTownView()&&!districtMetadata.some(d=>norm(d.county)===norm(feature.county)&&d.electorate===(feature.electorate||electorate)))return absentCouncilCategoryStatus(feature);return 'missing'}
  if(region.judicialResultPending)return 'missing';
  const voteStatus=historyVoteStatus(region,metric==='votes'&&candidateScope==='candidate');if(voteStatus)return voteStatus;
  if(region.voteTie)return 'vote-tie';
  if(!legislativeMode&&kind==='council'&&!councilTownView()&&metric==='seats'){const coverage=councilFeatureSeatCoverage(feature,currentResult);if(coverage&&!coverage.complete)return 'partial-seats';}
  if(metric==='seats')return region.partyCounts.get(selectedParty)?'result':'no-seat';
  if(voteMetric()&&candidateScope==='candidate'&&!region.top)return 'unselected';
  if(!voteMetric()&&region.tie)return 'tie';
  return 'result';
 }
 function historicalStatusRows(){
  const found=new Set((currentItems()||[]).map(historicalStatus));
  return ['missing','unresolved','partial-seats','zero-votes','unselected','vote-tie','no-seat','no-category','no-election'].filter(s=>found.has(s));
 }
 function seatLegendExpected(result){
  if(!['party','elected'].includes(metric)||oldRegionalCountyVote()||areaLeading()||allLegislative())return null;
  if(!legislativeMode&&kind==='council'&&!councilTownView()){
   const meta=districtMetadata.filter(d=>(!county||norm(d.county)===county)&&councilAccept(d.electorate)&&(!districtFocus()||districtFocus()===d.electorate+'|'+d.name));
   if(!meta.length||meta.some(d=>!Number.isSafeInteger(Number(d.seats))||Number(d.seats)<=0))return null;
   const keys=new Set(meta.map(d=>[norm(d.county),d.electorate,String(d.number)].join('|')));
   if(result.regions.size!==keys.size||[...result.regions.keys()].some(k=>!keys.has(k)))return null;
   if(localYear===1994&&(!county||county==='金门县'))return null;
   const coverage=HistoryCore.seatCoverage([...councilSeatCoverage(result).district.values()],{requireParty:true});
   return coverage.complete?coverage.expected:null;
  }
  if(legislativeMode&&legislativeBallot==='regional'){
   const districts=(snapshotData?.contests||[]).filter(c=>HistoryCore.identity(c.electorate)==='regional'&&(!county||norm(c.county_name)===county)&&(!legislativeFocus||HistoryLegislative.districtKey({county:norm(c.county_name),district:norm(c.district_name)})===HistoryLegislative.districtKey({county:norm(c.county_name),district:legislativeFocus})));
   if(!districts.length||districts.length!==result.regions.size||districts.some(c=>!Number.isSafeInteger(c.seats)||c.seats<1))return null;
   const blocks=districts.map(c=>{const key=[norm(c.county_name),'regional',districtNumber(c.district_name)].join('|'),r=result.regions.get(key);return {expected:c.seats,known:r?.seatCount??0,partyComplete:!!r&&[...r.partyCounts.keys()].every(p=>HistoryCore.historicalParty(p)!=='政党资料缺失')};});
   const coverage=HistoryCore.seatCoverage(blocks,{requireParty:true});return coverage.complete?coverage.expected:null;
  }
  return null;
 }
 function historySeatLegendDockMode(){
  return active&&!!currentResult&&!window.HistoryEarlyWorkspace?.active()&&(
   ['party','elected'].includes(metric)&&!oldRegionalCountyVote()&&!areaLeading()&&!allLegislative()&&(kind==='council'||legislativeMode&&legislativeBallot==='regional')||allLegislative()
  );
 }
 function historyLegendLayout(result){
 function namedLegendEntries(result,entries){
  const rows=result.rows||[];
  return HistoryCore.candidateLegendOrder(entries,rows).map(entry=>({...entry,officialWinner:rows.some(r=>r.party===entry.party&&r.name===entry.name&&String(r.number??'')===String(entry.number??'')&&r.electorate!=='party'&&isOfficialWinner(r))}));
 }
 const legendOutcomeLabel=entry=>legendLabel(entry)+(entry.officialWinner?' ✓ 当选':'');

  const dock=typeof dockedLegendSize==='function'?dockedLegendSize():null,font=dock?.font||historyLegendFont(),geometry=legendRowGeometry(font),width=dock?.width||Math.max(identityPanelsActive()?560:detailedLegend(result)?480:isNationwide()?350:300,geometry.labelX+font*8+18);
  const localLeaders=areaLeading()&&(!voteMetric()||candidateScope!=='candidate');
  const title=dock&&!legislativeMode&&kind==='council'&&metric==='party'&&!areaLeading()?'政党席次与得票':presidentialMode?yearLabel()+' '+officeTitle()+'选举 · '+(localLeaders?(legendAreaLevel()==='town'?'各乡镇市区最高票候选人':'各县市最高票候选人'):'候选人得票'):mayorTownView()?yearLabel()+' 县市长选举 · '+(localLeaders?'乡镇市区最高票候选人':'乡镇市区得票'):yearLabel()+' '+officeTitle()+'选举结果';
  const combinedSeats=typeof combinedSeatLegend==='function'?combinedSeatLegend(result):null;
  const titleLines=legendTextLines(title+(combinedSeats?.local?' · '+county+'区域席次':combinedSeats?.complete?' · 全台席次':allLegislative()&&county?' · '+[county,townFocus||legislativeFocus].filter(Boolean).join(' · ')+'得票':voteMetric()?' · '+(candidateScope==='party'?'领先政党':candidateScope==='candidate'?'指定'+(councilTownView()||legislativeBallot==='party'?'政党':'候选人'):councilTownView()?'领先政党':'最高票'+(legislativeBallot==='party'?'政党':'候选人'))+(metric==='votes'?'得票数':'得票率'):councilTownView()?' · '+(metric==='candidate'?'最高票候选人所属政党':'得票领先政党'):legislativeLeaderChoice()?' · '+(metric==='candidate'?'最高票候选人':metric==='elected'?'当选席次':'领先政党'):''),width-36,font+1),headingBaseline=Math.max(27,font+11);
  const seatMode=typeof metric!=='undefined'&&['party','elected'].includes(metric)&&!oldRegionalCountyVote()&&!areaLeading()&&!allLegislative()&&(kind==='council'||typeof legislativeMode!=='undefined'&&legislativeMode&&legislativeBallot==='regional');
  const mixed=allLegislative();
  const rawEntries=combinedSeats?.complete?combinedSeats.rows:allLegislative()&&county?[...new Set(result.rows.map(r=>r.party))].map(party=>({party,name:'',count:0,share:legendShare(result,{party,name:''})})):legendEntries(result).map(e=>({...e,share:legendShare(result,e)}));
  const entries=(!mixed&&rawEntries.length&&rawEntries.every(e=>e.name)?namedLegendEntries(result,rawEntries):seatMode?HistoryCore.seatLegendOrder(rawEntries):rawEntries.sort((a,b)=>b.count-a.count)).map(entry=>{
   if((seatMode||kind==='mayor'&&!presidentialMode&&!legislativeMode&&!mayorTownView()&&!voteMetric()&&!county)&&!entry.name){
    const available=width-geometry.labelX-18,label=legendLabel(entry),share=entry.share==='得票率暂无资料'?'—':entry.share;
    // Keep the full party name together whenever it fits the available row.
    // If the seat and rate columns leave too little room, place both values below.
    const columnLines=legendTextLines(label,available-font*7.4,font);
    if(columnLines.length!==1||available<font*8){const lines=legendTextLines(label,available,font),detail=legendTextLines(entry.count+'席 · '+share,available,font*.88);return {...entry,lines,detail,height:Math.max(geometry.rowHeight,lines.length*font*1.4+detail.length*font*1.3+14)};}
    return {...entry,lines:columnLines,seatColumns:true,height:Math.max(geometry.rowHeight,font*1.4+10)};
   }
   if(mixed){const lines=legendTextLines(legendLabel(entry)+(combinedSeats?.complete?(combinedSeats.local?' · 区域 '+entry.count+'席':' · '+entry.count+'席'):''),width-geometry.labelX-18,font);
    const ballotRates=entry.share.split('／').map(s=>s.replace('平地少数民族','平地').replace('山地少数民族','山地').replace('少数民族（合设）','合设'));
    if(dock){const ballotFont=font*.85,cellSpace=width-geometry.labelX-18,ballotColumns=cellSpace>=ballotFont*22?2:1,cellWidth=cellSpace/ballotColumns,ballotCells=ballotRates.map(value=>legendTextLines(value,cellWidth-(ballotColumns===2?8:0),ballotFont));let offset=0;const ballotLayout=[];for(let i=0;i<ballotCells.length;i+=ballotColumns){const row=ballotCells.slice(i,i+ballotColumns);row.forEach((cell,col)=>ballotLayout.push({lines:cell,col,offset}));offset+=Math.max(...row.map(cell=>cell.length))*ballotFont*1.45;}return {...entry,lines,ballotRates,ballotLayout,ballotColumns,ballotFont,height:Math.max(geometry.rowHeight,lines.length*font*1.4+offset+16)};}
    return {...entry,lines,ballotRates,height:Math.max(geometry.rowHeight,lines.length*font*1.4+Math.ceil(ballotRates.length/2)*font*1.25+12)};}

   const text=dock&&entry.name?legendOutcomeLabel(entry):legendOutcomeLabel(entry)+(allLegislative()||!entry.count?'':'（'+entry.count+legendUnit()+'）')+'（'+entry.share+'）';
   const lines=legendTextLines(text,width-geometry.labelX-18,font);
   const detail=dock&&entry.name?legendTextLines((entry.count?entry.count+legendUnit()+' · ':'')+entry.share,width-geometry.labelX-18,font*.88):[];
   return {...entry,lines,detail,height:Math.max(geometry.rowHeight,lines.length*font*1.4+detail.length*font*1.25+10)};
  });
  const gradientEntries=gradientParties(result),gradients=(gradientEntries.length&&gradientEntries.every(e=>e.name)?namedLegendEntries(result,gradientEntries):gradientEntries).map(entry=>{const lines=legendTextLines(legendOutcomeLabel(entry)+(mixed?'':'（'+legendShare(result,entry)+'）'),width-36-font*1.35,font*.88);return {...entry,lines,extra:Math.max(0,lines.length-1)*font*1.2}});
  const voteSegments=!result.rows.some(r=>r.judicial_result_pending===true&&r.tally_basis==='judicial_final_partial')&&!gradients.length&&!mixed&&typeof HistoryCore!=='undefined'&&HistoryCore.voteLegendComposition?HistoryCore.voteLegendComposition(result.rows,entries):[];
  const composition=voteSegments.length>0;
  const seatChart=(seatMode||combinedSeats?.complete&&!combinedSeats.local)&&entries.reduce((n,e)=>n+e.count,0)>1&&entries.every(e=>!e.name);
  const remainderRows=seatChart?[]:HistoryCore.voteLegendRemainders(voteSegments).map(r=>{const lines=legendTextLines(r.text,width-geometry.labelX-18,font);return {...r,lines,height:Math.max(geometry.rowHeight,lines.length*font*1.4+10)}});
  const chartHeight=seatChart?Math.max(font*8.5,width*.45+font*2.5):0;
  const canCollapse=!!dock&&seatChart&&entries.length>5&&!gradients.length;
  const visibleEntries=canCollapse&&!window.IslandMapLayout?.showAllParties?.()?entries.slice(0,5):entries;
  const columnHeaderHeight=dock&&visibleEntries.some(e=>e.seatColumns)?font*1.5:0;
  const headerHeight=Math.max(52,headingBaseline+(titleLines.length-1)*(font+1)*1.3+22)+(seatChart?chartHeight+8:composition?font*2.25+12:0);
  const statuses=historicalStatusRows().filter(status=>status!=='no-election'||kind!=='township'||legislativeMode||presidentialMode).map(status=>({status,text:status==='vote-tie'?(voteMetric()?'最高票并列（同一分级标尺）':usesPartyAggregate()?'政党得票并列':'最高票并列（不同政党交错）'):MAP_STATUS_STYLES[status].label}));
  const seatNote=combinedSeats?.local?'仅列本县市区域正式当选席次；少数民族及不分区席次不分配至县市。得票率按各票种统计。':allLegislative()&&county?'当前范围分票种得票；当地领先不代表当选。':combinedSeats?.complete?(legislativeYear<2008?'正式席次含区域、少数民族及名单；旧制无独立政党票。':'正式席次含区域、少数民族及名单；得票率分票种。'):combinedSeats?'总席次待核，不绘制席次构成。':'';
  const boundaries=new Set((currentItems()||[]).map(HistoryCore.historicalBoundaryStatus)),boundaryNotes=[boundaries.has('unresolved')?'斜线：历史范围或边界待核；不表示选举结果缺失。':'',boundaries.has('approximate')?'历史轮廓为近似重建，并非当届精确测绘边界。':''];
  const seatNoteLines=[seatNote,...boundaryNotes].filter(Boolean).flatMap(note=>legendTextLines(note,width-36,font*.85));
  if(kind==='township'&&(historyItems()||[]).some(noElection))statuses.unshift({status:'no-election',text:'无乡镇市区长选举'});
  for(const row of statuses){row.lines=legendTextLines(row.text,width-46-font,font*.9);row.height=Math.max(font*1.85,row.lines.length*font*1.25+8)}
  const noteHeight=seatNoteLines.length?seatNoteLines.length*font*1.2+8:0;
  const height=headerHeight+18+noteHeight+columnHeaderHeight+visibleEntries.reduce((n,e)=>n+e.height,0)+remainderRows.reduce((n,e)=>n+e.height,0)+statuses.reduce((n,e)=>n+e.height,0)+(gradients.length?gradients.reduce((n,e)=>n+font*4.3+e.extra,0)+font*2.3:0);
  return {font,width,geometry,titleLines,headingBaseline,headerHeight,entries,visibleEntries,canCollapse,columnHeaderHeight,gradients,statuses,height,composition,seatChart,chartHeight,voteSegments,remainderRows,combinedSeats,seatNoteLines,noteHeight};
 }
 function legendHeight(result){return historyLegendLayout(result).height}
 const partyLinkKey=(party,name='')=>name?'history-candidate:'+party+'|'+name:'history-party:'+party;
 function historyPartyKeys(f){
  if(HistoryCore.historicalBoundaryStatus(f)==='unresolved'||featureKey(f)==='__2022_unmatched__'||noElection(f))return [];
  let counts=null;
  const region=mapResultRegion(f);
  if(oldRegionalCountyVote()&&(!allLegislative()||f.electorate==='regional'))return region?[...new Set(region.voteLeaders.map(v=>partyLinkKey(v.party)))]:[];
  if(kind==='council'&&!legislativeMode&&historyOverview())counts=allCouncil()?currentResult?.panelSeats.get(f.electorate+'|'+f.county):currentResult?.countySeats.get(f.county);
  else if(nationwideHistoricalSeatColors()||regionalCountySummary()&&f.electorate==='regional')counts=currentResult?.countySeats.get(f.county);
  else if(kind==='council'&&!legislativeMode&&!councilTownView()||legislativeMultiView()||allLegislative()&&f.electorate==='regional'&&legislativeYear<2008&&!legislativeTownView())counts=region?.partyCounts;
  if(metric==='seats')return (counts||region?.partyCounts)?.get(selectedParty)>0?[partyLinkKey(selectedParty)]:[];
  if((assembly1996Mode()||provinceMode())&&regionalCountySummary()&&metric==='party')return counts?seatTieLeaderColors(counts,partyColor).map(p=>partyLinkKey(p.id)):[];
  if(counts instanceof Map&&metric==='party')return [...counts].filter(([,n])=>n>0).map(([p])=>partyLinkKey(p));
  if(!region)return [];
  if(region.voteTie)return region.voteLeaders.flatMap(r=>r.partyAggregate?[partyLinkKey(r.party)]:[partyLinkKey(r.party),partyLinkKey(r.party,r.name)]);
  if(region.tie&&!voteMetric())return seatTieLeaderColors(region.partyCounts,partyColor).map(p=>partyLinkKey(p.id));
  if(!region.party)return [];
  const candidate=voteMetric()?region.top:region.leaders[0]||region.top;
  return [partyLinkKey(region.party),...(candidate?.name&&!candidate.partyAggregate?[partyLinkKey(region.party,candidate.name)]:[])];
 }
 function drawLegend(result){
  const root=el('legend');if(!root)return;root.replaceChildren();delete root.dataset.historyBox;delete root.dataset.partyCollapseCount;if(!state.legend.show)return;
  const {entries,visibleEntries,canCollapse,columnHeaderHeight,gradients,statuses,font,width,height,geometry,titleLines,headingBaseline,headerHeight,composition,seatChart,chartHeight,voteSegments,remainderRows,combinedSeats,seatNoteLines,noteHeight}=historyLegendLayout(result);if(canCollapse)root.dataset.partyCollapseCount=String(entries.length-5);if(!entries.length&&!gradients.length&&!statuses.length&&!seatNoteLines.length)return;
  const spec=sceneSpec(),x=spec.width-width-25,y=spec.height-furnitureFooterHeight()+20;
  const svg=(tag,attrs)=>{const node=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs||{}))node.setAttribute(k,v);return node};
  root.dataset.historyBox=[x,y,width,height].join(',');
  root.append(svg('rect',{x,y,width,height,rx:12,fill:'#fff',stroke:'#dce5df','stroke-width':1}));
  const heading=svg('text',{x:x+18,y:y+headingBaseline,'font-size':font+1,'font-weight':600,fill:'#294a3a'});
  const count=entries.reduce((sum,entry)=>sum+entry.count,0);
  appendLegendLines(root,heading,titleLines,x+18,(font+1)*1.3);
  const unit=metric==='seats'?'席':metric==='votes'?'票':'%';
  root.append(svg('line',{x1:x+18,y1:y+headerHeight-9,x2:x+width-18,y2:y+headerHeight-9,stroke:'#e5ece6'}));
  if(seatChart){appendSeatLegendChart(root,entries,{x:x+18,y:y+headerHeight-chartHeight-13,width:width-36,height:chartHeight,font,expected:combinedSeats?.complete?combinedSeats.total:seatLegendExpected(result),color:partyColor,partyAttrs:party=>({'data-history-party-filter':party,'data-party-link':partyLinkKey(party)})});}
  else if(composition){appendVoteLegendBar(root,voteSegments,{x:x+18,y:y+headerHeight-16-font*.86,width:width-36,font,color:e=>ticketMapColor(e.party,e.name),label:legendLabel,attrs:e=>({'data-history-party-filter':e.party,'data-party-link':partyLinkKey(e.party,e.name)})});}
  let rowY=y+headerHeight;
  if(seatNoteLines.length){const note=svg('text',{x:x+18,y:rowY+font*.85,'font-size':font*.85,fill:'#526c60'});appendLegendLines(root,note,seatNoteLines,x+18,font*1.2);rowY+=noteHeight;}
  if(gradients.length){
   const bx=x+18,bw=width-36,range=metric==='seats'?result.seatRange:result.range;
   for(const [index,entry] of gradients.entries()){
    const party=entry.party;
    const group=svg('g',{'data-history-gradient-party':party,'data-history-gradient-candidate':entry.name||'','data-history-legend-elected':entry.officialWinner?'true':'false','data-history-party-filter':party,'data-party-link':partyLinkKey(party,entry.name),'tabindex':0,'aria-label':legendLabel(entry)+'，聚焦关联地图区域'});
    group.append(svg('rect',{x:bx,y:rowY+3,width:font,height:font,rx:3,fill:ticketMapColor(party,entry.name)}));
    const label=svg('text',{x:bx+font*1.35,y:rowY+font,'font-size':font*.88,'font-weight':600,fill:'#426052'});
    appendLegendLines(group,label,entry.lines,bx+font*1.35,font*1.2);
    const gy=rowY+font*1.35+entry.extra,barHeight=font*1.4;
    ElectionCore.drawBands(svg,group,ticketMapColor(party,entry.name),range,metric,bx,gy,bw,barHeight,font,{'data-history-gradient-bar':party});
    root.append(group);rowY+=font*4.3+entry.extra;
   }
   const summary=svg('text',{x:x+18,y:rowY+font,'font-size':font*.88,'font-weight':600,fill:'#294a3a'});
   summary.textContent=voteMetric()||areaLeading()?'共 '+count+legendUnit():'当选席次（共 '+count+' 席）';
   root.append(summary);rowY+=font*2;
  }
  if(columnHeaderHeight){for(const [value,px] of [['席次',x+width-18-font*4.15],['得票率',x+width-18]]){const t=svg('text',{x:px,y:rowY+font*.85,'text-anchor':'end','font-size':font*.8,'font-weight':600,fill:'#526c60'});t.textContent=value;root.append(t)}rowY+=columnHeaderHeight;}
  for(const entry of visibleEntries){
   const {party,count}=entry,p=predictionParty(party),logo=logoFor(p);
   const group=svg('g',{'data-history-party-filter':party,'data-party-link':partyLinkKey(party,entry.name),'tabindex':0,'aria-label':legendLabel(entry)+'，聚焦关联地图区域'});
   group.append(svg('rect',{x:x+18,y:rowY+3,width:font,height:font,rx:3,fill:ticketMapColor(party,entry.name)}));
   if(logo)appendCircularPartyLogo(group,logo,x+geometry.logoX,rowY,geometry.logoSize);
   const label=svg('text',{x:x+geometry.labelX,y:rowY+font+1,'font-size':font,fill:'#426052','data-history-legend-candidate':entry.name||'','data-history-legend-elected':entry.officialWinner?'true':'false'});appendLegendLines(group,label,entry.lines,x+geometry.labelX,font*1.4);
   if(entry.detail?.length){const t=svg('text',{x:x+geometry.labelX,y:rowY+font+1+entry.lines.length*font*1.4,'font-size':font*.88,fill:'#526c60'});appendLegendLines(group,t,entry.detail,x+geometry.labelX,font*1.25);}
   if(entry.seatColumns||entry.detail?.length&&!entry.name&&seatChart)group.setAttribute('data-seat-legend-row','true');
   if(entry.seatColumns){for(const [value,px] of [[entry.count+'席',x+width-18-font*4.15],[entry.share,x+width-18]]){const t=svg('text',{x:px,y:rowY+font+1,'text-anchor':'end','font-size':font*.94,fill:'#426052'});t.textContent=value==='得票率暂无资料'?'—':value;group.append(t)}}
   if(entry.ballotRates){if(entry.ballotLayout){const cellWidth=(width-geometry.labelX-18)/entry.ballotColumns;for(const cell of entry.ballotLayout){const px=x+geometry.labelX+cell.col*cellWidth,t=svg('text',{x:px,y:rowY+font+1+entry.lines.length*font*1.4+cell.offset,'font-size':entry.ballotFont,fill:'#526c60'});appendLegendLines(group,t,cell.lines,px,entry.ballotFont*1.45);}}else{const cellWidth=(width-geometry.labelX-18)/2;entry.ballotRates.forEach((value,i)=>{const t=svg('text',{x:x+geometry.labelX+(i%2)*cellWidth,y:rowY+font+1+entry.lines.length*font*1.4+Math.floor(i/2)*font*1.25,'font-size':font*.82,fill:'#526c60'});t.textContent=value;group.append(t)});}const title=svg('title',{});title.textContent=legendLabel(entry)+'：'+entry.share;group.append(title)}
   root.append(group);rowY+=entry.height;
  }
  for(const r of remainderRows){const g=svg('g',{'data-vote-remainder-legend':r.kind||'other','aria-label':r.text});g.append(svg('rect',{x:x+18,y:rowY+3,width:font,height:font,rx:3,fill:r.color}));appendLegendLines(g,svg('text',{x:x+geometry.labelX,y:rowY+font+1,'font-size':font,fill:'#426052'}),r.lines,x+geometry.labelX,font*1.4);root.append(g);rowY+=r.height;}
  for(const row of statuses){
   const {status}=row,g=svg('g',status==='no-election'&&kind==='township'&&!legislativeMode&&!presidentialMode?{'data-no-township-election-legend':'true','data-map-status-legend':status}:{'data-map-status-legend':status});
   g.append(svg('rect',{x:x+18,y:rowY+3,width:font,height:font,fill:status==='no-election'?'#fff':status==='vote-tie'?voteTieLegendFill(g,([...result.regions.values()].find(r=>r.voteTie)?.voteLeaders||[]).map(v=>({id:v.party,color:ticketMapColor(v.party,v.name)}))):mapStatusFill(status),stroke:'#9eaaa2'}));
   const t=svg('text',{x:x+font+28,y:rowY+font+1,'font-size':font*.9,fill:'#426052',...(status==='no-election'?{'data-no-township-election-legend':'true'}:{})});appendLegendLines(g,t,row.lines,x+font+28,font*1.25);root.append(g);rowY+=row.height;
  }
 }
 // Link rows at the exact current map grain. A county summary is a county,
 // never an invented district; mixed ballot panels retain their own identity.
 function historyLinkFeature(f){
  if(f.unresolvedHistorical||featureKey(f)==='__2022_unmatched__')return '';
  if(kind==='council'&&!legislativeMode&&historyOverview())return 'history|'+(allCouncil()?featureElectorate(f)+'|':'')+f.county;
  if(legislativeMode&&legislativeBallot==='regional'&&legislativeYear<2008&&!county&&scale==='county')return 'history|'+f.county;
  return featureKey(f)==='__split_town__'?'':'history|'+featureKey(f);
 }
 function historyLinkRow(r){
  if(!r.county||r.level==='national')return '';
  if(kind==='council'&&!legislativeMode&&historyOverview())return 'history|'+(allCouncil()?r.electorate+'|':'')+r.county;
  if(legislativeMode&&legislativeBallot==='regional'&&legislativeYear<2008&&!county&&scale==='county')return 'history|'+r.county;
  if(legislativeMode){
   const expected=allLegislative()?localLegislativeLevel(r.electorate):legislativeCurrentLevel();
   if(r.level!==expected)return '';
  }
  return 'history|'+areaKey(r);
 }
 function paintHistory(result){
  if(!active||!data)return;
  const features=currentItems(),byId=new Map(features.map(f=>[f.id,f]));
  for(const path of document.querySelectorAll('#regions path[data-region]')){
   const f=byId.get(path.dataset.region);if(!f)continue;
   const key=historyLinkFeature(f),status=historicalStatus(f);
   if(key){if(path.dataset.mapLink!==key)path.dataset.mapLink=key}else if(path.hasAttribute('data-map-link'))delete path.dataset.mapLink;
   const attrs={'data-party-keys':JSON.stringify(historyPartyKeys(f)),'data-map-status':status,fill:fillColor(f),'aria-label':f.county+(f.name===f.county?'':' · '+f.name)+'，'+regionDetail(f)+(['missing','unresolved'].includes(status)?' · '+MAP_STATUS_STYLES[status].label:'')};
   for(const [name,value] of Object.entries(attrs))if(path.getAttribute(name)!==String(value))path.setAttribute(name,value);
  }
  const scopeChoice=id=>el(id)?.closest('[hidden]')?'':el(id)?.selectedOptions?.[0]?.textContent||'';
  el('scopeTitle').textContent=[yearLabel()+' '+officeTitle(),county||wholeScope(),townFocus||scopeChoice('historyFocus')&&legislativeFocus?townFocus||scopeChoice('historyFocus'):'',scopeChoice('historyElectorate'),scopeChoice('historyScale'),metricLabel(),publicationLabel()].filter(Boolean).join(' · ');
  drawLegend(result);
  syncOverviewFocus();
  positionMapNumberTable();
 }
 function legislativeRowArea(r){
  if(provinceMode())return [r.county,r.town].filter(Boolean).join(' · ');
  if(allLegislative())return electorateName(r.electorate)+' · '+r.county+(r.level==='district'?' · '+r.district:r.level==='town'?' · '+r.town+(r.electorate==='regional'?' · '+r.district:''):'');
  if(r.level==='national')return '全部地区（含金门、马祖）';
  if(legislativeBallot==='regional'&&r.level!=='town')return r.county+' · '+r.district;
  return r.county+(r.level==='town'?' · '+r.town+(r.electorate==='regional'?' · '+r.district:''):'');
 }
 function legislativeResultRows(){
  const rows=legislativeDisplayRows();
  const totals=new Map();
  for(const r of rows){const key=legislativeRowArea(r),prior=totals.has(key)?totals.get(key):0;totals.set(key,prior===null||!Number.isSafeInteger(r.votes)||r.votes<0?null:prior+r.votes)}
  return rows.map(r=>({...r,_share:totals.get(legislativeRowArea(r))>0&&Number.isFinite(r.votes)?r.votes/totals.get(legislativeRowArea(r))*100:null}));
 }
 // The group divider follows the actual sticky header, including wrapped mobile headings.
 let candidateHeaderObserver=null,candidateHeaderFrame=0;
 function syncCandidateHeaderHeight(table){
  candidateHeaderObserver?.disconnect();
  candidateHeaderObserver=null;
  cancelAnimationFrame(candidateHeaderFrame);candidateHeaderFrame=0;
  const head=table?.tHead;if(!head)return;
  const measure=()=>{if(table.classList?.contains('history-grouped-results')){const columns=[...head.rows[0].cells].filter(c=>getComputedStyle(c).display!=='none').length;if(columns)for(const th of table.querySelectorAll('.history-district-divider th'))if(th.colSpan!==columns)th.colSpan=columns}const height=head.getBoundingClientRect().height,value=Math.ceil(height)+'px';if(height>0&&table.style.getPropertyValue('--candidate-head-height')!==value)table.style.setProperty('--candidate-head-height',value)};
  measure();
  if(typeof ResizeObserver!=='undefined'){candidateHeaderObserver=new ResizeObserver(()=>{if(!candidateHeaderFrame)candidateHeaderFrame=requestAnimationFrame(()=>{candidateHeaderFrame=0;if(table.isConnected)measure()})});candidateHeaderObserver.observe(head)}
 }
 function createHistoryElement(tag,className='',text=''){
  const node=document.createElement(tag);if(className)node.className=className;
  if(text!==undefined)node.textContent=text;return node;
 }
 function archiveAction(text,callback,title){const button=createHistoryElement('button','archive-inline-link',text);button.type='button';button.title=title;button.onclick=callback;return button}
 function candidateArchiveAction(row,label){if(governorMode()||assemblyOffice()||provinceMode())return document.createTextNode(label);return archiveAction(label,()=>window.HistoryDiscovery?.openCandidate(row.name,{office:presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind}),'查看人物档案（同名不代表同一人）')}
 function partyArchiveAction(row){if(governorMode()||assemblyOffice()||provinceMode())return document.createTextNode(row.party);return archiveAction(row.party,()=>window.HistoryDiscovery?.openParty(row.party,{office:presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind,ballot:legislativeMode?row.electorate:kind==='council'?row.electorate:'all',county:row.county&&row.county!=='全部地区'?row.county:''}),'查询该政党的历届选举档案')}
 function appendHistoryParty(cell,party){
  const p=predictionParty(party),logo=logoFor(p);
  const isTableCell=cell.tagName==='TD'||cell.tagName==='TH';
  const content=isTableCell?createHistoryElement('span','history-party-cell history-party-inline'):cell;
  if(isTableCell){cell.classList.add('history-party-td');cell.append(content)}
  else content.classList.add('history-party-cell');
  if(logo){const img=document.createElement('img');img.src=logo;img.alt='';img.loading='lazy';content.append(img)}
  content.append(createHistoryElement('span','',party));
 }
 function renderLegislativeSummary(){
  const root=el('historyLegislativeSummary');if(!root)return;
  root.hidden=!legislativeMode;root.replaceChildren();if(!legislativeMode)return;
  if(assembly1996Mode()){
   const legal=db.legislative.filter(r=>r.level==='district'&&(!county||r.county===county)),head=createHistoryElement('div','history-legislative-head');head.append(createHistoryElement('strong','','1996年“国大代表”区域代表'),createHistoryElement('span','',county||'全部地区（含金门、马祖）'));root.append(head,createHistoryElement('p','data-help',legal.filter(r=>r.elected).length+'席 · '+legal.length+'名区域候选人（县市范围）'));
   const archive=globalThis.HistoryAssembly1996?.regionalPrecinctDownload({year:legislativeYear,office:legislativeOffice,ballot:legislativeBallot,county,scope:legislativeTownView()?'town':legislativeFocus?'district':'county'});
   if(archive){
    const note=createHistoryElement('p','data-help',archive.count+' 个投开票所，按原表列示，不是村里票表。 ');
    const link=createHistoryElement('a','',archive.label);link.href=archive.path;link.target='_blank';link.rel='noopener noreferrer';
    note.append(link);root.append(note);
   }
   if(!county){
    const tableFor=(parent,labels,rows)=>{const table=createHistoryElement('table','history-candidate-table'),thead=document.createElement('thead'),tr=document.createElement('tr'),body=document.createElement('tbody');for(const label of labels)tr.append(createHistoryElement('th','',label));thead.append(tr);table.append(thead,body);for(const row of rows)body.append(row);const wrap=createHistoryElement('div','history-table-wrap');wrap.append(table);parent.append(wrap);return body;};
    const minor=document.createElement('details');minor.append(createHistoryElement('summary','','少数民族代表（2区、6席）'),createHistoryElement('p','data-help','仅全域法定选区票表；分地区得票尚缺，山地性别统计有来源冲突。'));
    for(const c of snapshotData.contests.filter(c=>c.electorate!=='regional')){minor.append(createHistoryElement('h4','',c.district_name+' · '+c.seats+'席 · 有效票 '+c.valid_votes.toLocaleString('zh-CN')));const body=tableFor(minor,['号次','候选人','性别','选举时现任','政党','得票数','得票率','当选'],[]);for(const a of snapshotData.candidacies.filter(a=>a.contest_id===c.contest_id).sort((a,b)=>b.votes-a.votes))appendDialogCandidateRow(body,{number:a.ballot_number,name:normCandidate(a.candidate_name),gender:a.gender,incumbent:a.incumbent_at_election,party:normalizeParty(a.party_name),votes:a.votes,share:a.vote_share,officialWinner:a.elected_official});}root.append(minor);
    const lists=document.createElement('details');lists.append(createHistoryElement('summary','','旧制不分区及侨选名单（100席）'),createHistoryElement('p','data-help','没有独立名单票。159名提名记录；当选名录主要来自二手资料，正式公告待核。'));
    for(const g of snapshotData.listGroups){lists.append(createHistoryElement('h4','',(g.ballot==='national'?'不分区':'侨选')+' · '+norm(g.party)+' · '+g.seats+'席'));const rows=g.candidates.map(c=>{const tr=document.createElement('tr');for(const value of [c.rank,normCandidate(c.name),c.gender||'—',c.incumbent==null?'—':c.incumbent?'现任':'',c.elected?'是（待核）':''])tr.append(createHistoryElement('td','',String(value)));return tr;});tableFor(lists,['名单顺位','候选人','性别','选举时现任','当选名录状态'],rows);}root.append(lists);
   }return;
  }
  if(provinceMode()){
   const records=legislativeResultRows(),legal=db.legislative.filter(r=>r.level==='district'&&(!county||r.county===county)),head=createHistoryElement('div','history-legislative-head');
   head.append(createHistoryElement('strong','','1994年台湾省区域议员'),createHistoryElement('span','',county||'台湾省'));root.append(head);
   root.append(createHistoryElement('p','data-help',legal.filter(r=>r.elected).length+'席 · '+legal.length+'名候选人 · '+records.reduce((n,r)=>n+r.votes,0).toLocaleString('zh-CN')+'票（当前范围）'));
   if(!county){
    const detail=document.createElement('details');detail.append(createHistoryElement('summary','','少数民族选区结果（3区、4席）'));
    detail.append(createHistoryElement('p','data-help','跨县市选区单独统计，部分分乡镇原表已取得，但全省明细及历史边界仍不完整，不提供少数民族地图。'));
    for(const c of snapshotData.contests.filter(c=>c.electorate!=='regional')){
     detail.append(createHistoryElement('h4','',c.district_name+' · '+c.seats+'席 · 有效票 '+c.valid_votes.toLocaleString('zh-CN')));
     const table=createHistoryElement('table','history-candidate-table'),thead=document.createElement('thead'),tr=document.createElement('tr'),body=document.createElement('tbody');
     for(const label of ['号次','候选人','性别','选举时现任','政党','得票数','得票率','当选'])tr.append(createHistoryElement('th','',label));thead.append(tr);table.append(thead,body);
     for(const a of snapshotData.candidacies.filter(a=>a.contest_id===c.contest_id).sort((a,b)=>b.votes-a.votes))appendDialogCandidateRow(body,{number:a.ballot_number,name:a.candidate_name,gender:a.gender,incumbent:a.incumbent_at_election,party:a.party_name,votes:a.votes,share:a.vote_share,officialWinner:a.elected_official});
     const wrap=createHistoryElement('div','history-table-wrap');wrap.append(table);detail.append(wrap);
    }root.append(detail);
   }
   return;
  }
  if(assemblyMode()){
   const local=HistoryNationalAssembly.result(snapshotData,county?(scale==='town'&&legislativeFocus?'town':'county'):'all',county,legislativeFocus,norm);if(!local)return;
   const head=createHistoryElement('div','history-legislative-head');head.append(createHistoryElement('strong','','2005年“国大代表”名单票'),createHistoryElement('span','',county||'全部地区（含金门、马祖）'));root.append(head);
   const table=createHistoryElement('table','history-candidate-table'),thead=document.createElement('thead'),tr=document.createElement('tr'),body=document.createElement('tbody');for(const t of ['名单号次','政党或联盟','得票数','得票率','政党当选/提名席次（全区）'])tr.append(createHistoryElement('th','',t));thead.append(tr);table.append(thead,body);
   for(const l of local.lists){const row=document.createElement('tr'),p=document.createElement('td');appendHistoryParty(p,norm(l.name));row.append(createHistoryElement('td','',String(l.number)),p,createHistoryElement('td','history-number',l.votes.toLocaleString('zh-CN')),createHistoryElement('td','history-number',l.vote_share.toFixed(2)+'%'),createHistoryElement('td','history-number',String(l.nationalSeats)+' / '+(snapshotData.nominationRosterStatus==='final-gazette-transcribed-and-certified-winners-reconciled'?String(snapshotData.lists.find(g=>g.number===l.number)?.nominees?.length??'—'):'—')));body.append(row)}
   const wrap=createHistoryElement('div','history-table-wrap');wrap.append(table);root.append(wrap,createHistoryElement('p','data-help','仅全部地区分配300席，县市及乡镇为得票报告范围。'));
   const details=document.createElement('details'),complete=snapshotData.nominationRosterStatus==='final-gazette-transcribed-and-certified-winners-reconciled';details.append(createHistoryElement('summary','',complete?'正式提名名单与当选结果':'正式公告当选名单（300人）'));
   for(const l of snapshotData.lists){const sub=document.createElement('details');sub.append(createHistoryElement('summary','',norm(l.name)+' · '+l.seats+' / '+(complete?l.nominees.length:'—')+' 席'));
    if(complete){const t=createHistoryElement('table','history-candidate-table'),h=document.createElement('thead'),hr=document.createElement('tr'),b=document.createElement('tbody');for(const label of ['名单排名','候选人','当选'])hr.append(createHistoryElement('th','',label));h.append(hr);t.append(h,b);for(const n of l.nominees){const tr=document.createElement('tr'),mark=createHistoryElement('td','');if(n.elected){const img=document.createElement('img');img.src='assets/elected-mark.png';img.alt='当选';img.className='spectrum-elected-mark';mark.append(img)}else mark.textContent='—';tr.append(createHistoryElement('td','',String(n.nominationRank)),createHistoryElement('td','',normCandidate(n.name)),mark);b.append(tr)}const w=createHistoryElement('div','history-table-wrap');w.append(t);sub.append(w)}
    else sub.append(createHistoryElement('p','',l.members.map(m=>normCandidate(m.name)).join('、')));details.append(sub);}
   details.append(createHistoryElement('p','data-help',complete?'排名按正式提名公报，结果按当选公告；名单票为政党得票，无个人得票。':'当选名单按公告顺序列示，不等于原始提名顺序。'));root.append(details);return;
  }
  if(allLegislative()){const records=combinedLegislativeRows();for(const id of combinedIdentities()){const rows=records.filter(r=>r.electorate===id),head=createHistoryElement('div','history-legislative-head');head.append(createHistoryElement('strong','',electorateName(id)),createHistoryElement('span','',rows.length?(id==='party'&&legislativeYear<2008?'席次计算票 ':'有效票 ')+rows.reduce((s,r)=>s+r.votes,0).toLocaleString('zh-CN'):'暂无该层级资料'));root.append(head)}if(legislativeYear<2008&&legislativeBallot==='all'&&window.HistoryLegislativeParty){const details=document.createElement('details');details.append(createHistoryElement('summary','','不分区及侨选名单与席次（旧制）'));const mount=document.createElement('div');details.append(mount);root.append(details);window.HistoryLegislativeParty.render(mount,{year:legislativeYear,snapshot:snapshotData,makeParty:appendHistoryParty});}return}
  if(legislativeBallot==='party'&&window.HistoryLegislativeParty){
   if(county&&legislativeYear>=2008){const rows=legislativeResultRows(),parties=aggregateMapPartyVotes(rows),total=rows.reduce((sum,r)=>sum+r.votes,0),head=createHistoryElement('div','history-legislative-head');head.append(createHistoryElement('strong','','不分区政党票'),createHistoryElement('span','',[county,legislativeFocus].filter(Boolean).join(' · ')));root.append(head);for(const p of parties){const line=createHistoryElement('div','history-legislative-head');line.append(createHistoryElement('strong','',p.party),createHistoryElement('span','',p.votes.toLocaleString('zh-CN')+'票 · '+historyShareText(total>0?p.votes/total*100:null)));root.append(line)}root.append(createHistoryElement('p','data-help','本地政党票不分配席次。'));return;}
   window.HistoryLegislativeParty.render(root,{year:legislativeYear,snapshot:snapshotData,makeParty:appendHistoryParty});
   return;
  }
  const records=legislativeResultRows(),votes=records.reduce((sum,r)=>sum+r.votes,0),ballotName=ballotLabel(legislativeYear,legislativeBallot)||'选举';
  const districtRecords=db.legislative.filter(r=>r.electorate===legislativeBallot&&r.level==='district'&&r.elected&&(!county||r.county===county));
  const wins=legislativeBallot==='party'?[]:legislativeBallot==='regional'?records.filter(r=>r.elected):districtRecords;
  const overallSeats=wins.length;
  const head=createHistoryElement('div','history-legislative-head');
  head.append(createHistoryElement('strong','',yearLabel()+' · '+ballotName),
   createHistoryElement('span','',!county?'全部地区（含金门、马祖）':county+(legislativeFocus?' · '+legislativeFocus:'')));
  root.append(head);
  const archive=HistoryLegislative.regionalPrecinctDownload({year:legislativeYear,office:legislativeOffice,ballot:legislativeBallot,county,town:regionalLegislativeTownView()?legislativeFocus:'',scope:regionalLegislativeTownView()?'town':'county'});
  if(archive){
   const note=createHistoryElement('p','data-help',archive.count+' 个投开票所，按原表列示，不是村里票表。 ');
   const link=createHistoryElement('a','',archive.label);
   link.href=archive.path;link.target='_blank';link.rel='noopener noreferrer';
   note.append(link);root.append(note);
  }
  const tiles=createHistoryElement('div','history-legislative-stats');
  const ranked=[...records].sort((a,b)=>b.votes-a.votes),first=ranked[0];
  const cards=legislativeBallot==='regional'&&!regionalLegislativeTownView()?
   [['当选席次',overallSeats+' 席'],['涵盖选区',new Set(records.map(legislativeRowArea)).size+' 个'],['候选人',records.length+' 人']]:
   [[regionalLegislativeTownView()?'乡镇市区':'候选人/政党',(regionalLegislativeTownView()?new Set(records.map(legislativeRowArea)).size:records.length)+' 个'],['当前范围得票',votes.toLocaleString('zh-CN')+' 票'],
    [legislativeBallot==='party'?'领先政党':'最高票候选人',first?first.name:'暂无资料']];
  for(const [label,value] of cards){
   const tile=createHistoryElement('div','history-legislative-stat');
   tile.append(createHistoryElement('span','',label),createHistoryElement('strong','',value));tiles.append(tile);
  }
  root.append(tiles);
  if(legislativeBallot==='regional'&&!regionalLegislativeTownView()){
   const partySeats=HistoryLegislative.composition(wins),list=createHistoryElement('div','history-legislative-seat-list');
   list.append(createHistoryElement('h3','',legislativeYear<2008?'多席选区 · 当选党派席次':'单席选区 · 当选党派席次'));
   const chips=createHistoryElement('div','history-legislative-seat-chips');
   for(const item of partySeats){
    const chip=createHistoryElement('div','history-legislative-seat-chip');
    appendHistoryParty(chip,item.party);
    chip.append(createHistoryElement('strong','',item.seats+'席'));chips.append(chip);
   }
   list.append(chips);root.append(list);
   if(legislativeYear<2008&&county){
    const winners=createHistoryElement('div','history-legislative-winners');
    winners.append(createHistoryElement('h3','','当选名单'));
    for(const entry of wins.slice().sort((a,b)=>a.district.localeCompare(b.district,'zh',{numeric:true})||b.votes-a.votes)){
     const chip=createHistoryElement('span','history-legislative-winner',entry.name+' · '+entry.party);
     winners.append(chip);
    }
    root.append(winners);
   }
  }else{
   const note=createHistoryElement('p','history-legislative-source-note',
    legislativeBallot==='party'?(legislativeYear<2008?'本届为依据候选人票汇总的席次计算票，不是独立政党票；无可靠席次资料时不推算席次。':
     '政党票按当前地图范围统计；未收录的法定席次分配不从得票数推算。'):
    legislativeYear===1992?HistoryLegislative.note(1992,legislativeBallot):
    '各县市及乡镇市区按本地最高票候选人着色；当选标记表示全区法定当选，并非该乡镇选出。');
   root.append(note);
  }
 }
 function historySearchMatches(row,search){
  if(!search)return true;
  return [row.county,row.town,row.district,row.name,row.party,displayedCandidateName(row)].some(value=>String(value||'').includes(search));
 }
 function showHistoryEmpty(root,hasRecords,filtered){
  const message=hasRecords&&filtered?'没有符合当前搜索或政党筛选的结果。':'当前范围没有可核实的选举结果。';
  const p=createHistoryElement('p','history-legislative-empty',message);root.append(p);
  if(hasRecords&&filtered){
   const reset=createHistoryElement('button','button quiet','清除筛选');reset.type='button';
   reset.onclick=()=>{el('historySearch').value='';if(el('historyResultParty'))el('historyResultParty').value='';resultPage=0;if(currentResult)showRows(currentResult)};
   root.append(reset);
  }
  updateHistoryPager(0);
 }
 // Keep original column classes and mobile behavior; group headings replace repeated geographic cells.
 function compactGroupedTable(table,count){
  table.classList.add('history-grouped-results');
  const cols=table.querySelector('colgroup');if(cols)for(let i=0;i<count;i++)cols.firstElementChild?.remove();
  for(const row of table.rows){
   if(row.classList.contains('history-district-divider')){row.cells[0].colSpan-=count;continue}
   for(let i=0;i<count;i++)row.deleteCell(0);
  }
 }
 function updateHistoryPager(count,pages=Math.ceil(count/100)){
  const pager=el('historyPager');
  if(pager)pager.hidden=pages<=1;
  el('historyPage').textContent=pages?(resultPage+1)+' / '+pages:'';
  el('historyPrev').disabled=resultPage<=0;
  el('historyNext').disabled=resultPage+1>=pages;
 }
 function showLegislativeRows(){
  renderLegislativeSummary();
  const root=el('historyResults');candidateHeaderObserver?.disconnect();candidateHeaderObserver=null;root.replaceChildren();
  const search=normCandidate(el('historySearch').value),partySelect=el('historyResultParty');
  const all=legislativeResultRows(),parties=[...new Set(all.map(r=>r.party))].sort((a,b)=>a.localeCompare(b,'zh'));
  const previous=partySelect?.value||'';
  if(partySelect){syncHistoryOptions(partySelect,[['全部政党',''],...parties.map(p=>[p,p])]);partySelect.value=parties.includes(previous)?previous:''}
  const partyFilter=partySelect?.value||'';
  const rows=all.filter(r=>(!partyFilter||r.party===partyFilter)&&historySearchMatches(r,search))
   .sort((a,b)=>(allLegislative()?combinedIdentities().indexOf(a.electorate)-combinedIdentities().indexOf(b.electorate):0)||HistoryCore.compareResultRows({...a,votes:0,number:'',name:''},{...b,votes:0,number:'',name:''},a.electorate==='regional'&&a.level==='district'?'council':'mayor')||
    legislativeRowArea(a).localeCompare(legislativeRowArea(b),'zh',{numeric:true})||b.votes-a.votes||Number(a.number)-Number(b.number));
  const national=legislativeYear===1992&&!county&&scale==='county'&&['plains','mountain'].includes(legislativeBallot);
  const actualTowns=legislativePartyTownView()?new Set(all.map(r=>r.county+'|'+r.town)).size:0;
  el('historySummary').textContent=(county||(provinceMode()?'台湾省':'全部地区（含金门、马祖）'))+' · '+ballotLabel(legislativeYear,legislativeBallot)+(legislativePartyTownView()?' · '+actualTowns+'个乡镇市区':'')+' · '+rows.length+'条结果'+(national?' · 全区总票':'');
  if(!rows.length){
   showHistoryEmpty(root,all.length>0,!!(search||partyFilter));return
  }
  const groupedPages=HistoryCore.groupedResultPages(rows,legislativeRowArea,100);resultPage=Math.min(resultPage,Math.max(0,groupedPages.length-1));
  const wrap=createHistoryElement('div','history-table-wrap'),table=createHistoryElement('table','history-candidate-table history-legislative-table');
  table.dataset.ballot=legislativeBallot;
  const partyBallot=legislativeBallot==='party';
  const headers=partyBallot?['地区',assemblyMode()?'政党或联盟':'政党','得票数','得票率']:['县市','选区 / 地区','号次','候选人','性别','选举时现任','政党','得票数','得票率','当选'];
  const columns=partyBallot?['area','party','votes','share']:['county','area','number','name','gender','incumbent','party','votes','share','elected'];
  const colgroup=document.createElement('colgroup');
  for(const key of columns){const col=document.createElement('col');col.className='legislative-col-'+key;colgroup.append(col)}
  table.append(colgroup);
  const thead=document.createElement('thead'),heading=document.createElement('tr');
  for(const name of headers){const th=document.createElement('th');th.textContent=name;heading.append(th)}thead.append(heading);table.append(thead);
  const body=document.createElement('tbody');let previousArea='';
  for(const r of groupedPages[resultPage]||[]){
   const area=legislativeRowArea(r);
   if(area!==previousArea){
    const divider=createHistoryElement('tr','history-district-divider'),th=createHistoryElement('th','',area);
    th.scope='rowgroup';th.colSpan=headers.length;divider.append(th);body.append(divider);previousArea=area;
   }
   const tr=document.createElement('tr');const link=historyLinkRow(r);if(link)tr.dataset.mapLink=link;tr.dataset.partyKeys=JSON.stringify([partyLinkKey(r.party),partyLinkKey(r.party,r.name)]);
   if(r.elected&&!partyBallot&&r.electorate!=='party')tr.className='history-elected-row';
   const minority=r.electorate==='plains'?'平地少数民族选区':r.electorate==='mountain'?'山地少数民族选区':'';
   const districtLabel=minority?minority:r.electorate==='party'?(r.town||'不分区政党票'):r.level==='town'?[r.town,r.district].filter(Boolean).join(' · '):(r.district||'—');
   const textFields=partyBallot?[area]:[r.level==='national'?'全部地区':r.level==='town'&&minority?[r.county,r.town].filter(Boolean).join(' · '):r.county,districtLabel,r.electorate==='party'?'—':r.number||'—',displayedCandidateName(r),r.electorate==='party'?'—':displayedGender(r)];
   for(const [i,value] of textFields.entries()){
    const cell=createHistoryElement('td','',value);if(!partyBallot&&i===3&&r.electorate!=='party'&&r.name)cell.replaceChildren(candidateArchiveAction(r,value));tr.append(cell);
    if(!partyBallot&&i===3){const details=document.createElement('details');details.className='legislative-mobile-details';details.append(createHistoryElement('summary','','详情'));const list=document.createElement('dl');for(const [key,v] of [['号次',r.number||'—'],['性别',r.electorate==='party'?'—':displayedGender(r)],['选举时现任',incumbentLabel(r)||'—']]){list.append(createHistoryElement('dt','',key),createHistoryElement('dd','',v))}details.append(list);cell.append(details)}
   }
   if(!partyBallot){
    const current=createHistoryElement('td','history-incumbent');appendIncumbentTag(current,incumbentLabel(r));
    if(r.incumbent==null)current.title='现任资料缺失';
    tr.append(current);
   }
   const party=document.createElement('td');appendHistoryParty(party,r.party);const name=party.querySelector('.history-party-inline>span');if(name&&r.party)name.replaceWith(partyArchiveAction(r));tr.append(party);
   tr.append(createHistoryElement('td','history-number',r.votes.toLocaleString('zh-CN')));
   const rateCell=createHistoryElement('td','history-number history-share-cell',historyShareText(r._share)),rateBar=window.IslandMapLayout?.rateBar(r._share,predictionParty(r.party).color);if(rateBar)rateCell.append(rateBar);tr.append(rateCell);
   if(!partyBallot){const mark=document.createElement('td');if(r.electorate!=='party')appendResultMark(mark,r);tr.append(mark)}
   body.append(tr);
  }
  table.append(body);compactGroupedTable(table,partyBallot?1:2);wrap.append(table);root.append(wrap);syncCandidateHeaderHeight(table);
  updateHistoryPager(rows.length,groupedPages.length);
 }
 function appendMobileCandidateDetails(row,items){
  const details=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='详情';
  details.append(summary);
  const list=document.createElement('dl');
  for(const [label,value] of items){
   const key=document.createElement('dt'),text=document.createElement('dd');
   key.textContent=label;if(label==='选举时现任')appendIncumbentTag(text,value);else text.textContent=value||'—';list.append(key,text);
  }
  details.append(list);
  const cell=document.createElement('td');cell.className='history-mobile-details';cell.append(details);row.append(cell);
 }
 // Reuse the sorted view for searches and page changes of the same analysis.
 // Keep only one result and one filtered view, not an unbounded query cache.
 let resultTableCache=null;
 function resultTableRows(result,office,search,party){
  if(resultTableCache?.result!==result||resultTableCache.office!==office){
   resultTableCache={result,office,ordered:result.rows.slice().sort((a,b)=>councilTownView()?a.county.localeCompare(b.county,'zh')||a.electorate.localeCompare(b.electorate)||a.town.localeCompare(b.town,'zh')||a.district.localeCompare(b.district,'zh',{numeric:true})||b.votes-a.votes||HistoryCore.compareResultRows(a,b,office):HistoryCore.compareResultRows(a,b,office)),
    parties:[...new Set(result.rows.map(r=>r.party))].sort((a,b)=>a.localeCompare(b,'zh')),filtered:null};
  }
  const entry=resultTableCache;
  if(!entry.filtered||entry.filtered.search!==search||entry.filtered.party!==party){
   entry.filtered={search,party,rows:!search&&!party?entry.ordered:entry.ordered.filter(r=>(!party||r.party===party)&&historySearchMatches(r,search))};
  }
  return entry;
 }
 function showRows(result){
  if(legislativeMode){resultTableCache=null;showLegislativeRows();return}
  const search=normCandidate(el('historySearch').value);
  const partySelect=el('historyResultParty'),priorParty=partySelect?.value||'';
  const {parties}=resultTableRows(result,kind,search,priorParty);
  if(partySelect){syncHistoryOptions(partySelect,[['全部政党',''],...parties.map(p=>[p,p])]);partySelect.value=parties.includes(priorParty)?priorParty:''}
  const partyFilter=partySelect?.value||'',rows=resultTableRows(result,kind,search,partyFilter).filtered.rows;
  const root=el('historyResults');candidateHeaderObserver?.disconnect();candidateHeaderObserver=null;root.replaceChildren();
  const groupedPages=HistoryCore.groupedResultPages(rows,areaKey,100);resultPage=Math.min(resultPage,Math.max(0,groupedPages.length-1));
  el('historyPage').textContent='';el('historyPrev').disabled=true;el('historyNext').disabled=true;
  const seats=[...result.partySeats.values()].reduce((a,b)=>a+b,0);
  const incomplete=archivedCouncil()&&!county?' · 金门县完整明细待补':'';
  el('historySummary').textContent=(allLegislative()?'共 '+result.areas+'组分票种统计':result.areas+legendAreaUnit())+' · '+rows.length+'条候选人记录 · '+(allLegislative()?'各票种分别统计':seats+(areaLeading()?legendAreaUnit()+'领先':'席当选'))+' · '+(metric==='share'?'得票率分级':metric==='votes'?'得票数分级':areaLeading()?'本地得票领先':'当选结果')+incomplete+(unmatchedDistricts.size?' · '+unmatchedDistricts.size+'个历史选区范围与当前地图不一致，已暂不着色':'');
  if(presidentialMode&&presidentialOffice==='president'&&presidentialYear===2004&&snapshotData?.judicialRecount){
   const judicial=snapshotData.judicialRecount,fmt=n=>Number(n).toLocaleString('zh-CN');
   const panel=document.createElement('section');panel.id='history2004JudicialRecount';panel.className='history-boundary-note';
   const title=document.createElement('strong');title.textContent='全部地区司法验票结果（2004年11月4日）';panel.append(title);
   const result=document.createElement('p');result.textContent='陈水扁／吕秀莲 '+fmt(judicial.candidateVotes[0])+'票；连战／宋楚瑜 '+fmt(judicial.candidateVotes[1])+'票。相差 '+fmt(judicial.margin)+'票，当选不变。';panel.append(result);
   const initial=document.createElement('p');initial.textContent='3月20日中选会初次开票全部地区：'+judicial.initialNational.votes.map(fmt).join('／')+'票；下方地方得票、统计与地图均为初次开票，不是司法验票后的地方结果。';panel.append(initial);
   const source=document.createElement('a');source.href=judicial.source;source.target='_blank';source.rel='noopener noreferrer';source.textContent='法院原始新闻稿';panel.append(source);root.append(panel);
   el('historySummary').append(' · 地方明细：初次开票');
  }
  if(result.rows.some(r=>r.judicial_result_pending===true))el('historySummary').append(' · 尖石乡终审三人票数已核，重行公告待核；未计入已知当选。');
  if(!rows.length){if(partialTownshipRecords(county,townFocus).length&&!search&&!partyFilter){root.append(createHistoryElement('p','history-legislative-empty','完整候选人票表待核；已收录的部分资料见上方。'));el('historySummary').textContent='完整票表尚缺 · 已收录部分资料';}else showHistoryEmpty(root,result.rows.length>0,!!(search||partyFilter));return}
  const wrap=document.createElement('div');wrap.className='history-table-wrap';
  const table=document.createElement('table');table.className='history-candidate-table history-mobile-list';
  const head=document.createElement('thead'),hr=document.createElement('tr');
  for(const label of ['县市','选区／乡镇市区','号次','候选人',presidentialTicketMode()?'性别（正/副）':'性别','选举时现任','政党','得票数','得票率','当选']){const th=document.createElement('th');th.textContent=label;hr.append(th)}
  const mobileHeading=document.createElement('th');mobileHeading.className='history-mobile-details';mobileHeading.textContent='详情';hr.append(mobileHeading);
  head.append(hr);table.append(head);const body=document.createElement('tbody');
  let previousArea='';
  for(const r of groupedPages[resultPage]||[]){
   const area=areaKey(r);
   if(area!==previousArea){
    const divider=document.createElement('tr'),heading=document.createElement('th');divider.className='history-district-divider';heading.scope='rowgroup';heading.colSpan=11;
    heading.textContent=kind==='mayor'?(presidentialMode?(scale==='town'?r.county+' · '+r.town:r.county+' · '+yearLabel()+'年'+officeTitle()+'选举'):(mayorTownView()?r.county+' · '+r.town:r.county+' · 县市长选举')):kind==='council'?r.county+' · '+(councilTownView()?r.town+' · '+r.district:r.district)+' · '+(r.electorate==='plains'?'平地少数民族议员':r.electorate==='mountain'?'山地少数民族议员':r.electorate==='indigenous'?'少数民族（合设）':'区域议员'):r.county+' · '+r.town;
    if(r.tally_basis==='original_opening')heading.append(' · 投票日原始开票');
    else if(r.tally_basis==='certified_recount')heading.append(' · 重计票结果');
    else if(r.tally_basis==='judicial_final_partial')heading.append(' · 司法终审部分已核；其余待核');
    if(snapshotData?.cycleYears){const y=localResultYear({county:r.county,name:kind==='council'?r.district:r.town||r.county,electorate:r.electorate});heading.append(' · '+y+'年')}
    divider.append(heading);body.append(divider);previousArea=area;
   }
   const tr=document.createElement('tr');const link=historyLinkRow(r);if(link)tr.dataset.mapLink=link;tr.dataset.partyKeys=JSON.stringify([partyLinkKey(r.party),partyLinkKey(r.party,r.name)]);
   const values=[r.county,mayorTownView()?r.town:kind==='council'?(councilTownView()?r.town+' · '+r.district:r.district):kind==='township'?r.town:(r.district||''),r.number||'—',displayedCandidateName(r),displayedGender(r),incumbentLabel(r)];
   for(const [i,value] of values.entries()){const td=document.createElement('td');if(i===5)appendIncumbentTag(td,value);else if(i===3&&r.name)td.append(candidateArchiveAction(r,value));else td.textContent=value||'—';if(i===5&&r.incumbent==null)td.title='现任资料缺失';tr.append(td)}
   const partyCell=document.createElement('td');partyCell.className='history-party-cell';
   const party=predictionParty(r.party),logo=logoFor(party);
   if(logo){const img=document.createElement('img');img.src=logo;img.alt='';img.loading='lazy';partyCell.append(img)}
   const partyName=partyArchiveAction(r);partyCell.append(partyName);tr.append(partyCell);
   const votes=document.createElement('td');votes.className='history-number';votes.textContent=Number.isFinite(r.votes)?r.votes.toLocaleString('zh-CN'):'—';tr.append(votes);
   const rate=document.createElement('td');rate.className='history-number';rate.textContent=historyShareText(r._share);rate.classList.add('history-share-cell');const shareBar=window.IslandMapLayout?.rateBar(r._share,party.color);if(shareBar)rate.append(shareBar);tr.append(rate);
   const status=document.createElement('td');appendResultMark(status,r);tr.append(status);
   appendMobileCandidateDetails(tr,[['号次',values[2]],['性别',values[4]],['选举时现任',values[5]],['得票率',rate.textContent]]);
   body.append(tr)
  }
  table.append(body);compactGroupedTable(table,2);wrap.append(table);root.append(wrap);syncCandidateHeaderHeight(table);
  updateHistoryPager(rows.length,groupedPages.length);
 }
 function sharedWomenText(group){
  if(!group||!Number.isInteger(group.reserved)||group.reserved<0)return '';
  // Legacy official/statutory group objects keep their existing district-number representation.
  let districts=Array.isArray(group.districts)?group.districts:null,formal=false;
  if(!districts){
   districts=formalSharedQuotaDistricts(group);formal=true;
   if(!districts)return '';
  }
  if(group.reserved===0)return '0席';
  if(formal){
   const continuous=districts.every((n,i)=>i===0||n===districts[i-1]+1);
   const label=continuous?districts[0]+'—'+districts[districts.length-1]:districts.join('、');
   return '第'+label+'选区共享'+group.reserved+'席'+(group.verification_status==='pending_original_notice'?'（按旧制推算，待核）':'');
  }
  return '第'+districts[0]+'—'+districts[districts.length-1]+'选区共享'+group.reserved+'席'+(group.verification_status==='pending_original_notice'?'（按旧制推算，待核）':'');
 }
 function formalSharedQuotaDistricts(group){
  const ids=group?.contestIds;
  if(!Array.isArray(ids)||ids.length<2||new Set(ids).size!==ids.length||!ids.every(id=>typeof id==='string'&&/^council:[0-9]{5}:[0-9]{2}$/.test(id)))return null;
  const code=ids[0].split(':')[1];if(ids.some(id=>id.split(':')[1]!==code))return null;
  const districts=ids.map(id=>Number(id.split(':')[2])).sort((a,b)=>a-b);
  return districts.every(n=>Number.isInteger(n)&&n>0)?districts:null;
 }
 let historyReferenceCache=null;
 function renderHistoryDistrictReference(){
  const section=el('districtReference');if(!section)return;
  const visible=active&&kind==='council'&&districtMetadata.length>0;
  section.hidden=!visible;if(!visible){historyReferenceCache=null;return}
  const search=norm(el('districtTableSearch')?.value||'');
  const root=el('districtTableGroups'),key=JSON.stringify([localYear,yearLabel(),county,electorate,search,[...unmatchedDistricts].sort()]);
  if(historyReferenceCache?.metadata===districtMetadata&&historyReferenceCache.geometry===hsinchuGeometry&&historyReferenceCache.key===key&&historyReferenceCache.first===root.firstElementChild&&historyReferenceCache.count===root.childElementCount)return;
  const expanded=new Map(historyReferenceCache?.metadata===districtMetadata&&historyReferenceCache.county===county?[...root.querySelectorAll('details[data-reference-county]')].map(d=>[d.dataset.referenceCounty,d.open]):[]);
  const rows=districtMetadata.filter(d=>(!county||norm(d.county)===county)&&(!search||norm(d.name+d.scope+DistrictCore.identityName(d)).includes(search)));
  const seats=rows.reduce((n,d)=>n+d.seats,0);
  el('districtReferenceTitle').textContent=(county||'全台')+yearLabel()+'议员选区范围与名额';
  el('districtReferenceSummary').textContent=rows.length+'个历史选区 · '+seats+'个应选席次'+(localYear===2022&&!county?' · 全台215个选区、910席':'');
  root.replaceChildren();
  const groups=new Map();for(const d of rows){if(!groups.has(d.county))groups.set(d.county,[]);groups.get(d.county).push(d)}
  for(const [name,list]of groups){
   const details=document.createElement('details');details.className='county-district-group';details.dataset.referenceCounty=name;details.open=expanded.has(name)?expanded.get(name):!!county||name===rows[0]?.county;
   const summary=document.createElement('summary');summary.textContent=norm(name)+' · '+list.length+'个选区 · '+list.reduce((n,d)=>n+d.seats,0)+'席';details.append(summary);
   const wrap=document.createElement('div');wrap.className='reference-table-wrap';const table=document.createElement('table');table.className='reference-table';
   const caption=document.createElement('caption');caption.textContent=norm(name)+'（'+yearLabel()+'年）议员选区范围与名额';table.append(caption);
   const thead=document.createElement('thead'),trh=document.createElement('tr');
   for(const label of ['选区','类别','选区范围','应选名额','妇保名额','地图边界']){const th=document.createElement('th');th.scope='col';th.textContent=label;trh.append(th)}
   thead.append(trh);table.append(thead);const tbody=document.createElement('tbody');
   for(const d of list.sort((a,b)=>a.number-b.number)){
    const tr=document.createElement('tr'),th=document.createElement('th');const link=historyLinkRow({county:norm(d.county),electorate:d.electorate,district:d.name,level:'district'});if(link&&d.mapAvailable!==false)tr.dataset.mapLink=link;th.scope='row';th.textContent=d.name;tr.append(th);
    const cat=document.createElement('td');cat.textContent=DistrictCore.identityName(d);tr.append(cat);
    const scope=document.createElement('td');scope.className='reference-scope';scope.textContent=mainlandTerms(councilScopeText(d))||'当届乡镇市区范围尚待核实';tr.append(scope);
    const seat=document.createElement('td');seat.className='reference-number';seat.textContent=d.seats+'席';tr.append(seat);
    const women=document.createElement('td');women.className='reference-number';women.textContent=sharedWomenText(d.womenReservedGroup)||(d.womenReserved==null?'—':d.womenReserved+'席');if(d.womenReservedGroup)women.title=(d.womenReservedGroup.method==='statutory'?'依据当届适用规定及应选席次计算：':'当届官方公告：')+'保障名额按同类选区合计，不是各选区分别享有'+(d.womenReservedGroup.verification_note?'；'+d.womenReservedGroup.verification_note:'');if(d.womenReservedMethod==='statutory')women.title='依据当届适用规定及应选席次计算';tr.append(women);
    const map=document.createElement('td');const matchKey=HistoryCore.key(d.county,d.electorate,d.number,norm);map.textContent=d.mapAvailable===false?'查看候选人结果':yearLabel()+'年选区范围';map.className=d.mapAvailable===false||unmatchedDistricts.has(matchKey)?'history-map-mismatch':'history-map-match';tr.append(map);
    tbody.append(tr)
   }
   table.append(tbody);wrap.append(table);details.append(wrap);root.append(details)
  }
  historyReferenceCache={metadata:districtMetadata,geometry:hsinchuGeometry,key,county,first:root.firstElementChild,count:root.childElementCount};
 }
 function update(){if(!active||!data)return;el('map').setAttribute('aria-label','历史选举结果地图，点击区域查看结果');const result=currentResult;showRows(result);paintHistory(result);renderHistoryDistrictReference();el('predictionScopeLabel').textContent=yearLabel()+' 历史选举结果'+(publicationLabel()?' · '+publicationLabel():'');el('brushName').textContent=historyOverview()&&kind==='council'&&metric==='party'?
  '各县市按最多当选席次政党填色 · 点击县市查看议员选区':
  (assembly1996Mode()||provinceMode())&&regionalCountySummary()?'按当选席次最多政党填色 · 点击县市查看当选席次':historyOverview()?'点击县市查看'+yearLabel()+'年结果':
  yearLabel()+'选举结果 · 点击区域查看候选人与得票';syncHistoryReturnNavigation();el('historyResultSection').hidden=false;el('headerExportPredictions').hidden=true;el('undo').disabled=true;el('redo').disabled=true;window.HistoryWorkspace?.render()}
 let lastBoundaryScope='';
 function switchMode(){
  // Regional assembly elections use a county overview and local statutory districts.
  if((assembly1996Mode()||provinceMode())&&scale!=='town'){scale=county?'district':'county';if(!county)legislativeFocus='';}
  if(!legislativeMode&&kind==='township'){if(county)scale='town';else if(!['county','town'].includes(scale))scale='town';}
  if(!legislativeMode&&kind==='council'&&scale!=='town')scale=county?'district':'county';
  state.workspaceMode='history';state.fillMode='solid';state.level=legislativeMode?(regionalCountySummary()?'counties':allLegislative()&&!legislativeTownView()||legislativeBallot==='regional'&&!regionalLegislativeTownView()?'legislative':scale==='town'?'towns':'counties'):kind==='mayor'?(scale==='town'?'towns':'counties'):kind==='council'?(councilTownView()?'towns':'council'):townshipCountySummary()?'counties':'towns';state.county=county;state.villageTown='';
  const countyLevel=scale==='county'||(!legislativeMode&&kind==='mayor'&&scale==='district');
  const boundaryScope=[presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind,scale,county].join('|');
  if(countyLevel&&boundaryScope!==lastBoundaryScope)state.showTownBoundaries=false;
  lastBoundaryScope=boundaryScope;
  if(kind==='council')state.councilViewScope='all';
  if((councilTownView()||legislativeTownView()||kind!=='council'&&!(legislativeMode&&legislativeBallot==='regional'&&legislativeYear<2008))&&metric==='seats')metric='party';el('historyMetric').value=metric;currentResult=loaded?analyze():null;
 }
 function activate({deferInitialRender=false}={}){
  if(!active){savedMapScope=clone(state);lastBoundaryScope='';check2026Availability()}
  active=true;document.body.classList.add('history-mode');
  el('historyControls').hidden=false;el('mapSettings').hidden=true;
  
  el('workspacePrediction').classList.remove('active');el('workspaceFree').classList.remove('active');
  if(!deferInitialRender){switchMode();render();
  if(!snapshotData)snapshot().then(success=>{if(active&&success)render()})}
 }
 function syncAssemblyExportLabels(forceRegular=false){const list=!forceRegular&&assemblyMode(),check=el('exportWinnerTable'),scope=el('exportCandidateScope');if(check?.nextSibling?.nodeType===3)check.nextSibling.textContent=list?'添加名单票表格':'添加候选人表格';if(scope){const label=scope.parentNode.firstChild;if(label?.nodeType===3)label.textContent=list?'名单票表格范围':'候选人范围';scope.options[0].textContent=list?'显示当前范围汇总':'仅显示当选人';scope.options[1].textContent=list?'显示全部地区明细':'显示全部候选人';}}
 function deactivate(){
  el('historyKh94Minority')?.remove();
  villageLayerRequested=false;window.HistoryVillages?.deactivate();
  window.HistoryEarlyWorkspace?.close();
  syncAssemblyExportLabels(true);
  if(el('historyResultDialog').open)el('historyResultDialog').close();routeDetail=null;
  loadingPresidentialId++;active=false;document.body.classList.remove('history-mode');
  if(savedMapScope){state=copyMapAppearance(clone(savedMapScope),state);savedMapScope=null;}currentResult=null;resultTableCache=null;historyReferenceCache=null;districtTableKey='';el('headerExportPredictions').hidden=false;
  el('historyControls').hidden=true;el('historyResultSection').hidden=true;el('mapSettings').hidden=false;
  if(data){syncInputs();render()}
 }
 const townshipCountySummary=()=>!legislativeMode&&!presidentialMode&&kind==='township'&&!county&&scale==='county';
 const regionalCountySummary=()=>legislativeMode&&!county&&scale==='county'&&['regional','all'].includes(legislativeBallot);
 function mayorTownView(){return kind==='mayor'&&scale==='town'}
 function historyOverview(){return active&&!county&&kind!=='mayor'&&!legislativeMode&&!councilTownView()}
 function legislativeNationalView(){return active&&legislativeMode&&!county}
 function nationwideHistoricalSeatColors(){return active&&['party','elected'].includes(metric)&&!oldRegionalCountyVote()&&
  (kind==='council'&&!county&&!councilTownView()||townshipCountySummary()||regionalCountySummary()&&!allLegislative())}
 function countySeatLeader(countyName){
  const counts=currentResult?.countySeats?.get(countyName);
  if(!counts?.size)return{party:null,seats:0,tied:false,counts:null};
  const ranked=[...counts].filter(([,seats])=>seats>0)
   .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh'));
  if(!ranked.length)return{party:null,seats:0,tied:false,counts};
  const tied=ranked.length>1&&ranked[0][1]===ranked[1][1];
  return{party:tied?null:ranked[0][0],seats:ranked[0][1],tied,counts};
 }
 function countySeatFill(countyName){
  const leader=countySeatLeader(countyName);
  return leader.tied?seatTiePatternFill(seatTieLeaderColors(leader.counts,partyColor)):leader.party?partyColor(leader.party):'#edf1e9';
 }
 function legislativeMultiView(){return active&&legislativeMode&&(allLegislative()||legislativeBallot==='regional')&&legislativeYear<2008&&!regionalCountySummary()&&!legislativeTownView()&&metric==='party'}
 function historyCouncilSeats(){return active&&kind==='council'&&!councilTownView()&&!!county&&metric==='party'}
 function voteMetric(){return metric==='share'||metric==='votes'}
 const selectedPartyVoteLabel=()=>legislativeMode&&legislativeBallot==='party'&&candidateScope==='candidate'&&selectedCandidate?selectedCandidate.split('|').at(-1)+' · ':'';
 function metricLabel(){if((assembly1996Mode()||provinceMode())&&regionalCountySummary()&&metric==='party')return '当选席次最多政党';if(metric==='elected')return allLegislative()?'区域席次最多政党／少数民族得票领先政党':'当选席次最多政党';if(legislativeLeaderChoice()&&(metric==='party'||metric==='candidate'))return (scale==='town'?'乡镇市区':'县市')+(metric==='candidate'?'最高票候选人所属政党':'得票领先政党');if(legislativeMode&&legislativeBallot==='party'&&metric==='party')return (scale==='town'?'乡镇市区':'县市')+'得票领先政党';if(councilTownView()&&['party','candidate'].includes(metric))return metric==='party'?'乡镇市区得票领先政党':'乡镇市区最高票候选人所属政党';if(allLegislative()&&!voteMetric())return legislativeBallot==='minority'?'少数民族':'全部类型';return metric==='seats'?selectedParty+'当选席次':metric==='share'?selectedPartyVoteLabel()+'得票率':metric==='votes'?selectedPartyVoteLabel()+'得票数':kind==='council'||townshipCountySummary()||regionalCountySummary()||legislativeMode&&legislativeBallot==='regional'&&legislativeYear<2008&&!regionalLegislativeTownView()?'当选席次':presidentialMode?(scale==='town'?'各乡镇市区最高票候选人':'各县市最高票候选人'):legislativeMode?(legislativeBallot==='party'?(legendAreaLevel()==='town'?'各乡镇市区领先政党':'各县市领先政党'):legislativeBallot==='regional'?'当选结果':(legendAreaLevel()==='town'?'各乡镇市区最高票候选人':'各县市最高票候选人')):mayorTownView()?'各乡镇市区最高票候选人':'当选结果'}
 function seatRange(result){const counts=allCouncil()&&!county?[...result.panelSeats.values()]:county?[...result.regions.values()].map(r=>r.partyCounts):[...result.countySeats.values()];return{min:0,max:Math.max(1,...counts.map(c=>c.get(selectedParty)||0))}}
 function isOfficialWinner(r){
  if(presidentialMode)return r.elected===true;
  if(legislativeTownView()&&r.electorate==='regional'){
   const matches=db.legislative.filter(v=>v.electorate==='regional'&&v.level==='district'&&candidateKey(v)===candidateKey(r));
   return matches.length===1?matches[0].elected===true:r.elected===true;
  }
  if(!mayorTownView())return r.elected===true;
  return db.mayor.some(item=>item.level==='county'&&item.elected===true&&item.county===r.county&&item.name===r.name&&item.party===r.party);
 }
 function appendResultMark(cell,r){
  if(!isOfficialWinner(r)){if(r.judicial_result_pending)cell.textContent=r.elected===false?'原当选无效':'待核';return;}
  const mark=document.createElement('img');
  mark.src='assets/elected-mark.png';mark.alt='当选';mark.width=18;mark.height=18;
  cell.append(mark);
 }

 function incumbentLabel(r){return r.incumbent===true?'现任':(assembly1996Mode()||provinceMode())&&r.incumbent==null?'待核':''}
 function appendIncumbentTag(cell,value){if(value==='现任')cell.append(createHistoryElement('span','incumbent-tag','现任'));else if(value==='待核')cell.textContent='待核';}
 let resultPage=0;
 function candidateKey(r){return presidentialMode?[presidentialOffice,presidentialYear,r.number,r.name].join('|'):legislativeMode?(r.electorate==='party'?[legislativeOffice,legislativeYear,'party',r.party].join('|'):['legislative',legislativeYear,r.electorate,r.county,r.district,r.number,r.name].join('|')):[r.county,r.electorate,r.district,kind==='township'?r.town:'',r.number,r.name].join('|')}
 // Use the same dated village arcs for local district fills, town clips
 // and township overlays. The national base and other years remain immutable.
 const localRefs=new Map();
 function referenceYear(){
  if(presidentialMode)return presidentialOffice==='president'&&presidentialYear===2024?2024:null;
  if(legislativeMode)return legislativeOffice==='legislative'&&legislativeYear===2024?2024:null;
  return !localGeometry&&[2022,2026].includes(localYear)?localYear:null;
 }
 const joinedLayers=new WeakMap();
 function datedArea(rows,isDistrict=false){
  if(!rows||!activeRef||activeRef.year!==2024||referenceYear()!==2024||activeRef.county!==county)return rows;
  const cached=joinedLayers.get(rows);
  if(cached?.ref===activeRef)return cached.features;
  const features=rows.map(f=>{
   if(f.county!==county)return f;
   const layer=isDistrict?activeRef.districts[Number(f.number)]:activeRef.towns[f.sourceId||f.id];
   return layer?{...f,...layer,fillRule:'evenodd'}:f;
  });
  joinedLayers.set(rows,{ref:activeRef,features});return features;
 }
 let activeRef=null,requestedRef='';
 function syncLocalReference(){
  const year=referenceYear(),c=year&&county&&data.counties.find(f=>f.name===county);
  const key=c?year+'-'+c.id:'';
  if(key===requestedRef){if(key&&!activeRef&&localRefs.get(key)?.allTowns){activeRef=localRefs.get(key);historicalFeatures=[]}return}
  requestedRef=key;
  if(!localGeometry&&!legislativeMode&&!presidentialMode)historicalFeatures=[];
  activeRef=null;
  if(!key)return;
  const name=county;
  if(!localRefs.has(key)){
   const pending=fetch('assets/local-boundary-references/'+key+'.json?v=20261221-1').then(async response=>{
    if(!response.ok)throw Error('HTTP '+response.status);
    const ref=await response.json();
    const expected=year===2024?'2023-09-28':year===2022?'2022-11-18':'2026-11-26';
    const towns=data.towns.filter(f=>f.county===name);
    if(ref.year!==year||ref.county!==name||ref.code!==c.id||ref.date!==expected||
       towns.length!==Object.keys(ref.towns).length||!towns.every(t=>ref.towns[t.id])||
       !Object.keys(ref.districts).length||![...Object.values(ref.towns),...Object.values(ref.districts)].every(f=>
         f.d&&f.box?.length===4&&f.referenceDate===expected&&f.boundaryApproximate&&f.memberIds?.length))
      throw Error('县市图层校验失败');
    const members=parts=>Object.values(parts).flatMap(f=>f.memberIds).sort();
    const a=members(ref.towns),b=members(ref.districts);
    if(a.length!==b.length||new Set(a).size!==a.length||a.some((id,i)=>id!==b[i]||!id.startsWith(c.id))||
       !towns.every(t=>ref.towns[t.id].memberIds.every(id=>id.startsWith(t.id))))throw Error('参考图分区成员不一致');
    ref.allTowns=data.towns.map(t=>ref.towns[t.id]?{...t,...ref.towns[t.id]}:t);
    localRefs.set(key,ref);return ref;
   }).catch(()=>{localRefs.delete(key);if(requestedRef===key&&active)toast('未能读取当届参考图，当前为基础轮廓');return null});
   localRefs.set(key,pending);
  }
  const ref=localRefs.get(key);
  if(!ref.then){activeRef=ref;historicalFeatures=[];return}
  ref.then(value=>{
   if(!value||!active||villageLayerRequested||requestedRef!==key||county!==name||referenceYear()!==year||activeRef===value)return;
   activeRef=value;historicalFeatures=[];render();
  });
 }
 async function waitForReference(){
  if(!active||villageLayerRequested||window.HistoryEarlyWorkspace?.active())return;
  if(requestedRef&&!localRefs.has(requestedRef))requestedRef='';
  syncLocalReference();
  const key=requestedRef;
  if(!key)return;
  const ref=await localRefs.get(key);
  if(key!==requestedRef||!active||county!==ref?.county||!ref||activeRef!==ref)
   throw Error('当届参考图尚未就绪或范围已切换，请重新导出');
 }
 function datedLocalTowns(){
  return !legislativeMode&&!presidentialMode&&!localGeometry&&activeRef?.county===county&&activeRef.year===localYear?activeRef.allTowns:null;
 }
 function datedRegionalShape(f){
  if(!county||f.county!==county||HistoryCore.identity(f.electorate)!=='regional')return null;
  return datedLocalTowns()&&activeRef.districts[Number(f.number)]||{boundaryApproximate:true};
 }
 function ensureHistoryGeometry(){
  // Council geometry belongs exclusively to the active local council view.
  // A previous local-election selection may retain unrelated district metadata.
  if(legislativeMode||presidentialMode||kind!=='council'||localGeometry)return;
  if(localYear===2026&&!presidentialMode&&!legislativeMode){
   if(historicalFeatures.length||!data?.council?.length||!data?.councilIndigenous?.length)return;
   const meta=new Map(districtMetadata.map(d=>[[norm(d.county),d.electorate,String(d.number)].join('|'),d]));
   historicalFeatures=[...data.council,...data.councilIndigenous].map(f=>{
    const id=[norm(f.county),HistoryCore.identity(f.electorate),districtNumber(f.number??f.name)].join('|');
    const district=meta.get(id);
    return {...f,...datedRegionalShape(f),historyId:district?.id||'',seats:district?.seats||f.seats||0,townClipVerified:true};
   });return;
  }
  if(historicalFeatures.length||!data?.towns?.length||!districtMetadata.length||!hsinchuGeometry)return;
  historicalFeatures=districtMetadata.map(h=>{
   const split=h.county==='新竹市'&&h.electorate==='regional'?hsinchuGeometry.features.find(f=>f.number===h.number):null;
   const scope=new Set((h.scopeTowns||[]).map(norm));
   const towns=data.towns.filter(t=>norm(t.county)===norm(h.county)&&scope.has(norm(t.name)));
   if(!towns.length)throw Error('2022选区缺少地图范围：'+h.id);
   const box=split?.box||bounds(towns),center=split?.center||[(box[0]+box[2])/2,(box[1]+box[3])/2];
   return{id:'history-'+h.id,historyId:h.id,county:h.county,name:h.name,number:h.number,electorate:h.electorate,scope:h.scope,seats:h.seats,townClipVerified:!!split?.d,d:split?.d||HistoryCore.mergePaths(towns.map(t=>t.d)),box,center,...datedRegionalShape(h)};
  });
 }
 // Retain both the town's identity and original constituency. In a shared
 // town the political fill must be the intersection, never the whole town.
 let fragmentIndex=null;
 function constituencyTownItems(towns,id,isLegislative=false){
  if(!isLegislative&&id==='')return [];
  if(isLegislative&&id!=='regional')return towns;
  if(!isLegislative)ensureHistoryGeometry();
  const source=isLegislative?db.legislative:councilTownRows(),features=isLegislative?datedArea(legislativeGeometry,true):historicalFeatures;
  if(!fragmentIndex||fragmentIndex.snapshot!==snapshotData||fragmentIndex.source!==source||fragmentIndex.features!==features){
   const byTown=new Map(),rawMembership=new Map(),byDistrict=new Map(),meta=new Map();
   const key=(c,i,t)=>[norm(c),HistoryCore.identity(i),norm(t)].join('|');
   const remember=(c,i,t,d)=>{if(!t||!d)return;const k=key(c,i,t),set=rawMembership.get(k)||new Set();set.add(norm(d));rawMembership.set(k,set)};
   for(const row of source){if(row.level!=='town')continue;const k=key(row.county,row.electorate,row.town),set=byTown.get(k)||new Set();set.add(row.district);byTown.set(k,set);remember(row.county,row.electorate,row.town,row.district)}
   for(const row of snapshotData?.rows||[]){if(row.level==='town'&&(isLegislative?row.electorate==='regional':row.type==='council'))remember(row.county,row.electorate,row.town,row.district)}
   for(const d of districtMetadata||[]){if(isLegislative)break;meta.set([norm(d.county),d.electorate,districtNumber(d.name)].join('|'),d);for(const town of d.scopeTowns||[])remember(d.county,d.electorate,town,d.name)}
   for(const d of features){byDistrict.set([norm(d.county),HistoryCore.identity(d.electorate),districtNumber(d.number??d.name)].join('|'),d);for(const town of norm(d.scope).split(/[、，,；;]/)){if(/^[^\s（）()－—–-]+[乡镇市区]$/.test(town))remember(d.county,d.electorate,town,d.name)}}
   fragmentIndex={snapshot:snapshotData,source,features,byTown,rawMembership,byDistrict,meta};
  }
  const {byTown,rawMembership,byDistrict,meta}=fragmentIndex,selected=districtFocus();
  return towns.filter(town=>!townFocus||town.name===townFocus).flatMap(town=>{
   const key=[norm(town.county),id,norm(town.name)].join('|'),known=[...(byTown.get(key)||[])],membership=rawMembership.get(key)||new Set();
   const shared=new Set([...known,...membership].map(d=>String(districtNumber(d)))).size>1;
   const districts=selected?known.filter(d=>selected===id+'|'+d):known;
   if(!districts.length)return selected?[]:[town];
   return districts.map(d=>{
    const dk=[norm(town.county),id,districtNumber(d)].join('|'),shape=byDistrict.get(dk),definition=meta.get(dk);
    const townName=norm(town.name);
    const scope=norm(shape?.scope||definition?.scope||'');
    const explicitPartial=['－','—','–','-','（部分','(部分','部分'].some(s=>scope.includes(townName+s))||id==='regional'&&scope.includes(townName+'之')||Boolean(shape?.townFragments?.[town.name]);
    const partial=shared||explicitPartial;
    // Modern constituency geometry is available for 2020–2024 and unchanged
    // 2008–2016 constituencies. For older reconstructed maps only a verified
    // village fragment (or a verified council split polygon) can be clipped.
    const localFragment=shape?.townFragments?.[town.name];
    const reliable=Boolean(localFragment||shape&&(isLegislative?!shape.historicalBoundaryQuality:shape.townClipVerified));
    const out=HistoryTownGeometry.fragment(town,localFragment||shape,{partial,verified:reliable,approximate:!!localFragment||!!shape?.historicalBoundaryNote||isLegislative&&legislativeYear<2020||!isLegislative&&localYear<2026});
    return {...out,id:partial?town.id+':district:'+id+':'+districtNumber(d):town.id,voteDistrict:d,electorate:id,partialTown:partial,...(out.partialTown&&!out.unresolvedHistorical?{labelAnchor:out.center}: {})};
   });
  }).filter((f,i,all)=>!f.unresolvedHistorical||selected||(!all.some(x=>x.name===f.name&&x.county===f.county&&x.partialTown&&!x.unresolvedHistorical)&&all.findIndex(x=>x.name===f.name&&x.county===f.county&&x.unresolvedHistorical)===i)).map(f=>!selected&&f.unresolvedHistorical&&f.partialTown?{...f,voteDistrict:undefined}:f);
 }
 function historyItems(){
  if(!active)return null;
  if(assembly1996Mode()){
   const inCounty=f=>!county||f.county===county;
   if(regionalCountySummary())return legislativeAreaGeometry.counties;
   if(scale!=='town')return legislativeGeometry.filter(f=>inCounty(f)&&(!legislativeFocus||f.name===legislativeFocus));
   const wanted=districtFocus().split('|').at(-1),inDistrict=id=>!wanted||snapshotData.contests.find(c=>c.contest_id===id)?.district_name===wanted;
   return [...legislativeAreaGeometry.towns,...legislativeAreaGeometry.unresolved].filter(f=>inCounty(f)&&(f.unresolvedHistorical?f.sourceContestIds.some(inDistrict):inDistrict(f.contestId))&&(!townFocus||f.name===townFocus||f.unresolvedHistorical&&f.sourceTowns.includes(townFocus)));
  }
  if(provinceMode())return (scale==='town'?legislativeAreaGeometry.towns:regionalCountySummary()?legislativeAreaGeometry.counties:legislativeGeometry).filter(f=>(!county||f.county===county)&&(scale!=='town'||!townFocus||f.name===townFocus));
  if(presidentialMode&&presidentialGeometry)return(scale==='town'?datedArea(presidentialGeometry.towns):presidentialGeometry.counties).filter(f=>(!county||f.county===county)&&(scale!=='town'||!townFocus||f.name===townFocus));
  if(legislativeMode){
   if(allLegislative())return combinedIdentities().flatMap(id=>{const level=id==='regional'&&regionalCountySummary()?'county':localLegislativeLevel(id),source=level==='town'?(datedArea(legislativeAreaGeometry?.towns)||[]):id==='regional'?(regionalCountySummary()?(legislativeAreaGeometry?.counties||data.counties):datedArea(legislativeGeometry,true)):level==='town'?(datedArea(legislativeAreaGeometry?.towns)||[]):(legislativeAreaGeometry?.counties||data.counties);const filtered=source.filter(f=>(!county||f.county===county)&&(level!=='town'||!townFocus||f.name===townFocus));return (level==='town'&&id==='regional'?constituencyTownItems(filtered,id,true):filtered).map(f=>({...f,id:id+':'+f.id,electorate:id,combinedLevel:level,legislativeTown:level==='town'||id!=='regional',fillRule:f.fillRule||(id==='regional'?'nonzero':'evenodd')}))});
   if(legislativeBallot==='regional'&&!regionalLegislativeTownView()){
    // 1992–2004 nationwide is a county seat-plurality map, not a pile of
    // constituency fills/badges. The county geometry also allows true county
    // interaction and matches the labels shown on the map.
    if(regionalCountySummary())
     return legislativeAreaGeometry?.counties||data.counties;
    return datedArea(legislativeGeometry,true).filter(f=>(!county||f.county===county)&&!(scale==='district'&&legislativeFocus&&HistoryLegislative.districtNumber(f.number??f.name)!==HistoryLegislative.districtNumber(legislativeFocus)));
   }
   const areas=scale==='town'?(datedArea(legislativeAreaGeometry?.towns)||data.towns):(legislativeAreaGeometry?.counties||data.counties);
   const filtered=areas.filter(f=>(!county||f.county===county)&&!(scale==='town'&&legislativeFocus&&!districtFocus()&&f.name!==legislativeFocus));
   return regionalLegislativeTownView()?constituencyTownItems(filtered,'regional',true):filtered;
  }
  if(councilTownView()){
   const towns=(localGeometry?.towns||datedLocalTowns()||data.towns).filter(f=>!county||f.county===county);
   return (districtFocus()?[districtFocus().split('|')[0]]:allCouncil()?combinedIdentities():[electorate]).flatMap(id=>constituencyTownItems(towns,id).map(f=>({...f,id:id+':'+f.id,electorate:id,combinedLevel:'town'})));
  }
  if(townshipCountySummary())return localGeometry?.counties||data.counties;
  if(allCouncil()&&!county){const source=localGeometry?.counties||data.counties;return combinedIdentities().flatMap(id=>source.map(f=>({...f,id:id+':'+f.id,electorate:id,combinedLevel:'county'})))}
  if(localGeometry){
   if(historyOverview()&&kind==='council')return localGeometry.counties;
   if(kind==='council')return historicalFeatures.filter(f=>f.county===county&&(councilAccept(f.electorate))&&(!districtFocus()||districtFocus().split('|')[0]===f.electorate&&districtNumber(districtFocus().split('|')[1])===districtNumber(f.number??f.name)));
   const items=kind==='mayor'&&!mayorTownView()?localGeometry.counties:localGeometry.towns;
   return items.filter(f=>(!county||f.county===county)&&(!localTownFocus()||!townFocus||f.name===townFocus));
  }
  if(historyOverview())return kind==='township'?data.towns:data.counties;
  if(kind==='council'){ensureHistoryGeometry();return historicalFeatures.filter(f=>(!county||f.county===county)&&(councilAccept(f.electorate))&&(!districtFocus()||districtFocus().split('|')[0]===f.electorate&&districtNumber(districtFocus().split('|')[1])===districtNumber(f.number??f.name)))}
  const items=kind==='mayor'&&!mayorTownView()?data.counties:(datedLocalTowns()||data.towns);
  return items.filter(f=>(!county||f.county===county)&&(!localTownFocus()||!townFocus||f.name===townFocus));
 }
 function noElection(f){return active&&!legislativeMode&&!presidentialMode&&kind==='township'&&HistoryCore.townshipNoElection({snapshot:snapshotData,county:f.county||f.name,town:f.name,hasVotes:db.township.some(r=>r.county===(f.county||f.name)&&(townshipCountySummary()||r.town===f.name)),normalize:norm})}
 function councilScopeText(d){
  if(!d)return '';
  const split=localYear===2022&&d.county==='新竹市'&&d.electorate==='regional'?
   hsinchuGeometry?.features?.find(f=>Number(f.number)===Number(d.number)):null;
  return HistoryCore.councilScope(d,districtMetadata,(d.scopeVillages?.length?d.scopeVillages:split?.scopeVillages||[]).map(norm));
 }
 let scopeIndexSnapshot=null,scopeIndex=null;
 // A combined panel chooses its own ballot; the global selector "all" is not a ballot.
 function legislativeDialogBallot(f){
  return allLegislative()?(combinedIdentities().includes(f?.electorate)?f.electorate:''):legislativeBallot;
 }
 function legislativeScopeText(f,ballot=legislativeDialogBallot(f)){
  if(ballot==='party'||!ballot)return '';
  if(ballot==='plains'||ballot==='mountain')return '全部地区的'+(ballot==='plains'?'平地':'山地')+'少数民族选区；县市或乡镇市区仅为本地得票统计范围，并非独立选区。';
  if(ballot!=='regional')return '';
  if(!f||!f.county)return '';
  if(regionalLegislativeTownView())return recordsInView().find(r=>r.county===f.county&&r.town===f.name)?.district||'';
  if(f.name===f.county&&scale==='county')return '本县市汇总，包含本县市各区域民代选区。';
  if(legislativeYear===2020&&f.scopeEvidence?.documentNumber==='1083150480'&&f.scope)return f.scope;
  if(scopeIndexSnapshot!==snapshotData){scopeIndexSnapshot=snapshotData;scopeIndex=HistoryCore.legislativeScopeIndex(snapshotData?.rows,norm)}
  const actual=HistoryCore.legislativeScope(scopeIndex,norm(f.county),f.number||f.name);
  if(actual)return actual+(actual.includes('部分里')?'；具体里别以当届选区公告为准':'');
  if(f.verifiedScopeTowns?.length)return f.verifiedScopeTowns.join('、')+'（依据当届选举公报；乡镇得票明细仍待补齐）';
  // Offshore constituencies can still lack election-year town detail.
  if(f.historicalBoundarySourceTowns?.length&&f.historicalBoundarySourceYear!==legislativeYear){
   const names=f.historicalBoundarySourceTowns.map(n=>legislativeAreaGeometry?.towns.find(t=>t.county===f.county&&HistoryPresidential.baseTown(t.name)===n)?.name||n);
   return '当届乡镇划分尚待核实；'+f.historicalBoundarySourceYear+'年参考范围：'+names.join('、')+'（非当届确认范围）';
  }
  return '当届乡镇市区范围尚待核实';
 }
 function renderDialogScope(f,d){
  let node=el('historyDialogScope');
  if(!node){node=document.createElement('p');node.id='historyDialogScope';node.className='data-help';el('historyDialogMessage').after(node)}
  const ballot=legislativeMode?legislativeDialogBallot(f):'';
  const value=provinceMode()?'法定选区为'+f.county+'；乡镇为分票范围。':assemblyMode()?'本地区名单票统计；不分配当地当选席次。':legislativeTownView()&&ballot==='regional'||councilTownView()?'本地区分票统计；当选依据原选区正式结果。':legislativeMode?legislativeScopeText(f,ballot):kind==='council'?councilScopeText(d):'';
  node.replaceChildren();node.hidden=!value;if(!value)return;
  const label=document.createElement('strong');label.textContent='选区范围：';node.append(label,mainlandTerms(value));
  if(legislativeMode&&legislativeYear===2020&&ballot==='regional'&&f.scopeEvidence?.documentNumber==='1083150480'&&value===f.scope){
   const source=document.createElement('a');source.href=f.scopeEvidence.source+'#page='+(Number.isInteger(f.scopeEvidence.pdfPage)?f.scopeEvidence.pdfPage:7);source.target='_blank';source.rel='noopener';
   source.textContent='2020年当届选区公告';node.append(' · ',source);
  }
  if(d?.scopeSource){
   const link=document.createElement('a');link.href=d.scopeSource;link.target='_blank';link.rel='noopener';
   link.textContent='当届里别资料';node.append(' · ',link);
  }
  if(legislativeMode&&legislativeYear===2024&&ballot==='regional'&&value.includes('部分里')){
   const link=document.createElement('a');link.href='https://2024.cec.gov.tw/data/file/03636e7bc6dc417f8f2293d27b690b25.pdf';link.target='_blank';link.rel='noopener';link.textContent='当届完整里别公告';node.append(' · ',link)
  }
 }
 // Combined overview controls offer county/town summaries only, not a regional district.
 // Do not route a clicked district to an unrelated county or township summary.
 function dialogOverviewLabel(f){
  if(legislativeMode&&allLegislative()){
   const ballot=legislativeDialogBallot(f);
   if(!ballot||ballot==='regional'&&!legislativeTownView()&&f.name!==f.county)return '';
   return '查看'+(f.county===f.name?'本县市':'本乡镇市区')+(legislativeBallot==='minority'?'少数民族票种':'全部票种')+'概况';
  }
  return kind==='council'&&!councilTownView()?'查看本议员选区概况':legislativeMode&&legislativeBallot==='regional'&&!regionalLegislativeTownView()&&f.name!==f.county?'查看本选区概况':
   f.county===f.name?'查看本县市概况':'查看本乡镇市区概况';
 }
 function historicalDistrictFor(f){if(legislativeMode||kind!=='council'||councilTownView())return null;return districtMetadata.find(d=>d.id===f.historyId)||
  (localYear===2026?districtMetadata.find(d=>d.county===norm(f.county)&&d.electorate===HistoryCore.identity(f.electorate)&&String(d.number)===districtNumber(f.number??f.name)):null)}
 function historicalSeatRows(d){
  const cs=db.council.filter(r=>r.level==='district'&&r.county===norm(d.county)&&r.electorate===d.electorate&&districtNumber(r.district)===String(d.number)&&r.elected).map(r=>({...r,id:yearLabel()+'|'+candidateKey(r),history:true}));
  cs.sort((a,b)=>state.palette.findIndex(p=>p.id===predictionParty(a.party).id)-state.palette.findIndex(p=>p.id===predictionParty(b.party).id)||a.party.localeCompare(b.party)||b.votes-a.votes);
  return Array.from({length:d.seats},(_,i)=>cs[i]||null);
 }
 // A partial archive must never enter the full-vote or
 // party-seat aggregation: missing candidates and party endorsements stay unknown.
 function renderPartialCouncilReturns(){
  const note=el('historyBoundaryNote');if(!note)return;
  let details=el('historyPartialCouncilReturns');
  const records=archivedCouncil()?(snapshotData?.partialCouncilReturns||[]):[];
  if(!records.length){if(details)details.hidden=true;return}
  if(!details){details=document.createElement('details');details.id='historyPartialCouncilReturns';details.className='data-help';note.after(details)}
  details.hidden=false;
  if(details.dataset.loaded==='true')return;
  details.dataset.loaded='true';
  const summary=document.createElement('summary');summary.textContent='金门1994年议员选举档案（部分资料）';details.append(summary);
  for(const archive of records){
   const otherCandidates=archive.other_candidates||[];
   const intro=document.createElement('p');
   intro.textContent=archive.election_date+' 投票 · '+archive.candidate_count+' 人参选 · '+archive.elected_count+' 人当选 · 选举人数 '+archive.registered_voters.toLocaleString('zh-CN')+' · 投票人数 '+archive.ballots_cast.toLocaleString('zh-CN')+' · 投票率 '+archive.turnout_pct.toFixed(2)+'%。已核实 '+archive.elected_count+' 名当选人及 '+otherCandidates.length+' 名未当选人；另有 '+(archive.candidate_count-archive.elected_count-otherCandidates.length)+' 名参选人待核。号次、选区有效票和推荐政党仍待补。';
   if(archive.reserved_district){
    const {number,elected_name}=archive.reserved_district;
    intro.append(' 全县预设妇女保障名额'+archive.reserved_seats+'席；县志明确记载第'+number+'选举区的'+normCandidate(elected_name)+'凭妇女保障名额当选。');
   }
   details.append(intro);
   const wrap=document.createElement('div');wrap.className='history-table-wrap';
   const table=document.createElement('table');table.className='history-candidate-table';
   const thead=document.createElement('thead'),hr=document.createElement('tr');
   for(const label of ['选区','号次','候选人','性别','选举时现任','当时党籍','得票数','得票率','当选']){
    const th=document.createElement('th');th.textContent=label;hr.append(th)
   }
   thead.append(hr);table.append(thead);
   const body=document.createElement('tbody');
   function addGroup(label){
    const divider=document.createElement('tr'),heading=document.createElement('th');
    divider.className='history-district-divider';heading.scope='rowgroup';heading.colSpan=9;
    heading.textContent=label;divider.append(heading);body.append(divider);
   }
   function addCandidate({district_number,ballot_number,name,gender,membership,votes,elected}){
    const row=document.createElement('tr');
    if(elected)row.className='history-elected-row';
    const districtLabel=district_number?'第'+district_number+'选举区':'';
    for(const value of [districtLabel,ballot_number??'',normCandidate(name),gender||'','',norm(membership||''),Number.isFinite(votes)?votes.toLocaleString('zh-CN'):'','']){
     const cell=document.createElement('td');cell.textContent=value;row.append(cell);
    }
    const result=document.createElement('td');
    if(elected){const mark=document.createElement('img');mark.src='assets/elected-mark.png';mark.alt='当选';mark.width=18;mark.height=18;result.append(mark)}
    row.append(result);body.append(row);
   }
   for(const district of archive.districts){
    addGroup('1994年 · 第'+district.number+'选举区（'+norm(district.scope)+'） · 应选'+district.seats+'席 · 妇保'+district.reserved_seats+'席');
    for(const [name,gender,votes,membership] of district.winners){
     addCandidate({district_number:district.number,name,gender,votes,membership,elected:true});
    }
    otherCandidates.filter(candidate=>candidate.district_number===district.number).forEach(addCandidate);
   }
   const unplaced=otherCandidates.filter(candidate=>candidate.district_number==null);
   if(unplaced.length){
    addGroup('1994年 · 选区待核');
    unplaced.forEach(addCandidate);
   }
   table.append(body);wrap.append(table);details.append(wrap);
   const sources=document.createElement('p');
   for(const [label,url] of [['当选名单：金门县志',archive.source_url],['应选及妇女保障名额：金门县志',archive.reserved_seats_source],['保障当选情况：金门县议会',archive.reserved_elected_source],['投票统计：金门县统计年报表3-9',archive.statistics_source_url],['当选人得票与党籍：续修金门县志第281页',archive.winner_detail_source_url],['其他参选人：金门日报',archive.other_candidate_sources?.reported_returns],['陈沧江党籍：人物专访',archive.other_candidate_sources?.chen_membership],['翁明志选区：本人回忆',archive.other_candidate_sources?.weng_district],['黄积军得票：金门日报',archive.other_candidate_sources?.huang_returns]]){
    if(!url)continue;
    const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent=label;sources.append(link,'　')
   }details.append(sources);
  }
 }
 function renderLegacyCouncilCountyProfile(){
  const note=el('historyBoundaryNote');if(!note)return;
  let details=el('historyLegacyCouncilCountyProfile');
  const profiles=archivedCouncil()?(snapshotData?.verifiedCouncilCountyProfiles||[]).filter(x=>!county||norm(x.county)===county):[];
  if(!profiles.length){if(details)details.hidden=true;return}
  if(!details){details=document.createElement('details');details.id='historyLegacyCouncilCountyProfile';details.className='data-help';note.after(details)}
  details.hidden=false;details.replaceChildren();
  const summary=document.createElement('summary');summary.textContent='1994年县市议员官方县市级投票统计（选区分项待补）';details.append(summary);
  for(const p of profiles){
   const paragraph=document.createElement('p');
   paragraph.textContent=norm(p.county)+' · '+p.election_date+'：选举人数 '+p.registered_voters.toLocaleString('zh-CN')+'，投票数 '+p.ballots_cast.toLocaleString('zh-CN')+'，有效票 '+p.valid_votes.toLocaleString('zh-CN')+'，无效票 '+p.invalid_votes.toLocaleString('zh-CN')+'；'+p.candidate_count+' 人参选（男'+p.male_candidates+'、女'+p.female_candidates+'），'+p.elected_count+' 人当选（男'+p.male_elected+'、女'+p.female_elected+'）。仅为全县市合计，不用于推算各选区投票人数，也不推定缺失候选人的性别。';
   details.append(paragraph);
   const source=document.createElement('a');source.href=p.source_url;source.target='_blank';source.rel='noopener';source.textContent='查看官方统计年报：'+p.source_locator;details.append(source);
  }
 }
 // Supplemental evidence is view-only: never append it to db, snapshot.rows, seats or map aggregates.
 function partialTownshipScope(scopeCounty='',scopeTown=''){
  if(!scopeCounty&&scopeTown.startsWith('[')){try{const [c,t]=JSON.parse(scopeTown);if(typeof c==='string'&&typeof t==='string')return [c,t]}catch(e){/* retain literal scope */}}
  return [scopeCounty,scopeTown];
 }
 function partialTownshipRecords(scopeCounty='',scopeTown=''){
  if(!partialTownship())return [];
  [scopeCounty,scopeTown]=partialTownshipScope(scopeCounty,scopeTown);
  return (snapshotData.partialTownshipReturns||[]).filter(r=>!scopeCounty||norm(r.county)===scopeCounty).map(record=>{
   if(!scopeTown)return record;
   const selected=Object.fromEntries(['winners','other_candidates','unverified_winners','profiles'].filter(k=>Array.isArray(record[k])).map(k=>[k,record[k].filter(x=>norm(x.town)===scopeTown)]));
   if(!Object.values(selected).some(x=>x.length))return null;
   return {...record,...selected,county_summary:null,county_party_shares:null,profile_candidate_total:null};
  }).filter(Boolean);
 }
 function renderPartialTownshipReturns(scopeCounty=county,scopeTown=townFocus,dialog=false){
  [scopeCounty,scopeTown]=partialTownshipScope(scopeCounty,scopeTown);
  const anchor=el(dialog?'historyDialogMessage':'historySummary');if(!anchor)return;
  const id=dialog?'historyPartialTownshipDialog':'historyPartialTownshipReturns';
  let details=el(id);
  const records=partialTownshipRecords(scopeCounty,scopeTown);
  if(!records.length){if(details)details.hidden=true;return}
  if(!details){details=document.createElement('details');details.id=id;details.className='history-boundary-note';anchor.after(details)}
  details.hidden=false;
  details.open=dialog||!!scopeCounty;
  details.replaceChildren();
  const summary=document.createElement('summary');
  summary.textContent='1994年乡镇市长 · '+[scopeCounty||'全部地区',scopeTown].filter(Boolean).join(' · ')+' · 部分已收录资料（非完整票表）';
  details.append(summary);
  for(const record of records){
   const intro=document.createElement('p');
   if(record.winners?.length||record.other_candidates?.length){
    intro.textContent=norm(record.county)+' · '+record.election_date+' · 部分候选人资料';
    if(record.county_summary){
     const stats=record.county_summary;
     intro.append(' 全县 '+stats.candidate_count+' 人参选、'+stats.elected_count+' 人当选，选举人数 '+stats.registered_voters.toLocaleString('zh-CN')+'，投票人数 '+stats.ballots_cast.toLocaleString('zh-CN')+'，投票率 '+stats.turnout_pct.toFixed(2)+'%。');
    }
    const wrap=document.createElement('div');wrap.className='history-table-wrap';
    const table=document.createElement('table');table.className='history-candidate-table';
    const head=table.createTHead().insertRow();
    for(const label of ['乡镇市','号次','候选人','性别','选举时现任','推荐政党','得票数','当选']){
     const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);
    }
    const body=table.createTBody(),fmt=v=>v==null||v===''?'—':typeof v==='number'?v.toLocaleString('zh-CN'):v;
    for(const [c,status] of [...(record.winners||[]).map(c=>[c,'当选']),...(record.other_candidates||[]).map(c=>[c,c.elected===false?'未当选':'待核'])]){
     const row=body.insertRow();
     for(const [i,value] of [norm(c.town),c.ballot_number,normCandidate(c.name),c.gender,incumbentLabel({incumbent:c.incumbent_at_election}),c.party_recommendation?norm(c.party_recommendation):'—',c.votes,status].entries()){
      const cell=row.insertCell();
      if(i===4){appendIncumbentTag(cell,value);if(c.incumbent_at_election==null)cell.title='现任资料缺失';}
      else{
       cell.textContent=fmt(value);
       if(i===6&&c.votes_method==='derivedSingleCandidate'&&Number.isSafeInteger(c.votes)&&c.votes_source_url){
        const mark=document.createElement('a');mark.href=c.votes_source_url;mark.target='_blank';mark.rel='noopener';mark.textContent='推';mark.title='同额竞选：原表仅一位候选人，个人票数由有效票精确求得，非逐人原印';mark.setAttribute?.('aria-label',mark.title);cell.append(mark);
       }
      }
     }
    }
    wrap.append(table);details.append(intro,wrap);
   }else if(record.unverified_winners?.length){
    intro.textContent=norm(record.county)+' · '+record.election_date+' 投票 · 待核名单线索，尚未确认为当届当选人。';
    const list=document.createElement('ul');
    for(const lead of record.unverified_winners){
     const item=document.createElement('li');
     item.textContent=[norm(lead.town),normCandidate(lead.name),record.status||'待原始资料确认'].filter(Boolean).join(' · ');
     list.append(item);
    }
    details.append(intro,list);
   }else if(record.county_party_shares){
    intro.textContent=norm(record.county)+' · '+record.election_date+' 投票 · 全县乡市长选举政党得票率。逐候选人票数待核。';
    const list=document.createElement('ul');
    for(const [party,share] of record.county_party_shares){
     const item=document.createElement('li');
     item.textContent=norm(party)+' · '+share.toFixed(2)+'%';
     list.append(item);
    }
    details.append(intro,list);
   }
   if(record.profiles?.length){
    const profileIntro=document.createElement('p');
    const countywide=record.summary_scope==='county';
    // Some official county totals store candidate counts separately from the
    // four-stat profile. Join only the same explicit county-total row for
    // display, without altering the archive or assigning county counts to towns.
    const profiles=record.profiles.map(profile=>{
     const summary=record.county_summary;
     const keys=['candidate_count','male_candidates','female_candidates'];
     if(!countywide||record.profiles.length!==1||norm(profile.town)!==norm('全縣合計')||
        !summary||!keys.every(k=>Number.isSafeInteger(summary[k])&&summary[k]>=0)||
        summary.candidate_count!==summary.male_candidates+summary.female_candidates||
        keys.some(k=>profile[k]!=null&&profile[k]!==summary[k]))return profile;
     return {...profile,...Object.fromEntries(keys.filter(k=>profile[k]==null).map(k=>[k,summary[k]]))};
    });
    const hasWinners=profiles.some(profile=>profile.winner_name);
    const hasCandidateCounts=profiles.some(profile=>Number.isFinite(profile.candidate_count));
    const hasCandidateNames=profiles.some(profile=>profile.candidate_names?.length);
    const hasGenderCounts=profiles.some(p=>Number.isInteger(p.male_candidates)&&Number.isInteger(p.female_candidates));
    const hasPreviousWinner=profiles.some(p=>p.previous_election_winner);
    profileIntro.textContent=norm(record.county)+' · '+record.election_date+' 投票 · '+(countywide?'全县投票统计。':'乡镇市投票统计。')+'部分候选人得票待核。';
    if(record.profile_candidate_total)profileIntro.append(' 全县 '+record.profile_candidate_total+' 人参选。');
    const wrap=document.createElement('div');wrap.className='history-table-wrap';
    const table=document.createElement('table');table.className='history-candidate-table';
    const head=table.createTHead().insertRow();
    const labels=[countywide?'统计范围':'乡镇市','选举人数','投票数','有效票','无效票','投票率'];
    if(hasCandidateCounts)labels.push('参选人数');
    if(hasGenderCounts)labels.push('男性候选人','女性候选人');
    if(hasPreviousWinner)labels.push('上届当选人');
    if(hasWinners)labels.push('当选人');
    if(hasCandidateNames)labels.push('候选人名单');
    for(const label of labels){
     const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);
    }
    const body=table.createTBody();
    for(const {town,registered_voters,ballots_cast,valid_votes,invalid_votes,candidate_count,winner_name,candidate_names,male_candidates,female_candidates,previous_election_winner} of profiles){
     const row=body.insertRow();
     const values=[norm(town),registered_voters,ballots_cast,valid_votes,invalid_votes,Number.isSafeInteger(ballots_cast)&&Number.isSafeInteger(registered_voters)&&registered_voters>0?(100*ballots_cast/registered_voters).toFixed(2)+'%':'—'];
     if(hasCandidateCounts)values.push(candidate_count??'');
     if(hasGenderCounts)values.push(male_candidates??'',female_candidates??'');
     if(hasPreviousWinner)values.push(previous_election_winner?normCandidate(previous_election_winner):'');
     if(hasWinners)values.push(winner_name?normCandidate(winner_name):'');
     if(hasCandidateNames)values.push(candidate_names?.map(normCandidate).join('、')||'');
     for(const value of values){
      row.insertCell().textContent=value==null||value===''?'—':typeof value==='number'?value.toLocaleString('zh-CN'):value;
     }
    }
    wrap.append(table);details.append(profileIntro,wrap);
   }
   const citation=document.createElement('p');
   for(const evidence of [record,record.county_summary,record.candidate_roster_source,record.profile_detail_source,...(record.winners||[]),...(record.other_candidates||[])].filter(Boolean)){
    const url=evidence.source_url||evidence.candidate_counts_source_url;
    const locator=evidence.source_locator||evidence.candidate_counts_source_locator;
    if(!url||!locator)continue;
    const source=document.createElement('a');
    source.href=url;source.target='_blank';source.rel='noopener';
    source.textContent=norm(locator)+' ↗';
    citation.append(source,'　');
   }
   details.append(citation);
  }
 }
 // Reuse option DOM nodes when their values and labels are unchanged.
 function syncHistoryOptions(select,options){
  if(select.id==='historyScale'&&!options.some(([,value])=>value==='village'))options=[...options,['村里','village']];
  if(select.options.length===options.length&&options.every(([label,value],i)=>select.options[i].textContent===String(label)&&select.options[i].value===String(value)))return;
  select.replaceChildren(...options.map(([label,value])=>new Option(label,value)));
 }
 function syncTownFocusControl(){
  let box=el('historyTownFocusBox');
  if(!box){box=document.createElement('div');box.id='historyTownFocusBox';const label=document.createElement('label');label.className='label';label.htmlFor='historyTownFocus';label.textContent='乡镇市区';const select=document.createElement('select');select.id='historyTownFocus';box.append(label,select);el('historyFocusBox').after(box);select.onchange=()=>{
   if(!county&&select.value){[county,townFocus]=JSON.parse(select.value);el('historyCounty').value=county}
   else townFocus=select.value;
   resultPage=0;switchMode();render()
  };}
  box.hidden=villageLayerRequested||!hasTownFocusControl();
  if(box.hidden){townFocus='';el('historyTownFocus').value='';return}
  const source=councilTownView()?councilTownRows():legislativeMode?db.legislative:db[kind];
  const choices=new Map(),order=new Map([...el('historyCounty').options].map((o,i)=>[o.value,i]));
  for(const r of source||[]){
   if(r.level!=='town'||!r.town||!order.has(r.county)||county&&r.county!==county||!matchesDistrictFocus(r))continue;
   if(councilTownView()?!councilAccept(r.electorate):legislativeMode&&!(allLegislative()?combinedIdentities().includes(r.electorate):r.electorate==='regional'))continue;
   const name=governorMode()&&r.county==='台南市'&&['中区','西区'].includes(r.town)?'中区、西区（合并）':r.town;
   const value=county?name:JSON.stringify([r.county,name]);
   choices.set(value,[county?name:r.county+' · '+name,value,order.get(r.county)]);
  }
  if(partialTownship())for(const shape of localGeometry?.towns||[]){
   if(!order.has(shape.county)||county&&shape.county!==county||!partialTownshipRecords(shape.county,shape.name).length)continue;
   const value=county?shape.name:JSON.stringify([shape.county,shape.name]);
   choices.set(value,[county?shape.name:shape.county+' · '+shape.name,value,order.get(shape.county)]);
  }
  if(!choices.has(townFocus))townFocus='';
  box.hidden=!choices.size;
  const options=[...choices.values()].sort((a,b)=>a[2]-b[2]||a[0].localeCompare(b[0],'zh',{numeric:true}));
  syncHistoryOptions(el('historyTownFocus'),[['所有乡镇市区',''],...options]);el('historyTownFocus').value=townFocus;
 }
 function syncHistoryControls(){
  if(active&&el('historyNature')?.value==='regular'&&provinceMode()&&county==='高雄县'&&provinceOriginal1994)HistoryProvincialCouncil.mountKaohsiung1994LocalReporting(el('historyResultSection'),provinceOriginal1994,norm);else el('historyKh94Minority')?.remove();
  syncAssemblyExportLabels();
  if(el('historyWorkspaceTitle'))el('historyWorkspaceTitle').textContent='结果与统计';
  if(el('historyBoundaryNote')){
  el('historyBoundaryNote').hidden=!presidentialMode&&!legislativeMode&&localYear===2022&&!councilTownView();
  if(provinceMode())el('historyBoundaryNote').textContent='1994年区域省议员21个法定县市选区、75席；336个原始乡镇统计映射335个轮廓（台南市中、西区合并）。台北县选委会原表支持现有县级票数；与政大汇总仍差180票，不分摊差额。少数民族3区4席另列，不分配地方席次。边界为近似。';
  else if(assembly1996Mode())el('historyBoundaryNote').textContent='56个区域法定选区、228席；369份乡镇原始统计。历史边界采用现行轮廓近似；原台南市中区、西区分属不同选区，合并轮廓不着色，原票表分别保留。少数民族6席、旧制名单100席另列。政大直接原表及名单最终公告待核。';
  else if(assemblyMode())el('historyBoundaryNote').textContent='按2005年25县市、368乡镇市区原始统计显示；轮廓采用对应现行底图近似。当地领先不等于当选，300席只在全部地区分配。';
  else if(governorMode())el('historyBoundaryNote').textContent='按1994年台湾省21个县市、336个乡镇市区的原始统计显示；地图对应335个现行轮廓，原台南市中区、西区合并显示。颜色表示当地最高票候选人所属政党，不代表当地当选；全省仅有1个省长法定席次。历史边界为近似。';
  else if(legislativeMode)el('historyBoundaryNote').textContent=legislativePartyTownView()?'政党票票数均为当届乡镇市区的实际统计值，完整对账至县市与全区；2008及2012年的行政区名称遵循当届，轮廓采用对应现行乡镇市区图形，并不保证还原每一处历史边界。':legislativeYear===1992?(legislativeBallot==='regional'?'1992年区域选区主要按政大当届乡镇归属显示，轮廓采用现行底图近似。金门选区范围依据当届选举公报，马祖乡镇归属依据当年报纸，图形仍为近似边界。':'1992年少数民族民代地方票数来自政大逐乡镇档案。行政区名称沿用资料库，部分名称为后来升格后的用法。'):legislativeYear<2008?'1995—2004年区域选区按当届选区归属重建，使用现行乡镇市区轮廓近似绘制；县市内部分界或旧村里界线可能不精确，点选选区可查看具体说明。':legislativeYear>=2008&&legislativeYear<2020?
   '2008—2016年立法机构区域选区依当届归属显示；2020年调整的台中、台南、高雄、新竹县、屏东按当届乡镇市区选区资料重建。村里内部划分缺少可核历史界线时仅近似展示。':
   '历史选区按当届县市、乡镇市区归属重建；底图几何使用现行行政区近似，无法精确还原的旧里界不作推算。';
  else if(localYear===2026){
   const note=el('historyBoundaryNote'),coverage=HistoryCore.official2026WinnerNoticeSummary(snapshotData,kind,county);
   note.textContent='';
   if(coverage){
    note.append(coverage.count===coverage.total?'本范围当选人及其得票已与正式公告核对。':'当选人及其得票已与正式公告核对 '+coverage.count+'/'+coverage.total+' 个选区。');
    const articles=new Set(coverage.notices.map(n=>n.articleUrl));
    if(!county&&articles.size===1){
     const a=document.createElement('a');a.href=coverage.notices[0].articleUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='中选会公告';note.append(' ',a);
    }else if(!county&&coverage.notices.length>4)note.append(' 选择县市可查看各地公告。');
    else for(const n of coverage.notices){
     const a=document.createElement('a');a.href=n.articleUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent=n.county+'公告';note.append(' ',a);
    }
   }
   note.hidden=!coverage;
  }
  else if(!presidentialMode&&localGeometry){
   const cycle=snapshotData?.cycleYears&&yearLabel().includes('/')?'按选举批次合并显示，各地实际投票日期见选区结果。':'按实际投票年显示。';
   const scope=partialTownship()?snapshotData.elections.find(e=>e.office==='township'):null;
   const coverage=archivedCouncil()?' 1994年1月的县市议员资料采用地方选务档案转录，经选区有效票和当选席次对账。金门县可查已核实的部分候选人资料，合计采用已收录的完整结果。':
    scope?' 已收录'+scope.counties.join('、')+'共'+snapshotData.contests.filter(c=>c.election_id===scope.election_id).length+'个选区的候选人结果。部分选区的政党或投票统计仍缺资料。':'';
   el('historyBoundaryNote').textContent=cycle+coverage+' 历史边界采用可对应的现行轮廓，缺少可靠边界的选区仍可查看候选人结果。'+
    (localYear===2018&&kind==='mayor'&&(!county||county==='台北市')?' 台北市全市及12区均采用法院重计后的得票及投票统计。':'');
  }
  else if(presidentialMode)el('historyBoundaryNote').textContent='县市和乡镇市区按当届归属显示，边界采用现行底图近似；'+
   '颜色表示各地区最高票候选人所属政党；无党籍及连署统一为黑色，候选人仍分别列示。';
  if(presidentialMode&&presidentialOffice==='president'&&snapshotData?.year===2004&&snapshotData.judicialRecount){const note=el('historyBoundaryNote'),a=document.createElement('a');note.textContent='2004年司法验票最终全部地区得票：陈水扁／吕秀莲6,461,177票、连战／宋楚瑜6,435,614票（相差25,563票），当选不变。县市、乡镇及村里地图和明细保留3月20日中选会初次开票结果；下级司法重验原表尚未取得，不下分全部地区差额。';a.href=snapshotData.judicialRecount.source;a.target='_blank';a.rel='noopener noreferrer';a.textContent='法院原始新闻稿';note.append(' ',a);}
 }
  renderPartialCouncilReturns();
  renderLegacyCouncilCountyProfile();
  el('historyCounty').value=county;el('historyScaleBox').hidden=false;
  if(legislativeMode){
   const ballot=el('historyElectorate');syncHistoryOptions(ballot,mapBallots(legislativeYear).map(item=>[item.label,item.value]));ballot.value=legislativeBallot;
   const levels=ballotLevels(legislativeYear,legislativeBallot),scaleSelect=el('historyScale');syncHistoryOptions(scaleSelect,levels.map(([value,label])=>[label,value]));if(!levels.some(([value])=>value===scale))scale=levels[0][0];scaleSelect.value=scale;scaleSelect.disabled=levels.length===1;
   const focusBox=el('historyFocusBox'),focusSelect=el('historyFocus'),focusLabel=el('historyFocusLabel');
   if(focusBox&&focusSelect){
    const eligible=!allLegislative()&&!!county&&['district','town'].includes(scale);
    focusBox.hidden=!eligible;
    const candidates=scale==='district'?legislativeGeometry.filter(f=>f.county===county)
     :legislativeAreaGeometry?.towns.filter(f=>f.county===county)||[];
    const seen=new Set(),options=[];
    for(const f of candidates){const name=f.name;if(seen.has(name))continue;seen.add(name);options.push(name)}
    options.sort((a,b)=>scale==='district'?HistoryLegislative.districtNumber(a)-HistoryLegislative.districtNumber(b):a.localeCompare(b,'zh',{numeric:true}));
    const districts=regionalLegislativeTownView()?[...new Set(db.legislative.filter(r=>r.county===county&&r.level==='district'&&r.electorate==='regional').map(r=>r.district))].sort((a,b)=>HistoryLegislative.districtNumber(a)-HistoryLegislative.districtNumber(b)):[];
    const districtOptions=districts.map(d=>[d+' · 分乡镇得票','district:regional|'+d]);
    if(regionalLegislativeTownView()){
     if(legislativeFocus&&!districtFocus()){townFocus=legislativeFocus;legislativeFocus='';}
     if(legislativeFocus&&!districtOptions.some(x=>x[1]===legislativeFocus)){legislativeFocus='';townFocus='';}
     focusLabel.textContent='选区范围';syncHistoryOptions(focusSelect,[['全部选区（分开统计）',''],...districtOptions.map(([label,value])=>[label.replace(' · 分乡镇得票',''),value])]);
    }else{if(!options.includes(legislativeFocus))legislativeFocus='';focusLabel.textContent=scale==='district'?'选举区':'乡镇市区';syncHistoryOptions(focusSelect,[[scale==='district'?'全部选举区':'所有乡镇市区',''],...options.map(name=>[name,name])]);}
    focusSelect.value=legislativeFocus;
   }
   if(el('historyLegislativeMapHint')){el('historyLegislativeMapHint').hidden=false;el('historyLegislativeMapHint').textContent=
    legislativePartyTownView()?(county?'各乡镇市区以当届实际政党票分别上色；可切换领先政党或指定政党的得票数、得票率，点击乡镇查看各党完整结果。':'各乡镇市区直接按当地真实政党票上色，点击任一乡镇即可查看当地各党得票。2008年按当年行政区统计，不按现行县市比例推算。'):
    regionalLegislativeTownView()?'按原选区分别统计乡镇市区得票；跨选区乡镇按已核实的选区边界裁切，缺少当届里界时不填色。':legislativeBallot==='regional'?(!county?(scale==='district'?(legislativeYear<2008?'全部地区的选举区地图按当届选区范围显示逐席当选党徽，点击选区可查看详细结果。':'全部地区的单席选举区按各区当选政党分别填色，点击选区查看详细结果。'):(legislativeYear<2008?'全台按各县市区域民代当选席次最多的政党填色；并列最多使用多党斜纹。点击县市进入后，各多席选区逐席显示党徽。':'全台单席选区按当选政党填色，点击选区进入县市查看完整结果。')):scale==='county'?(legislativeYear<2008?'县市图在各多席选区显示当选党徽，点击选区可查看候选人、得票率与当选结果。':'县市图显示当届选区和选区号；点击选区查看完整候选人、得票率与当选结果。'):'选举区图聚焦本区候选人及法定当选席次。'):
    !county?'':scale==='county'?'县市得票分布；选择乡镇市区层级可继续下钻。':'点击乡镇市区查看得票分布。';el('historyLegislativeMapHint').hidden=allLegislative()||!el('historyLegislativeMapHint').textContent;}

  }else{if(el('historyFocusBox'))el('historyFocusBox').hidden=true;if(el('historyLegislativeMapHint'))el('historyLegislativeMapHint').hidden=true;
   if(kind==='council'&&county){
    const opts=[['全部选区（分别统计）',''],...[...new Map(db.council.filter(r=>r.county===county&&r.level==='district'&&councilAccept(r.electorate)).map(r=>[r.electorate+'|'+r.district,r])).values()].sort((a,b)=>Number(districtNumber(a.district))-Number(districtNumber(b.district))).map(r=>[r.district+' · '+electorateName(r.electorate),'district:'+r.electorate+'|'+r.district])];
    if(!opts.some(x=>x[1]===legislativeFocus)){legislativeFocus='';townFocus='';}
    if(el('historyLegislativeMapHint')){el('historyLegislativeMapHint').hidden=false;el('historyLegislativeMapHint').textContent='同一乡镇市区分属多个选区时分别统计，按已核实的选区边界裁切；缺少当届里界时不填色。'}
    el('historyFocusBox').hidden=false;el('historyFocusLabel').textContent='选区范围';syncHistoryOptions(el('historyFocus'),opts);el('historyFocus').value=legislativeFocus;
   }
   const scaleOptions=kind==='council'?(county?[['district','选举区'],['town','乡镇市区']]:[['county','县市'],['town','乡镇市区']]):kind==='township'?(county?[['town','乡镇市区']]:[['county','县市'],['town','乡镇市区']]):[['district','县市'],['town','乡镇市区']];
   if(!scaleOptions.some(([value])=>value===scale))scale=scaleOptions[0][0];
   syncHistoryOptions(el('historyScale'),scaleOptions.map(([value,label])=>[label,value]));
   el('historyScale').value=scale;el('historyScale').disabled=scaleOptions.length===1;
   if(kind==='council'){
   const options=[['all','全部类型'],['regional','区域议员'],['minority','少数民族']];
   const available=options;electorate=mainBallot(electorate);
   if(!available.some(([id])=>id===electorate))electorate='all';
   syncHistoryOptions(el('historyElectorate'),available.map(([id,label])=>[label,id]));
  }}
  if(el('historyElectorateBox'))el('historyElectorateBox').hidden=provinceMode()||assemblyOffice()||kind!=='council'&&!legislativeMode;if(el('historyElectorate'))el('historyElectorate').value=electorate;
  if(el('historyLegislativeNote')){el('historyLegislativeNote').hidden=legislativeMode?(legislativeBallot==='all'&&legislativeYear>=2008&&!legislativeTownView()):!(kind==='council'&&db.council.some(r=>r.electorate==='indigenous'));el('historyLegislativeNote').textContent=!legislativeMode?'少数民族议员按当届制度显示；早期未分别设置平地、山地少数民族议员席次的选区显示为“少数民族（合设）”，不推定其分类。':legislativeBallot==='minority'?'平地、山地少数民族分别显示；地方得票不等同于正式当选席次。':allLegislative()?(legislativeYear<2008?'旧制不分区及侨选没有独立政党票：各党推荐候选人得票汇总用于分配名单席次。地图仅显示区域、平地少数民族和山地少数民族三类实际选票；总席次仍含名单席次。':(legislativeTownView()?'各图按实际票种统计；得票领先政党为同党候选人得票合计，当地领先不代表当选。':'区域显示选区当选结果，其余三图显示各地区最高票政党或候选人。')):HistoryLegislative.note(legislativeYear,legislativeBallot)||(legislativeYear>=2008&&legislativeBallot==='party'?'可按县市及全台368个乡镇市区查看原始政党票得票。得票数字精准对应当届行政区；历史地图边界采用可匹配的现有轮廓。':'2008年起不分区采用独立政党票；区域选举为单一选区一席。')}
  if(assembly1996Mode()&&el('historyLegislativeNote'))el('historyLegislativeNote').hidden=true;
  if(assembly1996Mode()&&el('historyLegislativeMapHint')){el('historyLegislativeMapHint').hidden=false;el('historyLegislativeMapHint').textContent=scale==='town'?'乡镇得票不分配席次；当选依据法定选区。':county?'每个党徽代表1席；点击选区查看当选人与得票。':'按各县市区域代表席次最多的政党填色，并列以多党斜纹表示；点击县市查看各选区逐席党徽。';}
  if(provinceMode()&&el('historyLegislativeNote'))el('historyLegislativeNote').hidden=true;
  if(provinceMode()&&el('historyLegislativeMapHint')){el('historyLegislativeMapHint').hidden=false;el('historyLegislativeMapHint').textContent=scale==='town'?'当地领先不等于当选；当选依据县市法定选区。':county?'每个党徽代表1席；点击查看当选人与得票。':'按各县市区域省议员席次最多政党填色；并列以多党斜纹表示，点击县市查看当选党徽。';}
  if(assemblyMode()&&el('historyLegislativeNote')){el('historyLegislativeNote').hidden=true;el('historyLegislativeNote').textContent='名单票独立统计；300席仅全域分配。';}
  if(assemblyMode()&&el('historyLegislativeMapHint')){el('historyLegislativeMapHint').hidden=false;el('historyLegislativeMapHint').textContent='按当地名单票着色，点击县市或乡镇查看12组名单的实际得票。';}
  const legislativeBadges=legislativeMode&&legislativeBallot==='regional'&&legislativeYear<2008&&!legislativeTownView();
  const metrics=[['party',councilTownView()?'得票领先政党':legislativeTownView()?'各乡镇市区最高票候选人／领先政党':legislativeMode&&legislativeBallot==='minority'?(legendAreaLevel()==='town'?'各乡镇市区最高票候选人所属政党':'各县市最高票候选人所属政党'):allLegislative()?'各类型选举结果':kind==='council'||legislativeBadges||townshipCountySummary()||regionalCountySummary()?'当选席次':presidentialMode?(scale==='town'?'各乡镇市区最高票候选人所属政党':'各县市最高票候选人所属政党'):legislativeMode?(legislativeBallot==='party'?(legendAreaLevel()==='town'?'各乡镇市区领先政党':'各县市领先政党'):legislativeBallot==='regional'?'当选结果':(legendAreaLevel()==='town'?'各乡镇市区最高票候选人所属政党':'各县市最高票候选人所属政党')):mayorTownView()?'各乡镇市区最高票候选人':'当选结果']];
  if(councilTownView())metrics.push(['candidate','最高票候选人所属政党']);
  if(assemblyMode())metrics[0]=['party',scale==='town'?'各乡镇市区领先名单':'各县市领先名单'];
  if((assembly1996Mode()||provinceMode())&&regionalCountySummary())metrics[0]=['party','当选席次最多政党'];
  if(legislativeLeaderChoice()){metrics[0]=['party','得票领先政党'];metrics.push(['candidate','最高票候选人所属政党']);if(legislativeYear<2008&&regionalCountySummary())metrics.push(['elected',allLegislative()?'区域席次最多／少数民族得票领先':'当选席次最多政党']);}
  if(kind==='council'&&!councilTownView()||legislativeBadges)metrics.push(['seats','指定政党席次']);
  if(!townshipCountySummary()&&!regionalCountySummary()&&(!allLegislative()||legislativeTownView()||legislativeMode&&legislativeBallot==='minority')&&(kind!=='council'||county||councilTownView()||legislativeMode))metrics.push(['share','得票率'],['votes','得票数']);
  if(!metrics.some(([id])=>id===metric))metric='party';
  el('historyTownVoteNote')?.remove();
  if(councilTownView()||legislativeTownView()){const note=document.createElement('span');note.id='historyTownVoteNote';note.textContent=' 乡镇市区得票按同一票种的已核实有效票计算；'+(councilTownView()?(metric==='candidate'?'按最高票候选人所属政党填色。':'按政党汇总所有候选人得票。'):'')+'当地领先不等于当选。缺少完整分票的地区不着色。'+(snapshotData?.councilTownError?' 分票资料载入失败，请重新选择年份重试。':'');el('historyBoundaryNote').append(note)}
  const parties=[...new Set((legislativeMode?db.legislative.filter(r=>legislativeBallot==='party'||r.elected):db.council.filter(r=>r.elected)).map(r=>r.party))].sort();
  if(!parties.includes(selectedParty))selectedParty=parties[0]||'';
  el('historyPartyBox').hidden=metric!=='seats';
  syncHistoryOptions(el('historyParty'),parties.map(p=>[p,p]));el('historyParty').value=selectedParty;
  const select=el('historyMetric');syncHistoryOptions(select,metrics.map(([v,l])=>[l,v]));select.value=metric;
  select.disabled=metrics.length===1;
  select.title=select.disabled?'当前范围只有这一种地图显示内容':'';
   el('historyCandidateScopeBox').hidden=!voteMetric();el('historyCandidateScope').value=candidateScope;
  const isPartyVote=councilTownView()||legislativeMode&&legislativeBallot==='party';
  syncHistoryOptions(el('historyCandidateScope'),[[isPartyVote?'得票领先政党':'最高票候选人','top'],...(legislativeLeaderChoice()?[['得票领先政党','party']]:[]),[isPartyVote?'指定政党':'指定候选人','candidate']]);if(!legislativeLeaderChoice()&&candidateScope==='party')candidateScope='top';
  el('historyCandidateScope').value=candidateScope;
  const candidateLabel=document.querySelector('label[for="historyCandidate"]');if(candidateLabel)candidateLabel.textContent=isPartyVote?'政党':'候选人';
  el('historyCandidateBox').hidden=!voteMetric()||candidateScope!=='candidate';
  if(!voteMetric()||candidateScope!=='candidate')return;
  const choices=new Map();for(const r of recordsInView())choices.set(councilTownView()?r.party:candidateKey(r),r);
  if(!choices.has(selectedCandidate))selectedCandidate=choices.keys().next().value||'';
  syncHistoryOptions(el('historyCandidate'),[...choices].map(([id,r])=>[isPartyVote?r.party:(presidentialMode?'':r.county+' · ')+displayedCandidateName(r)+' · '+r.party,id]));el('historyCandidate').value=selectedCandidate;
 }
 // Shared presentation for district and geographic candidate results.
 function appendDialogCandidateRow(body,{number,name,gender,incumbent,party,votes,share,officialWinner,markWinner=officialWinner,unknownWinner=false,invalidatedWinner=false},partyBallotDialog=false){
  const tr=document.createElement('tr');
  if(officialWinner)tr.className='history-elected-row';
  const incumbentText=incumbentLabel({incumbent}),shareText=Number.isFinite(share)?share.toFixed(2)+'%':'—';
  const hiddenColumns=partyBallotDialog?new Set([0,2,3,4,7,8]):new Set();
  const values=[number||'—',partyBallotDialog?party:name,gender||'—',incumbentText,party,Number.isFinite(votes)?votes.toLocaleString('zh-CN'):'—',shareText,''];
  for(const [i,value] of values.entries()){
   if(hiddenColumns.has(i))continue;
   const td=document.createElement('td');
   if(i===3&&incumbent==null)td.title='现任资料缺失';
   const logo=i===4||partyBallotDialog&&i===1?logoFor(predictionParty(party)):'';
   if(logo){const img=document.createElement('img');img.src=logo;img.alt='';const cell=document.createElement('span');cell.className='history-party-cell';cell.append(img,value);td.append(cell)}
   if(i===7){if(markWinner){const mark=document.createElement('img');mark.src='assets/elected-mark.png';mark.alt='当选';mark.width=18;mark.height=18;td.append(mark)}else if(invalidatedWinner)td.textContent='原当选无效';else if(unknownWinner)td.textContent='待核'}
   else if(i===3)appendIncumbentTag(td,value);
   else if(!logo)td.append(value);
   tr.append(td);
  }
  if(!partyBallotDialog)appendMobileCandidateDetails(tr,[['号次',number],['性别',gender],['选举时现任',incumbentText],['得票率',shareText]]);
  body.append(tr);
  return tr;
 }
 function renderTownCandidateTable(rows,town,parentTable){
  const total=rows.reduce((n,r)=>n+r.votes,0);
  const wrap=document.createElement('div'),table=document.createElement('table');
  wrap.className=parentTable.parentElement.className;wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',town+'候选人得票表');
  table.className=parentTable.className;table.append(parentTable.tHead.cloneNode(true));
  const body=table.createTBody();
  const ballot=r=>{const n=Number(r.ballot_number);return Number.isSafeInteger(n)&&n>0?n:Infinity};
  for(const r of [...rows].sort((a,b)=>b.votes-a.votes||ballot(a)-ballot(b)||String(a.name).localeCompare(String(b.name),'zh-CN'))){
   appendDialogCandidateRow(body,{number:r.ballot_number,name:normCandidate(r.name),gender:norm(r.gender),incumbent:r.incumbent,party:normalizeParty(r.party),votes:r.votes,share:total>0?r.votes/total*100:null,officialWinner:r.elected===true});
  }
  wrap.append(table);return wrap;
 }

 // Shared geographic district detail: never allocate missing votes from totals.
 function reconcileDistrictTownRows(parent,groups){
 const key=r=>JSON.stringify([String(r.number??r.ballot_number??''),r.name,r.party]);
 const safe=v=>Number.isSafeInteger(v)&&v>=0;
 const roster=new Map(parent.map(r=>[key(r),r]));
 if(!parent.length||roster.size!==parent.length||parent.some(r=>!safe(r.votes)))return {groups:[],complete:false};
 const totals=new Map(),seen=new Set(),verified=[];
 for(const g of groups){
  if(!g.town||seen.has(g.town)||!Array.isArray(g.rows)||g.rows.length!==roster.size)continue;
  const ids=new Set(g.rows.map(key)),valid=g.rows.reduce((n,r)=>n+r.votes,0);
  if(ids.size!==roster.size||g.rows.some(r=>!safe(r.votes)||!roster.has(key(r))||r.votes>roster.get(key(r)).votes)||Number.isSafeInteger(g.profile?.valid_votes)&&g.profile.valid_votes!==valid)continue;
  seen.add(g.town);verified.push({...g,rows:g.rows.map(r=>({...roster.get(key(r)),votes:r.votes,ballot_number:r.number??r.ballot_number,elected:roster.get(key(r)).elected===true||roster.get(key(r)).officialWinner===true}))});
  for(const r of g.rows)totals.set(key(r),(totals.get(key(r))||0)+r.votes);
 }
 if([...totals].some(([k,v])=>v>roster.get(k).votes))return {groups:[],complete:false};
 return {groups:verified,complete:verified.length>0&&verified.length===groups.length&&[...roster].every(([k,r])=>totals.get(k)===r.votes)};
}
 function renderGeographicTownDetail(parent,groups,{allowPartial=false}={}){
  document.getElementById('historyCouncilTownDetail')?.remove();
  const details=document.createElement('details'),summary=document.createElement('summary'),content=document.createElement('div');
  details.id='historyCouncilTownDetail';summary.textContent='分乡镇市区候选人得票';content.className='data-help';
  details.append(summary,content);el('historyDialogRows').closest('table').parentElement.after(details);
  details.addEventListener('toggle',()=>{
   if(!details.open||content.dataset.loaded)return;
   content.dataset.loaded='true';
   const result=reconcileDistrictTownRows(parent,groups),shown=result.complete||allowPartial?result.groups:[];
   if(!shown.length){content.textContent='本选区尚无可核实的完整乡镇市区拆分得票。缺档不等于零票。';return}
   const note=document.createElement('p');
   note.textContent=(result.complete?'乡镇明细已与各候选人的选区总票核对。':'仅显示已收录且通过当地票表校验的乡镇；其余乡镇或选区总票仍待核实。')+' 各乡镇市区按当地得票数从高到低排序，得票率以当地本选区有效票为分母；当选标记依据整个选区的选举结果，不代表当地得票排名。';
   content.append(note);
   const fmt=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-CN'):'—';
   const link=(node,url,label)=>{if(typeof url==='string'&&/^https:\/\//.test(url)){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=' '+label;node.append(a)}};
   for(const g of [...shown].sort((a,b)=>a.town.localeCompare(b.town,'zh-CN'))){
    const total=g.rows.reduce((n,r)=>n+r.votes,0),label=document.createElement('p');label.textContent=g.town+' · 有效票 '+fmt(total);link(label,g.source,'数据来源');content.append(label);
    const p=g.profile;
    if(p){const stats=document.createElement('p');stats.textContent='选举人数 '+fmt(p.registered_voters)+' · 投票人数 '+fmt(p.ballots_cast)+' · 无效票 '+fmt(p.invalid_votes)+' · 投票率 '+(p.registered_voters>0&&Number.isSafeInteger(p.ballots_cast)?(100*p.ballots_cast/p.registered_voters).toFixed(2)+'%':'—');link(stats,p.source_url,'统计来源');content.append(stats)}
    content.append(renderTownCandidateTable(g.rows,g.town,el('historyDialogRows').closest('table')));
   }
  });
 }
 function renderLegislativeDistrictTownDetail(parent,contest=null){
  if(!snapshotData||!legislativeMode||assemblyMode()||!parent.length||parent.some(r=>r.electorate!=='regional'))return;
  const first=parent[0];
  if(parent.some(r=>r.county!==first.county||r.district!==first.district))return;
  const sourceRows=(provinceMode()||assembly1996Mode()?snapshotData.rows:snapshotData.legislativeTownRows)||[];
  const groups=new Map(),id=contest?.contest_id;
  for(const r of sourceRows){
   if(r.level!=='town'||r.electorate!=='regional'||norm(r.county)!==first.county||norm(r.district)!==first.district||id&&r.contest_id&&r.contest_id!==id||!r.town)continue;
   const town=norm(r.town);
   if(!groups.has(town))groups.set(town,{town,rows:[],source:r.source_url||contest?.source_url});
   groups.get(town).rows.push({number:String(r.number||''),name:normCandidate(r.name),party:normalizeParty(r.party),votes:r.votes});
  }
  for(const g of groups.values()){
   const p=snapshotData.townProfiles?.find(p=>norm(p.county)===first.county&&norm(p.town)===g.town&&(p.district?norm(p.district)===first.district:!id||p.contest_id===id));
   if(p)g.profile=p;
   else if(!provinceMode()&&!assembly1996Mode()){
    const split=new Set(sourceRows.filter(r=>r.level==='town'&&r.electorate==='regional'&&norm(r.county)===first.county&&norm(r.town)===g.town).map(r=>norm(r.district))).size>1;
    if(!split){
     const total=g.rows.reduce((n,r)=>n+r.votes,0),lp=snapshotData.geographicProfiles?.regional?.town?.[first.county]?.[g.town];
     const t=window.HistoryLegislativeTurnout?.enrich({validVotes:total},{year:legislativeYear,electorate:'regional',scope:'town',county:first.county,area:g.town});
     if(Array.isArray(lp)&&lp[2]===total)g.profile={registered_voters:lp[0],ballots_cast:lp[1],valid_votes:lp[2],invalid_votes:lp[3]};
     else if(t?.validVotes===total)g.profile={registered_voters:t.registeredVoters,ballots_cast:t.ballotsCast,valid_votes:t.validVotes,invalid_votes:t.invalidVotes};
    }
   }
  }
  renderGeographicTownDetail(parent,[...groups.values()]);
 }
 function renderCouncilTownDetail(contest){
  document.getElementById('historyCouncilTownDetail')?.remove();
  if(legislativeMode||presidentialMode||kind!=='council'||councilTownView()||!contest||!snapshotData)return;
  const year=Number(contest.election_date?.slice(0,4)||snapshotData.elections.find(e=>e.election_id===contest.election_id)?.year||snapshotData.year);
  if(![1994,1998,2002,2005,2006,2009,2010,2014,2018,2022,2026].includes(year))return;
  const snap=snapshotData,details=document.createElement('details'),summary=document.createElement('summary'),content=document.createElement('div');
  details.id='historyCouncilTownDetail';summary.textContent='分乡镇市区候选人得票';content.className='data-help';
  details.append(summary,content);el('historyDialogRows').closest('table').parentElement.after(details);
  let started=false;
  details.addEventListener('toggle',async()=>{
   if(!details.open||started)return;
   started=true;content.textContent='正在读取并核对分区得票…';
   try{
    const source=year===1994||year===2022||year===2026?snap:await HistoryLocal.load(year);
    const by=year===2026?HistoryLocal.councilTownDetail2026(source,contest.contest_id):await HistoryLocal.loadCouncilTownArchive(source);
    if(!details.isConnected||snapshotData!==snap)return;
    const item=by[contest.contest_id];
    if(!item){content.textContent='本选区尚无可核实的乡镇市区拆分得票。缺档不等于零票。';return}
    content.replaceChildren();
    const note=document.createElement('p');
    note.textContent=item.geographic_method==='contained_town_scope_identity'?'本选区得票全部归于同一乡镇市区；仅统计本选区，不代表该乡镇全部选举票。':item.geographic_method==='single_town_scope_identity_from_existing_returns'?'该选区仅含一个乡镇市区，得票直接沿用已收录的选区结果；来源证据与原选区相同。':'乡镇明细已与各候选人的选区总票及选区有效票核对。';
    if(year===1994)note.append(' 1994年仅部分选区有明细。');
    note.append(' 各乡镇市区按当地得票数从高到低排序，得票率以当地本选区有效票为分母；当选标记依据整个选区的选举结果，不代表当地得票排名。');
    if(item.source_url?.startsWith('https://')){const link=document.createElement('a');link.href=item.source_url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' 数据来源';note.append(link)}
    content.append(note);
    const towns=new Map();
    for(const r of item.rows){if(!towns.has(r.town))towns.set(r.town,[]);towns.get(r.town).push(r)}
    for(const [town,rows] of [...towns].sort((a,b)=>a[0].localeCompare(b[0],'zh-CN'))){
     const total=rows.reduce((n,r)=>n+r.votes,0),label=document.createElement('p');label.textContent=town+' · 有效票 '+total.toLocaleString('zh-CN');content.append(label);
     const p=item.town_profiles?.find(p=>p.town===town);
     if(p){const fmt=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-CN'):'—';const stats=document.createElement('p');stats.textContent='选举人数 '+fmt(p.registered_voters)+' · 投票人数 '+fmt(p.ballots_cast)+' · 无效票 '+fmt(p.invalid_votes)+' · 投票率 '+(p.registered_voters>0&&Number.isSafeInteger(p.ballots_cast)?(100*p.ballots_cast/p.registered_voters).toFixed(2)+'%':'—');if(p.original_town_subtotal)stats.append(' · 原汇总有误，已按投开票所核对修正');const profileUrl=year===2026?source.councilTownArchive2026?.[contest.contest_id]?.town_profiles?.find(t=>norm(t.town)===town)?.source_url||item.town_profile_source_url:item.town_profile_source_url;if(profileUrl?.startsWith('https://')){const link=document.createElement('a');link.href=profileUrl;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' 统计来源';stats.append(link)}content.append(stats)}
     content.append(renderTownCandidateTable(rows,town,el('historyDialogRows').closest('table')));
    }
   }catch(error){if(details.isConnected&&snapshotData===snap)content.textContent='分区得票读取失败：'+error.message+'。收起后可重试。';started=false}
  });
 }
 function openHistoryRegion(f){
  el('historyPartialTownshipDialog')?.remove();
  window.HistoryCEC2026Recount?.clear(document,'historyRecountDialog');
  window.HistoryJianshiRecount?.clear(document,'historyJianshiDialog');
  window.HistoryYunlin1994Recount?.clear(document,'historyYunlin1994Dialog');
  if(assembly1996Mode()&&f.unresolvedHistorical){toast('原中区、西区分属不同法定选区；请在台南市乡镇范围选择原区查表。');return}
  if((councilTownView()||regionalLegislativeTownView()||allLegislative()&&legislativeTownView()&&f.electorate==='regional')&&!districtFocus()&&!f.voteDistrict){
   const matches=recordsInView().filter(r=>r.county===f.county&&r.town===f.name&&(!f.electorate||r.electorate===f.electorate));
   if(new Set(matches.map(r=>r.electorate+'|'+r.district)).size>1){if(!county){county=f.county;el('historyCounty').value=county;switchMode();render()}toast('该乡镇市区分属不同选区，请先选择具体选区查看；下方结果表已分开统计。');return}
  }
  externalDialogActions=null;villageDrilldownScope=null;lastOpenedFeature=f;routeDetail={area:f.name,detailCounty:f.county,identity:f.electorate||'',detailDistrict:f.voteDistrict||''};
  const key=featureKey(f),rows=currentResult?.rows.filter(r=>areaKey(r)===key)||[];
  const district=historicalDistrictFor(f),contest=localContest(f,district),actualYear=contestYear(contest);
  const titleScope=[f.county===f.name?f.name:f.county+' · '+f.name];
  if(councilTownView()||legislativeTownView()&&(rows[0]?.electorate==='regional')){const districts=[...new Set(rows.map(r=>r.district).filter(Boolean))];if(districts.length===1&&!titleScope[0].includes(districts[0]))titleScope.push(districts[0]);}
  el('historyDialogTitle').textContent=titleScope.join(' · ')+' · '+actualYear+'年 '+(presidentialMode?officeTitle():legislativeMode?((allLegislative()?electorateName(f.electorate)+'民代':ballotLabel(legislativeYear,legislativeBallot))||'立法机构民代'):kind==='mayor'&&f.county.endsWith('市')?'市长':titles[kind])+'选举结果';
  const body=el('historyDialogRows'),table=body.closest('table'),wrap=table.parentElement;
  const partyBallotDialog=legislativeMode&&(legislativeBallot==='party'||allLegislative()&&f.electorate==='party');
  const hiddenColumns=new Set(partyBallotDialog?[0,2,3,4,7,8]:[]);
  el('historyResultDialog').classList.toggle('history-party-vote-dialog',partyBallotDialog);
  if(table.tHead.rows[0]?.cells[1])table.tHead.rows[0].cells[1].textContent=partyBallotDialog?'政党':'候选人';
  // Display both offices' verified genders for presidential tickets.
  if(table.tHead.rows[0]?.cells[2])table.tHead.rows[0].cells[2].textContent=presidentialTicketMode()?'性别（正/副）':'性别';
  // Show both columns, including on narrow screens; retain dash fallback if needed.
  [...table.tHead.rows[0].cells].forEach((cell,i)=>{cell.hidden=hiddenColumns.has(i)});
  wrap.hidden=!rows.length;
  const missing=el('historyDialogMissing');
  missing.hidden=partyBallotDialog||!rows.length||!hiddenColumns.size;
  missing.textContent='本选区历史资料缺少'+[...hiddenColumns].map(i=>table.tHead.rows[0].cells[i].textContent).join('、')+'字段。';
  body.replaceChildren();
  for(const r of [...rows].sort((a,b)=>b.votes-a.votes)){
   const officialWinner=isOfficialWinner(r);
   appendDialogCandidateRow(body,{number:r.number,name:displayedCandidateName(r),gender:displayedGender(r),incumbent:r.incumbent,party:r.party,votes:r.votes,share:r._share,officialWinner,markWinner:officialWinner&&r.electorate!=='party',unknownWinner:r.judicial_result_pending&&r.elected==null,invalidatedWinner:r.judicial_result_pending&&r.elected===false},partyBallotDialog);
  }
  el('historyDialogMessage').textContent=!rows.length?(noElection(f)?yearLabel()+'年本区域不举行乡镇市区长选举。':'暂无该层级的历史数据。'):district?
   '应选 '+district.seats+' 席 · 妇保 '+(sharedWomenText(district.womenReservedGroup)||(district.womenReserved==null?'暂无资料':district.womenReserved+' 席'))+' · 有效票 '+rows.reduce((n,r)=>n+r.votes,0).toLocaleString('zh-CN'):
   (legislativeMode?(partyBallotDialog?'本地区政党得票与得票率':legislativeBallot==='regional'&&legislativeYear<2008&&!regionalLegislativeTownView()?'本届多席选区的当选者与得票':'本地区候选人得票及选举结果'):mayorTownView()?'本地区得票':presidentialMode?(governorMode()?'当地候选人得票与全省法定当选标记':'当地候选人得票与全台当选标记'):actualYear+'年得票与当选结果');
  if(rows.length)el('historyDialogMessage').append(' · '+rows.length+(partyBallotDialog?' 个政党':' 位候选人')+' · 按得票数排序');
  if(actualYear==='2026'&&!presidentialMode&&!legislativeMode&&!councilTownView()){
   const noticeContest=contest||snapshotData?.contests.find(c=>c.election_id==='2026-'+kind&&c.county_name===f.county&&(
    kind==='mayor'&&!mayorTownView()||kind==='township'&&c.district_name===f.name||
    kind==='council'&&c.contest_id===district?.id));
   const summary=HistoryCore.official2026WinnerNoticeSummary(snapshotData,kind,f.county);
   const notice=summary?.notices.find(n=>n.winners.some(w=>w.contestId===noticeContest?.contest_id));
   const winner=notice?.winners.find(w=>w.contestId===noticeContest?.contest_id);
   if(winner){
    const recounted=rows.some(r=>r.tally_basis==='certified_recount');
    const message=el('historyDialogMessage'),a=document.createElement('a');a.href=notice.pdfUrl+'#page='+winner.page;a.target='_blank';a.rel='noopener noreferrer';const sharedCecDocument=notice.articleUrl.includes('/central/article/');a.textContent=notice.noticePdfUrl&&!sharedCecDocument?'正式当选名单附件':'正式当选公告';
    message.append(recounted?' · 初次当选公告（历史对照）：':' · 当选人及其得票已经正式公告核对：',a);
    if(notice.noticePdfUrl){
     const cover=a.cloneNode();cover.href=notice.noticePdfUrl+'#page='+(sharedCecDocument?winner.page:1);cover.textContent='用印公告';message.append('、',cover);
    }
    message.append(recounted?'；现行得票以重行审定为准。':'；其他票数以开票统计为准。');
   }
  }
  if(snapshotData?.cycleYears||partialTownship()){
   if(contest?.election_date)el('historyDialogMessage').append(' · 投票日期 '+contest.election_date);
   if(contest?.source_url)appendContestSource(contest);
  }
  if(!legislativeMode&&!presidentialMode)appendLocalPrecinctDownload({year:actualYear,office:kind,county:f.county,area:f.name});
  renderDialogScope(f,district);
  renderPartialTownshipReturns(f.county||f.name,f.name===f.county?'':f.name,true);
  if(!rows.length&&partialTownshipRecords(f.county||f.name,f.name===f.county?'':f.name).length)el('historyDialogMessage').textContent='已收录部分资料；完整票表待核。';
  if(provinceMode()){
   const c=snapshotData.contests.find(c=>c.electorate==='regional'&&c.county_name===f.county),p=scale==='town'?snapshotData.townProfiles.find(p=>p.county===f.county&&p.town===f.name):c,fmt=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-CN'):'—';
   if(p)el('historyDialogMessage').append(' · 法定选区 '+c.seats+' 席 · 选举人数 '+fmt(p.registered_voters)+' · 投票人数 '+fmt(p.ballots_cast)+' · 有效票 '+fmt(p.valid_votes)+' · 无效票 '+fmt(p.invalid_votes)+' · 投票率 '+(100*p.ballots_cast/p.registered_voters).toFixed(2)+'%'+(f.county==='台北县'?' · 台北县选委会原表支持现有县级票数，与政大汇总仍差180票。':''));
  }else if(assembly1996Mode()){
   const c=snapshotData.contests.find(c=>c.contest_id===f.contestId),p=scale==='town'?snapshotData.townProfiles.find(p=>p.contest_id===f.contestId&&p.town===f.name):c,fmt=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-CN'):'—';if(p&&c)el('historyDialogMessage').append(' · 法定选区 '+c.seats+' 席 · 选举人数 '+fmt(p.registered_voters)+' · 投票人数 '+fmt(p.ballots_cast)+' · 有效票 '+fmt(p.valid_votes)+' · 无效票 '+fmt(p.invalid_votes)+' · 投票率 '+(100*p.ballots_cast/p.registered_voters).toFixed(2)+'%'+(scale==='town'?' · 不分配当地席次。':''));
  }else if(assemblyMode()){
   const r=HistoryNationalAssembly.result(snapshotData,scale==='town'?'town':'county',f.county,f.name,norm),p=r?.statistics,fmt=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-CN'):'—';
   if(p)el('historyDialogMessage').append(' · 选举人数 '+fmt(p.registered_voters)+' · 投票人数 '+fmt(p.ballots_cast)+' · 有效票 '+fmt(p.valid_votes)+' · 无效票 '+fmt(p.invalid_votes)+' · 投票率 '+(p.registered_voters?(100*p.ballots_cast/p.registered_voters).toFixed(2)+'%':'—')+' · 不分配当地席次。');
  }else if(councilTownView()||legislativeTownView()){
   const profile=councilTownView()?snapshotData?.councilTownData?.districtProfiles?.[key]:null;
   const id=allLegislative()?f.electorate:legislativeBallot;
   const split=id==='regional'&&legislativeTownView()&&new Set(db.legislative.filter(r=>r.level==='town'&&r.electorate==='regional'&&r.county===f.county&&r.town===f.name).map(r=>r.district)).size>1;
   const lp=legislativeTownView()&&!split?snapshotData?.geographicProfiles?.[id]?.town?.[f.county]?.[f.name]:null;
   const total=rows.reduce((n,v)=>n+v.votes,0),turnout=legislativeTownView()&&!split?window.HistoryLegislativeTurnout?.enrich({validVotes:total},{year:legislativeYear,electorate:id,scope:'town',county:f.county,area:f.name}):null,p=profile||(Array.isArray(lp)&&lp[2]===total?{registered_voters:lp[0],ballots_cast:lp[1],valid_votes:lp[2],invalid_votes:lp[3]}:turnout?{registered_voters:turnout.registeredVoters,ballots_cast:turnout.ballotsCast,valid_votes:turnout.validVotes,invalid_votes:turnout.invalidVotes}:null),fmt=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-CN'):'暂无资料';
   if(rows.length)el('historyDialogMessage').append(' · '+'有效票 '+fmt(total)+' · 选举人数 '+fmt(p?.registered_voters)+' · 投票人数 '+fmt(p?.ballots_cast)+' · 无效票 '+fmt(p?.invalid_votes)+' · 投票率 '+(p?.registered_voters>0&&Number.isSafeInteger(p?.ballots_cast)?(100*p.ballots_cast/p.registered_voters).toFixed(2)+'%':'暂无资料')+' · 当选标记为正式选区结果，非当地当选。');
  }
  if(legislativeMode&&legislativeYear===1992&&scale==='town'&&['regional','minority','mountain'].includes(legislativeBallot)){
   const p=snapshotData?.mixedTownProfiles?.[f.county]?.[f.name];
   if(p){
    const msg=el('historyDialogMessage');
    const note=document.createElement('span');note.className='data-help';
    const n=v=>v.toLocaleString('zh-CN');
    note.textContent='；原报区域及山地少数民族合计（非本票种单独统计）：选举人数 '+n(p.registered)+'，投票人数 '+n(p.cast)+'，有效票 '+n(p.valid)+'，无效票 '+n(p.invalid)+'，投票率 '+(p.cast/p.registered*100).toFixed(2)+'%；分票种选举人数仍待核实。';
    const a=document.createElement('a');a.href=p.source;a.target='_blank';a.rel='noopener';a.textContent='原报第39页';
    msg.append(note,' ',a);
   }
  }
  const townContest=contest||((kind==='council'&&!legislativeMode&&!presidentialMode&&district)?snapshotData?.contests.find(c=>c.contest_id===district.id||
   c.county_name===f.county&&HistoryCore.identity(c.electorate)===HistoryCore.identity(f.electorate)&&HistoryCore.districtNumber(c.district_name)===HistoryCore.districtNumber(f.name)):null);
  renderCouncilTownDetail(townContest);
  if(legislativeMode&&scale==='district'&&rows.length&&rows.every(r=>r.level==='district'))renderLegislativeDistrictTownDetail(rows);
  else if(!legislativeMode&&!presidentialMode&&kind==='council'&&scale==='district'&&!townContest)renderGeographicTownDetail([],[]);
  if(district?.womenReservedMethod==='statutory')el('historyDialogMessage').append(' · 妇保按当届规定计算');
  if(f.historicalBoundaryNote)el('historyDialogMessage').append(' · '+f.historicalBoundaryNote);
  if(rows.some(r=>r.tally_basis==='original_opening'))el('historyDialogMessage').append(' · 本层级沿用初次开票；当选标记依据正式选区结果');
  else if(rows.some(r=>r.tally_basis==='certified_recount'))el('historyDialogMessage').append(' · 重计票结果；当选标记依据正式选区结果');
  const recountLevel=!presidentialMode&&!legislativeMode&&kind==='mayor'&&!mayorTownView()&&f.name===f.county?'county':!presidentialMode&&!legislativeMode&&kind==='council'&&scale==='district'&&!councilTownView()?'district':'';
  // Modern county views have no local cycle contest. Match the same certified
  // county/district from the displayed geometry without borrowing subarea results.
  const recountContest=recountLevel&&(contest||snapshotData?.contests.find(c=>c.tally_basis==='certified_recount'&&c.county_name===f.county&&(
   recountLevel==='county'?c.election_id==='2026-mayor':
   c.election_id==='2026-council'&&HistoryCore.identity(c.electorate)===HistoryCore.identity(f.electorate)&&
    (c.contest_id===district?.id||HistoryCore.districtNumber(c.district_name)===HistoryCore.districtNumber(f.name)))));
  const recount=window.HistoryCEC2026Recount?.render(document,{id:'historyRecountDialog',anchor:el('historyDialogMessage'),snapshot:snapshotData,scope:{year:localYear,level:recountLevel,contestId:recountContest?.contest_id}});
  const court=window.HistoryJianshiRecount?.render(document,{id:'historyJianshiDialog',anchor:el('historyDialogMessage'),snapshot:snapshotData,scope:{year:actualYear,level:!presidentialMode&&!legislativeMode&&kind==='township'&&contest?.district_name===f.name?'town':'',contestId:contest?.contest_id}});
  if(window.HistoryYunlin1994Recount?.render(document,{id:'historyYunlin1994Dialog',anchor:el('historyDialogMessage'),snapshot:snapshotData,scope:{year:actualYear,level:!presidentialMode&&!legislativeMode&&kind==='council'&&scale==='district'&&!councilTownView()?'district':'',contestId:townContest?.contest_id}}))el('historyDialogMessage').append(' · 原始票表仅作初次公告对照；末席以重行公告为准。');
  if(recount&&rows.some(r=>r.tally_basis==='certified_recount'))el('historyDialogMessage').append(' · 主表采用中选会重行审定票数。');
   else if(court)el('historyDialogMessage').append(' · 主表采用司法终审已确定的三人票数；最终分母与当选公告待核，初次统计见对照。');
   else if(recount)el('historyDialogMessage').append(' · 以下原结果表为投票日初次开票；重计见独立对照。');
  if(!presidentialMode&&kind==='mayor'&&localYear===2022&&f.county==='嘉义市')el('historyDialogMessage').append(' · 2022年12月18日重行投票');
  const dialog=el('historyResultDialog'),hint=el('historyDialogScroll');
  const overviewButton=el('historyDialogOverview');
  if(overviewButton){
   const overviewLabel=dialogOverviewLabel(f);
   overviewButton.hidden=!window.HistoryWorkspace?.openFeatureOverview||!overviewLabel;
   overviewButton.textContent=overviewLabel;
   overviewButton.onclick=overviewLabel?()=>{dialog.close();window.HistoryWorkspace?.openFeatureOverview?.(f)}:null;
  }
  const archiveButton=el('historyDialogArchive');if(archiveButton){archiveButton.hidden=governorMode()||assemblyOffice()||provinceMode()||!f.county;archiveButton.onclick=()=>{const r=routeSelection();dialog.close();window.HistoryDiscovery?.openRegion(f.county,{office:r.office,ballot:allLegislative()||allCouncil()?f.electorate:r.electorate,town:(r.level==='town'||r.office==='township')&&f.name!==f.county?f.name:''})}};
  hint.hidden=true;if(!dialog.open)dialog.showModal();window.dispatchEvent(new Event('site-route-change'));
  wrap.scrollLeft=0;wrap.scrollTop=0;
  hint.hidden=wrap.scrollWidth<=wrap.clientWidth;
  const drill=el('historyDialogDrilldown'),isTown=state.level==='towns'&&f.name!==f.county;
  if(isTown){
   const context=villageContext(),ballot=legislativeMode?(allLegislative()?f.electorate:legislativeBallot):kind==='council'&&!presidentialMode?(allCouncil()?f.electorate:electorate):kind==='township'&&rows.length&&rows.every(r=>r.electorate==='mountain')?'mountain':'regional';
   const districts=[...new Set(rows.map(r=>r.district).filter(Boolean))];
   villageDrilldownScope={...context,county:f.county,town:f.name,ballot,district:legislativeMode&&ballot==='regional'?(districts.length===1?districts[0]:f.voteDistrict||''):'',metric:(councilTownView()&&metric==='candidate'||['share','votes'].includes(metric))?metric:'party'};
  }
  drill.disabled=false;drill.textContent=isTown?'查看村里得票分布':'查看乡镇市区得票分布';
  drill.hidden=!isTown&&!((kind==='mayor'&&scale==='district')||(kind==='council'&&!councilTownView())||(legislativeMode&&!legislativeTownView()&&ballotLevels(legislativeYear,legislativeBallot).some(([v])=>v==='town')));el('historyDialogBack').hidden=!currentHistoryParent();
 }
 let externalDialogActions=null;
 function openByElectionResult({title,message,rows,sourceNode,overview,drilldown,back,archive,townGroups,partyBallotDialog=false}){
  el('historyPartialTownshipDialog')?.remove();
  window.HistoryCEC2026Recount?.clear(document,'historyRecountDialog');
  window.HistoryJianshiRecount?.clear(document,'historyJianshiDialog');
  window.HistoryYunlin1994Recount?.clear(document,'historyYunlin1994Dialog');
  const dialog=el('historyResultDialog'),body=el('historyDialogRows'),table=body.closest('table'),wrap=body.closest('.history-table-wrap');
  villageDrilldownScope=null;externalDialogActions={drilldown,back};el('historyDialogDrilldown').textContent='查看乡镇市区得票分布';el('historyDialogDrilldown').disabled=false;dialog.classList.toggle('history-party-vote-dialog',partyBallotDialog);
  [...table.tHead.rows[0].cells].forEach((cell,i)=>cell.hidden=partyBallotDialog&&[0,2,3,4,7,8].includes(i));table.tHead.rows[0].cells[1].textContent=partyBallotDialog?'政党或联盟':'候选人';table.tHead.rows[0].cells[2].textContent='性别';
  el('historyDialogTitle').textContent=title;el('historyDialogMessage').textContent=message;
  if(sourceNode)el('historyDialogMessage').append(' · ',sourceNode);
  if(el('historyDialogScope'))el('historyDialogScope').hidden=true;
  renderCouncilTownDetail(null);body.replaceChildren();wrap.hidden=!rows.length;
  for(const row of rows)appendDialogCandidateRow(body,row,partyBallotDialog);
  if(Array.isArray(townGroups))renderGeographicTownDetail(rows,townGroups,{allowPartial:true});
  el('historyDialogMissing').hidden=!!rows.length;el('historyDialogMissing').textContent='候选人票表待补。';
  const btn=el('historyDialogOverview');btn.hidden=!overview;btn.textContent='查看本地区概况';btn.onclick=()=>{dialog.close();overview?.()};
  const arc=el('historyDialogArchive');arc.hidden=!archive;arc.onclick=()=>{dialog.close();archive?.()};
  el('historyDialogDrilldown').hidden=!drilldown;el('historyDialogBack').hidden=!back;
  if(!dialog.open)dialog.showModal();wrap.scrollLeft=0;wrap.scrollTop=0;el('historyDialogScroll').hidden=wrap.scrollWidth<=wrap.clientWidth;
 }
 function openContestById(contestId,summary){
  if(!summary)return;
  villageDrilldownScope=null;externalDialogActions=null;el('historyDialogDrilldown').textContent='查看乡镇市区得票分布';el('historyDialogDrilldown').disabled=false;routeDetail={contest:contestId};
  el('historyResultDialog').classList.remove('history-party-vote-dialog');
  const headers=el('historyDialogRows').closest('table').tHead.rows[0].cells;
  [...headers].forEach(cell=>{cell.hidden=false});
  if(headers[1])headers[1].textContent='候选人';
  if(headers[2])headers[2].textContent='性别';
  const popupWrap=el('historyDialogRows').closest('.history-table-wrap');
  if(popupWrap){popupWrap.hidden=false;popupWrap.scrollLeft=0;popupWrap.scrollTop=0;}
  if(el('historyDialogMissing'))el('historyDialogMissing').hidden=true;
  if(el('historyDialogScroll'))el('historyDialogScroll').hidden=true;
  lastOpenedFeature=null;const contest=summary.contest,rows=summary.candidacies,body=el('historyDialogRows');el('historyDialogTitle').textContent=(contest.county_name===contest.district_name?contest.county_name:contest.county_name+' · '+contest.district_name)+' · '+contestYear(contest)+'年 '+officeTitle()+'选举结果';el('historyDialogMessage').textContent=(contest.seats!=null?'应选 '+contest.seats+' 席 · 妇保 '+(sharedWomenText(contest.reserved_seats_group)||(contest.reserved_seats==null?'暂无资料':contest.reserved_seats+' 席'))+' · ':'')+'有效票 '+(Number.isSafeInteger(summary.validVotes)?summary.validVotes.toLocaleString('zh-CN'):'待核')+' · '+rows.length+' 位候选人 · 按得票数排序';body.replaceChildren();
  if(contest.election_date)el('historyDialogMessage').append(' · 投票日期 '+contest.election_date);
  const level=contestId.startsWith('mayor:')?'county':contestId.startsWith('council:')?'district':'';
  if(window.HistoryYunlin1994Recount?.render(document,{id:'historyYunlin1994Dialog',anchor:el('historyDialogMessage'),snapshot:snapshotData,scope:{year:contestYear(contest),level:kind==='council'?'district':'',contestId}}))el('historyDialogMessage').append(' · 原始票表仅作初次公告对照；末席以重行公告为准。');
  if(window.HistoryJianshiRecount?.render(document,{id:'historyJianshiDialog',anchor:el('historyDialogMessage'),snapshot:snapshotData,scope:{year:contestYear(contest),level:kind==='township'?'town':'',contestId}}))el('historyDialogMessage').append(' · 主表采用司法终审已确定的三人票数；最终分母与当选公告待核，初次统计见对照。');
  if(window.HistoryCEC2026Recount?.render(document,{id:'historyRecountDialog',anchor:el('historyDialogMessage'),snapshot:snapshotData,scope:{year:contestYear(contest),level,contestId}}))el('historyDialogMessage').append(contest.tally_basis==='certified_recount'?' · 主表采用中选会重行审定票数。':' · 以下原结果表为投票日初次开票；重计见独立对照。');

  const detailDistrict=kind==='council'?districtMetadata.find(d=>d.id===contestId||d.county===norm(contest.county_name)&&d.electorate===HistoryCore.identity(contest.electorate)&&String(d.number)===districtNumber(contest.district_name)):null;
  const detailFeature=legislativeMode?legislativeGeometry.find(f=>f.county===norm(contest.county_name)&&String(f.number)===String(HistoryLegislative.districtNumber(contest.district_name)))||{county:norm(contest.county_name),name:norm(contest.district_name)}:null;
  renderDialogScope(detailFeature,detailDistrict);
  renderCouncilTownDetail(contest);
  if(legislativeMode&&contest.electorate==='regional'){
   const parent=db.legislative.filter(r=>r.level==='district'&&r.electorate==='regional'&&r.county===norm(contest.county_name)&&r.district===norm(contest.district_name));
   if(parent.length)renderLegislativeDistrictTownDetail(parent,contest);
   else renderGeographicTownDetail([],[]);
  }
  if(contest.reserved_seats_method==='statutory')el('historyDialogMessage').append(' · 妇保按当届规定计算');
  if(contest.source_url)appendContestSource(contest);
  if(!legislativeMode&&!presidentialMode&&contest.election_id==='1993-mayor'){
   appendLocalPrecinctDownload({year:contestYear(contest),office:'mayor',county:norm(contest.county_name),area:norm(contest.district_name)});
  }
  for(const r of rows){
   appendDialogCandidateRow(body,{number:r.ballot_number,name:normCandidate(r.candidate_name),gender:norm(r.gender),incumbent:r.incumbent_at_election,party:normalizeParty(r.party_name),votes:r.votes,share:Number.isFinite(r.vote_share)?r.vote_share:null,officialWinner:r.elected_official===true,unknownWinner:r.judicial_result_pending===true&&r.elected_official==null,invalidatedWinner:r.judicial_result_pending===true&&r.elected_official===false&&r.initial_opening_elected===true});
  }
  const overviewButton=el('historyDialogOverview');
  if(overviewButton){overviewButton.hidden=false;overviewButton.textContent='查看本选区概况';
   overviewButton.onclick=()=>{el('historyResultDialog').close();window.HistoryWorkspace?.openContestOverview?.(contestId)};}
  const archiveButton=el('historyDialogArchive');if(archiveButton){archiveButton.hidden=!contest.county_name||/全部地区|台闽地区|全台|\u5168\u56fd/.test(contest.county_name);archiveButton.onclick=()=>{el('historyResultDialog').close();window.HistoryDiscovery?.openRegion(contest.county_name,{office:routeSelection().office,ballot:contest.electorate})}};
  const drill=kind==='council'&&!councilTownView()||legislativeMode&&contest.electorate==='regional'&&!legislativeTownView();
  if(drill)lastOpenedFeature={county:norm(contest.county_name),name:norm(contest.district_name),electorate:HistoryCore.identity(contest.electorate)};
  el('historyDialogDrilldown').hidden=!drill;el('historyDialogBack').hidden=!currentHistoryParent();if(!el('historyResultDialog').open)el('historyResultDialog').showModal();window.dispatchEvent(new Event('site-route-change'));
 }
 // Read-only selected records for the comparison card; retain original
 // constituency/town keys, vote denominator and official winner identity.
 // Comparison frames poll this read-only projection frequently. Reuse it until
 // the historical analysis or underlying snapshot changes.
 let comparisonCache=null;
 function comparisonRows(){
  const key=JSON.stringify(routeSelection());
  if(currentResult&&comparisonCache?.result===currentResult&&comparisonCache.snapshot===snapshotData&&comparisonCache.key===key)return comparisonCache.rows;
  const rows=legislativeMode?legislativeResultRows():recordsInView();
  const projected=rows.map(r=>({county:r.county,district:r.district,town:r.town,number:r.number,name:displayedCandidateName(r),party:r.party,electorate:r.electorate,electorateLabel:legislativeMode||kind==='council'?electorateName(r.electorate):'',votes:r.votes,share:Number.isFinite(r._share)?r._share:null,elected:r.electorate!=='party'&&isOfficialWinner(r)}));
  comparisonCache=currentResult?{result:currentResult,snapshot:snapshotData,key,rows:projected}:null;
  return projected;
 }
 // Elected-only exports from constituency town maps use the original
 // election districts, not repeated town-level copies of elected candidates.
 function districtExportKey(r){
  const name=String(r.district||'').trim(),district=HistoryCore.districtNumber(name)||(/^(?:原住民|少数民族)选(?:举)?区$/.test(name)?'0':name);
  return JSON.stringify([r.county,HistoryCore.identity(r.electorate),district]);
 }
 function districtWinnerExportRecords(localRows,districtRows){
  const selected=new Set(localRows.map(districtExportKey));
  return districtRows.filter(r=>r.level==='district'&&selected.has(districtExportKey(r)));
 }
 // Preserve county/electorate/town/district groups before sorting candidates by votes.
 function compareHistoricalExportRows(a,b,office){
  if(!['council','legislative'].includes(office))return HistoryCore.compareResultRows(a,b,office);
  const countyOrder=HistoryCore.compareResultRows({county:a.county},{county:b.county},'mayor');
  if(countyOrder)return countyOrder;
  const ballotOrder=HistoryCore.compareResultRows({county:a.county,electorate:a.electorate},{county:b.county,electorate:b.electorate},'council');
  if(ballotOrder)return ballotOrder;
  return String(a.town||'').localeCompare(String(b.town||''),'zh',{numeric:true})||HistoryCore.compareResultRows(a,b,'council');
 }
 function exportRows(){
  const result=currentResult;
  if(!state.exportSettings.winnerTable||!result||(metric==='seats'&&state.exportSettings.candidateScope!=='all')||(historyOverview()&&kind==='mayor'))return [];
  const showAll=state.exportSettings.candidateScope==='all';
  if(assemblyMode()){
   const rows=showAll?legislativeResultRows():HistoryNationalAssembly.result(snapshotData,county?(scale==='town'&&legislativeFocus?'town':'county'):'all',county,legislativeFocus,norm).lists.map(l=>({county:county||'全部地区（含金门、马祖）',town:legislativeFocus,number:l.number,party:norm(l.name),votes:l.votes,_share:l.vote_share}));
   return rows.map(r=>{const p=predictionParty(r.party),l=snapshotData.lists.find(x=>String(x.number)===String(r.number));return {historical:true,listBallot:true,estimated:false,district:[r.county,r.town].filter(Boolean).join(' · '),name:String(r.number),party:r.party,color:p.color,logo:logoFor(p),votes:r.votes.toLocaleString('zh-CN'),share:historyShareText(r._share),nationalSeats:String(l.seats),allCandidates:showAll,elected:false};});
  }
  if(governorMode()&&!showAll){const winner=snapshotData.national.candidate_totals.find(r=>r.elected);const party=predictionParty(winner.party);return [{historical:true,presidentialTicket:false,estimated:false,district:'台湾省',voteBasis:'province',number:winner.number,name:winner.name,gender:winner.gender,incumbent:winner.incumbent?'现任':'',party:winner.party,color:party.color,logo:logoFor(party),votes:winner.votes.toLocaleString('zh-CN'),share:(100*winner.votes/snapshotData.national.valid_votes).toFixed(2)+'%',elected:true,allCandidates:false}]}
  // A town-level mayor map shows local vote distributions; the office is
  // elected county-wide. Use the county-wide result for elected-only tables
  // instead of misleadingly showing one township's tally as the winner total.
  const countyWinner=kind==='mayor'&&!presidentialMode&&mayorTownView()&&!showAll;
  const districtWinner=!showAll&&(councilTownView()||regionalLegislativeTownView());
  const records=(countyWinner?db.mayor.filter(r=>r.level==='county'&&(!county||r.county===county)):districtWinner?districtWinnerExportRecords(recordsInView(),legislativeMode?db.legislative:db.council):legislativeMode&&(legislativeBallot!=='regional'||regionalLegislativeTownView())?legislativeResultRows():recordsInView())
   .filter(r=>!exportPanelFilter||kind!=='council'||r.electorate===exportPanelFilter);
  const totals=new Map();
  const officialKey=r=>countyWinner?r.county:districtExportKey(r);
  if(countyWinner||districtWinner)for(const row of records){const key=officialKey(row);totals.set(key,(totals.get(key)||0)+row.votes)}
  const ordered=showAll||legislativeMode&&legislativeBallot==='party'?records:records.filter(r=>r.electorate!=='party'&&isOfficialWinner(r));
  ordered.sort((a,b)=>compareHistoricalExportRows(a,b,kind));
  return ordered.map(r=>{
   const party=predictionParty(r.party);
   const scope=[allLegislative()||kind==='council'&&r.electorate!=='regional'?electorateName(r.electorate):'',r.county,legislativeMode&&r.electorate==='plains'?'平地少数民族选区':legislativeMode&&r.electorate==='mountain'?'山地少数民族选区':r.town||r.district,legislativeMode&&['plains','mountain'].includes(r.electorate)?r.town:councilTownView()||legislativeTownView()&&r.electorate==='regional'?r.district:''].filter(Boolean).filter((name,i,items)=>items.indexOf(name)===i).join(' · ');
   const share=countyWinner||districtWinner?(totals.get(officialKey(r))?r.votes/totals.get(officialKey(r))*100:null):(Number.isFinite(r._share)?r._share:null);
   return {historical:true,presidentialTicket:presidentialTicketMode(),estimated:false,district:scope,voteBasis:countyWinner?'county':districtWinner?'district':'',
    number:r.number,name:displayedCandidateName(r),gender:displayedGender(r),incumbent:r.incumbent===true?'现任':'',party:r.party,color:party.color,logo:logoFor(party),
    votes:Number.isFinite(r.votes)?r.votes.toLocaleString('zh-CN'):'—',share:Number.isFinite(share)?share.toFixed(2)+'%':'—',elected:r.electorate!=='party'&&isOfficialWinner(r),allCandidates:showAll};
  });
 }
 // Export a semantic party assignment, not SVG colors or seat badges.
 function copyPaintSource(){
  const route=routeSelection();
  if(!active||!routeReady(route)||route.view!=='map'||metric!=='party'||!currentResult)
   return {reason:'请先载入历史选举，并切换到政党着色地图。'};
  if(route.year<2014||kind==='council'||allLegislative()||legislativeMode&&legislativeBallot==='regional'&&!regionalLegislativeTownView())
   return {reason:'暂支持2014年及以后县市或乡镇市区的单一政党着色；旧行政区及多席选区不直接转换。'};
  const level=presidentialMode?(scale==='town'?'towns':'counties'):legislativeMode?(scale==='town'?'towns':'counties'):kind==='township'||mayorTownView()?'towns':'counties';
  const target=new Map((data[level]||[]).map(f=>[norm(f.county||f.name)+'|'+norm(f.name),f]));
  const voteLeaders=new Map();
  if(areaLeading())for(const row of currentResult.rows){const key=areaKey(row),prev=voteLeaders.get(key);if(!prev||row.votes>prev.votes)voteLeaders.set(key,{votes:row.votes,tie:false});else if(row.votes===prev.votes)prev.tie=true}
  const assignments=new Map(),conflicts=new Set();let skipped=0;
  for(const feature of historyItems()){
   const match=target.get(norm(feature.county||feature.name)+'|'+norm(feature.name));
   const key=featureKey(feature),region=currentResult.regions.get(key);
   if(historicalStatus(feature)==='zero-votes'||!match||level==='towns'&&feature.sourceId&&String(feature.sourceId)!==String(match.id)||feature.unresolvedHistorical||feature.partialTown||feature.historicalBoundaryNote||noElection(feature)||!region?.party||region.party==='政党资料缺失'||region.tie||voteLeaders.get(key)?.tie){skipped++;continue}
   const id=String(match.id),name=region.party==='连署'?'无党籍':region.party;
   if(conflicts.has(id)){skipped++;continue}
   if(assignments.has(id)&&assignments.get(id).name!==name){assignments.delete(id);conflicts.add(id);skipped+=2;continue}
   assignments.set(id,{id,name,color:partyColor(region.party)});
  }
  return{level,county,year:yearLabel(),office:officeTitle(),rows:[...assignments.values()],skipped};
 }
 function featurePresentation(feature){
  const region=kind==='council'&&historyOverview()?{partyCounts:currentResult?.countySeats.get(feature.county)||new Map()}:currentResult?.regions.get(featureKey(feature));
  if(window.HistoryWorkspace?.featurePresentation){const badgeMode=legislativeMode&&legislativeBallot==='regional'&&legislativeYear<2008&&!legislativeTownView();return window.HistoryWorkspace.featurePresentation({office:badgeMode?'council':legislativeMode||councilTownView()?'mayor':presidentialMode?presidentialOffice:kind,level:legislativeMode?scale:mayorTownView()||councilTownView()?'town':kind==='council'?'district':kind==='township'?'town':'county',metric,region,partyColor})}
  return{fill:kind==='council'?'#f0f3ed':'#edf1e9',badgeItems:[],tooltip:'暂无该层级数据',ariaLabel:'暂无该层级数据'};
 }
 function exportMetadata(){
  const office=presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind;
  const election=snapshotData?.elections?.find(item=>item.office===office&&(!legislativeMode||item.electorate===legislativeBallot))||snapshotData?.elections?.[0];
  const source=provinceMode()?'中选会资料镜像、政大政党汇总及台北县选委会原表；汇总仍差180票':assembly1996Mode()?'中选会原始资料镜像；政大直接原表待核':assemblyMode()?'中选会名单票资料及2005年5月20日当选公告':governorMode()?'中选会逐乡镇开票资料、政大逐乡镇原始票表（1,677条明确票数逐项核对，3条零票另经中选会资料确认）':snapshotData?.year===2026?mainlandTerms(election?.source_name||'台湾地区选举事务主管机构及地方选委会公开选举结果'):partialTownship()?'地方选举委员会原始清册、地方志、统计年报及同期报纸':
   archivedCouncil()?'选举事务主管机构公开资料、地方选务档案转录':
   mainlandTerms(election?.source_name||'台湾地区选举事务主管机构公开资料')+(legislativeMode&&legislativeYear===1992?'（政治大学选举研究数据库）':'（经 taiwanvotes.tw 整理）');
  const metadata=['资料来源：'+source,'行政区范围口径：'+(snapshotData?.cycleYears?yearLabel():election?.boundary_version||yearLabel()),'历史数据架构版本：'+(snapshotData?.schemaVersion||2)];
  if(snapshotData?.year===2026){
   if(publicationLabel())metadata.push('发布阶段：'+publicationLabel());
   const dates=[...new Set((snapshotData?.provenance?.sourceLinks||[]).map(item=>item.sourceDate).filter(day=>/^\d{4}-\d{2}-\d{2}$/.test(day||'')))].sort();
   if(dates.length)metadata.push('原始资料日期：'+(dates.length===1?dates[0]:dates[0]+' 至 '+dates.at(-1)));
  }
  if(!presidentialMode&&!legislativeMode&&localYear===2018&&kind==='mayor'&&(!county||county==='台北市')){
   metadata[0]='资料来源：中央选举委员会、政大选举研究中心';
   metadata.push(mayorTownView()?'台北市全市及12区计票版本：法院重计结果。':'台北市全市计票版本：法院重计结果。');
  }
  if(presidentialMode&&presidentialOffice==='president'&&snapshotData?.year===2004&&snapshotData.judicialRecount)metadata.push('2004年全部地区司法验票：6,461,177／6,435,614；本地图与地方明细为3月20日初次开票，不是下级重验。');
  const boundaries=(historyItems()||[]).map(HistoryCore.historicalBoundaryStatus);if(boundaries.includes('unresolved'))metadata.push('地图含范围或边界待核区域；选举票表独立保留。');if(boundaries.includes('approximate'))metadata.push('历史轮廓采用现行或沿革对应图形近似重建，并非当届精确测绘边界。');
  return metadata;
 }
 function syncOverviewMap({scope='all',county:selectedCounty='',area='',districtName=''}={}){
  if(!active||!loaded)return false;
  const nextCounty=scope==='all'?'':selectedCounty;
  if(nextCounty&&!Array.from(el('historyCounty').options).some(opt=>opt.value===nextCounty))return false;
  county=nextCounty;legislativeFocus='';townFocus='';
  if(legislativeMode){
   scale=(provinceMode()||assembly1996Mode())?(scope==='town'?'town':county?'district':'county'):scope==='all'?'county':scope==='district'?'district':scope==='town'?'town':'county';
   if(scope==='district')legislativeFocus=districtName||
    snapshotData?.contests?.find(c=>c.contest_id===area)?.district_name||'';
   if(scope==='town'){if(allLegislative()){townFocus=area.startsWith('town:')?area.slice(5).split('|')[0]:area;}else if(regionalLegislativeTownView()){townFocus=area.startsWith('town:')?area.slice(5).split('|')[0]:area;if(area.startsWith('town:'))legislativeFocus='district:'+area.slice(5).split('|').slice(1).join('|');}else legislativeFocus=area;}
  }else{
   scale=scope==='town'?'town':'district';
   if(kind==='council'&&scope==='district'){
    const c=snapshotData?.contests?.find(c=>c.contest_id===area);
    if(c)legislativeFocus='district:'+HistoryCore.identity(c.electorate)+'|'+c.district_name;
   }
   if(scope==='town'&&!legislativeMode){townFocus=area.startsWith('town:')?area.slice(5).split('|')[0]:area;if(area.startsWith('town:'))legislativeFocus='district:'+area.slice(5).split('|').slice(1).join('|');}
  }
  el('historyCounty').value=county;
  resultPage=0;switchMode();render();
  return true;
 }
 function syncOverviewFocus(){
  const selected=window.HistoryWorkspace?.selectedOverviewScope?.(),
   workspace=window.HistoryWorkspace?.selection?.();
  const focused=workspace?.view==='overview'&&
   ['district','town'].includes(selected?.scope)&&selected?.county===county;
  const selectedContest=focused&&snapshotData?.contests?.find(c=>c.contest_id===selected.area);
  let target=null;
  if(focused){
   target=currentItems().find(feature=>{
    if(feature.county!==county)return false;
    if(councilTownView()||legislativeTownView()&&selected.area?.startsWith('town:'))return feature.name===(selected.area.startsWith('town:')?selected.area.slice(5).split('|')[0]:selected.area);
    if(kind==='council')return selectedContest&&
     HistoryCore.identity(selectedContest.electorate)===feature.electorate&&
     districtNumber(selectedContest.district_name)===String(feature.number);
    if(legislativeMode&&legislativeBallot==='regional'&&selected.scope==='district')
     return districtNumber(feature.number??feature.name)===districtNumber(selectedContest?.district_name||'');
    if(kind==='township')return feature.name===selectedContest?.district_name;
    return feature.name===selected.area;
   });
  }
  const targetId=target?.id||'';
  for(const path of el('regions').querySelectorAll('path[data-region]'))
   path.classList.toggle('history-overview-focused-region',!!targetId&&path.dataset.region===targetId);
  for(const card of el('labels').querySelectorAll('[data-seat-region]'))
   card.classList.toggle('seat-region-highlighted',!!targetId&&card.dataset.seatRegion===targetId);
 }

 function routeSelection(){
  if(villageLayerRequested)return {...villageContext(),level:'village',view:document.body.classList.contains('analysis-mode')?'trends':'map',...window.HistoryVillages.route()};
  if(window.HistoryEarlyWorkspace?.active())return window.HistoryEarlyWorkspace.route();
  const office=presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind;
  const year=presidentialMode?presidentialYear:legislativeMode?legislativeYear:localYear;
  const workspace=window.HistoryWorkspace?.selection?.(),v=workspace?.view||'map';
  const overview=v==='overview'?window.HistoryWorkspace?.selectedOverviewScope?.():null;
  const result={office,year,yearLabel:yearLabel(),county,level:legislativeMode?scale:kind==='mayor'?(scale==='town'?'town':'county'):kind==='council'?(councilTownView()?'town':county?'district':'county'):kind==='township'?(townshipCountySummary()?'county':'town'):'town',metric,
   electorate:legislativeMode?legislativeBallot:kind==='council'?electorate:undefined,focus:legislativeMode||kind==='council'?legislativeFocus:undefined,townFocus:hasTownFocusControl()?townFocus:undefined,view:v,
   candidateScope:voteMetric()?candidateScope:undefined,candidate:voteMetric()&&candidateScope==='candidate'?selectedCandidate:undefined,party:metric==='seats'?selectedParty:undefined,
   scope:overview?.scope,overviewCounty:overview?.scope!=='all'?overview?.county:undefined,overviewArea:['district','town'].includes(overview?.scope)?overview?.area:undefined,
   years:v==='trends'?window.HistoryTrendsUI?.routeYears?.():undefined};
  if(el('historyResultDialog').open&&routeDetail)Object.assign(result,routeDetail);
  return result;
 }
 function routeReady(route){
  if(window.HistoryEarlyWorkspace?.active())return window.HistoryEarlyWorkspace.ready(route);
  const current=routeSelection(),target=HistoryLocal.cycleYear(Number(route.year),route.office);
  const years=window.HistoryElectionCatalog.mapYears(route.office,history2026Manifest?.status==='published');
  const expected=years.includes(target)?target:route.office==='provincial-council'?1994:route.office==='national-assembly'?2005:route.office==='governor'?1994:['president','legislative'].includes(route.office)?2024:2022;
  return active&&current.office===route.office&&current.year===expected&&snapshotData?.year===expected&&snapshotData?.elections?.some(e=>e.office===route.office)&&el('historyLoadStatus').hidden;
 }
 async function restoreRoute(route,isCurrent=()=>true){
  if(!active)activate({deferInitialRender:document.documentElement.classList.contains('atlas-boot')});
  villageLayerRequested=route.level==='village';
  if((!villageLayerRequested||route.office==='national-assembly'&&Number(route.year)===1991)&&window.HistoryElectionCatalog.archiveMap(route.office,Number(route.year))&&window.SiteWorkspaceCategories?.group()!=='analysis'){villageLayerRequested=false;return window.HistoryEarlyWorkspace.open(route,isCurrent)}
  window.HistoryEarlyWorkspace?.close();
  // A previous dialog is not part of the requested view.
  if(el('historyResultDialog').open)el('historyResultDialog').close();routeDetail=null;
  if(!await snapshot()||!isCurrent())return false;
  if(Number(route.year)===2026){await check2026Availability();if(!history2026Manifest){const message=history2026CheckStatus==='awaiting'?'2026年正式结果尚未发布；当前显示最近已有结果。':'暂时无法核实2026年发布状态；当前显示已有资料。';toast(message);}}
  if(!isCurrent())return false;
  const office=route.office;
  el('historyOffice').value=office;
  updateYearOptions(office);
  const available=window.HistoryElectionCatalog.mapYears(office,history2026Manifest?.status==='published');
  const target=HistoryLocal.cycleYear(Number(route.year),office);
  const year=available.includes(target)?target:office==='provincial-council'?1994:office==='national-assembly'?2005:office==='governor'?1994:['president','legislative'].includes(office)?2024:2022;
  el('historyYear').value=String(year);
  const previous=routeSelection();
  if(previous.office!==office||previous.year!==year||snapshotData?.year!==year||!snapshotData?.elections?.some(e=>e.office===office)||(year===2026&&snapshotData!==history2026Snapshot&&!window.HistoryCEC2026Recount?.usesOpeningSnapshot(snapshotData,history2026Snapshot))){
   if(['president','governor'].includes(office))await activatePresidential(year,office);
   else if(office==='provincial-council')await activateProvince();
   else if(office==='national-assembly')await activateAssembly(year);
   else if(office==='legislative')await activateLegislative(year);
   else await activateLocalYear(year,office);
  }
  if(!isCurrent()||!routeReady(route))return false;
  county=Array.from(el('historyCounty').options).some(o=>o.value===route.county)?route.county:'';
  if(legislativeMode){
   const ballots=mapBallots(year).map(b=>b.value);
   legislativeBallot=provinceMode()||assembly1996Mode()?'regional':assemblyMode()?'party':ballots.includes(mainBallot(route.electorate))?mainBallot(route.electorate):'all';electorate=legislativeBallot;
   const levels=ballotLevels(year,legislativeBallot).map(x=>x[0]);
   scale=levels.includes(route.level)?route.level:levels[0];legislativeFocus=route.focus||'';
  }else{
   scale=kind==='mayor'?(route.level==='town'?'town':'district'):kind==='council'?(route.level==='town'?'town':county?'district':'county'):kind==='township'?(route.level==='county'&&!county?'county':'town'):'district';
   if(kind==='council'){electorate=['all','regional','minority'].includes(mainBallot(route.electorate))?mainBallot(route.electorate):'all';legislativeFocus=route.focus||'';}
  }
  townFocus=route.townFocus||'';if(separateTownFilters()&&legislativeFocus&&!districtFocus()){townFocus=legislativeFocus;legislativeFocus='';}
  metric=['party','candidate','elected','seats','share','votes'].includes(route.metric)?route.metric:'party';
  candidateScope=['candidate','party'].includes(route.candidateScope)?route.candidateScope:'top';selectedCandidate=route.candidate||'';selectedParty=route.party||'';
  if(villageLayerRequested)window.HistoryVillages.restore(route);
  resultPage=0;switchMode();render();
  if(villageLayerRequested){render();return true}
  if(route.view==='trends'&&!assemblyOffice()&&!provinceMode()){await window.HistoryLoader.loadTrends();if(!isCurrent())return false}
  window.HistoryWorkspace?.restoreRouteView?.(route);
  if(route.view==='trends'&&route.years!==undefined)window.HistoryTrendsUI?.restoreRouteYears?.(route.years);
  if(!isCurrent())return false;
  if(route.contest)window.HistoryWorkspace?.openContest?.(route.contest);
  else if(route.area){
   const f=currentItems().find(f=>f.name===route.area&&f.county===(route.detailCounty||county)&&(!route.identity||f.electorate===route.identity)&&(!route.detailDistrict||f.voteDistrict===route.detailDistrict));
   if(f)openHistoryRegion(f);
  }
  return true;
 }
 el('historyResultDialog').addEventListener('close',()=>{if(!el('historyResultDialog').open){externalDialogActions=null;villageDrilldownScope=null;routeDetail=null;window.dispatchEvent(new Event('site-route-change'))}});

 function villageCandidateInfo(u,c,ballot){
 if(window.HistoryEarlyWorkspace?.villageActive?.())return {name:c.name,gender:c.gender||'',incumbent:c.incumbent??null};
 const rows=presidentialMode?db.mayor:legislativeMode?db.legislative:db[kind]||[];
 const matched=rows.filter(r=>String(r.number)===String(c.number)&&normCandidate(r.name)===normCandidate(c.name)&&normalizeParty(r.party)===normalizeParty(c.party)&&
  (presidentialMode||r.county===u.county)&&(!ballot||!legislativeMode&&kind!=='council'||r.electorate===ballot)&&(!u.districtCode||!r.district||districtNumber(r.district)===districtNumber(u.districtCode)));
 const names=[...new Set(matched.map(displayedCandidateName).filter(Boolean))],genders=[...new Set(matched.map(displayedGender).filter(x=>x&&x!=='—'))],incumbents=[...new Set(matched.map(r=>r.incumbent).filter(v=>typeof v==='boolean'))];
 return {name:names.length===1?names[0]:c.name,gender:genders.length===1?genders[0]:'',incumbent:incumbents.length===1?incumbents[0]:null};
 }
 window.History2022View={waitForReference,villageCandidateInfo,villageActive:()=>active&&(villageLayerRequested||window.HistoryEarlyWorkspace?.villageActive?.()),villageContext,setVillageRange,refreshVillages:()=>window.HistoryEarlyWorkspace?.villageActive?.()?window.HistoryEarlyWorkspace.renderVillage():renderVillageLayer(),openByElectionResult,check2026Availability,publicationCheckStatus:()=>history2026CheckStatus,routeSelection,restoreRoute,routeReady,yearLabel,metricLabel,publicationLabel,exportRows,comparisonRows,exportMetadata,featurePresentation,copyPaintSource,active:()=>active,activate,deactivate,syncOverviewMap,
  seatLegendDockMode:historySeatLegendDockMode,refreshLegend:()=>{if(window.HistoryEarlyWorkspace?.active())return window.HistoryEarlyWorkspace.drawLegend();if(active&&currentResult)drawLegend(currentResult)},isConstituencyTownMap:()=>councilTownView()||legislativeTownView()&&['regional','all'].includes(legislativeBallot),combinedMap,combinedIdentities,panelScopeInfo,allLegislative,allCouncil,countySeatLeader,kind:()=>kind,office:()=>window.HistoryEarlyWorkspace?.active()?window.HistoryEarlyWorkspace.route().office:presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind,year:()=>window.HistoryEarlyWorkspace?.active()?window.HistoryEarlyWorkspace.route().year:presidentialMode?presidentialYear:legislativeMode?legislativeYear:localYear,overview:historyOverview,seatMode:historyCouncilSeats,items:historyItems,noElection,districtFor:historicalDistrictFor,seatRows:historicalSeatRows,historicTownFeatures:()=>presidentialMode?datedArea(presidentialGeometry?.towns)||[]:legislativeMode?datedArea(legislativeAreaGeometry?.towns)||[]:localGeometry?.towns||datedLocalTowns(),allTowns:()=>presidentialMode?datedArea(presidentialGeometry?.towns)||[]:legislativeMode?datedArea(legislativeAreaGeometry?.towns)||[]:localGeometry?.towns||datedLocalTowns()||data?.towns||[],openRegion:openHistoryRegion,openContest:openContestById,features:()=>historicalFeatures,legislativeFeatures:()=>legislativeMode?datedArea(legislativeGeometry,true):[],legislativeNationwide:legislativeNationalView,legislativeBadgesMode:legislativeMultiView,legislativeCountyFeatures:()=>legislativeMode?legislativeAreaGeometry?.counties||[]:[],historicalCountyFeatures:()=>presidentialMode?presidentialGeometry?.counties||[]:legislativeMode?legislativeAreaGeometry?.counties||[]:localGeometry?.counties||data.counties,legislativeSeatRows:f=>legislativeMode&&(!allLegislative()||f.electorate==='regional')?HistoryLegislative.winners(snapshotData,{county:f.county,district:f.electorate==='regional'?f.name:''}):[],legislativeBallot:()=>legislativeBallot,legislativeScale:()=>scale,snapshot:()=>snapshotData,trendFilters:()=>({focus:legislativeMode?legislativeFocus:'',candidateScope,party:selectedParty,candidate:candidateScope==='candidate'&&voteMetric()?(()=>{const r=recordsInView().find(r=>candidateKey(r)===selectedCandidate);return r?{name:r.name,party:r.party,county:r.county,district:r.district,town:r.town}:null})():null}),trendCounties:()=>data?.counties||[],trendSnapshot:async year=>{if(year===2022){if(!await snapshot())throw Error('2022年资料未载入');return history2022Snapshot}if(year!==2026)throw Error('该届正式资料尚未发布');return loadOfficial2026()}};
 const resultSection=el('historyResultSection')||(()=>{const section=document.createElement('section');section.id='historyResultSection';section.hidden=true;section.className='history-result-section';const heading=document.createElement('h3');heading.textContent='2022 选举结果';section.append(heading,el('historySummary'),el('historySearchTools'),el('historyResults'),el('historyPager'));el('districtReference').before(section);return section})();
 if(!el('historyResultParty')){const partyLabel=document.createElement('label');partyLabel.className='label';partyLabel.htmlFor='historyResultParty';partyLabel.textContent='筛选政党';const partySelect=document.createElement('select');partySelect.id='historyResultParty';partySelect.append(new Option('全部政党',''));el('historySearchTools').append(partyLabel,partySelect)}
 const dialogNav=document.createElement('div');dialogNav.className='history-dialog-navigation';const dialogBack=document.createElement('button');dialogBack.type='button';dialogBack.id='historyDialogBack';dialogBack.className='button quiet';dialogBack.textContent='返回上一级';const dialogDrilldown=document.createElement('button');dialogDrilldown.type='button';dialogDrilldown.id='historyDialogDrilldown';dialogDrilldown.className='button primary';dialogDrilldown.textContent='查看乡镇市区得票分布';dialogNav.append(dialogBack,dialogDrilldown);const resultDialog=el('historyResultDialog');(resultDialog.querySelector('.floating-dialog-scroll')||resultDialog).append(dialogNav);
 dialogDrilldown.onclick=async()=>{if(villageDrilldownScope){const target=villageDrilldownScope,dialog=el('historyResultDialog');dialogDrilldown.disabled=true;try{const resolved=await window.HistoryVillages.resolveTownScope(target);if(villageDrilldownScope!==target||!dialog.open||!active)return;if(!resolved){toast('该届该乡镇市区的村里得票资料尚未收录或核实。');return}county=target.county;legislativeFocus='';townFocus='';routeDetail=null;resultPage=0;villageLayerRequested=true;window.HistoryVillages.restore({...resolved,villageMetric:target.metric});dialog.close();switchMode();render();window.dispatchEvent(new Event('site-route-commit'));}catch(error){if(villageDrilldownScope===target&&dialog.open)toast('村里资料读取失败：'+error.message+'，请重试。')}finally{if(villageDrilldownScope===target)dialogDrilldown.disabled=false}return}if(externalDialogActions){const action=externalDialogActions.drilldown;el('historyResultDialog').close();action?.();return}if(!lastOpenedFeature)return;const f=lastOpenedFeature;county=f.county;legislativeFocus='';townFocus='';if(kind==='council'&&!legislativeMode||legislativeMode&&legislativeBallot==='regional'){const row=(legislativeMode?db.legislative:db.council).find(r=>r.level==='district'&&r.county===county&&r.electorate===(f.electorate||'regional')&&districtNumber(r.district)===districtNumber(f.number??f.name));if(row)legislativeFocus='district:'+row.electorate+'|'+row.district}scale='town';el('historyCounty').value=county;el('historyScale').value=scale;el('historyResultDialog').close();switchMode();render()};
 // Navigation is based on the current map scope rather than browser history.
 function historyParentScope({office,ballot,scale,county,focus,townFocus}){
  const root={county:'',scale:['legislative','national-assembly','provincial-council','council','township'].includes(office)?'county':'district',focus:'',townFocus:''};
  if(townFocus)return {county,scale,focus,townFocus:''};
  if(focus&&!(scale==='town'&&focus.startsWith('district:')))return {county,scale,focus:'',townFocus:''};
  if(scale==='town'){
   if(!county||office==='township')return root;
   return {county,scale:office==='council'||office==='provincial-council'||['legislative','national-assembly'].includes(office)&&ballot==='regional'?'district':['legislative','national-assembly'].includes(office)?'county':'district',focus:'',townFocus:''};
  }
  if(county||scale!==root.scale)return root;
  return null;
 }
 function currentHistoryParent(){return historyParentScope({office:presidentialMode?presidentialOffice:legislativeMode?legislativeOffice:kind,ballot:legislativeBallot,scale,county,focus:legislativeFocus,townFocus})}
 function syncHistoryReturnNavigation(){const parent=currentHistoryParent();el('returnParentMap').hidden=!parent;el('returnTaiwanMap').hidden=!parent}
 function returnHistoryParent(){
  const parent=currentHistoryParent();if(!parent)return;
  if(!parent.county&&parent.scale!=='town'&&!parent.focus&&!parent.townFocus){returnCountyOverview();return}
  county=parent.county;scale=parent.scale;legislativeFocus=parent.focus;townFocus=parent.townFocus;routeDetail=null;resultPage=0;
  el('historyCounty').value=county;switchMode();render();window.HistoryWorkspace?.restoreRouteView?.({view:'map'});
 }
 function returnCountyOverview(){county='';legislativeFocus='';townFocus='';routeDetail=null;scale=legislativeMode||kind==='council'||kind==='township'?'county':'district';metric='party';candidateScope='top';selectedCandidate='';state.showTownBoundaries=false;resultPage=0;el('historyCounty').value='';switchMode();render();window.HistoryWorkspace?.restoreRouteView?.({view:'map'})}
 dialogBack.onclick=()=>{if(externalDialogActions){const action=externalDialogActions.back;el('historyResultDialog').close();action?.();return}el('historyResultDialog').close();returnHistoryParent()};
 const historyTableWrap=el('historyDialogRows').closest('.history-table-wrap');
 let historyDialogScrollFrame=0;
 new ResizeObserver(()=>{
  if(!historyDialogScrollFrame)historyDialogScrollFrame=requestAnimationFrame(()=>{historyDialogScrollFrame=0;const hint=el('historyDialogScroll'),hidden=historyTableWrap.scrollWidth<=historyTableWrap.clientWidth;if(hint.hidden!==hidden)hint.hidden=hidden});
 }).observe(historyTableWrap);
 el('closeHistoryResult').onclick=()=>el('historyResultDialog').close();
 for(const id of ['workspacePrediction','workspaceFree'])el(id).addEventListener('click',()=>{if(active)deactivate()},{capture:true});
 el('historyOffice').onchange=()=>{
  const selected=el('historyOffice').value;
  const year=updateYearOptions(selected);
  if(['president','governor'].includes(selected)){activatePresidential(year,selected);return}
  if(selected==='provincial-council'){activateProvince();return}
  if(selected==='national-assembly'){activateAssembly(year);return}
  if(selected==='legislative'){activateLegislative(year);return}
  activateLocalYear(year,selected);
 };
 el('historyYear').onchange=()=>{
  if(['president','governor'].includes(el('historyOffice').value))activatePresidential(Number(el('historyYear').value),el('historyOffice').value);
  if(el('historyOffice').value==='provincial-council')activateProvince();
  if(el('historyOffice').value==='national-assembly')activateAssembly(Number(el('historyYear').value));
  if(el('historyOffice').value==='legislative')activateLegislative(Number(el('historyYear').value));
  if(!['president','governor','legislative','national-assembly','provincial-council'].includes(el('historyOffice').value))activateLocalYear(Number(el('historyYear').value));
 };
 if(el('historyElectorate'))el('historyElectorate').onchange=()=>{electorate=el('historyElectorate').value;legislativeFocus='';townFocus='';if(legislativeMode){legislativeBallot=electorate;scale=ballotLevels(legislativeYear,legislativeBallot).some(([id])=>id===scale)?scale:'county';legislativeFocus='';townFocus='';if(allLegislative()&&!legislativeTownView())metric='party'}resultPage=0;switchMode();render()};
 el('historyCounty').onchange=()=>{if(villageLayerRequested){setVillageRange({county:el('historyCounty').value});return}county=el('historyCounty').value;legislativeFocus='';townFocus='';if(!legislativeMode&&kind==='township'&&county)scale='town';if(!legislativeMode&&kind==='council'&&scale!=='town')scale=county?'district':'county';if(legislativeMode&&!legislativeTownView()&&county)scale=provinceMode()||assembly1996Mode()?'district':'county';resultPage=0;switchMode();render()};
 el('historyMetric').onchange=()=>{metric=el('historyMetric').value;render()};
 el('historyParty').onchange=()=>{selectedParty=el('historyParty').value;render()};
 el('historySearch').oninput=()=>{resultPage=0;if(currentResult)showRows(currentResult)};
 if(el('historyResultParty'))el('historyResultParty').onchange=()=>{resultPage=0;if(currentResult)showRows(currentResult)};
 el('historyPrev').onclick=()=>{if(!currentResult||resultPage<=0)return;resultPage--;showRows(currentResult)};
 el('historyNext').onclick=()=>{if(!currentResult||el('historyNext').disabled)return;resultPage++;showRows(currentResult)};
 el('historyScale').onchange=()=>{villageLayerRequested=el('historyScale').value==='village';if(villageLayerRequested){const all=legislativeMode?legislativeOffice==='legislative':!presidentialMode&&kind==='council';if(all||councilTownView()&&['party','candidate'].includes(metric))window.HistoryVillages?.restore({...window.HistoryVillages.route(),...(all?{villageBallot:'all',villageDistrict:''}:{}),...(['party','candidate','share','votes'].includes(metric)?{villageMetric:metric}:{})});render();window.dispatchEvent(new Event('site-route-change'));return}if(window.HistoryVillages?.getState&&kind==='council'&&!legislativeMode&&el('historyScale').value==='town'&&document.body.classList.contains('village-history-mode')){const m=window.HistoryVillages.getState().metric;if(['party','candidate'].includes(m))metric=m}if(document.body.classList.contains('village-history-mode')&&el('historyScale').value==='town'&&window.HistoryVillages?.getState().ballot==='all'){if(legislativeMode&&legislativeOffice==='legislative')legislativeBallot='all';else if(kind==='council'&&!legislativeMode)electorate='all'}window.HistoryVillages?.deactivate();resultPage=0;scale=el('historyScale').value;legislativeFocus='';townFocus='';if(legislativeMode){el('historyCounty').value=county}switchMode();render()};
 if(el('historyFocus'))el('historyFocus').onchange=()=>{legislativeFocus=el('historyFocus').value;townFocus='';resultPage=0;switchMode();render()};
 el('historyCandidateScope').onchange=()=>{candidateScope=el('historyCandidateScope').value;render()};
 el('historyCandidate').onchange=()=>{selectedCandidate=el('historyCandidate').value;render()};
 for(const n of COUNTY_ORDER)el('historyCounty').add(new Option(n,n));
 const defaultDistrictSearch=el('districtTableSearch').oninput;
 el('districtTableSearch').oninput=event=>{if(active&&kind==='council')renderHistoryDistrictReference();else defaultDistrictSearch?.(event)};
 const defaultDistrictDownload=el('downloadDistrictTable').onclick;
 el('downloadDistrictTable').onclick=event=>{if(!active||kind!=='council')return defaultDistrictDownload?.(event);const lines=[['县市','选区','类别','选区范围','应选名额','妇保名额','地图匹配'],...districtMetadata.filter(d=>(!county||norm(d.county)===county)).map(d=>[norm(d.county),d.name,DistrictCore.identityName(d),mainlandTerms(councilScopeText(d)),d.seats,sharedWomenText(d.womenReservedGroup)||d.womenReserved,d.mapAvailable===false||unmatchedDistricts.has(norm(d.county)+'|'+d.electorate+'|'+d.number)?'未匹配':'已匹配'])];const blob=new Blob(['\uFEFF'+lines.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=yearLabel().replaceAll('/','_')+'议员选区范围与名额.csv';a.click();URL.revokeObjectURL(url)};
 const formerReturn=el('returnTaiwanMap').onclick;el('returnTaiwanMap').onclick=()=>{if(!active)return formerReturn?.();returnCountyOverview()};
 const formerParent=el('returnParentMap').onclick;el('returnParentMap').onclick=()=>{if(!active)return formerParent?.();returnHistoryParent()};
 const defaultColor=fillColor;fillColor=function(feature){
  if(!active)return defaultColor(feature);
  const status=historicalStatus(feature);if(['no-election','no-category','missing','unresolved','zero-votes','partial-seats'].includes(status))return mapStatusFill(status);
  if(status==='vote-tie'){const r=mapResultRegion(feature),value=metric==='votes'?r.voteLeaders[0].votes:r.share;const colors=[...new Map(r.voteLeaders.map(v=>{const color=tone(presidentialMode?ticketMapColor(v.party,v.name):partyColor(v.party),value,currentResult.range);return [color,{id:v.party,color}]})).values()];return colors.length===1?colors[0].color:seatTiePatternFill(colors)}
  if(oldRegionalCountyVote()&&(!allLegislative()||feature.electorate==='regional'))return mapResultRegion(feature)?.party?partyColor(mapResultRegion(feature).party):'#edf1e9';
  if(regionalCountySummary()&&feature.electorate==='regional'||townshipCountySummary()){if(metric==='seats'){const n=currentResult?.countySeats.get(feature.county||feature.name)?.get(selectedParty)||0;return tone(partyColor(selectedParty),n,currentResult.seatRange)}return countySeatFill(feature.county||feature.name)}
  if(allLegislative()){if(feature.unresolvedHistorical)return '#cbd3ce';const region=currentResult?.regions.get(featureKey(feature));if(feature.electorate==='regional'&&legislativeYear<2008&&!legislativeTownView())return '#f0f3ed';return region?.party?(voteMetric()?tone(partyColor(region.party),metric==='votes'?region.top?.votes||0:region.share,currentResult.range):partyColor(region.party)):'#edf1e9'}
  if(allCouncil()&&!county&&!councilTownView()&&metric==='party'){const counts=currentResult?.panelSeats.get(feature.electorate+'|'+feature.county);const leaders=counts?seatTieLeaderColors(counts,partyColor):[];return leaders.length>1?seatTiePatternFill(leaders):leaders[0]?.color||'#edf1e9'}
  // Qianzhen was divided at village level in 2008–2016. Never attribute
  // its unresolved whole-town geometry to either constituency's winner.
  if(feature.unresolvedHistorical)return '#cbd3ce';
  if(metric==='seats'&&currentResult){
   const counts=allCouncil()&&!county?currentResult.panelSeats.get(feature.electorate+'|'+feature.county):county?currentResult.regions.get(featureKey(feature))?.partyCounts:currentResult.countySeats.get(feature.county);
   if(!counts)return '#edf1e9';
   const seats=counts.get(selectedParty)||0;return tone(partyColor(selectedParty),seats,currentResult.seatRange);
  }
  if(nationwideHistoricalSeatColors())return countySeatFill(feature.county||feature.name);
  if(presidentialMode){
   const result=currentResult?.regions.get(featureKey(feature));
   if(!result?.top)return '#edf1e9';
   const color=ticketMapColor(result.party,result.top.name);
   return metric==='party'?color:tone(color,metric==='votes'?result.top.votes||0:result.share,currentResult.range);
  }
  if(kind==='council'&&!councilTownView()&&metric==='party')return featurePresentation(feature).fill;
  if(legislativeMultiView())return featurePresentation(feature).fill;
  if(legislativeMode&&(metric==='party'||metric==='candidate')){
   const local=currentResult?.regions.get(featureKey(feature));
   return local?.party?partyColor(local.party):'#edf1e9';
  }
  if(noElection(feature))return '#ffffff';
  const region=currentResult?.regions.get(featureKey(feature));
  return !region?'#edf1e9':!voteMetric()&&region.tie?seatTiePatternFill(seatTieLeaderColors(region.partyCounts,partyColor)):region.party?tone(partyColor(region.party),metric==='votes'?region.top?.votes||0:region.share,currentResult.range):'#edf1e9';
 };
 const defaultDetail=regionDetail;regionDetail=function(feature){if(!active)return defaultDetail(feature);if(noElection(feature))return yearLabel()+'年本区域不举行乡镇市区长选举';if(historicalStatus(feature)==='no-election')return '本区域无该类型选举';if(historicalStatus(feature)==='no-category')return '该类型选举范围待核';if(historicalStatus(feature)==='zero-votes')return '已收录票数为0；得票率不适用，无得票领先者';if(historicalStatus(feature)==='partial-seats'){const c=councilFeatureSeatCoverage(feature,currentResult);return '席次待核：已收录 '+c.known+' 席'+(c.expected===null?'':'／已知应选 '+c.expected+' 席')+'；暂不判断完整席次分布';}if(HistoryCore.historicalBoundaryStatus(feature)==='unresolved')return (feature.historicalBoundaryNote||'历史选区范围或边界尚待核实')+' · 当选及得票资料请查结果表';if(historicalStatus(feature)==='vote-tie'){const r=mapResultRegion(feature);return (r.voteLeaders[0].partyAggregate?'政党得票并列':'最高票并列')+' · '+r.voteLeaders.map(v=>v.partyAggregate?v.party:displayedCandidateName(v)+'（'+v.party+'）').join('、')+' · 各 '+r.voteLeaders[0].votes.toLocaleString('zh-CN')+' 票 · '+historyShareText(r.share)}if(!legislativeMode&&!presidentialMode&&kind==='township'){
   const name=feature.county||feature.name,pending=currentResult?.rows.some(r=>r.judicial_result_pending===true&&r.county===name);
   if(townshipCountySummary()&&pending){const counts=currentResult.countySeats.get(name),known=counts?[...counts.values()].reduce((n,v)=>n+v,0):0;return '尖石乡司法终审后重行公告待核；本县已收录 '+known+' 席，不代表完整当选席次。点击县市查看选区'}
   if(mapResultRegion(feature)?.judicialResultPending)return '司法终审已核三人票数，原当选无效；新当选公告及最终有效票待核。点击查看初次开票对照';
  }if(oldRegionalCountyVote()&&(!allLegislative()||feature.electorate==='regional')){const r=mapResultRegion(feature);return r?.top?(r.top.partyAggregate?r.top.party+'（同党得票合计）':r.top.name+'（'+r.top.party+'）')+' · '+r.top.votes.toLocaleString('zh-CN')+'票 · '+historyShareText(r.share):'暂无该县市已核实得票'}if(townshipCountySummary()||regionalCountySummary()&&(!allLegislative()||feature.electorate==='regional')){const counts=currentResult?.countySeats.get(feature.county||feature.name);return counts?.size?[...counts].sort((a,b)=>b[1]-a[1]).map(([p,n])=>p+' '+n+'席').join('、')+' · 点击县市查看选区':'暂无可核实的当选席次'}if(legislativeMode&&(metric==='candidate'||usesPartyAggregate())&&(!allLegislative()||legislativeTownView()||feature.electorate!=='regional')){const r=mapResultRegion(feature);return r?.top?(r.top.partyAggregate?r.top.party+'（同党得票合计）':r.top.name+'（'+r.top.party+'）')+' · '+r.top.votes.toLocaleString('zh-CN')+'票 · '+historyShareText(r.share):'暂无该地区已核实得票'}if(allLegislative()){const region=currentResult?.regions.get(featureKey(feature));return feature.electorate==='regional'&&!legislativeTownView()&&region?.partyCounts.size?'当选结果 · '+[...region.partyCounts].map(([p,n])=>p+' '+n+'席').join('、'):region?.top?region.top.name+' · '+region.top.votes.toLocaleString('zh-CN')+'票 · '+historyShareText(region.share):'暂无该地区已核实数据'}if(allCouncil()&&!county&&!councilTownView()){const counts=currentResult?.panelSeats.get(feature.electorate+'|'+feature.county);return counts?.size?[...counts].map(([p,n])=>p+' '+n+'席').join('、'):'暂无该类别当选席次'}if(metric==='seats'){const counts=county?currentResult?.regions.get(featureKey(feature))?.partyCounts:currentResult?.countySeats.get(feature.county);return counts?selectedParty+' · '+(counts.get(selectedParty)||0)+'席':'暂无该层级数据'}if(nationwideHistoricalSeatColors()){
   const leader=countySeatLeader(feature.county||feature.name);
   if(!leader.counts)return '本县市无可核实的当选席次';
   const detail=[...leader.counts].sort((a,b)=>b[1]-a[1]).map(([party,seats])=>party+' '+seats+'席').join('、');
   return(leader.tied?'当选席次并列最多':leader.party+'当选席次最多')+' · '+detail;
  }
  if(kind==='council'&&!councilTownView()&&metric==='party')return featurePresentation(feature).tooltip;if(legislativeMultiView())return featurePresentation(feature).tooltip;if(historyOverview()&&kind!=='township'){return '点击查看'+feature.county+yearLabel()+'年结果'}if(noElection(feature))return yearLabel()+'年本区域不举行乡镇市区长选举';const region=currentResult?.regions.get(featureKey(feature));if(voteMetric())return region?.top?region.top.name+' · '+(metric==='votes'?region.top.votes.toLocaleString('zh-CN')+'票 · '+historyShareText(region.share):historyShareText(region.share)+' · '+region.top.votes.toLocaleString('zh-CN')+'票'):'暂无该候选人得票数据';if(areaLeading())return region?.top?region.top.name+' · 得票领先 · '+region.top.votes.toLocaleString('zh-CN')+'票 · '+historyShareText(region.share)+(feature.historicalBoundaryNote?' · '+feature.historicalBoundaryNote:''):'暂无本地区得票资料';return !region?'历史数据未匹配':region.tie?'各党当选席次并列':region.party+' · '+region.seatCount+'席'};
 // Retain a visible approximation warning on hover and accessible map labels.
 const historicalDetail=regionDetail;regionDetail=function(feature){let detail=historicalDetail(feature);
  if(active&&voteMetric()&&currentResult?.range){
   const r=mapResultRegion(feature),v=metric==='votes'?(r?.top?.votes??r?.voteLeaders?.[0]?.votes):r?.share;
   if(Number.isFinite(v)&&!feature.unresolvedHistorical&&detail.includes('票'))detail+=' · '+ElectionCore.band('#147d68',v,currentResult.range.min,currentResult.range.max,metric).label;
  }
  if(!active||HistoryCore.historicalBoundaryStatus(feature)!=='approximate')return detail;const note=feature.historicalBoundaryNote||(feature.referenceDate?'按 '+feature.referenceDate+' 村里参考图合并':'历史行政区轮廓为近似重建');return detail.includes(note)?detail:detail+' · '+note;};
 const defaultPushHistory=pushHistory;pushHistory=function(){if(!active)return defaultPushHistory()};
 const defaultPaint=paint;paint=function(feature){if(!active)return defaultPaint(feature);if(scale==='town'&&!county){county=feature.county||feature.name;legislativeFocus='';townFocus='';el('historyCounty').value=county;switchMode();render();return}if(allLegislative()){if(legislativeTownView()){openHistoryRegion(feature);return}if(!county){county=feature.county;el('historyCounty').value=county;switchMode();render();return}openHistoryRegion(feature);return}if(legislativeMode){
   if(legislativeTownView()&&!county){county=feature.county;legislativeFocus='';townFocus='';el('historyCounty').value=county;switchMode();render();openHistoryRegion(feature);return}
   if(!county){county=feature.county;scale=legislativeBallot==='regional'?'district':'county';legislativeFocus='';townFocus='';el('historyCounty').value=county;switchMode();render();return}
   if(legislativeBallot==='regional'&&scale==='county'){scale='district';legislativeFocus=feature.name;switchMode();render();openHistoryRegion(feature);return}
   if(legislativeBallot!=='regional'&&scale==='county'){scale='town';legislativeFocus='';townFocus='';switchMode();render();return}
   openHistoryRegion(feature);return
  }if(historyOverview()){
   const nextCounty=feature.county||feature.name;
   if(archivedCouncil()&&nextCounty==='金门县')return toast('金门县议员选举的完整候选人得票明细待补');
   county=nextCounty;if(kind==='township')scale='town';if(kind==='council')scale='district';el('historyCounty').value=county;switchMode();render()
  }else openHistoryRegion(feature)};
 const defaultSaveState=projectStateForSave;projectStateForSave=function(){return active&&savedMapScope?copyMapAppearance(clone(savedMapScope),state):defaultSaveState()};
 const defaultRender=render;render=function(){if(!active||villageLayerRequested||window.HistoryEarlyWorkspace?.active?.()||!partialTownship()){const partial=el('historyPartialTownshipReturns');if(partial)partial.hidden=true}if(active&&window.HistoryEarlyWorkspace?.villageActive?.()){window.HistoryEarlyWorkspace.renderVillage();return}if(active&&villageLayerRequested&&data){renderVillageLayer();return}if(!villageLayerRequested)window.HistoryVillages?.deactivate();if(active&&window.HistoryEarlyWorkspace?.active())return window.HistoryEarlyWorkspace.refreshAppearance();if(active&&data){syncLocalReference();delete el('legend').dataset.historyBox;syncHistoryControls();syncVillageLevel();syncTownFocusControl();renderPartialTownshipReturns();currentResult=analyze()}defaultRender();if(active){update();syncVillageLevel();for(const id of ['workspacePrediction','workspaceFree']){el(id).classList.remove('active');el(id).setAttribute('aria-pressed','false')}}};
 const defaultLegendBox=legendBox;legendBox=function(spec){
  const historyBox=active&&el('legend')?.dataset.historyBox;
  if(historyBox&&state.legend.show){const [x,y,width,height]=historyBox.split(',').map(Number);return{x,y,width,height}}
  return defaultLegendBox(spec);
 };
 const defaultFooter=furnitureFooterHeight;furnitureFooterHeight=function(){
  if(!active||!currentResult||!state.legend.show)return defaultFooter();
  return Math.max(defaultFooter(),legendHeight(currentResult)+50);
 };
 const defaultPreparedExport=preparedExportSvg;preparedExportSvg=function(){
  if(active&&(villageLayerRequested||window.HistoryEarlyWorkspace?.villageActive?.()))return window.HistoryVillages.preparedSvg(state.exportSettings);
  if(!active)return defaultPreparedExport();
  if(!recordsInView().length)throw Error('当前范围尚未载入'+yearLabel()+'历史得票数据，无法导出地图');
  const oldTitle=state.title;state.title=yearLabel()+' '+officeTitle()+'选举结果 · '+(county||wholeScope());
  try{return defaultPreparedExport()}finally{state.title=oldTitle}
 };
})();
