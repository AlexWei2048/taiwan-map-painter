'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261226-taoyuan2008-stable-roster-reference/proof.json'),fs=require('node:fs'),crypto=require('node:crypto');
const read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('2008 Taoyuan original five ballots link 307,307,304,304,304 historical geometries without changing any votes or unresolved scopes',()=>{
 const old=read(P.geometry.oldPath),f=read(P.geometry.newPath),prior=P.geometry.prior.flatMap(([p,h])=>{A.equal(hash(p),h);return read(p)}),by=new Map(prior.map(f=>[f.id,f]));
 A.notEqual(P.geometry.oldPath,P.geometry.newPath);A.equal(hash(P.geometry.oldPath),P.geometry.oldSHA256);A.equal(hash(P.geometry.newPath),P.geometry.newSHA256);A.deepEqual(f.slice(0,149),old);A.equal(f.length,456);
 let maps=0,cells=0,positive=0;
 for(const [b,p] of Object.entries(P.shards)){
  const s=read('assets/village-elections/2008-'+b+'/10003.json'),plan=V.shardGeometrySelection(g,s),m=V.shardReferenceMatches(s,f);
  A.deepEqual(V.validate(s),[]);A.deepEqual(R.reconcile(s).issues,[]);A.equal(m.size,p.after);A.equal(plan.exactElectionDayBoundary,false);A.deepEqual(plan.files,[P.geometry.newPath]);A.equal(plan.date,'2011-01-01');
  for(const r of p.rows){const u=s.units.find(u=>u.id===r.id),x=m.get(u.id),old=by.get(x.id);A.deepEqual(u.votes,r.votes);A.deepEqual(u.statistics,r.statistics);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.equal(u.originalReportingKey,r.originalReportingKey);A.equal(x.id,r.geoId);A.equal(x.nameOfficial,r.nameOfficial);A.equal(x.townId,r.townCode);A.equal(old.d,x.d);A.equal(x.geoOriginalId,P.mapRows[x.id].geoOriginalId);if(u.statistics.valid_votes===0)A.equal(V.result(u,s.candidates).leaders.length,0);positive+=u.statistics.valid_votes>0;cells+=u.votes.length;maps++}
  A.deepEqual(s.units.filter(u=>!m.has(u.id)).map(u=>[u.id,u.nameOfficial,u.townCode,u.unitType]),p.held);A.equal(s.units.filter(u=>u.unitType==='unresolved').length,p.rows.length===304?6:0);
  const r=p.rows[0],bad=structuredClone(s);bad.units.find(u=>u.id===r.id).nameOfficial='not original scope';A.ok(!V.shardReferenceMatches(bad,f).has(r.id));A.ok(R.reconcile(bad).issues.length>0);
 }
 A.deepEqual([maps,cells,positive],[1526,8916,1463]);
});
test('2008 new historical geometry is independently cache-versioned while 2004 old geometry remains pinned',()=>{
 const u=fs.readFileSync('history-villages.js','utf8'),l=fs.readFileSync('history-loader.js','utf8'),entry=['index.html','map-v60.html'].map(f=>fs.readFileSync(f,'utf8').match(/data-history-loader-version-chain="([^"']+)/)[1]);
 A.equal(entry[0],entry[1]);A.ok(entry[0].includes('-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1'));A.ok(l.includes('-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1'));
 A.ok(u.includes(P.geometry.newPath+"'?'?v=20261226-taoyuan2008-stable307-v1"));for(const b of Object.keys(P.shards))A.ok(u.includes('assets/village-elections/2008-'+b+'/10003.json'));
 const s=read('assets/village-elections/2004-legislative-regional/10003.json'),plan=V.shardGeometrySelection(g,s);A.ok(plan.files.includes(P.geometry.oldPath));A.ok(!plan.files.includes(P.geometry.newPath));
});
