'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),H=require('../history-coverage.js');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))});
test('1991 Lienchiang provisional local returns do not change county denominator or fabricate turnout',async()=>{const r=await H.loadExpansionCoverage('national-assembly',1991,undefined,fetcher),c=r.counties.find(x=>x.county==='连江县'),p=c.assembly1991LienchiangLocalReturns;assert.equal(p.status,'secondary-primary-pending');assert.equal(p.towns.length,4);assert.equal(p.stations.length,13);assert.equal(p.towns.reduce((n,t)=>n+t.validVotes,0),2415);assert.deepEqual(p.towns.map(t=>t.registeredVoters),[1727,670,316,449]);assert(p.towns.every(t=>t.ballotsCast===null&&t.invalidVotes===null));assert.equal(p.registeredVoterSource.pdfPage,45);assert.equal(p.registeredVoterSource.grade,'contemporary_secondary');const section=c.centralEarlySections.find(x=>x.title.startsWith('1991连江四乡'));assert.equal(section.headers.at(-1),'选举人数（同期报道）');assert.deepEqual(section.rows.map(x=>x.at(-1)),[1727,670,316,449]);assert.equal(p.stations.flatMap(t=>t.rawCandidateVotes).filter(x=>x===null).length,1);assert.notEqual(c.status,'core');});

test('1991 Lienchiang rejects the inferred Juguang denominator and any manufactured turnout',async()=>{
 const p='sources/history-expansion/research/1991-lienchiang-assembly-local-returns/evidence.json';
 for(const edit of [d=>d.towns[2].registeredVoters=317,d=>d.registeredVoterSource.originalTownTotalVerified=false,d=>{d.registeredVoterSource.derivedArchiveJuguang.componentRows[0][1]=179},d=>{d.registeredVoterSource.derivedArchiveJuguang.officialTownTotalVerified=true},d=>d.towns[0].ballotsCast=1365,d=>{d.registeredVoterSource={...(d.registeredVoterSource||{}),pdfPage:43}}]){
  const read=async key=>{const r=await fetcher(key);if(key!==p)return r;const data=await r.json();edit(data);return {ok:true,json:async()=>data};};
  await assert.rejects(H.loadExpansionCoverage('national-assembly',1991,undefined,read),/连江分乡票表凭据不符/);
 }
});
