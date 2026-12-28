const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json');
const p="reports/research-handoffs/20261227-1994-provincial-glyph22/proof.json",read=f=>JSON.parse(fs.readFileSync(f)),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),proof=read(p);
test('1994 governor and provincial council 22 same-town historical references preserve original votes and existing gray scopes',()=>{
 a.equal(hash(p),"bff4fc8e55c68d7ea08670c03177d7902bd1d1ef5e7fb6aba72fa9ea16f1dcef");a.equal(proof.exactElectionDayBoundary,false);a.equal(proof.sources.length,8);a.equal(proof.sources.reduce((n,q)=>n+q.docs.length,0),32);a.equal(new Set(proof.sources.flatMap(q=>q.docs.map(d=>d.url))).size,20);
 a.equal(hash(proof.administrativeEvidence.priorProofFile),proof.administrativeEvidence.priorProofSHA256);
 a.deepEqual(proof.geometryReplay.results.map(z=>[z.cc,z.oldFeatures,z.oldInvalid]),[['10001',902,[]],['10007',545,[]],['10009',380,[]],['10011',516,[]]]);
 let n=0,votes=0,stats=0;
 for(const [key,row] of Object.entries(proof.shards)){
  const s=read(row.file),prior={...s,provincial1994HistoricalGlyphReference:undefined},q=s.provincial1994HistoricalGlyphReference,plan=V.shardGeometrySelection(g,s),old=V.shardGeometrySelection(g,prior);
  a.deepEqual(old,row.oldPlan);a.deepEqual(plan.files,[...old.files,...(row.extraFile?[row.extraFile]:[])]);a.equal(plan.exactElectionDayBoundary,false);a.equal(hash(q.oldFile),q.oldSHA256);if(q.extraFile)a.equal(hash(q.extraFile),q.extraSHA256);
  const f=plan.files.flatMap(read),of=old.files.flatMap(read),m=V.shardReferenceMatches(s,f),om=V.shardReferenceMatches(prior,of),b=V.shardCombinedReferences(s,f),ob=V.shardCombinedReferences(prior,of),d=V.displayLocations(s,plan,f,m,b,g),od=V.displayLocations(prior,old,of,om,ob,g);
  a.equal(om.size,row.oldSingles);a.equal(m.size,row.oldSingles+row.rows.length);a.deepEqual([...m].filter(([id])=>!row.rows.some(z=>z.unit.id===id)),[...om]);a.deepEqual(b,ob);a.equal(b.size,row.oldGroups);a.deepEqual(d,od);a.equal(d.size,row.oldDisplayOnly);
  const src=proof.sources.find(x=>x.path===row.file);
  for(const z of row.rows){
   const u=s.units.find(x=>x.id===z.unit.id),x=m.get(u.id),top=proof.topology[s.countyCode][z.geoId],orig=read(z.sourceFile).find(x=>x.id===z.geoId),rr=src.rows.find(r=>r.id===u.id);
   a.deepEqual(u,z.unit);a.equal(x.id,z.geoId);a.equal(x.townId,u.townCode);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.sourceReportingKey,u.originalReportingKey);a.equal(x.exactElectionDayBoundary,false);
   a.equal(hash(z.sourceFile),z.sourceSHA256);a.equal(x.d,orig.d);a.ok(top.valid&&top.exactShape&&!top.invalid.length&&!top.positiveOverlap.length&&!top.intersectionErrors.length);
   a.equal(rr.ok,true);a.deepEqual(rr.formalStats,rr.nccuStats);a.deepEqual(rr.fStats,rr.nStats);a.deepEqual(rr.fStats,rr.cStats);a.deepEqual(rr.fVotes,rr.nVotes);a.deepEqual(rr.fVotes,rr.cVotes);
   a.deepEqual(rr.formalVotes,rr.nccuVotes.map(([n,v,name])=>[n,v,rr.nameWhitespaceOnly?name.replaceAll(' ',''):name]));a.equal(rr.townRows,rr.formalTownRows);a.equal(u.sourceCode,null);a.ok(u.statistics.valid_votes>0&&!om.has(u.id)&&!b.has(u.id)&&!od.has(u.id));
   votes+=u.votes.length;stats+=4;n++;
  }
  a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s),R.reconcile(prior));
  const bad={...s,provincial1994HistoricalGlyphReference:{...q,proofSHA256:'0'.repeat(64)}},x=f.find(x=>x.id===row.rows[0].geoId);
  a.deepEqual(V.shardReferenceMatches(bad,f),om);a.deepEqual(V.shardGeometrySelection(g,bad),old);a.equal(R.reconcile(bad).issues[0].field,'provincial1994_historical_glyph_reference');a.deepEqual(V.shardReferenceMatches(s,[...f,x]),om);a.deepEqual(V.shardReferenceMatches(s,f.map(y=>y.id===x.id?{...y,nameOfficial:'錯名'}:y)),om);a.deepEqual(V.shardReferenceMatches(s,f.filter(y=>y.id!==x.id)),om);
 }
 a.deepEqual([n,votes,stats],[22,211,88]);
});
