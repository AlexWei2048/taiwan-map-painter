'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8'),history=fs.readFileSync('history-2022.js','utf8'),core=require('../history-core.js');
const section=app.slice(app.indexOf('function councilExportChoices('),app.indexOf('function syncCouncilExportScopeVisibility('));
const make=new Function('History2022View','state','historicalCombinedMap','featureElectorate',section+';return {councilExportChoices,effectiveCouncilExportScope}');
const hist=(ids,features,office='council')=>({active:()=>true,office:()=>office,combinedIdentities:()=>ids,items:()=>features.map(electorate=>({electorate}))});
test('council exports support pooled indigenous panels and reject stale category filters',()=>{
 const state={exportSettings:{councilScope:'plains'},workspaceMode:'prediction',predictionOffice:'council',level:'council',county:'台北市',fillMode:'prediction'};
 const m=make(hist(['regional','indigenous'],['regional','indigenous']),state,()=>true,f=>f.electorate);
 assert.equal(m.councilExportChoices().join(','),'regional,indigenous');
 assert.equal(m.effectiveCouncilExportScope(),'all');
 assert.equal(m.effectiveCouncilExportScope(undefined,'indigenous'),'indigenous');
 const t=make(hist(['regional','indigenous'],['indigenous']),state,()=>true,f=>f.electorate);
 assert.equal(t.effectiveCouncilExportScope(undefined,'indigenous'),'all');
 const other=make(hist(['regional'],['regional'],'legislative'),state,()=>true,f=>f.electorate);
 assert.equal(other.councilExportChoices().length,0);
 const modern=make({active:()=>false},state,()=>false,f=>f.electorate);
 assert.equal(modern.effectiveCouncilExportScope(),'plains');
 state.county='';assert.equal(modern.councilExportChoices().length,0);assert.equal(modern.effectiveCouncilExportScope(),'all');
});
test('historical export legend and panel counts only include the exported category',()=>{
 const analyze=history.slice(history.indexOf(' function historicalVoteRange('),history.indexOf(' function splitFeatureKey('));
 const setup="const metric='party',candidateScope='top',selectedCandidate='',kind='council',legislativeMode=false,presidentialMode=false;let unmatchedDistricts,lastResult;const ensureHistoryGeometry=()=>{},recordsInView=()=>rows,areaKey=r=>r.electorate+'|'+r.county,allLegislative=()=>false,areaLeading=()=>false,voteMetric=()=>false,candidateKey=r=>r.name,councilTownView=()=>false,legislativeTownView=()=>false,townshipCountySummary=()=>false,allCouncil=()=>true,county='';";
 const run=new Function('HistoryCore','rows','exportPanelFilter',setup+analyze+';return analyze()');
 const rows=[{electorate:'regional',county:'甲',party:'甲党',votes:100,elected:true},{electorate:'indigenous',county:'甲',party:'乙党',votes:80,elected:true}];
 const r=run(core,rows,'indigenous');assert.equal(r.rows.length,1);assert.equal(r.partySeats.get('乙党'),1);assert.equal(r.partySeats.has('甲党'),false);assert.equal(r.panelSeats.has('indigenous|甲'),true);assert.equal(r.panelSeats.has('regional|甲'),false);
});
