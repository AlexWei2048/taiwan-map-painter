'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('app.js','utf8'),h=fs.readFileSync('history-2022.js','utf8');
const shared=s.slice(s.indexOf('function legendRowGeometry('),s.indexOf('function legendMetrics('));
const layout=h.slice(h.indexOf(' function historyLegendLayout('),h.indexOf(' const partyLinkKey='));
const setup="const legendAreaLevel=()=> 'town',historyLegendFont=()=>font,identityPanelsActive=()=>font>25,detailedLegend=()=>true,isNationwide=()=>true,areaLeading=()=>true,voteMetric=()=>true,candidateScope='top',metric='share',legislativeBallot='regional',legislativeLeaderChoice=()=>false,oldRegionalCountyVote=()=>false,usesPartyAggregate=()=>false,presidentialMode=true,mayorTownView=()=>false,councilTownView=()=>false,yearLabel=()=> '1996',officeTitle=()=>'',legendEntries=()=>entries,legendLabel=e=>e.name+'｜'+e.party,legendUnit=()=> '个乡镇市区领先',legendShare=()=> '37.50%',allLegislative=()=>false,gradientParties=()=>gradients,historicalStatusRows=()=>['vote-tie'],kind='township',partialTownship=()=>false,historyItems=()=>[{}],noElection=()=>noElectionPresent,MAP_STATUS_STYLES={};";
const HistoryCore=require('../history-core.js');
const layoutRun=new Function('font','entries','gradients','noElectionPresent','currentItems','HistoryCore',shared+setup+layout+';return historyLegendLayout({rows:[]})');
const run=(font,entries,gradients,noElectionPresent,features=[])=>layoutRun(font,entries,gradients,noElectionPresent,()=>features,HistoryCore);
const entries=[{party:'一个特别长的政党名称用于测试换行',name:'姓名很长的候选人',count:6}];
test('historical legend reserves nonoverlapping emblem and multiline label space at all font sizes',()=>{
 for(const font of [14,28,48]){
  const m=run(font,entries,entries,true),g=m.geometry;
  assert.ok(g.swatchX+font<g.logoX);
  assert.ok(g.logoX+g.logoSize<g.labelX);
  assert.ok(m.entries[0].lines.length>1);
  assert.ok(m.headingBaseline>=font+11);
  assert.equal(m.statuses.length,2);
  assert.ok(m.height>=m.headerHeight+m.entries[0].height+m.statuses.reduce((n,r)=>n+r.height,0));
 }
});
test('legend omits non-election status when not present in the current scope',()=>assert.equal(run(14,entries,[],false).statuses.length,1));

test('historical legend includes leading wording and actual vote share',()=>{const m=run(14,entries,entries,false);assert.match(m.entries[0].lines.join(''),/6个乡镇市区领先/);assert.match(m.entries[0].lines.join(''),/37\.50%/)});

test('historical legend explains both uncertain and approximate boundaries in mixed scope',()=>{
 const plain=run(14,entries,entries,false),mixed=run(14,entries,entries,false,[{historicalBoundaryQuality:'county-fallback'},{boundaryApproximate:true}]);
 const note=mixed.seatNoteLines.join('');assert.match(note,/边界待核/);assert.match(note,/近似重建/);assert.ok(mixed.height>plain.height);assert.equal(plain.seatNoteLines.length,0);
 const exact=run(14,entries,entries,false,[{}]);assert.equal(exact.noteHeight,0);
 const approximate=run(14,entries,entries,false,[{boundaryApproximate:true}]);assert.match(approximate.seatNoteLines.join(''),/近似重建/);assert.doesNotMatch(approximate.seatNoteLines.join(''),/边界待核/);
});


test('Seat legends preserve five-character party names at narrow widths and keep both metrics',()=>{
 const seatSetup="const legendAreaLevel=()=> 'county',historyLegendFont=()=>font,identityPanelsActive=()=>false,detailedLegend=()=>false,isNationwide=()=>true,areaLeading=()=>false,voteMetric=()=>false,candidateScope='top',metric='party',legislativeBallot='regional',legislativeLeaderChoice=()=>false,oldRegionalCountyVote=()=>false,presidentialMode=false,mayorTownView=()=>false,councilTownView=()=>false,yearLabel=()=> '2026',officeTitle=()=> '县市议员',legendEntries=()=>entries,legendLabel=e=>e.party,legendUnit=()=> '席',legendShare=()=> '36.80%',allLegislative=()=>false,gradientParties=()=>[],historicalStatusRows=()=>[],kind='council',legislativeMode=false,currentItems=()=>[],MAP_STATUS_STYLES={};";
 const make=new Function('font','entries','HistoryCore',shared+seatSetup+layout+';return historyLegendLayout({rows:[]})');
 for(const font of [16,22,28,40]){
  const m=make(font,[{party:'中国国民党',count:344},{party:'民主进步党',count:309},{party:'台湾民众党',count:34}],HistoryCore);
  for(const e of m.entries){assert.deepEqual(e.lines,[e.party]);assert.ok(e.seatColumns||e.detail.join('').includes(e.count+'席'));if(e.detail)assert.match(e.detail.join(''),/36\.80%/);}
 }
});
