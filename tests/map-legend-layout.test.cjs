'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('app.js','utf8'),h=fs.readFileSync('history-2022.js','utf8');
const shared=s.slice(s.indexOf('function legendRowGeometry('),s.indexOf('function legendMetrics('));
const layout=h.slice(h.indexOf(' function historyLegendLayout('),h.indexOf(' const partyLinkKey='));
const setup="const legendAreaLevel=()=> 'town',historyLegendFont=()=>font,identityPanelsActive=()=>font>25,detailedLegend=()=>true,isNationwide=()=>true,areaLeading=()=>true,voteMetric=()=>true,candidateScope='top',metric='share',legislativeBallot='regional',legislativeLeaderChoice=()=>false,oldRegionalCountyVote=()=>false,usesPartyAggregate=()=>false,presidentialMode=true,mayorTownView=()=>false,yearLabel=()=> '1996',officeTitle=()=>'',legendEntries=()=>entries,legendLabel=e=>e.name+'｜'+e.party,legendUnit=()=> '个乡镇市区领先',legendShare=()=> '37.50%',allLegislative=()=>false,gradientParties=()=>gradients,historicalStatusRows=()=>['vote-tie'],kind='township',partialTownship=()=>false,historyItems=()=>[{}],noElection=()=>noElectionPresent,MAP_STATUS_STYLES={};";
const run=new Function('font','entries','gradients','noElectionPresent',shared+setup+layout+';return historyLegendLayout({})');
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
