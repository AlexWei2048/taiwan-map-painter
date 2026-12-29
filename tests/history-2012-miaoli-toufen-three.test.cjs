'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p,'utf8')),P=read('reports/research-handoffs/20261229-2012-miaoli-toufen-three/proof.json');
test('2012 Miaoli Toufen three newly resolved 2011 reference shapes in all five ballots; raw values untouched',()=>{
 const g=read('assets/village-geography.json'),q=P.geometry;
 a.equal(hash(fs.readFileSync(q.extraFile)),q.extraSHA256);a.equal(hash(fs.readFileSync(q.oldFile)),q.oldSHA256);a.equal(P.exactElectionDayBoundary,false);a.equal(q.rawTopologyValidCount,274);a.equal(q.projectedTopologyValidCount,274);a.equal(q.existingSVGTopologyValidCount,271);a.equal(q.maxIntersectionArea,0);
 let votes=0,fields=0,maps=0;
 for(const [k,z] of Object.entries(P.shards)){const s=read(z.shard),old={...s};delete old.miaoli2012ToufenReference;a.equal(hash(JSON.stringify(old)+'\n'),z.oldShardSHA256);
 const po=V.shardGeometrySelection(g,old),pn=V.shardGeometrySelection(g,s),fo=po.files.flatMap(read),fn=pn.files.flatMap(read),mo=V.shardReferenceMatches(old,fo),mn=V.shardReferenceMatches(s,fn),bo=V.shardCombinedReferences(old,fo),bn=V.shardCombinedReferences(s,fn),lo=V.displayLocations(old,po,fo,mo,bo,g),ln=V.displayLocations(s,pn,fn,mn,bn,g);
 a.deepEqual(pn,{...po,files:[...po.files,q.extraFile],miaoli2012ToufenReferenceSHA256:q.extraSHA256});a.deepEqual([mo.size,mn.size,bo.size,bn.size,lo.size,ln.size],[271,274,0,0,0,0]);a.deepEqual([...mn].filter(([id])=>mo.has(id)),[...mo]);a.deepEqual([...ln],[...lo]);a.deepEqual(s.provenance.slice(0,3),z.officialSources);
 for(const [id,v] of Object.entries(z.rows)){const u=s.units.find(u=>u.id===id),x=mn.get(id);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.deepEqual(u.votes,v.votes);a.deepEqual(u.statistics,v.statistics);a.equal(x.id,v.mapId);a.equal(x.sourceTownId,'10005050');a.equal(x.exactElectionDayBoundary,false);a.equal(x.sourceReportingKey,u.referenceReportingKey);a.ok(!mo.has(id));votes+=u.votes.length;fields+=Object.keys(u.statistics).length;maps++;}
 a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile({...s,file:z.shard}),R.reconcile({...old,file:z.shard}));a.deepEqual(R.reconcile(s).issues,[]);
 const id=Object.keys(z.rows)[0],bad=structuredClone(s);bad.units.find(u=>u.id===id).votes[0][1]++;a.deepEqual(V.shardGeometrySelection(g,bad),po);a.deepEqual([...V.shardReferenceMatches(bad,fn)],[...mo]);a.equal(R.reconcile(bad).issues[0].field,'miaoli2012_toufen_reference');a.equal(R.reconcile({...s,file:'wrong.json'}).issues[0].field,'miaoli2012_toufen_reference');
 const badshape=structuredClone(fn);badshape.at(-1).d+='Z';a.deepEqual([...V.shardReferenceMatches(s,badshape)],[...mo]);}
 a.deepEqual([maps,votes,fields],[15,96,60]);
});
