const assert=require("node:assert/strict");
const test=require("node:test");
const fs=require("node:fs"),path=require("node:path");
const C=require("../history-village-core.js");
const parent=require("../assets/history-president-2024.json");
const folder=path.resolve(__dirname,"../assets/village-elections/2024-president-regional");
test("all 22 2024 presidential village shards refer to their actual county candidates",()=>{
  const files=fs.readdirSync(folder).filter(n=>/^\d{5}\.json$/.test(n));
  assert.equal(files.length,22);
  let refs=0,units=0;
  for(const file of files){
    const s=JSON.parse(fs.readFileSync(path.join(folder,file),"utf8"));
    assert.equal(s.countyCode,file.slice(0,5));
    assert.equal(s.year,2024);
    assert.equal(s.office,"president");
    assert.equal(s.candidates.length,3);
    assert.deepEqual(C.validate(s),[]);
    for(const c of s.candidates){
      const ps=parent.candidacies.filter(x=>x.candidacy_id===c.candidacyRef);
      assert.equal(ps.length,1,`${s.county} ${c.name}`);
      const p=ps[0];
      assert.equal(p.contest_id,`president:2024:${s.county}`);
      assert.equal(p.ballot_number,c.number);assert.equal(p.candidate_name,c.name);assert.equal(p.party_name,c.party);
      assert.equal(p.votes,s.units.reduce((n,u)=>n+u.votes.find(v=>v[0]===c.id)[1],0));
      refs++;
    }
    units+=s.units.length;
  }
  assert.equal(refs,66);
  assert.ok(units>7000);
});
