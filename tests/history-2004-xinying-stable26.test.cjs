const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:child_process'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const read=f=>JSON.parse(fs.readFileSync(f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),P=read('reports/research-handoffs/20270102-2004-xinying26-strict/proof.json'),reg=read('assets/village-geography.json'),s=read(P.sourceFile),mark='xinying2004Stable26Reference',old={...s};delete old[mark];
test('2004 Xinying 26 original stable locations upgrade without changing original data or other maps',()=>{
 A.equal(sha(Buffer.from(JSON.stringify(old)+'\n')),P.sourceSHA256);A.equal(sha(fs.readFileSync(s[mark].proofFile)),s[mark].proofSHA256);
 A.equal(P.rows.length,26);A.equal(new Set(P.rows.map(q=>q.code)).size,26);A.deepEqual(C.validate(s),[]);
 const geo=P.geometryFiles.flatMap((f,i)=>{A.equal(sha(fs.readFileSync(f)),P.geometrySHA256s[i]);return read(f);});
 const pl=C.shardGeometrySelection(reg,old);A.deepEqual(C.shardGeometrySelection(reg,s),pl);A.equal(pl.exactElectionDayBoundary,false);
 const m0=C.shardReferenceMatches(old,geo),m1=C.shardReferenceMatches(s,geo),g0=C.shardCombinedReferences(old,geo),g1=C.shardCombinedReferences(s,geo),l0=C.displayLocations(old,pl,geo,m0,g0,reg),l1=C.displayLocations(s,pl,geo,m1,g1,reg);
 A.equal(m0.size,464);A.equal(m1.size,490);A.equal(l0.size,31);A.equal(l1.size,5);A.deepEqual(g0,g1);for(const[k,v]of m0)A.deepEqual(m1.get(k),v);
 const ids=new Set(P.rows.map(r=>r.unitId));for(const[k,v]of l0)if(ids.has(k)){A.equal(m1.get(k).id,v.id);A.equal(m1.get(k).d,v.d);A.ok(!m1.get(k).locationOnly);A.equal(m1.get(k).exactElectionDayBoundary,false);A.ok(!l1.has(k));}else A.deepEqual(l1.get(k),v);
 A.deepEqual(R.reconcile(s),R.reconcile(old));A.deepEqual(R.reconcile({...s,file:P.sourceFile}),R.reconcile({...old,file:P.sourceFile}));A.deepEqual(R.reconcile(s),{checks:644,issues:[]});A.equal(R.reconcile({...s,file:'wrong.json'}).issues[0].state,'conflict');
 for(const change of [t=>t[mark].proofSHA256='0',t=>t[mark].unitCodes[P.rows[0].unitId]='10011010008',t=>t[mark].exactElectionDayBoundary=true,t=>t.units[0].votes[0][1]++,t=>t.units[0].statistics.valid_votes++,t=>t[mark].oldShardSHA256='0']){const t=structuredClone(s);change(t);const z={...t};delete z[mark];A.deepEqual(C.shardReferenceMatches(t,geo),C.shardReferenceMatches(z,geo));A.equal(R.reconcile(t).issues[0].state,'conflict');}
 for(const change of [a=>a.reverse(),a=>a.pop(),a=>a[0].d+=' ']){const a=structuredClone(geo);change(a);A.deepEqual(C.shardReferenceMatches(s,a),C.shardReferenceMatches(old,a));}
 for(const u of s.units.filter(u=>u.townOfficial==='新營市'&&P.held.includes(u.nameOfficial))){A.ok(!m1.has(u.id));A.deepEqual(l1.get(u.id),l0.get(u.id));}
});
