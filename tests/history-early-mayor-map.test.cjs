'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-early-mayor-map.js'),H=require('../history-coverage.js');
test('map never equates highest votes with elected or unknown party with independent',()=>{
 const c=[{county:'臺北縣',candidates:[{name:'甲',votes:9,party:'中國國民黨',elected:null},{name:'乙',votes:1,party:null,elected:null}]}];const [r]=A.model(c);assert.equal(r.winner,null);assert.equal(r.party,null);assert.equal(r.status,'unknown-winner');
});
test('1989 mayor map uses already adjudicated archive, not new inferred winners',async()=>{
 const result=await H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))}));
 const raw=result.all.earlyMayor1989,rs=A.model(raw),records=A.records(raw);
 assert.equal(rs.length,21);assert.equal(records.length,69);
 assert.equal(rs.filter(r=>r.winner).length,21);assert.equal(rs.find(r=>r.county==='高雄县').partyVerified,true);assert.equal(rs.find(r=>r.county==='台中市').partyVerified,true);
 assert(records.every(r=>r.archiveOnly));assert.equal(records.filter(r=>r.elected===true).length,21);
 assert(!rs.some(r=>['台北市','高雄市','金门县','连江县'].includes(r.county)));
});

// Explicit nomination is verified per exact candidate, not inherited by county or party.
test('1989 five winner nomination proofs cannot be transferred to other candidates',async()=>{
 const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'));
 const result=await H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>read(p)}));
 const raw=result.all.earlyMayor1989,records=A.records(raw),proof=await read("sources/history-expansion/mayor-1989-five-winner-nominations-20261229.json");
 for(const [county,page,number,name,votes,gender,code,party] of proof.rows){
  const c=raw.find(c=>c.county===county),winner=c.candidates.find(x=>x.number===number);
  assert.equal(winner.name,name);assert.equal(winner.votes,votes);assert.equal(winner.party,party);assert.equal(winner.gender,gender);assert.equal(winner.elected,true);
  assert.equal(winner.nominationEvidence.source,"sources/history-expansion/mayor-1989-five-winner-nominations-20261229.json");
  assert.equal(records.find(x=>x.name===name&&x.votes===votes).listedParty,false);
  for(const other of c.candidates.filter(x=>x.number!==number&&x.party)){
   const isolated={...other,nominationEvidence:winner.nominationEvidence};
   assert.equal(A.records([{county,candidates:[isolated]}])[0].listedParty,true);
  }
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
  for(const other of c.candidates.filter(x=>x.number!==number&&x.party)){
   const isolated={...other,nominationEvidence:winner.nominationEvidence};
   assert.equal(A.records([{county,candidates:[isolated]}])[0].listedParty,true);
  }
 }
 for(const name of ['鄭烈','林柏榕','施治明','張文英'])assert.equal(records.find(x=>x.name===name).listedParty,false);
 assert.equal(records.find(x=>x.name==='吳國棟').party,'');
 const yl=raw.find(c=>c.county==='雲林縣'),winner=yl.candidates.find(x=>x.number===4);winner.votes++;
 assert.equal(A.records(raw).find(x=>x.name==='廖泉裕').listedParty,true);
 await assert.rejects(()=>H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>{
  const v=await read(p);if(p==="sources/history-expansion/mayor-1989-three-winner-nominations-20261229.json")v.rows[0][4]++;return v;
 }})),/1989三县市当选人推荐政党证据对账失败/);
});

test('1989 跨转换器逐人核验，原有疑点保留，证据不跨县市或候选人',async()=>{
 const norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
 const o=await H.loadEarlyLocalCoverage('mayor',1989,norm,async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))}));
 const cs=o.all.earlyMayor1989,rows=A.records(cs,norm);
 assert.deepEqual(A.records(cs),rows);
 assert.deepEqual(A.model(cs,norm).filter(e=>!e.partyVerified).map(e=>e.county),['花莲县']);
 assert.deepEqual(rows.filter(x=>x.listedParty||!x.party).map(x=>x.name).sort(),['曾宗振','呂耀旒','吳國棟','陳清水','張榮藏'].sort());
 assert.equal(rows.find(x=>x.name==='張文英').party,'無黨籍');
 const checked=cs.flatMap(c=>c.candidates.filter(x=>x.nominationEvidence?.table1Key).map(x=>[c,x]));
 assert.equal(checked.length,24);
 for(const [c,x] of checked){
  const r=person=>A.records([{county:c.county,candidates:[person]}],norm)[0];
  assert.equal(r(x).listedParty,false);
  for(const edit of [{votes:x.votes+1},{name:'异名'},{number:99},{elected:!x.elected},{party:'其他'},{nominationEvidence:null}]){
   assert.equal(r({...x,...edit}).listedParty,true,x.name);
  }
  assert.equal(A.records([{county:'其他县',candidates:[x]}])[0].listedParty,true);
 }
 for(const county of ['南投县','嘉义市'])assert.equal(o.counties.find(e=>e.county===county).status,'conflict');
});
