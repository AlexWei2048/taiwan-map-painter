'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p)),reg=read('assets/village-geography.json');
const cases=[['64000','plains',747,34],['64000','mountain',747,40],['67000','plains',421,47],['67000','mountain',427,46],['68000','mountain',515,1],['63000','plains',440,8],['63000','mountain',434,11]];
const mainProof=read('reports/research-handoffs/20261223-three-city-combined-map/proof.json'),tp=read('reports/research-handoffs/20261223-taipei-786-zero-groups/proof.json');
for(const [c,b,ns,ng] of cases)test(c+' '+b+' whole original groups display without allocating individual votes',()=>{
 const s=read('assets/village-elections/2026-council-'+b+'/'+c+'.json'),p=C.shardGeometrySelection(reg,s),g=p.files.flatMap(read),single=C.shardReferenceMatches(s,g),combined=C.shardCombinedReferences(s,g),proof=(c==='63000'?tp:mainProof).groups.filter(x=>x.county===c&&x.ballot===b);
 A.deepEqual([p.status,p.date,p.exactElectionDayBoundary,p.files.length],['current_reference','2026-11-26',false,1]);A.equal(p.files[0],'assets/village-history/2026-11-26-council-canonical/'+c+'.json');
 A.deepEqual(C.validate(s),[]);A.equal(single.size,ns);A.equal(combined.size,ng);if(c==='67000'&&b==='mountain'){const extra=read('reports/research-handoffs/20261225-tainan-mountain-eight-exact/proof.json').rows.filter(x=>x.members.length>1);A.equal(proof.length,43);proof.push(...extra.map(x=>({id:x.id,codes:x.mapCodes,stats:x.statistics,votes:x.votes,sameVersionGeometrySafe:x.geometryValid})));}A.equal(proof.length,ng);
 const used=new Set([...single.values()].map(f=>f.id));for(const r of proof){const u=s.units.find(x=>x.id===r.id),f=combined.get(r.id);A.ok(u&&f&&r.sameVersionGeometrySafe);A.equal(u.unitType,'combined');A.equal(f.wholeGroupOnly,true);A.deepEqual(f.memberIds,r.codes.map(z=>z[0]));A.deepEqual(u.statistics,r.stats);A.deepEqual(u.votes,r.votes);for(const id of f.memberIds){A.ok(!used.has(id));used.add(id);}}
 const tampered=structuredClone(s);tampered.wholeGroupReference2026.unitCodes[Object.keys(tampered.wholeGroupReference2026.unitCodes)[0]][0][0]='00000000000';A.equal(C.shardCombinedReferences(tampered,g).size,0);
 const old=structuredClone(s);delete old.wholeGroupReference2026;A.equal(C.shardCombinedReferences(old,g).size,0);
});
