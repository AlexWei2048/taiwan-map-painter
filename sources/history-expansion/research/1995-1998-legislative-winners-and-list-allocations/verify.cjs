const fs = require('node:fs'), path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const info = JSON.parse(fs.readFileSync(path.join(__dirname,'sources.json'),'utf8'));
const ballots = JSON.parse(read('assets/history-legislative-candidates.js').match(/const data=(.*?);\s*[\r\n]/s)[1]);
const pr = require(path.join(root,'history-legislative-party.js'));
const labels = {'中國國民黨':'中国国民党','民主進步黨':'民主进步党','新黨':'新党','全國民主非政黨聯盟':'全国民主非政党联盟','民主聯盟':'民主联盟','':'无党籍'};
const lines = fs.readFileSync(path.join(__dirname,'county-winners.csv'),'utf8').trim().split('\n').slice(1).map(s=>s.split(','));
const seen = new Set();
const byYear={};
for (const y of info.allocations.map(x=>x.year)){
 const historic=JSON.parse(read(`assets/history-legislative-${y}.json`));
 const matching=historic.candidacies.filter(c=>c.elected_official&&c.contest_id.startsWith(`legislative:${y}:regional:台北县:`));
 assert.equal(matching.length,y===1995?17:27);
 byYear[y] = {historic,matching};
}
for(const [year,cid,raw,name,gender,party,votes,pdfPage,printedPage,n,source] of lines){
 const c = byYear[year].matching.find(r=>r.contest_id===cid&&Number(r.ballot_number)===Number(n));
 assert.ok(c,cid);assert.ok(!seen.has(c.candidacy_id),c.candidacy_id);seen.add(c.candidacy_id);
 assert.deepEqual([name,gender,labels[party],Number(votes)], [c.candidate_name,c.gender??ballots[year].candidates[c.candidacy_id][0],c.party_name,c.votes]);
 assert.equal(source,'site_crosswalk_not_printed_in_winner_roster');
 assert.equal(+printedPage,+pdfPage+(year==='1995'?347:300));
 if(raw==='鄭達時')assert.deepEqual([+year,+n,+votes,name],[1995,46,46451,'郑逢时']);
}
assert.equal(seen.size,44);
for(const a of info.allocations){
 let model=pr.build(a.year,byYear[a.year].historic);
 for(const [kind,values] of Object.entries({atLarge:a.atLarge,overseas:a.overseas})){
  assert.equal(Object.values(values).reduce((t,v)=>t+v[1],0),pr.ERA_SEATS[a.year][kind==='atLarge'?0:1]);
  for(const [party,[nominees,elected]] of Object.entries(values)){
   const row=model.parties.find(p=>p.party===party);
   assert.equal(row?.[kind]??0,elected);
   const siteCount=kind==='atLarge'?pr.nominees(a.year,party).length:(row?.overseasNominees.length??0);
   if(a.year===1995&&party===info.knownConflict.party&&kind==='atLarge'){
    assert.equal(siteCount,19);assert.equal(nominees,18);
   }else assert.equal(siteCount,nominees,`${a.year} ${kind} ${party}`);
  }
 }
 assert.ok(model.matchesOfficial);
}
const dir=process.argv[2];
if(dir){
 for(const s of info.sources){
  const bytes=fs.readFileSync(path.join(dir,s.file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),s.sha256);
 }
 for(const a of info.allocations){
  const raw=execFileSync('pdftotext',['-layout',path.join(dir,`nccu${a.year%100}seats.pdf`),'-'],{encoding:'utf8'}).normalize('NFKC');
  for(const [kind,label] of Object.entries({atLarge:'全國不分區',overseas:'僑選'})){
   const row=raw.split('\n').find(x=>x.trim().startsWith(label));
   assert.ok(row);
   assert.deepEqual([...row.matchAll(/\d+/g)].map(m=>+m[0]),Object.values(a[kind]).flat());
  }
 }
 const nccu=fs.readFileSync(path.join(dir,'nccu95regional.html'),'utf8');
 assert.ok(/鄭逢時|&#37165;&#36898;&#26178;/.test(nccu));
}
console.log('44 original county winner records; 85 allocated seats in four separate list categories; one unresolved 1995 DPP nominee-count discrepancy.');
