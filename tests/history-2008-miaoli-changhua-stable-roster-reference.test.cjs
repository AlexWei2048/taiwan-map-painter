'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261226-2008-miaoli-changhua-stable-roster-reference/proof.json'),fs=require('node:fs'),crypto=require('node:crypto');
const read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('2008 two counties exact 90 stable villages and five independent original ballots preserve old data and geometry',()=>{
 let maps=0,cells=0,positive=0;
 for(const [cc,q] of Object.entries(P.counties)){
 const old=read(q.geometry.oldPath),f=read(q.geometry.newPath),prior=q.geometry.prior.flatMap(([p,h])=>{A.equal(hash(p),h);return read(p)}),by=new Map(prior.map(f=>[f.id,f]));
 A.notEqual(q.geometry.oldPath,q.geometry.newPath);A.equal(hash(q.geometry.oldPath),q.geometry.oldSHA256);A.equal(hash(q.geometry.newPath),q.geometry.newSHA256);A.deepEqual(f.slice(0,old.length),old);A.equal(f.length,old.length+q.geometry.verifiedNewPaths);
 for(const [b,p] of Object.entries(q.shards)){
  const original=read('assets/village-elections/2008-'+b+'/'+cc+'.json'),s={...original,fuxing2008Reference:undefined},plan=V.shardGeometrySelection(g,s),m=V.shardReferenceMatches(s,f);
  A.deepEqual(V.validate(s),[]);A.deepEqual(R.reconcile(s).issues,[]);A.equal(m.size,p.after);A.equal(plan.exactElectionDayBoundary,false);A.deepEqual(plan.files,[q.geometry.newPath]);A.equal(plan.date,'2011-01-01');
  for(const r of p.rows){const u=s.units.find(u=>u.id===r.id),x=m.get(u.id),old=by.get(x.id);A.deepEqual(u.votes,r.votes);A.deepEqual(u.statistics,r.statistics);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.equal(u.originalReportingKey,r.originalReportingKey);A.equal(x.id,r.geoId);A.equal(x.nameOfficial,r.nameOfficial);A.equal(x.townId,r.townCode);A.equal(old.d,x.d);A.equal(q.mapRows[x.id].rosterName,x.nameOfficial);A.ok(q.mapRows[x.id].rosterHex);if(u.statistics.valid_votes===0)A.equal(V.result(u,s.candidates).leaders.length,0);positive+=u.statistics.valid_votes>0;cells+=u.votes.length;maps++}
  A.deepEqual(s.units.filter(u=>!m.has(u.id)).map(u=>[u.id,u.nameOfficial,u.townCode,u.unitType]),p.held);if(cc==='10007'&&s.office==='legislative'){const held=q.priorScopeDiscrepancy[b];A.equal(held.length,22);for(const [id,name,officialCounty,archived] of held){const u=s.units.find(x=>x.id===id);A.equal(officialCounty,'10007000');A.equal(archived,'source:03:007:005');A.equal(u.nameOfficial,name);A.equal(u.townCode,archived);A.ok(!m.has(id));A.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,id));}}
  const r=p.rows[0],bad=structuredClone(s);bad.units.find(u=>u.id===r.id).nameOfficial='not original scope';A.ok(!V.shardReferenceMatches(bad,f).has(r.id));A.ok(R.reconcile(bad).issues.length>0);
 }
 }
 A.deepEqual([maps,cells,positive],[450,2716,371]);
});
test('2008 two-county exact cache revision and old graph files preserved',()=>{
 const u=fs.readFileSync('history-villages.js','utf8'),l=fs.readFileSync('history-loader.js','utf8'),e=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)[1]);A.equal(e[0],e[1]);A.ok(e[0].includes('-miaoli-changhua2008-stable90-v1'));A.ok(l.includes('-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1'));for(const [cc,q] of Object.entries(P.counties)){A.ok(u.includes(q.geometry.newPath));for(const b of Object.keys(q.shards))A.ok(u.includes('assets/village-elections/2008-'+b+'/'+cc+'.json'));const s=read('assets/village-elections/2004-legislative-regional/'+cc+'.json'),plan=V.shardGeometrySelection(g,s);A.ok(plan.files.includes(q.geometry.oldPath));A.ok(!plan.files.includes(q.geometry.newPath));}
});
