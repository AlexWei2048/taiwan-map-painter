const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261222-yilan-taitung-polygon-replay.json');
const cases=[['10002','plains',111,123],['10002','mountain',95,109],['10014','plains',119,139],['10014','mountain',119,139]];
for(const [county,ballot,start,end] of cases)test('2026 indigenous '+county+' '+ballot+' official unsimplified shapes preserve the original vote scope',()=>{
 const p='assets/village-history/2026-11-26-council-canonical/'+county+'.json';
 const raw=fs.readFileSync(p),F=JSON.parse(raw),s=require('../assets/village-elections/2026-council-'+ballot+'/'+county+'.json'),r=P.scopes[county+'-'+ballot];
 A.equal(crypto.createHash('sha256').update(raw).digest('hex'),r.shapeFileSha256);
 A.deepEqual(C.shardGeometrySelection(G,s).files,[p]);
 const old=C.shardReferenceMatches(s,F.map(({canonicalSource,...f})=>f));
 const m=C.shardReferenceMatches(s,F);
 A.equal(old.size,start);A.equal(m.size,end);
 const dif=[...m.keys()].filter(i=>!old.has(i));
 const Q=require('../reports/research-handoffs/20261222-taitung-pair-map/scope-receipt.json');
 A.deepEqual(dif.sort(),[...r.newUnitIds,...(county==='10014'?Q.ballots[ballot].map(x=>x.unitId):[])].sort());
 A.ok(dif.every(key=>m.get(key).d&&s.units.find(u=>u.id===key)?.unitType==='village'));
 if(county==='10014')for(const row of Q.ballots[ballot])A.equal(m.get(row.unitId)?.id,row.code);
 A.equal(C.shardGeometrySelection(G,s).exactElectionDayBoundary,false);
});
