const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('PR414 four existing county aggregates are exact; source replay remains partial',()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
 const a=read('assets/history-local-1994.json');
 const r=read('reports/research-handoffs/20261224-pr414-aggregate-receipt.json');
 const fields=["registered_voters","ballots_cast","valid_votes","invalid_votes"];
 const expected=[["桃園縣",891365,646373,612280,34093,29],["苗栗縣",363697,295196,284990,10206,44],["彰化縣",804094,643674,614539,29135,55],["臺南縣",703292,564270,552266,12004,86]];
 for(const [county,...values] of expected){
  const found=a.partialTownshipReturns.filter(x=>x.county===county&&x.election_date==='1994-01-29'&&x.summary_scope==='county');
  assert.equal(found.length,1);
  const p=found[0].profiles.filter(p=>p.town==='全縣合計');assert.equal(p.length,1);
  assert.deepEqual(fields.map(f=>p[0][f]),values.slice(0,4));
  assert.equal(p[0].ballots_cast,p[0].valid_votes+p[0].invalid_votes);
  assert.deepEqual(r.matched.find(x=>x.county===county).values,Object.fromEntries(fields.map((f,i)=>[f,values[i]])));
 }
 assert.equal(r.formal_existing_fields,16);assert.equal(r.new_formal_fields,0);assert.equal(r.closure_authorized,false);
});
