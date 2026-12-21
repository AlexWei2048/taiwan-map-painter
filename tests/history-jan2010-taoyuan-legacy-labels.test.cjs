const a=require('node:assert/strict'),test=require('node:test'),C=require('../history-by-election-core.js');
const p='by:legislative:2010-01-09:桃園县:2',c=require('../assets/history-by-elections.json').contests.find(r=>r.id===p);
const d=require('../assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json');
const x=require('../assets/historical-by-election-returns/2010-01-09-taoyuan-d2-legacy-label-groups.json');
test('Yangmei legacy labels account for the exact missing aggregate without changing distinct village coverage',()=>{
 const r=C.legacyVillageReport(x,c,d);a.ok(r);a.equal(r.rows.length,6);a.equal(d.units.length,93);
 a.deepEqual(['electorate','ballots','valid','invalid'].map(k=>r.rows.reduce((s,q)=>s+q.turnout[k],0)),[26016,8145,8119,26]);
 a.equal(C.legacyVillageReportReference(p.replace(':2',':3')),null);
 const y=structuredClone(x);y.rows[0].officialReferences[0].sourceRow=1;
 a.equal(C.legacyVillageReport(y,c,d),null);
 a.equal(C.legacyVillageReport({...x,mapRenderable:true},c,d),null);
 a.equal(C.legacyVillageReport({...x,source:'https://unrelated.example/foo.pdf'},c,d),null);
});
