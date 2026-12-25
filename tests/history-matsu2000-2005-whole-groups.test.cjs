const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),V=require('../history-village-core.js'),G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261225-matsu2000-2005-whole-groups/proof.json'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8'));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(require('node:path').join(__dirname,'..',p))).digest('hex');
const f=read(P.geometry.file),old=read(P.geometry.previousFile);
for(const [name,p] of Object.entries(P.cases))test(name+' original whole reporting groups and unchanged values',()=>{
 const s=read('assets/village-elections/'+name+'/09007.json');a.deepEqual(V.validate(s),[]);a.deepEqual(reconcile(s).issues,[]);
 a.equal(sha(P.geometry.file),P.geometry.sha256);a.equal(sha(P.geometry.previousFile),P.geometry.previousSHA256);
 const plan=V.shardGeometrySelection(G,s);a.deepEqual(plan.files,[P.geometry.file]);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.wholeGroupOnlyReference,true);a.equal(plan.date,'2011-01-01');
 const m=V.shardReferenceMatches(s,f),g=V.shardCombinedReferences(s,f);a.equal(m.size,1);a.equal(g.size,7);a.equal(V.shardCombinedReferences(s,old).size,0);
 const ids=[...g.values()].flatMap(x=>x.memberIds);a.equal(ids.length,21);a.equal(new Set(ids).size,21);a.ok(!ids.includes('09007010001'));
 for(const [i,u] of s.units.entries()){
  const r=p.rows[u.id];a.ok(r);a.equal(u.nameOfficial,r[2]);a.deepEqual(u.votes,r[7]);a.deepEqual([u.statistics.registered_voters,u.statistics.ballots_cast,u.statistics.valid_votes,u.statistics.invalid_votes],r[8]);
  if(s.year===2000)a.deepEqual([...u.votes.map(x=>x[1]),u.statistics.valid_votes,u.statistics.invalid_votes,u.statistics.ballots_cast,u.statistics.registered_voters],P.ceremony2000Paper.rowsByStation[i]);
  if(u.unitType==='combined'){
   const item=g.get(u.id);a.ok(item);a.deepEqual([...item.memberIds].sort(),[...r[9]].sort());a.ok(!m.has(u.id));
   if(r[9].length===6){a.equal(item.wholeGroupOnly,true);a.equal(item.d,f.find(x=>x.wholeGroupOnly).d);a.ok(f.every(x=>!item.memberIds.includes(x.id)));}
   else a.equal(item.d,r[9].map(id=>f.find(x=>x.id===id).d).join(' '));
  }
 }
 const bad=structuredClone(s);bad.units[2].nameOfficial='清水村';a.equal(V.shardCombinedReferences(bad,f).size,0);a.deepEqual(V.shardGeometrySelection(G,bad).files,[P.geometry.previousFile]);
 const changed=structuredClone(s);changed.units[1].votes[0][1]++;a.equal(V.shardCombinedReferences(changed,f).size,0);
 const geom=structuredClone(f);geom.find(x=>x.wholeGroupOnly).d+='M0,0Z';a.equal(V.shardCombinedReferences(s,geom).size,0);a.equal(V.shardCombinedReferences(s,f.slice(1)).size,0);
 const reg=structuredClone(G);reg.lienchiang2011WholeGroupUnion.sha256='bad';a.equal(V.shardGeometrySelection(reg,s).wholeGroupOnlyReference,undefined);
});
