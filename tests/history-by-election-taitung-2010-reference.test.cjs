const t=require('node:test'),a=require('node:assert/strict'),C=require('../history-by-election-core.js');
const m=C.villageReference('by:legislative:2010-01-09:台东县:all'),d=require('../'+m.returns),f=require('../'+m.file);
const proof=require('../reports/research-handoffs/20261221-taitung-2010-reference/taitung-2010-proof.json');
t('Taitung 110 same official code historical reference shapes retain mixed and township-only exclusions',()=>{
 const v=C.villageReferenceRows(d,f);
 a.deepEqual([v.length,new Set(v.map(r=>r.shape.town)).size,v.reduce((s,r)=>s+r.unit.turnout.valid,0)],[110,11,44234]);
 a.equal(proof.excludedReferenceIds.length,37);a.equal(proof.heldTotals[5],2653);a.deepEqual(m.withheldSourceRows,proof.heldStationIds);
 a.ok(v.every(r=>r.unit.villageOfficialCode===r.shape.id&&!proof.excludedReferenceIds.includes(r.shape.id)));
 a.equal(require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(require.resolve('../'+m.file))).digest('hex'),m.sha256);
});
t('Taitung rejects a wrong official code or a source row held from the map',()=>{
 const d1=structuredClone(d);d1.units[0].villageOfficialCode='10014020005';
 a.equal(C.villageReferenceRows(d1,f),null);
 const d2=structuredClone(d);d2.units[0].originalRowReferences[0].id=69;
 a.equal(C.villageReferenceRows(d2,f),null);
});
