'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261225-2010-four-metro-glyph-reference/proof.json');
test('2010 four independent ballots: exact original glyph and RIS code pins recover only 18 historical references',()=>{
 const keys=Object.keys(proof.shards);A.equal(keys.length,16);let n=0,total=0;
 for(const k of keys){
  const [code,office,ballot]=k.split('-'),s=require('../assets/village-elections/2010-'+office+'-'+ballot+'/'+code+'.json'),spec=proof.shards[k];let plan=V.shardGeometrySelection(g,s);A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2011-01-01');A.equal(plan.status,'historical_reference');
  const raw=plan.files.flatMap(f=>require('../'+f)),m=V.shardReferenceMatches(s,raw);A.equal(m.size,spec.after);A.equal(spec.after-spec.before,spec.rows.length);
  for(const r of spec.rows){const u=s.units.find(u=>u.id===r.id),f=m.get(u.id),gp=proof.geometry[code].find(x=>x.feature.id===r.geoId).feature;A.deepEqual(u.statistics,r.statistics);A.deepEqual(u.votes,r.votes);A.equal(u.sourceCode,null);A.equal(u.originalReportingKey,r.reportingKey);A.equal(f.nameOfficial,r.nameOfficial);A.equal(f.id,r.geoId);A.equal(f.d,gp.d);A.equal(f.geoNameOfficial,gp.geoNameOfficial);A.equal(f.townId,r.townCode);A.equal(f.originalReportingKey,r.mayorKey);
   const broken={...s,units:s.units.map(v=>v.id===u.id?{...v,nameOfficial:'not this source'}:v)};A.equal(V.shardReferenceMatches(broken,raw).has(u.id),false);n++;total+=u.votes.length;
  }
  A.deepEqual(R.reconcile(s).issues,[]);
  const held=proof.held[code]||[];for(const key of held){const u=s.units.find(u=>u.originalReportingKey.split(':').filter((x,i)=>office==='mayor'||i!==1).join(':')===key);A.ok(u);A.equal(m.has(u.id),false)}
 }
 A.equal(n,72);A.equal(total,405);
});
test('2010 map and shard caches are scoped to actual changed paths',()=>{
 const fs=require('node:fs'),u=fs.readFileSync('history-villages.js','utf8'),entry=['index.html','map-v60.html'].map(f=>fs.readFileSync(f,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)?.[1]);A.equal(entry[0],entry[1]);A.ok(entry[0].endsWith('-metro2010-glyph18-v1-finalmetro2014-code-name-v1-assembly96-changhua-occupation-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-keelung1994-wu-baoyu-v1-taoyuan2014-kanglang-display-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1-penghu1989-station92-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-lanyu-partial-count-v1-assembly96-taichung-county-first-candidacy-v1-township-unknown-candidate-v1-assembly96-pingtung-first-candidacy-v1-pingtung-by-winners-v1-kaohsiung1989-initial-vote-correction-v1-pr168-southeast-v1-pr291-chen-incumbent-v1-jianshi1998-final-partial-v1-taitung-lugu-winners-v1-dialog-null-v2-yunlin2022-source-replay-v1-kinmen2018-source-replay-v1-taipei1989-tenure5-v1-taipei1989-tenure3-v1-hsinchu1994-bridged-tenure6-v1-pr414-partial-township-count-v1-lienchiang2022-council-town-replay-v1-council-town-count-display-v1-penghu2022-council-town-replay-v1-keelung1994-nonincumbent2-v1-pingtung1998-2002-council-town-replay-v1'));
 for(const k of Object.keys(proof.shards)){const [code,office,ballot]=k.split('-');A.ok(u.includes('assets/village-elections/2010-'+office+'-'+ballot+'/'+code+'.json'));}
 A.ok(u.includes("includes(path)?'?v=20261225-metro2010-glyph18-v1'"));
});
