'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),V=require('../scripts/village-evaluation.cjs');
const read=p=>JSON.parse(fs.readFileSync(p)),sha=x=>crypto.createHash('sha256').update(JSON.stringify(x)+'\n').digest('hex'),p='assets/village-elections/2026-council-mountain/10010.json',P=read('sources/history-expansion/research/2026-chiayi-mountain-ris-cec-code-zero9/evidence.json'),n=read(p),reg=read('assets/village-geography.json'),geom=read('assets/map-villages-current-2.json');
test('nine exact zero-voter indigenous village official codes, existing 106 maps and reporting scopes unchanged',()=>{
 const o=C.chiayi2026NineZeroOfficialCodesPrior(n);A.ok(o);A.equal(sha(o),P.oldSHA256);A.equal(sha(n),P.newSHA256);
 A.deepEqual(C.chiayi2026NineZeroOfficialCodesPrior({...n,file:p}),o);A.equal(C.chiayi2026NineZeroOfficialCodesPrior({...n,file:'wrong'}),null);
 A.deepEqual(C.validate(n),[]);A.deepEqual(C.chiayi2026OfficialCodesPrior(n),C.chiayi2026OfficialCodesPrior(o));
 const g=C.shardGeometrySelection(reg,n),go=C.shardGeometrySelection(reg,o);A.deepEqual(g,go);A.equal(g.exactElectionDayBoundary,false);
 const m=C.shardReferenceMatches(n,geom),mo=C.shardReferenceMatches(o,geom);A.deepEqual(m,mo);A.equal(m.size,106);
 const q=C.shardCombinedReferences(n,geom),qo=C.shardCombinedReferences(o,geom);A.deepEqual(q,qo);
 A.deepEqual(C.displayLocations(n,g,geom,m,q,reg),C.displayLocations(o,go,geom,mo,qo,reg));
 const x=V.evaluate({...o,file:p},{issues:[]},[],[]),y=V.evaluate({...n,file:p},{issues:[]},[],[]);A.deepEqual([x.missingCodes,y.missingCodes],[10,1]);delete x.missingCodes;delete y.missingCodes;A.deepEqual(x,y);
 const good=new Map(P.accepted.map(x=>[x.id,x]));A.equal(good.size,9);A.equal(P.accepted.flatMap(x=>x.stationProof).length,11);
 for(const u of n.units){const a=good.get(u.id),old=o.units.find(v=>v.id===u.id);if(!a){A.deepEqual(u,old);continue;}A.equal(u.sourceCode,a.risCode);A.deepEqual(u.votes,old.votes);A.deepEqual(u.statistics,old.statistics);A.ok(Object.values(u.statistics).every(v=>v===0));}
 A.equal(n.units.filter(u=>u.sourceCode===null).length,1);A.deepEqual(n.units.find(u=>u.sourceCode===null),P.held[0].originalUnitUnchanged);
 for(const edit of [u=>u.sourceCode='10010999999',u=>u.votes[0][1]++,u=>u.stationIds[0]='9999',u=>u.sourceCodeEvidence.proofFile='wrong']){const s=structuredClone(n);edit(s.units.find(u=>good.has(u.id)));A.equal(C.chiayi2026NineZeroOfficialCodesPrior(s),null)}
});
