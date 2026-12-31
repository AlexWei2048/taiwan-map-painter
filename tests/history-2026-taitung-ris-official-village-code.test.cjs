'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),child=require('node:child_process');
const C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),{evaluate}=require('../scripts/village-evaluation.cjs');
const proofPath='sources/history-expansion/research/2026-taitung-ris-cec-official-village-code-417/evidence.json',read=p=>JSON.parse(fs.readFileSync(p,'utf8')),P=read(proofPath),G=read('assets/village-geography.json');
const git=b=>crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
test('Taitung 417 official RIS village codes: exact three ordinary ballots, disabled names and separate mountain station scopes',()=>{
 const r=child.spawnSync('python3',[proofPath.replace('evidence.json','verify.py')],{encoding:'utf8',maxBuffer:1024*1024});assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/PASS 417/);
 assert.equal(Object.keys(P.onlineScopeRows).length,236);assert.equal(P.separateMountainNoticeExceptions.length,2);assert.equal(P.noticeLiteralNeighborDifferences.length,68);assert.equal(P.disabledDirectoryLabels.length,11);
 let count=0;for(const q of P.shards){const s=read(q.path),old=structuredClone(s),good=new Map(q.good.map(r=>[r.id,r]));for(const u of old.units){if(good.has(u.id)){u.sourceCode=null;u.sourceCodeStatus='not_in_source_pending';delete u.sourceCodeEvidence}}
  assert.equal(git(Buffer.from(JSON.stringify(old)+'\n')),q.oldBlob);assert.deepEqual(C.validate(s),[]);const a=reconcile(old),b=reconcile(s);assert.deepEqual(a,b);assert.deepEqual(b.issues,[]);
  const x=evaluate({...old,file:q.path},{issues:[]},[],[]),y=evaluate({...s,file:q.path},{issues:[]},[],[]);
  assert.deepEqual([x.missingCodes,y.missingCodes,x.state,y.state,x.status.roster,y.status.roster],[139,0,'partial','partial_verified','partial','unknown']);
  delete x.missingCodes;delete y.missingCodes;delete x.state;delete y.state;delete x.status.roster;delete y.status.roster;assert.deepEqual(x,y);
  function valid(u,r){return !!r&&u.id===r.id&&u.unitType==='village'&&u.sourceCode===r.code&&u.sourceCodeStatus==='official_ris_election_period_corroborated'&&u.countyOfficial===r.county&&u.townOfficial===r.town&&u.nameOfficial===r.village&&JSON.stringify(u.sourceCodeEvidence)===JSON.stringify({kind:'official_ris_cec_election_period',proofFile:proofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'})}
  assert.equal(q.good.length,139);assert.equal(q.hold.length,0);assert.equal(new Set(q.good.map(r=>r.code)).size,139);assert.deepEqual(q.hold.map(r=>r.code).sort(),P.holdCodes);
  for(const u of s.units){const t=good.get(u.id);if(!t){const h=q.hold.find(r=>r.id===u.id);assert.ok(h);assert.equal(h.village,u.nameOfficial);assert.notEqual(h.risVillage,u.nameOfficial);assert.equal(u.sourceCode,null);assert.equal(u.sourceCodeStatus,'not_in_source_pending');assert.equal(u.sourceCodeEvidence,undefined);continue}
   assert.ok(valid(u,t));assert.equal(valid({...u,sourceCode:'99999999999'},t),false);assert.equal(valid({...u,townOfficial:'错误乡'},t),false);assert.equal(valid({...u,nameOfficial:'错误里'},t),false);assert.equal(valid({...u,countyOfficial:'彰化縣'},t),false);assert.equal(valid({...u,sourceCodeEvidence:undefined},t),false);assert.deepEqual(u.stationIds,t.stationIds)}
  const plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(read),oldM=C.shardReferenceMatches(old,f),newM=C.shardReferenceMatches(s,f);assert.deepEqual(oldM,newM);const oldG=C.shardCombinedReferences(old,f),newG=C.shardCombinedReferences(s,f);assert.deepEqual(oldG,newG);assert.deepEqual(C.displayLocations(old,plan,f,oldM,oldG,G),C.displayLocations(s,plan,f,newM,newG,G));
  console.log(q.office,'units',q.good.length,'reconcile',b.checks,'maps',newM.size);count+=q.good.length;
 }
 assert.equal(count,417);
});
