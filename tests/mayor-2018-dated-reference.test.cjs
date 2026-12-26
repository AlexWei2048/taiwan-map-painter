const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),V=require('../history-village-core');
const load=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('2018 mayor separately uses only the 5,909 exact, corroborated historical shapes',()=>{
 const p=load('reports/research-handoffs/20261222-2018-mayor-reference-corroboration/map18-proof.json');
 const reg=load('assets/village-geography.json');
 let total=0,held=0;
 for(const [code,scope] of Object.entries(p.counties)){
  const s=load('assets/village-elections/2018-mayor-regional/'+code+'.json');if(code==='64000')delete s.kaohsiung2018ScopedReference;if(code==='68000')delete s.taoyuan2018ScopedReference;
  const plan=V.shardGeometrySelection(reg,s);
  assert.equal(plan.status,'historical_reference',code);
  assert.equal(plan.date,'2018-11-30');assert.equal(plan.exactElectionDayBoundary,false);
  const features=plan.files.flatMap(load);
  const m=V.shardReferenceMatches(s,features);const matches=code==='10015'?{...scope.matches,'2018-mayor:100151000006':'10015100006'}:code==='10010'?{...scope.matches,'2018-mayor:100101500014':'10010150014'}:code==='67000'?{...scope.matches,'2018-mayor:670001400004':'67000140004','2018-mayor:670003200016':'67000320016','2018-mayor:670003500014':'67000350014'}:code==='10008'?{...scope.matches,'2018-mayor:100080300016':'10008030016'}:code==='10007'?{...scope.matches,'2018-mayor:100072100011':'10007210011','2018-mayor:100072500012':'10007250012'}:code==='66000'?{...scope.matches,'2018-mayor:660002200004':'66000220004'}:code==='10018'?{...scope.matches,'2018-mayor:100180100032':'10018010032','2018-mayor:100180200044':'10018020044'}:code==='10009'?{...scope.matches,'2018-mayor:100090700006':'10009070006','2018-mayor:100090700011':'10009070011','2018-mayor:100091300002':'10009130002'}:code==='65000'?{...scope.matches,'2018-mayor:650000800016':'65000080016','2018-mayor:650001100013':'65000110013','2018-mayor:650002800001':'65000280001'}:scope.matches;assert.deepEqual(Object.fromEntries([...m].map(([i,g])=>[i,g.id])),matches,code);
  assert.equal(V.shardCombinedReferences(s,features).size,code==='09007'?8:0);
  assert.ok(scope.held.filter(([id])=>!['2018-mayor:100151000006','2018-mayor:100101500014','2018-mayor:670001400004','2018-mayor:670003200016','2018-mayor:100072100011','2018-mayor:100072500012','2018-mayor:660002200004','2018-mayor:100180100032','2018-mayor:100180200044','2018-mayor:100080300016','2018-mayor:670003500014','2018-mayor:100090700006','2018-mayor:100090700011','2018-mayor:100091300002','2018-mayor:650000800016','2018-mayor:650001100013','2018-mayor:650002800001'].includes(id)).every(([id])=>!m.has(id)));
  const wrong=structuredClone(s);wrong.office='council';assert.equal(V.shardGeometrySelection(reg,wrong).status,'boundary_pending');
  const duplicate=structuredClone(s);if(m.size>1){const [i,j]=Object.keys(duplicate.historicalReferenceScope.unitCodes);duplicate.historicalReferenceScope.unitCodes[i]=duplicate.historicalReferenceScope.unitCodes[j];assert.equal(V.shardGeometrySelection(reg,duplicate).status,'boundary_pending');}
  total+=m.size;held+=scope.held.filter(([id])=>!['2018-mayor:100151000006','2018-mayor:100101500014','2018-mayor:670001400004','2018-mayor:670003200016','2018-mayor:100072100011','2018-mayor:100072500012','2018-mayor:660002200004','2018-mayor:100180100032','2018-mayor:100180200044','2018-mayor:100080300016','2018-mayor:670003500014','2018-mayor:100090700006','2018-mayor:100090700011','2018-mayor:100091300002','2018-mayor:650000800016','2018-mayor:650001100013','2018-mayor:650002800001'].includes(id)).length;
 }
 assert.deepEqual([total,held],[5909,30]);
 for(const code of ['10016','10020'])assert.equal(V.shardGeometrySelection(reg,load('assets/village-elections/2018-mayor-regional/'+code+'.json')).version,'atlas-10711-four-held-corroborated',code);
 for(const code of ['64000','68000','66000'])assert.equal(V.shardGeometrySelection(reg,load('assets/village-elections/2018-mayor-regional/'+code+'.json')).version,'atlas-10711-three-municipal-corroborated',code);
});
