const fs=require('node:fs'),a=require('node:assert/strict'),test=require('node:test'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');const j=p=>JSON.parse(fs.readFileSync(p)),registry=j('assets/village-geography.json');
test('four historic reference areas keep changed divisions off the 2018 map; Penghu source rows match all regional ballots',()=>{
const proof=j('reports/research-handoffs/20261222-2018-mayor-reference-four-holds/map18-proof.json');a.equal(proof.noticesBytesReverified,true);
for(const [office,code,n] of [['mayor','10016',84],['mayor','10020',71],['mayor','64000',735],['mayor','68000',456],['council','10016',84],['township','10016',84]]){
 const s=j('assets/village-elections/2018-'+office+'-regional/'+code+'.json');a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
 if(code==='10016')delete s.penghu2018XiyuScopedReference;if(code==='64000')delete s.kaohsiung2018ScopedReference;if(code==='68000')delete s.taoyuan2018ScopedReference;const p=V.shardGeometrySelection(registry,s);a.equal(p.status,'historical_reference');a.equal(p.date,'2018-11-30');a.equal(p.exactElectionDayBoundary,false);
 const m=V.shardReferenceMatches(s,p.files.flatMap(j));a.equal(m.size,n);
 if(office==='mayor'){const added=code==='64000'?{'2018-mayor:640002300009':'64000230009'}:code==='68000'?{'2018-mayor:680000400030':'68000040030'}:{};a.deepEqual(Object.fromEntries([...m].map(([id,x])=>[id,x.id])),{...proof.counties[code].matches,...added});a.ok(proof.counties[code].held.filter(([id])=>!Object.hasOwn(added,id)).every(([id])=>!m.has(id)))}
 else {a.equal(s.units.length,96);a.equal(s.units.reduce((q,u)=>q+u.votes.length,0),office==='council'?957:223);a.ok(s.units.filter(u=>u.townCode==='10016040').every(u=>!m.has(u.id)))}
 const x=structuredClone(s);x.ballot='mountain';a.equal(V.shardGeometrySelection(registry,x).status,'boundary_pending');
 const wrong=structuredClone(s);wrong.electionDate='2018-11-25';a.equal(V.shardGeometrySelection(registry,wrong).status,'boundary_pending');
}
});
