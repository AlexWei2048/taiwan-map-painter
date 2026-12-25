'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-candidate-archive.js');
const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),proofPath='sources/history-expansion/research/1989-legislative-hsinchu-city/20261225-incumbent-replay.json',proof=require('../'+proofPath);
const key=r=>r.office==='legislative'&&r.year===1989&&r.ballot==='plains'&&r.district==='平地山胞選舉區'&&r.number===2;
const nomKey=r=>r.office==='legislative'&&r.year===1989&&r.ballot==='regional'&&r.county==='新竹市'&&[2,5].includes(r.number);
async function loadWith(variant){
 const original=global.fetch;try{
 global.fetch=async u=>{if(u===proofPath&&variant==='missing')return {ok:false};
 const x=JSON.parse(await fs.readFile(path.resolve(__dirname,'..',String(u).split('?')[0]),'utf8'));
 if(u===proofPath&&variant==='tampered')x.sourceControls.find(x=>x.printed_page===818).sha256='0'.repeat(64);
 if(u===proofPath&&variant==='tamperedNomination')x.nominationEvidence.independentAcademic.sha256='0'.repeat(64);
 return {ok:true,json:async()=>x};};
 return await A.records('legislative',1989);
 }finally{global.fetch=original;}
}
test('PR96 same-election positive incumbent only, with proof-required visitor path',async()=>{
 const before=await loadWith('missing'),after=await loadWith('normal'),tampered=await loadWith('tampered');
 assert.equal(before.filter(key).length,1);assert.equal(after.filter(key).length,1);
 assert.deepEqual(tampered,before);
 assert.equal(before.find(key).incumbent,null);assert.equal(after.find(key).incumbent,true);
 assert.equal(after.find(key).name,'蔡中涵');assert.equal(after.find(key).votes,10947);
 assert.equal(after.find(key).elected,true);assert.equal(after.find(key).reportedElected,true);
 assert.deepEqual(after.filter(r=>!key(r)&&!nomKey(r)),before.filter(r=>!key(r)&&!nomKey(r)));
 const {incumbent,incumbentSource,sourceStatus,...a}=after.find(key);
 const {incumbent:old,incumbentSource:oldSource,sourceStatus:oldStatus,...b}=before.find(key);
 assert.deepEqual(a,b);assert.equal(incumbentSource,proof.sourceControls.find(x=>x.printed_page===818).url);
});
test('unchanged original vote, party, and city-statistics boundaries',()=>{
 const d=raw.contests.find(d=>d.electorate==='plains');assert.equal(d.candidates.length,5);
 assert.equal(d.candidates.find(c=>c.number===2).nomination,null);assert.equal(d.candidates.find(c=>c.number===2).incumbent,true);
 assert.deepEqual(d.candidates.map(c=>c.votes),[17909,10947,2545,9240,6088]);
 const city=raw.contests.find(c=>c.county==='新竹市');assert.deepEqual(city.candidates.map(c=>c.votes),[3810,52898,3093,1439,55174,1076]);
 assert.deepEqual(city.candidates.map(c=>c.nomination),[null,'民主進步黨',null,null,'中國國民黨',null]);assert.deepEqual(raw.localResearch.countyGroups.find(g=>g.pr===96).candidates.map(c=>c.votes),[2,68,1,7,7,3]);
 assert.equal(raw.contests.flatMap(c=>c.candidates).reduce((n,c)=>n+c.votes,0),8878152);
 assert.equal(raw.contests.flatMap(c=>c.candidates).filter(c=>c.elected_as_listed).length,101);
 assert.equal(proof.retainedHsinchuTaskIds.length,13);
});

test('two recommendations are exact and source-guarded, with all other fields unchanged',async()=>{
 const before=await loadWith('missing'),after=await loadWith('normal'),bad=await loadWith('tamperedNomination');
 assert.equal(bad.find(key).incumbent,true);assert.deepEqual(bad.filter(nomKey),before.filter(nomKey));
 assert.deepEqual(after.filter(nomKey).map(r=>[r.name,r.votes,r.bulletinRecommendation]),[['蔡仁堅',52898,'民主進步黨'],['許武勝',55174,'中國國民黨']]);
 for(const row of after.filter(nomKey)){
  const prior=before.find(r=>nomKey(r)&&r.number===row.number);
  const {bulletinRecommendation,nominationSource,nominationCorroboration,sourceStatus,...a}=row;
  const {bulletinRecommendation:old,nominationSource:oldSource,nominationCorroboration:oldCorrob,sourceStatus:oldStatus,...b}=prior;
  assert.deepEqual(a,b);assert.equal(old,undefined);assert.equal(nominationSource,proof.sourceControls.find(x=>x.printed_page===817).url);
  assert.equal(nominationCorroboration,proof.nominationEvidence.independentAcademic.url);
 }
 assert.deepEqual(after.filter(r=>r.county==='新竹市'&&r.ballot==='regional'&&!nomKey(r)),before.filter(r=>r.county==='新竹市'&&r.ballot==='regional'&&!nomKey(r)));
});
