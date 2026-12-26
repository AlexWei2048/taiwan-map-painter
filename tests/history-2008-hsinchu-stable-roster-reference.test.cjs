'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261226-2008-hsinchu-stable-roster-reference/proof.json'),fs=require('node:fs'),crypto=require('node:crypto');
const read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('2008 Hsinchu exact 22 stable villages and five independent original ballots preserve all old data and geometry',()=>{
 const cc='10004',q=P.counties[cc],old=read(q.geometry.oldPath),f=read(q.geometry.newPath),prior=q.geometry.prior.flatMap(([p,h])=>{A.equal(hash(p),h);return read(p)}),by=new Map(prior.map(f=>[f.id,f]));
 A.equal(hash(q.geometry.oldPath),q.geometry.oldSHA256);A.equal(hash(q.geometry.newPath),q.geometry.newSHA256);A.deepEqual(f.slice(0,old.length),old);A.equal(old.length,160);A.equal(f.length,182);A.equal(q.geometry.verifiedCoordinateSets,182);A.equal(q.geometry.bboxPairs,80);A.deepEqual(q.geometry.materialOverlapPairs,[]);A.equal(P.rawSources.roster.length+P.rawSources.archiveDates.length,12);
 let maps=0,cells=0,positive=0;
 for(const [b,p] of Object.entries(q.shards)){
  const s=read('assets/village-elections/2008-'+b+'/'+cc+'.json'),plan=V.shardGeometrySelection(g,s),m=V.shardReferenceMatches(s,f);
  A.deepEqual(V.validate(s),[]);A.deepEqual(R.reconcile(s).issues,[]);A.equal(m.size,182);A.equal(plan.exactElectionDayBoundary,false);A.deepEqual(plan.files,[q.geometry.newPath]);A.equal(plan.date,'2011-01-01');A.equal(p.before,160);A.equal(p.after,182);A.equal(p.rows.length,22);
  for(const r of p.rows){const u=s.units.find(u=>u.id===r.id),x=m.get(u.id),p=by.get(x.id);A.deepEqual(u.votes,r.votes);A.deepEqual(u.statistics,r.statistics);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.equal(u.originalReportingKey,r.originalReportingKey);A.equal(x.id,r.geoId);A.equal(x.nameOfficial,r.nameOfficial);A.equal(x.townId,r.townCode);A.deepEqual(p,x);A.equal(q.mapRows[x.id].rosterName,x.nameOfficial);A.equal(q.mapRows[x.id].rosterSnapshots,12);if(u.statistics.valid_votes===0)A.equal(V.result(u,s.candidates).leaders.length,0);positive+=u.statistics.valid_votes>0;cells+=u.votes.length;maps++}
  A.deepEqual(s.units.filter(u=>!m.has(u.id)).map(u=>[u.id,u.nameOfficial,u.townCode,u.unitType]),p.held);
  if(b==='president-regional'){A.equal(p.held.length,1);A.equal(p.held[0][1],'義興村、嘉樂村');A.equal(p.held[0][3],'combined');A.ok(!m.has(p.held[0][0]));}else A.deepEqual(p.held,[]);
  const r=p.rows[0],bad=structuredClone(s);bad.units.find(u=>u.id===r.id).nameOfficial='not original scope';A.ok(!V.shardReferenceMatches(bad,f).has(r.id));A.ok(R.reconcile(bad).issues.length>0);
 }
 A.deepEqual([maps,cells,positive],[110,638,97]);A.equal(P.summary.newVoteCells,0);A.equal(P.summary.newStatistics,0);A.equal(P.summary.legalBoundaryIncrement,0);
});
test('2008 Hsinchu exact cache revision preserves older original graph pins',()=>{
 const u=fs.readFileSync('history-villages.js','utf8'),l=fs.readFileSync('history-loader.js','utf8'),e=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)[1]);A.equal(e[0],e[1]);A.ok(e[0].includes('-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-lanyu-partial-count-v1-assembly96-taichung-county-first-candidacy-v1'));A.ok(l.includes('-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1'));const q=P.counties['10004'];A.ok(u.includes(q.geometry.newPath));for(const b of Object.keys(q.shards))A.ok(u.includes('assets/village-elections/2008-'+b+'/10004.json'));const s=read('assets/village-elections/2004-legislative-regional/10004.json'),plan=V.shardGeometrySelection(g,s);A.ok(plan.files.includes(q.geometry.oldPath));A.ok(!plan.files.includes(q.geometry.newPath));
});
