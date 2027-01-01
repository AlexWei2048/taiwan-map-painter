'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8')),gz=f=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,f))).toString('utf8'));
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const crypto=require('node:crypto'),risProofPath='sources/history-expansion/research/2026-ris-cec-mayor-official-village-code-467/evidence.json',risProof=read(risProofPath);
function originalUnprintedCode(shard){
 const proof=risProof.countyScopes[shard.countyCode],old=structuredClone(shard);
 assert.ok(proof);assert.equal(proof.rows.length,shard.units.length);
 for(const [i,u] of shard.units.entries()){
  const r=proof.rows.find(r=>r.id===u.id);assert.ok(r,u.id);
  assert.equal(u.sourceCode,r.code);assert.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');
  assert.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile:risProofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});
  assert.deepEqual([u.countyOfficial,u.townOfficial,u.nameOfficial,u.cecTownId,u.cecVillageId,u.referenceMapId,u.stationIds],[r.county,r.town,r.village,r.cecTownId,r.cecVillageId,r.referenceMapId,r.stationIds]);
  old.units[i].sourceCode=null;old.units[i].sourceCodeStatus='not_in_source_pending';delete old.units[i].sourceCodeEvidence;
 }
 const bytes=Buffer.from(JSON.stringify(old)+'\n'),git=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
 assert.equal(git,{'10018':'9748061dd49a09309b2e695a50247a4575bb313c','10020':'888ae4e6fa61ae05567356cc00e7086c25bed7a4'}[shard.countyCode]);
 return old;
}


const tyProofPath='sources/history-expansion/research/2026-taoyuan-ordinary-ris-cec-official-code-1058/evidence.json';
function priorTaoyuanCode(shard){
 const raw=fs.readFileSync(path.join(root,tyProofPath)),hash=b=>({bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex'),gitBlob:crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')}),pack=o=>Buffer.from(JSON.stringify(o)+'\n');
 assert.equal(hash(raw).gitBlob,'e4defa3360996250674b5002ccd60b65f6c0ccc9');const q=JSON.parse(raw).ballots.mayor,old=structuredClone(shard),rows=new Map(q.acceptedRows.map(r=>[r[0],r]));
 assert.equal(q.path,'assets/village-elections/2026-mayor-regional/68000.json');assert.deepEqual(hash(pack(shard)),q.new);assert.equal(rows.size,529);assert.equal(q.heldRows.length,0);assert.equal(old.units.length,529);
 const identity={kind:'official_ris_cec_election_period',proofFile:tyProofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'};
 for(const u of old.units){const r=rows.get(u.id);assert.ok(r,u.id);assert.deepEqual([u.id,u.sourceCode,u.sourceCodeStatus,u.stationIds,u.sourceCodeEvidence],[r[0],r[1],'official_ris_election_period_corroborated',r[3],identity]);assert.equal(u.sourceCode,u.referenceMapId);u.sourceCode=null;u.sourceCodeStatus=r[2];delete u.sourceCodeEvidence;}
 assert.deepEqual(hash(pack(old)),q.prior);return old;
}

const batches=[
 ['68000','2026-taoyuan-mayor-village-returns',529,1479,1058,84,false],
 ['10020','2026-chiayi-city-mayor-village-returns',84,221,420,27,true],
 ['10018','2026-hsinchu-city-mayor-village-returns',122,359,366,28,true]
];
for(const [co,folder,count,stations,cells,checks,hasStationVotes] of batches)test('2026 mayor research intake '+co,()=>{
 const dir='sources/history-expansion/research/'+folder+'/',shardFile='assets/village-elections/2026-mayor-regional/'+co+'.json';
 const shard=read(shardFile),original=gz(dir+'village-returns.json.gz'),stationRows=gz(dir+(hasStationVotes?'station-returns':'station-statistics')+'.json.gz');
 const station=new Map(stationRows.map(r=>[r.station,r])),source=new Map(original.map(r=>[r.town+'|'+r.village,r])),used=new Set();
 assert.equal(station.size,stations);assert.equal(stationRows.length,stations);assert.equal(source.size,count);assert.equal(shard.units.length,count);
 assert.deepEqual(C.validate(shard),[]);
 const prior=co==='68000'?priorTaoyuanCode(shard):originalUnprintedCode(shard);
 const official=new Map();
 if(hasStationVotes)for(const d of read(dir+'01'+co+'.json').depts)for(const v of d.lis)for(const z of v.tboxs){
  assert.ok(!official.has(z.tboxNo));official.set(z.tboxNo,[d.deptCode,v.liCode,v.liName,z.ScopeLiName]);
 }
 if(hasStationVotes)assert.equal(official.size,stations);
 for(const u of shard.units){
  const o=source.get(u.townOfficial+'|'+u.nameOfficial);assert.ok(o,u.id);
  assert.deepEqual(u.statistics,o.statistics);assert.deepEqual(Object.fromEntries(u.votes),o.candidateVotes);
  assert.deepEqual(u.stationIds,o.stationNumbers);
  const rows=u.stationIds.map(id=>{
   assert.ok(!used.has(id),id);used.add(id);
   const r=station.get(id);assert.ok(r,id);assert.equal(r.town,u.townOfficial);assert.equal(r.village,u.nameOfficial);
   if(hasStationVotes)assert.deepEqual(official.get(id),[o.townCecId,o.villageCecId,o.village,o.village]);
   assert.ok(fields.every(k=>Number.isSafeInteger(r.statistics[k])&&r.statistics[k]>=0));
   assert.equal(r.statistics.valid_votes+r.statistics.invalid_votes,r.statistics.ballots_cast);
   assert.ok(r.statistics.ballots_cast<=r.statistics.registered_voters);
   if(hasStationVotes)assert.equal(Object.values(r.candidateVotes).reduce((a,b)=>a+b,0),r.statistics.valid_votes);
   return r;
  });
  for(const k of fields)assert.equal(rows.reduce((a,r)=>a+r.statistics[k],0),u.statistics[k],u.id+' '+k);
  if(hasStationVotes)for(const [id,n] of u.votes)assert.equal(rows.reduce((a,r)=>a+r.candidateVotes[id],0),n,u.id+' '+id);
  const priorUnit=prior.units.find(x=>x.id===u.id);assert.equal(priorUnit.sourceCode,null);assert.equal(priorUnit.sourceCodeStatus,'not_in_source_pending');if(co==='68000')assert.equal(priorUnit.sourceCodeEvidence,undefined);assert.equal(u.boundaryStatus,'missing');assert.equal(u.comparability,'unverified');
 }
 assert.equal(used.size,stations);assert.equal(shard.units.reduce((a,u)=>a+u.votes.length,0),cells);
 const result=reconcile(shard);assert.deepEqual(result.issues,[]);assert.equal(result.checks,checks);
 const entry=read('assets/village-elections/manifest.json').datasets.find(d=>d.id==='2026-mayor-regional').counties.find(c=>c.code===co);
 assert.equal(entry.units,count);assert.equal(entry.file,shardFile);assert.equal(entry.expectedVillageCount,null);
});
