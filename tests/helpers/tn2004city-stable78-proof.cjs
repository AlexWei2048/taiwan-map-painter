const A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function verifyAndPriorTN0421(s,C,features){
 if(!s?.tainanCity2004Stable78Reference)return {shard:s,features};
 const raw=fs.readFileSync('assets/village-elections/2004-legislative-regional/10021.json'),R=require('../../scripts/village-reconciliation.cjs'),pin=s.tainanCity2004Stable78Reference,P=JSON.parse(fs.readFileSync(pin.proofFile)),G=JSON.parse(fs.readFileSync('assets/village-geography.json'));
 A.equal(hash(raw),'c9b6996a737c2ff9b123725f11a55dd94ae046c519216ec4b44e0ab015efd91a');A.equal(hash(fs.readFileSync(pin.proofFile)),'a6267dff40e34acb46d14d197e323c203602a55a73519f210ebf65c399c436c4');A.deepEqual(JSON.parse(raw),s);
 const old=R.checkedTN0421Proof(s);A.ok(old);A.equal(hash(Buffer.from(JSON.stringify(old)+'\n')),'666f8702809999d41027ace407a5a0e8484d0570f5885806f3e7c6913afcfd3c');A.equal(hash(R.restoreTN0421SourceBytes(pin.sourceFile,raw,pin.oldShardSHA256)),pin.oldShardSHA256);
 const plan=C.shardGeometrySelection(G,s),priorPlan=C.shardGeometrySelection(G,old),f=plan.files.flatMap((p,i)=>{const b=fs.readFileSync(p);A.equal(hash(b),pin.geometrySHA256s[i]);return JSON.parse(b)}),of=priorPlan.files.flatMap(p=>JSON.parse(fs.readFileSync(p)));
 if(features)A.deepEqual(features,f);const m=C.shardReferenceMatches(s,f),om=C.shardReferenceMatches(old,of),g=C.shardCombinedReferences(s,f),og=C.shardCombinedReferences(old,of),l=C.displayLocations(s,plan,f,m,g,G),ol=C.displayLocations(old,priorPlan,of,om,og,G);A.deepEqual([m.size,l.size,g.size,om.size,ol.size,og.size],[220,2,0,142,39,0]);A.deepEqual(g,og);for(const[id,v]of om)A.deepEqual(m.get(id),v);
 const additions=new Set(P.rows.map(q=>q.id));A.equal(additions.size,78);for(const q of P.rows){const u=s.units.find(x=>x.id===q.id),v=m.get(q.id);A.ok(v);A.equal(v.id,q.code);A.equal(v.nameOfficial,q.name);A.equal(v.townId,u.townCode);A.equal(v.exactElectionDayBoundary,false);A.equal(om.has(q.id),false);A.equal(ol.has(q.id),q.kind==='location-upgrade');A.equal(l.has(q.id),false);}for(const[id,v]of ol)if(!additions.has(id))A.deepEqual(l.get(id),v);for(const id of P.heldOther){A.equal(m.has(id),false);A.equal(l.has(id),ol.has(id));}
 return {shard:old,features:of};
}
module.exports={verifyAndPriorTN0421};
