const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261222-yilan-taitung-polygon-replay.json');
const cases=[['10002','plains',140,218],['10002','mountain',110,199],['10014','plains',119,139],['10014','mountain',119,139]];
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
 const fresh=county==='10002'?require('../reports/research-handoffs/20261225-yilan-'+(ballot==='plains'?'sixtysix':'seventyfive')+'-map-reference/proof.json').accepted:[];
 A.equal(fresh.length,county==='10002'?(ballot==='plains'?66:75):0);
 A.deepEqual(dif.sort(),[...r.newUnitIds,...(county==='10014'?Q.ballots[ballot].map(x=>x.unitId):[]),...fresh.map(x=>x.id)].sort());
 for(const x of fresh){A.equal(m.get(x.id)?.id,x.code);A.equal(x.rawExactProjectedSymDiff,0);A.equal(x.regionalRuntime.stationSubset,true);}
 A.ok(dif.every(key=>m.get(key).d&&s.units.find(u=>u.id===key)?.unitType==='village'));
 if(county==='10014')for(const row of Q.ballots[ballot])A.equal(m.get(row.unitId)?.id,row.code);
 if(county==='10002'){const q=require('../reports/research-handoffs/20261223-yilan-807-extension/proof.json');const direct=q.candidate.filter(x=>x.ballot===ballot);A.equal(direct.length,ballot==='plains'?29:15);for(const x of direct){A.equal(m.get(x.id)?.id,x.refCode);A.equal(old.get(x.id)?.id,x.refCode);A.equal(x.mapSafe,true);}}
 A.equal(C.shardGeometrySelection(G,s).exactElectionDayBoundary,false);
});
