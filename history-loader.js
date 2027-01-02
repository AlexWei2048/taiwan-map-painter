'use strict';
(function(root,factory){
 const api=factory();
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.HistoryLoader=api.createHistoryLoader({
  preloadScripts:api.domScriptPreloader(document),
  loadStyle:api.domStyleLoader(document),
  loadScript:api.domScriptLoader(document),
  getView:()=>root.History2022View,
  getCandidates:()=>root.HistoryLegislativeCandidates,
  getByElectionCore:()=>root.HistoryByElectionCore,
  fetchByElection:(url,options)=>root.fetch(url,options)
 });
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const HISTORY_STYLES=['history-legislative.css','history-early-workspace.css','history-villages.css'];
 const HISTORY_SCRIPTS=[
  'assets/party-logos-archive.js','assets/polygon-clipping-0.15.7.min.js','history-town-geometry.js','history-core.js','history-export-core.js','history-query-cache.js','history-presidential-turnout.js',
  'history-presidential.js','history-governor.js','history-provincial-council.js','history-national-assembly.js','history-assembly-1996.js','history-legislative.js','history-legislative-party.js',
  'history-legislative-turnout.js','history-legislative-data.js','history-local.js',
  'history-village-core.js','history-villages.js','history-workspace.js','history-2022.js','history-early-mayor-map.js','history-early-seat-map.js','history-early-local-archive.js','history-coverage.js','history-compare-import.js','history-compare.js','history-observation-core.js','history-candidate-archive.js','history-observation-ui.js','history-early-workspace.js'
 ];
 const LEGISLATIVE_CANDIDATES='assets/history-legislative-candidates.js';
 const TREND_SCRIPTS=['history-trends.js','history-trend-summary.js','history-trends-ui.js'];
 const versions={'history-assembly-1996.js':'20261205-assembly96-minority-gender1','history-national-assembly.js':'20261205-assembly96-yearguard3','history-provincial-council.js':'20261205-provincial-identity2','history-governor.js':'20261205-integration1','history-town-geometry.js':'20261204-historical-boundaries1','assets/polygon-clipping-0.15.7.min.js':'0.15.7','history-legislative-party.js':'20261130-list-ages1-party-list2024-full-roman-names-v1','history-query-cache.js':'20261127-usability18','history-export-core.js':'20261130-trend-map-export2','history-legislative-turnout.js':'20261201-lienchiang-plains-reconciled','assets/history-legislative-candidates.js':'20261206-incumbency-followup1','history-legislative-data.js':'20261204-overview-scope6','history-compare.js':'20261203-usability3','history-compare-import.js':'20261202-archive-import2','history-coverage.js':'20261205-provincial-direct-byelection1','history-observation-core.js':'20261205-office-scope1','history-observation-ui.js':'20261205-office-scope1','history-core.js':'20261206-legacy-district-zero1','history-legislative.css':'20261130-trend-map-export2','history-legislative.js':'20261204-historical-boundaries2','history-trends-ui.js':'20261204-chart-party-order1','history-trends.js':'20261204-allseats7','history-trend-summary.js':'20261126-performance-v102','history-presidential.js':'20261201-final-national-turnout1','history-presidential-turnout.js':'20261201-final-national-turnout1','history-local.js':'20261205-hsinchu-council-scope1','history-workspace.js':'20261205-office-scope1','history-2022.js':'20261205-office-scope1'};
 Object.assign(versions,{'history-2022.js':'20261212-village-scope-v1','history-workspace.js':'20261212-village1','history-observation-ui.js':'20261212-village1','history-village-core.js':'20261212-village-scope-v1','history-villages.js':'20261212-map-index-v5','history-villages.css':'20261212-map-index-v5'});
 Object.assign(versions,{'history-by-election-core.js':'20261205-penghu-chronicle1','history-by-election-ui.js':'20261205-unified-map1','history-by-election.css':'20261204-by-map-readable1'});
 Object.assign(versions,{'history-coverage.js':'20261205-catalog1','history-workspace.js':'20261205-catalog1','history-2022.js':'20261205-catalog1','history-observation-ui.js':'20261205-catalog1'});
 Object.assign(versions,{'history-candidate-archive.js':'20261205-assembly1991-search1','history-observation-ui.js':'20261205-candidate-archive1','history-coverage.js':'20261205-candidate-archive1'});
 Object.assign(versions,{'history-early-mayor-map.js':'20261205-early-mayor1','history-coverage.js':'20261205-early-mayor1','history-candidate-archive.js':'20261205-early-mayor1'});
 Object.assign(versions,{'history-early-seat-map.js':'20261205-early-leg1','history-coverage.js':'20261205-early-leg1','history-candidate-archive.js':'20261205-early-leg1'});
 Object.assign(versions,{'history-early-seat-map.js':'20261205-early-local1','history-early-local-archive.js':'20261205-early-local1','history-coverage.js':'20261205-early-local1','history-candidate-archive.js':'20261205-early-local1'});
 Object.assign(versions,{'history-coverage.js':'20261205-joint-catalog2','history-early-seat-map.js':'20261205-joint-catalog2'});
 Object.assign(versions,{'history-export-core.js':'20261205-archive-export1','history-early-mayor-map.js':'20261205-archive-export1','history-early-seat-map.js':'20261205-archive-export1'});
 Object.assign(versions,{'history-export-core.js':'20261205-provincial-evidence1','history-early-seat-map.js':'20261205-provincial-evidence1','history-candidate-archive.js':'20261205-provincial-evidence1'});
 Object.assign(versions,{'history-early-local-archive.js':'20261205-early-local-geography2','history-early-seat-map.js':'20261205-provincial-evidence2'});
 Object.assign(versions,{'history-export-core.js':'20261205-assembly91-bulletins1','history-early-seat-map.js':'20261205-assembly91-bulletins1','history-candidate-archive.js':'20261205-assembly91-bulletins1'});
 Object.assign(versions,{'history-coverage.js':'20261205-assembly91-quota-map1','history-early-seat-map.js':'20261205-assembly91-quota-map1'});
 Object.assign(versions,{'history-2022.js':'20261205-archive-year-entry1','history-workspace.js':'20261205-archive-year-entry1'});
 Object.assign(versions,{'history-coverage.js':'20261205-special-by-map1','history-early-seat-map.js':'20261205-special-by-map1'});
 Object.assign(versions,{'history-early-seat-map.js':'20261205-special-by-map2'});
 Object.assign(versions,{'history-assembly-1996.js':'20261205-incumbent-evidence1','history-coverage.js':'20261205-incumbent-evidence1'});
 Object.assign(versions,{'history-assembly-1996.js':'20261205-assembly-bulletin-review2','history-coverage.js':'20261205-assembly-bulletin-review2'});
 Object.assign(versions,{'history-early-local-archive.js':'20261205-taitung-single1','history-early-seat-map.js':'20261205-taitung-single1','history-coverage.js':'20261205-taitung-single1'});
 Object.assign(versions,{'history-early-workspace.js':'20261205-unified-early1','history-early-workspace.css':'20261205-unified-early1','history-2022.js':'20261205-unified-early1','history-workspace.js':'20261205-unified-early1','history-candidate-archive.js':'20261205-unified-early1','history-early-mayor-map.js':'20261205-unified-early1','history-early-seat-map.js':'20261225-provincial1989-initial-winners-v1','history-early-local-archive.js':'20261205-unified-early1'});
 Object.assign(versions,{'history-early-workspace.js':'20261205-early-rail-seat2','history-early-workspace.css':'20261205-early-rail-seat2','history-2022.js':'20261205-early-rail-seat2','history-workspace.js':'20261205-early-rail-seat2'});
 Object.assign(versions,{'history-early-workspace.js':'20261205-leg1989-panel-safe5'});
 Object.assign(versions,{'history-coverage.js':'20261206-nantou-yearbook1','history-local.js':'20261206-nantou-yearbook1'});
 Object.assign(versions,{'history-assembly-1996.js':'20261206-taipei-incumbency1','history-coverage.js':'20261206-taipei-incumbency1'});
 Object.assign(versions,{'history-coverage.js':'20261206-early-adjudication2','history-by-election-core.js':'20261206-joint-return1','history-by-election-ui.js':'20261206-joint-return1'});
 Object.assign(versions,{'history-assembly-1996.js':'20261207-incumbent-34','history-coverage.js':'20261207-incumbent-34'});
 Object.assign(versions,{'history-coverage.js':'20261207-pingtung-five-returns'});
 Object.assign(versions,{'history-local.js':'20261207-wanrong-scope1'});
 Object.assign(versions,{'history-coverage.js':'20261207-legislative1989-local-evidence1'});
 Object.assign(versions,{'history-coverage.js':'20261207-assembly96-registration-audit-dimension'});
 Object.assign(versions,{'history-local.js':'20261207-council8990-cycle1','history-early-local-archive.js':'20261207-council8990-cycle1','history-early-workspace.js':'20261207-council8990-cycle1','history-coverage.js':'20261207-council8990-cycle1'});
 Object.assign(versions,{'history-core.js':'20261207-rail-results2','history-early-workspace.js':'20261207-rail-results2','history-early-local-archive.js':'20261207-rail-results2','history-early-workspace.css':'20261207-rail-results2'});
 Object.assign(versions,{'history-by-election-ui.js':'20261207-rail-results2'});
 Object.assign(versions,{'history-core.js':'20261207-panel-scope1','history-2022.js':'20261207-panel-scope1','history-early-workspace.js':'20261207-panel-scope1'});
 Object.assign(versions,{'history-core.js':'20261207-accuracy-guards1','history-observation-core.js':'20261207-accuracy-guards1','history-compare.js':'20261207-accuracy-guards1'});
 Object.assign(versions,{'history-early-workspace.js':'20261207-overview-integrity1','history-workspace.js':'20261207-overview-integrity1','history-by-election-core.js':'20261214-lugu-gender1','history-by-election-ui.js':'20261207-overview-integrity1'});
 Object.assign(versions,{'history-2022.js':'20261207-zero-vote-map1'});
 Object.assign(versions,{'history-core.js':'20261207-seat-coverage1','history-workspace.js':'20261207-seat-coverage1','history-2022.js':'20261207-seat-coverage1'});
 Object.assign(versions,{'history-core.js':'20261207-township-scope1','history-workspace.js':'20261207-township-scope1','history-2022.js':'20261207-township-scope1'});
 Object.assign(versions,{'history-workspace.js':'20261207-scope-clarity1','history-by-election-ui.js':'20261207-scope-clarity1'});
 Object.assign(versions,{'history-core.js':'20261207-city-township-scope2','history-legislative.js':'20261207-boundary-confidence1','history-2022.js':'20261207-boundary-legend2'});
 Object.assign(versions,{'history-early-workspace.js':'20261207-early-party-scope2','history-by-election-ui.js':'20261207-boundary-guard2'});
 Object.assign(versions,{'history-observation-core.js':'20261207-observation-map-status1','history-observation-ui.js':'20261207-observation-map-status1'});
 Object.assign(versions,{'history-workspace.js':'20261207-rail-state1','history-by-election-ui.js':'20261207-by-route-scope1'});
 Object.assign(versions,{'history-core.js':'20261207-observation-scope2','history-observation-core.js':'20261207-observation-scope2','history-observation-ui.js':'20261207-observation-scope2','history-compare.js':'20261207-observation-scope2'});
 Object.assign(versions,{'history-early-workspace.js':'20261207-shared-map-scene1','history-early-workspace.css':'20261207-shared-map-scene1','history-by-election-ui.js':'20261207-shared-map-scene1'});
 Object.assign(versions,{'history-trends-ui.js':'20261215-party-five-percent2','history-trends.js':'20261215-party-five-percent2','history-trend-summary.js':'20261207-trend-csv9','history-legislative-turnout.js':'20261207-leg-local-profile7'});
  Object.assign(versions,{'history-coverage.js':'20261207-kinmen-council-ballot-isolation2'});
  Object.assign(versions,{'history-coverage.js':'20261207-kinmen-penghu-original2'});
 Object.assign(versions,{'history-legislative-turnout.js':'20261207-split-town2'});
 Object.assign(versions,{'history-national-assembly.js':'20261207-final-nominations1','history-candidate-archive.js':'20261207-final-nominations1','history-coverage.js':'20261207-combined-roster-geography4'});
 Object.assign(versions,{'history-coverage.js':'20261207-combined-assembly96-roster5'});
 Object.assign(versions,{'history-legislative.js':'20261207-statutory1998-quota1'});
 Object.assign(versions,{'history-local.js':'20261209-tainan-incumbency1'});
 Object.assign(versions,{'history-core.js':'20261208-result-legend1','history-2022.js':'20261208-result-legend1','history-by-election-ui.js':'20261208-result-legend1','history-early-workspace.js':'20261208-result-legend1'});
 Object.assign(versions,{'history-by-election-ui.js':'20261208-by-legend-dock1','history-by-election.css':'20261208-by-legend-dock1'});
 Object.assign(versions,{'history-2022.js':'20261209-district-town-detail1','history-by-election-ui.js':'20261209-district-town-detail1'});
 Object.assign(versions,{'history-assembly-1996.js':'20261208-taipei-incumbency2','history-coverage.js':'20261209-assembly-by-local2'});
 Object.assign(versions,{'history-assembly-1996.js':'20261217-assembly96-historical-town-labels1'});
 Object.assign(versions,{'history-early-workspace.js':'20261211-early-layout-isolation1'});
 Object.assign(versions,{'history-2022.js':'20261211-election-scope1','history-core.js':'20261211-election-scope1'});
 Object.assign(versions,{'history-core.js':'20261211-council-scope-evidence1'});
 Object.assign(versions,{'history-core.js':'20261212-grouped-results1','history-villages.js':'20261212-grouped-results1','history-villages.css':'20261212-grouped-results1','history-legislative.css':'20261212-grouped-results1','history-early-workspace.js':'20261212-grouped-results1','history-by-election-ui.js':'20261212-grouped-results1'});
 Object.assign(versions,{'history-village-core.js':'20261212-map-nav-ties1','history-villages.js':'20261212-map-nav-ties1','history-villages.css':'20261212-map-nav-ties1','history-export-core.js':'20261212-map-nav-ties1','history-early-workspace.js':'20261212-map-nav-ties1'});
 Object.assign(versions,{'history-villages.js':'20261212-village-layout2','history-village-core.js':'20261212-village-layout2','history-villages.css':'20261212-village-layout2','history-export-core.js':'20261212-village-layout2'});
 for(const file of ['history-2022.js','history-villages.js','history-villages.css','history-early-workspace.js','history-coverage.js','history-compare.js','history-observation-ui.js','history-by-election-ui.js','history-export-core.js'])versions[file]='20261212-bands-audit1';
 Object.assign(versions,{'history-villages.js':'20261212-historical2','history-village-core.js':'20261212-historical1','history-villages.css':'20261212-accessible-controls1','history-export-core.js':'20261212-shared-legend1'});
 // The semantic history remains in versions; use the exact content revision for this growing asset URL.
 const coverageContentRevision='coverage-d85f9d70dbe2ec9eb65b726c2f52394b9e4b49cf';
 const tagged=path=>path+(path.includes('?')?'&':'?')+'v='+(path==='history-coverage.js'?coverageContentRevision:(versions[path]||'20261126-merged-layout-v97'));
 // Preload downloads in parallel; the existing sequential loader retains execution order and retry semantics.
 function domScriptPreloader(document){return paths=>{for(const path of paths){const href=tagged(path);if(document.querySelector('link[data-history-preload="'+href+'"]')||document.querySelector('script[data-history-asset="'+path+'"]'))continue;const link=document.createElement('link');link.rel='preload';link.as='script';link.href=href;link.dataset.historyPreload=href;link.onerror=()=>link.remove();document.head.append(link)}}}
 function domStyleLoader(document){return href=>new Promise((resolve,reject)=>{
  const selector='link[data-history-asset="'+href+'"]',existing=document.querySelector(selector);
  if(existing){if(existing.dataset.loaded==='true')return resolve();existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}
  const link=document.createElement('link');link.rel='stylesheet';link.href=tagged(href);link.dataset.historyAsset=href;
  link.onload=()=>{link.dataset.loaded='true';resolve()};link.onerror=()=>{link.remove();reject(Error('历史样式载入失败：'+href))};document.head.append(link)
 })}
 function domScriptLoader(document){return src=>new Promise((resolve,reject)=>{
  const selector='script[data-history-asset="'+src+'"]',existing=document.querySelector(selector);
  if(existing){if(existing.dataset.loaded==='true')return resolve();existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}
  const script=document.createElement('script');script.src=tagged(src);script.dataset.historyAsset=src;
  script.onload=()=>{script.dataset.loaded='true';resolve()};script.onerror=()=>{script.remove();reject(Error('历史资料载入失败：'+src))};document.body.append(script)
 })}
 Object.assign(versions,{'history-2022.js':'20261212-village-scope-v1','history-workspace.js':'20261212-village1','history-observation-ui.js':'20261212-village1'});
 Object.assign(versions,{'history-2022.js':'20261212-drilldown2','history-workspace.js':'20261212-drilldown2','history-early-workspace.js':'20261212-drilldown2','history-villages.js':'20261212-sidebar-center1','history-villages.css':'20261212-sidebar-center1','history-by-election-ui.js':'20261212-drilldown2'});
 for(const file of ['history-village-core.js','history-villages.js','history-villages.css','history-coverage.js'])versions[file]='20261212-unified2';
 for(const file of ['history-villages.js','history-villages.css','history-2022.js','history-by-election-ui.js'])versions[file]='20261212-linked1';
 Object.assign(versions,{'history-villages.js':'20261212-town-village-drill1','history-2022.js':'20261212-town-village-drill1'});
 Object.assign(versions,{'history-villages.js':'20261212-index-interaction1','history-villages.css':'20261212-index-interaction1'});
 for(const file of ['history-villages.js','history-2022.js','history-village-core.js','history-coverage.js'])versions[file]='20261212-notices5';
 versions['history-observation-ui.js']='20261213-overview-workbook1';
 versions['history-observation-core.js']='20261215-spectrum-scope2';
 for(const file of ['history-village-core.js','history-villages.js','history-villages.css','history-workspace.js','history-2022.js','history-early-workspace.js','history-by-election-ui.js'])versions[file]='20261213-canvas-legend-order3';
 versions['history-villages.js']='20261213-party-legend1';
 for(const file of ['history-core.js','history-2022.js','history-early-workspace.js','history-by-election-ui.js'])versions[file]='20261213-dropdown-reconcile1';
 for(const file of ['history-2022.js','history-villages.js','history-villages.css'])versions[file]='20261213-council-dual-map4';
 for(const file of ['history-2022.js','history-villages.js','history-early-workspace.js','history-by-election-ui.js'])versions[file]='20261213-adaptive-share1';
 for(const file of ['history-villages.js','history-village-core.js'])versions[file]='20261213-auto-legislative-legend3';
 for(const file of ['history-2022.js','history-workspace.js'])versions[file]='20261214-map-scope-results1';
 for(const file of ['history-2022.js','history-villages.js','history-by-election-ui.js','history-early-workspace.js'])versions[file]='20261214-map-appearance2';
 for(const file of ['history-2022.js','history-villages.js','history-by-election-ui.js','history-early-workspace.js'])versions[file]='20261214-home-insets1';
 Object.assign(versions,{'history-by-election-core.js':'20261218-chiayi-precinct1','history-by-election-ui.js':'20261218-chiayi-precinct1'});
 versions['history-by-election-ui.js']='20261220-2022-2023-village-table1';
 versions['history-villages.js']='20261214-inset-caption-band1';
 versions['history-coverage.js']='20261218-guishan1990-core1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]='20261214-fushan-split1';
 for(const file of ['history-villages.js','history-villages.css','history-2022.js'])versions[file]='20261214-village-shared-rail1';
 Object.assign(versions,{'history-candidate-archive.js':'20261214-candidate-spectrum1','history-observation-ui.js':'20261215-candidate-history2'});
 Object.assign(versions,{'history-observation-ui.js':'20261215-spectrum-scope2','history-compare.js':'20261215-spectrum-inline1','history-2022.js':'20261215-spectrum-inline1'});
 Object.assign(versions,{'history-candidate-archive.js':'20261219-1989-bulletins1','history-early-workspace.js':'20261219-1989-bulletins1','history-observation-core.js':'20261215-polling-date1','history-observation-ui.js':'20261215-polling-date1'});
 Object.assign(versions,{'history-core.js':'20261215-exact-candidate-order1','history-2022.js':'20261215-exact-candidate-order1'});
 Object.assign(versions,{'history-observation-ui.js':'20261215-cross-overview-trends1','history-observation-core.js':'20261215-cross-overview-trends1','history-workspace.js':'20261215-cross-overview-trends1','history-2022.js':'20261215-cross-overview-trends1'});
 Object.assign(versions,{'history-local.js':'20261215-lienchiang-tenure1','history-provincial-council.js':'20261219-provincial-regional-names1'});
 Object.assign(versions,{'history-local.js':'20261215-shared-quota1','history-2022.js':'20261215-shared-quota1'});
 versions['history-local.js']='20261218-south-ballot-control80';
 Object.assign(versions,{'history-legislative.js':'20261218-penghu-precinct1','history-2022.js':'20261218-penghu-precinct1'});
 Object.assign(versions,{'history-local.js':'20261218-lienchiang-precinct1','history-2022.js':'20261218-lienchiang-precinct1'});
 versions['history-legislative.js']='20261218-lienchiang-1998-precinct1';
 Object.assign(versions,{'history-assembly-1996.js':'20261218-lienchiang-assembly-precinct1','history-2022.js':'20261218-lienchiang-assembly-precinct1'});
 Object.assign(versions,{'history-legislative.js':'20261218-lienchiang-1995-precinct1','history-2022.js':'20261218-lienchiang-1995-precinct1'});
 versions['history-early-workspace.js']='20261219-1989-bulletins1';
 versions['history-legislative.js']='20261218-penghu-1998-precinct1';
 Object.assign(versions,{'history-legislative.js':'20261218-penghu-1992-four-towns1','history-local.js':'20261221-hsinchu-scope895'});
 versions['history-observation-ui.js']='20261219-yilan-executive-download1';
 Object.assign(versions,{'history-village-core.js':'20261219-datong-result-scope1','history-villages.js':'20261219-datong-result-scope1','history-observation-ui.js':'20261219-datong-result-scope1'});
 Object.assign(versions,{'history-core.js':'20261219-datong-notice-snapshot1','history-coverage.js':'20261220-election-levels2'});
 Object.assign(versions,{'history-village-core.js':'20261221-island-scope2','history-villages.js':'20261221-island-scope2'});
 Object.assign(versions,{'history-2022.js':'20261221-jianshi-judicial1','history-workspace.js':'20261221-jianshi-judicial1'});
 Object.assign(versions,{'history-by-election-core.js':'20261221-taoyuan-d2-legacy-labels1','history-by-election-ui.js':'20261221-taoyuan-d2-legacy-labels1','history-by-election.css':'20261220-oldtaichung-reference'});
 versions['history-coverage.js']='20261221-as91-initial-announcement-name';
 versions['history-early-seat-map.js']='20261221-yilan-assembly-1999-reference';
 Object.assign(versions,{'history-legislative.js':'20261221-taichung-central-reference1','history-2022.js':'20261221-taichung-central-reference1'});
 Object.assign(versions,{'history-villages.js':'20261221-yilan-807-reference1','history-village-core.js':'20261221-yilan-807-reference1'});
 versions['history-coverage.js']='20261221-juguang-electorate-source1';
 Object.assign(versions,{'history-by-election-core.js':'20261221-taichung-d5-1','history-by-election-ui.js':'20261221-taichung-d5-1'});
 Object.assign(versions,{'history-by-election-core.js':'20261221-fuxing-reference1','history-by-election-ui.js':'20261221-fuxing-reference1'});
 Object.assign(versions,{'history-by-election-core.js':'20261221-baisha-2020-village1','history-by-election-ui.js':'20261221-baisha-2020-village1'});
 versions['history-2022.js']='20261221-dated-ref2';
 // Current production asset versions must win over every historical override.
 Object.assign(versions,{'history-village-core.js':'20261222-east-coast-canonical1','history-villages.js':'20261222-east-coast-canonical1'});
 Object.assign(versions,{'history-coverage.js':'20261221-2020-local-originals'});
 Object.assign(versions,{'history-coverage.js':'20261221-chiayi639-v1','history-2022.js':'20261221-legacy-recount-chiayi1','history-workspace.js':'20261221-legacy-recount-chiayi1'});
 Object.assign(versions,{'history-coverage.js':'20261222-taipei1989-original-review1','history-village-core.js':'20261222-pingtung04-indigenous-v1','history-villages.js':'20261222-pingtung04-indigenous-v1'});
 Object.assign(versions,{'history-2022.js':'20261222-pingtung04-indigenous-v1','history-provincial-council.js':'20261222-kh94-minority-report-v1'});
 Object.assign(versions,{'history-village-core.js':'20261224-verified-indigenous-v8','history-villages.js':'20261224-verified-indigenous-v8','history-coverage.js':'20261224-verified-indigenous-v8','history-early-workspace.js':'20261223-official-town-v1','history-early-local-archive.js':'20261225-city-council1989-initial-votes-v1','history-early-mayor-map.js':'20261223-early-fields-v1-penghu89-nomination-mltn89'});
 Object.assign(versions,{'history-by-election-core.js':'20261223-kaohsiung2020-full-v1','history-by-election-ui.js':'20261223-kaohsiung2020-full-v1'});
 versions['history-local.js']='20261223-mayor-town-label-v1';
 versions['history-candidate-archive.js']='20261223-assembly169-variants-v1';
 Object.assign(versions,{'history-presidential.js':'20261225-president2004-judgment-v1','history-2022.js':'20261223-president2004-initial-v1'});
 versions['history-2022.js']='20261225-pingtung1994-derived-partial-v1';
 Object.assign(versions,{'history-early-workspace.js':'20261223-all-map-layout-v1','history-by-election-ui.js':'20261223-history-scope-fit1','history-villages.css':'20261223-all-map-layout-v1'});
 Object.assign(versions,{'history-by-election-core.js':'20261224-four-whole-groups-v1','history-by-election-ui.js':'20261224-four-whole-groups-v1'});
 Object.assign(versions,{'history-by-election-core.js':'20261224-yangmei-legacy-groups-v1','history-by-election-ui.js':'20261224-yangmei-legacy-groups-v1'});
 Object.assign(versions,{'history-village-core.js':'20261224-penghu-nantou-v1','history-villages.js':'20261224-penghu-nantou-v1'});
 Object.assign(versions,{'history-villages.js':'20261224-clean-map-notes-v1','history-villages.css':'20261224-clean-map-notes-v1','history-by-election-ui.js':'20261224-clean-map-notes-v1'});
 Object.assign(versions,{'history-villages.js':'20261224-export-scale-v2','history-export-core.js':'20261224-export-scale-v2','history-village-core.js':'20261224-four-office-maps-v1','history-early-workspace.js':'20261224-export-scale-v2','history-by-election-ui.js':'20261224-export-scale-v2'});
 Object.assign(versions,{'history-village-core.js':'20261224-wanli-zhongpu-notices-v1','history-villages.js':'20261224-wanli-zhongpu-notices-v1','history-by-election-core.js':'20261224-chiayi2006-scope-hold-v1-pingtung-by-winners-v1-taitung-lugu-winners-v1','history-by-election-ui.js':'20261224-wanli-zhongpu-notices-v1-taitung-lugu-winners-v1'});
 Object.assign(versions,{'history-local.js':'20261224-qigu1994-v1-guiren-v2-nantou-gender-v3-tainan-attend-v1-changhua-gender-v1-penghu1994-v1-hsinchu1994-township-v1-yilan1994-township-v1-pingtung1994-township-v1-tainan1994-township-v1-taichung1994-township-v1-chiayi1994-township-v1-taoyuan1994-township-v2-taitung1994-township-v1-yunlin1994-township-v1-dongyin1994-gender-v1-keelung1994-gender-v1-keelung1994-wu-baoyu-v1','history-coverage.js':'20261224-taoyuan2009-longtan-v1-pr172-v2-chiayi-nomination-v1-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-mayor1989-variants-v1-taoyuan1989-gender-v1','history-village-core.js':'20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-pingtung2009-single-v1-2020-zero-area-spur-v1-2018-zero-area-spur-v1-2018-rounded-spur-v1-matsu1992-group-v1-matsu1998-group-v1-hualien2008-shared-retrace-v1-hsinchu2026-six-v1-hsinchu777-baoshan-group-v1-nantou2008-retrace-v1-yilan2026-141-v1-2012-shared-retrace-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1','history-villages.js':'20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-matsu1992-group-v1-matsu1998-group-v1-hsinchu2026-six-v1-hsinchu777-baoshan-group-v1-yilan2026-141-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-taoyuan2014-kanglang-display-v1','history-candidate-archive.js':'20261225-pr96-incumbent-recommendations-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-pr168-southeast-v1','history-early-workspace.js':'20261225-pr96-incumbent-recommendations-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1'});
 Object.assign(versions,{'history-coverage.js':'20261224-taoyuan2009-longtan-v1-pr172-v2-chiayi-nomination-v1-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-mayor1989-variants-v1-taoyuan1989-gender-v1-kaohsiung1989-incumbency-v1-taipei1989-tenure-v1','history-early-local-archive.js':'20261225-city-council1989-initial-votes-v1-kaohsiung1989-incumbency-v1-taipei1989-tenure-v1-kaohsiung1989-initial-vote-correction-v1'});
 Object.assign(versions,{'history-assembly-1996.js':'20261225-assembly96-changhua-occupation-v1'});
 Object.assign(versions,{'history-assembly-1996.js':'20261225-assembly96-changhua-occupation-v1-assembly96-tainan-first-candidacy-v1','history-coverage.js':'20261224-taoyuan2009-longtan-v1-pr172-v2-chiayi-nomination-v1-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-mayor1989-variants-v1-taoyuan1989-gender-v1-kaohsiung1989-incumbency-v1-taipei1989-tenure-v1-assembly96-tainan-first-candidacy-v1'});
 Object.assign(versions,{'history-assembly-1996.js':'20261225-assembly96-changhua-occupation-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-assembly96-taichung-county-first-candidacy-v1-assembly96-pingtung-first-candidacy-v1','history-coverage.js':'20261224-taoyuan2009-longtan-v1-pr172-v2-chiayi-nomination-v1-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-mayor1989-variants-v1-taoyuan1989-gender-v1-kaohsiung1989-incumbency-v1-taipei1989-tenure-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-assembly96-taichung-county-first-candidacy-v1-assembly96-pingtung-first-candidacy-v1-kaohsiung1989-initial-vote-correction-v1'});
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-chiayi2024-rows1';
 versions['history-villages.js']+='-sanhe2024-tv63-v1';
 versions['history-villages.js']+='-town13-source1';
 versions['history-villages.js']+='-council-rows1-lanyu-partial-count-v1';
 versions['history-early-workspace.js']+='-penghu1989-station92-v1-penghu1989-printed-replay-v1';
 versions['history-villages.js']+='-township-unknown-candidate-v1';
 versions['history-candidate-archive.js']+='-pr291-chen-incumbent-v1-legislative1989-pr295-liu-incumbent-v1';
 for(const file of ['history-2022.js','history-coverage.js','history-local.js','history-workspace.js'])versions[file]+='-jianshi1998-final-partial-v1';
 versions['history-2022.js']+='-dialog-null-v2-pr414-partial-township-count-v1';
 versions['history-coverage.js']+='-yunlin2022-source-replay-v1-kinmen2018-source-replay-v1-taipei1989-tenure5-v1';
 versions['history-coverage.js']+='-kinmen2018-complete-council-source-v1';
 versions['history-coverage.js']+='-lienchiang2018-complete-council-source-v1';
 versions['history-coverage.js']+='-council2014-chiayi-city-complete-source-v1-council2014-hsinchu-city-complete-source-v1-council2014-keelung-complete-source-v1-council2014-yunlin-complete-source-v1';
 versions['history-coverage.js']+='-council2014-chiayi-county-complete-source-v1-council2014-changhua-complete-source-v1-council2014-nantou-complete-source-v1';
 versions['history-early-local-archive.js']+='-taipei1989-tenure5-v1';
 versions['history-coverage.js']+='-taipei1989-tenure3-v1-lienchiang2022-council-town-replay-v1-council-town-count-display-v1-penghu2022-council-town-replay-v1-pingtung1998-2002-council-town-replay-v1';
 versions['history-workspace.js']+='-township1994-overview-scope-v1';
 versions['history-coverage.js']+='-kh96-term-v1-assembly1996-nangan-partial-v1';
 versions['history-villages.js']+='-keelung2024-president-source-v1';
 versions['history-village-core.js']+='-taipei-newtaipei2020-stable5-v1';
 versions['history-villages.js']+='-taipei-newtaipei2020-stable5-v1';
 versions['history-assembly-1996.js']+='-kh96-term-v1';
 versions['history-local.js']+='-hsinchu1994-bridged-tenure6-v1-keelung1994-nonincumbent2-v1';
 versions['history-village-core.js']+='-2012-four-county-old-glyph65-v1-2012-yunlin-glyph25-v1-2008-metro-glyph60-v1-2009-central-glyph43-v1-2012-south-central-glyph25-v1-2008-central-glyph45-v1-2008-pingtung-wayao5-v1-2009-nantou-pingtung-glyph8-v1-2004-2005-central-glyph46-v1-2001-2002-central-glyph26-v1-1996-1998-central-glyph14-v1-1996-1998-local-glyph24-v1-1996-1998-metro-glyph10-v1-1995-2000-historical-glyph24-v1-1994-provincial-glyph22-v1-1992-taipei-glyph2-v1-1993-mayor-glyph11-v1-1995-2005-pingtung-wayao6-v1-1992-2002-pingtung-wayao9-v1-1993-pingtung-wayao1-v1-2004-pingtung-indigenous-wayao2-v1-2004-2005-west-north-glyph12-v1-2004-2005-regional-mayor-glyph8-v1-2005-assembly-party-glyph5-v1-2005-taipei-council-glyph3-v1-2005-central-council-glyph4-v1';
 versions['history-villages.js']+='-president2024-countyrefs60-v1-2012-four-county-old-glyph65-v1-2012-yunlin-glyph25-v1-2008-metro-glyph60-v1-2009-central-glyph43-v1-2012-south-central-glyph25-v1-2008-central-glyph45-v1-2008-pingtung-wayao5-v1-2009-nantou-pingtung-glyph8-v1-2004-2005-central-glyph46-v1-2001-2002-central-glyph26-v1-1996-1998-central-glyph14-v1-1996-1998-local-glyph24-v1-1996-1998-metro-glyph10-v1-1995-2000-historical-glyph24-v1-1994-provincial-glyph22-v1-1992-taipei-glyph2-v1-1993-mayor-glyph11-v1-1995-2005-pingtung-wayao6-v1-1992-2002-pingtung-wayao9-v1-1993-pingtung-wayao1-v1-2004-pingtung-indigenous-wayao2-v1-2004-2005-west-north-glyph12-v1-2004-2005-regional-mayor-glyph8-v1-2005-assembly-party-glyph5-v1-2005-taipei-council-glyph3-v1-2005-central-council-glyph4-v1';
 versions['history-coverage.js']+='-yilan2005-d8-post-election-v1-research-context-20261227-v1-yilan2005-link-year-guard-v2-legislative1989-march-notice-link-v1-mltn89-v1-tp-hc89-v1-kh8990-v1-mayor1989-rosters4-v1';
 versions['history-local.js']+='-yunlin1994-liao-career-v1-tainan1994-four-biographies-v1';
 versions['history-local.js']+='-dongshi-single-candidate-v1-quota-provenance-v8';
 versions['history-by-election-core.js']+='-research-context-20261227-v1-kinhu2003-notice-report-v1';
 versions['history-by-election-ui.js']+='-research-context-20261227-v1-later-service-witness-v1-legislative-original-notices-v1-chiayi1997-bulletin-replay-v1-taitung2000-council-archive-witness-v1';
 versions['history-by-election-core.js']+='-chiayi1997-bulletin-replay-v1-taitung2000-council-archive-witness-v1';
 versions['history-by-election-core.js']+='-archived-minutes-five-links-v1';
 for(const file of ['history-assembly-1996.js','history-coverage.js'])versions[file]+='-assembly96-yunlin-first-candidacy-v1-assembly96-nantou-single-term-v1-assembly96-tainan-current-occupation-v1';
 versions['history-coverage.js']+='-waipu1990-original-v1';
 versions['history-coverage.js']+='-taoyuan1990-longtan-daxi-reviewed-v1';
 versions['history-coverage.js']+='-kinmen2026-source-replay-v1-penghu2026-source-replay-v1-lanyu1990-inauguration-scan-v1-yilan1990-suao-toucheng-tenure7-v1-mayor2026-20-source-replay-v1';
 versions['history-provincial-council.js']+='-provincial1994-continuity-v1';
 versions['history-coverage.js']+='-provincial1994-continuity-v1';
 versions['history-coverage.js']+='-lienchiang2026-source-replay-v1';
 versions['history-coverage.js']+='-taipei2026-protected-mayor-name-v1';
 versions['history-coverage.js']+='-chiayi2026-source-replay-v1';
 versions['history-coverage.js']+='-chiayi-county2026-source-replay-v1';
 versions['history-coverage.js']+='-hsinchu-city2026-source-replay-v1';
 versions['history-coverage.js']+='-keelung-city2026-public-result-replay-v1';
 versions['history-coverage.js']+='-miaoli2026-public-incumbent-replay-v1';
 versions['history-coverage.js']+='-keelung2026-incumbent54-v1';
 versions['history-coverage.js']+='-nantou2026-public-result-incumbent4-v1';
 versions['history-coverage.js']+='-hualien2026-public-result-incumbent39-v1';
 versions['history-coverage.js']+='-yilan2026-workbook-incumbent30-v1';
 versions['history-coverage.js']+='-qingshui1990-tenure5-v1';
 versions['history-coverage.js']+='-hsinchu1990-term2-roster-v1';
 versions['history-coverage.js']+='-lienchiang1998-regional-source-replay-v1';
 versions['history-coverage.js']+='-daxi1990-museum-replay-v1';
 versions['history-2022.js']+='-2026-shared-quota-label-v1';
 for(const file of ['history-export-core.js','history-early-seat-map.js','history-early-mayor-map.js'])versions[file]+='-archive-map-furniture-v1';
 versions['history-early-seat-map.js']+='-assembly1991-list-quota-view-v1';
 versions['history-coverage.js']+='-provincial1998-archive-town-view-v1';
 for(const file of ['history-early-seat-map.js','history-coverage.js'])versions[file]+='-assembly-by-special-witness-view-v1';
 for(const file of ['history-assembly-1996.js','history-coverage.js'])versions[file]+='-assembly96-taipei-county-lin-service-v1';
 for(const file of ['history-assembly-1996.js','history-coverage.js'])versions[file]+='-assembly96-taipei-green-newcomers5-v1';
 versions['history-coverage.js']+='-miaoli2026-complete-original-source-v1';
 versions['history-coverage.js']+='-hualien2026-complete-original-source-v1-county-source-display-v1-keelung2026-complete-original-source-v1-hualien2026-protected-zheng-name-v1-nantou2026-complete-original-source-v1-yilan2026-complete-original-source-v1';
 versions['history-coverage.js']+='-taitung2026-original-candidate-workbooks23-v1';
 versions['history-coverage.js']+='-lienchiang2026-township-source-v1';
 versions['history-coverage.js']+='-taoyuan2026-fuxing-chief-source-v1';
 versions['history-coverage.js']+='-newtaipei2026-wulai-chief-source-v1';
 versions['history-coverage.js']+='-taichung2026-heping-chief-source-v1';
 versions['history-coverage.js']+='-archived-five-source-links-v1';
 for(const f of ['history-2022.js','history-coverage.js','history-core.js'])versions[f]+='-jianshi1998-third-court-vote-v1';
 versions['history-coverage.js']+='-changhua1994-gender-aggregate-v1';
 versions['history-coverage.js']+='-kaohsiung2026-indigenous-chief-source-v1';
 versions['history-village-core.js']+='-kh862-tongde-v1-taoyuan2005-council195-v1';versions['history-villages.js']+='-kh862-tongde-v1-taoyuan2005-council195-v1';
 for(const file of ['history-villages.js','history-observation-ui.js','history-early-workspace.js','history-compare.js'])versions[file]+='-spectrum-detail2';
 versions['history-2022.js']+='-jianshi1998-dialog-denominator-v1';
 versions['history-2022.js']+='-combined-dialog-scope-ballot-v1';
 versions['history-village-core.js']+='-mc2005-council61-v1';versions['history-villages.js']+='-mc2005-council61-v1';
 versions['history-village-core.js']+='-hsinchu2005-council22-v1';versions['history-villages.js']+='-hsinchu2005-council22-v1';
 for(const file of ['history-assembly-1996.js','history-coverage.js'])versions[file]+='-assembly96-nantou-wu-two-terms-v1';
 for(const file of ['history-local.js','history-coverage.js'])versions[file]+='-keelung1994-li-cifu-gender-v1';
 versions['history-coverage.js']+='-taitung2026-complete-original-source-v1';
 versions['history-village-core.js']+='-pttd2005-display68-v1';versions['history-villages.js']+='-pttd2005-display68-v1';
 versions['history-coverage.js']+='-hsinchu-county2026-complete-original-source-v1';
 versions['history-coverage.js']+='-yunlin2026-complete-original-source-v1';
 versions['history-coverage.js']+='-pingtung2026-complete-original-source-v1';
 versions['history-coverage.js']+='-kinmen2026-township-original-source-v1';
 versions['history-coverage.js']+='-penghu2026-township-original-source-v1';
 versions['history-coverage.js']+='-yilan2026-township-original-source-v1';
 versions['history-coverage.js']+='-taitung2026-township-original-source-v1';
 versions['history-village-core.js']+='-chiayi2009-county-glyph4-v1';versions['history-villages.js']+='-chiayi2009-county-glyph4-v1';
 versions['history-village-core.js']+='-chiayi2012-county-glyph4-v1';versions['history-villages.js']+='-chiayi2012-county-glyph4-v1';
 versions['history-village-core.js']+='-chiayi2008-county-glyph4-v1';versions['history-villages.js']+='-chiayi2008-county-glyph4-v1';
 versions['history-village-core.js']+='-chiayi0405-county-glyph4-v1';versions['history-villages.js']+='-chiayi0405-county-glyph4-v1';
 versions['history-village-core.js']+='-yuanlin-dafeng-v1';versions['history-villages.js']+='-yuanlin-dafeng-v1';
 versions['history-coverage.js']+='-mayor1989-eight-nominations-v1';versions['history-early-mayor-map.js']+='-mayor1989-eight-nominations-v1-local8990-v1';
 versions['history-coverage.js']+='-hualien2026-township-original-source-v1';
 versions['history-village-core.js']+='-yuanlin2008-dafeng-v1';versions['history-villages.js']+='-yuanlin2008-dafeng-v1';
 for(const file of ['history-villages.js','history-early-workspace.js','history-trends-ui.js','history-workspace.js','history-observation-ui.js','history-observation-core.js','history-2022.js'])versions[file]='20261229-atlas-'+versions[file];
 versions['history-trends-ui.js']+='-tooltip-pin1';
 versions['history-coverage.js']+='-yilan-original-1989-98-v1-provincial-kh-hc89-v1-hl89-turnout90-v1-nantou2026-township-original-source-v1-chiayi2026-township-original-source-v1';
 versions['history-early-seat-map.js']+='-provincial-kh-hc89-v1';
 versions['history-village-core.js']+='-yuanlin2009-dafeng-v1';
 versions['history-villages.js']+='-yuanlin2009-dafeng-v1';
 versions['history-coverage.js']+='-miaoli2026-township-original-source-v1';
 versions['history-coverage.js']+='-yilan1998-incumbency-note-v1-hsinchu2026-township-original-source-v1-changhua2026-township-original-source-v1-pingtung2026-township-original-source-v1-changhua2026-complete-original-source-v1-lienchiang1998-council-township-source-v1-hc-tc-rolls89-v1-tainan2026-complete-original-source-v1-kinmen1998-township-source-v1-kaohsiung2026-complete-original-source-v1-taipei2026-complete-original-source-v1-taoyuan2026-complete-original-source-v1-newtaipei2026-complete-original-source-v1-taichung2026-complete-original-source-v1-hualien2026-mayor-certified-recount-v1-yunlin2026-mayor-recount-original-v1-islands2024-legislative-source-v1-three-cities2024-legislative-source-v1-mayor2022-county-cec-source-v1-council2022-three-cec-source-v1-council2022-penghu-cec-source-v1-east2024-legislative-source-v1-central2024-legislative-source-v1-western2024-legislative-source-v1-north2024-split-legislative-source-v1-nantou1990-winner-gender-summary-v1-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1-westtown2022-cec-source-v1-southtown2022-cec-source-v1-metroindigenous2022-cec-source-v1-southtown2022-personal-glyph-audit-v1-mayor2018-twenty-two-source-v1-mayor2018-protected-wei-v1-nantou2022-tascukan-protected-glyph-v1-islandtownship2018-cec-source-v1-ruraltownship2018-cec-source-v1-westerntownship2018-cec-source-v1-chiayi-city2022-council-three-source-v1-mayor2014-four-county-source-v1-mayor2014-east-four-county-source-v1-mayor2014-north-five-county-source-v1-mayor2014-south-three-county-source-v1-mayor2014-metro-six-source-v1-islands2020-legislative-four-ballots-source-v1';
 versions['history-village-core.js']+='-miaoli2012-toufen-three-v1-hsinchu-city2012-north-group-v1-banqiao2005-council125-v1-ruifang2005-mayor30-v1-sanchong2005-township118-v1-zhonghe2005-assembly89-v1-banqiao2005-mayor125-v1-ruifang2005-council30-v1-sanchong2005-assembly118-v1-banqiao2005-township125-v1-banqiao2005-assembly125-v1-zhonghe2005-township89-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1-mc2005-township61-v1-fengshan2005-township74-v1-yunlin2005-township93-v1-nantou-hualien2005-township117-v1-taichung-pingtung2005-township178-v1-tainan2005-township78-v1-keelung2026-indigenous-official-village117-v1-taoyuan2005-mayor262-v1-fengshan2005-mayor-council148-v1-kaohsiung2005-township71-v1-ntp2026-ordinary-ris-code-v1-kaohsiung2005-exec71-v1-tn2026-indigenous-ris-code-v1-ris2026-taipei-official-village911-v1-ris2026-taoyuan-official-village1058-v1-ris2026-taichung-official-village1248-v1-keelung2005-stable59-v1-yunlin2005-mailiao11-v1-ris2026-yilan-official-village701-v1-ris2026-hualien-official-village534-v1-tainancity2005-stable85-v1-ris2026-kaohsiung-official-village1786-v1-ris2026-tainan-official-village1290-v1-hsinchu776-whole-groups3-v1-hsinchu777-five-scope-v1-taitungcity2005-stable46-v1-tainancounty2005-stable53-v1-hsinchueast2005-stable104-v1-daya2004to2005-stable12-v1-ris2026-kinmen-official-village111-v1-ris2026-lienchiang-official-village12-v1-ris2026-penghu-official-village285-v1-taoyuan2004to2005-stable515-v1-pt2026-indigenous-ris-code-v1-taipeicounty2004to2005-five125-v1-kaohsiungcounty2004to2005-stable145-v1-taoyuan2005-indigenous262-v1-changhua783-five-whole-scope-v1-changhua783-ten-whole-scope-v1-yilan807-three-whole-scope-v1-cy2026-mountain64-exact-v1-cy2026-mountain32-ris-code-v1-ch2026-indigenous-ris-code-v1-ntp2026-indigenous-ris-code-v1-kh2026-indigenous-ris-code-v1';
 versions['history-villages.js']+='-miaoli2012-toufen-three-v1-hsinchu-city2012-north-group-v1-banqiao2005-council125-v1-ruifang2005-mayor30-v1-sanchong2005-township118-v1-zhonghe2005-assembly89-v1-banqiao2005-mayor125-v1-ruifang2005-council30-v1-sanchong2005-assembly118-v1-banqiao2005-township125-v1-banqiao2005-assembly125-v1-zhonghe2005-township89-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1-hsinchu2005-township18-v1-taoyuan2005-township63-v1-taoyuan2005-township64-v1-taoyuan2005-township135-v1-mc2005-township61-v1-fengshan2005-township74-v1-yunlin2005-township93-v1-nantou-hualien2005-township117-v1-taichung-pingtung2005-township178-v1-tainan2005-township78-v1-ris2026-official-village938-v1-ris2026-changhua-official-village1773-v1-ris2026-three-counties-official-village2484-v1-keelung2026-indigenous-official-village117-v1-taoyuan2005-mayor262-v1-ris2026-yunlin-official-village1161-v1-ris2026-pingtung-official-village1326-v1-ris2026-taitung-official-village417-v1-fengshan2005-mayor-council148-v1-kaohsiung2005-township71-v1-ntp2026-ordinary-ris-code-v1-kaohsiung2005-exec71-v1-tn2026-indigenous-ris-code-v1-ris2026-taipei-official-village911-v1-ris2026-taoyuan-official-village1058-v1-ris2026-taichung-official-village1248-v1-keelung2005-stable59-v1-yunlin2005-mailiao11-v1-ris2026-yilan-official-village701-v1-ris2026-hualien-official-village534-v1-tainancity2005-stable85-v1-ris2026-kaohsiung-official-village1786-v1-ris2026-tainan-official-village1290-v1-hsinchu776-whole-groups3-v1-hsinchu777-five-scope-v1-taitungcity2005-stable46-v1-tainancounty2005-stable53-v1-hsinchueast2005-stable104-v1-daya2004to2005-stable12-v1-ris2026-kinmen-official-village111-v1-ris2026-lienchiang-official-village12-v1-ris2026-penghu-official-village285-v1-taoyuan2004to2005-stable515-v1-pt2026-indigenous-ris-code-v1-taipeicounty2004to2005-five125-v1-kaohsiungcounty2004to2005-stable145-v1-taoyuan2005-indigenous262-v1-changhua783-five-whole-scope-v1-changhua783-ten-whole-scope-v1-yilan807-three-whole-scope-v1-cy2026-mountain64-exact-v1-cy2026-mountain32-ris-code-v1-ch2026-indigenous-ris-code-v1-ntp2026-indigenous-ris-code-v1-kh2026-indigenous-ris-code-v1-20270102-council-eighteen-source-link-v1-20270102-changhua-parent-scope-v1';
 versions['history-local.js']+='-penghu1994-registration-gender-v1-kinmen1998-township-source-v1-nantou1994-shueili-gender-v1';
 versions['history-local.js']='20270101-tt94term-'+versions['history-local.js'];
 versions['history-coverage.js']+='-provincial8994-original-legal-quota-v1';
 versions['history-coverage.js']+='-wulai2022-chief-original-source-v1';
 versions['history-coverage.js']+='-council2014-lienchiang-original-source-v1';
 versions['history-coverage.js']+='-council2014-kinmen-penghu-original-source-v1';
 versions['history-coverage.js']+='-council2022-hsinchu-city-original-source-v1';
 versions['history-coverage.js']+='-council2022-keelung-city-original-source-v1';
 versions['history-coverage.js']+='-council2022-chiayi-county-original-source-v1';
 versions['history-coverage.js']+='-council2022-yilan-county-original-source-v1';
 versions['history-coverage.js']+='-council2022-taitung-county-original-source-v1';
 versions['history-coverage.js']+='-council2022-hualien-county-original-source-v1';
 versions['history-coverage.js']+='-council2022-nantou-county-original-source-v1-chiayi-city2020-four-ballots-source-v1-taitung-county2020-four-ballots-source-v1-hualien-county2020-four-ballots-source-v1-yilan-county2020-four-ballots-source-v1-hsinchu-city2020-four-ballots-source-v1-keelung-city2020-four-ballots-source-v1-miaoli-county2020-four-ballots-source-v1';
 versions['history-coverage.js']='20261230-ph90roll-'+versions['history-coverage.js'];
 versions['history-coverage.js']+='-legislative2016-islands-four-ballots-source-v1-legislative2016-east-chiayi-four-ballots-source-v1-legislative2016-north-three-four-ballots-source-v1-legislative2016-hsinchu-county-four-ballots-source-v1-legislative2016-nantou-county-four-ballots-source-v1-legislative2016-miaoli-county-four-ballots-source-v1-legislative2016-yunlin-county-four-ballots-source-v1';
 versions['history-coverage.js']+='-legislative2016-chiayi-county-four-ballots-source-v1-legislative2016-pingtung-county-four-ballots-source-v1-legislative2016-changhua-county-four-ballots-source-v1-legislative2016-tainan-city-four-ballots-source-v1';
 versions['history-coverage.js']+='-legislative2016-taipei-city-four-ballots-source-v1-legislative2016-new-taipei-city-four-ballots-source-v1-legislative2016-taichung-city-four-ballots-source-v1-legislative2016-kaohsiung-city-four-ballots-source-v1';
 versions['history-coverage.js']+='-legislative2012-islands-four-ballots-source-v1-legislative2012-seven-four-ballots-source-v1-legislative2012-central-three-four-ballots-source-v1';
 versions['history-coverage.js']+='-legislative2012-southcentral-three-four-ballots-source-v1-legislative2012-tainan-city-four-ballots-source-v1-legislative2012-taichung-city-four-ballots-source-v1-legislative2012-kaohsiung-city-four-ballots-source-v1-legislative2012-taipei-city-four-ballots-source-v1-legislative2012-new-taipei-city-four-ballots-source-v1';
 versions['history-coverage.js']='20270101-gov94check-'+versions['history-coverage.js'];
 versions['history-coverage.js']+='-nantou-county2020-four-ballots-source-v1-yunlin-county2020-four-ballots-source-v1-pingtung-county2020-four-ballots-source-v1-changhua-county2020-four-ballots-source-v1-chiayi-county2020-four-ballots-source-v1-hsinchu-county2020-four-ballots-source-v1';
 versions['history-coverage.js']+='-taipei-city2020-four-ballots-source-v1-new-taipei-city2020-four-ballots-source-v1-taoyuan-city2020-four-ballots-source-v1-taichung-city2020-four-ballots-source-v1-tainan-city2020-four-ballots-source-v1-kaohsiung-city2020-four-ballots-source-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-mc2005-mayor61-v1-mc2004-legislative61-v2-tc2026-indigenous-ris-code-v1';
 versions['history-villages.js']+='-20270102-mc122-original-vote-links-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-hsinchu2004-east44-v1-20270102-taitung2004-city46-v1-20270102-xinying2004-stable26-v1';
 versions['history-villages.js']+='-20270102-legislative2004-116-original-vote-links-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-ty2026-indigenous-ris-code-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-keelung2004-stable59-v1';
 versions['history-villages.js']+='-20270102-ntpc2026-partial-transfer-notice-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-tn2004-stable78-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-miaoli-indigenous424-ris-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-yunlin-indigenous281-ris-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-cy2026-mountain-zero9-ris-code-v1';
 for(const file of ['history-2022.js','history-villages.js'])versions[file]+='-20270102-hsinchu2026-linxia-original-name-v1';
 for(const file of ['history-village-core.js','history-villages.js'])versions[file]+='-20270102-xiabu-single-v1-20270102-changhua-871-eight-v1-20270102-changhua-783-six-whole-v1-20270102-taitung-indigenous84-v1-20270102-taitung-guanshan-stable30-v1';
 function createHistoryLoader({loadStyle,loadScript,getView,getCandidates=()=>null,preloadScripts=()=>{},getByElectionCore=()=>null,fetchByElection=(url,options)=>globalThis.fetch(url,options)}){
  let pending=null,trendPending=null,candidatePending=null,byPending=null,byCorePending=null,byDataPending=null;
  function load(){
   if(!pending)pending=(async()=>{
    preloadScripts(HISTORY_SCRIPTS);
    await Promise.all([Promise.all(HISTORY_STYLES.map(loadStyle)),(async()=>{for(const src of HISTORY_SCRIPTS)await loadScript(src)})()]);
    if(!getView()?.activate)throw Error('历史数据功能未能初始化');
    return getView()
   })().catch(error=>{pending=null;throw error});
   return pending
  }
  async function activate(){const view=await load();view.activate()}
  function loadTrends(){
   if(!trendPending)trendPending=(async()=>{
    preloadScripts(TREND_SCRIPTS);await load();
    for(const src of TREND_SCRIPTS)await loadScript(src);
   })().catch(error=>{trendPending=null;throw error});
   return trendPending;
  }
  function loadLegislativeCandidates(){
   if(getCandidates())return Promise.resolve(getCandidates());
   if(!candidatePending)candidatePending=(async()=>{
    await loadScript(LEGISLATIVE_CANDIDATES);
    const data=getCandidates();if(!data)throw Error('民代候选人资料未能初始化');return data;
   })().catch(error=>{candidatePending=null;throw error});
   return candidatePending;
  }
  function loadByElectionCore(){
   if(!byCorePending)byCorePending=loadScript('history-by-election-core.js').then(()=>{
    const core=getByElectionCore();if(!core?.completeness)throw Error('补选数据检查未初始化');return core
   }).catch(e=>{byCorePending=null;throw e});
   return byCorePending;
  }
  function loadByElectionData({refresh=false}={}){
   if(refresh)byDataPending=null;
   if(!byDataPending){
    const promise=Promise.all([loadByElectionCore(),(async()=>{
     const r=await fetchByElection('assets/history-by-elections.json?v=20261224-wanli-zhongpu-notices-v1-pingtung-by-winners-v1-taitung-lugu-winners-v1-penghu1993-pingtung1999-source-replay-v1-kinhu2003-notice-report-v1-nanzhuang2020-station-notice-v1-yilan2012-notice-v1-legislative-original-notices-v1-chiayi1997-bulletin-replay-v1-taitung2000-council-archive-witness-v1-lanyu2025-winner-notice-v1',{cache:refresh?'reload':'no-cache'});
     if(!r.ok)throw Error('补选资料 HTTP '+r.status);
     return r.json();
    })()]).then(([core,manifest])=>{const errors=core.validate(manifest);if(errors.length)throw Error(errors[0]);return core.activeManifest(manifest)});
    byDataPending=promise;promise.catch(()=>{if(byDataPending===promise)byDataPending=null});
   }
   return byDataPending;
  }
  function loadByElections(){
   if(!byPending)byPending=(async()=>{preloadScripts(['history-by-election-core.js','history-by-election-ui.js']);const dataRequest=loadByElectionData();dataRequest.catch(()=>{});await Promise.all([load(),loadStyle('history-by-election.css'),loadByElectionCore()]);await loadScript('history-by-election-ui.js')})()
    .catch(error=>{byPending=null;throw error});
   return byPending;
  }
  return{load,activate,loadTrends,loadLegislativeCandidates,loadByElections,loadByElectionData,loadExport:()=>loadScript('history-export-core.js')}
 }
 return{HISTORY_STYLES,HISTORY_SCRIPTS,TREND_SCRIPTS,LEGISLATIVE_CANDIDATES,createHistoryLoader,domStyleLoader,domScriptLoader,domScriptPreloader}
});

