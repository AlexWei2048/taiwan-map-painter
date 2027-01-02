'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs');
const p=require('../sources/history-expansion/research/2026-changhua-indigenous-ris-cec-code/evidence.json');
const read=f=>JSON.parse(fs.readFileSync(f)),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
test('457 exact original 2026 Changhua Indigenous codes only, preserving all accepted whole groups and historical reference maps',()=>{
 const ref=read('assets/village-history/2026-11-26-council-canonical/10007.json'),g=read('assets/village-geography.json');
 for(const [i,n,single,groups] of [[0,192,408,26],[1,265,425,25]]){
  const x=p.shards[i],live=require('./helpers/changhua-2026-original16-proof.cjs').verifyAndPriorChanghua16(read(x.path)),prior=C.changhua2026OfficialCodesPrior(live),adapter=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs'),base=prior?adapter.check(read,prior).base:null,liveById=new Map(live.units.map(u=>[u.id,u])),s=base?{...base,units:base.units.map(u=>liveById.get(u.id))}:live,o=C.changhua2026OfficialCodesPrior(s);A.ok(o);A.equal(hash(JSON.stringify(s)+x.suffix),x.newSHA256);A.equal(hash(JSON.stringify(o)+x.suffix),x.oldSHA256);
  A.deepEqual(C.changhua2026OfficialCodesPrior({...s,file:x.path}),o);A.equal(C.changhua2026OfficialCodesPrior({...s,file:'wrong'}),null);A.equal(C.changhua2026OfficialCodesPrior({...s,extra:true}),null);
  A.equal(x.accepted.length,n);A.equal(s.units.filter(u=>u.sourceCode).length,n);A.equal(s.units.length,single+groups);
  const ids=new Map(x.accepted.map(u=>[u.id,u]));A.equal(ids.size,n);
  for(const u of s.units){const old=o.units.find(a=>a.id===u.id);A.ok(old);if(ids.has(u.id)){const a=ids.get(u.id);A.equal(u.sourceCode,a.code);A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');A.equal(u.unitType,'village');A.ok(u.statistics.registered_voters>0);A.deepEqual(u.stationIds,a.rows.map(r=>r.station));}else A.deepEqual(u,old);}
  A.deepEqual(C.shardGeometrySelection(g,s),C.shardGeometrySelection(g,o));A.equal(C.shardGeometrySelection(g,s).exactElectionDayBoundary,false);
  A.deepEqual(C.shardReferenceMatches(s,ref),C.shardReferenceMatches(o,ref));A.equal(C.shardReferenceMatches(s,ref).size,single);
  A.deepEqual(C.shardCombinedReferences(s,ref),C.shardCombinedReferences(o,ref));A.equal(C.shardCombinedReferences(s,ref).size,groups);
  A.deepEqual(R.reconcile(s),R.reconcile(o));const v=V.evaluate(s,{issues:[]},[],[],null),w=V.evaluate(o,{issues:[]},[],[],null);A.equal(v.missingCodes,w.missingCodes-n);A.deepEqual({...v,missingCodes:w.missingCodes},w);
  for(const tamper of [t=>t.units[0].votes[0][1]++,t=>t.units.find(u=>u.sourceCode).sourceCode='10007000000',t=>t.units.find(u=>u.sourceCode).sourceCodeEvidence.risMonths[0]='11508']){const t=structuredClone(s);tamper(t);A.equal(C.changhua2026OfficialCodesPrior(t),null);}
 }
});
