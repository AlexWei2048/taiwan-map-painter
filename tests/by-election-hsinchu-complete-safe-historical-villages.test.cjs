'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),c=require('node:crypto');
const formal=require('../assets/historical-by-election-returns/2010-hsinchu-county-village-results.json');
const archive=require('../assets/historical-by-election-returns/2010-hsinchu-county-legislative.json'),contest=require('../assets/history-by-elections.json').contests.find(x=>x.id===formal.contestId);
const proof=require('../reports/research-handoffs/20261220-daan-zhongli-hsinchu/hsinchu-proof.json'),audit=require('../scripts/by-election-printed-village-audit.cjs');
test('the two held towns contribute 31 exact-name official groups without overriding 153 existing village lines',()=>{
 a.equal(c.createHash('sha256').update(JSON.stringify(formal.units.slice(0,153))).digest('hex'),'63134f3ced06fbcc680f668c2d1352983030784cf26ee1624815cdca28e30de7');
 const rows=formal.units.slice(153);a.equal(rows.length,31);
 for(const [town,n] of [['竹東鎮',23],['北埔鄉',8]])a.equal(rows.filter(r=>r.townNameAsPrinted===town).length,n);
 for(const r of rows){
  const p=proof.villageGroups.find(x=>x.town===r.townNameAsPrinted&&x.resolvedName===r.villageNameAsPrinted);
  a.ok(p);a.deepEqual(r.ballotVotes,p.values);a.deepEqual(r.turnout,p.stat);
  a.ok(p.stations.every(s=>s[2]===p.resolvedName));
 }
 const v=audit.verify(contest,formal,archive);a.deepEqual([v.units,v.partialCoverage,v.mapRenderable],[184,true,false]);
 for(const id of ['083','084','085','086','087','088','103','104','105','310'])a.ok(!rows.some(r=>r.originalRowReferences.some(e=>e.id===id)));
});
