const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),V=require('../history-village-core.js');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),sha=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',f))).digest('hex');
const R=read('assets/village-geography.json'),P=read('reports/research-handoffs/20261224-nantou-whole-group-scope/nantou-geometry-proof.json'),file='assets/village-history/2026-11-26-council-canonical/10008.json',F=read(file),old=read('assets/map-villages-current-1.json').filter(f=>f.county==='南投县');
test('Nantou 39 whole-group original returns use same-version canonical references without altering 236 prior singles',()=>{
 A.equal(sha(file),'22fa6ea4810a0090c518826685259dd73e65f46b751397bcf91cb8393a06b5e7');A.equal(F.length,263);A.equal(P.geometryValid,263);A.equal(P.electionDayLegalBoundary,false);
 for(const [b,singles,groups,members,n,votes]of [['plains',104,27,62,186,54],['mountain',132,12,28,222,26]]){
  const s=read('assets/village-elections/2026-council-'+b+'/10008.json');A.equal(s.units.length,n);
  const plan=V.shardGeometrySelection(R,s);A.equal(plan.exactElectionDayBoundary,false);A.deepEqual(plan.files,[file]);
  const before=V.shardReferenceMatches(s,old),after=V.shardReferenceMatches(s,F),c=V.shardCombinedReferences(s,F);
  A.deepEqual([...before].map(([k,f])=>[k,f.id]),[...after].map(([k,f])=>[k,f.id]));A.equal(after.size,singles);A.equal(c.size,groups);A.equal([...c.values()].reduce((n,g)=>n+g.memberIds.length,0),members);A.equal(P.accepted[b].reduce((n,u)=>n+u.votes.length,0),votes);
  for(const x of P.accepted[b]){const u=s.units.find(u=>u.id===x.id);A.deepEqual(u.votes,x.votes);A.deepEqual(u.statistics,x.statistics);A.equal(c.get(x.id).wholeGroupOnly,true);A.deepEqual(c.get(x.id).memberIds,x.mapCodes);}
  A.ok(s.units.filter(u=>u.unitType==='unresolved').every(u=>!c.has(u.id)&&!after.has(u.id)));
 }
});
test('Nantou rejects vote, station or shape scope drift without suppressing prior single map data',()=>{
 const s=read('assets/village-elections/2026-council-plains/10008.json'),id=P.accepted.plains[0].id;
 for(const mutate of [s=>s.units.find(u=>u.id===id).votes[0][1]++,s=>s.units.find(u=>u.id===id).stationIds.push('9999'),s=>s.units.find(u=>u.id===id).nameOfficial='不明里']){
  const x=structuredClone(s);mutate(x);A.equal(V.shardCombinedReferences(x,F).size,0);
 }
 const shape=structuredClone(F);shape.find(f=>f.id===P.accepted.plains[0].mapCodes[0]).canonicalSource='other';A.equal(V.shardCombinedReferences(s,shape).size,0);
});
