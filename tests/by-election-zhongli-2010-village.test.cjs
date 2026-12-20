'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const v=require('../scripts/by-election-zhongli-2010-village-audit.cjs');
const asset=require('../assets/historical-by-election-returns/2010-taoyuan-d3-village-results.json');
const roster=require('../reports/research-handoffs/20261220-2010-zhongli-d3-official-roster-join.json');
const archive=require('../reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json');
const c=require('../assets/history-by-elections.json').contests.find(x=>x.id===asset.contestId);
test('validates 73 legal villages and 158 source rows without enabling map polygons',()=>{
 const x=v.verify(c,asset,roster,archive);
 a.deepEqual([x.units,x.voteCells,x.statisticsFields,x.mapRenderable],[73,292,292,false]);
 const q={id:'village:'+c.id,status:{}};
 v.apply(k=>({[v.file]:asset,[v.rosterFile]:roster,[v.archiveFile]:archive})[k],{contests:[c]},[q]);
 a.deepEqual([...q.verifiedVillageReturns.fields,...q.verifiedElectionRoster.fields,...q.verifiedActualScope.fields].sort(),['actual_scope','election_date_roster','original_returns','statistics']);
});
test('rejects substituted villages, duplicate stations, scope and geometry mutations',()=>{
 for(const edit of [
  d=>{d.units[0].historicalVillageCode=roster.outside[0].code},
  d=>{d.units[1].originalRowReferences[0]=d.units[0].originalRowReferences[0]},
  d=>{d.units[3].turnout.valid++},d=>{d.mapRenderable=true},
 ]){const d=structuredClone(asset);edit(d);a.throws(()=>v.verify(c,d,roster,archive))}
 const altered=structuredClone(c);altered.legal_scope_evidence.partialVillages.pop();
 a.throws(()=>v.verify(altered,asset,roster,archive));
});
