'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-early-mayor-map.js'),H=require('../history-coverage.js');
test('map never equates highest votes with elected or unknown party with independent',()=>{
 const c=[{county:'臺北縣',candidates:[{name:'甲',votes:9,party:'中國國民黨',elected:null},{name:'乙',votes:1,party:null,elected:null}]}];const [r]=A.model(c);assert.equal(r.winner,null);assert.equal(r.party,null);assert.equal(r.status,'unknown-winner');
});
test('1989 mayor map uses already adjudicated archive, not new inferred winners',async()=>{
 const result=await H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))}));
 const raw=result.all.earlyMayor1989,rs=A.model(raw),records=A.records(raw);
 assert.equal(rs.length,21);assert.equal(records.length,69);
 assert.equal(rs.filter(r=>r.winner).length,21);assert.equal(rs.find(r=>r.county==='高雄县').partyVerified,true);assert.equal(rs.find(r=>r.county==='台中市').partyVerified,false);
 assert(records.every(r=>r.archiveOnly));assert.equal(records.filter(r=>r.elected===true).length,21);
 assert(!rs.some(r=>['台北市','高雄市','金门县','连江县'].includes(r.county)));
});

// Explicit nomination is verified per exact candidate, not inherited by county or party.
test('1989 five winner nomination proofs upgrade only five already listed parties',async()=>{
 const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'));
 const result=await H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>read(p)}));
 const raw=result.all.earlyMayor1989,records=A.records(raw),proof=await read("sources/history-expansion/mayor-1989-five-winner-nominations-20261229.json");
 for(const [county,page,number,name,votes,gender,code,party] of proof.rows){
  const c=raw.find(c=>c.county===county),winner=c.candidates.find(x=>x.number===number);
  assert.equal(winner.name,name);assert.equal(winner.votes,votes);assert.equal(winner.party,party);assert.equal(winner.gender,gender);assert.equal(winner.elected,true);
  assert.equal(winner.nominationEvidence.source,"sources/history-expansion/mayor-1989-five-winner-nominations-20261229.json");
  assert.equal(records.find(x=>x.name===name&&x.votes===votes).listedParty,false);
  for(const other of c.candidates.filter(x=>x.number!==number&&x.party))assert.equal(records.find(x=>x.name===other.name&&x.votes===other.votes).listedParty,true);
 }
 assert.equal(records.find(x=>x.name==='吳國棟').party,'');
 const taoyuan=raw.find(c=>c.county==='桃園縣'),winner=taoyuan.candidates.find(x=>x.number===4);winner.votes++;
 assert.equal(A.records(raw).find(x=>x.name==='劉邦友').listedParty,true);
 await assert.rejects(()=>H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>{
  const v=await read(p);if(p==="sources/history-expansion/mayor-1989-five-winner-nominations-20261229.json")v.rows[0][4]++;return v;
 }})),/1989五县当选人推荐政党证据对账失败/);
});

test('1989 three more winner nomination proofs retain county and candidate scope',async()=>{
 const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'));
 const result=await H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>read(p)}));
 const raw=result.all.earlyMayor1989,records=A.records(raw),proof=await read("sources/history-expansion/mayor-1989-three-winner-nominations-20261229.json");
 for(const [county,page,number,name,votes,gender,code,party] of proof.rows){
  const c=raw.find(c=>c.county===county),winner=c.candidates.find(x=>x.number===number);
  assert.equal(winner.name,name);assert.equal(winner.votes,votes);assert.equal(winner.party,party);assert.equal(winner.gender,gender);assert.equal(winner.elected,true);
  assert.equal(winner.nominationEvidence.source,"sources/history-expansion/mayor-1989-three-winner-nominations-20261229.json");
  assert.equal(records.find(x=>x.name===name&&x.votes===votes).listedParty,false);
  for(const other of c.candidates.filter(x=>x.number!==number&&x.party))assert.equal(records.find(x=>x.name===other.name&&x.votes===other.votes).listedParty,true);
 }
 for(const name of ['鄭烈','林柏榕','施治明','張文英'])assert.equal(records.find(x=>x.name===name).listedParty,true);
 assert.equal(records.find(x=>x.name==='吳國棟').party,'');
 const yl=raw.find(c=>c.county==='雲林縣'),winner=yl.candidates.find(x=>x.number===4);winner.votes++;
 assert.equal(A.records(raw).find(x=>x.name==='廖泉裕').listedParty,true);
 await assert.rejects(()=>H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>{
  const v=await read(p);if(p==="sources/history-expansion/mayor-1989-three-winner-nominations-20261229.json")v.rows[0][4]++;return v;
 }})),/1989三县市当选人推荐政党证据对账失败/);
});
