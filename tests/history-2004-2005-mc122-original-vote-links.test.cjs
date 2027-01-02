'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-village-core.js'),H=require('./helpers/mc-2004-2005-122-proof.cjs');
const ui=fs.readFileSync('history-villages.js','utf8'),start=ui.indexOf('const mc122SourcePins='),end=ui.indexOf('function sourceFor(',start);A.ok(start>=0&&end>start);
const sourceFor=new Function('loaded','u',ui.slice(start,end)+'\nreturn sourceInfo(u);');
const registry=JSON.parse(fs.readFileSync('assets/village-geography.json'));
function context(s,f){const plan=C.shardGeometrySelection(registry,s),matches=C.shardReferenceMatches(s,f);return {shards:[s],geometryByCounty:new Map([[s.countyCode,plan]]),matches};}
test('122 proven historical reference villages have exact original ticket links, old rows and all holds stay unmodified',()=>{
 let accepted=0,negative=0;
 for(const [year,office] of [[2004,'legislative'],[2005,'mayor']])for(const co of ['10005','10007']){
  const file='assets/village-elections/'+year+'-'+office+'-regional/'+co+'.json',s=JSON.parse(fs.readFileSync(file)),h=H.verifyAndPriorMC122(s,C),cur=context(s,h.currentFeatures),prior=context(h.shard,h.features),key=year===2004?'mc2004Legislative61Reference':'mc2005Mayor61Reference',pin=s[key],proof=JSON.parse(fs.readFileSync(pin.proofFile)),q=proof.counties[co];
  const expected=s.provenance.find(p=>p.url.startsWith('https://db.cec.gov.tw/static/elections/data/tickets/')&&p.delivery===(year===2004?'official_direct_village_and_town_scope':'official_direct_original_scope'));A.ok(expected&&/^[0-9a-f]{64}$/.test(expected.sha256));A.equal(h.ids.size,co==='10005'?21:40);
  for(const u of s.units){if(h.ids.has(u.id)){A.deepEqual(sourceFor(cur,u),expected);A.equal(sourceFor(prior,u),null);accepted++;}else A.deepEqual(sourceFor(cur,u),sourceFor(prior,u),u.id);}
  const u=s.units.find(x=>h.ids.has(x.id)),mut=(fn)=>{const b=structuredClone(s);fn(b);const v=b.units.find(x=>x.id===u.id);A.equal(sourceFor(context(b,h.currentFeatures),v),null);negative++;};
  mut(b=>b[key].proofFile='wrong.json');mut(b=>b[key].proofSHA256='0'.repeat(64));mut(b=>b[key].unitCodes[u.id]='bad');mut(b=>b.provenance.find(x=>x.url===expected.url).sha256='0'.repeat(64));mut(b=>b.provenance.find(x=>x.url===expected.url).url='https://example.invalid/');mut(b=>b.provenance.find(x=>x.url===expected.url).delivery='wrong');mut(b=>b.units.find(x=>x.id===u.id).votes[0][1]++);mut(b=>b.units.find(x=>x.id===u.id).statistics.valid_votes++);mut(b=>delete b[key]);
  for(const [k,v] of [['id','different-map'],['sourceReportingKey','different-row'],['nameOfficial','different-name'],['exactElectionDayBoundary',true]]){const matches=new Map(cur.matches);matches.set(u.id,{...matches.get(u.id),[k]:v});A.equal(sourceFor({...cur,matches},u),null);negative++;}
  const plan=cur.geometryByCounty.get(co),geometryByCounty=new Map([[co,{...plan,[year===2004?'mcLeg2004ReferenceSHA256':'mcMayor2005ReferenceSHA256']:'0'.repeat(64)}]]);A.equal(sourceFor({...cur,geometryByCounty},u),null);negative++;
 }
 A.equal(accepted,122);A.equal(negative,56);
});
