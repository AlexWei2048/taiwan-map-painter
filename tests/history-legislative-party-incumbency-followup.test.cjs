const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../history-legislative-party.js');
const evidence=require('../reports/legislative-incumbency-followup-20261201.json');
test('all 73 backfilled nominee identities are exposed by the party model',()=>{
 assert.equal(evidence.records.length,73);
 assert.equal(new Set(evidence.records.map(r=>r.id)).size,73);
 for(const r of evidence.records){
  const [year,party,type,rankOrName]=r.id.split(':');
  const model=api.build(Number(year),{rows:[{electorate:'party',level:'national',party,votes:100}]});
  const p=model.parties.find(x=>x.party===party);
  assert.ok(p,r.id);
  if(type==='overseas'){
   assert.ok(p.overseasNominees.includes(r.name),r.id);
   assert.equal(p.overseasIncumbent[r.name],r.incumbent,r.id);
  }else{
   const n=p.winners.find(x=>x.rank===Number(rankOrName));
   assert.equal(n?.name,r.name,r.id);
   assert.equal(n?.incumbent,r.incumbent,r.id);
   if(r.previousName){assert.ok(!p.winners.some(x=>x.name===r.previousName));assert.equal(n.gender,'女');}
  }
 }
});
