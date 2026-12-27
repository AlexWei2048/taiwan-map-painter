const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../history-coverage.js'),M=require('../history-early-mayor-map.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const load=change=>H.loadEarlyLocalCoverage('mayor',1989,norm,async p=>{
 const x=JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
 if(change&&p.endsWith('miaoli-tainan-nominations.json'))change(x);
 return {ok:true,json:async()=>x};
});
test('Miaoli returns and Tainan recount remain separate',async()=>{
 const o=await load(),cs=o.all.earlyMayor1989,records=M.records(cs,norm);
 const ml=o.counties.find(e=>e.county==='苗栗县'),tn=o.counties.find(e=>e.county==='原台南县');
 assert.equal(ml.status,'core');assert.equal(ml.verificationStatus,'partial');assert.equal(ml.rosterVerified,true);
 assert.equal(tn.status,'partial_verified');assert.equal(tn.earlyMayor1989[0].valid_votes,null);
 assert.equal(o.all.status,'conflict');
 for(const [county,votes,parties] of [['苗栗县',[14253,147760,87633],['無黨籍','中國國民黨','無黨籍']],['台南县',[16954,234237,243766],['中國自強黨','民主進步黨','中國國民黨']]]){
  const xs=records.filter(x=>x.county===county);
  assert.deepEqual(xs.map(x=>x.party),parties);assert.deepEqual(xs.map(x=>x.votes),votes);
  assert.ok(xs.every(x=>!x.listedParty));assert.equal(xs.filter(x=>x.elected).length,1);
  assert.equal(M.model(cs,norm).find(x=>x.county===county).partyVerified,true);
  for(const x of xs)assert.equal(x.share,county==='苗栗县'?x.votes/249646*100:null);
 }
 const altered=structuredClone(cs);altered.find(c=>c.county==='苗栗縣').candidates[1].votes++;
 assert.equal(M.model(altered,norm).find(x=>x.county==='苗栗县').partyVerified,false);
});
test('reject altered evidence, party code, tally, or recount note',async()=>{
 for(const mutate of [p=>p.rows[0][5]='國提',p=>p.rows[5][4]+=3,p=>p.recount='',p=>p.roster.page++,p=>p.bar.sha256='',p=>p.press.page++,p=>p.study.definitionPage++])
  await assert.rejects(load(mutate),/提名对账失败/);
});
