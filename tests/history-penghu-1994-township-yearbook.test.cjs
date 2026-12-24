const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const load=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const proof=load('sources/history-expansion/research/1994-penghu-township-yearbook/evidence.json');
const archive=load('assets/history-local-1994.json');
const expected=[
 ['马公市',34985,25783,24138,1645,4,['謝明璋',10838],['楊國夫',13300]],
 ['湖西乡',10281,6870,6688,182,0,['吳明浩',5255],['李春氣',1433]],
 ['白沙乡',6880,4957,4912,45,1,['宋國進',2124],['鄭英治',581],['魏長源',2207]],
 ['西屿乡',6595,4781,4722,59,0,['楊石龍',2186],['呂正黨',2536]],
 ['望安乡',2899,1971,1948,23,1,['許有竹',946],['許龍富',1002]],
 ['七美乡',2428,1808,1779,29,0,['許福存',873],['呂明廣',626],['陳萬允',280]]
];
const tasks={
 '马公市':['9b89af05dd60adccb487c219','16dcc0287639e6baa4de1a43'],
 '西屿乡':['576bc79904f61181bc1dd26a','60d3a1e273cecc217227e53e'],
 '望安乡':['dd366886dad04c53ec47eb70','0590d0701831c7548c7eea82'],
 '七美乡':['d51f52ce8b0f112c52b21b02','21d0c0a263e1f31a8998524c']
};
test('three archived original PDFs replay exact SHA256',()=>{
 assert.equal(proof.source.source_sha256,'8e02928d7224814958900448863de4eb2d070af31ffba5b23c9df6c3ced6d7c7');
 const pairs=[[proof.source.archived_pdf,proof.source.source_sha256],...proof.crosscheck_source.pages.map(x=>[x.file,x.sha])];
 assert.equal(pairs.length,3);
 for(const [file,sha] of pairs)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha);
});
test('all six original town statistics and exact 14-candidate returns reconcile',()=>{
 const total=[0,0,0,0,0];
 for(const [town,registered,ballots,valid,invalid,issued,...votes] of expected){
  const id='1994-township:澎湖县:regional:'+town;
  const c=archive.contests.find(x=>x.contest_id===id);
  assert.ok(c,id);
  assert.equal(c.election_date,'1994-01-29');
  assert.deepEqual([c.registered_voters,c.ballots_cast,c.valid_votes,c.invalid_votes],[registered,ballots,valid,invalid],id);
  assert.equal(ballots,valid+invalid);
  const rows=archive.candidacies.filter(x=>x.contest_id===id);
  assert.deepEqual(rows.map(x=>[x.candidate_name_official,x.votes]),votes);
  assert.equal(rows.reduce((s,x)=>s+x.votes,0),valid);
  assert.ok(rows.every(x=>x.gender==='男'&&x.party_name_official===null));
  assert.equal(rows.filter(x=>x.elected_official).length,1);
  const p=proof.records.find(x=>x.contest_id===id);
  assert.deepEqual([p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes,p.issued_not_cast],[registered,ballots,valid,invalid,issued]);
  assert.deepEqual([p.crosscheck_2001_ballots_cast,p.crosscheck_2001_invalid_votes],[ballots,invalid]);
  [registered,ballots,valid,invalid,issued].forEach((v,i)=>total[i]+=v);
 }
 assert.deepEqual(total,[64068,46170,44187,1983,6]);
});
test('exact eight task keys filled; prior fields retained and discrepancy transparently resolved',()=>{
 assert.equal(proof.adopted_task_ids.length,8);
 assert.equal(new Set(proof.adopted_task_ids).size,8);
 for(const [town,ids] of Object.entries(tasks)){
  const c=archive.contests.find(x=>x.contest_id==='1994-township:澎湖县:regional:'+town);
  assert.deepEqual([c.ballots_cast_evidence.task_id,c.invalid_votes_evidence.task_id],ids);
  for(const [field,id] of [['ballots_cast',ids[0]],['invalid_votes',ids[1]]]){
   assert.ok(proof.adopted_task_ids.includes(id));
   assert.equal(c[field+'_evidence'].value,c[field]);
   assert.equal(c[field+'_evidence'].source_sha256,proof.source.source_sha256);
   assert.ok(c[field+'_evidence'].secondary_source_sha256);
  }
 }
 for(const town of ['湖西乡','白沙乡']){
  const c=archive.contests.find(x=>x.contest_id==='1994-township:澎湖县:regional:'+town);
  assert.ok(!c.ballots_cast_evidence.task_id&&!c.invalid_votes_evidence.task_id);
 }
 const c=archive.contests.find(x=>x.contest_id==='1994-township:澎湖县:regional:望安乡');
 const p=proof.records.find(x=>x.contest_id===c.contest_id);
 assert.equal(p.ballots_cast_as_printed,1901);
 assert.equal(p.crosscheck_2001_ballots_cast,1971);
 assert.equal(c.ballots_cast_evidence.original_printed_value,1901);
 assert.equal(c.ballots_cast_evidence.method,'verified_later_official_yearbook_corrected_print');
 assert.equal(c.ballots_cast_evidence.secondary_source_sha256,proof.crosscheck_source.pages[0].sha);
 assert.equal(c.ballots_cast,1948+23);
 assert.equal(c.ballots_cast,46170-(25783+6870+4957+4781+1808));
 assert.equal(proof.source.original_printed_election_date,'83/7/16');
 assert.equal(proof.crosscheck_source.original_printed_election_date,'83/7/16');
 assert.equal(proof.source.date_adjudication.date,'1994-01-29');
});
test('new data and scripts share cache-bumped runtime loading chain',()=>{
 for(const file of ['history-local.js','history-loader.js','index.html','map-v60.html']){
  const s=fs.readFileSync(path.join(root,file),'utf8');
  assert.match(s,/penghu1994-v1/,file);
 }
});
