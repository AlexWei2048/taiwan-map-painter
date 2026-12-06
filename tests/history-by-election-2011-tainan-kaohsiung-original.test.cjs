const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const evidenceDir = path.join(root, 'sources/history-expansion/research/2011-03-05-legislative-by-election-returns/');
const ev = JSON.parse(fs.readFileSync(path.join(evidenceDir, 'evidence.json'), 'utf8'));
const data = JSON.parse(fs.readFileSync(path.join(root,'assets/history-by-elections.json'),'utf8'));
const [header,...lines] = fs.readFileSync(path.join(evidenceDir,'tainan-precinct-numbers.csv'),'utf8').trim().split(/\r?\n/);
const keys = header.split(',');
const rows = lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],['town','turnout_pct'].includes(keys[i])?v:Number(v)])));
const fields=keys.slice(3,-1);
function reconcile(r) {
  assert.equal(r.candidate_1+r.candidate_2+r.candidate_3,r.valid);
  assert.equal(r.valid+r.invalid,r.ballots);
  assert.equal(r.ballots+r.unreturned,r.issued);
  assert.equal(r.issued+r.unused,r.electorate);
  assert.equal(Math.round(10000*r.ballots/r.electorate), Math.round(Number(r.turnout_pct)*100));
}
test('2011-03-05 two by-election original scope, roster and winners',()=>{
  for (const [city,scope] of Object.entries(ev.scopes)){
    const x=data.contests.find(x=>x.id==='by:legislative:2011-03-05:'+city+':4');
    assert.equal(x.seats,1);
    assert.deepEqual(x.town_results.map(t=>t.name).sort(),scope.towns.slice().sort());
    const winner=x.candidates.filter(r=>r.elected);
    assert.equal(winner.length,1);
    for(const k of ['name','gender','party','votes']) assert.equal(winner[0][k],ev.original_winners[city][k]);
    if(city==='高雄市') {
      assert.deepEqual(x.candidates.map(r=>[r.number,r.name]),[[1,'徐慶煌'],[2,'林岱樺']]);
    } else {
      assert.equal(x.candidates.length,3);
      for(const r of ev.tainan_candidates){
        const s=x.candidates.find(a=>a.number===r.number);
        for(const k of ['name','gender','votes','elected']) assert.equal(s[k],r[k]);
        assert.equal(s.party,r.party_printed||'無黨籍及未經政黨推薦');
      }
    }
  }
});
test('Tainan 198 original precincts reconcile without treating unreturned as invalid',()=>{
  assert.equal(rows.length,198);
  rows.forEach((r,i)=>{assert.equal(r.station,i+1);reconcile(r);});
  const x=data.contests.find(x=>x.id==='by:legislative:2011-03-05:台南市:4');
  assert.equal(ev.turnout_conflict.minutes_pct,'71.01');
  assert.equal(ev.turnout_conflict.return_pct,'27.57');
  for(const [name,s] of Object.entries(ev.tainan_subtotals)){
    reconcile(s);
    const sub=name==='總計'?rows:rows.filter(r=>r.town===name);
    assert.ok(sub.length>0);
    for(const k of fields) assert.equal(sub.reduce((a,r)=>a+r[k],0),s[k],name+' '+k);
    const prod=name==='總計'?x:x.town_results.find(t=>t.name===name);
    for(const [k,v] of Object.entries(prod.turnout)) assert.equal(s[k],v);
    for(const y of prod.candidates) assert.equal(y.votes,s['candidate_'+y.number]);
  }
});
