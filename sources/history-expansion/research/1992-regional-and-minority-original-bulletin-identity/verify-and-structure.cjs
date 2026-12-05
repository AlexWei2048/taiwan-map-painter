const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=process.cwd();
const raw=require(path.join(root,'assets/history-legislative-1992.json'));
const profiles=require(path.join(root,'assets/history-legislative-candidates.js'))[1992].candidates;
const evidence=JSON.parse(fs.readFileSync(path.join(__dirname,'evidence.json'),'utf8'));
const byKey=new Map(raw.candidacies.map(c=>[c.candidacy_id,c]));
const unique=new Set();
let positive=0, female=0, count=0;
for(const g of evidence.groups){
  g.rows.forEach(([id,printedName,gender,occup])=>{
    const c=byKey.get(id);
    assert(c, id);
    assert(printedName.length>=2 && /^[男女]$/.test(gender),id);
    assert(!unique.has(id),id); unique.add(id);
    assert.equal(c.candidacy_id.split(':')[2],g.electorate);
    assert.equal(c.gender??profiles[id]?.[0],gender,id);
    if(occup){
      assert(['立法委員','現任立法委員'].includes(occup));
      assert.equal(c.incumbent_at_election??profiles[id]?.[1],true,id); positive++;
    }
    female+=gender==='女';count++;
  });
}
assert.equal(count,56);assert.equal(female,6);assert.equal(positive,10);
console.log('PASS: 56 original ballot-number/sex rows and 10 positive incumbencies match the effective dataset.');
