'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261226-2008-fuxing-glyph-town-scope/proof.json'),fs=require('node:fs'),crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('2008 Fuxing four distinct ballot source scope: exact 88 prior independent village reports use unchanged historical geometry',()=>{
 const f=read(P.geometry.file);A.equal(hash(P.geometry.file),P.geometry.sha256);A.equal(f.length,585);A.equal(P.geometry.zeroSymmetricDifference,22);A.equal(P.geometry.positiveOverlap,0);let links=0,zero=0,cells=0,stats=0;
 for(const b of ['regional','party','plains','mountain']){
  const p=P.shards[b],s=read(p.path),before={...s,fuxing2008Reference:undefined},plan=V.shardGeometrySelection(g,s),old=V.shardReferenceMatches(before,f),m=V.shardReferenceMatches(s,f);
  A.deepEqual(plan,V.shardGeometrySelection(g,before));A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2011-01-01');A.deepEqual(plan.files,[P.geometry.file]);A.equal(m.size,old.size+22);A.deepEqual([...m].slice(0,old.size),[...old]);A.deepEqual(V.shardCombinedReferences(s,f),V.shardCombinedReferences(before,f));A.deepEqual(R.reconcile(s),R.reconcile(before));A.deepEqual(V.validate(s),[]);
  A.equal(hash(s.fuxing2008Reference.proofFile),s.fuxing2008Reference.proofSHA256);A.equal(p.rows.length,22);
  for(const r of p.rows){const u=s.units.find(x=>x.id===r.id),x=m.get(u.id);A.ok(!old.has(u.id));A.equal(x.id,r.geoId);A.equal(x.townId,'10007060');A.equal(u.townCode,'source:03:007:005');A.equal(u.sourceTownOfficial,'褔興鄉');A.equal(u.originalCECRISTownCode,'10007000');A.equal(x.nameOfficial,u.nameOfficial);A.deepEqual(u.votes,r.votes);A.deepEqual(u.statistics,r.statistics);A.equal(u.sourceCode,null);A.equal(u.unitType,'village');A.deepEqual(u.memberSourceCodes,[]);links++;cells+=u.votes.length;stats+=Object.keys(u.statistics).length;if(u.statistics.valid_votes===0){zero++;A.equal(V.result(u,s.candidates).leaders.length,0)}}
  const bad=structuredClone(s);bad.units.find(x=>x.id===p.rows[0].id).sourceTownOfficial='wrong';A.deepEqual(V.shardReferenceMatches(bad,f),old);A.ok(R.reconcile(bad).issues.length>0);
  const tamper=structuredClone(s);tamper.fuxing2008Reference.unitCodes[p.rows[0].id]=p.rows[1].geoId;A.deepEqual(V.shardReferenceMatches(tamper,f),old);A.ok(R.reconcile(tamper).issues.length>0);
  A.deepEqual(V.shardReferenceMatches(s,f.filter(x=>x.id!==p.rows[0].geoId)),old);
 }
 A.deepEqual([links,cells,stats,zero],[88,594,352,31]);
 const s=read(P.shards.president.path);A.ok(!s.fuxing2008Reference);A.ok(P.shards.president.rows.every(r=>V.shardReferenceMatches(s,f).has(r.id)));
});
test('2008 Fuxing cache exact scope changes only its four legislative shards, not old shared GIS',()=>{
 const ss=fs.readFileSync('history-villages.js','utf8'),l=fs.readFileSync('history-loader.js','utf8'),es=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)[1]);A.equal(es[0],es[1]);A.ok(es[0].includes('-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1'));A.ok(l.includes('-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1'));const exact=['regional','party','plains','mountain'].map(b=>'assets/village-elections/2008-legislative-'+b+'/10007.json');A.ok(ss.includes(JSON.stringify(exact)+".includes(entry.file)?'?v=20261226-fuxing2008-scope22-v1'"));A.ok(ss.includes("path==='assets/village-history/2011-01-01/09007-1991-three-original-groups-reference.json'?'?v=20261226-matsu1991-topology3-v1'"));
});
