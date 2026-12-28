const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
test('2026 Datong judicial recount preserves the first count and the declared winner',()=>{
  const m=read('assets/history-2026-availability.json');
  const bytes=fs.readFileSync(path.join(root,m.file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),m.sha256);
  const data=JSON.parse(bytes), id='township:10002:10002110';
  const proof=data.provenance.datongCourtRecount20261207;
  assert.equal(proof.commissionRevisionPending,true);
  assert.equal(proof.source.precinctCount,10);
  assert.equal(proof.source.url,'https://www.judicial.gov.tw/tw/cp-1888-1662615-e4bea-1.html');
  const rows=data.contests.filter(x=>x.contest_id===id);
  assert.equal(rows.length,1);
  const c=rows[0], fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  assert.deepEqual(fields.map(k=>proof.priorTurnout[k]),[4796,3936,3870,66]);
  assert.deepEqual(fields.map(k=>c[k]),[4796,3936,3866,70]);
  assert.equal(c.valid_votes+c.invalid_votes,c.ballots_cast);
  assert.deepEqual(c.turnout_source.priorValues,proof.priorTurnout);
  assert.equal(c.turnout_source.commissionRevisionPending,true);
  const candidates=data.candidacies.filter(x=>x.contest_id===id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
  assert.deepEqual(candidates.map(x=>[x.votes,x.elected_official]),[[1932,false],[1934,true]]);
  assert.equal(candidates.reduce((n,x)=>n+x.votes,0),c.valid_votes);
  assert.equal(candidates[1].votes-candidates[0].votes,2);
  for(const x of candidates){
    const mirrors=data.rows.filter(y=>y.candidateId===x.candidate_id);
    assert.equal(mirrors.length,1);
    assert.equal(mirrors[0].votes,x.votes);
    assert.equal(mirrors[0].elected,x.elected_official);
    assert.ok(Math.abs(x.vote_share-100*x.votes/c.valid_votes)<0.000001);
  }
  assert.equal(data.candidacies.length,2049);
  assert.equal(data.contests.length,447);
});

test('shared precinct manifests point at the checked snapshot without synthetic precinct recounts',()=>{
 const manifest=read('assets/history-2026-availability.json'),bytes=fs.readFileSync(path.join(root,manifest.file)),data=JSON.parse(bytes),{assertHistorySHA}=require('../scripts/history-2026-snapshot-digest.cjs');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 for(const file of ['2026-mayor-five-city-intake.json','2026-miaoli-executive-intake.json','2026-council-intake.json']){
  const a=read('assets/village-precincts/'+file);
  assertHistorySHA(bytes,data,a.historySha256);
  assert.equal(a.datongCourtRecountRevalidation.affectedThisManifest,false);
  assert.equal(a.datongCourtRecountRevalidation.contestId,'township:10002:10002110');
 }
});
