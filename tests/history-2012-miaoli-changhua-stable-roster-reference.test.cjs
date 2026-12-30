'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261225-2012-miaoli-changhua-stable-roster-reference/proof.json'),fs=require('node:fs'),crypto=require('node:crypto');
const {priorToufen}=require('./helpers/tf2012-proof.cjs');
const read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
// Preserve earlier proof baselines; the one new reference is separately verified.
function priorYuanlin(s){const x=s.yuanlin2012DafengReference;if(!x)return s;const fs=require('node:fs'),a=require('node:assert/strict'),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),file='reports/research-handoffs/20261229-2012-yuanlin-dafeng/proof.json',b=fs.readFileSync(file),p=JSON.parse(b),q=p.shards[s.office+'-'+s.ballot],old={...s};delete old.yuanlin2012DafengReference;a.equal(s.countyCode,'10007');a.equal(s.year,2012);a.equal(x.proofFile,file);a.equal(hash(b),'720d120ab2a9d685c3a146966409845e9a82b54bcc1f37dd6be9775e146d292e');a.equal(x.proofSHA256,hash(b));a.deepEqual(x.unitCodes,q.unitCodes);a.deepEqual(Object.values(x.unitCodes),['10007100030']);a.equal(hash(JSON.stringify(old)+'\n'),q.oldShardSHA256);a.equal(x.exactElectionDayBoundary,false);return old;}
test('2012 two counties strict map-only expansion retains old evidence geometries and applies all five independent ballots',()=>{
 let maps=0,votes=0,positive=0;
 for(const [cc,q] of Object.entries(P.counties)){
  const gg=q.geometry,old=read(gg.oldPath),prior=read(gg.priorPath),f=read(gg.newPath);
  A.notEqual(gg.oldPath,gg.newPath);A.equal(hash(gg.oldPath),gg.oldSHA256);A.equal(hash(gg.priorPath),gg.priorSHA256);A.equal(hash(gg.newPath),gg.newSHA256);
  A.deepEqual(f.slice(0,old.length),old);A.equal(old.length,gg.verifiedOldPaths);A.equal(f.length-old.length,gg.verifiedNewPaths);
  const by=new Map(prior.map(x=>[x.id,x]));A.equal(by.size,gg.verifiedNewPaths);
  for(const [b,p] of Object.entries(q.shards)){
   const current=priorYuanlin(priorToufen(read('assets/village-elections/2012-'+b+'/'+cc+'.json'),g)),s={...current,southernCentralGlyph2012Reference:undefined},plan=V.shardGeometrySelection(g,s),m=V.shardReferenceMatches(s,f);
   A.deepEqual(V.validate(s),[]);A.deepEqual(R.reconcile(s).issues,[]);A.equal(m.size,p.after);A.deepEqual(plan.files,[gg.newPath]);A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2011-01-01');A.equal(V.shardCombinedReferences(s,f).size,0);
   for(const r of p.rows){
    const u=s.units.find(u=>u.id===r.id),x=m.get(u.id),previous=by.get(x.id);
    A.deepEqual(u.votes,r.votes);A.deepEqual(u.statistics,r.statistics);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.equal(u.referenceReportingKey,r.referenceReportingKey);A.equal(x.id,r.geoId);A.equal(x.nameOfficial,r.nameOfficial);A.equal(x.townId,r.townCode);A.equal(x.d,previous.d);A.equal(x.sourceReportingKey,r.referenceReportingKey);
    if(u.statistics.valid_votes===0)A.equal(V.result(u,s.candidates).leaders.length,0);positive+=u.statistics.valid_votes>0;votes+=u.votes.length;maps++;
   }
   A.deepEqual(s.units.filter(u=>!m.has(u.id)).map(u=>u.referenceReportingKey).sort(),q.held.map(x=>x[2]).sort());
   const r=p.rows[0],bad=structuredClone(s);bad.units.find(u=>u.id===r.id).nameOfficial='not original scope';A.ok(!V.shardReferenceMatches(bad,f).has(r.id));A.ok(R.reconcile(bad).issues.length>0);
  }
 }
 A.deepEqual([maps,votes,positive],[345,2208,306]);A.equal(P.exactElectionDayBoundary,false);
});
test('2012 two-county cache revision does not modify original 2012 evidence paths',()=>{
 const u=fs.readFileSync('history-villages.js','utf8'),loader=fs.readFileSync('history-loader.js','utf8'),entries=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/data-history-loader-version-chain="([^"']+)/)[1]);A.equal(entries[0],entries[1]);A.ok(entries[0].includes('-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-'));
 for(const [cc,q] of Object.entries(P.counties)){A.ok(u.includes(q.geometry.newPath));for(const b of Object.keys(q.shards))A.ok(u.includes('assets/village-elections/2012-'+b+'/'+cc+'.json'));}
 A.ok(loader.includes('taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1'));A.ok(u.includes("?v=20261225-miaoli-changhua2012-stable69-v1"));
});
