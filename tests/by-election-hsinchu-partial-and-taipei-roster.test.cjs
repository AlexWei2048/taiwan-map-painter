'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const printed=require('../scripts/by-election-printed-village-audit.cjs');
const scopes=require('../scripts/by-election-village-scope-audit.cjs');
const contests=require('../assets/history-by-elections.json').contests;
const get=id=>contests.find(x=>x.id===id);
const js=path=>require('../'+path);
test('2010 Hsinchu only exposes independently replayed villages, not held town totals as villages',()=>{
 const id='by:legislative:2010-02-27:新竹县:all';
 const c=get(id),spec=printed.additionalSpecs[id];
 a.deepEqual(spec?.excluded,['083','084','085','086','087','088','103','104','105','310']);
 const d=js(spec.file), archive=js(spec.archive), out=printed.verify(c,d,archive);
 a.equal(out.units,184);a.equal(out.voteCells,368);a.equal(out.statisticsFields,736);
 a.equal(out.mapRenderable,false);a.equal(out.partialCoverage,true);a.deepEqual(out.fields,[]);
 const held=new Set(spec.excluded);
 a.ok(d.units.every(x=>x.originalRowReferences.every(r=>!held.has(r.id))));
 for(const [town,n] of [['竹東鎮',23],['北埔鄉',8]]){
  const rows=d.units.filter(x=>x.townNameAsPrinted===town);
  const subtotal=c.town_results.find(x=>x.name===town);
  a.equal(rows.length,n);
  a.ok(rows.every(x=>x.villageNameAsPrinted!==town&&x.turnout.valid<subtotal.turnout.valid));
  a.ok(rows.reduce((sum,r)=>sum+r.turnout.valid,0)<subtotal.turnout.valid);
 }
 const broken=structuredClone(d);
 broken.units[0].originalRowReferences.push({id:'083',pdfPage:4});
 a.throws(()=>printed.verify(c,broken,archive),/唯一引用/);
});
test('2019 Taipei only clears dated roster scope and never grants geometry from reference paths',()=>{
 const id='by:legislative:2019-01-27:台北市:2';
 const d=js('assets/historical-by-election-returns/2019-taipei-d2-village-results.json');
 const proof=js('reports/research-handoffs/20261220-2019-taipei-d2-bracketed-map-join.json');
 const out=scopes.verifyTaipei2019Roster(get(id),d,proof);
 a.deepEqual(out.fields,['election_date_roster']);a.equal(out.administrativeUnits,63);a.equal(out.mapRenderable,false);
 const bad=structuredClone(proof);bad.geometryCertified=true;
 a.throws(()=>scopes.verifyTaipei2019Roster(get(id),d,bad));
 const wrongCode=structuredClone(proof);wrongCode.candidateJoin[0].villageCode='63000060999';
 a.throws(()=>scopes.verifyTaipei2019Roster(get(id),d,wrongCode));
 const missing=structuredClone(d);missing.units.pop();
 a.throws(()=>scopes.verifyTaipei2019Roster(get(id),missing,proof));
});
