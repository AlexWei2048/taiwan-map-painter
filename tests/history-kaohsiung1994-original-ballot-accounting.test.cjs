const test=require('node:test'),assert=require('node:assert/strict'),p=require('../reports/research-handoffs/20261218-184-kaohsiung-original-ballot-accounting.json');
test('Kaohsiung 1994 township optional ballot accounting is exact in both mirrors',()=>{
 const keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];let n=0,z=0;
 for(const r of p.rows){assert.notEqual(r.town,'梓官鄉');for(const t of r.targets){
 const x=t.pointer.split('/').slice(1).reduce((a,b)=>a[b],require('../'+t.file)),v=keys.map(k=>r.controls[k]);
 assert.deepEqual(x.profile??keys.map(k=>x[k]),v);
 for(const [k,w] of Object.entries(r.values))assert.equal(x[k],w);
 assert.equal(x.issued_ballots,x.issued_not_cast+v[1]);assert.equal(x.issued_ballots+x.unused_ballots,v[0]);}
 n+=Object.keys(r.values).length;if(r.values.issued_not_cast===0)z++;
 }assert.equal(n,78);assert.equal(z,14);
 assert.equal(p.reconciliation.countySourceTotals[2]-p.reconciliation.sumOf27PrintedTowns[2],1);
});
