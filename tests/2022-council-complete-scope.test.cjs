const t=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),V=require('../history-village-core');
const at=p=>JSON.parse(fs.readFileSync(p,'utf8')),m=at('assets/village-elections/manifest.json'),g=at('assets/village-geography.json');
t('2022 council has all applicable county scopes without inventing absent ballots or painting combined units',()=>{
 const d=(b)=>m.datasets.find(q=>q.id==='2022-council-'+b);
 a.deepEqual(['regional','plains','mountain'].map(b=>d(b).counties.length),[22,16,14]);
 let rows=0,visible=0;
 for(const b of ['regional','plains','mountain'])for(const c of d(b).counties){
 const s=at(c.file);rows+=s.units.length;
 const p=V.shardGeometrySelection(g,s);a.equal(p.date,'2022-11-18');a.equal(p.exactElectionDayBoundary,false);
 const f=p.files.flatMap(at),u=V.shardReferenceMatches(s,f); visible+=u.size;
 a.equal(new Set([...u.values()].map(x=>x.id)).size,u.size);
 a.ok(s.units.filter(x=>x.unitType!=='village').every(x=>!u.has(x.id)));
 const edited=structuredClone(s);delete edited.historicalReferenceScope.unitCodes[Object.keys(edited.historicalReferenceScope.unitCodes)[0]];
 a.equal(V.shardGeometrySelection(g,edited).status,'boundary_pending');
 if(c.code==='10020')a.equal(u.size,84);
 if(c.code==='09007')a.equal(u.size,1);
 }
 a.deepEqual([rows,visible],[20742,20731]);
});
